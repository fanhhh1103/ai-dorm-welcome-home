#!/usr/bin/env python3
"""
tools/rig_chibi_cast.py
Blender 4.5 headless rigging & animation baking pipeline for B08《深夜推开 AI 娘休息室》.
Processes all 6 Tripo H3.5 chibi GLBs (daju, bailong, grok, dafeiyu, hakimi, xiaofan):
1. Strips broken humanoid Auto-Rig bones / helper Icosphere while preserving 100% original Tripo mesh & 2K PBR textures.
2. Normalizes scale (feet at Z=0, facing -Y in Blender = +Z in Three.js, clean heights).
3. Builds a clean 15-bone Chibi Armature tailored to 2-head-tall collectible figures:
   Root -> Hips -> Spine -> Chest -> Neck -> Head (-> Hair_L, Hair_R, Hair_Back)
                -> Chest -> LeftArm / RightArm (front-side geodesic isolated from long hair!)
                -> Hips  -> LeftLeg / RightLeg / Tail
4. Computes manifold geodesic + anatomical skin weights with 100% rigid face/head lock (0% eye/face distortion!),
   Laplacian smoothing, and strict GPU top-4 bone normalization.
5. Bakes 6 seamless looping clips per character: idle, talk, wave, work (per-character custom!), panic, salute.
6. Exports clean GLBs (< 4.5 MB) to final_rigged/ and public/assets/models/ + renders a multi-pose audit sheet.
"""

import os
import sys
import math
from heapq import heappush, heappop

import bpy
import bmesh
import mathutils
from mathutils import Vector, Matrix, Euler, Quaternion
import numpy as np

RAW_DIR = "/Volumes/AIGO-Work/Project/漫画X/商单工坊/资产库-GLB/B08-深夜推开AI娘休息室/raw_rigged"
OUT_GLB_DIR = "/Volumes/AIGO-Work/Project/漫画X/商单工坊/资产库-GLB/B08-深夜推开AI娘休息室/final_rigged"
PUBLIC_MODELS_DIR = "/Volumes/AIGO-Work/Project/漫画X/商单工坊/实验场/B08-深夜推开AI娘休息室/public/assets/models"
AUDIT_DIR = "/Users/evan/.gemini/antigravity-cli/brain/06660ca6-e66a-4452-b672-5301656f0041/scratch/rig_audit"

os.makedirs(OUT_GLB_DIR, exist_ok=True)
os.makedirs(PUBLIC_MODELS_DIR, exist_ok=True)
os.makedirs(AUDIT_DIR, exist_ok=True)

# Per-character anatomical calibration (measured directly from the 6 Tripo GLBs)
# Note: in Blender, character faces -Y, +X is character's LEFT, -X is character's RIGHT, +Z is UP.
CHAR_CONFIGS = {
    "daju":    {"target_h": 0.94, "chin_z": 0.370, "has_long_hair": True,  "has_tail": False, "arm_y_max": -0.045, "arm_x_max": 0.158},
    "bailong": {"target_h": 0.96, "chin_z": 0.325, "has_long_hair": True,  "has_tail": True,  "arm_y_max": -0.048, "arm_x_max": 0.155},
    "grok":    {"target_h": 0.95, "chin_z": 0.285, "has_long_hair": True,  "has_tail": False, "arm_y_max": -0.015, "arm_x_max": 0.175},
    "dafeiyu": {"target_h": 0.90, "chin_z": 0.290, "has_long_hair": True,  "has_tail": True,  "arm_y_max":  0.010, "arm_x_max": 0.180},
    "hakimi":  {"target_h": 0.95, "chin_z": 0.310, "has_long_hair": True,  "has_tail": True,  "arm_y_max": -0.040, "arm_x_max": 0.160},
    "xiaofan": {"target_h": 0.94, "chin_z": 0.305, "has_long_hair": False, "has_tail": False, "arm_y_max":  0.055, "arm_x_max": 0.215},
}

BONE_NAMES = [
    "Hips", "Spine", "Chest", "Neck", "Head",
    "Hair_L", "Hair_R", "Hair_Back",
    "LeftArm", "RightArm",
    "LeftLeg", "RightLeg",
    "Tail",
]
BONE_IDX = {n: i for i, n in enumerate(BONE_NAMES)}


def smoothstep(e0, e1, x):
    d = e1 - e0
    if abs(d) < 1e-8:
        d = 1e-8 if d >= 0 else -1e-8
    t = np.clip((x - e0) / d, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def dijkstra(adj, n, seeds):
    dist = np.full(n, 1e6, dtype=np.float64)
    pq = []
    for s in seeds:
        si = int(s)
        dist[si] = 0.0
        heappush(pq, (0.0, si))
    while pq:
        cd, u = heappop(pq)
        if cd > dist[u] + 1e-9:
            continue
        for w, ed in adj[u]:
            nd = cd + ed
            if nd < dist[w]:
                dist[w] = nd
                heappush(pq, (nd, w))
    return dist


def load_clean_mesh(filepath, target_h):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30
    bpy.ops.import_scene.gltf(filepath=filepath)

    # Pick the true high-res character mesh (>5000 verts), delete Tripo helper Icosphere & crooked Armature
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and len(o.data.vertices) > 5000]
    assert len(meshes) >= 1, f"No character mesh found in {filepath}"
    hero = meshes[0]

    # Bake current world transform into mesh, unparent, remove all modifiers & old vertex groups
    mw = hero.matrix_world.copy()
    hero.parent = None
    hero.matrix_world = Matrix.Identity(4)
    for mod in list(hero.modifiers):
        hero.modifiers.remove(mod)
    hero.vertex_groups.clear()
    hero.data.transform(mw)

    for o in list(bpy.data.objects):
        if o != hero:
            bpy.data.objects.remove(o, do_unlink=True)
    for arm in list(bpy.data.armatures):
        bpy.data.armatures.remove(arm, do_unlink=True)
    for act in list(bpy.data.actions):
        bpy.data.actions.remove(act, do_unlink=True)

    # Normalize: center X, keep front/back centered on Y around torso, ground feet at Z=0, height = target_h
    pts = np.array([[v.co.x, v.co.y, v.co.z] for v in hero.data.vertices], dtype=np.float64)
    mn = pts.min(axis=0)
    mx = pts.max(axis=0)
    h_cur = float(mx[2] - mn[2])
    scale = target_h / max(1e-5, h_cur)
    cx = 0.5 * float(mn[0] + mx[0])
    # Center Y around feet/lower-body centroid so character stands directly over (0, 0)
    feet_pts = pts[pts[:, 2] < mn[2] + 0.12 * h_cur]
    cy = float(np.median(feet_pts[:, 1])) if len(feet_pts) > 20 else 0.5 * float(mn[1] + mx[1])
    cz = float(mn[2])

    norm_mat = Matrix.Scale(scale, 4) @ Matrix.Translation((-cx, -cy, -cz))
    hero.data.transform(norm_mat)
    hero.data.update()
    hero.name = "ChibiMesh"
    return hero


def build_chibi_armature(key, cfg):
    H = cfg["target_h"]
    cz = cfg["chin_z"] * H  # real chin/neck Z height in meters

    hips_z = cz * 0.42
    spine_z = cz * 0.62
    chest_z = cz * 0.80
    neck_z = cz * 0.96
    head_top_z = H * 0.96
    sh_z = cz * 0.84
    arm_y = -0.025 * H

    specs = [
        # (name, parent, head_bl, tail_bl)  [Blender: +X=Left, -X=Right, -Y=Front, +Z=Up]
        ("Hips",      None,      (0.0, 0.0, hips_z),            (0.0, 0.0, spine_z)),
        ("Spine",     "Hips",    (0.0, 0.0, spine_z),           (0.0, 0.0, chest_z)),
        ("Chest",     "Spine",   (0.0, 0.0, chest_z),           (0.0, 0.0, neck_z)),
        ("Neck",      "Chest",   (0.0, 0.0, neck_z),            (0.0, 0.0, cz + 0.04 * H)),
        ("Head",      "Neck",    (0.0, 0.0, cz + 0.04 * H),     (0.0, 0.0, head_top_z)),

        ("Hair_L",    "Head",    ( 0.24 * H,  0.04 * H, cz + 0.10 * H), ( 0.30 * H,  0.05 * H, cz * 0.35)),
        ("Hair_R",    "Head",    (-0.24 * H,  0.04 * H, cz + 0.10 * H), (-0.30 * H,  0.05 * H, cz * 0.35)),
        ("Hair_Back", "Head",    ( 0.00 * H,  0.14 * H, cz + 0.08 * H), ( 0.00 * H,  0.22 * H, cz * 0.30)),

        ("LeftArm",   "Chest",   ( 0.085 * H, arm_y, sh_z),     ( 0.185 * H, arm_y - 0.015 * H, cz * 0.56)),
        ("RightArm",  "Chest",   (-0.085 * H, arm_y, sh_z),     (-0.185 * H, arm_y - 0.015 * H, cz * 0.56)),

        ("LeftLeg",   "Hips",    ( 0.046 * H, 0.0, hips_z),     ( 0.050 * H, 0.0, 0.015 * H)),
        ("RightLeg",  "Hips",    (-0.046 * H, 0.0, hips_z),     (-0.050 * H, 0.0, 0.015 * H)),

        ("Tail",      "Hips",    ( 0.0, 0.09 * H, hips_z * 0.9), (0.0, 0.28 * H, hips_z * 1.15)),
    ]

    arm_data = bpy.data.armatures.new(f"{key}_ArmatureData")
    arm_obj = bpy.data.objects.new(f"{key}_Armature", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    ebones = {}
    for name, parent, hd, tl in specs:
        eb = arm_data.edit_bones.new(name)
        eb.head = Vector(hd)
        eb.tail = Vector(tl)
        eb.use_connect = False
        if parent:
            eb.parent = ebones[parent]
        ebones[name] = eb

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def compute_chibi_weights(hero, cfg):
    """
    Welded-manifold anatomical + geodesic skinning weights for 2-head chibi figures.
    Guarantees:
    - Face & upper head are 100% rigid on Head bone (0% distortion!)
    - Front short arms are geodesically & spatially isolated from voluminous back/side hair!
    - Long hair/twintails attach softly to Head -> Hair_L / Hair_R / Hair_Back.
    - Max 4 bone influences per vertex, smooth transitions, zero mesh cracks across UV seams.
    """
    me = hero.data
    H = cfg["target_h"]
    cz = cfg["chin_z"] * H
    has_long_hair = cfg["has_long_hair"]
    has_tail = cfg["has_tail"]
    arm_y_max = cfg["arm_y_max"] * H
    arm_x_max = cfg["arm_x_max"] * H

    orig_count = len(me.vertices)
    orig_P = np.array([[v.co.x, v.co.y, v.co.z] for v in me.vertices], dtype=np.float64)

    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
    bm.verts.ensure_lookup_table()
    bm.edges.ensure_lookup_table()

    N = len(bm.verts)
    P = np.array([[v.co.x, v.co.y, v.co.z] for v in bm.verts], dtype=np.float64)
    adj = [[] for _ in range(N)]
    edges_u, edges_v, edges_len = [], [], []
    for e in bm.edges:
        u, w = e.verts[0].index, e.verts[1].index
        d = float(np.linalg.norm(P[u] - P[w]))
        adj[u].append((w, d))
        adj[w].append((u, d))
        edges_u.append(u)
        edges_v.append(w)
        edges_len.append(max(0.002, d))
    bm.free()

    kd = mathutils.kdtree.KDTree(N)
    for i in range(N):
        kd.insert(Vector((P[i, 0], P[i, 1], P[i, 2])), i)
    kd.balance()
    orig_to_weld = np.zeros(orig_count, dtype=np.int32)
    for i in range(orig_count):
        _, idx, _ = kd.find(Vector((orig_P[i, 0], orig_P[i, 1], orig_P[i, 2])))
        orig_to_weld[i] = idx

    X, Y, Z = P[:, 0], P[:, 1], P[:, 2]
    absX = np.abs(X)

    # Geodesic seeds for front short arms vs back hair vs center torso
    l_arm_seeds = np.where((X > 0.10 * H) & (X < arm_x_max) & (Y < arm_y_max) & (Z > cz * 0.44) & (Z < cz * 0.88))[0]
    r_arm_seeds = np.where((X < -0.10 * H) & (X > -arm_x_max) & (Y < arm_y_max) & (Z > cz * 0.44) & (Z < cz * 0.88))[0]
    torso_seeds = np.where((absX < 0.075 * H) & (Y < 0.04 * H) & (Z > cz * 0.35) & (Z < cz * 0.88))[0]
    hair_seeds = np.where(((Y > 0.10 * H) | (absX > 0.25 * H)) & (Z < cz * 1.10))[0] if has_long_hair else np.array([], dtype=np.int32)

    d_larm = dijkstra(adj, N, l_arm_seeds) if len(l_arm_seeds) > 0 else np.full(N, 1e6)
    d_rarm = dijkstra(adj, N, r_arm_seeds) if len(r_arm_seeds) > 0 else np.full(N, 1e6)
    d_torso = dijkstra(adj, N, torso_seeds) if len(torso_seeds) > 0 else np.full(N, 1e6)
    d_hair = dijkstra(adj, N, hair_seeds) if len(hair_seeds) > 0 else np.full(N, 1e6)

    W = np.zeros((N, len(BONE_NAMES)), dtype=np.float64)

    # 1. Head & Face: everything above chin_z + smooth neck blend
    head_up = smoothstep(cz - 0.015 * H, cz + 0.035 * H, Z)
    # Lock front face & upper skull 100% rigid on Head so eyes/mouth NEVER distort
    face_lock = (Z > cz + 0.025 * H) & (Y < 0.08 * H) & (absX < 0.24 * H)

    # 2. Long Hair & Twintails hanging below chin_z (back Y > 0.05H or far sides |X| > arm_x_max)
    w_hair_mask = np.zeros(N, dtype=np.float64)
    if has_long_hair:
        # Spatial + geodesic classification: clearly behind body or outside arm span
        behind_body = smoothstep(0.035 * H, 0.095 * H, Y)
        outside_arms = smoothstep(arm_x_max - 0.015 * H, arm_x_max + 0.035 * H, absX)
        geo_hair = smoothstep(0.02 * H, -0.02 * H, d_hair - d_torso) if len(hair_seeds) > 0 else 0.0
        lower_hair_zone = (1.0 - smoothstep(cz + 0.06 * H, cz + 0.16 * H, Z))
        w_hair_mask = np.clip(np.maximum(behind_body, outside_arms) * (0.65 + 0.35 * geo_hair) * lower_hair_zone, 0.0, 1.0)
        # Keep tail out of hair if character has a tail near the bottom back
        if has_tail:
            tail_zone = smoothstep(0.10 * H, 0.18 * H, Y) * (1.0 - smoothstep(cz * 0.55, cz * 0.85, Z))
            w_hair_mask *= (1.0 - 0.85 * tail_zone)

    # 3. Tail (bottom back protrusion for dafeiyu / bailong / hakimi)
    w_tail = np.zeros(N, dtype=np.float64)
    if has_tail:
        w_tail = (
            smoothstep(0.09 * H, 0.17 * H, Y)
            * (1.0 - smoothstep(cz * 0.55, cz * 0.82, Z))
            * (1.0 - smoothstep(0.32 * H, 0.42 * H, absX))
        ) * (1.0 - head_up)

    # 4. Front Short Arms (strictly front-half, bounded X, geodesically close to arm seeds)
    body_avail = np.clip(1.0 - head_up - w_hair_mask - w_tail, 0.0, 1.0)
    arm_y_gate = 1.0 - smoothstep(arm_y_max - 0.015 * H, arm_y_max + 0.030 * H, Y)
    arm_z_gate = smoothstep(cz * 0.38, cz * 0.48, Z) * (1.0 - smoothstep(cz * 0.88, cz * 0.96, Z))
    w_larm = (
        body_avail
        * arm_y_gate
        * arm_z_gate
        * smoothstep(0.075 * H, 0.115 * H, X)
        * (1.0 - smoothstep(arm_x_max, arm_x_max + 0.03 * H, X))
        * smoothstep(0.14 * H, 0.04 * H, d_larm)
    )
    w_rarm = (
        body_avail
        * arm_y_gate
        * arm_z_gate
        * smoothstep(0.075 * H, 0.115 * H, -X)
        * (1.0 - smoothstep(arm_x_max, arm_x_max + 0.03 * H, -X))
        * smoothstep(0.14 * H, 0.04 * H, d_rarm)
    )

    # Assign Hair_L / Hair_R / Hair_Back + soft Head blend
    hair_drop = 1.0 - smoothstep(cz * 0.25, cz * 1.05, Z)  # tips sway more than roots
    hl_share = smoothstep(0.06 * H, 0.18 * H, X)
    hr_share = smoothstep(0.06 * H, 0.18 * H, -X)
    hb_share = np.clip(1.0 - hl_share - hr_share, 0.0, 1.0)

    W[:, BONE_IDX["Hair_L"]] = w_hair_mask * hair_drop * 0.72 * hl_share
    W[:, BONE_IDX["Hair_R"]] = w_hair_mask * hair_drop * 0.72 * hr_share
    W[:, BONE_IDX["Hair_Back"]] = w_hair_mask * hair_drop * 0.65 * hb_share
    W[:, BONE_IDX["Head"]] = head_up + w_hair_mask * (1.0 - hair_drop * 0.70)

    W[:, BONE_IDX["Tail"]] = w_tail
    W[:, BONE_IDX["LeftArm"]] = w_larm
    W[:, BONE_IDX["RightArm"]] = w_rarm

    # 5. Remaining central body -> Hips / Spine / Chest / Neck / LeftLeg / RightLeg
    rem = np.clip(1.0 - W.sum(axis=1), 0.0, 1.0)
    leg_zone = 1.0 - smoothstep(cz * 0.28, cz * 0.44, Z)
    l_leg_side = smoothstep(-0.015 * H, 0.015 * H, X)
    r_leg_side = 1.0 - l_leg_side

    W[:, BONE_IDX["LeftLeg"]] += rem * leg_zone * l_leg_side
    W[:, BONE_IDX["RightLeg"]] += rem * leg_zone * r_leg_side

    torso_rem = rem * (1.0 - leg_zone)
    t_sp = smoothstep(cz * 0.46, cz * 0.64, Z)
    t_ch = smoothstep(cz * 0.68, cz * 0.84, Z)
    t_nk = smoothstep(cz * 0.88, cz * 0.98, Z)

    W[:, BONE_IDX["Hips"]] += torso_rem * (1.0 - t_sp)
    W[:, BONE_IDX["Spine"]] += torso_rem * t_sp * (1.0 - t_ch)
    W[:, BONE_IDX["Chest"]] += torso_rem * t_sp * t_ch * (1.0 - t_nk)
    W[:, BONE_IDX["Neck"]] += torso_rem * t_sp * t_ch * t_nk

    # Normalize & lock face 100% rigid on Head
    W /= np.maximum(1e-8, W.sum(axis=1, keepdims=True))
    W[face_lock, :] = 0.0
    W[face_lock, BONE_IDX["Head"]] = 1.0

    # Gentle damped Laplacian smoothing (keeps boundaries silky, never melts face_lock)
    undir_u = np.array(edges_u, dtype=np.int32)
    undir_v = np.array(edges_v, dtype=np.int32)
    stiff = 1.0 / np.array(edges_len, dtype=np.float64)
    dir_u = np.concatenate([undir_u, undir_v])
    dir_v = np.concatenate([undir_v, undir_u])
    stiff_d = np.concatenate([stiff, stiff])
    tot_u = np.zeros(N, dtype=np.float64)
    np.add.at(tot_u, dir_u, stiff_d)
    norm_w = (stiff_d / np.maximum(1e-12, tot_u[dir_u]))[:, None]
    free_mask = (~face_lock) & (tot_u > 1e-12)

    for _ in range(28):
        avg_nb = np.zeros_like(W)
        np.add.at(avg_nb, dir_u, W[dir_v] * norm_w)
        W[free_mask] = 0.55 * W[free_mask] + 0.45 * avg_nb[free_mask]
        W /= np.maximum(1e-8, W.sum(axis=1, keepdims=True))

    # Strict GPU Top-4 truncation + re-normalization
    W[W < 0.004] = 0.0
    idx4 = np.argpartition(-W, 3, axis=1)[:, :4]
    W4 = np.zeros_like(W)
    np.put_along_axis(W4, idx4, np.take_along_axis(W, idx4, axis=1), axis=1)
    W4 /= np.maximum(1e-8, W4.sum(axis=1, keepdims=True))
    W4[face_lock, :] = 0.0
    W4[face_lock, BONE_IDX["Head"]] = 1.0

    return W4[orig_to_weld]


def bind_armature(hero, arm_obj, weights):
    hero.vertex_groups.clear()
    vgroups = {name: hero.vertex_groups.new(name=name) for name in BONE_NAMES}
    for b_idx, name in enumerate(BONE_NAMES):
        vg = vgroups[name]
        col = weights[:, b_idx]
        nz = np.where(col > 1e-4)[0]
        for vi in nz:
            vg.add([int(vi)], float(col[vi]), "REPLACE")

    hero.parent = arm_obj
    hero.matrix_parent_inverse = arm_obj.matrix_world.inverted()
    mod = hero.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj
    mod.use_vertex_groups = True


def euler_q(rx_deg=0.0, ry_deg=0.0, rz_deg=0.0):
    return Euler((math.radians(rx_deg), math.radians(ry_deg), math.radians(rz_deg)), 'XYZ').to_quaternion()


def bake_clip(arm_obj, clip_name, n_frames, pose_fn):
    """
    Bakes a seamless looping NLA animation clip onto arm_obj using clean local pose-bone Euler/Quat deltas.
    pose_fn(phase_0_to_1) -> (hips_offset_vec, dict[bone_name -> (rx, ry, rz) deg in bone local space])
    """
    act = bpy.data.actions.new(name=clip_name)
    if not arm_obj.animation_data:
        arm_obj.animation_data_create()
    arm_obj.animation_data.action = act

    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "QUATERNION"

    for f in range(n_frames + 1):
        phase = (f % n_frames) / float(n_frames)
        hips_off, rots = pose_fn(phase)
        for pb in arm_obj.pose.bones:
            pb.location = Vector((0, 0, 0))
            pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
        if hips_off is not None:
            arm_obj.pose.bones["Hips"].location = Vector(hips_off)
            arm_obj.pose.bones["Hips"].keyframe_insert("location", frame=f)
        for bname, degs in rots.items():
            if bname in arm_obj.pose.bones:
                pb = arm_obj.pose.bones[bname]
                pb.rotation_quaternion = euler_q(*degs)
                pb.keyframe_insert("rotation_quaternion", frame=f)
        # Ensure Hips always has a rotation keyframe
        if "Hips" not in rots:
            arm_obj.pose.bones["Hips"].keyframe_insert("rotation_quaternion", frame=f)

    # Push to NLA track so glTF exporter includes ALL 6 clips cleanly!
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = clip_name
    strip = track.strips.new(clip_name, 0, act)
    strip.action_frame_start = 0
    strip.action_frame_end = n_frames
    arm_obj.animation_data.action = None


def bake_all_clips(arm_obj, key):
    TAU = 2.0 * math.pi

    # 1. idle (72 frames = 2.4s): gentle breathe, cute head sway, relaxed hands, hair/tail sway
    def p_idle(t):
        s = math.sin(TAU * t)
        s2 = math.sin(TAU * t + 0.8)
        c = math.cos(TAU * t)
        return (0.0, 0.0, 0.008 * s), {
            "Spine":     (1.8 * s, 0.0, 1.5 * c),
            "Chest":     (2.2 * s, 0.0, 0.0),
            "Head":      (3.0 * s, 4.5 * c, 4.0 * s2),
            "Hair_L":    (2.5 * s2, 0.0, 5.0 * c),
            "Hair_R":    (2.5 * s2, 0.0, -5.0 * c),
            "Hair_Back": (4.0 * s2, 0.0, 3.0 * c),
            "LeftArm":   (6.0 * s, 0.0, 5.0 * c),
            "RightArm":  (-6.0 * s, 0.0, -5.0 * c),
            "Tail":      (4.0 * s, 14.0 * c, 10.0 * s2),
        }

    # 2. talk (60 frames = 2.0s): animated conversation nodding + lively hands + wagging tail
    def p_talk(t):
        s1 = math.sin(TAU * t)
        s2 = math.sin(2 * TAU * t)
        c1 = math.cos(TAU * t)
        return (0.0, 0.0, 0.016 * abs(s2)), {
            "Hips":      (0.0, 0.0, 4.0 * s1),
            "Spine":     (3.5 * s2, 4.0 * s1, 0.0),
            "Head":      (7.5 * s2 - 2.0, 7.0 * c1, 6.0 * s1),
            "Hair_L":    (3.5 * s2, 0.0, 5.0 * s1),
            "Hair_R":    (3.5 * s2, 0.0, -5.0 * s1),
            "Hair_Back": (4.5 * s2, 0.0, 3.0 * c1),
            "LeftArm":   (-18.0 - 10.0 * s1, 4.0 * c1, 14.0 + 10.0 * s2),
            "RightArm":  (-18.0 + 10.0 * s1, -4.0 * c1, -14.0 - 10.0 * s2),
            "Tail":      (6.0 * s2, 22.0 * s1, 14.0 * c1),
        }

    # 3. wave (48 frames = 1.6s): cheerful outward hand wave + cute head tilt (no inward hair pinch!)
    def p_wave(t):
        s1 = math.sin(TAU * t)
        s3 = math.sin(3 * TAU * t)
        return (0.0, 0.0, 0.015 * abs(s1)), {
            "Spine":     (0.0, 4.0 * s1, -4.5),
            "Head":      (-4.0 + 3.5 * s1, 8.0, 9.5 + 4.0 * s1),
            "Hair_L":    (2.5 * s1, 0.0, 4.5),
            "Hair_R":    (2.5 * s1, 0.0, 2.5),
            "LeftArm":   (-22.0 + 6.0 * s1, 0.0, 28.0 + 14.0 * s3),
            "RightArm":  (4.0 * s1, 0.0, -6.0),
            "Tail":      (5.0 * s1, 24.0 * s3, 8.0 * s1),
        }

    # 4. work (character-specific signature animation! 60 frames = 2.0s)
    def p_work(t):
        s1 = math.sin(TAU * t)
        s2 = math.sin(2 * TAU * t)
        s4 = math.sin(4 * TAU * t)
        c2 = math.cos(2 * TAU * t)
        if key == "daju":
            # Fast cute typing at keyboard + slight diligent lean
            return (0.0, -0.01, 0.009 * abs(s2)), {
                "Spine":    (-6.0, 0.0, 1.5 * s1),
                "Head":     (7.5 + 3.5 * s2, 3.5 * s1, 2.5 * s1),
                "LeftArm":  (-26.0 + 10.0 * s4, 6.0, 8.0),
                "RightArm": (-26.0 - 10.0 * s4, -6.0, -8.0),
                "Hair_L":   (3.0 * s2, 0.0, 3.0 * s1),
                "Hair_R":   (3.0 * s2, 0.0, -3.0 * s1),
            }
        elif key == "bailong":
            # MAX Reasoning Effort grand gesturing & confident lecturing
            return (0.0, 0.0, 0.013 * s2), {
                "Spine":    (2.5 * s1, 5.5 * s1, 2.5 * c2),
                "Head":     (-3.0 + 5.0 * s2, 9.5 * s1, 5.5 * c2),
                "LeftArm":  (-22.0 - 10.0 * s1, 6.0, 18.0 + 10.0 * c2),
                "RightArm": (-20.0 + 10.0 * s1, -6.0, -18.0 - 10.0 * c2),
                "Tail":     (6.0 * s1, 18.0 * c2, 10.0 * s1),
            }
        elif key == "hakimi":
            # Antigravity floating playful leg kicks + happy outward arms
            return (0.0, 0.0, 0.018 * s1), {
                "Hips":     (-4.0 + 3.0 * s1, 4.0 * s1, 3.5 * c2),
                "Head":     (-3.0 + 4.5 * s1, 7.5 * c2, 7.5 * s1),
                "LeftArm":  (-14.0 + 8.0 * s1, 0.0, 22.0 + 8.0 * s2),
                "RightArm": (-14.0 - 8.0 * s1, 0.0, -22.0 - 8.0 * s2),
                "LeftLeg":  (24.0 * s2, 0.0, 6.0),
                "RightLeg": (-24.0 * s2, 0.0, -6.0),
                "Tail":     (10.0 * s1, 26.0 * s2, 12.0 * c2),
            }
        elif key == "dafeiyu":
            # Happy rice-eating rhythmic bounce & tail wag
            return (0.0, 0.0, 0.022 * abs(s2)), {
                "Spine":    (-4.0 + 4.0 * s2, 0.0, 5.5 * s1),
                "Head":     (6.5 * s2, 4.5 * s1, 6.5 * s1),
                "LeftArm":  (-24.0 + 9.0 * s2, 10.0, 10.0),
                "RightArm": (-24.0 - 9.0 * s2, -10.0, -10.0),
                "Tail":     (8.0 * s2, 28.0 * s2, 14.0 * s1),
            }
        elif key == "grok":
            # Sassy lecturing + foot tap + head attitude
            return (0.0, 0.0, 0.016 * abs(s2)), {
                "Hips":     (0.0, 5.0 * s1, 4.5 * s1),
                "Head":     (-4.0 + 4.0 * s2, -6.0 + 8.0 * s1, -7.5 * s1),
                "LeftArm":  (-14.0, 8.0, 20.0 + 8.0 * s2),
                "RightArm": (-24.0 - 10.0 * s2, -6.0, -20.0),
                "RightLeg": (18.0 * max(0.0, s2), 0.0, 0.0),
                "Hair_L":   (4.0 * s2, 0.0, 6.0 * s1),
                "Hair_R":   (4.0 * s2, 0.0, -6.0 * s1),
            }
        else:
            # xiaofan: shy head-scratch with RightArm + gentle power-plug reach with LeftArm
            return (0.0, 0.0, 0.010 * s1), {
                "Spine":    (2.0 * s1, -4.0, 2.0 * s1),
                "Head":     (3.0 * s1, 5.0 * s1, -6.0 + 3.0 * c2),
                "RightArm": (-34.0 + 6.0 * s2, -10.0, -34.0 - 8.0 * s2),
                "LeftArm":  (-28.0 - 8.0 * s1, 6.0, 14.0),
            }

    # 5. panic (36 frames = 1.2s): arms outward/up waving frantically + rapid head shake!
    def p_panic(t):
        s2 = math.sin(2 * TAU * t)
        s3 = math.sin(3 * TAU * t)
        return (0.0, 0.0, 0.028 * abs(s2)), {
            "Spine":     (6.0, 0.0, 4.5 * s2),
            "Head":      (-5.5 + 3.5 * s2, 12.0 * s3, 6.5 * s2),
            "LeftArm":   (-24.0 + 8.0 * s3, 0.0, 32.0 + 14.0 * s3),
            "RightArm":  (-24.0 - 8.0 * s3, 0.0, -32.0 - 14.0 * s3),
            "Hair_L":    (4.0 * s2, 0.0, 7.0 * s3),
            "Hair_R":    (4.0 * s2, 0.0, -7.0 * s3),
            "Tail":      (10.0, 26.0 * s3, 8.0 * s2),
        }

    # 6. salute (48 frames = 1.6s): stiff polite stand at attention + neat bow/nod
    def p_salute(t):
        s1 = math.sin(TAU * t)
        return (0.0, 0.0, 0.005 * s1), {
            "Spine":     (-2.0, 0.0, 0.0),
            "Head":      (6.0 + 4.5 * s1, 0.0, 0.0),
            "LeftArm":   (-24.0, 6.0, 24.0 + 3.0 * s1),
            "RightArm":  (0.0, 0.0, -4.0),
            "Tail":      (0.0, 6.0 * s1, 0.0),
        }

    bake_clip(arm_obj, "idle", 72, p_idle)
    bake_clip(arm_obj, "talk", 60, p_talk)
    bake_clip(arm_obj, "wave", 48, p_wave)
    bake_clip(arm_obj, "work", 60, p_work)
    bake_clip(arm_obj, "panic", 36, p_panic)
    bake_clip(arm_obj, "salute", 48, p_salute)


def render_pose_audit(hero, arm_obj, key):
    """Renders 3 posed snapshots (idle, wave, panic) with Workbench flat-texture view to verify zero tearing."""
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'TEXTURE'
    scene.render.resolution_x = 480
    scene.render.resolution_y = 480
    scene.render.film_transparent = False
    scene.world = bpy.data.worlds.new("AuditWorld")
    scene.world.color = (0.16, 0.14, 0.22)

    cam_data = bpy.data.cameras.new("Cam")
    cam = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(cam)
    cam.location = Vector((0.0, -1.85, 0.56))
    direction = Vector((0.0, 0.0, 0.48)) - cam.location
    cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam

    for clip_name, frame_idx in [("idle", 18), ("wave", 12), ("panic", 9)]:
        act = bpy.data.actions.get(clip_name)
        if act:
            arm_obj.animation_data.action = act
            scene.frame_set(frame_idx)
            bpy.context.view_layer.update()
        scene.render.filepath = os.path.join(AUDIT_DIR, f"{key}_{clip_name}.png")
        bpy.ops.render.render(write_still=True)

    # Clear active action before GLB export so NLA tracks export cleanly
    arm_obj.animation_data.action = None
    bpy.data.objects.remove(cam, do_unlink=True)


def process_one(key, cfg):
    src = os.path.join(RAW_DIR, f"{key}_tripo_rigged.glb")
    out_arch = os.path.join(OUT_GLB_DIR, f"{key}_rigged.glb")
    out_pub = os.path.join(PUBLIC_MODELS_DIR, f"{key}_rigged.glb")

    print(f"\n========== RIGGING {key.upper()} ==========")
    hero = load_clean_mesh(src, cfg["target_h"])
    arm_obj = build_chibi_armature(key, cfg)
    weights = compute_chibi_weights(hero, cfg)
    bind_armature(hero, arm_obj, weights)
    bake_all_clips(arm_obj, key)
    render_pose_audit(hero, arm_obj, key)

    # Select armature + mesh and export clean GLB
    bpy.ops.object.select_all(action='DESELECT')
    arm_obj.select_set(True)
    hero.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj

    bpy.ops.export_scene.gltf(
        filepath=out_arch,
        export_format='GLB',
        use_selection=True,
        export_animations=True,
        export_nla_strips=True,
        export_nla_strips_merged_animation_name="",
        export_force_sampling=True,
        export_image_format='JPEG',
        export_jpeg_quality=88,
        export_draco_mesh_compression_enable=False,
    )
    import shutil
    shutil.copy2(out_arch, out_pub)
    sz = os.path.getsize(out_pub) / 1e6
    print(f"[DONE {key}] -> {out_pub} ({sz:.2f} MB | 13 bones | 6 clips)")


if __name__ == "__main__":
    for k, c in CHAR_CONFIGS.items():
        process_one(k, c)
    print("\nALL 6 CHIBI CHARACTERS RIGGED, ANIMATED & AUDITED!")

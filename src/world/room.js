// B08《深夜推开 AI 娘休息室》二次元公寓卧室建筑、高密度软装、梗道具与三时氛围光影
import * as THREE from 'three';
import {
  createWoodFloorTexture,
  createWallpaperTexture,
  createRugTexture,
  createClaudeMonitorTexture,
  createSideMonitorTexture,
  createWhiteboardTexture,
  createSotaPosterTexture,
  createGrokPhoneTexture,
  createBadgeTexture,
} from './textures.js';

export const MOODS = [
  {
    name: '深夜暖灯',
    clock: '02:30 AM',
    bg: 0x0e0a16,
    fog: 0x161022,
    hemiSky: 0x7b88c9,
    hemiGround: 0x5c3b28,
    hemiInt: 0.72,
    deskColor: 0xffb36b,
    deskInt: 3.4,
    ceilColor: 0xffd5a6,
    ceilInt: 1.55,
    winColor: 0x7aa4ff,
    winInt: 1.65,
    bedColor: 0xff8b7a,
    bedInt: 1.6,
    winTint: 0xffffff,
    bloomStr: 0.36,
  },
  {
    name: '赛博星夜',
    clock: '03:15 AM',
    bg: 0x080714,
    fog: 0x110c24,
    hemiSky: 0x9b72ff,
    hemiGround: 0x26183b,
    hemiInt: 0.58,
    deskColor: 0xff77c8,
    deskInt: 2.2,
    ceilColor: 0x7d6bff,
    ceilInt: 0.65,
    winColor: 0x6ce5ff,
    winInt: 2.6,
    bedColor: 0xff4b77,
    bedInt: 2.1,
    winTint: 0xd8d0ff,
    bloomStr: 0.52,
  },
  {
    name: '通宵破晓',
    clock: '06:05 AM',
    bg: 0x281e30,
    fog: 0x3b2c3d,
    hemiSky: 0xffdfc4,
    hemiGround: 0x8f6b56,
    hemiInt: 1.18,
    deskColor: 0xffcc94,
    deskInt: 1.4,
    ceilColor: 0xfff0dc,
    ceilInt: 1.9,
    winColor: 0xffc694,
    winInt: 3.2,
    bedColor: 0xffb89a,
    bedInt: 1.0,
    winTint: 0xffcfad,
    bloomStr: 0.28,
  },
];

export function buildDormRoom(scene) {
  const roomGroup = new THREE.Group();
  roomGroup.name = 'DormRoom';
  scene.add(roomGroup);

  const interactables = []; // { mesh, id, label, icon }
  const registerHit = (mesh, id, label, icon = '✦') => {
    mesh.userData.interactId = id;
    mesh.userData.interactLabel = label;
    mesh.userData.interactIcon = icon;
    interactables.push(mesh);
  };

  const texLoader = new THREE.TextureLoader();

  // ---- 基础材质 ----
  const floorTex = createWoodFloorTexture();
  const wallTex = createWallpaperTexture();
  const rugTex = createRugTexture();

  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.62,
    metalness: 0.04,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.88,
    metalness: 0.0,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x6b4a32,
    roughness: 0.58,
    metalness: 0.05,
  });
  const warmWoodMat = new THREE.MeshStandardMaterial({
    color: 0x9d6b43,
    roughness: 0.52,
    metalness: 0.05,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x523522,
    roughness: 0.55,
    metalness: 0.08,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xf7efe4,
    roughness: 0.75,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x2d2b38,
    roughness: 0.35,
    metalness: 0.72,
  });

  // ---- 房间尺寸: W=6.4 (X: -3.2..3.2), D=5.6 (Z: -2.8..2.8), H=3.15 ----
  const W = 6.4, D = 5.6, H = 3.15;

  // 地板 + 延伸走廊地板（推门开屏站在 z=+3.95 看到真实温暖玄关走廊）
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D + 2.6), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 1.3);
  floor.receiveShadow = true;
  roomGroup.add(floor);

  // 天花板
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0xefe5d8, roughness: 0.92 });
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D + 2.6), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, H, 1.3);
  roomGroup.add(ceil);

  // 左墙 (X = -3.2) & 右墙 (X = +3.2)
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, H, D + 2.6), wallMat);
  leftWall.position.set(-W / 2 - 0.07, H / 2, 1.3);
  leftWall.receiveShadow = true;
  roomGroup.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, H, D + 2.6), wallMat);
  rightWall.position.set(W / 2 + 0.07, H / 2, 1.3);
  rightWall.receiveShadow = true;
  roomGroup.add(rightWall);

  // 踢脚线
  for (const sx of [-1, 1]) {
    const sk = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, D + 2.6), trimMat);
    sk.position.set(sx * (W / 2 - 0.025), 0.07, 1.3);
    roomGroup.add(sk);
  }

  // ---- 北墙 (Z = -2.8) 带超大居中飘窗 ----
  const winW = 2.9, winH = 1.95, winBot = 0.72;
  const sideWallW = (W - winW) / 2;
  // 左、右、下、上四块北墙
  const nLeft = new THREE.Mesh(new THREE.BoxGeometry(sideWallW, H, 0.16), wallMat);
  nLeft.position.set(-W / 2 + sideWallW / 2, H / 2, -D / 2 - 0.08);
  nLeft.receiveShadow = true;
  roomGroup.add(nLeft);

  const nRight = new THREE.Mesh(new THREE.BoxGeometry(sideWallW, H, 0.16), wallMat);
  nRight.position.set(W / 2 - sideWallW / 2, H / 2, -D / 2 - 0.08);
  nRight.receiveShadow = true;
  roomGroup.add(nRight);

  const nBot = new THREE.Mesh(new THREE.BoxGeometry(winW, winBot, 0.16), wallMat);
  nBot.position.set(0, winBot / 2, -D / 2 - 0.08);
  nBot.receiveShadow = true;
  roomGroup.add(nBot);

  const topH = H - (winBot + winH);
  const nTop = new THREE.Mesh(new THREE.BoxGeometry(winW, topH, 0.16), wallMat);
  nTop.position.set(0, winBot + winH + topH / 2, -D / 2 - 0.08);
  roomGroup.add(nTop);

  // 飘窗窗台与木框
  const sill = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.18, 0.08, 0.42), warmWoodMat);
  sill.position.set(0, winBot + 0.02, -D / 2 + 0.08);
  sill.castShadow = true;
  sill.receiveShadow = true;
  roomGroup.add(sill);

  const frameThick = 0.06;
  const winFrameTop = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.1, frameThick, 0.18), trimMat);
  winFrameTop.position.set(0, winBot + winH, -D / 2 - 0.02);
  roomGroup.add(winFrameTop);
  for (const fx of [-winW / 2, 0, winW / 2]) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(fx === 0 ? 0.035 : frameThick, winH, 0.14), trimMat);
    mullion.position.set(fx, winBot + winH / 2, -D / 2 - 0.02);
    roomGroup.add(mullion);
  }

  // 窗外新海诚深夜东京月夜巨幕（Google Flow 16:9 实出）
  const winTex = texLoader.load('./assets/window_night.jpg');
  winTex.colorSpace = THREE.SRGBColorSpace;
  const windowBackdropMat = new THREE.MeshBasicMaterial({ map: winTex, color: 0xffffff });
  const windowBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 3.25), windowBackdropMat);
  windowBackdrop.position.set(0, 1.8, -D / 2 - 1.15);
  roomGroup.add(windowBackdrop);

  // 飘窗两侧奶白色半透明微风纱帘
  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xfff5ea,
    roughness: 0.9,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const curtains = [];
  for (const sx of [-1, 1]) {
    const cg = new THREE.PlaneGeometry(0.68, winH + 0.25, 10, 16);
    const cm = new THREE.Mesh(cg, curtainMat);
    cm.position.set(sx * (winW / 2 - 0.24), winBot + winH / 2 - 0.04, -D / 2 + 0.12);
    cm.userData.basePos = new Float32Array(cg.attributes.position.array);
    cm.userData.side = sx;
    roomGroup.add(cm);
    curtains.push(cm);
  }
  const curtainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, winW + 0.65, 12), metalMat);
  curtainRod.rotation.z = Math.PI / 2;
  curtainRod.position.set(0, winBot + winH + 0.12, -D / 2 + 0.14);
  roomGroup.add(curtainRod);

  // ---- 南墙 (Z = +2.8) 居中玄关木门 + 门框（推门动画核心） ----
  const doorW = 1.12, doorH = 2.22;
  const sSideW = (W - doorW) / 2;
  for (const sx of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(sSideW, H, 0.16), wallMat);
    sw.position.set(sx * (doorW / 2 + sSideW / 2), H / 2, D / 2);
    sw.receiveShadow = true;
    roomGroup.add(sw);
  }
  const sTop = new THREE.Mesh(new THREE.BoxGeometry(doorW, H - doorH, 0.16), wallMat);
  sTop.position.set(0, doorH + (H - doorH) / 2, D / 2);
  roomGroup.add(sTop);

  // 门框
  const dfTop = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.14, 0.08, 0.22), darkWoodMat);
  dfTop.position.set(0, doorH + 0.03, D / 2);
  roomGroup.add(dfTop);
  for (const sx of [-1, 1]) {
    const dfSide = new THREE.Mesh(new THREE.BoxGeometry(0.08, doorH, 0.22), darkWoodMat);
    dfSide.position.set(sx * (doorW / 2 + 0.03), doorH / 2, D / 2);
    roomGroup.add(dfSide);
  }

  // 可绕左铰链推开的日式温暖木门
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-doorW / 2, 0, D / 2 - 0.04);
  roomGroup.add(doorPivot);

  // 真正的镂空透窗日式温暖木门（中间真实开窗嵌透光玻璃，开屏第一秒就能隔窗窥见屋里暖灯与东京月夜！）
  const doorLeafMat = new THREE.MeshStandardMaterial({ color: 0x7d4e31, roughness: 0.55, metalness: 0.06 });
  // 下门板 (0..1.05m)
  const doorBot = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.02, 1.05, 0.06), doorLeafMat);
  doorBot.position.set(doorW / 2, 0.525, 0);
  doorBot.castShadow = true;
  doorPivot.add(doorBot);
  // 上门楣 (1.96..2.20m)
  const doorTop = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.02, 0.24, 0.06), doorLeafMat);
  doorTop.position.set(doorW / 2, 2.08, 0);
  doorPivot.add(doorTop);
  // 左右门梃
  for (const sx of [0.11, doorW - 0.11]) {
    const stile = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.92, 0.06), doorLeafMat);
    stile.position.set(sx, 1.51, 0);
    doorPivot.add(stile);
  }
  const doorLeaf = doorBot;

  // 真实透光玻璃窗格（带精致木十字窗棂，直接透视屋内暖灯和哈基米！）
  const doorGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffe8cc,
    emissive: 0xffb366,
    emissiveIntensity: 0.08,
    roughness: 0.12,
    transparent: true,
    opacity: 0.22,
  });
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.90, 0.015), doorGlassMat);
  doorGlass.position.set(doorW / 2, 1.51, 0);
  doorPivot.add(doorGlass);
  const doorMullV = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.90, 0.03), darkWoodMat);
  doorMullV.position.set(doorW / 2, 1.51, 0);
  doorPivot.add(doorMullV);
  const doorMullH = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.024, 0.03), darkWoodMat);
  doorMullH.position.set(doorW / 2, 1.51, 0);
  doorPivot.add(doorMullH);

  // 走廊温暖补光（让开屏玄关木门和门框富有质感，不再死黑）
  const hallLight = new THREE.PointLight(0xffcb94, 1.45, 5.5, 1.5);
  hallLight.position.set(-0.55, 2.25, D / 2 + 1.15);
  roomGroup.add(hallLight);

  // 黄铜门把手
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe6b963, roughness: 0.25, metalness: 0.85 });
  for (const sz of [-0.06, 0.06]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 14), brassMat);
    knob.position.set(doorW - 0.14, 1.02, sz);
    doorPivot.add(knob);
  }
  registerHit(doorLeaf, 'door', '开关玄关木门', '🚪');

  // 走廊尽头背墙（防止向后看穿黑空）
  const hallBack = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.16), wallMat);
  hallBack.position.set(0, H / 2, D / 2 + 2.6);
  roomGroup.add(hallBack);

  // 玄关走廊壁灯
  const hallLampMat = new THREE.MeshStandardMaterial({ color: 0xffe4be, emissive: 0xffba73, emissiveIntensity: 1.1 });
  const hallLamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), hallLampMat);
  hallLamp.position.set(-0.9, 2.35, D / 2 + 1.05);
  roomGroup.add(hallLamp);

  // ---- 屋内吸顶暖光圆灯 ----
  const ceilLampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 0.12, 24),
    new THREE.MeshStandardMaterial({ color: 0xfff3de, emissive: 0xffd296, emissiveIntensity: 1.05, roughness: 0.4 })
  );
  ceilLampShade.position.set(0, H - 0.08, -0.2);
  roomGroup.add(ceilLampShade);

  // =========================================================================
  // 区域 1：左墙书桌电脑区 · 大橘（Claude）工位 (X ≈ -2.35, Z ≈ -0.2)
  // =========================================================================
  const deskGroup = new THREE.Group();
  deskGroup.position.set(-2.55, 0, -0.25);
  roomGroup.add(deskGroup);

  // 实木桌面 + 桌腿 + 抽屉柜
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 2.05), warmWoodMat);
  deskTop.position.set(0, 0.76, 0);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  deskGroup.add(deskTop);

  for (const [lx, lz] of [[-0.4, -0.92], [0.4, -0.92], [-0.4, 0.92], [0.4, 0.92]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.76, 0.06), darkWoodMat);
    leg.position.set(lx, 0.38, lz);
    leg.castShadow = true;
    deskGroup.add(leg);
  }
  const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.48), warmWoodMat);
  drawer.position.set(-0.04, 0.36, 0.68);
  drawer.castShadow = true;
  deskGroup.add(drawer);

  // 主显示器（刷满 Co-authored-by: Claude，403时切换血红屏）
  const monNormalTex = createClaudeMonitorTexture(false);
  const monAlertTex = createClaudeMonitorTexture(true);
  const monScreenMat = new THREE.MeshStandardMaterial({
    map: monNormalTex,
    emissive: 0xffffff,
    emissiveMap: monNormalTex,
    emissiveIntensity: 0.72,
    roughness: 0.22,
  });
  const monFrame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.56, 0.94), metalMat);
  monFrame.position.set(-0.24, 1.18, -0.14);
  monFrame.castShadow = true;
  deskGroup.add(monFrame);
  const monScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.5), monScreenMat);
  monScreen.rotation.y = Math.PI / 2;
  monScreen.position.set(-0.21, 1.18, -0.14);
  deskGroup.add(monScreen);
  const monStand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.12), metalMat);
  monStand.position.set(-0.26, 0.86, -0.14);
  deskGroup.add(monStand);
  registerHit(monScreen, 'monitor', '查看大橘的 Git 署名终端', '💻');

  // 竖放副屏（Antigravity // B08 实时看板）
  const sideMonTex = createSideMonitorTexture();
  const sideScreenMat = new THREE.MeshStandardMaterial({
    map: sideMonTex,
    emissive: 0xffffff,
    emissiveMap: sideMonTex,
    emissiveIntensity: 0.68,
    roughness: 0.22,
  });
  const sideFrame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.4), metalMat);
  sideFrame.position.set(-0.14, 1.16, -0.78);
  sideFrame.rotation.y = 0.28;
  deskGroup.add(sideFrame);
  const sideScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.56), sideScreenMat);
  sideScreen.rotation.y = Math.PI / 2 + 0.28;
  sideScreen.position.set(-0.11, 1.16, -0.77);
  deskGroup.add(sideScreen);

  // 机械键盘 + RGB 灯带
  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.46), metalMat);
  kb.position.set(0.14, 0.805, -0.12);
  deskGroup.add(kb);
  const kbGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.012, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xffa860, emissive: 0xff8838, emissiveIntensity: 0.9 })
  );
  kbGlow.position.set(0.14, 0.822, -0.12);
  deskGroup.add(kbGlow);

  // 暖琥珀鹅颈台灯
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.03, 18), brassMat);
  lampBase.position.set(-0.2, 0.805, 0.72);
  deskGroup.add(lampBase);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.52, 10), brassMat);
  lampStem.position.set(-0.22, 1.06, 0.72);
  lampStem.rotation.z = -0.18;
  deskGroup.add(lampStem);
  const lampHead = new THREE.Mesh(
    new THREE.ConeGeometry(0.15, 0.16, 18, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xd97d42, roughness: 0.4, side: THREE.DoubleSide })
  );
  lampHead.position.set(-0.12, 1.28, 0.68);
  lampHead.rotation.z = -0.45;
  deskGroup.add(lampHead);
  const lampBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffb357, emissiveIntensity: 2.2 })
  );
  lampBulb.position.set(-0.1, 1.24, 0.68);
  deskGroup.add(lampBulb);

  // 橙色方块 Clawd 像素小玩偶（大橘最爱！）
  const clawdMat = new THREE.MeshStandardMaterial({ color: 0xe67a45, roughness: 0.65 });
  const clawd = new THREE.Group();
  clawd.position.set(-0.08, 0.88, 0.36);
  const clawdBody = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.13), clawdMat);
  clawd.add(clawdBody);
  for (const ez of [-0.032, 0.032]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, 0.02), metalMat);
    eye.position.set(0.062, 0.012, ez);
    clawd.add(eye);
  }
  for (const [fx, fz] of [[-0.04, -0.04], [-0.04, 0.04], [0.04, -0.04], [0.04, 0.04]]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.04, 0.025), clawdMat);
    foot.position.set(fx, -0.07, fz);
    clawd.add(foot);
  }
  deskGroup.add(clawd);

  // 大红色 403 FORBIDDEN 物理警报大按钮（可点击互动！）
  const btn403Base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.05, 20), metalMat);
  btn403Base.position.set(0.24, 0.815, 0.38);
  deskGroup.add(btn403Base);
  const btn403CapMat = new THREE.MeshStandardMaterial({
    color: 0xff2a44,
    emissive: 0xff1e38,
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });
  const btn403Cap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.06, 20), btn403CapMat);
  btn403Cap.position.set(0.24, 0.865, 0.38);
  deskGroup.add(btn403Cap);
  registerHit(btn403Cap, 'btn403', '按下大橘的 403 警报红键', '🚨');

  // 403 浮空小标牌
  const badge403 = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createBadgeTexture('403 红键 · 慎按', 'rgba(65,10,18,0.88)', '#ffd2d8', '#ff3b5c'),
      transparent: true,
    })
  );
  badge403.scale.set(0.46, 0.115, 1);
  badge403.position.set(0.24, 1.02, 0.38);
  deskGroup.add(badge403);

  // 书桌上方左墙：漫画X 6 张海报画廊 + 暖白小彩灯串
  const posterFiles = [
    ['claude.jpg', -0.95, 2.15],
    ['chatgpt.jpg', -0.32, 2.18],
    ['gemini.jpg', 0.32, 2.15],
    ['deepseek.jpg', 0.95, 2.18],
    ['grok.jpg', -0.62, 1.58],
    ['xiaofan.jpg', 0.66, 1.62],
  ];
  posterFiles.forEach(([fname, pz, py], idx) => {
    const pTex = texLoader.load(`./assets/posters/${fname}`);
    pTex.colorSpace = THREE.SRGBColorSpace;
    const pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.48, 0.42), creamMat);
    pFrame.position.set(-W / 2 + 0.02, py, pz - 0.15);
    pFrame.rotation.x = (idx % 2 === 0 ? 1 : -1) * 0.03;
    roomGroup.add(pFrame);

    const pArt = new THREE.Mesh(
      new THREE.PlaneGeometry(0.38, 0.44),
      new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.72 })
    );
    pArt.rotation.y = Math.PI / 2;
    pArt.position.set(-W / 2 + 0.036, py, pz - 0.15);
    roomGroup.add(pArt);
  });

  // 暖光串灯（沿着左墙与北墙顶部挂一圈，二次元氛围神级外挂！）
  const fairyBulbs = [];
  const fairyMat = new THREE.MeshStandardMaterial({
    color: 0xfff2cc,
    emissive: 0xffc66e,
    emissiveIntensity: 1.9,
  });
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const z = -2.3 + t * 4.2;
    const sag = Math.sin(t * Math.PI * 3) * 0.12;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), fairyMat);
    bulb.position.set(-W / 2 + 0.06, 2.68 - Math.abs(sag), z);
    roomGroup.add(bulb);
    fairyBulbs.push(bulb);
  }
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const x = -2.6 + t * 5.2;
    const sag = Math.sin(t * Math.PI * 2) * 0.11;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), fairyMat);
    bulb.position.set(x, 2.86 - Math.abs(sag), -D / 2 + 0.08);
    roomGroup.add(bulb);
    fairyBulbs.push(bulb);
  }

  // =========================================================================
  // 区域 2：中央地毯画板区 · 白龙（ChatGPT）工位 (X ≈ -0.45, Z ≈ +0.15)
  // =========================================================================
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 2.15),
    new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.95 })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-0.2, 0.008, 0.15);
  rug.receiveShadow = true;
  roomGroup.add(rug);

  // 白龙画饼白板架（稍往左后错开，零遮挡白龙正脸与双角）
  const wbGroup = new THREE.Group();
  wbGroup.position.set(-1.18, 0, -1.12);
  wbGroup.rotation.y = 0.46;
  roomGroup.add(wbGroup);

  const wbNormalTex = createWhiteboardTexture(false);
  const wbLowTex = createWhiteboardTexture(true);
  const wbMat = new THREE.MeshStandardMaterial({
    map: wbNormalTex,
    roughness: 0.45,
    emissive: 0xffffff,
    emissiveMap: wbNormalTex,
    emissiveIntensity: 0.18,
  });
  const wbBoard = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.76, 0.04), creamMat);
  wbBoard.position.set(0, 1.24, 0);
  wbBoard.castShadow = true;
  wbGroup.add(wbBoard);
  const wbFace = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.7), wbMat);
  wbFace.position.set(0, 1.24, 0.022);
  wbGroup.add(wbFace);
  for (const sx of [-0.42, 0.42]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.92, 8), metalMat);
    leg.position.set(sx, 0.46, -0.045);
    wbGroup.add(leg);
  }

  // 白龙头顶旋转思考光环 (Thinking for 342s...) — 抬高至头顶清爽位置，绝不挡脸和白板
  const thinkingGroup = new THREE.Group();
  thinkingGroup.position.set(-0.36, 1.24, -0.05);
  roomGroup.add(thinkingGroup);

  const thinkRingMat = new THREE.MeshStandardMaterial({
    color: 0xc4b5fd,
    emissive: 0x8b5cf6,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const thinkRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.013, 12, 36), thinkRingMat);
  thinkRing.rotation.x = Math.PI / 2;
  thinkingGroup.add(thinkRing);

  const thinkBadge = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createBadgeTexture('Thinking MAX · 342s', 'rgba(38,20,70,0.85)', '#e9d5ff', '#a78bfa'),
      transparent: true,
    })
  );
  thinkBadge.scale.set(0.52, 0.125, 1);
  thinkBadge.position.set(0, 0.16, 0);
  thinkingGroup.add(thinkBadge);

  // 低矮原木茶几 + 思考强度遥控器（偏右侧摆放，绝不遮挡白龙下半身）
  const coffeeTable = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.045, 0.48), warmWoodMat);
  coffeeTable.position.set(0.32, 0.24, 0.72);
  coffeeTable.castShadow = true;
  coffeeTable.receiveShadow = true;
  roomGroup.add(coffeeTable);
  for (const [tx, tz] of [[-0.31, -0.18], [0.31, -0.18], [-0.31, 0.18], [0.31, 0.18]]) {
    const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.24, 8), darkWoodMat);
    cl.position.set(0.32 + tx, 0.12, 0.72 + tz);
    roomGroup.add(cl);
  }

  const remoteGroup = new THREE.Group();
  remoteGroup.position.set(0.32, 0.29, 0.70);
  remoteGroup.rotation.y = -0.32;
  roomGroup.add(remoteGroup);

  const remoteBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.28), metalMat);
  remoteGroup.add(remoteBody);
  const remoteLedMat = new THREE.MeshStandardMaterial({
    color: 0xa855f7,
    emissive: 0xa855f7,
    emissiveIntensity: 2.2,
  });
  const remoteLed = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.08), remoteLedMat);
  remoteLed.position.set(0, 0.024, -0.05);
  remoteGroup.add(remoteLed);
  registerHit(remoteBody, 'remote', '切白龙思考强度遥控器 (MAX ⇄ LOW)', '🎛️');
  registerHit(remoteLed, 'remote', '切白龙思考强度遥控器 (MAX ⇄ LOW)', '🎛️');

  const remoteBadge = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createBadgeTexture('思考遥控器 · 点切 LOW', 'rgba(26,18,45,0.85)', '#e9d5ff', '#c084fc'),
      transparent: true,
    })
  );
  remoteBadge.scale.set(0.46, 0.11, 1);
  remoteBadge.position.set(0.32, 0.46, 0.70);
  roomGroup.add(remoteBadge);

  // =========================================================================
  // 区域 3：北墙飘窗半空区 · 哈基米（Gemini）工位 (X ≈ 0.28, Z ≈ -1.85)
  // =========================================================================
  // 反重力魔法星环阵
  const antiGravRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.42, 36),
    new THREE.MeshBasicMaterial({
      color: 0xb78cff,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    })
  );
  antiGravRing.rotation.x = -Math.PI / 2;
  antiGravRing.position.set(0.28, 0.02, -1.85);
  roomGroup.add(antiGravRing);

  // 漂浮发光小金香蕉 (精致两头收尖带棕色果蒂弯月香蕉，可点击切全屋氛围灯!)
  const bananaGroup = new THREE.Group();
  bananaGroup.position.set(0.86, 1.15, -1.78);
  roomGroup.add(bananaGroup);
  const bananaMat = new THREE.MeshStandardMaterial({
    color: 0xffe066,
    emissive: 0xffbf00,
    emissiveIntensity: 0.72,
    roughness: 0.28,
    metalness: 0.12,
  });
  const bCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.14, -0.08, 0),
    new THREE.Vector3(-0.04, 0.04, 0),
    new THREE.Vector3(0.06, 0.07, 0),
    new THREE.Vector3(0.15, -0.04, 0),
  ]);
  const bananaGeo = new THREE.TubeGeometry(bCurve, 20, 0.036, 10, false);
  // Taper tips along curve
  const bPos = bananaGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const ring = Math.floor(i / 11);
    const t = ring / 20;
    const center = bCurve.getPoint(Math.min(1, Math.max(0, t)));
    const taper = 0.25 + 0.85 * Math.sin(t * Math.PI);
    bPos.setXYZ(
      i,
      center.x + (bPos.getX(i) - center.x) * taper,
      center.y + (bPos.getY(i) - center.y) * taper,
      center.z + (bPos.getZ(i) - center.z) * taper
    );
  }
  bananaGeo.computeVertexNormals();
  const bananaMesh = new THREE.Mesh(bananaGeo, bananaMat);
  bananaGroup.add(bananaMesh);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.045, 8), darkWoodMat);
  stem.position.set(0.16, -0.05, 0);
  stem.rotation.z = -0.6;
  bananaGroup.add(stem);
  registerHit(bananaMesh, 'banana', '捏哈基米的小金香蕉（切换全屋光影）', '🍌');

  // 窗侧墙面 SOTA #1 发光金奖状
  const sotaTex = createSotaPosterTexture();
  const sotaPoster = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.7),
    new THREE.MeshStandardMaterial({
      map: sotaTex,
      emissive: 0xffffff,
      emissiveMap: sotaTex,
      emissiveIntensity: 0.28,
      roughness: 0.4,
    })
  );
  sotaPoster.position.set(-2.12, 1.82, -D / 2 + 0.04);
  roomGroup.add(sotaPoster);

  // =========================================================================
  // 区域 4：右墙角落日式矮桌 · 大肥鱼（DeepSeek）蒸馏干饭区 (大肥鱼在桌后正脸面对镜头！)
  // =========================================================================
  const eatGroup = new THREE.Group();
  eatGroup.position.set(2.32, 0, 0.38);
  roomGroup.add(eatGroup);

  const lowTable = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 1.15), warmWoodMat);
  lowTable.position.set(0, 0.36, 0);
  lowTable.castShadow = true;
  lowTable.receiveShadow = true;
  eatGroup.add(lowTable);
  for (const [lx, lz] of [[-0.38, -0.48], [0.38, -0.48], [-0.38, 0.48], [0.38, 0.48]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.05), darkWoodMat);
    leg.position.set(lx, 0.18, lz);
    eatGroup.add(leg);
  }

  // 开源蒸馏电饭煲（可点击掀盖喷蒸汽！）
  const cookerGroup = new THREE.Group();
  cookerGroup.position.set(0.08, 0.385, -0.22);
  eatGroup.add(cookerGroup);

  const cookerBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.2, 0.24, 24),
    new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.28, metalness: 0.18 })
  );
  cookerBody.position.y = 0.12;
  cookerBody.castShadow = true;
  cookerGroup.add(cookerBody);

  const cookerBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.184, 0.184, 0.04, 24),
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.35, metalness: 0.35 })
  );
  cookerBand.position.y = 0.2;
  cookerGroup.add(cookerBand);

  const cookerLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.025, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 2.2 })
  );
  cookerLed.position.set(-0.18, 0.14, 0.02);
  cookerLed.rotation.y = Math.PI / 2;
  cookerGroup.add(cookerLed);

  const cookerLidPivot = new THREE.Group();
  cookerLidPivot.position.set(0.16, 0.24, 0);
  cookerGroup.add(cookerLidPivot);
  const cookerLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.18, 0.045, 24),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.25 })
  );
  cookerLid.position.set(-0.16, 0.02, 0);
  cookerLidPivot.add(cookerLid);
  registerHit(cookerBody, 'cooker', '掀开大肥鱼的「蒸馏电饭煲」', '🍚');
  registerHit(cookerLid, 'cooker', '掀开大肥鱼的「蒸馏电饭煲」', '🍚');

  // 冒尖大青花瓷白米饭碗
  const bowlMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22 });
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), bowlMat);
  bowl.position.set(-0.1, 0.50, 0.26);
  eatGroup.add(bowl);
  const riceMound = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    new THREE.MeshStandardMaterial({ color: 0xfffef8, roughness: 0.85 })
  );
  riceMound.position.set(-0.1, 0.49, 0.26);
  eatGroup.add(riceMound);
  // 双筷子
  for (const co of [-0.015, 0.015]) {
    const chop = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.26, 6), warmWoodMat);
    chop.position.set(-0.1 + co, 0.58, 0.28);
    chop.rotation.z = 0.42;
    chop.rotation.x = 0.18;
    eatGroup.add(chop);
  }

  // 蒸馏电饭煲浮空热气文字粒子 (R1 / $0.00 / 蒸馏 / 开源)
  const steamTags = ['蒸馏中', 'R1 · $0.00', '开源白嫖', '+1024权重'];
  const steamSprites = steamTags.map((txt, idx) => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createBadgeTexture(txt, 'rgba(15,35,68,0.82)', '#bae6fd', '#38bdf8'),
        transparent: true,
        opacity: 0.85,
      })
    );
    sp.scale.set(0.42, 0.105, 1);
    sp.position.set(0.08, 0.72 + idx * 0.18, -0.22);
    sp.userData.phase = idx * 1.55;
    eatGroup.add(sp);
    return sp;
  });

  // =========================================================================
  // 区域 5：东北角哥特暗红单人床 · Grok娘（Grok）工位 (X ≈ +2.05, Z ≈ -1.78)
  // =========================================================================
  const bedGroup = new THREE.Group();
  bedGroup.position.set(2.16, 0, -1.78);
  roomGroup.add(bedGroup);

  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 1.38), darkWoodMat);
  bedFrame.position.set(0, 0.17, 0);
  bedFrame.castShadow = true;
  bedFrame.receiveShadow = true;
  bedGroup.add(bedFrame);

  const headboard = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.96, 1.42), darkWoodMat);
  headboard.position.set(0.88, 0.48, 0);
  bedGroup.add(headboard);

  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.18, 1.3),
    new THREE.MeshStandardMaterial({ color: 0xf4ece4, roughness: 0.9 })
  );
  mattress.position.set(-0.02, 0.42, 0);
  mattress.receiveShadow = true;
  bedGroup.add(mattress);

  // 暗红哥特风被子与抱枕
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.11, 1.34),
    new THREE.MeshStandardMaterial({ color: 0x6b1829, roughness: 0.85 })
  );
  blanket.position.set(-0.26, 0.51, 0);
  blanket.castShadow = true;
  bedGroup.add(blanket);

  const pillow = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.15, 0.62),
    new THREE.MeshStandardMaterial({ color: 0x1e1824, roughness: 0.85 })
  );
  pillow.position.set(0.56, 0.57, 0);
  bedGroup.add(pillow);

  // Grok 娘的黑金 X 纹迷你战斧（放在右侧床尾外侧，绝不遮挡 Grok 娘绝美正脸！）
  const axeGroup = new THREE.Group();
  axeGroup.position.set(0.56, 0.56, 0.52);
  axeGroup.rotation.z = 0.34;
  axeGroup.rotation.y = -0.35;
  bedGroup.add(axeGroup);
  const axeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.88, 10), metalMat);
  axeGroup.add(axeHandle);
  const axeBladeMat = new THREE.MeshStandardMaterial({
    color: 0x1e1828,
    emissive: 0xbe123c,
    emissiveIntensity: 0.35,
    metalness: 0.85,
    roughness: 0.22,
  });
  for (const sx of [-1, 1]) {
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.022, 16, 1, false, -0.9, 1.8), axeBladeMat);
    blade.rotation.x = Math.PI / 2;
    blade.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
    blade.position.set(sx * 0.05, 0.30, 0);
    axeGroup.add(blade);
  }
  const axeCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.055), brassMat);
  axeCore.position.set(0, 0.30, 0);
  axeGroup.add(axeCore);
  registerHit(axeHandle, 'axe', '点 Grok 娘的 X 纹战斧（听无过滤器大实话）', '🪓');

  // Grok 发光立架手机屏（真话时间）
  const grokTex = createGrokPhoneTexture();
  const grokScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.68),
    new THREE.MeshStandardMaterial({
      map: grokTex,
      emissive: 0xffffff,
      emissiveMap: grokTex,
      emissiveIntensity: 0.65,
      roughness: 0.22,
    })
  );
  grokScreen.position.set(0.8, 1.32, 0.05);
  grokScreen.rotation.y = -Math.PI / 2;
  bedGroup.add(grokScreen);

  // =========================================================================
  // 区域 6：玄关右侧开放衣帽架（致敬 @chetaslua） + 墙角总电源插头（小凡终极杀器！）
  // =========================================================================
  const rackGroup = new THREE.Group();
  rackGroup.position.set(2.35, 0, 1.98);
  rackGroup.rotation.y = -Math.PI / 2;
  roomGroup.add(rackGroup);

  // 实木衣帽架框架 + 挂杆 + 多彩针织衣服（视觉密度极高！）
  for (const sx of [-0.55, 0.55]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.85, 8), warmWoodMat);
    post.position.set(sx, 0.925, 0);
    rackGroup.add(post);
  }
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.18, 8), metalMat);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0, 1.65, 0);
  rackGroup.add(rail);
  const topShelf = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.04, 0.38), warmWoodMat);
  topShelf.position.set(0, 1.86, 0);
  rackGroup.add(topShelf);

  const coatColors = [0xf4a261, 0xe76f51, 0x8ecae6, 0xb8a1d9, 0xf6d5b0, 0x3b5978];
  coatColors.forEach((col, i) => {
    const cMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.88 });
    const cg = new THREE.Group();
    cg.position.set(-0.42 + i * 0.165, 1.56, 0);
    // Curved hanger + soft draped jacket body
    const hanger = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 12, Math.PI), metalMat);
    hanger.position.y = 0.06;
    cg.add(hanger);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.48 + (i % 2) * 0.12, 6, 10), cMat);
    body.scale.set(0.85, 1.0, 2.35);
    body.position.y = -0.28;
    body.castShadow = true;
    cg.add(body);
    rackGroup.add(cg);
  });

  // 墙角「物理总电源插头」（Z = +2.68, X = +1.15 · 门旁醒目位置！）
  const powerGroup = new THREE.Group();
  powerGroup.position.set(1.18, 0.62, D / 2 - 0.11);
  roomGroup.add(powerGroup);

  const outletPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.03), creamMat);
  powerGroup.add(outletPlate);

  const powerPlug = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.09), metalMat);
  powerPlug.position.set(0, -0.02, -0.05);
  powerGroup.add(powerPlug);

  const powerLedMat = new THREE.MeshStandardMaterial({
    color: 0xff3b5c,
    emissive: 0xff2a44,
    emissiveIntensity: 2.6,
  });
  const powerLed = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 10), powerLedMat);
  powerLed.position.set(0, 0.08, -0.02);
  powerGroup.add(powerLed);

  registerHit(outletPlate, 'power', '小凡手摸【总电源插头】（触发全员秒乖名场面！）', '⚡');
  registerHit(powerPlug, 'power', '小凡手摸【总电源插头】（触发全员秒乖名场面！）', '⚡');

  const powerBadge = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createBadgeTexture('⚡ 全屋算力总电源', 'rgba(65,12,18,0.9)', '#fde047', '#ef4444'),
      transparent: true,
    })
  );
  powerBadge.scale.set(0.54, 0.13, 1);
  powerBadge.position.set(-0.08, 0.36, -0.22);
  powerGroup.add(powerBadge);

  // 玄关左侧灯光开关面板（可点击切换 3 套氛围灯）
  const switchPanel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.03), creamMat);
  switchPanel.position.set(-1.12, 1.32, D / 2 - 0.1);
  roomGroup.add(switchPanel);
  registerHit(switchPanel, 'lightswitch', '按玄关灯开关（切换 深夜暖灯 / 赛博星夜 / 通宵破晓）', '💡');

  // =========================================================================
  // 柔和发光圆形散景浮尘粒子（告别白色方块点，新海诚电影级光斑！）
  // =========================================================================
  const dustCount = 130;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 5.6;
    dustPos[i * 3 + 1] = 0.35 + Math.random() * 2.4;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 4.8;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustCanvas = document.createElement('canvas');
  dustCanvas.width = 64;
  dustCanvas.height = 64;
  const dg = dustCanvas.getContext('2d');
  const dgrad = dg.createRadialGradient(32, 32, 2, 32, 32, 30);
  dgrad.addColorStop(0, 'rgba(255,244,220,1.0)');
  dgrad.addColorStop(0.4, 'rgba(255,224,175,0.55)');
  dgrad.addColorStop(1, 'rgba(255,210,150,0.0)');
  dg.fillStyle = dgrad;
  dg.fillRect(0, 0, 64, 64);
  const dustSpriteTex = new THREE.CanvasTexture(dustCanvas);
  const dustMat = new THREE.PointsMaterial({
    color: 0xffe4be,
    map: dustSpriteTex,
    size: 0.065,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  roomGroup.add(dustPoints);

  // =========================================================================
  // 三时动态光影系统（确保人脸明亮通透、冷暖氛围对比强烈）
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0x7b88c9, 0x5c3b28, 0.72);
  scene.add(hemiLight);

  // 吸顶主暖光（投射柔和阴影）
  const ceilLight = new THREE.PointLight(0xffd5a6, 1.55, 11.5, 1.35);
  ceilLight.position.set(0, 2.75, 0.1);
  ceilLight.castShadow = true;
  ceilLight.shadow.mapSize.set(1024, 1024);
  ceilLight.shadow.bias = -0.0012;
  ceilLight.shadow.radius = 4;
  scene.add(ceilLight);

  // 书桌暖琥珀台灯光（照亮大橘与键盘区）
  const deskLight = new THREE.PointLight(0xffb36b, 3.4, 5.2, 1.5);
  deskLight.position.set(-2.25, 1.35, 0.2);
  scene.add(deskLight);

  // 飘窗月夜冷蓝光（照亮哈基米与白龙形成绝美冷暖对比）
  const winLight = new THREE.PointLight(0x7aa4ff, 1.65, 6.2, 1.4);
  winLight.position.set(0.2, 1.85, -2.15);
  scene.add(winLight);

  // 床尾与电饭煲暖珊瑚补光（照亮大肥鱼与 Grok 娘）
  const bedLight = new THREE.PointLight(0xff9b7a, 1.6, 5.6, 1.5);
  bedLight.position.set(1.95, 1.48, -0.75);
  scene.add(bedLight);

  // 403 红色警报专用动态灯
  const alertLight = new THREE.PointLight(0xff1e38, 0, 9.0, 1.2);
  alertLight.position.set(-1.5, 2.1, 0.0);
  scene.add(alertLight);

  // ---- 状态与控制接口 ----
  // 开屏虚掩 26° + 真透光木格窗，第一秒就看到屋里暖灯与东京夜景；推开时向走廊外侧丝滑拉开 (-1.60 rad)
  let doorTargetAngle = -0.45;
  let doorAngle = -0.45;
  let alert403Timer = 0;
  let cookerSteamBoost = 0;
  let cookerLidOpen = 0;
  let bailongLow = false;
  let moodIndex = 0;
  let grayboxMode = false;

  // 灰盒底坯模式材质缓存（B 键对比）
  const grayMat = new THREE.MeshStandardMaterial({ color: 0xb8bcc4, roughness: 0.85, metalness: 0.05 });
  const savedMats = new Map();

  function applyMood(idx) {
    moodIndex = ((idx % MOODS.length) + MOODS.length) % MOODS.length;
    const m = MOODS[moodIndex];
    scene.background = new THREE.Color(m.bg);
    scene.fog = new THREE.FogExp2(m.fog, 0.048);
    hemiLight.color.setHex(m.hemiSky);
    hemiLight.groundColor.setHex(m.hemiGround);
    hemiLight.intensity = m.hemiInt;
    deskLight.color.setHex(m.deskColor);
    deskLight.intensity = m.deskInt;
    ceilLight.color.setHex(m.ceilColor);
    ceilLight.intensity = m.ceilInt;
    winLight.color.setHex(m.winColor);
    winLight.intensity = m.winInt;
    bedLight.color.setHex(m.bedColor);
    bedLight.intensity = m.bedInt;
    windowBackdropMat.color.setHex(m.winTint);
    return m;
  }
  applyMood(0);

  function setBailongLow(isLow) {
    bailongLow = !!isLow;
    wbMat.map = bailongLow ? wbLowTex : wbNormalTex;
    wbMat.emissiveMap = wbMat.map;
    wbMat.needsUpdate = true;
    thinkingGroup.visible = !bailongLow;
    remoteLedMat.color.setHex(bailongLow ? 0x10b981 : 0xa855f7);
    remoteLedMat.emissive.setHex(bailongLow ? 0x10b981 : 0xa855f7);
    return bailongLow;
  }

  function trigger403(dur = 2.6) {
    alert403Timer = dur;
    monScreenMat.map = monAlertTex;
    monScreenMat.emissiveMap = monAlertTex;
    monScreenMat.needsUpdate = true;
  }

  function triggerCookerBurst() {
    cookerSteamBoost = 2.6;
  }

  function setGraybox(enabled) {
    grayboxMode = !!enabled;
    roomGroup.traverse(obj => {
      if (!obj.isMesh) return;
      if (grayboxMode) {
        if (!savedMats.has(obj)) savedMats.set(obj, obj.material);
        obj.material = grayMat;
      } else if (savedMats.has(obj)) {
        obj.material = savedMats.get(obj);
      }
    });
    return grayboxMode;
  }

  function update(dt, elapsed) {
    // 推门丝滑铰链动画
    doorAngle += (doorTargetAngle - doorAngle) * Math.min(1, dt * 3.8);
    doorPivot.rotation.y = doorAngle;

    // 纱帘微风飘动
    for (const c of curtains) {
      const pos = c.geometry.attributes.position;
      const base = c.userData.basePos;
      const side = c.userData.side;
      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const drop = Math.max(0, 1.0 - (by + 1.1) / 2.2);
        const wave = Math.sin(elapsed * 1.45 + by * 2.4 + side) * 0.045 * drop;
        pos.setZ(i, wave);
        pos.setX(i, bx + wave * 0.35 * side);
      }
      pos.needsUpdate = true;
    }

    // 反重力星环 & 金香蕉漂浮旋转
    antiGravRing.rotation.z = elapsed * 0.65;
    bananaGroup.position.y = 1.16 + Math.sin(elapsed * 2.3) * 0.08;
    bananaGroup.rotation.y = elapsed * 1.1;

    // 白龙头顶思考环旋转
    if (thinkingGroup.visible) {
      thinkRing.rotation.z = elapsed * 2.4;
      thinkingGroup.position.y = 1.24 + Math.sin(elapsed * 2.2) * 0.03;
    }

    // 电饭煲掀盖与热气文字上升
    if (cookerSteamBoost > 0) cookerSteamBoost = Math.max(0, cookerSteamBoost - dt);
    const targetLid = cookerSteamBoost > 0 ? 0.85 : 0.0;
    cookerLidOpen += (targetLid - cookerLidOpen) * Math.min(1, dt * 7);
    cookerLidPivot.rotation.z = -cookerLidOpen;

    const steamSpeed = cookerSteamBoost > 0 ? 1.55 : 0.42;
    for (const sp of steamSprites) {
      const cycle = ((elapsed * steamSpeed + sp.userData.phase) % 2.4) / 2.4;
      sp.position.y = 0.68 + cycle * (cookerSteamBoost > 0 ? 0.95 : 0.68);
      sp.position.x = 0.08 + Math.sin(elapsed * 2.1 + sp.userData.phase) * 0.09;
      sp.material.opacity = Math.sin(cycle * Math.PI) * (cookerSteamBoost > 0 ? 0.98 : 0.72);
    }

    // 403 红灯脉冲
    if (alert403Timer > 0) {
      alert403Timer = Math.max(0, alert403Timer - dt);
      alertLight.intensity = (0.5 + 0.5 * Math.sin(elapsed * 18)) * 5.2;
      btn403Cap.position.y = 0.845;
      if (alert403Timer === 0) {
        alertLight.intensity = 0;
        btn403Cap.position.y = 0.865;
        monScreenMat.map = monNormalTex;
        monScreenMat.emissiveMap = monNormalTex;
        monScreenMat.needsUpdate = true;
      }
    }

    // 体积浮尘微漂
    const dp = dustGeo.attributes.position;
    for (let i = 0; i < dustCount; i++) {
      let y = dp.getY(i) + dt * 0.035;
      if (y > 2.85) y = 0.32;
      dp.setY(i, y);
      dp.setX(i, dp.getX(i) + Math.sin(elapsed * 0.5 + i) * dt * 0.015);
    }
    dp.needsUpdate = true;
  }

  return {
    roomGroup,
    interactables,
    applyMood,
    get moodIndex() { return moodIndex; },
    setDoorOpen: (open) => { doorTargetAngle = open ? -1.60 : -0.45; },
    get isDoorOpen() { return doorTargetAngle < -0.9; },
    setBailongLow,
    get isBailongLow() { return bailongLow; },
    trigger403,
    triggerCookerBurst,
    setGraybox,
    get isGraybox() { return grayboxMode; },
    update,
  };
}

// B08《深夜推开 AI 娘休息室》6 位全员 3D 绑骨角色加载器、骨骼动画混合器与互动表演控制器
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createBadgeTexture } from './textures.js';

export const CAST_SPECS = [
  {
    key: 'daju',
    name: '大橘 · Claude',
    zone: '书桌电脑区',
    color: '#ff944d',
    model: './assets/models/daju_rigged.glb',
    pos: [-1.72, 0.0, 0.08],
    rotY: 0.85, // 3/4 侧对书桌与屋中，全景与特写都清晰露出大橘绝美正脸+双屏+403红键！
    interactRotY: 0.92,
    scale: 1.0,
    defaultAnim: 'work',
    hoverText: '戳一下大橘（Claude · 署名狂魔）',
    hoverIcon: '🍊',
    badge: 'Claude · 大橘',
    badgeBg: 'rgba(62,28,12,0.86)',
    badgeBorder: '#ff944d',
    floatAmp: 0.0,
  },
  {
    key: 'bailong',
    name: '白龙 · ChatGPT',
    zone: '中央地毯画板区',
    color: '#c4b5fd',
    model: './assets/models/bailong_rigged.glb',
    pos: [-0.36, 0.01, -0.05],
    rotY: 0.16,
    interactRotY: 0.08,
    scale: 1.0,
    defaultAnim: 'work', // MAX 思考神神叨叨挥手态
    hoverText: '戳一下白龙（ChatGPT · 思考强度 MAX）',
    hoverIcon: '🐉',
    badge: 'ChatGPT · 白龙',
    badgeBg: 'rgba(38,24,68,0.86)',
    badgeBorder: '#c4b5fd',
    floatAmp: 0.0,
  },
  {
    key: 'hakimi',
    name: '哈基米 · Gemini',
    zone: '北墙飘窗半空区',
    color: '#d8b4fe',
    model: './assets/models/hakimi_rigged.glb',
    pos: [0.28, 0.36, -1.85], // 反重力离地悬浮 36cm！
    rotY: 0.05,
    interactRotY: 0.05,
    scale: 0.98,
    defaultAnim: 'work', // 空中轻蹬摆腿反重力态
    hoverText: '戳一下哈基米（Gemini · 反重力摸鱼）',
    hoverIcon: '🐱',
    badge: 'Gemini · 哈基米',
    badgeBg: 'rgba(46,20,76,0.86)',
    badgeBorder: '#e879f9',
    floatAmp: 0.085,
  },
  {
    key: 'dafeiyu',
    name: '大肥鱼 · DeepSeek',
    zone: '右墙电饭煲干饭区',
    color: '#7dd3fc',
    model: './assets/models/dafeiyu_rigged.glb',
    pos: [1.46, 0.0, 0.32], // 站在电饭煲矮桌左侧边沿，绝美全脸+白围裙+蓝鲸尾+热气电饭煲100%无遮挡同框！
    rotY: -0.52,
    interactRotY: -0.62,
    scale: 0.96,
    defaultAnim: 'work', // 开心晃脑干饭态
    hoverText: '戳一下大肥鱼（DeepSeek · 蒸馏干饭）',
    hoverIcon: '🐳',
    badge: 'DeepSeek · 大肥鱼',
    badgeBg: 'rgba(12,38,72,0.86)',
    badgeBorder: '#38bdf8',
    floatAmp: 0.0,
  },
  {
    key: 'grok',
    name: 'Grok娘 · Grok',
    zone: '哥特暗红床尾区',
    color: '#fb7185',
    model: './assets/models/grok_rigged.glb',
    pos: [1.62, 0.56, -1.62], // 站在软床尾上气鼓鼓拆台！
    rotY: -0.52,
    interactRotY: -0.52,
    scale: 0.96,
    defaultAnim: 'work', // 叉腰挑衅跺脚态
    hoverText: '戳一下 Grok 娘（无过滤器真话担当）',
    hoverIcon: '🦇',
    badge: 'Grok · Grok娘',
    badgeBg: 'rgba(66,12,24,0.86)',
    badgeBorder: '#fb7185',
    floatAmp: 0.0,
  },
  {
    key: 'xiaofan',
    name: '小凡 · 人类老板',
    zone: '墙角总电源插头',
    color: '#f9a8d4',
    model: './assets/models/xiaofan_rigged.glb',
    pos: [0.68, 0.0, 1.98], // 站在总电源插头左侧，正脸+粉色猫耳耳机+插头红灯完整同框不遮挡！
    rotY: -2.42,
    interactRotY: -2.35,
    scale: 1.0,
    defaultAnim: 'idle',
    hoverText: '戳一下小凡（手摸总电源威慑全员！）',
    hoverIcon: '🎧',
    badge: '小凡 · 手握总电源',
    badgeBg: 'rgba(72,22,48,0.88)',
    badgeBorder: '#f9a8d4',
    floatAmp: 0.0,
  },
];

export async function loadDormCast(scene, interactables) {
  const loader = new GLTFLoader();
  const castGroup = new THREE.Group();
  castGroup.name = 'AICast';
  scene.add(castGroup);

  const actors = {};
  const grayMat = new THREE.MeshStandardMaterial({ color: 0xc2c6cf, roughness: 0.85 });
  const savedMats = new Map();

  async function loadOne(spec) {
    const root = new THREE.Group();
    root.name = `Actor_${spec.key}`;
    root.position.set(...spec.pos);
    root.rotation.y = spec.rotY;
    castGroup.add(root);

    // 脚底温柔接触阴影光盘（不浮空，接地感瞬间翻倍）
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 24),
      new THREE.MeshBasicMaterial({
        color: 0x140d1d,
        transparent: true,
        opacity: spec.floatAmp > 0 ? 0.22 : 0.36,
        depthWrite: false,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = spec.floatAmp > 0 ? -spec.pos[1] + 0.014 : 0.012;
    root.add(shadowDisc);

    // 极简清爽小名牌（缩小 35%，绝不抢戏挡白板和人脸）
    const nameBadge = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createBadgeTexture(spec.badge, spec.badgeBg, '#fff7ed', spec.badgeBorder),
        transparent: true,
        opacity: 0.82,
      })
    );
    nameBadge.scale.set(0.38, 0.095, 1);
    nameBadge.position.set(0, 1.08, 0);
    root.add(nameBadge);

    let modelObj = null;
    let mixer = null;
    const actions = {};
    let currentActionName = '';
    let boneCount = 0;

    try {
      const gltf = await loader.loadAsync(spec.model);
      modelObj = gltf.scene;
      modelObj.scale.setScalar(spec.scale);
      modelObj.traverse(obj => {
        if (obj.isBone) boneCount++;
        if (obj.isMesh) {
          // 脚底已有柔美接触阴影盘；关闭高模投射阴影可防自阴影锯齿并让 FPS 直接翻倍至 60+！
          obj.castShadow = false;
          obj.receiveShadow = true;
          // 柔和番剧二次元肤质调校：防止过度金属感发暗，保留清透萌系黏土人光泽
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach(m => {
            if (!m) return;
            if (m.map) {
              m.map.colorSpace = THREE.SRGBColorSpace;
              m.map.generateMipmaps = false;
              m.map.minFilter = THREE.LinearFilter;
              m.map.magFilter = THREE.LinearFilter;
              m.map.needsUpdate = true;
            }
            if ('roughness' in m) m.roughness = Math.max(0.58, m.roughness || 0.72);
            if ('metalness' in m) m.metalness = Math.min(0.08, m.metalness || 0.0);
            if ('emissive' in m && m.map) {
              // 极轻微通透暖白自发光底光，保证深夜室内脸部永远水润白皙不发灰黑！
              m.emissive = new THREE.Color(0x201a24);
              m.emissiveMap = m.map;
              m.emissiveIntensity = 0.24;
            }
            m.needsUpdate = true;
          });
        }
      });
      root.add(modelObj);

      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(modelObj);
        gltf.animations.forEach(clip => {
          actions[clip.name] = mixer.clipAction(clip);
        });
      }
    } catch (err) {
      console.warn(`[CAST] Failed to load ${spec.model}:`, err);
      // Graceful placeholder if model missing
      const ph = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.22, 0.45, 8, 16),
        new THREE.MeshStandardMaterial({ color: spec.color })
      );
      ph.position.y = 0.48;
      root.add(ph);
    }

    // 透明碰撞点击盒（保证点击角色极其灵敏不点空）
    const hitBox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 1.02, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.y = 0.51;
    hitBox.userData.interactId = `actor:${spec.key}`;
    hitBox.userData.interactLabel = spec.hoverText;
    hitBox.userData.interactIcon = spec.hoverIcon;
    root.add(hitBox);
    interactables.push(hitBox);

    const actor = {
      spec,
      root,
      modelObj,
      nameBadge,
      mixer,
      actions,
      boneCount,
      animNames: Object.keys(actions),
      targetRotY: spec.rotY,
      baseY: spec.pos[1],
      jumpVel: 0,
      jumpOffset: 0,
      spinTimer: 0,
      playAnim(name, fade = 0.28, timeScale = 1.0) {
        const target = actions[name] || actions.idle || Object.values(actions)[0];
        if (!target) return;
        if (currentActionName === name && target.isRunning()) {
          target.timeScale = timeScale;
          return;
        }
        const prev = actions[currentActionName];
        target.reset();
        target.timeScale = timeScale;
        target.fadeIn(fade);
        target.play();
        if (prev && prev !== target) prev.fadeOut(fade);
        currentActionName = name;
      },
      facePoint(wx, wz) {
        const dx = wx - root.position.x;
        const dz = wz - root.position.z;
        actor.targetRotY = Math.atan2(dx, dz);
      },
      resetFacing() {
        actor.targetRotY = spec.rotY;
      },
      hop(power = 2.6) {
        actor.jumpVel = power;
      },
      spin(dur = 0.85) {
        actor.spinTimer = dur;
      },
      setVisible(v) {
        root.visible = v;
      },
    };

    actor.playAnim(spec.defaultAnim, 0.05);
    actors[spec.key] = actor;
  }

  await Promise.all(CAST_SPECS.map(loadOne));

  function setAllPanicSalute(active) {
    ['daju', 'bailong', 'hakimi', 'dafeiyu', 'grok'].forEach(k => {
      const a = actors[k];
      if (!a) return;
      if (active) {
        // 全体惊慌跳起 → 转头面向小凡（电源插头方向）立正举手求饶！
        a.hop(2.8);
        a.facePoint(0.88, 2.08);
        a.playAnim('panic', 0.18, 1.15);
      } else {
        a.resetFacing();
        a.playAnim(a.spec.defaultAnim, 0.35, 1.0);
      }
    });
  }

  function setGraybox(enabled) {
    castGroup.traverse(obj => {
      if (!obj.isMesh || !obj.material || obj.material.visible === false) return;
      if (enabled) {
        if (!savedMats.has(obj)) savedMats.set(obj, obj.material);
        obj.material = grayMat;
      } else if (savedMats.has(obj)) {
        obj.material = savedMats.get(obj);
      }
    });
  }

  function update(dt, elapsed) {
    Object.values(actors).forEach((a, idx) => {
      if (a.mixer) a.mixer.update(dt);

      // 丝滑朝向插值（自动走最短角度差）
      let diff = a.targetRotY - a.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      a.root.rotation.y += diff * Math.min(1, dt * 6.5);

      // 旋转小彩蛋（如哈基米半空欢快转圈）
      if (a.spinTimer > 0) {
        a.spinTimer = Math.max(0, a.spinTimer - dt);
        if (a.modelObj) a.modelObj.rotation.y += dt * Math.PI * 2.4;
      } else if (a.modelObj && Math.abs(a.modelObj.rotation.y) > 0.01) {
        a.modelObj.rotation.y *= Math.max(0, 1 - dt * 8);
      }

      // 弹性小跳物理
      if (a.jumpOffset > 0 || a.jumpVel > 0) {
        a.jumpOffset += a.jumpVel * dt;
        a.jumpVel -= 14.5 * dt;
        if (a.jumpOffset <= 0) {
          a.jumpOffset = 0;
          a.jumpVel = 0;
        }
      }

      const floatY = a.spec.floatAmp > 0 ? Math.sin(elapsed * 2.4 + idx) * a.spec.floatAmp : 0;
      a.root.position.y = a.baseY + floatY + a.jumpOffset;
    });
  }

  return {
    castGroup,
    actors,
    setAllPanicSalute,
    setGraybox,
    update,
  };
}

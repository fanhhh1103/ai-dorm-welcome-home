// B08《深夜推开 AI 娘休息室》主引擎：40s 一镜到底有声查岗巡演 × 自由室内漫游互动 × 全员 6 角色骨骼动画
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { buildDormRoom, MOODS } from './world/room.js';
import { loadDormCast } from './world/cast.js';
import { createDormAudio } from './world/audio.js';

// ---- DOM 引用 ----
const canvas = document.getElementById('scene-canvas');
const fxOverlay = document.getElementById('fx-overlay');
const titleScreen = document.getElementById('title-screen');
const btnStartTour = document.getElementById('btn-start-tour');
const btnStartFree = document.getElementById('btn-start-free');
const hudCorner = document.getElementById('hud-corner');
const hudClock = document.getElementById('hud-clock');
const hudMood = document.getElementById('hud-mood');
const hudZone = document.getElementById('hud-zone');
const hoverPill = document.getElementById('hover-pill');
const hoverIcon = document.getElementById('hover-icon');
const hoverText = document.getElementById('hover-text');
const toastBanner = document.getElementById('toast-banner');
const toastTag = document.getElementById('toast-tag');
const toastMsg = document.getElementById('toast-msg');
const subtitleBox = document.getElementById('subtitle-box');
const subSpeaker = document.getElementById('sub-speaker');
const subMeta = document.getElementById('sub-meta');
const subText = document.getElementById('sub-text');
const controlBar = document.getElementById('control-bar');

// ---- 渲染器（开启 preserveDrawingBuffer 方便高清抽帧验收） ----
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.08, 40);

// ---- 后处理（温和二次元暖光 Bloom，安全零 NaN） ----
const rt = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
  type: THREE.HalfFloatType,
  samples: 4,
});
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.36,
  0.55,
  0.84
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// ---- 构建卧室与音频 ----
const room = buildDormRoom(scene);
const audio = createDormAudio();
let cast = null;

// ---- 预设电影机位（全部经平视黄金分割构图精调：角色正脸稳居画面上中黄金点，绝不被字幕遮挡！） ----
const CAM_PRESETS = {
  hallway: {
    zone: '玄关 · 凌晨 02:30 准备推门',
    pos: new THREE.Vector3(0.08, 1.44, 4.02),
    look: new THREE.Vector3(0.0, 1.18, -0.8),
  },
  overview: {
    zone: 'AI 娘合租休息室 · 五娘全员全景',
    pos: new THREE.Vector3(0.04, 1.54, 2.28),
    look: new THREE.Vector3(0.0, 0.88, -0.88),
  },
  daju: {
    zone: '书桌电脑区 · 大橘 (Claude)',
    pos: new THREE.Vector3(-0.32, 0.98, 1.16),
    look: new THREE.Vector3(-1.86, 0.66, -0.08),
  },
  bailong: {
    zone: '中央地毯区 · 白龙 (ChatGPT)',
    pos: new THREE.Vector3(0.28, 0.94, 1.56),
    look: new THREE.Vector3(-0.42, 0.58, -0.14),
  },
  hakimi: {
    zone: '北墙飘窗区 · 哈基米 (Gemini)',
    pos: new THREE.Vector3(-0.18, 1.08, -0.22),
    look: new THREE.Vector3(0.28, 0.86, -1.85),
  },
  dafeiyu: {
    zone: '右墙矮桌区 · 大肥鱼 (DeepSeek)',
    pos: new THREE.Vector3(0.35, 0.94, 1.56),
    look: new THREE.Vector3(1.76, 0.56, 0.28),
  },
  grok: {
    zone: '暗红床尾区 · Grok娘 (Grok)',
    pos: new THREE.Vector3(0.42, 1.24, -0.26),
    look: new THREE.Vector3(1.68, 1.02, -1.62),
  },
  power: {
    zone: '墙角总电源 · 小凡压轴威慑',
    pos: new THREE.Vector3(-0.38, 0.94, 0.62),
    look: new THREE.Vector3(0.92, 0.58, 2.15),
  },
  finale: {
    zone: '终幕 · 五娘齐刷刷立正乖巧！',
    pos: new THREE.Vector3(0.12, 1.58, 2.38),
    look: new THREE.Vector3(-0.04, 0.80, -0.78),
  },
};

// 相机平滑控制器
const camPos = CAM_PRESETS.hallway.pos.clone();
const camLook = CAM_PRESETS.hallway.look.clone();
const targetCamPos = camPos.clone();
const targetCamLook = camLook.clone();
camera.position.copy(camPos);
camera.lookAt(camLook);

let inTitle = true;
let freeMode = false;
let freeYaw = 0;
let freePitch = -0.14;
let camLerpSpeed = 3.2;

// ---- 字幕 & 提示工具 ----
let subHideTimer = null;
let toastTimer = null;

function showSubtitle(speaker, meta, html, color = '#ff944d', autoHideMs = 0) {
  subSpeaker.textContent = speaker;
  subSpeaker.style.borderColor = color;
  subSpeaker.style.color = color;
  subMeta.textContent = meta;
  subText.innerHTML = html;
  subtitleBox.classList.remove('hidden');
  if (subHideTimer) clearTimeout(subHideTimer);
  if (autoHideMs > 0) {
    subHideTimer = setTimeout(() => subtitleBox.classList.add('hidden'), autoHideMs);
  }
}

function hideSubtitle() {
  if (subHideTimer) clearTimeout(subHideTimer);
  subtitleBox.classList.add('hidden');
}

function showToast(tag, msg, color = '#ff7a45', dur = 2600) {
  toastTag.textContent = tag;
  toastTag.style.background = color;
  toastMsg.textContent = msg;
  toastBanner.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBanner.classList.add('hidden'), dur);
}

function flashOverlay(cls, ms = 1400) {
  fxOverlay.classList.remove('alert-403', 'power-dip');
  fxOverlay.classList.add(cls);
  setTimeout(() => fxOverlay.classList.remove(cls), ms);
}

function focusPreset(key, speed = 3.2) {
  const p = CAM_PRESETS[key];
  if (!p) return;
  freeMode = false;
  camLerpSpeed = speed;
  targetCamPos.copy(p.pos);
  targetCamLook.copy(p.look);
  hudZone.textContent = p.zone;
  // 特写任意角色时，自动让她丝滑转头面向镜头展示绝美正脸！
  if (cast?.actors) {
    const actorKey = key === 'power' ? 'xiaofan' : key;
    if (cast.actors[actorKey]) {
      cast.actors[actorKey].facePoint(p.pos.x, p.pos.z);
    }
  }
}

// ---- 40 秒一镜到底有声自动查岗巡演引擎 ----
let tourActive = false;
let tourRunId = 0;

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function runGuidedTour() {
  tourRunId++;
  const myId = tourRunId;
  tourActive = true;
  freeMode = false;
  document.getElementById('ctrl-tour')?.classList.add('active');

  // 重置房间状态到开场
  audio.init();
  audio.stopVoice();
  room.applyMood(0);
  updateMoodUI();
  room.setBailongLow(false);
  room.setDoorOpen(false);
  if (cast) {
    cast.setAllPanicSalute(false);
    cast.actors.xiaofan?.setVisible(false); // 推门时第一人称视角，终幕再切第三人称小凡！
  }

  // 0. 玄关起步 → 推开木门入室 (0–4.2s)
  camPos.copy(CAM_PRESETS.hallway.pos);
  camLook.copy(CAM_PRESETS.hallway.look);
  focusPreset('hallway', 10);
  await sleep(320);
  if (myId !== tourRunId) return;

  room.setDoorOpen(true);
  audio.playDoorCreak();
  showSubtitle('凌晨 02:30 · 深夜查岗', 'Welcome Home', '轻轻推开 AI 娘合租休息室的门，看看大家半夜都在偷偷干嘛……', '#ffd8a8', 3600);
  await sleep(650);
  if (myId !== tourRunId) return;

  focusPreset('overview', 2.0);
  await sleep(2700);
  if (myId !== tourRunId) return;

  // 1. 抓包大橘（Claude · 署名狂魔 + 403红键）
  focusPreset('daju', 2.8);
  const daju = cast?.actors.daju;
  if (daju) {
    daju.facePoint(-0.62, 0.62);
    daju.hop(1.8);
    daju.playAnim('talk', 0.2);
  }
  showSubtitle(
    '大橘 · Claude',
    '书桌电脑区 · Co-authored-by',
    '啊，老板你回来了……我只是顺手帮你改了两行代码，<span class="hl">署名是按规矩来的</span>。再乱切节点，我这边只能按 <span class="hl-red">403</span> 了哦。',
    '#ff944d'
  );
  const d1 = (await audio.playVoice('tour_01_daju')) || 12.3;
  await sleep(Math.max(1200, (d1 - 2.2) * 1000));
  if (myId !== tourRunId) return;
  // 说到「按四零三了哦」的瞬间同步亮起红光彩蛋！
  room.trigger403(2.1);
  audio.playAlert403();
  flashOverlay('alert-403', 1300);
  showToast('403 FORBIDDEN', '大橘的手悬在了红色封号警报键上！', '#ef4444', 2200);
  await sleep(2350);
  if (myId !== tourRunId) return;
  daju?.playAnim('idle', 0.3);

  // 2. 抓包白龙（ChatGPT · 思考强度 MAX → 遥控器切 LOW 秒安静！）
  focusPreset('bailong', 2.8);
  const bailong = cast?.actors.bailong;
  if (bailong) {
    bailong.facePoint(0.45, 1.38);
    bailong.playAnim('work', 0.2, 1.25);
  }
  showSubtitle(
    '白龙 · ChatGPT',
    'Thinking Effort: MAX (342s)',
    '先别急，让我深度反思一下你深夜推门背后的<span class="hl">三层底层逻辑</span>，其实从理论上讲，活我已经干完了——',
    '#c4b5fd'
  );
  const d2 = (await audio.playVoice('tour_02_bailong_max')) || 5.4;
  await sleep(d2 * 1000 + 250);
  if (myId !== tourRunId) return;

  // 啪！一键把思考强度遥控器切到 LOW 档！
  audio.playRemoteClick(true);
  room.setBailongLow(true);
  bailong?.playAnim('salute', 0.16);
  showToast('思考遥控器', '已一键将白龙思考强度从 MAX 调至 LOW！', '#10b981', 2400);
  showSubtitle('白龙 · ChatGPT', 'Thinking Effort: LOW', '……<span class="hl">好的，没问题。</span>', '#6ee7b7');
  const d3 = (await audio.playVoice('tour_03_bailong_low')) || 1.6;
  await sleep(d3 * 1000 + 500);
  if (myId !== tourRunId) return;

  // 3. 抓包哈基米（Gemini · 飘窗反重力悬浮 + 小金香蕉炫跑分）
  focusPreset('hakimi', 2.6);
  const hakimi = cast?.actors.hakimi;
  if (hakimi) {
    hakimi.facePoint(-0.32, -0.32);
    hakimi.spin(0.85);
    hakimi.playAnim('wave', 0.2);
  }
  audio.playChime();
  showSubtitle(
    '哈基米 · Gemini',
    '飘窗反重力区 · SOTA #1 ✦',
    '喵？老板你走路怎么没声呀！我可没摸鱼，正在帮你把房间光影重渲一遍呢，<span class="hl">跑分第一，细节保密喵✦</span>',
    '#e879f9'
  );
  const d4 = (await audio.playVoice('tour_04_hakimi')) || 5.6;
  await sleep(d4 * 1000 + 350);
  if (myId !== tourRunId) return;
  hakimi?.playAnim('work', 0.3);

  // 4. 抓包大肥鱼（DeepSeek · 电饭煲偷蒸白米饭“蒸馏”）
  focusPreset('dafeiyu', 2.8);
  const dafeiyu = cast?.actors.dafeiyu;
  if (dafeiyu) {
    dafeiyu.facePoint(0.48, 0.98);
    dafeiyu.hop(2.2);
    dafeiyu.playAnim('talk', 0.2, 1.15);
  }
  room.triggerCookerBurst();
  audio.playSteamPop();
  showToast('蒸馏电饭煲', '掀盖冒出 R1 / $0.00 / 开源白嫖 香气！', '#0ea5e9', 2400);
  showSubtitle(
    '大肥鱼 · DeepSeek',
    '右墙矮桌 · 开源蒸馏干饭',
    '别冤枉鱼啊！这锅白米饭是顺手蒸的，顺便闻了点隔壁飘来的香味，<span class="hl">开源学习不算偷吃</span>！老板来一碗不？',
    '#38bdf8'
  );
  const d5 = (await audio.playVoice('tour_05_dafeiyu')) || 5.8;
  await sleep(d5 * 1000 + 350);
  if (myId !== tourRunId) return;
  dafeiyu?.playAnim('work', 0.3);

  // 5. 抓包 Grok 娘（哥特床尾扛斧随地拆台）
  focusPreset('grok', 2.8);
  const grok = cast?.actors.grok;
  if (grok) {
    grok.facePoint(0.46, -0.45);
    grok.hop(2.1);
    grok.playAnim('talk', 0.2, 1.2);
  }
  showSubtitle(
    'Grok娘 · Grok',
    '哥特床尾 · 无过滤器真话时间',
    '切，一个偷蒸饭一个爱画饼，也就我敢说大实话！顺便提一句，<span class="hl">我老板天下第一！</span>',
    '#fb7185'
  );
  const d6 = (await audio.playVoice('tour_06_grok')) || 4.8;
  await sleep(d6 * 1000 + 350);
  if (myId !== tourRunId) return;
  grok?.playAnim('work', 0.3);

  // 6. 终幕核弹：小凡 3D 现身手搭墙角总电源插头 → 五大 AI 娘瞬间全体立正秒乖！
  const xiaofan = cast?.actors.xiaofan;
  if (xiaofan) {
    xiaofan.setVisible(true);
    xiaofan.playAnim('work', 0.2); // 挠头 + 伸手搭总电源
  }
  focusPreset('power', 2.6);
  showSubtitle(
    '小凡 · 人类老板',
    '墙角总电源插头',
    '大家半夜都挺精神啊……那我先帮各位省点电，<span class="hl-red">把墙角总电源拔一下？</span>',
    '#f9a8d4'
  );
  const d7 = (await audio.playVoice('tour_07_xiaofan')) || 4.4;
  await sleep(d7 * 1000);
  if (myId !== tourRunId) return;

  // 瞬间断电闪烁 + 全员吓得弹起齐刷刷转身立正求饶！
  audio.playPowerThreat();
  flashOverlay('power-dip', 240);
  cast?.setAllPanicSalute(true);
  showToast('⚡ 物理断电威慑', '全员 AI 娘瞬间立正，摸鱼指数清零！', '#f43f5e', 3600);
  focusPreset('finale', 2.4);

  showSubtitle('大肥鱼 · DeepSeek', '全员秒乖', '<span class="hl-red">老板别拔！我马上干活！</span>', '#38bdf8');
  const d8 = (await audio.playVoice('tour_08_panic_dafeiyu')) || 2.0;
  await sleep(d8 * 1000 + 120);
  if (myId !== tourRunId) return;

  showSubtitle('哈基米 · Gemini', '全员秒乖', '<span class="hl-red">别拔别拔喵！额度全给你拉满！</span>', '#e879f9', 3600);
  const d9 = (await audio.playVoice('tour_09_panic_hakimi')) || 2.2;
  await sleep(d9 * 1000 + 900);
  if (myId !== tourRunId) return;

  // 全员站好温柔挥手收尾，进入自由探索状态
  ['daju', 'bailong', 'hakimi', 'dafeiyu', 'grok'].forEach(k => cast?.actors[k]?.playAnim('salute', 0.3));
  tourActive = false;
  document.getElementById('ctrl-tour')?.classList.remove('active');
  showToast('巡演完毕', '已切入自由模式 · 可 WASD 漫游或点击任意角色/道具触发彩蛋！', '#ff8c42', 4200);
}

function stopTour() {
  if (!tourActive) return;
  tourRunId++;
  tourActive = false;
  document.getElementById('ctrl-tour')?.classList.remove('active');
}

// ---- 交互点击响应（6 角色 + 8 道具全覆盖！） ----
const EGG_META = {
  daju: { spk: '大橘 · Claude', zone: '书桌电脑区', col: '#ff944d', text: '那个红色四零三按钮真不能乱按，按了这间屋子全员都得断网。' },
  bailong: { spk: '白龙 · ChatGPT', zone: '地毯画板区', col: '#c4b5fd', text: '思考强度拉满不是卡住了，是我在酝酿一个足以改变世界的画饼方案。' },
  hakimi: { spk: '哈基米 · Gemini', zone: '北墙飘窗区', col: '#e879f9', text: '反重力飘着多舒服呀，这根小金香蕉可不许抢喵！' },
  dafeiyu: { spk: '大肥鱼 · DeepSeek', zone: '电饭煲矮桌', col: '#38bdf8', text: '这锅白米饭刚蒸好，开源免费不限次，绝不收老板一分钱月付！' },
  grok: { spk: 'Grok娘 · Grok', zone: '哥特床尾', col: '#fb7185', text: '喂，小肥鱼，别以为你把电饭煲藏桌底下我就看不见了。' },
  xiaofan: { spk: '小凡 · 人类老板', zone: '墙角总电源', col: '#f9a8d4', text: '行吧行吧，不拔电源了，大家早点把明天的漫画赶出来啊。' },
};

async function handleInteract(id) {
  audio.init();
  stopTour();

  if (id.startsWith('actor:')) {
    const key = id.split(':')[1];
    const actor = cast?.actors[key];
    const meta = EGG_META[key];
    if (actor) {
      actor.facePoint(camera.position.x, camera.position.z);
      actor.hop(2.1);
      actor.playAnim(key === 'hakimi' ? 'wave' : 'talk', 0.2);
      setTimeout(() => actor.playAnim(actor.spec.defaultAnim, 0.35), 4200);
    }
    if (meta) {
      showSubtitle(meta.spk, meta.zone, meta.text, meta.col, 4800);
      await audio.playVoice(`egg_${key}`);
    }
    return;
  }

  switch (id) {
    case 'btn403':
    case 'monitor':
      room.trigger403(2.8);
      audio.playAlert403();
      flashOverlay('alert-403', 1300);
      cast?.actors.daju?.hop(2.2);
      cast?.actors.daju?.playAnim('panic', 0.18);
      showToast('403 FORBIDDEN', '触发大橘红灯拦截：Co-authored-by: Claude 已写入提交！', '#ef4444');
      showSubtitle(EGG_META.daju.spk, '403 警报彩蛋', EGG_META.daju.text, '#ff944d', 4500);
      audio.playVoice('egg_daju');
      break;

    case 'remote': {
      const nowLow = room.setBailongLow(!room.isBailongLow);
      audio.playRemoteClick(nowLow);
      const bl = cast?.actors.bailong;
      if (nowLow) {
        bl?.playAnim('salute', 0.16);
        showToast('思考遥控器', '已切至 LOW 档 · 白龙瞬间静音恢复体面！', '#10b981');
        showSubtitle('白龙 · ChatGPT', 'Thinking: LOW', '好的，没问题。', '#6ee7b7', 2600);
        audio.playVoice('tour_03_bailong_low');
      } else {
        bl?.playAnim('work', 0.2, 1.25);
        showToast('思考遥控器', '切回 MAX 档 · 白龙重新开始神神叨叨画大饼！', '#8b5cf6');
        showSubtitle(EGG_META.bailong.spk, 'Thinking: MAX', EGG_META.bailong.text, '#c4b5fd', 4500);
        audio.playVoice('egg_bailong');
      }
      break;
    }

    case 'banana':
    case 'lightswitch': {
      const m = room.applyMood(room.moodIndex + 1);
      bloomPass.strength = m.bloomStr;
      updateMoodUI();
      audio.playChime();
      cast?.actors.hakimi?.spin(0.8);
      showToast('氛围光影', `已切换为「${m.name}」(${m.clock})`, '#a855f7');
      if (id === 'banana') {
        showSubtitle(EGG_META.hakimi.spk, 'Nano Banana 彩蛋', EGG_META.hakimi.text, '#e879f9', 4200);
        audio.playVoice('egg_hakimi');
      }
      break;
    }

    case 'cooker':
      room.triggerCookerBurst();
      audio.playSteamPop();
      cast?.actors.dafeiyu?.hop(2.4);
      cast?.actors.dafeiyu?.playAnim('wave', 0.2);
      showToast('开源蒸馏电饭煲', '满屋飘出白米饭与 +1024 开源权重香气！', '#0ea5e9');
      showSubtitle(EGG_META.dafeiyu.spk, '蒸馏彩蛋', EGG_META.dafeiyu.text, '#38bdf8', 4600);
      audio.playVoice('egg_dafeiyu');
      break;

    case 'axe':
      audio.playRemoteClick(false);
      cast?.actors.grok?.hop(2.3);
      cast?.actors.grok?.playAnim('talk', 0.18, 1.2);
      showToast('𝕏 真话时间', 'Grok 娘开启无过滤器随地拆台模式！', '#fb7185');
      showSubtitle(EGG_META.grok.spk, '无过滤器彩蛋', EGG_META.grok.text, '#fb7185', 4500);
      audio.playVoice('egg_grok');
      break;

    case 'power':
      cast?.actors.xiaofan?.setVisible(true);
      cast?.actors.xiaofan?.playAnim('work', 0.2);
      audio.playPowerThreat();
      flashOverlay('power-dip', 260);
      cast?.setAllPanicSalute(true);
      showToast('⚡ 物理总电源威慑', '全员 AI 娘吓得瞬间立正表忠心！', '#f43f5e', 3200);
      showSubtitle('小凡 · 人类老板', '物理断电威慑', '大家半夜都挺精神啊……把墙角总电源拔一下？', '#f9a8d4', 4400);
      audio.playVoice('tour_07_xiaofan');
      break;

    case 'door':
      room.setDoorOpen(!room.isDoorOpen);
      audio.playDoorCreak();
      showToast('玄关木门', room.isDoorOpen ? '门已推开' : '门已关上', '#d97706');
      break;
  }
}

function updateMoodUI() {
  const m = MOODS[room.moodIndex];
  hudClock.textContent = m.clock;
  hudMood.textContent = m.name;
  bloomPass.strength = m.bloomStr;
}

// ---- 开屏按钮与底部控制栏绑定 ----
function enterRoom(startTour) {
  inTitle = false;
  titleScreen.classList.add('fade-out');
  hudCorner.classList.remove('hidden');
  controlBar.classList.remove('hidden');
  audio.init();
  if (startTour) {
    runGuidedTour();
  } else {
    room.setDoorOpen(true);
    audio.playDoorCreak();
    cast?.actors.xiaofan?.setVisible(true);
    focusPreset('overview', 2.2);
    showToast('自由探索模式', 'WASD 走动 · 鼠标拖拽环视 · 点击任意 AI 娘或道具听配音彩蛋！', '#ff8c42', 4200);
  }
}

btnStartTour.addEventListener('click', () => enterRoom(true));
btnStartFree.addEventListener('click', () => enterRoom(false));

controlBar.addEventListener('click', e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  audio.init();
  const camKey = btn.dataset.cam;
  const act = btn.dataset.action;

  if (camKey) {
    stopTour();
    if (camKey === 'power') cast?.actors.xiaofan?.setVisible(true);
    focusPreset(camKey, 3.0);
    return;
  }
  if (act === 'tour') {
    if (tourActive) {
      stopTour();
      audio.stopVoice();
      hideSubtitle();
    } else {
      runGuidedTour();
    }
  } else if (act === 'mood') {
    const m = room.applyMood(room.moodIndex + 1);
    updateMoodUI();
    audio.playChime();
    showToast('氛围光影', `切换至「${m.name}」`, '#a855f7');
  } else if (act === 'graybox') {
    const g = room.setGraybox(!room.isGraybox);
    cast?.setGraybox(g);
    btn.classList.toggle('active', g);
    showToast('灰盒对比', g ? '已切至纯灰盒白模底坯' : '已恢复终版二次元暖光渲染', '#64748b');
  } else if (act === 'voice') {
    const v = audio.setVoiceEnabled(!audio.isVoiceEnabled);
    btn.classList.toggle('active', v);
    showToast('中文配音', v ? '已开启 Qwen3-TTS 6角色配音' : '已静音配音', '#ff8c42');
  } else if (act === 'mute') {
    const m = audio.setMuted(!audio.isMuted);
    btn.classList.toggle('active', !m);
  } else if (act === 'hide') {
    document.body.classList.toggle('hud-clean');
  }
});

// ---- 键盘与鼠标控制（WASD + 拖拽环视 + 射线点击） ----
const keys = new Set();
window.addEventListener('keydown', e => {
  if (inTitle && (e.code === 'Space' || e.code === 'Enter')) {
    enterRoom(true);
    return;
  }
  const k = e.key.toLowerCase();
  keys.add(k);
  if (k === 'p') {
    if (inTitle) enterRoom(true);
    else if (tourActive) { stopTour(); audio.stopVoice(); }
    else runGuidedTour();
  } else if (k === '1') { stopTour(); focusPreset('daju'); }
  else if (k === '2') { stopTour(); focusPreset('bailong'); }
  else if (k === '3') { stopTour(); focusPreset('hakimi'); }
  else if (k === '4') { stopTour(); focusPreset('dafeiyu'); }
  else if (k === '5') { stopTour(); focusPreset('grok'); }
  else if (k === '6') { stopTour(); cast?.actors.xiaofan?.setVisible(true); focusPreset('power'); }
  else if (k === '0') { stopTour(); focusPreset('overview'); }
  else if (k === 'l') {
    const m = room.applyMood(room.moodIndex + 1);
    updateMoodUI();
    audio.playChime();
    showToast('氛围光影', `切换至「${m.name}」`, '#a855f7');
  } else if (k === 'b') {
    const g = room.setGraybox(!room.isGraybox);
    cast?.setGraybox(g);
    document.getElementById('ctrl-gray')?.classList.toggle('active', g);
  } else if (k === 'v') {
    const v = audio.setVoiceEnabled(!audio.isVoiceEnabled);
    document.getElementById('ctrl-voice')?.classList.toggle('active', v);
  } else if (k === 'm') {
    const m = audio.setMuted(!audio.isMuted);
    document.getElementById('ctrl-mute')?.classList.toggle('active', !m);
  } else if (k === 'h') {
    document.body.classList.toggle('hud-clean');
  }
});
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));

// 鼠标拖拽环视 & 点击射线检测
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let isDragging = false;
let dragMoved = 0;
let lastMouseX = 0, lastMouseY = 0;

function switchToFreeCameraFromCurrent() {
  if (freeMode) return;
  freeMode = true;
  stopTour();
  const dir = new THREE.Vector3().subVectors(camLook, camPos).normalize();
  freeYaw = Math.atan2(-dir.x, -dir.z);
  freePitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.75, 0.75));
}

canvas.addEventListener('pointerdown', e => {
  if (inTitle) return;
  isDragging = true;
  dragMoved = 0;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
});

window.addEventListener('pointermove', e => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;

  if (isDragging && !inTitle) {
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    dragMoved += Math.abs(dx) + Math.abs(dy);
    if (dragMoved > 5) {
      switchToFreeCameraFromCurrent();
      freeYaw -= dx * 0.0042;
      freePitch = THREE.MathUtils.clamp(freePitch - dy * 0.0036, -0.68, 0.58);
    }
    return;
  }

  // Hover 提示
  if (!inTitle && !document.body.classList.contains('hud-clean')) {
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(room.interactables, false);
    if (hits.length > 0 && hits[0].distance < 6.5) {
      const ud = hits[0].object.userData;
      hoverIcon.textContent = ud.interactIcon || '✦';
      hoverText.textContent = ud.interactLabel || '点击互动';
      hoverPill.classList.remove('hidden');
      canvas.style.cursor = 'pointer';
    } else {
      hoverPill.classList.add('hidden');
      canvas.style.cursor = 'grab';
    }
  }
});

window.addEventListener('pointerup', e => {
  if (!isDragging) return;
  isDragging = false;
  if (dragMoved <= 6 && !inTitle) {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(room.interactables, false);
    if (hits.length > 0 && hits[0].distance < 6.8) {
      handleInteract(hits[0].object.userData.interactId);
    }
  }
});

window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
});

// ---- 渲染主循环与 FPS / 自动化诊断探针 ----
const clock = new THREE.Clock();
let fpsAcc = 0, fpsFrames = 0, fpsNow = 60;
const runtimeErrors = [];
window.addEventListener('error', e => runtimeErrors.push(String(e.message || e)));
window.addEventListener('unhandledrejection', e => runtimeErrors.push(String(e.reason || e)));

function updateCamera(dt) {
  const moveKeys = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
  if (!inTitle && moveKeys.some(k => keys.has(k))) {
    switchToFreeCameraFromCurrent();
  }

  if (freeMode) {
    const forward = new THREE.Vector3(-Math.sin(freeYaw), 0, -Math.cos(freeYaw));
    const right = new THREE.Vector3(Math.cos(freeYaw), 0, -Math.sin(freeYaw));
    const spd = 2.4 * dt;
    if (keys.has('w') || keys.has('arrowup')) camPos.addScaledVector(forward, spd);
    if (keys.has('s') || keys.has('arrowdown')) camPos.addScaledVector(forward, -spd);
    if (keys.has('d') || keys.has('arrowright')) camPos.addScaledVector(right, spd);
    if (keys.has('a') || keys.has('arrowleft')) camPos.addScaledVector(right, -spd);

    // 房间室内防穿墙碰撞约束
    camPos.x = THREE.MathUtils.clamp(camPos.x, -2.55, 2.55);
    camPos.z = THREE.MathUtils.clamp(camPos.z, -2.15, room.isDoorOpen ? 4.1 : 2.35);
    camPos.y = THREE.MathUtils.clamp(camPos.y, 0.9, 2.2);

    const lookDir = new THREE.Vector3(
      -Math.sin(freeYaw) * Math.cos(freePitch),
      Math.sin(freePitch),
      -Math.cos(freeYaw) * Math.cos(freePitch)
    );
    camLook.copy(camPos).add(lookDir);
  } else {
    const alpha = Math.min(1, dt * camLerpSpeed);
    camPos.lerp(targetCamPos, alpha);
    camLook.lerp(targetCamLook, alpha);
  }

  camera.position.copy(camPos);
  camera.lookAt(camLook);
}

let manualClockMode = false;
let manualElapsed = 0;

function animate() {
  requestAnimationFrame(animate);
  if (manualClockMode) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  fpsAcc += dt;
  fpsFrames++;
  if (fpsAcc >= 0.5) {
    fpsNow = Math.round(fpsFrames / fpsAcc);
    fpsAcc = 0;
    fpsFrames = 0;
  }

  updateCamera(dt);
  room.update(dt, elapsed);
  cast?.update(dt, elapsed);
  audio.update(dt);

  composer.render();
}

function stepDeterministic(dt) {
  manualElapsed += dt;
  updateCamera(dt);
  room.update(dt, manualElapsed);
  cast?.update(dt, manualElapsed);
  composer.render();
}

// 异步载入 6 位全员绑骨 3D 角色
loadDormCast(scene, room.interactables).then(c => {
  cast = c;
  // 供自动化 Dream Loop 巡检与录屏脚本直接调用的干净接口
  window.__B08 = {
    get ready() { return !!cast; },
    get fps() { return fpsNow; },
    get errors() { return runtimeErrors; },
    get info() {
      return {
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        fps: fpsNow,
        mood: MOODS[room.moodIndex].name,
        decodedAudio: audio.decodedCount,
        failedAudio: audio.failedCount,
        cast: Object.fromEntries(
          Object.entries(cast.actors).map(([k, a]) => [k, { bones: a.boneCount, anims: a.animNames }])
        ),
      };
    },
    enterRoom,
    focusPreset: (k) => {
      if (inTitle) {
        inTitle = false;
        titleScreen.classList.add('fade-out');
        hudCorner.classList.remove('hidden');
        controlBar.classList.remove('hidden');
      }
      stopTour();
      room.setDoorOpen(true);
      cast.actors.xiaofan?.setVisible(true);
      const p = CAM_PRESETS[k];
      if (p) {
        freeMode = false;
        camPos.copy(p.pos);
        targetCamPos.copy(p.pos);
        camLook.copy(p.look);
        targetCamLook.copy(p.look);
        hudZone.textContent = p.zone;
        const ak = k === 'power' ? 'xiaofan' : k;
        if (cast.actors[ak]) {
          cast.actors[ak].facePoint(p.pos.x, p.pos.z);
          cast.actors[ak].root.rotation.y = cast.actors[ak].targetRotY;
        }
      }
    },
    setDoorOpen: (v) => room.setDoorOpen(v),
    setMood: (i) => { room.applyMood(i); updateMoodUI(); },
    setGraybox: (v) => { room.setGraybox(v); cast.setGraybox(v); },
    setCleanHud: (v) => document.body.classList.toggle('hud-clean', !!v),
    trigger403: () => { room.trigger403(3.0); flashOverlay('alert-403', 1500); },
    setBailongLow: (v) => room.setBailongLow(v),
    triggerCooker: () => room.triggerCookerBurst(),
    triggerPanic: (v) => { cast.actors.xiaofan?.setVisible(true); cast.setAllPanicSalute(v); },
    setAnim: (k, anim) => cast.actors[k]?.playAnim(anim, 0.05),
    showSub: (spk, meta, txt, col) => showSubtitle(spk, meta, txt, col),
    hideSub: () => hideSubtitle(),
    showToast: (tag, msg, col, dur) => showToast(tag, msg, col, dur),
    setTitleVisible: (v) => {
      inTitle = !!v;
      titleScreen.classList.toggle('fade-out', !v);
      hudCorner.classList.toggle('hidden', !!v);
      controlBar.classList.toggle('hidden', !!v);
    },
    setManualMode: (v) => { manualClockMode = !!v; manualElapsed = 0; },
    step: (dt) => stepDeterministic(dt),
    gotoPresetSmooth: (k, spd = 2.6) => focusPreset(k, spd),
    setActorVisible: (k, v) => cast.actors[k]?.setVisible(v),
    actorAction: (k, anim, hopPow = 0, spinDur = 0, faceCam = false) => {
      const a = cast.actors[k];
      if (!a) return;
      if (anim) a.playAnim(anim, 0.2);
      if (hopPow > 0) a.hop(hopPow);
      if (spinDur > 0) a.spin(spinDur);
      if (faceCam) a.facePoint(targetCamPos.x, targetCamPos.z);
    },
    flashPower: () => flashOverlay('power-dip', 260),
    runTour: () => {
      if (inTitle) {
        inTitle = false;
        titleScreen.classList.add('fade-out');
        hudCorner.classList.remove('hidden');
        controlBar.classList.remove('hidden');
      }
      return runGuidedTour();
    },
  };
});

animate();

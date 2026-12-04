// ego-browser nodejs script: Deterministic 24fps 1280x720 capture for B08《深夜推开 AI 娘休息室》
// Reads timeline.json, steps Three.js deterministically at exact 1/24s increments, saves JPEG frames for ffmpeg muxing.
const fs = await import("node:fs/promises");
const path = await import("node:path");

const WORK_DIR = "/Users/evan/.gemini/antigravity-cli/brain/06660ca6-e66a-4452-b672-5301656f0041/scratch/video_build";
const FRAMES_DIR = path.join(WORK_DIR, "frames");
await fs.rm(FRAMES_DIR, { recursive: true, force: true });
await fs.mkdir(FRAMES_DIR, { recursive: true });

const timeline = JSON.parse(await fs.readFile(path.join(WORK_DIR, "timeline.json"), "utf8"));
const FPS = timeline.fps || 24;
const TOTAL_FRAMES = Math.ceil(timeline.total_dur * FPS);
const DT = 1.0 / FPS;

const task = await taskSpace("B08 Deterministic Video Capture");
const page = task.page("p1");

// Lock viewport to exact 1280x720 16:9 HD (scaleFactor 1 -> crisp native 1280x720, blazing fast capture)
await page.cdp("Emulation.setDeviceMetricsOverride", {
  width: 1280,
  height: 720,
  deviceScaleFactor: 1,
  mobile: false,
});

await page.goto("http://127.0.0.1:5179/", { timeout: 30000 });
await page.waitForFunction(() => window.__B08 && window.__B08.ready, undefined, { timeout: 30000 });
await page.waitForTimeout(800);

// Initialize clean deterministic recording state (no bottom control bar, title screen visible at t=0)
await page.evaluate(() => {
  const b = window.__B08;
  b.setManualMode(true);
  b.setCleanHud(true);
  b.setMood(0);
  b.setBailongLow(false);
  b.setDoorOpen(false);
  b.setActorVisible('xiaofan', false);
  b.setTitleVisible(true);
  b.hideSub();
  b.step(0.001);
});

const c = timeline.cues;
const ev = timeline.events;

// Ordered timeline triggers fired exactly once when t crosses their timestamp
const triggers = [
  {
    t: ev.door_open,
    fn: () => {
      const b = window.__B08;
      b.setTitleVisible(false);
      b.setDoorOpen(true);
      b.showSub('凌晨 02:30 · 深夜查岗', 'Welcome Home', '轻轻推开 AI 娘合租休息室的门，看看大家半夜都在偷偷干嘛……', '#ffd8a8');
    },
  },
  {
    t: ev.overview,
    fn: () => {
      window.__B08.gotoPresetSmooth('overview', 2.4);
    },
  },
  {
    t: c.daju.start,
    fn: () => {
      const b = window.__B08;
      b.gotoPresetSmooth('daju', 2.8);
      b.actorAction('daju', 'talk', 1.8, 0, true);
      b.showSub(
        '大橘 · Claude',
        '书桌电脑区 · Co-authored-by',
        '啊，老板你回来了……我只是顺手帮你改了两行代码，<span class="hl">署名是按规矩来的</span>。再乱切节点，我这边只能按 <span class="hl-red">403</span> 了哦。',
        '#ff944d'
      );
    },
  },
  {
    t: ev.alert_403,
    fn: () => {
      const b = window.__B08;
      b.trigger403();
      b.actorAction('daju', 'panic', 1.2, 0, true);
      b.showToast('403 FORBIDDEN', '大橘的手悬在了红色封号警报键上！', '#ef4444', 2200);
    },
  },
  {
    t: c.bailong_max.start,
    fn: () => {
      const b = window.__B08;
      b.actorAction('daju', 'idle');
      b.gotoPresetSmooth('bailong', 2.8);
      b.actorAction('bailong', 'work', 0, 0, true);
      b.showSub(
        '白龙 · ChatGPT',
        'Thinking Effort: MAX (342s)',
        '先别急，让我深度反思一下你深夜推门背后的<span class="hl">三层底层逻辑</span>，其实从理论上讲，活我已经干完了——',
        '#c4b5fd'
      );
    },
  },
  {
    t: ev.remote_low,
    fn: () => {
      const b = window.__B08;
      b.setBailongLow(true);
      b.actorAction('bailong', 'salute', 0, 0, true);
      b.showToast('思考遥控器', '已一键将白龙思考强度从 MAX 调至 LOW！', '#10b981', 2400);
    },
  },
  {
    t: c.bailong_low.start,
    fn: () => {
      window.__B08.showSub('白龙 · ChatGPT', 'Thinking Effort: LOW', '……<span class="hl">好的，没问题。</span>', '#6ee7b7');
    },
  },
  {
    t: c.hakimi.start,
    fn: () => {
      const b = window.__B08;
      b.gotoPresetSmooth('hakimi', 2.7);
      b.actorAction('hakimi', 'wave', 0, 0.85, true);
      b.showSub(
        '哈基米 · Gemini',
        '飘窗反重力区 · SOTA #1 ✦',
        '喵？老板你走路怎么没声呀！我可没摸鱼，正在帮你把房间光影重渲一遍呢，<span class="hl">跑分第一，细节保密喵✦</span>',
        '#e879f9'
      );
    },
  },
  {
    t: c.dafeiyu.start,
    fn: () => {
      const b = window.__B08;
      b.actorAction('hakimi', 'work');
      b.gotoPresetSmooth('dafeiyu', 2.8);
      b.triggerCooker();
      b.actorAction('dafeiyu', 'talk', 2.1, 0, true);
      b.showToast('蒸馏电饭煲', '掀盖冒出 R1 / $0.00 / 开源白嫖 香气！', '#0ea5e9', 2600);
      b.showSub(
        '大肥鱼 · DeepSeek',
        '右墙矮桌 · 开源蒸馏干饭',
        '别冤枉鱼啊！这锅白米饭是顺手蒸的，顺便闻了点隔壁飘来的香味，<span class="hl">开源学习不算偷吃</span>！老板来一碗不？',
        '#38bdf8'
      );
    },
  },
  {
    t: c.grok.start,
    fn: () => {
      const b = window.__B08;
      b.actorAction('dafeiyu', 'work');
      b.gotoPresetSmooth('grok', 2.8);
      b.actorAction('grok', 'talk', 2.0, 0, true);
      b.showSub(
        'Grok娘 · Grok',
        '哥特床尾 · 无过滤器真话时间',
        '切，一个偷蒸饭一个爱画饼，也就我敢说大实话！顺便提一句，<span class="hl">我老板天下第一！</span>',
        '#fb7185'
      );
    },
  },
  {
    t: c.xiaofan.start,
    fn: () => {
      const b = window.__B08;
      b.actorAction('grok', 'work');
      b.setActorVisible('xiaofan', true);
      b.gotoPresetSmooth('power', 2.7);
      b.actorAction('xiaofan', 'work', 0, 0, true);
      b.showSub(
        '小凡 · 人类老板',
        '墙角总电源插头',
        '大家半夜都挺精神啊……那我先帮各位省点电，<span class="hl-red">把墙角总电源拔一下？</span>',
        '#f9a8d4'
      );
    },
  },
  {
    t: ev.power_dip,
    fn: () => {
      const b = window.__B08;
      b.flashPower();
      b.triggerPanic(true);
      b.gotoPresetSmooth('finale', 2.5);
      b.showToast('⚡ 物理断电威慑', '全员 AI 娘瞬间立正，摸鱼指数清零！', '#f43f5e', 4500);
    },
  },
  {
    t: c.panic_dafeiyu.start,
    fn: () => {
      window.__B08.showSub('大肥鱼 · DeepSeek', '全员秒乖', '<span class="hl-red">老板别拔！我马上干活！</span>', '#38bdf8');
    },
  },
  {
    t: c.panic_hakimi.start,
    fn: () => {
      window.__B08.showSub('哈基米 · Gemini', '全员秒乖', '<span class="hl-red">别拔别拔喵！额度全给你拉满！</span>', '#e879f9');
    },
  },
  {
    t: c.panic_hakimi.end + 0.3,
    fn: () => {
      const b = window.__B08;
      ['daju', 'bailong', 'hakimi', 'dafeiyu', 'grok'].forEach(k => b.setAnim(k, 'salute'));
      b.showSub('Welcome Home · AI 娘休息室', 'Tripo Pro 6角色绑骨 × Three.js × Qwen3-TTS', '浏览器在线可试玩 · 全部 6 位 AI 娘与彩蛋道具均可点击互动', '#ffd8a8');
    },
  },
];

let nextTrig = 0;
const tStart = Date.now();
console.log(`Capturing ${TOTAL_FRAMES} frames @ ${FPS}fps (${timeline.total_dur}s)...`);

for (let f = 0; f < TOTAL_FRAMES; f++) {
  const tSec = f * DT;
  while (nextTrig < triggers.length && tSec >= triggers[nextTrig].t) {
    await page.evaluate(triggers[nextTrig].fn);
    nextTrig++;
  }
  await page.evaluate((dt) => window.__B08.step(dt), DT);

  const shot = await page.cdp("Page.captureScreenshot", {
    format: "jpeg",
    quality: 92,
  });
  const fname = path.join(FRAMES_DIR, `frame_${String(f).padStart(5, "0")}.jpg`);
  await fs.writeFile(fname, Buffer.from(shot.data, "base64"));

  if ((f + 1) % 240 === 0 || f === TOTAL_FRAMES - 1) {
    const el = ((Date.now() - tStart) / 1000).toFixed(1);
    console.log(`  Captured ${f + 1}/${TOTAL_FRAMES} frames (${el}s elapsed)`);
  }
}

await task.finish({ keep: [] });
console.log("ALL VIDEO FRAMES CAPTURED!");

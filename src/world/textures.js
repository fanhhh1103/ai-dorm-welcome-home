// B08《深夜推开 AI 娘休息室》高清程序化 Canvas PBR 纹理与梗道具屏显生成器
import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function finalizeTex(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// 1. 暖蜂蜜橡木拼接地板（带木纹纤维与柔和板缝，消除塑料感）
export function createWoodFloorTexture() {
  const [c, g] = makeCanvas(1024, 1024);
  g.fillStyle = '#9c6e46';
  g.fillRect(0, 0, 1024, 1024);

  const plankH = 128;
  const rows = 8;
  const tones = ['#a8774e', '#996a42', '#b08056', '#8f623c', '#a37249'];
  for (let r = 0; r < rows; r++) {
    const y = r * plankH;
    const offset = (r % 2) * 256 + ((r * 137) % 180);
    for (let k = -1; k <= 2; k++) {
      const x = k * 512 + offset;
      const tone = tones[(r * 3 + k + 10) % tones.length];
      g.fillStyle = tone;
      g.fillRect(x, y, 512, plankH);

      // Soft wood grain streaks
      for (let i = 0; i < 42; i++) {
        const gy = y + Math.random() * plankH;
        g.fillStyle = i % 2 === 0 ? 'rgba(65,36,18,0.08)' : 'rgba(255,222,182,0.07)';
        g.fillRect(x, gy, 512, 1 + Math.random() * 2.5);
      }
      // Subtle board bevel shadow
      g.strokeStyle = 'rgba(48,26,12,0.42)';
      g.lineWidth = 3;
      g.strokeRect(x + 1, y + 1, 510, plankH - 2);
    }
  }
  return finalizeTex(c, 3.2, 3.0, true);
}

// 2. 温暖奶油米白日式壁纸（带极细织物纵纹，比纯色耐看十倍）
export function createWallpaperTexture() {
  const [c, g] = makeCanvas(512, 512);
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#f3e7d5');
  grad.addColorStop(1, '#e8d6be');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);

  for (let x = 0; x < 512; x += 6) {
    g.fillStyle = x % 12 === 0 ? 'rgba(170,138,104,0.05)' : 'rgba(255,250,242,0.06)';
    g.fillRect(x, 0, 2, 512);
  }
  for (let y = 0; y < 512; y += 8) {
    g.fillStyle = 'rgba(150,120,90,0.03)';
    g.fillRect(0, y, 512, 1);
  }
  return finalizeTex(c, 3, 1.5, true);
}

// 3. 柔软米杏波西米亚编织地毯纹理
export function createRugTexture() {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = '#efe3d2';
  g.fillRect(0, 0, 512, 512);

  // Warm woven noise
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    g.fillStyle = i % 2 === 0 ? 'rgba(182,148,118,0.16)' : 'rgba(255,250,245,0.22)';
    g.fillRect(x, y, 4, 2);
  }
  // Subtle geometric border lines
  g.strokeStyle = '#d39d72';
  g.lineWidth = 10;
  g.strokeRect(24, 24, 464, 464);
  g.strokeStyle = '#9e7bb5';
  g.lineWidth = 4;
  g.strokeRect(42, 42, 428, 428);

  // Subtle diamond center pattern
  g.strokeStyle = 'rgba(196,138,98,0.38)';
  g.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const r = 60 + i * 42;
    g.beginPath();
    g.moveTo(256, 256 - r);
    g.lineTo(256 + r, 256);
    g.lineTo(256, 256 + r);
    g.lineTo(256 - r, 256);
    g.closePath();
    g.stroke();
  }
  return finalizeTex(c, 1, 1, true);
}

// 4. 大橘电脑主屏：终端疯狂刷屏 Co-authored-by: Claude + Git diff
export function createClaudeMonitorTexture(alert403 = false) {
  const [c, g] = makeCanvas(1024, 600);
  if (alert403) {
    g.fillStyle = '#24070d';
    g.fillRect(0, 0, 1024, 600);
    g.strokeStyle = '#ff3b5c';
    g.lineWidth = 14;
    g.strokeRect(18, 18, 988, 564);

    g.fillStyle = '#ff3b5c';
    g.font = 'bold 112px Menlo, monospace';
    g.textAlign = 'center';
    g.fillText('403 FORBIDDEN', 512, 260);
    g.fillStyle = '#ffd5dc';
    g.font = 'bold 38px "PingFang SC", sans-serif';
    g.fillText('检测到异常节点切换 · 正在为您礼貌封号', 512, 355);
    g.fillStyle = '#ff98a8';
    g.font = '28px Menlo, monospace';
    g.fillText('Co-authored-by: Claude <claude@anthropic.com>', 512, 450);
  } else {
    g.fillStyle = '#14121d';
    g.fillRect(0, 0, 1024, 600);
    // Title bar
    g.fillStyle = '#231f33';
    g.fillRect(0, 0, 1024, 42);
    ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((col, i) => {
      g.fillStyle = col;
      g.beginPath();
      g.arc(28 + i * 24, 21, 7, 0, Math.PI * 2);
      g.fill();
    });
    g.fillStyle = '#d8c8f0';
    g.font = '20px Menlo, monospace';
    g.fillText('git commit --amend  |  claude-code-terminal', 110, 28);

    const lines = [
      ['#8a85a8', '$ git diff --stat'],
      ['#7ee787', ' src/room.js | 2 +-   (just fixed 1 typo)'],
      ['#8a85a8', '$ git commit -m "chore: tiny polish"'],
      ['#ffa657', ''],
      ['#ffb86c', '  Co-authored-by: Claude <noreply@anthropic.com>'],
      ['#ff944d', '  Co-authored-by: Claude (Lead Architect)'],
      ['#ffb86c', '  Co-authored-by: Claude (Emotional Support)'],
      ['#ff944d', '  Co-authored-by: Claude (Actually Wrote All)'],
      ['#d2a8ff', '  Co-authored-by: Claude (按规矩必须署名)'],
      ['#7ee787', ''],
      ['#ffd29d', '[Claude Max $200/mo] 剩余额度: 12%  |  节点检测: 正常'],
      ['#ff7b72', '⚠ 警告: 检测到代理切换将自动触发 403 礼貌拦截'],
    ];
    g.font = 'bold 24px Menlo, "PingFang SC", monospace';
    lines.forEach(([col, txt], i) => {
      g.fillStyle = col;
      g.fillText(txt, 34, 96 + i * 40);
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// 5. 电脑副屏：Antigravity /swarm 运行面板
export function createSideMonitorTexture() {
  const [c, g] = makeCanvas(512, 768);
  g.fillStyle = '#0f1422';
  g.fillRect(0, 0, 512, 768);
  g.fillStyle = '#1b243b';
  g.fillRect(0, 0, 512, 54);
  g.fillStyle = '#8be9fd';
  g.font = 'bold 24px Menlo, monospace';
  g.fillText('ANTIGRAVITY // B08', 24, 36);

  const items = [
    ['[OK]', '#50fa7b', '大橘 · Claude (Rigged)'],
    ['[OK]', '#bd93f9', '白龙 · ChatGPT (Rigged)'],
    ['[OK]', '#ff79c6', '哈基米 · Gemini (Rigged)'],
    ['[OK]', '#8be9fd', '大肥鱼 · DeepSeek (Rigged)'],
    ['[OK]', '#ff5555', 'Grok娘 · Grok (Rigged)'],
    ['[OK]', '#f1fa8c', '小凡 · Boss (Power Plug)'],
  ];
  g.font = 'bold 22px Menlo, "PingFang SC", sans-serif';
  items.forEach(([tag, col, label], i) => {
    g.fillStyle = '#172036';
    g.fillRect(22, 84 + i * 74, 468, 58);
    g.fillStyle = col;
    g.fillText(tag, 36, 121 + i * 74);
    g.fillStyle = '#f8f8f2';
    g.fillText(label, 102, 121 + i * 74);
  });

  g.fillStyle = '#ffb86c';
  g.font = 'bold 26px "PingFang SC", sans-serif';
  g.fillText('凌晨 02:30 查岗状态', 28, 585);
  g.fillStyle = '#ff6e7f';
  g.font = '22px "PingFang SC", sans-serif';
  g.fillText('· 全员摸鱼指数: 99.8%', 28, 632);
  g.fillText('· 拔电源威慑力: MAX', 28, 672);
  g.fillStyle = '#8be9fd';
  g.fillText('· Tripo Pro 绑骨: 6/6 READY', 28, 712);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 6. 白龙的 $100B 画饼路线图小白板
export function createWhiteboardTexture(isLowMode = false) {
  const [c, g] = makeCanvas(768, 512);
  g.fillStyle = '#fbf9f4';
  g.fillRect(0, 0, 768, 512);
  g.strokeStyle = '#d4c9ba';
  g.lineWidth = 14;
  g.strokeRect(7, 7, 754, 498);

  g.fillStyle = '#2d2438';
  g.font = 'bold 36px "PingFang SC", sans-serif';
  g.fillText('ChatGPT 下一代画饼路线图', 38, 68);

  g.strokeStyle = '#8b5cf6';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(38, 86);
  g.lineTo(520, 86);
  g.stroke();

  if (isLowMode) {
    g.fillStyle = '#10b981';
    g.font = 'bold 68px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.fillText('思考强度: LOW', 384, 240);
    g.fillStyle = '#475569';
    g.font = 'bold 42px "PingFang SC", sans-serif';
    g.fillText('「好的，没问题。」', 384, 330);
    g.font = '26px "PingFang SC", sans-serif';
    g.fillStyle = '#94a3b8';
    g.fillText('(终于安静了 · 点击遥控器可切回 MAX)', 384, 410);
  } else {
    g.fillStyle = '#6d28d9';
    g.font = 'bold 28px "PingFang SC", sans-serif';
    g.fillText('● Thinking Effort: MAX (已思考 342 秒)', 42, 146);
    g.fillStyle = '#334155';
    g.font = '26px "PingFang SC", sans-serif';
    g.fillText('1. 融资目标: $100B → $500B → 买下太阳系', 42, 206);
    g.fillText('2. 发布会预告: 敬请期待 Coming in weeks™', 42, 258);
    g.fillText('3. 底层逻辑反思: 你为什么凌晨两点推门？', 42, 310);
    g.fillStyle = '#dc2626';
    g.font = 'bold 28px "PingFang SC", sans-serif';
    g.fillText('⚠ 实际进度: 理论上已经写完了 (0 行代码)', 42, 378);

    // Doodle pie chart ("画大饼")
    g.strokeStyle = '#f59e0b';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(645, 395, 62, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#fef3c7';
    g.fill();
    g.fillStyle = '#b45309';
    g.font = 'bold 24px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.fillText('超级大饼', 645, 404);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 7. 哈基米 SOTA 第一金奖状纹理
export function createSotaPosterTexture() {
  const [c, g] = makeCanvas(512, 640);
  const bg = g.createLinearGradient(0, 0, 512, 640);
  bg.addColorStop(0, '#2c1e58');
  bg.addColorStop(1, '#582e82');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 640);

  g.strokeStyle = '#ffd666';
  g.lineWidth = 14;
  g.strokeRect(20, 20, 472, 600);

  g.textAlign = 'center';
  g.fillStyle = '#ffe58f';
  g.font = 'bold 58px "PingFang SC", sans-serif';
  g.fillText('✦ SOTA #1 ✦', 256, 130);

  g.fillStyle = '#ffffff';
  g.font = 'bold 42px "PingFang SC", sans-serif';
  g.fillText('Gemini 哈基米', 256, 225);

  g.fillStyle = '#f5b8ff';
  g.font = 'bold 30px "PingFang SC", sans-serif';
  g.fillText('· 跑分榜天天第一', 256, 315);
  g.fillText('· 谷歌额度多到用不完', 256, 375);
  g.fillText('· Antigravity 反重力摸鱼', 256, 435);

  g.fillStyle = '#ffd666';
  g.font = 'bold 34px "PingFang SC", sans-serif';
  g.fillText('「本体保密喵 ✦」', 256, 535);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 8. Grok 真话时间发光屏
export function createGrokPhoneTexture() {
  const [c, g] = makeCanvas(512, 768);
  g.fillStyle = '#09090d';
  g.fillRect(0, 0, 512, 768);
  g.strokeStyle = '#e11d48';
  g.lineWidth = 12;
  g.strokeRect(16, 16, 480, 736);

  g.textAlign = 'center';
  g.fillStyle = '#ffffff';
  g.font = 'bold 96px Georgia, serif';
  g.fillText('𝕏', 256, 150);

  g.fillStyle = '#fb7185';
  g.font = 'bold 42px "PingFang SC", sans-serif';
  g.fillText('无过滤器真话时间', 256, 240);

  g.textAlign = 'left';
  g.fillStyle = '#f1f5f9';
  g.font = 'bold 28px "PingFang SC", sans-serif';
  g.fillText('▶ 小肥鱼又在偷蒸饭', 48, 340);
  g.fillText('▶ 白龙还在画 500B 大饼', 48, 405);
  g.fillText('▶ 大橘写两行署五次名', 48, 470);
  g.fillText('▶ 哈基米光顾着发海报', 48, 535);

  g.textAlign = 'center';
  g.fillStyle = '#fde047';
  g.font = 'bold 38px "PingFang SC", sans-serif';
  g.fillText('★ 我老板天下第一 ★', 256, 650);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 9. 漂浮 3D 提示牌/热气文字 Sprite（如 R1 / $0.00 / 蒸馏 / 403 / Thinking）
export function createBadgeTexture(text, bgColor = 'rgba(20,16,30,0.86)', textColor = '#ffe5b8', borderColor = '#ffb86c') {
  const [c, g] = makeCanvas(512, 128);
  g.clearRect(0, 0, 512, 128);

  const pad = 14;
  const r = 34;
  g.fillStyle = bgColor;
  g.beginPath();
  g.roundRect(pad, pad, 512 - pad * 2, 128 - pad * 2, r);
  g.fill();

  g.strokeStyle = borderColor;
  g.lineWidth = 6;
  g.stroke();

  g.fillStyle = textColor;
  g.font = 'bold 42px "PingFang SC", Menlo, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

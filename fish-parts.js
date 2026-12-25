/* 魚的零件怎麼畫：身體、尾巴、鰭、眼睛、特徵、花紋、配件。水族箱和設定頁的組裝器共用。
   每個零件都用「身長 = 1」的座標，原點是它在身體上的接點，魚頭朝右；要加新零件：這裡加畫法、fish-core.js 的 PARTS 加名字 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./fish-core.js'));
  else root.FishParts = factory(root.FishCore);
})(typeof self !== 'undefined' ? self : this, function (C) {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ───────── 顏色小工具 ─────────
  function hexRgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function shade(hex, amt) { // amt > 0 變亮、< 0 變暗
    const [r, g, bl] = hexRgb(hex);
    const t = amt < 0 ? 0 : 255, a = Math.abs(amt);
    return `rgb(${Math.round(r + (t - r) * a)},${Math.round(g + (t - g) * a)},${Math.round(bl + (t - bl) * a)})`;
  }
  function hslHex(h, s, l) {
    s /= 100; l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
    return '#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  const rainbow = (o, off = 0) => hslHex((o.now / 20 + o.hue + off) % 360, 85, 60);
  const tint = (v, o, fallback) => (v === 'rainbow' ? rainbow(o, 120) : v || fallback);

  // ───────── 身體 ─────────
  // rx、ry：半長、半高；fh：上下漸層的範圍；er：眼睛大小；其他是各零件的接點 [x, y]
  // k：河豚膨起來的倍數；w：尾巴擺動
  const oval = (rx, ry) => (g) => g.ellipse(0, 0, rx, ry, 0, 0, TAU);
  const whalePath = (k) => (g, w) => {
    g.moveTo(0.5, 0.02);
    g.bezierCurveTo(0.5, -0.22 * k, 0.1, -0.24 * k, -0.2, -0.13 * k);
    g.quadraticCurveTo(-0.4, -0.06 * k, -0.5, -0.02 + w * 0.3);
    g.lineTo(-0.5, 0.03 + w * 0.3);
    g.quadraticCurveTo(-0.3, 0.12 * k, 0, 0.17 * k);
    g.bezierCurveTo(0.3, 0.2 * k, 0.5, 0.15 * k, 0.5, 0.02);
  };
  const BODY = {
    goldfish: { rx: 0.42, ry: 0.26, fh: 0.26, er: 0.065, head: [0.16, -0.24], eye: [0.24, -0.06], tail: [-0.3, 0], top: [-0.03, -0.2], side: [-0.02, 0.14], mouth: [0.3, 0.08], nose: [0.41, 0], path: oval(0.42, 0.26) },
    clown: { rx: 0.42, ry: 0.24, fh: 0.24, er: 0.06, head: [0.18, -0.22], eye: [0.3, -0.05], tail: [-0.36, 0], top: [-0.02, -0.18], side: [0.02, 0.1], mouth: [0.31, 0.08], nose: [0.41, 0], path: oval(0.42, 0.24), line: 0.02 },
    puffer: { rx: 0.3, ry: 0.3, fh: 0.3, er: 0.085, head: [0.1, -0.29], eye: [0.15, -0.09], tail: [-0.27, 0], top: [-0.03, -0.26], side: [0.03, 0.06], mouth: [0.255, 0.015], nose: [0.29, 0], path: oval(0.3, 0.3), puff: true },
    angel: { rx: 0.33, ry: 0.27, fh: 0.3, er: 0.055, head: [0.24, -0.16], eye: [0.26, -0.05], tail: [-0.28, 0], top: [-0.08, -0.2], side: [0.04, 0.08], mouth: [0.32, 0.05], nose: [0.41, 0],
      path: (g) => { g.moveTo(0.42, 0); g.quadraticCurveTo(0.2, -0.34, -0.2, -0.2); g.lineTo(-0.3, 0); g.lineTo(-0.2, 0.2); g.quadraticCurveTo(0.2, 0.34, 0.42, 0); } },
    shark: { rx: 0.45, ry: 0.13, fh: 0.15, er: 0.035, head: [0.3, -0.13], eye: [0.36, -0.04], tail: [-0.4, 0], top: [0, -0.13], side: [0.04, 0.08], mouth: [0.38, 0.07], nose: [0.48, 0],
      path: (g) => {
        g.moveTo(0.5, 0.02);
        g.quadraticCurveTo(0.35, -0.17, 0, -0.15);
        g.quadraticCurveTo(-0.3, -0.1, -0.45, -0.01);
        g.lineTo(-0.45, 0.03);
        g.quadraticCurveTo(-0.3, 0.1, 0, 0.13);
        g.quadraticCurveTo(0.35, 0.14, 0.5, 0.02);
      } },
    whale: { rx: 0.48, ry: 0.18, fh: 0.2, er: 0.028, head: [0.3, -0.18], eye: [0.32, 0.03], tail: [-0.46, 0], top: [-0.05, -0.16], side: [0.1, 0.14], mouth: [0.4, 0.07], nose: [0.48, -0.03], path: whalePath(1) },
    narwhal: { rx: 0.46, ry: 0.15, fh: 0.2 * 0.8, er: 0.03, head: [0.3, -0.14], eye: [0.32, -0.01], tail: [-0.46, 0], top: [-0.05, -0.13], side: [0.1, 0.11], mouth: [0.4, 0.06], nose: [0.46, -0.03], path: whalePath(0.8) },
    koi: { rx: 0.46, ry: 0.18, fh: 0.18, er: 0.045, head: [0.26, -0.16], eye: [0.3, -0.04], tail: [-0.38, 0], top: [0, -0.15], side: [0.08, 0.1], mouth: [0.36, 0.05], nose: [0.45, 0], path: oval(0.46, 0.18) },
    // 水母：一縮一放，透明發光；沒有左右之分
    jelly: { rx: 0.3, ry: 0.26, er: 0.05, head: [0, -0.28], eye: [0.1, -0.1], tail: [-0.26, -0.08], top: [0, -0.24], side: [0.06, -0.06], mouth: [0.02, -0.04], nose: [0.28, -0.08], dome: true },
    drop: { rx: 0.4, ry: 0.25, fh: 0.25, er: 0.065, head: [0.16, -0.21], eye: [0.23, -0.05], tail: [-0.36, 0], top: [-0.02, -0.17], side: [0.02, 0.1], mouth: [0.31, 0.08], nose: [0.4, 0],
      path: (g) => { g.moveTo(-0.44, 0); g.bezierCurveTo(-0.2, -0.05, -0.12, -0.26, 0.12, -0.25); g.bezierCurveTo(0.5, -0.24, 0.5, 0.24, 0.12, 0.25); g.bezierCurveTo(-0.12, 0.26, -0.2, 0.05, -0.44, 0); } },
    box: { rx: 0.34, ry: 0.27, fh: 0.27, er: 0.07, head: [0.12, -0.26], eye: [0.2, -0.08], tail: [-0.32, 0], top: [-0.05, -0.25], side: [0, 0.1], mouth: [0.23, 0.08], nose: [0.34, 0], path: (g) => g.roundRect(-0.34, -0.27, 0.68, 0.54, 0.1) },
    eel: { rx: 0.5, ry: 0.09, fh: 0.1, er: 0.035, head: [0.36, -0.09], eye: [0.4, -0.025], tail: [-0.48, 0], sway: 1.1, top: [0, -0.07], side: [0.2, 0.05], mouth: [0.42, 0.035], nose: [0.5, 0],
      path: (g, w) => { g.moveTo(0.5, 0); g.quadraticCurveTo(0.48, -0.1, 0.3, -0.1); g.bezierCurveTo(0, -0.1, -0.2, -0.08 + w, -0.54, w * 1.2); g.bezierCurveTo(-0.2, 0.08 + w, 0, 0.1, 0.3, 0.1); g.quadraticCurveTo(0.48, 0.1, 0.5, 0); } },
  };

  // ───────── 尾巴、鰭：畫在接點上。d：預設顏色比身體亮或暗多少；a：透明度；ink：黑色描邊 ─────────
  const whaleTail = (k) => (g, w) => {
    g.moveTo(0, 0);
    g.quadraticCurveTo(-0.12, -0.18 * k + w, -0.26, -0.15 * k + w * 1.4);
    g.quadraticCurveTo(-0.16, w, -0.26, 0.13 * k + w * 1.4);
    g.quadraticCurveTo(-0.12, 0.16 * k + w, 0, 0);
  };
  const TAIL = {
    goldfish: { d: -0.05, a: 0.9, h: 0.38, len: 0.55, path: (g, w) => { g.moveTo(0, 0); g.quadraticCurveTo(-0.25, -0.3 + w, -0.55, -0.36 + w * 1.6); g.quadraticCurveTo(-0.38, w, -0.55, 0.36 + w * 1.6); g.quadraticCurveTo(-0.25, 0.3 + w, 0, 0); } },
    clown: { d: 0, ink: 0.025, h: 0.2, len: 0.26, path: (g, w) => { g.moveTo(0, 0); g.quadraticCurveTo(-0.26, -0.28 + w, -0.24, w); g.quadraticCurveTo(-0.26, 0.28 + w, 0, 0); } },
    puffer: { d: -0.15, h: 0.16, len: 0.22, path: (g, w) => { g.moveTo(0, 0); g.lineTo(-0.22, -0.14 + w); g.lineTo(-0.22, 0.14 + w); } },
    angel: { d: -0.1, h: 0.18, len: 0.22, path: (g, w) => { g.moveTo(0, 0); g.lineTo(-0.22, -0.16 + w); g.lineTo(-0.22, 0.16 + w); } },
    shark: { d: -0.15, h: 0.32, len: 0.28, path: (g, w) => { g.moveTo(0, 0); g.lineTo(-0.28, -0.3 + w * 1.3); g.quadraticCurveTo(-0.18, 0, -0.26, 0.2 + w * 1.3); g.closePath(); } },
    whale: { d: -0.15, h: 0.2, len: 0.26, path: whaleTail(1) },
    narwhal: { d: -0.15, h: 0.16, len: 0.26, path: whaleTail(0.8) },
    koi: { d: -0.05, a: 0.85, h: 0.28, len: 0.47, path: (g, w) => { g.moveTo(0, 0); g.quadraticCurveTo(-0.22, -0.22 + w, -0.47, -0.24 + w * 1.8); g.quadraticCurveTo(-0.32, w, -0.47, 0.24 + w * 1.8); g.quadraticCurveTo(-0.22, 0.22 + w, 0, 0); } },
    jelly: { h: 0 }, // 觸手：drawTentacles
    fork: { d: -0.12, h: 0.36, len: 0.42, path: (g, w) => { g.moveTo(0, -0.03); g.quadraticCurveTo(-0.14, -0.08 + w, -0.42, -0.34 + w * 1.6); g.quadraticCurveTo(-0.24, -0.06 + w, -0.14, w); g.quadraticCurveTo(-0.24, 0.06 + w, -0.42, 0.34 + w * 1.6); g.quadraticCurveTo(-0.14, 0.08 + w, 0, 0.03); } },
    betta: { d: -0.05, a: 0.85, h: 0.5, len: 0.72, rays: true, path: (g, w) => {
      g.moveTo(0, 0);
      g.bezierCurveTo(-0.05, -0.34 + w, -0.3, -0.5 + w, -0.5, -0.46 + w * 1.8);
      for (let i = 0; i < 5; i++) { const y = -0.46 + i * 0.184; g.quadraticCurveTo(-0.72 + Math.abs(i - 2) * 0.03, y + 0.092 + w * 2.2, -0.56 + Math.abs(i - 1.5) * 0.02, y + 0.184 + w * 1.8); }
      g.bezierCurveTo(-0.3, 0.5 + w, -0.05, 0.34 + w, 0, 0);
    } },
    heart: { d: 0.05, h: 0.28, len: 0.42, path: (g, w) => { g.moveTo(0, 0); g.bezierCurveTo(-0.12, -0.2 + w, -0.42, -0.36 + w * 1.5, -0.42, -0.12 + w * 1.4); g.quadraticCurveTo(-0.41, -0.02 + w * 1.2, -0.3, w); g.quadraticCurveTo(-0.41, 0.02 + w * 1.2, -0.42, 0.12 + w * 1.4); g.bezierCurveTo(-0.42, 0.36 + w * 1.5, -0.12, 0.2 + w, 0, 0); } },
  };
  const TOP = {
    goldfish: { d: -0.05, h: 0.14, path: (g) => { g.moveTo(-0.15, 0); g.quadraticCurveTo(-0.02, -0.26, 0.15, -0.02); } },
    clown: { d: 0, ink: 0.025, h: 0.14, path: (g) => { g.moveTo(-0.18, 0); g.quadraticCurveTo(0.02, -0.24, 0.17, -0.02); } },
    angel: { d: -0.1, h: 0.52, both: true, path: (g, w) => { g.moveTo(0.13, -0.04); g.quadraticCurveTo(-0.07, -0.55, -0.34, -0.52 + w * 0.5); g.quadraticCurveTo(-0.14, -0.15, -0.14, 0.04); } }, // 肚子下面也有一片
    shark: { d: -0.15, h: 0.23, path: (g) => { g.moveTo(-0.1, 0); g.lineTo(-0.02, -0.23); g.lineTo(0.1, 0); } },
    sail: { d: -0.1, h: 0.36, rays: true, path: (g, w) => { g.moveTo(-0.22, 0.03); g.quadraticCurveTo(-0.24, -0.2 + w * 0.3, -0.2, -0.3 + w * 0.5); g.quadraticCurveTo(0.02, -0.42 + w * 0.3, 0.16, -0.2); g.quadraticCurveTo(0.2, -0.08, 0.2, 0.03); } },
    spiky: { d: -0.2, h: 0.18, path: (g) => { g.moveTo(-0.24, 0.05); for (let i = 0; i < 5; i++) { const x = -0.24 + i * 0.09, h = [0.1, 0.15, 0.18, 0.15, 0.1][i]; g.lineTo(x - 0.02, 0.02 - h); g.lineTo(x + 0.09, 0.02); } g.lineTo(0.21, 0.05); } },
    wave: { d: -0.1, h: 0.12, path: (g, w) => { g.moveTo(0.22, 0.04); for (let i = 0; i < 5; i++) g.quadraticCurveTo(0.17 - i * 0.1, -0.16 + w * (i / 8), 0.12 - i * 0.1, -0.04 + w * (i / 8)); g.lineTo(-0.28, 0.05); } },
  };
  // own：顏色跟著身體，觀眾的 !副色 不影響
  const SIDE = {
    goldfish: { d: 0.35, own: true, path: (g, w) => g.ellipse(0, 0, 0.12, 0.05, 0.5 + w, 0, TAU) },
    puffer: { d: 0.2, own: true, path: (g, w) => g.ellipse(0, 0, 0.08, 0.035, 0.6 + w * 3, 0, TAU) },
    whale: { d: -0.2, path: (g, w) => g.ellipse(0, 0, 0.12, 0.035, 0.5 + w, 0, TAU) },
    shark: { d: -0.2, path: (g, w) => { g.moveTo(0.08, 0); g.lineTo(-0.09, 0.2 + w * 0.4); g.lineTo(-0.04, 0); } },
    wing: { d: 0.3, flap: 3, path: (g) => { g.moveTo(0.06, 0.02); g.quadraticCurveTo(0, -0.26, -0.26, -0.32); g.quadraticCurveTo(-0.21, -0.24, -0.23, -0.2); g.quadraticCurveTo(-0.17, -0.17, -0.18, -0.12); g.quadraticCurveTo(-0.12, -0.09, -0.12, -0.04); g.quadraticCurveTo(-0.05, 0.04, 0.06, 0.02); } },
    fan: { d: -0.12, a: 0.9, flap: 1.5, rays: true, path: (g) => { g.moveTo(0.04, -0.02); g.quadraticCurveTo(-0.12, -0.02, -0.18, 0.08); g.quadraticCurveTo(-0.12, 0.2, 0.02, 0.22); g.quadraticCurveTo(0.07, 0.1, 0.04, -0.02); } },
  };

  // 畫一片鰭（座標已經移到接點）
  function drawFin(g, fin, color, w) {
    if (fin.flap) g.rotate(w * fin.flap);
    g.save();
    if (fin.a) g.globalAlpha *= fin.a;
    g.fillStyle = color;
    g.beginPath();
    fin.path(g, w);
    g.fill();
    if (fin.ink) { g.strokeStyle = '#111'; g.lineWidth = fin.ink; g.stroke(); }
    if (fin.rays) { // 鰭條
      g.clip();
      g.strokeStyle = 'rgba(0,0,0,0.13)';
      g.lineWidth = 0.012;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(a), Math.sin(a) + w);
        g.stroke();
      }
    }
    g.restore();
  }

  // ───────── 花紋：n 是原本那種魚的半長、半高，換到別的身體會跟著縮放；c 是身體顏色、p 是指定的顏色 ─────────
  const dots = (g, list) => { for (const [x, y, r, r2, a] of list) { g.beginPath(); g.ellipse(x, y, r, r2 || r, a || 0, 0, TAU); g.fill(); } };
  const MARK = {
    clown: { n: [0.42, 0.24], draw(g, p) {
      for (const x of [0.2, -0.04, -0.3]) {
        g.fillStyle = p || '#fff';
        g.strokeStyle = '#111';
        g.lineWidth = 0.025;
        g.beginPath();
        g.ellipse(x, 0, 0.055, 0.3, 0, 0, TAU);
        g.fill();
        g.stroke();
      }
    } },
    angel: { n: [0.33, 0.27], draw(g, p, c) { g.fillStyle = p || shade(c, -0.45); for (const x of [0.18, -0.08]) g.fillRect(x, -1, 0.06, 2); } },
    shark: { n: [0.45, 0.13], draw(g, p, c) {
      g.fillStyle = p || 'rgba(245,248,252,0.95)';
      dots(g, [[0.05, 0.14, 0.5, 0.1]]);
      g.strokeStyle = shade(c, -0.4); // 鰓
      g.lineWidth = 0.012;
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(0.22 - i * 0.035, -0.06); g.lineTo(0.2 - i * 0.035, 0.05); g.stroke(); }
    } },
    puffer: { n: [0.3, 0.3], draw(g, p, c) {
      g.fillStyle = p || 'rgba(255,250,235,0.85)';
      g.beginPath();
      g.arc(0, 0, 0.3 * 0.92, 0.15 * Math.PI, 0.85 * Math.PI);
      g.fill();
      g.fillStyle = shade(c, -0.4);
      dots(g, [[-0.35, -0.45], [0.05, -0.6], [-0.6, -0.1], [-0.2, -0.15]].map(([x, y]) => [x * 0.3, y * 0.3, 0.024]));
    } },
    whale: { n: [0.48, 0.18], draw(g, p) {
      g.fillStyle = p || 'rgba(238,242,248,0.92)';
      dots(g, [[0.12, 0.17, 0.42, 0.08]]);
      g.strokeStyle = 'rgba(120,140,170,0.6)';
      g.lineWidth = 0.008;
      for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(0.42 - i * 0.02, 0.1 + i * 0.012); g.lineTo(-0.1, 0.12 + i * 0.012); g.stroke(); }
    } },
    narwhal: { n: [0.46, 0.15], draw(g, p, c) { g.fillStyle = p || shade(c, -0.35); dots(g, Array.from({ length: 14 }, (_, i) => [-0.35 + ((i * 37) % 70) / 100, -(0.02 + ((i * 13) % 10) / 100), 0.018, 0.01])); } },
    koi: { n: [0.46, 0.18], draw(g, p, c, h) { g.fillStyle = p || '#ff5a2a'; dots(g, Array.from({ length: 4 }, (_, i) => [0.3 - i * 0.2 + ((h >> i) % 7) / 100, -(0.05 + ((h >> (i + 2)) % 5) / 100), 0.1, 0.08, (h % 3) * 0.3])); } },
    scales: { n: [0.42, 0.26], draw(g, p, c) {
      g.strokeStyle = p || shade(c, -0.3);
      g.globalAlpha *= 0.7;
      g.lineWidth = 0.011;
      for (let i = 0; i < 9; i++) for (let j = -4; j < 5; j++) { g.beginPath(); g.arc(-0.42 + i * 0.066, j * 0.075 + (i % 2) * 0.0375, 0.045, -Math.PI / 2, Math.PI / 2); g.stroke(); }
    } },
    fade: { n: [0.42, 0.26], draw(g, p, c) {
      const f = g.createLinearGradient(-0.42, 0, 0.18, 0);
      const [r, gr, b] = hexRgb(C.hex6(p) || hslHex(0, 0, 10));
      f.addColorStop(0, `rgba(${r},${gr},${b},${p ? 0.95 : 0.55})`);
      f.addColorStop(1, `rgba(${r},${gr},${b},0)`);
      g.fillStyle = f;
      g.fillRect(-1, -1, 2, 2);
    } },
  };
  for (const id of Object.keys(C.PATTERNS)) MARK[id] = { n: [0.42, 0.26], draw: (g, p, c, h) => pattern(g, id, 0.42, 0.26, 0.05, p || patternInk(c), h) };

  // 條紋、斑點、星星、愛心（只畫在後 2/3，不蓋到眼睛）；rx、ry：魚身半長、半高，u：粗細，seed：每隻魚位置不同
  function patternInk(c) {
    const [r, g, b] = c[0] === '#' ? hexRgb(c) : [200, 200, 200];
    return r * 0.3 + g * 0.59 + b * 0.11 > 150 ? 'rgba(40,30,60,0.35)' : 'rgba(255,255,255,0.55)';
  }
  function pattern(g, id, rx, ry, u, ink, seed) {
    g.fillStyle = ink;
    if (id === 'stripes') {
      for (let x = -rx; x < rx * 0.4; x += u * 3.2) g.fillRect(x, -ry * 1.2, u * 1.3, ry * 2.4);
      return;
    }
    for (let i = 0; i < 7; i++) {
      const x = -rx * 0.85 + ((seed * (i + 3) * 37) % 100) / 100 * rx * 1.2;
      const y = -ry * 0.7 + ((seed * (i + 7) * 53) % 100) / 100 * ry * 1.4;
      const s = u * (0.8 + ((seed + i * 17) % 5) / 10);
      g.beginPath();
      if (id === 'spots') g.arc(x, y, s, 0, TAU);
      else if (id === 'stars') starPath(g, x, y, s * 1.4, s * 0.6);
      else heartPath(g, x, y, s * 1.2);
      g.fill();
    }
  }
  function starPath(ctx, x, y, ro, ri) {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? ri : ro;
      i ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
  }
  function heartPath(ctx, x, y, s) {
    ctx.moveTo(x, y + s * 0.8);
    ctx.bezierCurveTo(x - s * 1.4, y - s * 0.2, x - s * 0.6, y - s * 1.2, x, y - s * 0.4);
    ctx.bezierCurveTo(x + s * 0.6, y - s * 1.2, x + s * 1.4, y - s * 0.2, x, y + s * 0.8);
  }


  // ───────── 特徵：at 是接在哪裡；back：畫在身體後面 ─────────
  const FEATURE = {
    frown: { at: 'mouth', draw(g, p, c) { g.strokeStyle = p || shade(c, -0.4); g.lineWidth = 0.012; g.beginPath(); g.moveTo(0.06, -0.01); g.quadraticCurveTo(0, 0.02, -0.06, 0); g.stroke(); } },
    smile: { at: 'mouth', draw(g, p, c) { g.strokeStyle = p || shade(c, -0.55); g.lineWidth = 0.018; g.lineCap = 'round'; g.beginPath(); g.moveTo(0.06, -0.015); g.quadraticCurveTo(0.005, 0.055, -0.06, 0); g.stroke(); } },
    grin: { at: 'mouth', draw(g, p, c) { g.strokeStyle = p || shade(c, -0.45); g.lineWidth = 0.01; g.beginPath(); g.moveTo(0.09, -0.02); g.quadraticCurveTo(0.02, 0.02, -0.12, 0); g.stroke(); } },
    pout: { at: 'mouth', draw(g, p) { g.strokeStyle = p || '#5a3a20'; g.lineWidth = 0.02; g.beginPath(); g.arc(0, 0, 0.03, 0, TAU); g.stroke(); } },
    teeth: { at: 'mouth', draw(g, p) {
      g.fillStyle = p || '#2a0f14';
      g.beginPath();
      g.moveTo(0.09, -0.02);
      g.quadraticCurveTo(0, 0.05, -0.1, 0);
      g.fill();
      g.fillStyle = '#fff';
      for (let i = 0; i < 5; i++) { const x = -0.08 + i * 0.033; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 0.012, 0.025); g.lineTo(x + 0.024, 0); g.fill(); }
    } },
    brow: { at: 'eye', draw(g, p) { g.strokeStyle = p || '#111'; g.lineWidth = 0.01; g.beginPath(); g.moveTo(-0.04, -0.04); g.lineTo(0.03, -0.01); g.stroke(); }, byEye: 0.035 },
    blush: { at: 'eye', byEye: 0.065, draw(g, p) { g.globalAlpha *= 0.8; g.fillStyle = p || '#ff6f91'; dots(g, [[-0.05, 0.115, 0.06, 0.036]]); } },
    whisker: { at: 'nose', draw(g, p, c, w) { g.strokeStyle = p || shade(c, -0.4); g.lineWidth = 0.01; g.beginPath(); g.moveTo(-0.01, 0.04); g.quadraticCurveTo(0.05, 0.12, 0.01, 0.18 + w * 0.3); g.stroke(); } },
    horn: { at: 'nose', back: true, draw(g, p) {
      g.strokeStyle = p || '#f2e6c8';
      g.lineWidth = 0.025;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0.49, -0.09);
      g.stroke();
      g.strokeStyle = p ? shade(C.hex6(p) || '#f2e6c8', -0.25) : '#c9b88e';
      g.lineWidth = 0.008;
      for (let i = 0; i < 6; i++) { const x = 0.06 + i * 0.07, y = -(0.01 + i * 0.013); g.beginPath(); g.moveTo(x, y - 0.012); g.lineTo(x + 0.02, y + 0.012); g.stroke(); }
    } },
    lure: { at: 'head', back: true, h: 0.3, draw(g, p, c, w, o) {
      const x = 0.24, y = -0.2 + w * 0.6;
      g.strokeStyle = shade(c, -0.35);
      g.lineWidth = 0.014;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-0.02, 0.03);
      g.quadraticCurveTo(0.02, -0.3, x, y);
      g.stroke();
      const [r, gr, b] = hexRgb(C.hex6(p) || '#ffe66b');
      const glow = g.createRadialGradient(x, y, 0.01, x, y, 0.13);
      glow.addColorStop(0, `rgba(${r},${gr},${b},${0.75 + Math.sin(o.t * 4) * 0.15})`);
      glow.addColorStop(1, `rgba(${r},${gr},${b},0)`);
      g.fillStyle = glow;
      dots(g, [[x, y, 0.13]]);
      g.fillStyle = shade(C.hex6(p) || '#ffe66b', 0.4);
      dots(g, [[x, y, 0.035]]);
    } },
    devil: { at: 'head', back: true, h: 0.13, draw(g, p) {
      g.fillStyle = p || '#d8344a';
      for (const x of [-0.09, 0.05]) { g.beginPath(); g.moveTo(x - 0.035, 0.05); g.quadraticCurveTo(x - 0.05, -0.05, x + 0.02, -0.12); g.quadraticCurveTo(x + 0.01, -0.04, x + 0.045, 0.05); g.fill(); }
    } },
  };

  // ───────── 眼睛（表情、睡覺每種眼睛都共用） ─────────
  function drawEye(ctx, x, y, r, f) {
    const ink = '#14141c';
    const line = (w) => { ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1, r * w); ctx.lineCap = 'round'; };
    if (f.state === 'sleep' || f.expr === 'sleepy') {
      if (f.expr === 'sleepy' && f.state !== 'sleep') { // 半閉的眼睛
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(x + r * 0.25, y + r * 0.15, r * 0.5, 0, Math.PI);
        ctx.fill();
        line(0.3);
        ctx.beginPath();
        ctx.moveTo(x - r, y);
        ctx.lineTo(x + r, y);
        ctx.stroke();
        return;
      }
      ctx.strokeStyle = '#1a1a22';
      ctx.lineWidth = Math.max(1, r * 0.4);
      ctx.beginPath();
      ctx.arc(x, y - r * 0.2, r * 0.8, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      return;
    }
    if (f.expr === 'happy' || f.expr === 'wink') { // ^ 形的笑眼
      line(0.35);
      ctx.beginPath();
      ctx.arc(x, y + r * 0.3, r * 0.75, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
      if (f.expr === 'happy') return;
    }
    if (f.expr === 'wink') return;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x, y, r * (f.expr === 'surprised' ? 1.25 : 1), 0, TAU);
    ctx.fill();
    if (f.expr === 'love' || f.expr === 'star') { // 愛心眼、星星眼
      ctx.fillStyle = f.expr === 'love' ? '#ff3d7a' : '#ffc400';
      ctx.beginPath();
      if (f.expr === 'love') heartPath(ctx, x + r * 0.1, y + r * 0.1, r * 0.75);
      else starPath(ctx, x + r * 0.1, y, r * 0.95, r * 0.42);
      ctx.fill();
      return;
    }
    if (f.expr === 'dizzy') { // 漩渦眼
      line(0.18);
      ctx.beginPath();
      for (let i = 0; i < 24; i++) {
        const a = i * 0.55, rr = (i / 24) * r * 0.8;
        i ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      return;
    }
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(x + r * 0.25, y, r * (f.expr === 'surprised' ? 0.35 : 0.6), 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x + r * 0.4, y - r * 0.3, r * 0.22, 0, TAU);
    ctx.fill();
    if (f.expr === 'angry') { // 斜斜的眉毛
      line(0.35);
      ctx.beginPath();
      ctx.moveTo(x - r * 0.9, y - r * 1.35);
      ctx.lineTo(x + r * 0.9, y - r * 0.75);
      ctx.stroke();
    }
  }

  // x、y、r 是像素；kind：眼睛零件；p：指定的顏色；c：身體顏色
  function eyePart(g, kind, x, y, r, p, c, o) {
    if (kind === 'twin') { // 正面的兩顆眼睛
      for (const s of [-1, 1]) drawEye(g, x + s * r * 1.35, y, r * 0.95, o);
      return;
    }
    const plain = o.state === 'sleep' || o.expr;
    if (kind === 'dot' && !plain) {
      g.fillStyle = p || '#111';
      g.beginPath();
      g.arc(x, y, (r * 5) / 7, 0, TAU);
      g.fill();
      return;
    }
    if (kind === 'big' && !plain) {
      const R = r * 1.45;
      const disc = (dx, dy, k, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x + dx * R, y + dy * R, k * R, 0, TAU); g.fill(); };
      disc(0, 0, 1, '#fff');
      disc(0.12, 0.04, 0.78, p || '#3a7bd5');
      disc(0.14, 0.06, 0.5, '#14141c');
      disc(0.36, -0.28, 0.26, '#fff');
      disc(-0.12, 0.34, 0.14, 'rgba(255,255,255,0.85)');
      return;
    }
    drawEye(g, x, y, r, o);
    if (p && !plain) { // 換瞳孔顏色
      g.fillStyle = p;
      g.beginPath();
      g.arc(x + r * 0.25, y, r * 0.6, 0, TAU);
      g.fill();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(x + r * 0.4, y - r * 0.3, r * 0.22, 0, TAU);
      g.fill();
    }
    if (kind === 'lash') {
      g.strokeStyle = '#14141c';
      g.lineWidth = Math.max(1, r * 0.2);
      g.lineCap = 'round';
      for (const a of [-2.5, -2.05, -1.6]) { g.beginPath(); g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a - 0.12) * r * 1.65, y + Math.sin(a - 0.12) * r * 1.65); g.stroke(); }
    }
    if (kind === 'sharp' && !plain) { // 斜斜的眼皮蓋住上緣
      g.fillStyle = shade(c, -0.25);
      g.beginPath();
      g.arc(x, y, r * 1.06, Math.PI * 0.95, Math.PI * 1.95);
      g.lineTo(x + r * 0.95, y + r * 0.1);
      g.lineTo(x - r * 1.05, y - r * 0.55);
      g.fill();
    }
  }

  // ───────── 配件：x、y 是頭頂，b.ex、b.ey 是眼睛，u 是大小（都是像素） ─────────
  function drawWear(ctx, id, b, u, color, o) {
    const x = b.hx, y = b.hy;
    const wc = (d) => tint(color, o, d);
    ctx.save();
    ctx.lineJoin = 'round';
    switch (id) {
      case 'hat': // 禮帽
        ctx.fillStyle = wc('#22222a');
        ctx.fillRect(x - u * 0.45, y - u * 1.0, u * 0.9, u * 0.95);
        ctx.fillStyle = '#c0304a';
        ctx.fillRect(x - u * 0.45, y - u * 0.3, u * 0.9, u * 0.2);
        ctx.fillStyle = wc('#22222a');
        ctx.beginPath();
        ctx.ellipse(x, y, u * 0.8, u * 0.16, 0, 0, TAU);
        ctx.fill();
        break;
      case 'crown':
        ctx.fillStyle = wc('#ffcf3a');
        ctx.strokeStyle = '#c99400';
        ctx.lineWidth = Math.max(1, u * 0.06);
        ctx.beginPath();
        ctx.moveTo(x - u * 0.6, y + u * 0.05);
        ctx.lineTo(x - u * 0.65, y - u * 0.6);
        ctx.lineTo(x - u * 0.3, y - u * 0.3);
        ctx.lineTo(x, y - u * 0.8);
        ctx.lineTo(x + u * 0.3, y - u * 0.3);
        ctx.lineTo(x + u * 0.65, y - u * 0.6);
        ctx.lineTo(x + u * 0.6, y + u * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e8435a';
        for (const dx of [-0.32, 0, 0.32]) { ctx.beginPath(); ctx.arc(x + dx * u, y - u * 0.12, u * 0.09, 0, TAU); ctx.fill(); }
        break;
      case 'glasses': // 墨鏡：一片鏡片蓋在眼睛上，鏡腳往後
        ctx.fillStyle = wc('rgba(20,20,30,0.92)');
        ctx.strokeStyle = '#111';
        ctx.lineWidth = Math.max(1.2, u * 0.1);
        ctx.beginPath();
        ctx.roundRect(b.ex - u * 0.32, b.ey - u * 0.22, u * 0.64, u * 0.44, u * 0.16);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(b.ex - u * 0.32, b.ey - u * 0.08);
        ctx.lineTo(b.ex - u * 0.95, b.ey - u * 0.2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(b.ex - u * 0.18, b.ey - u * 0.14, u * 0.12, u * 0.12);
        break;
      case 'bow':
        ctx.fillStyle = wc('#ff6fae');
        ctx.beginPath();
        ctx.moveTo(x - u * 0.15, y - u * 0.15);
        ctx.lineTo(x - u * 0.7, y - u * 0.5);
        ctx.lineTo(x - u * 0.7, y + u * 0.15);
        ctx.closePath();
        ctx.moveTo(x - u * 0.15, y - u * 0.15);
        ctx.lineTo(x + u * 0.4, y - u * 0.5);
        ctx.lineTo(x + u * 0.4, y + u * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e0408a';
        ctx.beginPath();
        ctx.arc(x - u * 0.15, y - u * 0.17, u * 0.16, 0, TAU);
        ctx.fill();
        break;
      case 'pirate':
        ctx.fillStyle = wc('#1d1d22');
        ctx.beginPath();
        ctx.moveTo(x - u * 0.9, y + u * 0.05);
        ctx.quadraticCurveTo(x - u * 0.6, y - u * 0.9, x, y - u * 0.75);
        ctx.quadraticCurveTo(x + u * 0.6, y - u * 0.9, x + u * 0.9, y + u * 0.05);
        ctx.quadraticCurveTo(x, y - u * 0.2, x - u * 0.9, y + u * 0.05);
        ctx.fill();
        ctx.fillStyle = '#f2f2f2';
        ctx.beginPath();
        ctx.arc(x, y - u * 0.42, u * 0.13, 0, TAU);
        ctx.fill();
        ctx.fillRect(x - u * 0.16, y - u * 0.3, u * 0.32, u * 0.05);
        break;
      case 'flower':
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU - Math.PI / 2;
          ctx.fillStyle = i % 2 ? wc('#ff8ac0') : color ? shade(C.hex6(color) || '#ffa8d0', 0.25) : '#ffa8d0';
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * u * 0.3, y - u * 0.35 + Math.sin(a) * u * 0.3, u * 0.22, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = '#ffd23f';
        ctx.beginPath();
        ctx.arc(x, y - u * 0.35, u * 0.16, 0, TAU);
        ctx.fill();
        break;
      case 'headphones':
        ctx.strokeStyle = '#2b2b38';
        ctx.lineWidth = Math.max(2, u * 0.16);
        ctx.beginPath();
        ctx.arc(x - u * 0.15, y + u * 0.35, u * 0.6, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        ctx.fillStyle = wc('#ff5a5a');
        ctx.beginPath();
        ctx.ellipse(b.ex - u * 0.55, b.ey, u * 0.22, u * 0.3, 0, 0, TAU);
        ctx.fill();
        break;
      case 'halo': {
        const fy = y - u * 0.55 + Math.sin(o.t * 3 + o.hue) * u * 0.08;
        ctx.strokeStyle = wc('#ffe37a');
        ctx.lineWidth = Math.max(2, u * 0.14);
        ctx.shadowColor = '#fff3b0';
        ctx.shadowBlur = 8 * o.S;
        ctx.beginPath();
        ctx.ellipse(x, fy, u * 0.5, u * 0.16, 0, 0, TAU);
        ctx.stroke();
        break;
      }
    }
    ctx.restore();
  }

  // ───────── 組起來 ─────────
  const bodyPart = (parts) => parts.find((q) => q.slot === 'body');
  const bodyId = (parts) => bodyPart(parts).id;
  // 身體的實際尺寸與接點（膨起來、拉高都算進去），單位是身長
  function shape(parts, o) {
    const q = bodyPart(parts), b = BODY[q.id];
    const k = b.puff ? 1 + (o.puff || 0) * 0.55 : 1;
    const v = q.s * k;
    const at = ([x, y]) => [x * k, y * v];
    const m = { b, k, v, stretch: q.s, rx: b.rx * k, ry: b.ry * v, er: b.er, w: o.sw / o.L };
    for (const a of ['head', 'eye', 'tail', 'top', 'side', 'mouth', 'nose']) m[a] = at(b[a]);
    if (b.sway) m.tail[1] += m.w * b.sway;
    if (b.dome) { // 水母的眼睛在正中間，跟著一縮一放
      const pulse = Math.sin(o.t * 3 + o.hue);
      m.R = 0.32 * (1 + pulse * 0.07);
      m.rh = m.R * (0.85 - pulse * 0.08);
      m.face = [0, -m.rh * 0.35 * v];
    }
    return m;
  }
  function domePath(g, m) {
    g.ellipse(0, 0, m.R, m.rh, 0, Math.PI, 0);
    for (let i = 0; i <= 8; i++) g.lineTo(m.R - (i / 8) * 2 * m.R, (i % 2 ? 0.12 : 0) * m.R);
  }

  // o：{ parts, base（錦鯉用）, own（魚種原本的顏色）, color, color2, wear, wearColor, pattern, L, sw, t, now, S, hue, puff, state, expr }
  // 原點是魚的中心、魚頭朝右；L 是身長（像素），sw 是尾巴擺動（像素），t 是秒
  function drawFish(ctx, o) {
    const { L, parts } = o;
    const picked = o.color === 'rainbow' ? rainbow(o) : o.color;
    const main = picked || o.own;
    const c = picked && o.base ? o.base : main; // 錦鯉換色時身體留白，換的是斑點
    const m = shape(parts, o);
    const { b, w } = m;
    const by = (slot) => parts.filter((q) => q.slot === slot);
    const paint = (q, fallback, own) => (own ? null : tint(o.color2, o, '')) || tint(q.c, o, fallback);
    // 移到接點，套上這個零件自己的位移、角度、大小；之後座標以身長為 1
    const put = (q, [ax, ay], fn, flip = 1) => {
      ctx.save();
      ctx.translate((ax + q.x) * L, (ay + q.y * flip) * L);
      if (q.r) ctx.rotate((q.r * flip * Math.PI) / 180);
      ctx.scale(L * q.s, L * q.s * flip);
      fn();
      ctx.restore();
    };
    const feature = (back) => {
      for (const q of by('feature')) {
        const f = FEATURE[q.id];
        if (!!f.back !== back) continue;
        const at = f.at === 'eye' && m.face ? m.face : m[f.at];
        const k = f.byEye ? m.er / f.byEye : 1; // 跟著眼睛大小
        put({ ...q, s: q.s * k }, at, () => f.draw(ctx, tint(q.c, o, ''), c, w, o));
      }
    };

    feature(true);
    for (const q of by('tail')) {
      if (q.id === 'jelly') { tentacles(ctx, q, m, tint(o.color2, o, '') || tint(q.c, o, shade(main, 0.3)), main, o); continue; }
      put(q, m.tail, () => drawFin(ctx, TAIL[q.id], paint(q, shade(c, TAIL[q.id].d)), w));
    }
    for (const q of by('top')) {
      const col = paint(q, shade(c, TOP[q.id].d));
      put(q, m.top, () => drawFin(ctx, TOP[q.id], col, w));
      if (TOP[q.id].both) put(q, [m.top[0], -m.top[1]], () => drawFin(ctx, TOP[q.id], col, -w), -1);
    }

    // 身體與花紋
    ctx.save();
    if (b.dome) {
      ctx.shadowColor = main;
      ctx.shadowBlur = 14 * o.S;
      ctx.globalAlpha *= 0.75;
      ctx.scale(L, L * m.stretch);
      const g = ctx.createRadialGradient(0, -m.rh * 0.4, m.R * 0.1, 0, -m.rh * 0.2, m.R * 1.1);
      g.addColorStop(0, shade(main, 0.6));
      g.addColorStop(1, main);
      ctx.fillStyle = g;
      ctx.beginPath();
      domePath(ctx, m);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowColor = 'transparent';
    } else {
      ctx.scale(L * m.k, L * m.v);
      if (b.puff && o.puff > 0.05) { // 河豚的刺
        ctx.strokeStyle = shade(c, -0.35);
        ctx.lineWidth = 0.025 / m.k;
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * TAU, r = b.rx, tip = r + (0.1 * o.puff) / m.k;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
          ctx.lineTo(Math.cos(a) * tip, Math.sin(a) * tip);
          ctx.stroke();
        }
      }
      const g = ctx.createLinearGradient(0, -b.fh, 0, b.fh);
      g.addColorStop(0, shade(c, 0.25));
      g.addColorStop(0.55, c);
      g.addColorStop(1, shade(c, -0.25));
      ctx.fillStyle = g;
      ctx.beginPath();
      b.path(ctx, w);
      ctx.fill();
    }
    const marks = by('mark');
    if (marks.length) {
      ctx.save();
      ctx.clip();
      for (const q of marks) {
        const { n, draw } = MARK[q.id];
        ctx.save();
        ctx.translate(q.x, q.y + (b.dome ? -0.13 : 0));
        if (q.r) ctx.rotate((q.r * Math.PI) / 180);
        ctx.scale((q.s * b.rx) / n[0], (q.s * (b.dome ? 0.15 : b.ry)) / n[1]);
        draw(ctx, tint(q.c, o, '') || (q.id === 'koi' && picked && o.base ? picked : ''), c, o.hue);
        ctx.restore();
      }
      ctx.restore();
    }
    if (b.line) {
      ctx.strokeStyle = '#111';
      ctx.lineWidth = b.line;
      ctx.beginPath();
      b.path(ctx, w);
      ctx.stroke();
    }
    ctx.restore();

    for (const q of by('side')) put(q, m.side, () => drawFin(ctx, SIDE[q.id], paint(q, shade(c, SIDE[q.id].d), SIDE[q.id].own), w));
    for (const q of by('eye')) {
      const [x, y] = m.face || m.eye;
      if (q.id === 'twin' && b.dome) for (const s of [-1, 1]) drawEye(ctx, (s * m.R * 0.3 + q.x) * L, (y + q.y) * L, m.er * q.s * L, o);
      else eyePart(ctx, q.id, (x + q.x) * L, (y + q.y) * L, m.er * q.s * L, tint(q.c, o, ''), c, o);
    }
    feature(false);

    const spot = { rx: m.rx * L, ry: m.ry * L, dome: b.dome, hx: m.head[0] * L, hy: m.head[1] * L, ex: m.eye[0] * L, ey: m.eye[1] * L };
    dress(ctx, o, spot, main);
    if (!o.wear) for (const q of by('wear')) {
      ctx.save();
      ctx.translate(spot.hx + q.x * L, spot.hy + q.y * L);
      if (q.r) ctx.rotate((q.r * Math.PI) / 180);
      ctx.translate(-spot.hx, -spot.hy);
      drawWear(ctx, q.id, spot, wearSize(o) * q.s, o.wearColor || q.c, o);
      ctx.restore();
    }
  }

  const wearSize = (o) => clamp(o.L * 0.2, 7 * o.S, 30 * o.S);
  // 觀眾自己的花紋、配件（!花紋、!戴），圖片魚也用這個。b：魚身的半長、半高、頭頂、眼睛（像素）
  function dress(ctx, o, b, main) {
    if (o.pattern) {
      const { rx, ry } = b;
      ctx.save();
      ctx.beginPath();
      if (b.dome) ctx.ellipse(0, 0, rx, ry, 0, Math.PI, 0);
      else ctx.ellipse(0, 0, rx * 0.96, ry * 0.92, 0, 0, TAU);
      ctx.clip();
      ctx.beginPath();
      ctx.rect(-rx * 1.2, -ry * 1.2, rx * (b.dome ? 2.4 : 1.55), ry * 2.4);
      ctx.clip();
      pattern(ctx, o.pattern, rx, ry, Math.max(o.L * 0.05, 2 * o.S), tint(o.color2, o, patternInk(main)), o.hue);
      ctx.restore();
    }
    if (o.wear) drawWear(ctx, o.wear, b, wearSize(o), o.wearColor, o);
  }

  // 觸手：水母從傘緣垂下來；接在別的身體上就從肚子垂下來
  function tentacles(ctx, q, m, color, glow, o) {
    const { L, S, t } = o;
    const half = m.b.dome ? m.R : m.rx * 0.65, top = m.b.dome ? 0 : m.ry * 0.6;
    ctx.save();
    ctx.translate(q.x * L, (top + q.y) * L);
    if (q.r) ctx.rotate((q.r * Math.PI) / 180);
    ctx.shadowColor = glow;
    ctx.shadowBlur = 14 * S;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2 * S;
    ctx.globalAlpha *= 0.75;
    for (let i = 0; i < 5; i++) {
      const x0 = (-0.7 + i * 0.35) * half * L;
      ctx.beginPath();
      ctx.moveTo(x0, 0);
      for (let k = 1; k <= 6; k++) ctx.lineTo(x0 + Math.sin(t * 3 + i + k * 0.9) * 4 * S * (k / 3), (k / 6) * L * 0.7 * q.s);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 沒組過的水母不分左右；裝了尾巴、鰭或特徵就要跟著轉向
  const sideless = (parts) => bodyId(parts) === 'jelly' && !parts.some((q) => (q.slot === 'tail' && q.id !== 'jelly') || q.slot === 'side' || q.slot === 'top' || q.slot === 'feature');

  // 往上、往下、往後、往前各佔幾倍身長（放名字和泡泡、縮圖置中用）
  function extent(parts, puff = 0) {
    const m = shape(parts, { L: 1, sw: 0, t: 0, hue: 0, puff });
    let up = m.ry, down = m.b.dome ? 0.05 : m.ry, left = m.rx, right = Math.max(m.rx, m.nose[0]);
    for (const q of parts) {
      if (q.slot === 'tail') {
        if (q.id === 'jelly') down = Math.max(down, (m.b.dome ? 0 : m.ry * 0.6) + 0.7 * q.s + q.y);
        else { const h = TAIL[q.id].h * q.s; up = Math.max(up, h - q.y - m.tail[1]); down = Math.max(down, h + q.y + m.tail[1]); left = Math.max(left, TAIL[q.id].len * q.s - q.x - m.tail[0]); }
      }
      if (q.slot === 'top') {
        const h = TOP[q.id].h * q.s - q.y - m.top[1];
        up = Math.max(up, h);
        if (TOP[q.id].both) down = Math.max(down, h);
      }
      if (q.slot === 'side' && q.id === 'wing') up = Math.max(up, 0.32 * q.s - q.y - m.side[1]);
      if (q.slot === 'feature' && FEATURE[q.id].h) up = Math.max(up, FEATURE[q.id].h * q.s - q.y - m[FEATURE[q.id].at][1]);
      if (q.slot === 'feature' && q.id === 'horn') right = Math.max(right, m.nose[0] + q.x + 0.49 * q.s);
      if (q.slot === 'feature' && q.id === 'lure') right = Math.max(right, m.head[0] + q.x + 0.37 * q.s);
      if (q.slot === 'wear' && q.id !== 'glasses' && q.id !== 'headphones') up = Math.max(up, 0.2 * q.s - q.y - m.head[1]);
    }
    return { up, down, left, right };
  }

  // 頭像貼在魚身中間：半徑看魚身高度
  const bodyHeight = (parts, puff) => shape(parts, { L: 1, sw: 0, t: 0, hue: 0, puff }).ry;

  return { BODY, TAIL, TOP, SIDE, MARK, FEATURE, drawFish, dress, rainbow, extent, bodyHeight, bodyId, sideless, starPath, heartPath, hslHex, hexRgb };
});

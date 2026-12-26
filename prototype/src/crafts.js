// 사람 손을 탄 물건과 나비: 옹기 무늬, 나뭇결, 다듬은 디딤돌, 나비 여섯 종의 날개. 무늬는 모두 캔버스에 직접 그린다
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const random = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const board = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d'); };
const texture = (g, color, wrap) => { const t = new THREE.CanvasTexture(g.canvas); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (wrap) t.wrapS = THREE.RepeatWrapping; return t; };
const blot = (g, x, y, r, color, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${color},${a})`); q.addColorStop(1, `rgba(${color},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };

// 옹기: 잿물이 얼룩지며 흐르고, 물레 자국이 가로로 남고, 배에는 손가락으로 훑은 물결무늬가 있다
export function jarSkin(wave, small) {
  const W = small ? 1024 : 2048, H = W / 2, k = W / 2048, r = random(17), g = board(W, H), b = board(W, H);
  const base = g.createLinearGradient(0, 0, 0, H); base.addColorStop(0, '#6d3f22'); base.addColorStop(0.35, '#58301a'); base.addColorStop(0.8, '#472513'); base.addColorStop(1, '#3c2012'); g.fillStyle = base; g.fillRect(0, 0, W, H); b.fillStyle = '#808080'; b.fillRect(0, 0, W, H);
  for (let i = 0; i < 700; i++) { const x = r() * W, y = r() * H, R = (20 + r() * 110) * k, c = r() < 0.5 ? '150,92,44' : '20,9,4', a = 0.05 + r() * 0.10; for (const q of [-W, 0, W]) blot(g, x + q, y, R, c, a); }
  for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * H * 0.35, L = (60 + r() * 260) * k, w = (5 + r() * 16) * k, q = g.createLinearGradient(0, y, 0, y + L); q.addColorStop(0, 'rgba(168,108,52,.20)'); q.addColorStop(1, 'rgba(168,108,52,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(x, y + L / 2, w, L / 2, 0, 0, 7); g.fill(); } // 흘러내린 잿물
  for (let y = 0; y < H; y += (5 + r() * 9) * k) { const d = r() < 0.5, a = 0.05 + r() * 0.09; for (const [q, m] of [[g, 0.7], [b, 1]]) { q.fillStyle = `rgba(${d ? '0,0,0' : '255,235,210'},${a * m})`; q.fillRect(0, y, W, (2 + r() * 3) * k); } } // 물레 자국
  for (let i = 0; i < 1500; i++) { const x = r() * W, y = r() * H, R = (0.8 + r() * 2.4) * k; g.fillStyle = r() < 0.6 ? 'rgba(15,7,3,.55)' : 'rgba(196,140,80,.35)'; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); }
  if (wave) {
    const line = (f, w, cg, cb) => { for (const [q, c] of [[g, cg], [b, cb]]) { q.strokeStyle = c; q.lineWidth = w * k; q.lineCap = 'round'; q.beginPath(); for (let x = -8; x <= W + 8; x += 6) { const y = f(x / W) * H; x < 0 ? q.moveTo(x, y) : q.lineTo(x, y); } q.stroke(); } };
    for (let i = 0; i < 3; i++) line(u => 0.455 + i * 0.022 + 0.036 * Math.sin(u * Math.PI * 22) + 0.006 * Math.sin(u * Math.PI * 6 + i), 13, 'rgba(166,112,62,.62)', 'rgba(30,30,30,.75)');
    for (const y of [0.385, 0.40, 0.57]) line(() => y, 9, 'rgba(122,74,38,.55)', 'rgba(235,235,235,.9)');
  }
  return { map: texture(g, true, true), bumpMap: texture(b, false, true) };
}
// 나뭇결 널빤지. paint를 주면 칠이 군데군데 벗겨진 모습이 된다
export function planks(n, tone, paint, seed = 5) {
  const S = 512, r = random(seed), g = board(S, S), b = board(S, S), w = S / n, wood = (x0, x1) => { for (let i = 0; i < (x1 - x0) * 0.9; i++) { const x = x0 + r() * (x1 - x0), a = 0.05 + r() * 0.16, bow = (r() - 0.5) * 12, dark = r() < 0.65; for (const [q, m] of [[g, 1], [b, 1.6]]) { q.strokeStyle = `rgba(${dark ? '30,14,4' : '255,220,170'},${a * m})`; q.lineWidth = 0.6 + r() * 1.6; q.beginPath(); q.moveTo(x, 0); q.bezierCurveTo(x + bow, S / 3, x - bow, S / 1.5, x + bow / 2, S); q.stroke(); } } };
  b.fillStyle = '#909090'; b.fillRect(0, 0, S, S);
  for (let i = 0; i < n; i++) {
    const x = i * w, c = new THREE.Color(tone).multiplyScalar(0.8 + r() * 0.4); g.fillStyle = `#${c.getHexString()}`; g.fillRect(x, 0, w + 1, S); g.save(); g.beginPath(); g.rect(x, 0, w, S); g.clip(); wood(x, x + w);
    for (let k = 0; k < 2; k++) { const kx = x + w * (0.25 + r() * 0.5), ky = r() * S; for (let q = 5; q > 0; q--) { g.strokeStyle = 'rgba(40,18,6,.35)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(kx, ky, q * w * 0.03, q * w * 0.055, 0, 0, 7); g.stroke(); } blot(g, kx, ky, w * 0.12, '30,12,4', 0.7); } g.restore(); // 옹이
  }
  if (paint) {
    const p = board(S, S); p.fillStyle = paint; p.fillRect(0, 0, S, S); for (let i = 0; i < 260; i++) blot(p, r() * S, r() * S, 20 + r() * 70, r() < 0.5 ? '255,255,255' : '0,0,0', 0.05); p.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 420; i++) { const edge = r() < 0.6, x = edge ? Math.round(r() * n) * w + (r() - 0.5) * 9 : r() * S, y = r() * S, L = 4 + r() * (edge ? 46 : 20); p.globalAlpha = 0.5 + r() * 0.5; p.beginPath(); p.ellipse(x, y, 0.8 + r() * 2.6, L / 2, (r() - 0.5) * 0.1, 0, 7); p.fill(); } // 벗겨진 칠
    g.globalAlpha = 0.93; g.drawImage(p.canvas, 0, 0); g.globalAlpha = 1; g.save(); g.globalAlpha = 0.5; wood(0, S); g.restore(); b.save(); b.globalAlpha = 0.35; b.drawImage(p.canvas, 0, 0); b.restore();
  }
  for (let i = 0; i <= n; i++) for (const q of [g, b]) { q.fillStyle = 'rgba(12,6,3,.85)'; q.fillRect(i * w - 2, 0, 4, S); } // 널 사이 틈
  return { map: texture(g, true), bumpMap: texture(b, false) };
}
// 넓적한 디딤돌: 테두리는 삐뚤고 모서리는 닳았다. 윗면 높이 0.15
export function slab(seed, fine) {
  const g0 = new THREE.LatheGeometry([[0.001, 0.15], [0.35, 0.15], [0.7, 0.148], [0.88, 0.135], [0.96, 0.10], [1, 0.03], [1.02, -0.08], [1.0, -0.3], [0.94, -0.6]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), fine ? 56 : 24); g0.deleteAttribute('uv'); g0.deleteAttribute('normal');
  const g = mergeVertices(g0, 1e-3), p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), d = Math.hypot(x, z), k = 1 + 0.07 * Math.sin(a * 3 + seed) + 0.045 * Math.sin(a * 5 + seed * 2.3) + 0.022 * Math.sin(a * 11 + seed * 4) + 0.010 * Math.sin(a * 23 + seed); p.setXYZ(i, x * k, y - 0.012 * (0.5 + 0.5 * Math.sin(x * 7 + seed) * Math.sin(z * 6 + seed)) * Math.min(1, d * 2), z * k); uv.set([x * 0.5 + seed * 0.37, z * 0.5 + y * 0.7], i * 2); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
// 나비 여섯 종. 왼쪽 변이 몸통이다. size: 크기, beat: 날갯짓 빠르기(큰 나비일수록 느리다)
const FORE = 'M6 262C40 170 210 52 420 22C486 16 500 50 480 104C450 190 372 262 262 290C160 306 60 296 6 280Z', HIND = 'M6 250C70 232 210 236 300 296C372 350 356 446 270 474C176 500 70 420 6 296Z';
const FORE_LONG = 'M6 256C60 150 230 40 452 14C500 12 506 40 486 96C452 184 392 250 300 282C180 306 60 296 6 278Z', HIND_TAIL = 'M6 250C80 228 220 236 290 286C340 326 338 372 306 404C318 440 330 470 318 500C304 512 290 500 284 470C278 448 262 434 236 432C150 428 60 380 6 296Z';
const FORE_RAG = 'M6 260C50 170 190 70 392 34C440 28 462 48 446 84C424 110 436 128 432 158C402 176 404 206 372 218C348 236 330 262 262 284C160 304 60 294 6 280Z', HIND_RAG = 'M6 250C80 232 200 240 286 290C318 314 310 340 332 362C318 384 326 410 296 420C290 452 262 440 246 462C176 474 70 410 6 296Z';
export const BUTTERFLIES = [
  { name: '배추흰나비', size: 0.9, beat: 13, fore: FORE, hind: HIND, base: '#8f8f86', c1: '#fffef6', c2: '#fbf9ea', vein: 'rgba(96,92,80,.42)', edge: 'rgba(70,66,60,.55)', body: 0x4d4a42, mark(g, blot, b) { if (b) return blot(g, 230, 268, 24, '40,36,36', 0.7); blot(g, 486, 26, 135, '38,34,34', 0.95); blot(g, 356, 128, 27, '30,26,26', 1); blot(g, 300, 214, 25, '30,26,26', 0.95); } },
  { name: '노랑나비', size: 0.85, beat: 14, fore: FORE, hind: HIND, base: '#9a8a30', c1: '#ffe23c', c2: '#ffd52a', vein: 'rgba(150,110,10,.35)', edge: 'rgba(60,40,20,.8)', body: 0x5a4a20, mark(g, blot, b, shape) { g.strokeStyle = '#2c2018'; g.lineWidth = b ? 34 : 74; g.stroke(shape); if (b) return blot(g, 190, 350, 40, '240,120,20', 0.95); for (const [x, y] of [[448, 78], [430, 120], [398, 164], [352, 206]]) blot(g, x, y, 17, '255,226,70', 1); blot(g, 268, 160, 22, '20,14,10', 1); } },
  { name: '호랑나비', size: 1.45, beat: 8.5, fore: FORE_LONG, hind: HIND_TAIL, base: '#3a3018', c1: '#f6e9a8', c2: '#f4e39a', vein: 'rgba(16,12,8,.95)', veinW: 9, edge: '#15100b', body: 0x2a2418, mark(g, blot, b, shape) { g.strokeStyle = '#15100b'; g.lineWidth = b ? 74 : 62; g.stroke(shape); if (!b) { g.lineWidth = 21; for (const [x, y, X, Y] of [[150, 128, 172, 250], [214, 96, 246, 226], [282, 66, 306, 178], [344, 44, 356, 132]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); } for (let i = 0; i < 8; i++) blot(g, 474 - i * 21, 58 + i * 29, 13, '246,233,168', 1); } else { for (const [x, y] of [[298, 322], [300, 362], [270, 398], [228, 410], [180, 402]]) blot(g, x, y, 21, '70,130,220', 1); blot(g, 262, 418, 24, '232,84,30', 1); for (const [x, y] of [[322, 330], [322, 376], [150, 404]]) blot(g, x, y, 12, '246,233,168', 1); } } },
  { name: '남방부전나비', size: 0.62, beat: 17, fore: FORE, hind: HIND, base: '#5a6488', c1: '#a9c0f4', c2: '#9db6f0', vein: 'rgba(60,70,120,.35)', edge: '#f4f2ea', body: 0x6a7086, mark(g, blot, b, shape) { g.strokeStyle = 'rgba(52,50,66,.85)'; g.lineWidth = b ? 26 : 52; g.stroke(shape); if (b) for (let i = 0; i < 6; i++) blot(g, 330 - i * 34, 372 + i * 17, 11, '30,28,40', 0.9); } },
  { name: '네발나비', size: 1.0, beat: 12, fore: FORE_RAG, hind: HIND_RAG, base: '#7a4a1c', c1: '#ee8a28', c2: '#f29a34', vein: 'rgba(110,50,10,.45)', edge: '#4a2a12', body: 0x5e3c1c, mark(g, blot, b, shape) { g.strokeStyle = 'rgba(86,46,18,.9)'; g.lineWidth = 40; g.stroke(shape); for (const [x, y, R] of b ? [[150, 300, 22], [204, 340, 20], [236, 380, 16], [130, 360, 18]] : [[168, 176, 26], [226, 150, 28], [286, 112, 30], [240, 226, 24], [306, 196, 22], [352, 132, 20]]) blot(g, x, y, R, '40,20,8', 1); } },
  { name: '제비나비', size: 1.5, beat: 8, fore: FORE_LONG, hind: HIND_TAIL, base: '#0c1016', c1: '#1b4a5e', c2: '#1a6a78', vein: 'rgba(2,4,8,.85)', veinW: 7, edge: '#05070a', body: 0x14161c, mark(g, blot, b) { for (let i = 0; i < 26; i++) blot(g, 60 + (i * 97) % 300, (b ? 290 : 90) + (i * 61) % 150, 40, b ? '40,150,190' : '30,120,120', 0.16); if (b) for (const [x, y] of [[300, 336], [300, 380], [262, 414], [206, 412]]) blot(g, x, y, 17, '210,70,90', 0.95); else blot(g, 480, 30, 200, '4,6,10', 0.8); } },
  // 밤에 나는 나방 둘
  { name: '긴꼬리산누에나방', size: 1.7, beat: 6, fore: FORE_LONG, hind: 'M6 250C80 228 220 236 290 286C330 316 322 350 296 372C286 410 316 452 372 486C392 500 384 512 356 506C296 494 250 460 232 420C150 420 60 380 6 296Z', base: '#e8f0dc', c1: '#bfe6b4', c2: '#c8ecbc', vein: 'rgba(120,160,110,.45)', edge: '#8a5a72', body: 0xf0ece0, mark(g, blot, b) { const [x, y] = b ? [214, 334] : [300, 158]; blot(g, x, y, 24, '120,60,80', 0.9); blot(g, x, y, 13, '250,240,190', 1); if (!b) { g.strokeStyle = '#7a4a62'; g.lineWidth = 13; g.beginPath(); g.moveTo(10, 252); g.quadraticCurveTo(230, 40, 470, 16); g.stroke(); } } },
  { name: '밤나방', size: 0.8, beat: 19, fore: FORE_RAG, hind: HIND, base: '#4a3c2c', c1: '#8a765a', c2: '#a8967a', vein: 'rgba(40,28,16,.45)', edge: '#4a3826', body: 0x6a5a46, mark(g, blot, b) { if (b) return; g.strokeStyle = 'rgba(48,34,20,.75)'; g.lineWidth = 9; for (const k of [0, 90, 170]) { g.beginPath(); g.moveTo(170 + k, 60 + (170 - k) * 0.4); for (let i = 1; i < 7; i++) g.lineTo(170 + k * 0.8 + (i % 2 ? 14 : -6), 60 + (170 - k) * 0.4 + i * 34); g.stroke(); } blot(g, 268, 150, 20, '230,214,180', 0.9); } },
];
export function wingSkin(k) {
  const S = 512, g = board(S, S), r = random(9), fore = new Path2D(k.fore), hind = new Path2D(k.hind); g.lineJoin = g.lineCap = 'round';
  for (const [shape, tint] of [[hind, k.c2], [fore, k.c1]]) {
    const q = g.createLinearGradient(0, 260, 460, 160); q.addColorStop(0, k.base); q.addColorStop(0.2, tint); q.addColorStop(1, tint); g.fillStyle = q; g.fill(shape); g.save(); g.clip(shape); k.mark(g, blot, shape === hind, shape);
    g.strokeStyle = k.vein; g.lineWidth = k.veinW ?? 2.2; for (let i = 0; i < 9; i++) { const t = i / 8, [x, y, mx, my] = shape === fore ? [500 - t * 210, 10 + t * 290, 210, 190 - 40 * (1 - t)] : [340 - t * 170, 270 + t * 235, 120, 310 + t * 30]; g.beginPath(); g.moveTo(6, 270); g.quadraticCurveTo(mx, my, x, y); g.stroke(); }
    for (let i = 0; i < 1100; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,250,230' : '40,34,24'},${r() * 0.10})`; g.fillRect(r() * S, r() * S, 1.5, 4); } g.restore(); g.strokeStyle = k.edge; g.lineWidth = 3.5; g.stroke(shape); // 비늘 가루
  }
  return texture(g, true);
}

// ---- 널다리 ----
// 널 한 장. 칸이 1인 상자라 놓는 쪽에서 길이, 두께, 폭으로 늘린다. 모서리는 닳고 끝은 갈라졌으며, 바퀴가 지나는 두 줄은 흙이 배어 어둡다
export function bridgeBoard(seed, fine) {
  const r = random(seed * 71 + 5), g = new THREE.BoxGeometry(1, 1, 1, fine ? 18 : 6, 1, fine ? 6 : 2), p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3), a = r() * 6, split = r() * 0.6 - 0.3;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), end = Math.max(0, Math.abs(x) - 0.44) / 0.06, edge = Math.max(0, Math.abs(z) - 0.30) / 0.20, crack = end * Math.exp(-(((z - split) / 0.09) ** 2));
    p.setXYZ(i, x + Math.sign(x) * end * (0.006 * Math.sin(z * 19 + a) - 0.014 * crack), y - (y > 0 ? 0.22 * edge * edge + 0.10 * end + 0.35 * crack : 0) + 0.07 * Math.sin(x * 5 + a) + (y > 0 ? 0.08 * Math.sin(x * 23 + a * 2) * Math.sin(z * 9 + a) : 0), z + 0.035 * Math.sin(x * 7 + a) * Math.sign(z) * edge);
    const rut = Math.exp(-(((Math.abs(x) - 0.21) / 0.07) ** 2)), k = (1 - 0.30 * rut) * (y > 0 ? 1 - 0.35 * edge ** 4 : 0.45) * (1 - 0.5 * crack), moss = 0.35 * end + 0.25 * Math.max(0, Math.abs(x) - 0.36) / 0.14; col.set([k * (1 - moss * 0.35), k * (1 - rut * 0.05), k * (1 - moss * 0.45 - rut * 0.14)], i * 3); uv.setXY(i, z * 0.42 + y * 0.12, x * 1.1);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); const parts = [g];
  if (fine) for (const s of [-1, 1]) for (const q of [-0.2, 0.22]) { const n = new THREE.SphereGeometry(1, 8, 5, 0, 7, 0, 1.6).scale(0.0075, 0.16, 0.075).translate(s * 0.425 + r() * 0.01, 0.46, q + r() * 0.05); n.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n.attributes.position.count * 3).map((_, i) => [0.13, 0.10, 0.09][i % 3]), 3)); parts.push(n); } // 녹슨 못
  return mergeGeometries(parts);
}
export function boardMat(tone = 0xa08a6c) { // 널마다 나뭇결의 다른 자리를 쓴다
  const skin = planks(1, tone, null, 21); for (const t of [skin.map, skin.bumpMap]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ ...skin, bumpScale: 5, vertexColors: true, roughness: 0.86 });
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vec2 own = fract(instanceMatrix[3].zx * vec2(.731, .413) + instanceMatrix[3].z * .17); vMapUv += own; vBumpMapUv += own;'); };
  return m;
}
// 대나무 말뚝: 마디가 볼록하고 마디 밑에 흰 가루 띠가 있다. 위는 잘려 속이 비었다. 반지름과 높이가 1
export function bamboo(fine) {
  const nodes = [-0.31, -0.02, 0.26, 0.455], sides = fine ? 16 : 8, ys = [-0.5, ...nodes.flatMap(n => [n - 0.05, n - 0.014, n - 0.006, n, n + 0.008, n + 0.016]), 0.5], pos = [], col = [], idx = [], C = new THREE.Color(), D = new THREE.Color();
  const near = y => Math.min(...nodes.map(n => Math.abs(y - n))), below = y => nodes.some(n => y < n - 0.005 && y > n - 0.055), ring = (y, R, c) => { for (let j = 0; j <= sides; j++) { const a = j / sides * Math.PI * 2; pos.push(Math.cos(a) * R, y, Math.sin(a) * R); const k = 0.88 + 0.12 * Math.sin(a * 3 + y * 9); col.push(c.r * k, c.g * k, c.b * k); } };
  const rows = ys.map(y => { const n = near(y); C.setHSL(0.125 + 0.02 * Math.sin(y * 9), 0.38, 0.45).lerp(D.setHSL(0.07, 0.4, 0.16), n < 0.007 ? 0.75 : 0); if (n >= 0.013 && below(y)) C.lerp(D.set(0xe6dfc4), 0.4); ring(y, n < 0.001 ? 1.13 : n < 0.009 ? 1.08 : 1 - 0.05 * (y + 0.5), C); return y; }).length;
  ring(0.5, 0.95, C.set(0xd9c48c)); ring(0.498, 0.70, C.set(0xc4a869)); ring(0.46, 0.66, C.set(0x3a2a18)); ring(0.46, 0.001, C.set(0x2a1d10)); const all = rows + 4, w = sides + 1;
  for (let i = 0; i < all - 1; i++) if (i !== rows - 1) for (let j = 0; j < sides; j++) { const o = i * w + j; idx.push(o, o + w, o + 1, o + 1, o + w, o + w + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// 새끼줄: 세 가닥이 비스듬히 꼬인 무늬. uv.x는 줄을 따라간 거리(한 칸이 꼬임 하나), uv.y는 둘레
export function ropeMat() {
  const S = 128, g = board(S, S), b = board(S, S), r = random(33);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const f = ((x + y) / S * 3) % 1, h = Math.sin(Math.PI * f) ** 0.7, k = 0.38 + 0.62 * h; g.fillStyle = `rgb(${196 * k},${160 * k},${104 * k})`; g.fillRect(x, y, 1, 1); b.fillStyle = `rgb(${255 * h},${255 * h},${255 * h})`; b.fillRect(x, y, 1, 1); }
  for (let i = 0; i < 260; i++) { const x = r() * S, y = r() * S, L = 6 + r() * 16; for (const q of [g, b]) { q.strokeStyle = r() < 0.5 ? 'rgba(250,226,170,.35)' : 'rgba(60,38,16,.35)'; q.lineWidth = 0.8; q.beginPath(); q.moveTo(x, y); q.lineTo(x + L, y - L * 0.55); q.stroke(); } } // 지푸라기 결
  const map = texture(g, true, true), bumpMap = texture(b, false, true); map.wrapT = bumpMap.wrapT = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 3, roughness: 0.95 });
}
export function rope(points, radius, fine) { // 늘어진 줄 한 토막. 한 꼬임의 길이는 굵기의 네 배
  const curve = new THREE.CatmullRomCurve3(points), g = new THREE.TubeGeometry(curve, fine ? 18 : 7, radius, fine ? 9 : 5), uv = g.attributes.uv, L = curve.getLength() / (radius * 4); for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L); return g;
}
export function ropeKnot(fine) { // 말뚝을 세 바퀴 감은 매듭과 늘어진 끝. 말뚝 반지름이 1
  const parts = [-0.55, 0, 0.55].map((y, i) => { const g = new THREE.TorusGeometry(1.24, 0.34, fine ? 8 : 5, fine ? 26 : 12).rotateX(Math.PI / 2 + 0.10 * (i - 1)).translate(0, y, 0), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * 6); return g; }), V = (x, y, z) => new THREE.Vector3(x, y, z);
  for (const s of [-1, 1]) parts.push(rope([V(1.2, 0.2 * s, 0.4 * s), V(1.75, -0.1, 0.7 * s), V(1.9, -1.4, 0.9 * s), V(1.8, -2.7 - s * 0.4, 1.0 * s)], 0.26, fine)); return mergeGeometries(parts);
}

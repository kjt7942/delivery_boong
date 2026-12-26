// 담쟁이덩굴: 나무줄기 겉을 따라 기어오르며 갈라지고, 세 갈래로 얕게 패인 잎이 기와처럼 겹쳐 덮는다. 위로 갈수록 붉게 물든다
import * as THREE from 'three';
import { Builder, V, TAU, between, frames, mix, random } from './plants.js';

const { sin, cos, abs, max, min } = Math, S = 512;
const LEAFY = ['#3c5a1e', '#5c8030', '#456c26', '#33551d', '22,44,10', '116,146,58', '24,44,10', '168,190,104', '30,48,12'], RED = ['#7c1c12', '#a8702c', '#b23a1c', '#861a14', '60,8,10', '214,96,34', '70,10,8', '226,150,70', '66,10,8']; // 바탕, 안쪽, 가운데, 바깥, 얼룩 둘, 맥 그늘, 맥, 테두리
const IVY = [[0, 0.10], [0.09, 0.025], [0.22, 0.01], [0.36, 0.08], [0.44, 0.23], [0.46, 0.40], [0.495, 0.60], [0.40, 0.605], [0.29, 0.60], [0.245, 0.68], [0.18, 0.80], [0.09, 0.91], [0, 1]];
// 잎 그림: 왼쪽은 푸른 잎, 오른쪽은 단풍 든 잎. 굴곡도 같은 자리에 만든다
export function ivySkin(HALF = IVY, tones = [LEAFY, RED]) {
  const board = () => { const c = document.createElement('canvas'); c.width = S * 2; c.height = S; return c.getContext('2d', { willReadFrequently: true }); }, g = board(), b = board(), r = random(77), curve = new THREE.SplineCurve(HALF.map(p => new THREE.Vector2(...p))).getSpacedPoints(120);
  const edge = curve.map((p, i) => { const q = curve[min(120, i + 1)].clone().sub(curve[max(0, i - 1)]).normalize(), tooth = i < 14 ? 0 : 0.016 * (1 - (i % 9) / 9) * min(1, (120 - i) / 8); return [p.x - q.y * -tooth, p.y - q.x * tooth]; }), rim = [...edge, ...edge.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  const veins = [[0, 0.1, 0, 0.97, 0], [0, 0.1, 0.47, 0.58, 0.05], [0, 0.1, 0.36, 0.13, -0.03]].flatMap(([a, c, x, y, k]) => (x ? [1, -1] : [1]).map(s => [a, c, x * s, y, k * s]));
  for (let half = 0; half < 2; half++) {
    const X = x => half * S + (x * 0.96 + 0.5) * S, Y = y => (1 - (y * 0.96 + 0.02)) * S, T = tones[half], path = q => { q.beginPath(); rim.forEach(([x, y], i) => (i ? q.lineTo(X(x), Y(y)) : q.moveTo(X(x), Y(y)))); q.closePath(); };
    g.fillStyle = T[0]; g.globalAlpha = 0.012; g.fillRect(half * S, 0, S, S); g.globalAlpha = 1; // 가장자리가 하얗게 새지 않게 바탕에 같은 색을 깔아 둔다
    g.save(); path(g); g.clip(); b.save(); path(b); b.clip(); b.fillStyle = '#8a8a8a'; b.fillRect(half * S, 0, S, S);
    const base = g.createRadialGradient(X(0), Y(0.15), 10, X(0), Y(0.35), S * 0.75); base.addColorStop(0, T[1]); base.addColorStop(0.35, T[2]); base.addColorStop(1, T[3]); g.fillStyle = base; g.fillRect(half * S, 0, S, S);
    for (let i = 0; i < 260; i++) { const x = half * S + r() * S, y = r() * S, R = 8 + r() * 46, q = g.createRadialGradient(x, y, 0, x, y, R), c = r() < 0.5 ? T[4] : T[5]; q.addColorStop(0, `rgba(${c},.16)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); }
    const stroke = (q, pts, w, c) => { q.strokeStyle = c; q.lineCap = 'round'; for (let i = 1; i < pts.length; i++) { q.lineWidth = w * (1.15 - i / pts.length); q.beginPath(); q.moveTo(X(pts[i - 1][0]), Y(pts[i - 1][1])); q.lineTo(X(pts[i][0]), Y(pts[i][1])); q.stroke(); } }, line = (x0, y0, x1, y1, k, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, m = k * sin(Math.PI * t); return [x0 + (x1 - x0) * t - (y1 - y0) * m, y0 + (y1 - y0) * t + (x1 - x0) * m]; });
    const all = []; for (const [x0, y0, x1, y1, k] of veins) { const m = line(x0, y0, x1, y1, k); all.push([m, 9]); const L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const p = m[3 + i * 2], l = L * 0.42 * (1 - i / 7.5), t = a + s * 0.82; all.push([line(p[0], p[1], p[0] + cos(t) * l, p[1] + sin(t) * l, s * -0.12, 10), 4.4]); for (let j = 0; j < 3; j++) for (const s2 of [-1, 1]) { const d = 0.3 + j * 0.24, u = t + s2 * 0.9; all.push([line(p[0] + cos(t) * l * d, p[1] + sin(t) * l * d, p[0] + cos(t) * l * d + cos(u) * l * 0.36, p[1] + sin(t) * l * d + sin(u) * l * 0.36, 0, 5), 1.9]); } } }
    for (const [m, w] of all) { stroke(b, m, w * 3.2, 'rgba(40,40,40,.28)'); stroke(b, m, w * 1.5, 'rgba(20,20,20,.55)'); stroke(g, m, w * 2.6, `rgba(${T[6]},.2)`); stroke(g, m, w * 0.8, `rgba(${T[7]},.62)`); }
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(48,26,10,${0.25 + r() * 0.4})`; g.beginPath(); g.ellipse(half * S + r() * S, r() * S, 1 + r() * 5, 1 + r() * 4, r() * 3, 0, 7); g.fill(); }
    g.strokeStyle = `rgba(${T[8]},.55)`; g.lineWidth = 7; path(g); g.stroke(); g.restore(); b.restore();
  }
  const d = b.getImageData(0, 0, S * 2, S), h = Float32Array.from({ length: S * S * 2 }, (_, i) => d.data[i * 4] / 255), at = (x, y) => h[min(S - 1, max(0, y)) * S * 2 + min(S * 2 - 1, max(0, x))];
  for (let y = 0; y < S; y++) for (let x = 0; x < S * 2; x++) { const dx = (at(x + 1, y) - at(x - 1, y)) * 2.2, dy = (at(x, y - 1) - at(x, y + 1)) * 2.2, k = 1 / Math.hypot(dx, dy, 1), i = (y * S * 2 + x) * 4; d.data.set([(0.5 - dx * k * 0.5) * 255, (0.5 - dy * k * 0.5) * 255, (0.5 + k * 0.5) * 255, 255], i); } b.putImageData(d, 0, 0);
  const map = new THREE.CanvasTexture(g.canvas), normalMap = new THREE.CanvasTexture(b.canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return { map, normalMap };
}
// 잎 한 장: 등줄기를 따라 휘고 가운데가 오목하다. half: 그림의 왼쪽(0) 또는 오른쪽(0.5)
export function blade(b, spine, out, size, half, tone, cup, i, fine) {
  b.sheet(frames(spine, out), fine ? 4 : 2, (v, u) => ({ x: u * size * 0.5, z: -abs(u) * size * cup + 0.03 * size * sin(v * 8 + i), slope: -Math.sign(u) * cup, u: half + 0.25 + u * 0.248, v: v * 0.98 + 0.01, c: [tone, tone, tone] }), [1, 0, 0.55, 0.42]);
}
// stem: trunks()가 만든 줄기. at(높이)는 줄기 중심, rad(각도, 높이)는 겉까지의 거리
export function ivy(stem, seed, fine) {
  const r = random(seed), b = new Builder(), WOOD = [0, 0, 0, 0.9], skin = (a, y, lift) => { const [cx, cz] = stem.at(max(0, y)), R = stem.rad(a, y) + lift; return V(cx + cos(a) * R, y, cz + sin(a) * R); };
  const vine = (a, y, steps, climb, thick, deep) => {
    const pts = [], way = [], ph = r() * 9; for (let i = 0; i < steps; i++) { pts.push(skin(a, y, thick * 0.6)); way.push([a, y]); a += (climb ? 0.09 * sin(i * 0.31 + ph) + between(r, -0.03, 0.03) : deep * 0.115); y += climb ? between(r, 0.15, 0.23) : between(r, 0.06, 0.17); }
    b.tube(pts, t => thick * (1 - 0.8 * t), fine ? 5 : 3, t => mix([0.10, 0.065, 0.045], [0.17, 0.09, 0.05], t).map(v => v * (0.8 + 0.3 * sin(t * 70))), WOOD);
    way.forEach(([a, y], i) => { const t = i / steps; for (let k = 0; k < (fine ? 3 : 1); k++) {
      const s = (i + k) % 2 ? 1 : -1, size = between(r, 0.34, 0.60) * (1 - 0.55 * t * t) * (fine ? 1 : 1.35), aa = a + s * between(r, 0.02, 0.24), at = skin(aa, y + between(r, -0.1, 0.12), 0.05 + 0.10 * r()), out = V(cos(aa), 0, sin(aa)), side = V(-sin(aa), 0, cos(aa)), n = fine ? 4 : 2, q = at.clone(), spine = [at.clone()], turn = s * between(r, 0.1, 0.8);
      for (let j = 1; j <= n; j++) { const d = side.clone().multiplyScalar(turn).add(V(0, -1, 0)).addScaledVector(out, 0.42 - 0.62 * j / n); q.addScaledVector(d.normalize(), size / n); spine.push(q.clone()); }
      const red = r() < 0.10 + 0.075 * max(0, y) ? 0.5 : 0, tone = between(r, 0.78, 1.18); blade(b, spine, out, size, red, tone, between(r, 0.06, 0.24), i, fine); } });
    if (climb) for (let i = 5; i < steps - 3; i += 3 + Math.floor(r() * 4)) vine(way[i][0], way[i][1], 5 + Math.floor(r() * 9), false, thick * 0.45, r() < 0.5 ? 1 : -1);
  };
  const a0 = r() * TAU; for (let i = 0, n = 3; i < n; i++) vine(a0 + i * 1.15 + between(r, -0.3, 0.3), -0.35, Math.round(between(r, 22, 46)), true, 0.055, 0);
  return b.build();
}

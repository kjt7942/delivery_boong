// 겨울 논에 남은 볏짚: 비닐로 감은 둥근 곤포(마시멜로)와 서로 기대 세운 볏단
import * as THREE from 'three';
import { Builder, GOLD, TAU, V, between, frames, mix, random } from './plants.js';
import { surface } from './snail.js';
import { cushion, DEPTH, pileMat } from './winter.js';
import { instanced, plant } from './world.js';

const { sin, cos, max, min, abs } = Math, white = new THREE.Color(1, 1, 1);
const noiseless = k => sin(k * 12.9898) * 43758.5453 % 1;
// 곤포: 축이 x로 누운 통. 바닥은 제 무게로 눌렸고, 양 끝은 비닐이 가운데로 모여 주름진다
function bale(fine) {
  const R = 1.0, H = 0.95, edge = 0.17, m = fine ? 1 : 0.5, side = R + 2 * H; // u: 끝 한가운데에서 반대쪽 끝까지 잰 길이
  return surface(56 * m, 72 * m, (u, v) => {
    const q = u * (2 * R + 2 * H), a = v * TAU, cap = q < R ? -1 : q > side ? 1 : 0, r0 = cap < 0 ? q : cap > 0 ? 2 * R + 2 * H - q : R, k = max(0, (r0 - (R - edge)) / edge);
    let r = r0, x = cap ? cap * (H - edge * (1 - Math.sqrt(max(0, 1 - k * k))) + 0.05 * (1 - r0 / R)) : q - R - H;
    if (cap) { r = r0 > R - edge ? R - edge + edge * sin(min(1, k) * Math.PI / 2) : r0; x += cap * 0.030 * (r0 / R) * abs(sin(a * 13 + 5 * r0)) * (1 - k); } else r += 0.022 * sin(a * 5 + x * 3) + 0.014 * sin(a * 11 - x * 6) + 0.02 * cos(x * 3);
    let y = R + cos(a) * r, z = sin(a) * r; z *= 1 + 0.05 * max(0, 1 - y); y = max(y, 0.10 + 0.012 * sin(z * 9 + x * 4)); return [x, y - 0.13, z, white, cap ? 0.5 + sin(a) * r0 * 0.5 : v * 4, cap ? 0.5 + cos(a) * r0 * 0.5 : x];
  });
}
const film = () => { // 겹쳐 감은 비닐의 단과 잔주름
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), r = random(77); g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  for (let y = -S; y < S * 2; y += 128) { const l = g.createLinearGradient(0, y, 0, y + 128); l.addColorStop(0, 'rgba(255,255,255,.55)'); l.addColorStop(0.05, 'rgba(160,160,160,.2)'); l.addColorStop(0.96, 'rgba(90,90,90,.25)'); l.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = l; g.fillRect(0, y, S, 128); }
  g.lineCap = 'round'; for (let i = 0; i < 260; i++) { const x = r() * S, y = r() * S, L = 20 + 90 * r(), t = (r() - 0.5) * 0.9; g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.22)'; g.lineWidth = 1 + 3 * r(); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + L / 2, y + L * t + 8 * (r() - 0.5), x + L, y + L * t); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
};
// 볏단: 허리를 짚으로 묶은 한 단. 높이 약 1.5
function sheaf(fine, seed) {
  const r = random(seed), b = new Builder(), n = fine ? 150 : 44, w = fine ? 0.0115 : 0.026, SKIN = [0, 0, 0.4, 0.7];
  b.tube([V(0, 0, 0), V(0, 0.5, 0), V(0, 0.95, 0), V(0, 1.3, 0)], t => t < 0.6 ? 0.20 - 0.13 * t / 0.6 : 0.08 + 0.06 * (t - 0.6), 9, () => [0.13, 0.09, 0.035], SKIN, V(1, 0, 0)); // 속은 어둡다
  for (let i = 0; i < n; i++) {
    const a = i * GOLD, q = Math.sqrt((i + 0.5) / n), e = a + between(r, -0.35, 0.35), L = between(r, 1.28, 1.62), out = (R, y, k = a) => V(cos(k) * R * q, y, sin(k) * R * q), c = mix([0.46, 0.33, 0.12], [0.95, 0.77, 0.38], r());
    b.sheet(frames([out(0.31, 0), out(0.21, 0.42), out(0.105, 0.86), out(0.10, 0.97), out(0.19, 1.2, e), out(0.30 + 0.16 * r(), L, e)], V(cos(a), 0.3, sin(a)), between(r, -1.2, 1.2)), 1, (t, u) => ({ x: u * w * (1 - 0.45 * t), z: 0, u: u * 0.5 + 0.5, v: t, c: c.map(k => k * (0.55 + 0.45 * t) * (0.45 + 0.55 * q)) }), SKIN);
  }
  for (const [y, R] of [[0.90, 0.122], [0.935, 0.120]]) b.tube(Array.from({ length: 19 }, (_, i) => { const a = i / 18 * TAU; return V(cos(a) * R, y + 0.012 * sin(a * 2), sin(a) * R); }), () => 0.019, fine ? 6 : 4, t => mix([0.42, 0.29, 0.10], [0.62, 0.45, 0.18], 0.5 + 0.5 * sin(t * 90)), SKIN, V(0, 1, 0));
  return b.build();
}
export function strawField(scene, bales, stooks, fine) { // bales, stooks: { x, y, z, r }
  const mat = (x, y, z, r, lean = 0, turn = 0, k = 1) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(lean, r, turn, 'YXZ')).scale(V(k, k, k)).setPosition(x, y, z);
  if (bales.length) { const bump = film(), m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.42, bumpMap: bump, bumpScale: 5, clearcoat: 0.35, clearcoatRoughness: 0.3, vertexColors: true, side: THREE.DoubleSide }); m.userData.snow = DEPTH.k ? 'smoothstep(.42,.72,sUp)' : 'smoothstep(.86,1.,sUp)*.72'; if (DEPTH.k) m.userData.cap = 0.13;
    instanced(scene, bale(fine), m, bales.map(q => mat(q.x, q.y, q.z, q.r, 0, 0, q.k ?? 1)), { tint: (c, i) => c.set([0xe9eeee, 0xa9d3b4, 0xe9eeee, 0xeea9bd][i % 4]) }); }
  if (!stooks.length) return; const list = [];
  for (const q of stooks) for (let i = 0; i < 5; i++) { const a = q.r + i / 5 * TAU, k = 1.28 + 0.2 * abs(noiseless(q.x + i)); list.push(mat(q.x + sin(a) * 0.55, q.y - 0.03, q.z + cos(a) * 0.55, a, -0.27, 0, k)); } // 다섯 단이 서로 기댄다
  if (DEPTH.k) instanced(scene, cushion(1.02, 0.62, 1.0, 7), pileMat, stooks.map(q => mat(q.x, q.y + 1.80, q.z, q.r)));
  plant(scene, Object.assign([sheaf(fine, 5), sheaf(fine, 19)], { grass: true, lod: fine && [sheaf(false, 5), sheaf(false, 19)] }), list, 0, { fade: false, cast: true });
}

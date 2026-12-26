// 논에 있는 것들: 갓 낸 모, 자란 벼, 이삭 숙인 벼, 베고 남은 그루터기, 모판, 개구리밥. 재질은 풀(plants.js의 plantMat)과 같다
import * as THREE from 'three';
import { Builder, GOLD, TAU, V, arc, between, frames, mix, random } from './plants.js';

const KEEP = [0, 0, 0.75, 0.5], STEM = [0, 0, 0.3, 0.6], HUSK = [0, 0, 0.35, 0.7];
// 줄기 수, 포기 폭, 잎집 높이, 잎 길이, 처음 기울기, 휘는 정도, 잎 반폭, 짙은 색과 옅은 색
const KIND = {
  seed: { n: 5, d: 0.05, h: [0.16, 0.24], l: [0.38, 0.66], lean: [0.08, 0.42], sag: [0.2, 0.9], w: 0.017, dark: [0.17, 0.30, 0.05], pale: [0.33, 0.50, 0.10] },
  green: { n: 9, d: 0.10, h: [0.30, 0.44], l: [0.55, 0.92], lean: [0.08, 0.40], sag: [0.3, 1.2], w: 0.020, dark: [0.10, 0.22, 0.035], pale: [0.20, 0.36, 0.07] },
  ripe: { n: 8, d: 0.11, h: [0.40, 0.55], l: [0.42, 0.74], lean: [0.15, 0.60], sag: [0.4, 1.3], w: 0.020, dark: [0.27, 0.25, 0.06], pale: [0.55, 0.42, 0.11] },
};
function leaf(b, r, from, yaw, lean, sag, L, w, k, fine) {
  const tone = r(), green = mix(k.dark, k.pale, tone), tip = mix(green, [0.55, 0.42, 0.18], between(r, 0.1, 0.6));
  b.sheet(frames(arc(from, yaw, lean, sag, L, fine ? 5 : 3), V(-Math.cos(yaw), 0.35, -Math.sin(yaw)), between(r, -0.7, 0.7)), 1, (t, u) => {
    const q = w * Math.min(1, 0.5 + t * 2.4) * Math.max(0.02, 1 - t ** 2.2); return { x: u * q, z: 0, u: u * 0.5 + 0.5, v: t, c: mix(green, tip, Math.max(0, t - 0.75) * 4).map(v => v * (0.62 + 0.38 * Math.min(1, t * 2.5))) };
  }, KEEP);
}
// 이삭: 목이 숙고, 짧은 가지마다 낟알이 두 줄로 붙는다
function ear(b, r, from, yaw, fine) {
  const neck = arc(from, yaw, 0.12, between(r, 1.7, 2.3), between(r, 0.42, 0.55), fine ? 8 : 4, 1), F = frames(neck), gold = mix([0.52, 0.36, 0.09], [0.74, 0.55, 0.19], r());
  b.tube(neck, t => 0.007 * (1 - 0.6 * t), 3, () => [0.40, 0.35, 0.10], STEM);
  if (!fine) { b.sheet(F.slice(1), 2, (t, u) => ({ x: u * 0.042 * Math.sin(Math.PI * (0.12 + t * 0.8)), z: 0.02 * (1 - u * u), slope: -u, u: 0.2, v: t, c: gold.map(v => v * (0.75 + 0.25 * (1 - Math.abs(u)))) }), HUSK); return; }
  for (let i = 0; i < 24; i++) { // 낟알 한 알은 통통한 세모 기둥
    const t = 0.24 + 0.76 * (i + 0.5) / 24, x = Math.min(neck.length - 1.001, t * (neck.length - 1)), k = Math.floor(x), p = neck[k].clone().lerp(neck[k + 1], x - k), f = F[k], a = i * GOLD, out = f.side.clone().multiplyScalar(Math.cos(a)).addScaledVector(f.face, Math.sin(a)), dir = f.d.clone().addScaledVector(out, 0.55).addScaledVector(V(0, -1, 0), 0.35).normalize(), side = dir.clone().cross(out).normalize(), up = side.clone().cross(dir), L = between(r, 0.046, 0.058), c = gold.map(v => v * between(r, 0.8, 1.15));
    p.addScaledVector(out, 0.012); const foot = b.vert(p, out, 0.5, 0, c.map(v => v * 0.55), HUSK), tip = b.vert(p.clone().addScaledVector(dir, L), dir, 0.5, 1, c.map(v => v * 1.1), HUSK), ring = [0, 1, 2].map(j => { const q = j / 3 * TAU, n = side.clone().multiplyScalar(Math.cos(q)).addScaledVector(up, Math.sin(q)); return b.vert(p.clone().addScaledVector(dir, L * 0.45).addScaledVector(n, 0.0115), n, 0.5, 0.5, c, HUSK); });
    for (let j = 0; j < 3; j++) b.idx.push(foot, ring[(j + 1) % 3], ring[j], tip, ring[j], ring[(j + 1) % 3]);
  }
}
export function rice(kind, fine, v) {
  const r = random(811 + v * 29), b = new Builder();
  if (kind === 'stub') { for (let i = 0; i < 13; i++) { // 낫으로 벤 그루터기: 속 빈 짚 대롱
    const a = i * GOLD, d = 0.03 + 0.10 * Math.sqrt(i / 13), h = between(r, 0.26, 0.38), c = mix([0.36, 0.27, 0.13], [0.58, 0.46, 0.25], r()), pts = arc(V(Math.cos(a) * d, -0.1, Math.sin(a) * d), a, between(r, 0, 0.16), 0.05, h + 0.1, 2);
    b.tube(pts, () => 0.017, fine ? 6 : 3, t => c.map(q => q * (0.45 + 0.55 * t)), STEM, V(1, 0, 0)); if (i % 3 === 0) leaf(b, r, pts[1], a, 0.7, 1.4, between(r, 0.2, 0.34), 0.018, { dark: c, pale: c }, fine);
  } return b.build(); }
  const k = KIND[kind];
  for (let i = 0; i < k.n; i++) {
    const a = i * GOLD + r(), d = k.d * Math.sqrt((i + 0.4) / k.n), yaw = a + between(r, -0.5, 0.5), h = between(r, ...k.h), lean = between(r, 0.02, 0.16), stem = arc(V(Math.cos(a) * d, -0.12, Math.sin(a) * d), yaw, lean, 0.05, h + 0.12, 2);
    b.tube(stem, t => 0.013 * (1 - 0.35 * t), fine ? 5 : 3, t => mix(kind === 'ripe' ? [0.34, 0.28, 0.10] : [0.30, 0.36, 0.17], k.dark, t).map(q => q * (0.45 + 0.55 * t)), STEM, V(1, 0, 0));
    for (let j = 0, m = fine ? 3 : 2; j < m; j++) leaf(b, r, stem.at(-1).clone().lerp(stem[1], 0.45 * (1 - j / Math.max(1, m - 1))), yaw + j * 2.6 + between(r, -0.6, 0.6), between(r, ...k.lean), between(r, ...k.sag), between(r, ...k.l) * (0.8 + 0.2 * j), k.w * (fine ? 1 : 1.5), k, fine);
    if (kind === 'ripe' && i < 5) ear(b, r, stem.at(-1), yaw, fine);
  }
  return b.build();
}
// 모판: 까만 플라스틱 판에 모가 잔디처럼 빼곡하다. 가로 1.5, 세로 0.75
export function tray(fine) {
  const r = random(97), b = new Builder(), box = (x0, x1, y0, y1, z0, z1, c, rough) => { const p = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]; for (const [nx, ny, nz] of p) { const n = V(nx, ny, nz), q = (a, e) => nx ? V(nx > 0 ? x1 : x0, a ? y1 : y0, e ? z1 : z0) : ny ? V(a ? x1 : x0, y1, e ? z1 : z0) : V(a ? x1 : x0, e ? y1 : y0, nz > 0 ? z1 : z0), flip = nx + ny + nz > 0 !== !!(ny || nz) ; const i = [q(0, 0), q(1, 0), q(1, 1), q(0, 1)].map(v => b.vert(v, n, 0.2, 0, c, [0, 0, 0, rough])); flip ? b.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]) : b.idx.push(i[0], i[2], i[1], i[0], i[3], i[2]); } };
  const K = [0.018, 0.018, 0.02]; box(-0.75, 0.75, 0, 0.07, -0.375, 0.375, [0.10, 0.065, 0.035], 0.95); for (const s of [-1, 1]) { box(s * 0.75 - 0.02, s * 0.75 + 0.02, 0, 0.12, -0.395, 0.395, K, 0.45); box(-0.75, 0.75, 0, 0.12, s * 0.375 - 0.02, s * 0.375 + 0.02, K, 0.45); }
  const n = fine ? 900 : 240; for (let i = 0; i < n; i++) leaf(b, r, V(between(r, -0.71, 0.71), 0.05, between(r, -0.34, 0.34)), r() * TAU, between(r, 0, 0.2), between(r, 0.1, 0.7), between(r, 0.24, 0.40), fine ? 0.0095 : 0.018, KIND.seed, false);
  return b.build();
}
// 개구리밥: 잎 두세 장이 붙은 것이 물 위에 흩어져 뜬다
export function duckweed(v) {
  const r = random(51 + v * 13), b = new Builder(), up = V(0, 1, 0);
  for (let i = 0; i < 46; i++) { const a = r() * TAU, d = 0.75 * r() ** 0.7, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.7, c = mix([0.16, 0.27, 0.04], [0.36, 0.46, 0.10], r()); for (let k = 0, m = 2 + (i % 2); k < m; k++) { const q = a + k / m * TAU, R = between(r, 0.022, 0.036), o = V(x + Math.cos(q) * R, 0.004 * r(), z + Math.sin(q) * R), mid = b.vert(o, up, 0.2, 0, c, [0, 0, 0.2, 0.42]), ring = Array.from({ length: 7 }, (_, j) => b.vert(o.clone().add(V(Math.cos(j / 7 * TAU) * R, 0, Math.sin(j / 7 * TAU) * R)), up, 0.2, 0, c.map(t => t * 0.8), [0, 0, 0.2, 0.42])); ring.forEach((e, j) => b.idx.push(mid, ring[(j + 1) % 7], e)); } }
  return b.build();
}

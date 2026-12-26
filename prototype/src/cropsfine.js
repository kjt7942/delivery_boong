// 실사 코스의 밭작물. 배추는 길가 배추와 같은 잎을, 무는 깃꼴로 갈라진 무청(tools/look/crop_tex.py)을, 파는 속 빈 잎을 포기로 엮는다
// 바닥이 0이고 키는 약 1. level: 0 멀리, 1 가까이(휴대폰), 2 가까이
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, V, UP, TAU, GOLD, random, between, mix, frames, arc, px, step, cabbageLeaves } from './plants.js';
import { noise } from './track.js';
import { bareTwigs } from './winter.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const put = (g, x, y, z, rx, ry, rz, s, sy = s, sz = s) => g.clone().applyMatrix4(M.compose(V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), V(s, sy, sz)));

function cabbage(level, crushed) {
  const [outer, inner] = cabbageLeaves(false, [[5, 6], [9, 8], [14, 12]][level]), n = [9, 13, 16][level], r = random(907), out = [];
  if (crushed) for (let i = 0; i < 13; i++) { const a = i * GOLD + between(r, -0.3, 0.3), d = between(r, 0.02, 0.3), s = between(r, 0.5, 0.82), g = put(outer, Math.sin(a) * d, 0.10 + 0.016 * i, Math.cos(a) * d, between(r, 1.36, 1.6), a, between(r, -0.25, 0.25), s, s, s * 0.7), c = g.attributes.color.array; // 짓눌려 사방으로 눕고, 속잎은 노르스름하다
    if (i > 6) for (let k = 0; k < c.length; k += 3) { c[k] *= 1.5; c[k + 1] *= 1.3; c[k + 2] *= 1.6; } out.push(g); }
  else for (let i = 0; i < n; i++) { const t = i / n; out.push(put(t > 0.42 ? inner : outer, 0, t > 0.42 ? 0.08 : 0.02, 0, 1.0 * (1 - t) ** 0.95 + 0.03, i * GOLD, 0, 1.06 * (1 - 0.20 * t))); }
  return mergeGeometries(out);
}
function radish(level, crushed) {
  const b = new Builder(), r = random(311), n = [7, 9, 11][level], along = [5, 9, 14][level], across = [2, 4, 6][level], sides = [7, 12, 20][level], rings = [4, 7, 12][level], K = [1, 0.2, 0.05, 0.42];
  const top = crushed ? 0.2 : 0.36; // 흙 위로 솟은 푸른 어깨. 껍질 그림은 이음매가 없게 반 바퀴마다 뒤집어 두른다
  b.grid(Array.from({ length: rings + 1 }, (_, i) => { const h = i / rings, R = 0.2 * (1 - 0.1 * h) * (1 - 0.82 * step(0.62, 1.04, h) ** 1.7), y = -0.12 + (top + 0.12) * h; return Array.from({ length: sides + 1 }, (_, j) => { const a = j / sides * TAU, k = 1 + 0.03 * Math.sin(a * 2 + 1) + 0.02 * Math.sin(a * 5 + h * 4); return b.vert(V(Math.sin(a) * R * k, y, Math.cos(a) * R * k), V(Math.sin(a), 1.6 * step(0.6, 1, h), Math.cos(a)).normalize(), px(388 + 248 * Math.abs(2 * (j / sides) - 1)), 0.03 + 0.45 * h, [1, 1, 1], K); }); }));
  for (let i = 0; i < n; i++) { const f = i / (n - 1), yaw = i * GOLD + between(r, -0.2, 0.2), L = between(r, 1.05, 1.42) * (1 - 0.25 * f), half = 0.2 * L, from = V(Math.cos(yaw) * 0.05, top - 0.02, Math.sin(yaw) * 0.05), p = r() * 6;
    const spine = frames(crushed ? arc(from, yaw, 1.25 + between(r, 0, 0.2), 0.5, L, along, 0.5) : arc(from, yaw, 0.7 - 0.5 * f + between(r, -0.1, 0.1), 1.6 - 0.7 * f, L, along, 1.9), V(-Math.cos(yaw), 0.4, -Math.sin(yaw)), between(r, -0.5, 0.5));
    if (crushed) for (const s of spine) s.p.y = 0.07 + 0.02 * i / n + 0.03 * noise(s.p.x * 9, s.p.z * 9);
    b.sheet(spine, across, (t, u) => { const w = step(0.1, 0.4, t), a = Math.abs(u); return { x: u * half, z: half * w * (0.30 * a - 0.42 * a ** 3 + 0.16 * a * Math.sin(t * 23 + p + Math.sign(u))), slope: 0.35 * Math.sign(u) * (1 - 2 * a) * w, u: px(190 + u * 189), v: 0.004 + 0.99 * t, c: [1, 1, 1].map(v => v * (0.5 + 0.5 * step(0, 0.35, t))) }; }, [1, 0.35, 0.5, 0.46]); }
  return b.build();
}
// 색은 대파 재질이 uv.y(흰 줄기 0, 짙은 잎 1)로 칠하고 여기서는 푸른 기와 마른 끝을 곱한다
function leek(level, crushed) {
  const b = new Builder(), r = random(517), sides = [4, 7, 11][level], n = [5, 9, 14][level], K = [0, 0, 0, 0.4];
  for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + 0.4, at = V(Math.cos(a) * 0.11, -0.04, Math.sin(a) * 0.11), H = between(r, 0.42, 0.52), R = between(r, 0.052, 0.066), fall = crushed ? between(r, 1.36, 1.5) : between(r, 0.02, 0.1), way = crushed ? -Math.PI / 2 + between(r, -0.5, 0.5) : a, stem = arc(at, way, fall, 0, H, 3), neck = stem.at(-1), count = [3, 4, 5][level];
    if (crushed) for (const p of stem) p.y = 0.09 + 0.02 * k;
    const base = b.uv.length; b.tube(stem, t => R * (1.25 - 0.3 * step(0, 0.35, t)), sides, () => [1, 1, 1], K); for (let j = base + 1; j < b.uv.length; j += 2) b.uv[j] *= 0.42;
    for (let i = 0; i < count; i++) { const f = i / (count - 1), yaw = crushed ? way + between(r, -0.55, 0.55) : a + i * Math.PI + between(r, -0.5, 0.5), L = between(r, 1.0, 1.4) * (1 - 0.2 * f), fold = r() < 0.4, dry = between(r, 0.86, 0.94), shade = between(r, 0.85, 1.15), pts = arc(neck.clone().setY(neck.y - 0.04), yaw, crushed ? 1.5 : fall + 0.38 * (1 - f) + 0.03, crushed ? 0 : fold ? between(r, 1.2, 1.9) : between(r, 0.05, 0.4), L, n, fold ? 4 : 1.6), from = b.uv.length;
      if (crushed) pts.forEach((p, j) => { p.y = 0.08 + 0.03 * k + 0.03 * noise(p.x * 7 + i, p.z * 7 + j); });
      b.tube(pts, t => R * (0.50 + 0.34 * step(0.03, 0.30, t)) * Math.max(0.03, 1 - 0.55 * step(0.35, 0.95, t) - 0.45 * t ** 5) * (crushed ? 0.9 : 1), sides, t => mix(mix([1, 1, 1], [0.34 * shade, 0.56 * shade, 0.66 * shade], step(0.02, 0.3, t)), [2.7, 0.8, 1.3], step(dry, dry + 0.06, t)), K);
      for (let j = from + 1; j < b.uv.length; j += 2) b.uv[j] = 0.42 + 0.56 * step(0, 0.25, b.uv[j]); }
  }
  return b.build();
}
const twig = (level, crushed) => bareTwigs(new Builder(), random(829), crushed ? 6 : 7, level, { tall: 1.45, thick: 0.021, spread: 0.42, laid: +crushed, at: 0.12 }).build(); // 눈밭에 꽂힌 가느다란 나뭇가지
const KIND = { cabbage, radish, leek, twig };
export const fineCrop = (kind, level, crushed = false) => KIND[kind](level, crushed);
// 포기 밑에 북돋운 흙
export function hill(level) {
  const b = new Builder(), sides = [8, 12, 18][level], rings = [2, 3, 5][level];
  b.grid(Array.from({ length: rings + 1 }, (_, i) => { const u = i / rings; return Array.from({ length: sides + 1 }, (_, j) => { const a = j / sides * TAU, d = 0.62 * u * (1 + 0.12 * Math.sin(a * 3) + 0.07 * Math.sin(a * 7 + 1)), x = Math.cos(a) * d, z = Math.sin(a) * d, y = 0.13 * (1 - u * u) - 0.15 * u ** 4 + 0.07 * (noise(x * 9 + 20, z * 9 + 20) - 0.5) * step(0, 0.3, u); return b.vert(V(x, y, z), UP, x * 0.45, z * 0.45, [1, 1, 1], [0, 0, 0, 1]); }); }));
  const g = b.build(); g.computeVertexNormals(); return g;
}

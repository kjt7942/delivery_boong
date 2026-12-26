// 실사 코스의 감나무: 넓은 달걀꼴 감잎, 네 갈래 꼭지가 달린 홍시. 무늬 그림은 tools/look/crop_tex.py가 만든다
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, V, UP, TAU, px, step } from './plants.js';

const { sin, cos, abs, PI } = Math;
const sheet = (nu, nv, at) => { const b = new Builder(); b.grid(Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => { const { p, uv, c = [1, 1, 1], part = [1, 0.6, 0.55, 0.4] } = at(i / nu, j / nv); return b.vert(V(...p), UP, ...uv, c, part); }))); const g = b.build(); g.computeVertexNormals(); return g; };
const leafUv = (red, u, d) => [px(834 + d * 189), 1 - px((red ? 512 : 0) + 2 + 508 * (1 - u))];
// 잎 한 장. 길이 1, 밑동이 원점이고 +z로 뻗는다
export const kakiLeaf = (red, fine) => sheet(fine ? 7 : 3, fine ? 4 : 2, (u, v) => { const d = 2 * v - 1; return { p: [d * 0.371, 0.14 * sin(u * PI) - 0.2 * u * u + 0.09 * abs(d) * sin(PI * u) + 0.03 * sin(u * 13 + d * 2) * abs(d), u], uv: leafUv(red, u, d) }; });
// 홍시 껍질. 그을음 무늬가 꼭지 쪽에 오고, 이음매가 없게 반 바퀴마다 뒤집어 두른다
export const kakiSkin = (nu, nv) => sheet(nu, nv, (u, v) => { const a = v * TAU, lat = PI * u, r = sin(lat) ** 0.78 * (0.97 + 0.041 * cos(4 * a + 0.12) * sin(lat)); return { p: [r * cos(a), cos(lat) * 0.73 - 0.12 * max0(1 - 2 * u) * (1 - sin(lat)) ** 4, r * sin(a)], uv: [px(388 + 248 * abs(2 * v - 1)), 1 - px(4 + 504 * u)], part: [1, 0, 0, 0.3] }; });
const max0 = x => Math.max(0, x);
export function kakiCalyx(nu, nv) {
  const lobes = Array.from({ length: 4 }, (_, i) => { const a = i * PI / 2 + 0.24 + 0.1 * sin(i * 5); return sheet(nu, nv, (u, v) => { const q = 2 * v - 1, w = q * 0.31 * sin(PI * (0.10 + 0.82 * u ** 0.9)) ** 0.7, r = 0.03 + (0.58 + 0.06 * sin(i * 3)) * u, y = 0.71 - 0.12 * u * u + (0.12 + 0.07 * sin(i * 7)) * step(0.55, 1.05, u) + 0.06 * q * q * u + 0.03 * sin(u * 11 + q * 5 + i) * u;
    const dry = step(0.5, 1, u + 0.25 * abs(q)); return { p: [cos(a) * r - sin(a) * w, y, sin(a) * r + cos(a) * w], uv: leafUv(0, 0.3 + 0.42 * u, q * 0.55), c: [1.9 + 1.5 * dry, 1.05 + 0.35 * dry, 0.95 + 0.6 * dry], part: [1, 0, 0, 0.7] }; }); });
  const stem = sheet(3, 6, (u, v) => { const a = v * TAU, r = 0.062 - 0.02 * u; return { p: [cos(a) * r + 0.05 * u * u, 0.64 + 0.3 * u, sin(a) * r], uv: leafUv(0, 0.05, 0), c: [0.7, 0.42, 0.5], part: [1, 0, 0, 0.8] }; });
  return mergeGeometries([...lobes, stem]);
}
// 터진 홍시: 낮게 퍼진 과육, 찢겨 주저앉은 껍질 윗부분과 꼭지, 튄 즙. 반지름은 약 1
export function kakiSplat() {
  const pulpAt = (u, v) => [px(400 + 220 * abs(2 * ((v * 2 + u * 0.4) % 1) - 1)), 1 - px(180 + 300 * u)], P = [1, 0, 0, 0.25];
  const pulp = sheet(14, 72, (u, v) => { const a = v * TAU, reach = 0.72 + 0.10 * sin(a * 2 + 0.7) + 0.07 * sin(a * 3 + 1) + 0.045 * sin(a * 7 + 2 * sin(a * 2)) + 0.02 * sin(a * 13 + 1), r = reach * u, lump = sin(a * 3 + u * 9) * sin(a * 7 - u * 6) + 0.6 * sin(a * 13 + u * 21), y = 0.012 + (0.15 * (1 - u) + 0.075) * (1 - u ** 9) + 0.030 * lump * sin(PI * u);
    const k = 1.0 - 0.42 * step(0.65, 1, u) + 0.16 * lump * (1 - u); return { p: [r * cos(a), y, r * sin(a)], uv: pulpAt(u, v), c: [0.66 * k, 0.86 * k, 0.3 * k], part: P }; });
  const shell = sheet(9, 40, (u, v) => { const a = v * TAU, end = 0.50 + 0.07 * sin(a * 3 + 1) + 0.06 * sin(a * 7) + 0.05 * sin(a * 11 + 2), lat = PI * end * u, r = sin(lat) ** 0.78 * (0.60 + 0.05 * sin(a * 4)), flap = step(0.7, 1, u) * (0.03 + 0.05 * sin(a * 5 + 1)); return { p: [r * cos(a) + 0.08, 0.10 + 0.17 * cos(lat) + flap - 0.05 * (1 - u) ** 3, r * sin(a) - 0.05], uv: [px(388 + 248 * abs(2 * v - 1)), 1 - px(4 + 380 * u)], c: [0.62, 0.62, 0.5], part: P }; });
  const flaps = Array.from({ length: 5 }, (_, i) => { const a0 = i * 1.35 + 0.4, L = 0.2 + 0.07 * sin(i * 5); return sheet(5, 4, (u, v) => { const q = 2 * v - 1, r = 0.46 + 0.05 * sin(i * 3) + L * u, a = a0 + q * 0.26 * sin(PI * (0.25 + 0.6 * u)); return { p: [r * cos(a), 0.08 + 0.13 * sin(PI * u * 0.9) + 0.05 * q * q, r * sin(a)], uv: [px(420 + 90 * v + 20 * i), 1 - px(120 + 200 * u)], c: [0.62, 0.62, 0.5], part: P }; }); });
  const drips = Array.from({ length: 15 }, (_, i) => { const a = i * 2.4 + 0.4, d = 0.80 + 0.42 * abs(sin(i * 7.3)), w = 0.018 + 0.05 * abs(sin(i * 3.7)) ** 2; return sheet(4, 9, (u, v) => { const b = v * TAU, r = w * sin(u * PI / 2), x = r * cos(b) * 1.7, z = r * sin(b); return { p: [cos(a) * (d + x) - sin(a) * z, 0.004 + w * 0.42 * cos(u * PI / 2), sin(a) * (d + x) + cos(a) * z], uv: pulpAt(0.6, v * 0.2), c: [0.5, 0.6, 0.3], part: P }; }); });
  return mergeGeometries([pulp, shell, ...flaps, ...drips, kakiCalyx(6, 4).scale(0.62, 0.42, 0.62).rotateZ(0.12).translate(0.10, -0.02, -0.05)]);
}
export const kakiFruit = fine => mergeGeometries([kakiSkin(fine ? 12 : 8, fine ? 18 : 10), kakiCalyx(fine ? 4 : 2, 2)]);

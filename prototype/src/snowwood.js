// 두텁게 눈이 쌓인 숲: 눈 이불을 덮은 상록 덤불과 전나무. 밑동이 원점, 높이 약 1
// 가지마다 휘어진 등을 따라 눈덩이(loaf)가 소복이 얹히고, 그 밑으로 잎과 어두운 틈이 비친다
import * as THREE from 'three';
import { arc, between, Builder, frames, GOLD, mix, random, TAU, V } from './plants.js';
import { noise } from './track.js';

const NONE = [0, 0, 0, 0.8], WHITE = [1, 1, 1];
// 가지 등에 얹힌 눈: 위는 봉긋하고 밑은 납작하다. wide 반폭, tall 높이
function loaf(b, line, wide, tall, sides, seed) {
  const n = line.length - 1;
  b.grid(frames(line, V(0.01, 1, 0.02)).map(({ p, d, side }, i) => {
    const t = i / n, end = Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)), k = end * (0.78 + 0.5 * noise(t * 5 + seed * 3.7, seed * 1.3 + 4));
    return Array.from({ length: sides + 1 }, (_, j) => {
      const a = j / sides * TAU, c = Math.cos(a), s = Math.sin(a), bump = 1 + 0.22 * (noise(c * 1.6 + seed + 9, t * 4 + s * 1.6 + 9) - 0.5);
      const q = p.clone().addScaledVector(side, c * wide * k * bump); q.y += (s > 0 ? s * tall : s * tall * 0.28) * k * bump;
      return b.vert(q, side.clone().multiplyScalar(c / wide).add(V(0, s / tall, 0)).multiplyScalar(wide).addScaledVector(d, (2 * t - 1) ** 3 * 1.6).normalize(), 0, 0, WHITE, NONE);
    });
  }));
}
// 끝이 처지는 잎 한 장. 가운데가 접히고 끝이 뾰족하다
const leaf = (b, p, dir, size, half, c, seg = 2) => { const spine = Array.from({ length: seg + 1 }, (_, i) => { const t = i / seg, q = p.clone().addScaledVector(dir, size * t); q.y -= size * 0.42 * t * t; return q; });
  b.sheet(frames(spine), 2, (t, u) => ({ x: u * half * Math.sin(Math.PI * (0.06 + 0.92 * t ** 0.8)), z: Math.abs(u) * half * 0.35, slope: Math.sign(u) * 0.35, u: 0, v: 0, c: c.map(v => v * (0.6 + 0.5 * t) * (u ? 1 : 1.3)) }), NONE); };
const cut = (line, a, z, n) => Array.from({ length: n + 1 }, (_, i) => { const f = Math.min(line.length - 1.001, (a + (z - a) * i / n) * (line.length - 1)), k = Math.floor(f); return line[k].clone().lerp(line[k + 1], f - k); });

// 상록 덤불: 사방으로 뻗은 가지가 눈 무게에 휘어 겹겹이 쌓인다
export function snowBush(seed, level) { // level: 2 가까이, 1 휴대폰과 조금 먼 곳, 0 휴대폰의 먼 곳
  const fine = level > 1, r = random(seed), g = new Builder(), s = new Builder(), n = 19, sides = [4, 7, 14][level], bark = () => [0.075, 0.048, 0.034];
  for (let i = 0; i < n; i++) {
    const up = 1 - i / n, yaw = i * GOLD + between(r, -0.3, 0.3), L = between(r, 0.72, 1.0) * (0.72 + 0.34 * (1 - up)), line = arc(V(Math.cos(yaw) * 0.04, 0, Math.sin(yaw) * 0.04), yaw, 0.15 + 1.12 * (1 - up) ** 0.7, between(r, 0.8, 1.2), L, 8, 1.4);
    g.tube(line, t => 0.014 * (1 - 0.7 * t), fine ? 5 : 3, bark, NONE);
    const F = frames(line), warm = r() < 0.3; // 볕에 바랜 노르스름한 잎이 섞인다
    for (let k = 0, m = [4, 9, 24][level]; k < m; k++) { const q = Math.min(8, 2 + Math.floor(6.99 * k / m)), f = F[q], d = f.side.clone().multiplyScalar(k % 2 ? 1 : -1).addScaledVector(f.d, 0.6).add(V(0, between(r, -0.35, 0.15), 0)).normalize(); leaf(g, line[q].clone(), d, between(r, 0.12, 0.19) * (fine ? 1 : 1.2), [0.07, 0.04, 0.026][level], mix(warm ? [0.40, 0.36, 0.06] : [0.10, 0.17, 0.035], warm ? [0.52, 0.42, 0.10] : [0.20, 0.29, 0.06], r()), fine ? 5 : 2); }
    const w = between(r, 0.13, 0.20), lift = p => { p.y += 0.02; return p; };
    loaf(s, cut(line, between(r, 0.10, 0.30), 0.97, [3, 6, 13][level]).map(lift), w, w * between(r, 0.62, 0.9), sides, seed + i);
    if (i % 2 && level) { const e = line[7], a = yaw + between(r, 0.8, 1.4) * (i % 4 > 1 ? 1 : -1), w2 = w * 0.8; loaf(s, arc(e.clone().add(V(0, -0.02, 0)), a, 1.45, 0.4, 0.24, [2, 5, 9][level]), w2, w2 * 0.8, sides, seed + i + 50); } // 곁가지에 얹힌 작은 눈
  }
  return { green: g.build(), snow: s.build() };
}
// 전나무: 층층이 처진 가지마다 눈이 얹혀 있다
export function snowFir(seed, level) {
  const fine = level > 1, r = random(seed), g = new Builder(), s = new Builder(), rows = 9;
  g.tube([V(0, -0.04, 0), V(0, 0.5, 0), V(0, 0.98, 0)], t => 0.024 * (1 - 0.85 * t), fine ? 7 : 4, () => [0.085, 0.055, 0.04], NONE, V(1, 0, 0));
  for (let k = 0; k < rows; k++) {
    const h = k / (rows - 1), y = 0.1 + 0.82 * h, n = Math.round(8 - 4 * h), R = 0.34 * (1 - h) ** 0.85 + 0.05;
    for (let i = 0; i < n; i++) {
      const yaw = i / n * TAU + k * 0.7 + between(r, -0.2, 0.2), L = R * between(r, 0.85, 1.15), line = arc(V(0, y + between(r, -0.02, 0.02), 0), yaw, 1.25 + 0.15 * (1 - h), 0.75, L, 6, 1.3), F = frames(line);
      for (let j = 0, m = [3, 6, 14][level]; j < m; j++) { const q = Math.min(6, 1 + Math.floor(j / m * 6)), f = F[q], d = f.side.clone().multiplyScalar(j % 2 ? 1 : -1).addScaledVector(f.d, 0.9).add(V(0, -0.25, 0)).normalize(), z = L * between(r, 0.28, 0.42) * (1.15 - 0.5 * j / m); leaf(g, line[q].clone(), d, z, z * [0.45, 0.28, 0.17][level], mix([0.028, 0.062, 0.03], [0.06, 0.11, 0.05], r())); }
      const w = L * between(r, 0.24, 0.32); loaf(s, cut(line, 0.18, 0.98, [2, 4, 7][level]), w, w * 0.62, [4, 5, 9][level], seed + k * 9 + i);
    }
  }
  loaf(s, [V(-0.03, 0.96, 0), V(0, 0.975, 0), V(0.03, 0.96, 0)], 0.03, 0.05, 6, seed);
  return { green: g.build(), snow: s.build() };
}
export const greenMat = () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62 }); m.userData.snow = 'smoothstep(.72,1.,sUp)*.62'; m.userData.leaf = true; return m; };

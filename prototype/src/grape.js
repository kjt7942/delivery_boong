// 샤인머스캣 포도 시렁: 말뚝과 철사에 덩굴을 올리고, 다섯 갈래 잎 아래로 연둣빛 송이가 늘어진다
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, V, TAU, GOLD, between, mix, random } from './plants.js';
import { blade, ivySkin } from './ivy.js';

const { sin, cos, max, min, sqrt } = Math, SPAN = 6.4; // 한 칸의 길이
export const VINE_SPAN = SPAN;
const HALF = [[0, 0.17], [0.05, 0.06], [0.15, 0.0], [0.30, 0.05], [0.41, 0.17], [0.35, 0.27], [0.385, 0.36], [0.495, 0.50], [0.47, 0.63], [0.36, 0.64], [0.255, 0.60], [0.245, 0.70], [0.225, 0.82], [0.12, 0.92], [0, 1]];
export const grapeSkin = () => ivySkin(HALF, [['#4a6a22', '#7f9c40', '#5d8230', '#446a24', '30,54,12', '142,168,66', '30,54,14', '192,208,120', '40,62,16'], ['#76842a', '#a6ac48', '#8b9a38', '#73862c', '70,80,18', '196,186,78', '64,74,18', '214,214,130', '96,84,24']]);
// 시렁 한 칸. x는 길을 따라, z는 길 쪽. drops: 송이를 매달 자리
export function trellis(fine, v) {
  const r = random(1201 + v * 71), b = new Builder(), WOOD = [0, 0, 0, 0.88], WIRE = [0, 0, 0, 0.45], drops = [], wood = (a, k) => t => mix(a, [a[0] * 0.6, a[1] * 0.6, a[2] * 0.6], 0.5 + 0.5 * sin(t * k)), leaf = (at, out, size) => {
    const n = fine ? 4 : 2, q = at.clone(), spine = [q.clone()], side = V(-out.z, 0, out.x), turn = between(r, -0.9, 0.9), up = between(r, -0.35, 0.25); for (let j = 1; j <= n; j++) { const d = out.clone().multiplyScalar(0.75).addScaledVector(side, turn).add(V(0, up - 1.25 * j / n, 0)); q.addScaledVector(d.normalize(), size / n); spine.push(q.clone()); }
    blade(b, spine, out.clone().add(V(0, 0.9, 0)).normalize(), size, r() < 0.24 ? 0.5 : 0, between(r, 0.82, 1.2), between(r, 0.04, 0.2), r() * 9, fine); };
  for (const x of [0]) { b.tube([V(x, -0.6, 0), V(x + 0.03, 1.5, 0.02), V(x, 3.2, 0), V(x + 0.02, 4.3, 0)], t => 0.115 - 0.02 * t, fine ? 12 : 6, wood([0.27, 0.19, 0.115], 60), WOOD, V(1, 0, 0.02)); b.tube([V(x + 0.02, 4.3, 0), V(x + 0.02, 4.302, 0)], t => 0.095 * (1 - t), fine ? 12 : 6, () => [0.40, 0.29, 0.17], WOOD); }
  const wires = [2.5, 3.3, 4.12], sagAt = (x, y) => y - 0.07 * sin(Math.PI * x / SPAN); for (const y of wires) b.tube(Array.from({ length: 9 }, (_, i) => V(i / 8 * SPAN, sagAt(i / 8 * SPAN, y), 0.1)), () => 0.013, 4, () => [0.30, 0.30, 0.29], WIRE);
  const trunk = [V(3.1, -0.4, 0.05), V(3.0, 0.5, 0.18), V(3.25, 1.3, -0.02), V(3.1, 2.1, 0.12), V(3.2, 2.62, 0.08)]; b.tube(new THREE.CatmullRomCurve3(trunk).getPoints(fine ? 22 : 9), t => 0.13 - 0.05 * t + 0.012 * sin(t * 13), fine ? 9 : 5, wood([0.17, 0.115, 0.075], 90), WOOD, V(1, 0, 0.02));
  for (const s of [-1, 1]) { // 두 팔을 철사에 묶고, 새 가지가 위로 올라갔다가 넘어온다
    const arm = Array.from({ length: 13 }, (_, i) => V(3.2 + s * i / 12 * 3.3, sagAt(3.2 + s * i / 12 * 3.2, 2.56) + 0.05 * sin(i * 1.3), 0.1 + 0.03 * sin(i * 2.1))); b.tube(arm, t => 0.075 - 0.03 * t, fine ? 7 : 4, wood([0.19, 0.125, 0.08], 60), WOOD);
    for (let i = 1; i < 13; i++) { const base = arm[i], yaw = between(r, -0.5, 0.5), lean = r() < 0.72 ? 1 : -1, L = between(r, 1.5, 2.5), n = 11, line = [base.clone()], q = base.clone(); for (let j = 1; j <= n; j++) { const t = j / n; q.add(V(yaw * 0.4, 1 - 2.1 * max(0, t - 0.55), lean * (0.10 + 1.1 * t * t)).normalize().multiplyScalar(L / n)); line.push(q.clone()); }
      b.tube(line, t => 0.026 * (1 - 0.7 * t), fine ? 5 : 3, t => mix([0.22, 0.17, 0.07], [0.20, 0.28, 0.08], t), [0, 0, 0.1, 0.6]);
      for (let j = 1; j <= n; j++) for (let k = 0; k < (fine ? 2 : 1); k++) { const a = j * GOLD + k * 2.6 + yaw, out = V(cos(a) * 0.8, 0, lean * 0.55 + sin(a)).normalize(); leaf(line[j].clone().addScaledVector(out, 0.05), out, between(r, 0.62, 0.98) * (1 - 0.35 * max(0, j / n - 0.6)) * (fine ? 1 : 1.3)); }
      if (i % 4 === 1 || r() < 0.08) drops.push(V(base.x + between(r, -0.3, 0.3), base.y - 0.03 + (r() < 0.3 ? between(r, 0.2, 0.55) : 0), base.z + between(r, 0.1, 0.3))); } }
  return Object.assign(b.build(), { drops });
}
// 포도송이: 어깨가 넓고 아래로 가늘어진다. 매단 자리가 원점, 길이 약 1.5
export function cluster(fine, v, seg = fine ? [14, 10] : [7, 5]) { // seg: 알 하나의 면 수. 멀리서는 송이 모양은 그대로 두고 이것만 줄인다
  const r = random(1301 + v * 53), N = fine ? 62 : 36, parts = [], C = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(f(V().fromBufferAttribute(p, i)), i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; }, stem = q => [0.22, 0.27, 0.08].map(k => k * (0.8 + 0.2 * sin(q.y * 40)));
  parts.push(C(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.05, 0), V(0.02, -0.12, 0.01), V(0, -0.35, 0), V(0, -1.2, 0)]), 10, 0.026, 5), stem));
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N, a = i * GOLD + between(r, -0.18, 0.18), R = (0.10 + 0.30 * sqrt(max(0, 1 - t)) * min(1, 0.45 + t * 5)) * between(r, 0.92, 1.08) * (fine ? 1 : 0.95), y = -0.30 - 1.08 * t ** 0.92, size = between(r, 0.108, 0.132) * (fine ? 1 : 1.22), tone = between(r, 0.86, 1.14), gold = r() * 0.7, dir = V(cos(a), -0.35 - 0.6 * t, sin(a)).normalize();
    const g = new THREE.SphereGeometry(1, ...seg); C(g, q => { const base = mix([0.27, 0.47, 0.055], [0.45, 0.58, 0.085], gold), tip = max(0, q.y - 0.90) * 10, pale = 0.16 * max(0, -q.y); return base.map((k, j) => (k * (1 + pale) + [0.05, 0.05, 0.03][j] * pale * 4) * tone * (1 - 0.8 * min(1, tip))); });
    g.scale(size, size * 1.17, size).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir)).translate(cos(a) * R, y, sin(a) * R);
    const p = g.attributes.position, c = g.attributes.color; for (let k = 0; k < p.count; k++) { const d = Math.hypot(p.getX(k), p.getZ(k)), s = 0.34 + 0.66 * min(1, max(0, (d - R * 0.72) / (size * 1.1))); c.setXYZ(k, c.getX(k) * s, c.getY(k) * s, c.getZ(k) * s); } parts.push(g); // 알 사이 깊은 곳은 어둡다
  }
  return mergeGeometries(parts);
}
// 알맹이 재질: 속이 비쳐 해를 등지면 환하고, 겉에는 뽀얀 분이 앉는다
export function grapeMat(light) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.22 });
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${light}; { float rim = pow(1. - saturate(dot(geometryNormal, geometryViewDir)), 2.5); reflectedLight.indirectDiffuse += vec3(.55,.62,.50) * rim * .10 * getHemisphereLightIrradiance(hemisphereLights[0], geometryNormal); }`).replace('#include <shadowmap_pars_fragment>', THREE.ShaderChunk.shadowmap_pars_fragment.replaceAll('interleavedGradientNoise( gl_FragCoord.xy )', '.3').replaceAll('shadowCoord.z += shadowBias;', 'shadowCoord.z += shadowBias * 6.;')); }; return m;
}

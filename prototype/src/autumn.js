// 가을 밤나무길과 참나무 숲: 갈라진 껍질의 나무, 늘어진 가지, 낙엽, 억새, 버섯. 무늬 그림은 tools/look/autumn_tex.py가 만든다
import * as THREE from 'three';
import { arc, between, Builder, frames, GOLD, mix, px, random, step, TAU, V } from './plants.js';

const { sin, cos, PI, abs, min, max } = Math, WHITE = [1, 1, 1];
const LEAF = [1, 0, 0.6, 0.62], WOOD = [0, 0, 0, 0.9], KINDS = [0, 240, 480], OAKS = [0, 300, 600], RED = [[1.05, 1, 1], [1.12, 2.2, 1.1], [1.2, 4, 1.1]]; // 밤잎과 떡갈잎 셋씩: 물든 잎, 초록이 남은 잎, 갈색
// 풀과 잎을 가을빛으로 바랜다. k: 0 그대로, 1 짚 색
export function wither(geos, k) {
  for (const g of [geos].flat()) { const c = g.attributes.color, a = Array.isArray(k) ? k[geos.indexOf(g) % k.length] : k; for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * (1 + 1.0 * a), c.getY(i) * (1 + 0.06 * a), c.getZ(i) * (1 - 0.35 * a)); }
  return geos;
}
// 떨어진 잎: 밤잎 넷과 단풍잎 둘, 참나무 숲(oak)에서는 떡갈잎만. 마르며 저마다 다르게 말린다
export function fallenLeaves(fine, oak, maple, kaki, cells = fine ? [14, 8] : [6, 4]) { // kaki: 감잎(crop.webp), cells: 잎 한 장을 나누는 칸 수. 모양은 같다
  return Array.from({ length: 6 }, (_, k) => {
    const r = random(701 + k * 37), red = !oak && !kaki && k > (maple ? 0 : 3), b = new Builder(), [n, m] = cells, side = between(r, 0.1, 0.55), long = between(r, 0.1, 0.45) * (k % 3 ? 1 : -0.7), roll = between(r, -0.4, 0.4), p = r() * 6, [x0, y0, tw, th, w, h] = kaki ? [644, (k % 2) * 512, 380, 510, 0.74, 1.0] : oak ? [OAKS[[0, 2, 0, 1, 2, 0][k]], 684, 300, 339, 0.88, 1.0] : red ? [720, 0, 304, 303, 0.92, 0.92] : [KINDS[k % 3], 0, 240, 679, 0.53, 1.5];
    b.grid(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => { const y = i / n * 2 - 1, u = j / m * 2 - 1, d = u - roll * y;
      return b.vert(V(u * w * (1 - 0.12 * side * d * d), 0.02 + (side * d * d * 0.5 + long * (y * y - (long < 0 ? 1 : 0)) * 0.55 + 0.05 * abs(u) * sin(y * 8 + p)) * (red ? 0.8 : 1), y * -h), V(0, 1, 0), px(x0 + (u * 0.5 + 0.5) * tw), 1 - px(y0 + th * (0.5 - y * 0.5)), maple && red ? RED[k % 3] : WHITE, [1, 0.55, 0.3, 0.7]); })));
    const g = b.build(); g.computeVertexNormals(); return g;
  });
}
// 나무 줄기: 뿌리목이 벌어지고 결이 비스듬히 감아 오른다. 반지름 1, 높이 tall. at(높이)는 휜 줄기의 가운데
export function trunks(fine, tall = 46) {
  return Array.from({ length: 3 }, (_, v) => {
    const r = random(811 + v * 41), b = new Builder(), n = fine ? 54 : 22, m = fine ? 44 : 18, q = r() * 6, legs = 4 + v % 2, lean = between(r, -0.5, 0.5), knots = [0, 1].map(() => [between(r, 3, 9), r() * TAU]), at = up => [lean * sin(up * 0.12) + 0.15 * sin(up * 0.35 + q), 0.2 * sin(up * 0.23 + q * 2) - 0.2 * sin(q * 2)];
    const rad = (a, y) => { const up = max(0, y), foot = Math.exp(-up * 0.75), k = knots.reduce((s, [h, t]) => s + 0.16 * Math.exp(-((y - h) ** 2 / 0.5) - (1 - cos(a - t)) * 9), 0); return (1 - 0.012 * up) * (1 + foot * (0.28 + 0.42 * max(0, cos(a * legs + q + 0.6 * sin(a + q)))) + 0.05 * sin(a * 3 + y * 0.3 + q) + 0.03 * sin(a * 7 + y * 0.6) + k); };
    b.grid(Array.from({ length: n + 1 }, (_, i) => { const y = (i / n) ** 1.9 * tall - 1.2, up = max(0, y), foot = Math.exp(-up * 0.75), [cx, cz] = at(up);
      return Array.from({ length: m + 1 }, (_, j) => { const a = -j / m * TAU, R = rad(a, y), moss = 0.75 * foot + 0.45 * Math.exp(-up * 0.2) * max(0, sin(a + q)); // 그늘진 쪽 밑동에 이끼
        return b.vert(V(cx + cos(a) * R, y, cz + sin(a) * R), V(cos(a), 0, sin(a)), j / m * 2 + y * 0.012, y / 7, mix([1.05, 1, 0.95], [0.62, 0.86, 0.30], min(1, moss * (0.6 + 0.4 * sin(a * 9 + y * 3)))), WOOD); }); }));
    const g = b.build(); g.computeVertexNormals(); return Object.assign(g, { at, rad });
  });
}
// 길 쪽으로 늘어진 가지. 원점에서 +x로 뻗는다. 밤송이가 달릴 자리(tips)를 함께 준다
export function boughs(fine, oak, maple, kaki) {
  return Array.from({ length: 3 }, (_, v) => {
    const r = random(907 + v * 53), b = new Builder(), tips = [], main = arc(V(), between(r, -0.1, 0.1), 0.95, 0.95, between(r, 8, 10), fine ? 18 : 9, 1.3), bark = t => mix([0.085, 0.064, 0.05], [0.15, 0.095, 0.05], t);
    b.tube(main, t => 0.30 * (1 - t) ** 0.8 + 0.035 + 0.55 * Math.exp(-t * 9), fine ? 10 : 6, bark, WOOD);
    const shoot = (from, yaw, lean, L, n) => { // 한 해 자란 가지: 잎이 양옆으로 어긋나며 늘어진다
      const line = arc(from, yaw, lean, 0.7, L, fine ? 10 : 5, 1.2), F = frames(line); b.tube(line, t => 0.055 * (1 - 0.75 * t), fine ? 6 : 4, bark, WOOD); tips.push(line[Math.floor(line.length * 0.45)].clone());
      for (let i = 0; i < n; i++) { const t = (i + 0.7) / n, f = min(line.length - 1, t * (line.length - 1)), k = min(line.length - 2, Math.floor(f)), at = line[k].clone().lerp(line[k + 1], f - k), s = i % 2 ? 1 : -1, last = i === n - 1, dir = F[k].d.clone().multiplyScalar(last ? 1 : 0.62).addScaledVector(F[k].side, last ? 0 : s).normalize(), size = (kaki ? between(r, 1.0, 1.55) : maple ? between(r, 1.05, 1.6) : oak ? between(r, 1.15, 1.75) : between(r, 1.7, 2.5)) * (1 - 0.25 * t);
        const pts = [at.clone()], p = at.clone(), drop = between(r, 0.5, 1.15), m = fine ? 6 : 3; for (let j = 1; j <= m; j++) { const d = dir.clone(); d.y -= drop * (j / m) ** 0.8; p.addScaledVector(d.normalize(), size / m); pts.push(p.clone()); }
        const x0 = kaki ? 644 : (oak ? OAKS : KINDS)[oak ? (r() < 0.45 ? 1 : r() < 0.7 ? 0 : 2) : r() < 0.5 ? 0 : r() < 0.72 ? 1 : 2], tone = between(r, 0.82, 1.08), ripe = kaki && r() < 0.6 ? 512 : 0, half = size * (kaki ? 0.371 : maple ? 0.5 : oak ? 0.44 : 0.176), hue = maple && RED[Math.floor(r() * 3)].map(q => q * tone), fold = between(r, 0.15, 0.4);
        b.sheet(frames(pts, V(0.01, 1, 0.02), between(r, -0.7, 0.7)), fine ? 4 : 2, (t2, u) => ({ x: u * half, z: abs(u) * half * fold + 0.035 * size * sin(t2 * 9 + i) * abs(u), slope: Math.sign(u) * fold, u: px(maple ? 720 + (u * 0.5 + 0.5) * 304 : x0 + (u * 0.5 + 0.5) * (kaki ? 380 : oak ? 300 : 240)), v: 1 - px(kaki ? ripe + 2 + 508 * (1 - t2) : maple ? 303 * (1 - t2) : oak ? 684 + 339 * (1 - t2) : 679 * (1 - t2)), c: hue || [tone, tone, tone] }), LEAF);
      } };
    for (let i = 0, n = 7; i < n; i++) { const t = 0.28 + 0.70 * i / (n - 1), k = min(main.length - 1, Math.round(t * (main.length - 1))); shoot(main[k], (i % 2 ? 1 : -1) * between(r, 0.5, 1.2) * (i === n - 1 ? 0.2 : 1), between(r, 1.2, 1.75), between(r, 2.4, 3.6), maple ? 11 : 7); }
    return Object.assign(b.build(), { tips });
  });
}
// 볏단: 밑동을 벌려 서로 기대 세운 볏짚 다발. 허리를 짚으로 묶고, 익은 이삭이 바깥으로 숙는다. 단 하나의 높이가 1
function sheaf(b, r, at, lean, yaw, fine) {
  const n = fine ? 84 : 34, m = fine ? 7 : 4, axis = V(Math.sin(lean) * Math.cos(yaw), Math.cos(lean), Math.sin(lean) * Math.sin(yaw)), side = V(-Math.sin(yaw), 0, Math.cos(yaw)), out = side.clone().cross(axis), on = (a, d, y) => at.clone().addScaledVector(axis, y).addScaledVector(side, Math.cos(a) * d).addScaledVector(out, Math.sin(a) * d);
  const waist = y => 0.085 + 0.13 * ((0.5 - y) / 0.5) ** 2 * (y < 0.5 ? 1 : 0) + (y >= 0.5 ? 0.20 * (y - 0.5) ** 1.25 : 0);
  for (let i = 0; i < n; i++) { const a = i * GOLD + between(r, -0.2, 0.2), k = 0.45 + 0.58 * Math.sqrt((i + 0.5) / n), top = between(r, 0.84, 1.02), sag = between(r, 0.1, 0.34) * k, tone = between(r, 0.8, 1.15), straw = mix([0.62, 0.45, 0.17], [0.50, 0.42, 0.14], r()).map(v => v * tone), pts = [];
    for (let j = 0; j <= m; j++) { const t = j / m, y = top * t, over = Math.max(0, t - 0.72) / 0.28; pts.push(on(a + 0.35 * t, waist(y) * k + sag * over * over * 0.8, y - sag * over * over * 0.5)); }
    const w = fine ? 0.0085 : 0.015; b.sheet(frames(pts, V(Math.cos(a), 0.2, Math.sin(a)), between(r, -1, 1)), 1, (t, u) => ({ x: u * w * (1 - 0.35 * t), z: 0, u: u * 0.5 + 0.5, v: t, c: straw.map(v => v * (0.55 + 0.45 * Math.min(1, k * 1.05)) * (0.72 + 0.28 * t)) }), [0, 0, 0.35, 0.62]);
    if (i % (fine ? 2 : 3) === 0) { const end = pts.at(-1), d = end.clone().sub(pts.at(-2)).normalize(), ear = [end], q = end.clone(); for (let j = 0; j < 5; j++) { d.y -= 0.22; d.normalize(); q.addScaledVector(d, 0.042); ear.push(q.clone()); } b.tube(ear, t => (0.006 + 0.017 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9))) * (1 + 0.35 * Math.sin(t * 38 + i)), fine ? 5 : 3, t => mix([0.66, 0.44, 0.12], [0.78, 0.58, 0.22], t).map(v => v * tone), [0, 0, 0.3, 0.55]); } }
  for (let c = 0; c < 3; c++) { const ring = Array.from({ length: (fine ? 18 : 9) + 1 }, (_, j) => { const a = j / (fine ? 18 : 9) * TAU; return on(a, 0.098, 0.47 + c * 0.021 + 0.006 * Math.sin(a * 3 + c)); }); b.tube(ring, () => 0.013, fine ? 5 : 3, t => [0.42, 0.29, 0.10].map(v => v * (0.8 + 0.3 * Math.sin(t * 90))), [0, 0, 0, 0.7]); } // 짚으로 꼰 허리끈
}
export function sheaves(fine) {
  return [4, 5, 1].map((n, v) => { const b = new Builder(), r = random(811 + v * 17); for (let i = 0; i < n; i++) { const a = i / n * TAU + v; if (n > 1) sheaf(b, r, V(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36), 0.36 + between(r, -0.04, 0.04), a + Math.PI, fine); else sheaf(b, r, V(-0.45, 0.11, 0), 1.5, 0, fine); } return b.build(); });
}
// 억새: 칼 같은 잎이 활처럼 휘고, 은빛 이삭이 한쪽으로 나부낀다. 높이 1
export function silverGrass(fine) {
  return Array.from({ length: 3 }, (_, v) => {
    const r = random(1009 + v * 43), b = new Builder(), wind = 0.5, straw = [0.46, 0.35, 0.14], hay = [0.30, 0.30, 0.09];
    for (let i = 0, n = fine ? 16 : 9; i < n; i++) { const yaw = i * GOLD + between(r, -0.3, 0.3), c = mix(hay, straw, r()), w = between(r, 0.006, 0.011) * (fine ? 1 : 1.3); b.sheet(frames(arc(V(cos(yaw) * 0.03, -0.02, sin(yaw) * 0.03), yaw, between(r, 0.08, 0.35), between(r, 0.9, 2.1), between(r, 0.55, 0.95), fine ? 9 : 5), V(-cos(yaw), 0.35, -sin(yaw))), fine ? 2 : 1, (t, u) => ({ x: u * w * min(1, 0.5 + t * 3) * (1 - t ** 3) + u * 0.0008, z: abs(u) * w * 0.4, slope: u * 0.4, u: u * 0.5 + 0.5, v: t, c: mix(c, straw, t).map(q => q * (0.4 + 0.6 * min(1, t * 2.5))) }), [0, 0, 0.7, 0.45]); }
    for (let i = 0, n = 3 + v; i < n; i++) {
      const yaw = i * GOLD + v, stem = arc(V(cos(yaw) * 0.02, 0, sin(yaw) * 0.02), yaw, between(r, 0.03, 0.14), 0.16, between(r, 0.72, 0.9), fine ? 8 : 4), top = stem.at(-1); b.tube(stem, t => 0.0062 - 0.003 * t, fine ? 5 : 3, t => mix([0.30, 0.24, 0.10], [0.44, 0.27, 0.12], t), [0, 0, 0.1, 0.5]);
      for (let k = 0, m = fine ? 13 : 7; k < m; k++) { // 이삭 갈래마다 긴 솜털이 줄지어 난다
        const t = k / m, a = wind + between(r, -0.9, 0.9), line = arc(V(top.x, top.y + t * 0.07, top.z), a, 0.12 + 0.35 * r(), between(r, 0.7, 1.5), between(r, 0.17, 0.26) * (1 - 0.25 * t), fine ? 8 : 5, 1.2), F = frames(line), silk = mix([0.60, 0.50, 0.36], [0.74, 0.67, 0.56], r()), K = [0, 0, 0.95, 0.5];
        b.tube(line, () => 0.0013, 3, () => [0.5, 0.36, 0.2], K);
        for (let h = 0, H = fine ? 34 : 11; h < H; h++) { const x = (h + r()) / H * (line.length - 1.001), q = Math.floor(x), p = line[q].clone().lerp(line[q + 1], x - q), f = F[q], g = h * GOLD, o = f.side.clone().multiplyScalar(cos(g)).addScaledVector(f.face, sin(g)), s = f.d.clone().cross(o).multiplyScalar(fine ? 0.0016 : 0.0032), e = p.clone().addScaledVector(f.d, between(r, 0.022, 0.036)).addScaledVector(o, between(r, 0.010, 0.022));
          b.idx.push(b.vert(p.clone().add(s), o, 0.5, 0, silk.map(z => z * 0.7), K), b.vert(p.clone().sub(s), o, 0.5, 0, silk.map(z => z * 0.7), K), b.vert(e, o, 0.5, 1, silk, K)); }
      }
    }
    return b.build();
  });
}
// 흩날리며 떨어지는 잎. 시간만으로 자리를 정해 언제 다시 봐도 같다
export function leafFall(scene, geos, mat, tint, floor, n = 26) {
  const r = random(1201), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = V(), S = V(), leaves = Array.from({ length: n }, (_, i) => ({ k: i % geos.length, x: between(r, -9, 9), z: r() * 44, h: between(r, 8, 13), v: between(r, 0.75, 1.25), p: r() * 50, s: between(r, 0.26, 0.42), w: between(r, 0.7, 1.5) }));
  const meshes = geos.map((g, k) => { const m = new THREE.InstancedMesh(g, mat, leaves.filter(l => l.k === k).length); m.frustumCulled = false; m.castShadow = true; m.layers.set(1); scene.add(m); let i = 0; for (const l of leaves) if (l.k === k) { l.i = i; m.setColorAt(i++, tint(l.i * 7 + k)); } return m; });
  return (t, z, center) => {
    for (const l of leaves) { const life = l.h / l.v, u = ((t + l.p) % life) / life, wz = z + 6 - (((z + 6 + l.z) % 44) + 44) % 44, sway = sin(t * l.w * 1.7 + l.p), x = center(wz) + l.x + sway * 0.9 + u * 1.2, y = floor(x, wz) + l.h * (1 - u) + 0.1 * sway, k = l.s * min(1, u * 9, (1 - u) * 14);
      M.compose(P.set(x, y, wz), Q.setFromEuler(E.set(0.7 * sin(t * l.w * 1.7 + l.p + 1.4), t * 0.5 * l.w + l.p, 1.0 * cos(t * l.w * 1.7 + l.p))), S.setScalar(max(k, 1e-4))); meshes[l.k].setMatrixAt(l.i, M); }
    for (const m of meshes) m.instanceMatrix.needsUpdate = true;
  };
}
// 버섯: 도톰한 갓 밑에 주름이 돌아가고, 자루는 밑동이 굵다. 크기가 다른 셋이 한 무더기로 난다. 갓 반지름 약 1
export function mushrooms(fine) {
  return Array.from({ length: 2 }, (_, v) => {
    const r = random(1301 + v * 61), b = new Builder(), K = [0, 0, 0.12, 0.6], m = fine ? 40 : 16, tones = [[0.40, 0.165, 0.06], [0.50, 0.30, 0.14]][v];
    for (const [x, z, s, tilt] of [[0, 0, 1, 0.12], [1.15, 0.5, 0.62, 0.3], [-0.75, 0.95, 0.45, 0.22]]) {
      const a0 = r() * TAU, h = between(r, 1.3, 1.8), top = V(x + sin(tilt) * cos(a0) * h * s, h * s, z + sin(tilt) * sin(a0) * h * s), wob = r() * 6;
      b.tube(Array.from({ length: fine ? 9 : 5 }, (_, i) => { const t = i / (fine ? 8 : 4); return V(x + (top.x - x) * t ** 1.5, top.y * t - 0.1, z + (top.z - z) * t ** 1.5); }), t => s * (0.30 - 0.10 * t + 0.09 * Math.exp(-t * 7)), fine ? 14 : 8, t => mix([0.42, 0.33, 0.22], [0.78, 0.70, 0.56], t), K);
      const ring = (rows, f) => b.grid(Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => { const a = -j / m * TAU, [q, y, c, nx, ny] = f(i / rows, a, j); return b.vert(V(top.x + cos(a) * q * s, top.y + y * s, top.z + sin(a) * q * s), V(cos(a) * nx, ny, sin(a) * nx).normalize(), 0, 0, c, K); })));
      const edge = a => 1 + 0.05 * sin(a * 3 + wob) + 0.02 * sin(a * 7 + wob);
      ring(fine ? 14 : 6, (t, a) => { const f = t * PI * 0.56, spot = 0.85 + 0.2 * sin(a * 5 + t * 9 + wob) * sin(t * 13 + a * 2); return [sin(f) * edge(a), 0.62 * cos(f) - 0.02, mix(tones.map(c => c * spot), [0.72, 0.55, 0.34], step(0.72, 1, t) * 0.7), sin(f), cos(f) + 0.15]; }); // 갓
      ring(fine ? 5 : 2, (t, a, j) => { const q = 0.985 - 0.8 * t, gill = fine ? (j % 2 ? 0.55 : 1) : 0.8; return [q * edge(a), -0.13 + 0.16 * t * (1 - t) + 0.10 * t + (j % 2 ? 0.035 : 0), [0.74 * gill, 0.62 * gill, 0.44 * gill], j % 2 ? 0.5 : -0.5, -1]; }); // 주름
    }
    return b.build();
  });
}

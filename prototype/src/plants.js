// 가까이서 봐도 진짜 같은 풀, 들꽃, 고사리. 무늬 그림은 tools/look/plant_tex.py가 만든다
// 풀: 한 포기에서 잎이 여럿 나와 바깥 잎일수록 휜다. 잎은 가운데가 골처럼 접히고 잎맥이 나란하다
// 들꽃: 구절초 무리. 끝에 얕은 톱니가 있는 꽃잎이 두 겹으로 돌려나고, 가운데 작은 꽃들은 황금각으로 박힌다
// 고사리: 잎 전체가 세모꼴이고 세 번 갈라진다. 새순은 돌돌 말려 있다
import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), TAU = Math.PI * 2, GOLD = 2.39996;
export const random = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; // 심는 자리의 난수와 섞이지 않게 따로 쓴다
export const between = (r, a, b) => a + (b - a) * r(), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// part: [무늬 그림을 쓰는 정도, 꽃 색이 물드는 정도, 빛이 비치는 정도, 거칠기]
export class Builder {
  pos = []; uv = []; col = []; part = []; idx = []; nor = [];
  vert(p, n, u, v, c, part) { this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(u, v); this.col.push(...c); this.part.push(...part); return this.pos.length / 3 - 1; }
  grid(rows) { for (let i = 1; i < rows.length; i++) for (let j = 1; j < rows[i].length; j++) { const [a, b, c, d] = [rows[i - 1][j - 1], rows[i - 1][j], rows[i][j], rows[i][j - 1]]; if (a !== b) this.idx.push(a, b, c); if (c !== d) this.idx.push(a, c, d); } }
  // 등줄기(점, 옆 방향, 앞면 방향)를 따라 휘는 띠. shape(t, u)는 [옆, 앞] 벗어남, 무늬 좌표, 색
  sheet(spine, across, shape, part) {
    this.grid(spine.map(({ p, side, face }, i) => { const t = i / (spine.length - 1); return Array.from({ length: across + 1 }, (_, j) => {
      const u = j / across * 2 - 1, q = shape(t, u), n = face.clone().addScaledVector(side, -(q.slope ?? 0)).normalize(); return this.vert(p.clone().addScaledVector(side, q.x).addScaledVector(face, q.z), n, q.u, q.v, q.c, part); }); }));
  }
  tube(points, radius, sides, color, part, lead) { // lead: 곧추선 기둥은 옆쪽을 주어야 비틀리지 않는다
    const spine = frames(points, lead); this.grid(spine.map(({ p, side, face }, i) => { const t = i / (points.length - 1), r = radius(t); return Array.from({ length: sides + 1 }, (_, j) => { const a = j / sides * TAU, n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(face, Math.sin(a)); return this.vert(p.clone().addScaledVector(n, r), n, j / sides, t, color(t), part); }); }));
  }
  build() {
    const g = new THREE.BufferGeometry(), set = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k));
    set('position', this.pos, 3); set('normal', this.nor, 3); set('uv', this.uv, 2); set('color', this.col, 3); set('part', this.part, 4); g.setIndex(this.idx); return g;
  }
}
// 줄기를 따라가는 좌표축. lead: 앞면이 향할 쪽
export function frames(points, lead = V(0.01, 1, 0.02), twist = 0) {
  return points.map((p, i) => { const d = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(i - 1, 0)]).normalize(), side = d.clone().cross(lead); if (side.lengthSq() < 1e-5) side.set(1, 0, 0); side.normalize(); const face = side.clone().cross(d).normalize(), a = twist * i / points.length; if (a) { side.applyAxisAngle(d, a); face.applyAxisAngle(d, a); } return { p, d, side, face }; });
}
// 밑에서 시작해 제 무게로 휘는 선. lean: 처음 기울기, sag: 끝까지 가며 더 눕는 정도
export function arc(from, yaw, lean, sag, length, n, power = 1.6) {
  const out = [from.clone()], p = from.clone();
  for (let i = 1; i <= n; i++) { const a = lean + sag * ((i - 0.5) / n) ** power; p.x += Math.sin(a) * Math.cos(yaw) * length / n; p.z += Math.sin(a) * Math.sin(yaw) * length / n; p.y += Math.cos(a) * length / n; out.push(p.clone()); }
  return out;
}

// ---- 풀 ----
const SHEATH = [0.42, 0.44, 0.24], DRY = [0.52, 0.40, 0.19];
function blade(b, r, from, yaw, lean, sag, length, width, fine, tone) {
  const dry = r() < 0.22 ? between(r, 0.5, 1) : 0, n = fine ? 6 : 4, green = mix([0.13, 0.235, 0.045], [0.21, 0.33, 0.075], tone), lead = V(-Math.cos(yaw), 0.35, -Math.sin(yaw));
  const spine = frames(arc(from, yaw, lean, sag, length, n), lead, between(r, -0.9, 0.9));
  b.sheet(spine, fine && width > 0.012 ? 2 : 1, (t, u) => {
    const w = width * Math.min(1, 0.55 + t * 2.2) * Math.max(0.015, 1 - t ** 2.4) ** 0.9, base = Math.max(0, 1 - t / 0.16), tip = Math.max(0, (t - 0.8) / 0.2) * (0.35 + dry);
    let c = mix(green, SHEATH, base * 0.8); c = mix(c, DRY, Math.min(1, tip + dry * 0.25)); const shade = 0.42 + 0.58 * Math.min(1, t * 2.4 + from.y * 2); // 포기 속은 서로 가려 어둡다
    return { x: u * w, z: fine ? Math.abs(u) * w * 0.55 : 0, slope: fine ? u * 0.5 : 0, u: u * 0.5 + 0.5, v: t, c: c.map(v => v * shade) };
  }, [0, 0, 0.75, 0.46]);
}
function foxtail(b, h, r, yaw, fine) { // 강아지풀 이삭: 끝이 숙고 털이 촘촘하다. h: 낟알과 털을 담는 곳
  const stem = arc(V(between(r, -0.03, 0.03), 0, between(r, -0.03, 0.03)), yaw, 0.06, 0.35, 1.02, fine ? 8 : 4), g = [0.20, 0.27, 0.075];
  b.tube(stem, t => 0.0085 - t * 0.004, fine ? 5 : 3, t => g.map(v => v * (0.4 + 0.6 * Math.min(1, t * 3))), [0, 0, 0.2, 0.5]);
  const head = arc(stem.at(-1), yaw, 0.42, 1.0, 0.33, fine ? 9 : 5, 1); b.tube(head, t => 0.03 * Math.sqrt(Math.max(0.02, Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)))), fine ? 7 : 4, () => [0.24, 0.30, 0.10], [0, 0, 0.4, 0.7]);
  const F = frames(head), last = head.length - 1, at = t => { const x = Math.min(last - 1e-3, t * last), k = Math.floor(x); return [head[k].clone().lerp(head[k + 1], x - k), F[k]]; };
  const thick = t => 0.03 * Math.sqrt(Math.max(0.02, Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)))), around = (f, a) => f.side.clone().multiplyScalar(Math.cos(a)).addScaledVector(f.face, Math.sin(a));
  const seeds = fine ? 52 : 16, hairs = fine ? 34 : 8, tone = mix([1.25, 1.42, 1.25], [1.60, 1.42, 1.45], r()), long = [...head, head.at(-1).clone().addScaledVector(F.at(-1).d, 0.055)];
  long.unshift(head[0].clone().addScaledVector(F[0].d, -0.02)); // 솜털: 털을 그린 얇은 막을 이삭 축에 여러 겹 끼운다
  for (let k = 0, m = fine ? 5 : 3; k < m; k++) { const A = k / m * Math.PI + r(), fur = frames(long).map(({ p, d, side, face }) => ({ p, d, side: side.clone().applyAxisAngle(d, A), face: face.clone().applyAxisAngle(d, A) })); h.sheet(fur, 2, (t, u) => ({ x: u * 0.088, z: 0, slope: -u * 1.4, u: px(870 + 150 * (u * 0.5 + 0.5)), v: 1 - px(1020 - 414 * t), c: tone.map(v => v * (0.75 + 0.35 * Math.abs(u))) }), [1, 0.75, 0.9, 0.85]); }
  for (let i = 0; i < seeds; i++) { // 낟알: 비늘처럼 겹쳐 붙는다
    const t = (i + 0.5) / seeds, [q, f] = at(t), o = around(f, i * GOLD), s = f.d.clone().cross(o).multiplyScalar(0.0085), R = thick(t), c = mix([0.30, 0.40, 0.14], [0.50, 0.52, 0.24], r()), k = [0, 0, 0.5, 0.6];
    const p = (u, h) => q.clone().addScaledVector(f.d, u).addScaledVector(o, R + h), foot = h.vert(p(-0.013, 0), o, 0.5, 0, c.map(v => v * 0.45), k), l = h.vert(p(0, 0.003).add(s), o.clone().add(s.clone().multiplyScalar(60)).normalize(), 0.5, 0.5, c, k), m = h.vert(p(0, 0.003).sub(s), o.clone().sub(s.clone().multiplyScalar(60)).normalize(), 0.5, 0.5, c, k), tip = h.vert(p(0.016, 0.006), o, 0.5, 1, c.map(v => v * 1.2), k);
    h.idx.push(foot, l, m, l, tip, m);
  }
  for (let i = 0; i < hairs; i++) { // 털: 낟알 사이에서 비스듬히 위로 뻗고 길이가 제각각이다
    const t = (i + r()) / hairs, [q, f] = at(t), o = around(f, i * GOLD + between(r, -0.3, 0.3)), L = between(r, 0.055, 0.105) * (1 - 0.35 * t), s = f.d.clone().cross(o).multiplyScalar(fine ? 0.0032 : 0.0055), k = [0, 0, 0.95, 0.6], c = mix([0.62, 0.68, 0.38], [0.78, 0.68, 0.42], r());
    q.addScaledVector(o, thick(t) * 0.8); const e = q.clone().addScaledVector(o, L * 0.72).addScaledVector(f.d, L * 0.7);
    h.idx.push(h.vert(q.clone().add(s), o, 0.5, 0, c, k), h.vert(q.clone().sub(s), o, 0.5, 0, c, k), h.vert(e, o, 0.5, 1, c.map(v => v * 1.3), k));
  }
}
// 강아지풀의 털(hairs)은 따로 준다. 솜털 그림을 입히고, 너무 가늘어 그림자에 보이지 않으니 그림자를 그릴 때 뺀다
export function grassTufts(fine) {
  const hairs = {};
  const kinds = [ // 잎 수, 반폭, 길이, 처음 기울기, 휘는 정도
    { n: 10, w: [0.017, 0.028], l: [0.6, 1.1], lean: 0.42, sag: [0.5, 1.7] }, { n: 15, w: [0.008, 0.014], l: [0.6, 1.2], lean: 0.5, sag: [0.7, 2.0] },
    { n: 8, w: [0.026, 0.042], l: [0.5, 0.95], lean: 0.7, sag: [0.7, 1.6] }, { n: 7, w: [0.016, 0.026], l: [0.5, 0.95], lean: 0.5, sag: [0.7, 1.7], fox: 2 }, { n: 9, w: [0.013, 0.022], l: [0.55, 1.0], lean: 0.55, sag: [0.7, 1.8], fox: 5 }];
  const geos = kinds.map((k, v) => { const r = random(31 + v * 17), b = new Builder(), h = k.fox ? new Builder() : b, n = fine ? k.n : Math.ceil(k.n * 0.6);
    for (let i = 0; i < n; i++) { const f = i / n, yaw = i * GOLD + between(r, -0.4, 0.4), d = 0.012 + 0.05 * f; blade(b, r, V(Math.cos(yaw) * d, -0.02, Math.sin(yaw) * d), yaw, k.lean * f + between(r, 0, 0.12), between(r, ...k.sag) * (0.35 + 0.65 * f), between(r, ...k.l) * (1 - 0.25 * f), between(r, ...k.w) * (fine ? 1 : 1.25), fine, r()); }
    for (let i = 0; i < (k.fox ?? 0); i++) foxtail(b, h, r, r() * TAU, fine); if (h !== b) hairs[v] = h.build(); return b.build(); });
  return Object.assign(geos, { hairs });
}

// ---- 들꽃 ----
export const px = v => v / 1024, LEAF = [0.9, 0.95, 0.75], STEM = [0.13, 0.19, 0.05];
// 무늬 그림의 네모 [x0, y0, x1, y1](위에서 잰 값)을 입힌 휘는 카드
export const card = (b, spine, half, across, [x0, y0, x1, y1], c, part, bow = 0, along = false) => b.sheet(spine, across, (t, u) => ({ x: u * half, z: -bow * u * u * half, slope: -2 * bow * u, u: px(along ? x0 + (x1 - x0) * t : x0 + (x1 - x0) * (u * 0.5 + 0.5)), v: 1 - px(along ? y0 + (y1 - y0) * (u * 0.5 + 0.5) : y1 + (y0 - y1) * t), c: typeof c === 'function' ? c(t, u) : c }), part);
function flowerHead(b, r, at, axis, size, open, fine) {
  const e1 = axis.clone().cross(V(0.3, 0.1, 1)).normalize(), e2 = axis.clone().cross(e1), dir = a => e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a)), n = Math.round(between(r, 18, 22)), seg = fine ? 5 : 3;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + between(r, -0.06, 0.06), o = dir(a), under = i % 2, L = size * between(r, 0.9, 1.06), lift = (1 - open) * 1.35 + (under ? 0.02 : 0.13) + between(r, -0.07, 0.07), droop = between(r, 0.25, 0.65) * open, p = at.clone().addScaledVector(o, size * 0.16).addScaledVector(axis, under ? -0.006 : 0.004), pts = [p.clone()];
    for (let k = 1; k <= seg; k++) { const q = lift - droop * (k / seg) ** 1.5; p.addScaledVector(o, Math.cos(q) * L / seg).addScaledVector(axis, Math.sin(q) * L / seg); pts.push(p.clone()); }
    const s = i % 3, tone = between(r, 0.72, 0.84); card(b, frames(pts, axis, between(r, -0.25, 0.25)), L * 0.2, 2, [s * 150 + 5, 607, s * 150 + 145, 1017], t => { const k = tone * (0.72 + 0.28 * Math.min(1, t * 2.5)); return [k, k, k]; }, [1, 1, 0.5, 0.55], fine ? 0.22 : 0.15);
  }
  // 가운데: 바깥부터 피는 작은 꽃들
  const R = size * 0.27, dome = q => at.clone().addScaledVector(axis, R * 0.42 * (1 - (q / R) ** 2)), m = fine ? 90 : 26;
  { const rows = [0, 0.5, 1].map(f => Array.from({ length: 11 }, (_, j) => { const o = dir(j / 10 * TAU); return b.vert(dome(R * f).addScaledVector(o, R * f), axis.clone().addScaledVector(o, f).normalize(), 0, 0, [0.34, 0.20, 0.015], [0, 0, 0, 0.8]); })); b.grid(rows); }
  for (let i = 0; i < m; i++) {
    const f = Math.sqrt((i + 0.5) / m), q = R * f, a = i * GOLD, o = dir(a), c = mix([0.36, 0.38, 0.03], [0.78, 0.42, 0.02], Math.min(1, f * 1.5)), base = dome(q).addScaledVector(o, q), up = axis.clone().addScaledVector(o, f * 0.8).normalize(), h = R * (0.1 + 0.16 * f), w = R * 0.95 / Math.sqrt(m), s1 = up.clone().cross(V(0.2, 0.5, 0.9)).normalize(), s2 = up.clone().cross(s1), tip = base.clone().addScaledVector(up, h), ring = [0, 1, 2, 3].map(k => { const n2 = s1.clone().multiplyScalar(Math.cos(k * TAU / 4)).addScaledVector(s2, Math.sin(k * TAU / 4)); return b.vert(base.clone().addScaledVector(n2, w), n2.clone().add(up).normalize(), 0, 0, c.map(v => v * 0.55), [0, 0, 0, 0.7]); }), top = b.vert(tip, up, 0, 0, c, [0, 0, 0, 0.6]);
    for (let k = 0; k < 4; k++) b.idx.push(ring[k], ring[(k + 1) % 4], top);
  }
  // 꽃받침(총포)
  b.grid([[0.05, -0.2], [0.25, -0.12], [0.24, 0.0]].map(([rr, h]) => Array.from({ length: 9 }, (_, j) => { const o = dir(-j / 8 * TAU); return b.vert(at.clone().addScaledVector(o, size * rr).addScaledVector(axis, size * h), o.clone().addScaledVector(axis, -0.5).normalize(), 0, 0, STEM.map(v => v * (j % 2 ? 0.75 : 1.05)), [0, 0, 0.1, 0.7]); })));
}
export function wildflowers(fine) {
  return Array.from({ length: fine ? 4 : 2 }, (_, v) => { const r = random(97 + v * 41), b = new Builder(), yaw = r() * TAU, stem = arc(V(0, -0.04, 0), yaw, between(r, 0, 0.12), between(r, 0.15, 0.4), 1.04, fine ? 9 : 5);
    const color = t => mix([0.10, 0.075, 0.03], STEM, Math.min(1, t * 3)), axisOf = (pts, face, tilt) => pts.at(-1).clone().sub(pts.at(-2)).normalize().applyAxisAngle(V(Math.sin(face), 0, -Math.cos(face)).normalize(), tilt);
    b.tube(stem, t => 0.0155 - 0.006 * t, fine ? 6 : 4, color, [0, 0, 0.15, 0.6]); flowerHead(b, r, stem.at(-1), axisOf(stem, yaw + 1, [0.35, 0.75, 0.2, 0.55][v]), between(r, 0.35, 0.41), [1, 0.96, 0.8, 1][v], fine);
    if (v % 2 || !fine) { const k = stem[Math.floor(stem.length * 0.55)], y = yaw + 2, side = arc(k, y, 0.7, -0.45, 0.36, 4); b.tube(side, t => 0.009 - 0.002 * t, fine ? 5 : 3, () => STEM, [0, 0, 0.15, 0.6]); flowerHead(b, r, side.at(-1), axisOf(side, y, 0.2), between(r, 0.2, 0.25), v === 1 ? 0.25 : 0.9, fine); } // 곁가지에 봉오리나 작은 꽃
    for (let i = 0; i < (fine ? 7 : 4); i++) { const f = 0.03 + i * 0.105, y = i * GOLD + v, k = stem[Math.min(stem.length - 1, Math.round(f * (stem.length - 1)))], L = 0.34 * (1 - f * 0.75), c = between(r, 0.8, 1.05); card(b, frames(arc(k, y, 0.75 + r() * 0.35, 0.9, L, fine ? 5 : 3), UP), L * 0.47, 2, [470, 610, 850, 1018], t => LEAF.map(q => q * c * (0.5 + 0.5 * Math.min(1, t * 2 + f))), [1, 0, 0.6, 0.55], -0.18); }
    return b.build(); });
}

// ---- 고사리 ----
function frond(b, r, yaw, lean, sag, length, fine, young) {
  const n = 22, bare = 0.3, pts = arc(V(Math.cos(yaw) * 0.012, -0.03, Math.sin(yaw) * 0.012), yaw, lean, sag, length, n, 1.35), F = frames(pts, V(Math.cos(yaw) * -0.9, 0.9, Math.sin(yaw) * -0.9), between(r, -0.35, 0.35));
  const tone = mix([0.72, 0.80, 0.62], [1.12, 1.06, 0.72], young);
  b.tube(fine ? pts : pts.filter((_, i) => i % 4 < 1 || i === n), t => 0.0062 * (1 - t * 0.85), fine ? 6 : 3, t => mix([0.075, 0.04, 0.018], [0.27, 0.29, 0.08], Math.min(1, t * 3.2)), [0, 0, 0.15, 0.5]);
  const pairs = 13;
  for (let i = 0; i < pairs; i++) for (const s of [-1, 1]) {
    const f = i / pairs, t = bare + (1 - bare) * (1 - (1 - f) ** 1.12) + (s > 0 ? 0.008 : 0), x = Math.min(n - 1e-3, t * n), k = Math.floor(x), A = F[k], o = pts[k].clone().lerp(pts[k + 1], x - k), L = length * 0.40 * (1 - f) ** 0.95 * (i ? 1 : 0.93) * between(r, 0.92, 1.05) + 0.012, spread = 1.42 - 0.6 * f + between(r, -0.06, 0.06);
    const dir = A.side.clone().multiplyScalar(s * Math.sin(spread)).addScaledVector(A.d, Math.cos(spread)).addScaledVector(A.face, 0.12).normalize(), seg = fine ? 5 : 3, p = o.clone(), line = [p.clone()], fall = between(r, 0.25, 0.6);
    for (let j = 1; j <= seg; j++) { const q = dir.clone(); q.y -= fall * (j / seg) ** 1.4; p.addScaledVector(q.normalize(), L / seg); line.push(p.clone()); }
    const row = r() < 0.5 ? 0 : 300, y = s > 0 ? [row, row + 300] : [row + 300, row], dim = 0.62 + 0.38 * Math.min(1, f * 2 + 0.25), c = tone.map(v => v * between(r, 0.92, 1.06));
    card(b, frames(line, A.face), L * 0.152, 2, [0, y[0], 1008, y[1]], q => c.map(v => v * (dim + (1 - dim) * q)), [1, 0, 0.75, 0.5], 0.16, true);
  }
}
function fiddlehead(b, r, yaw, h, fine) { // 새순: 곧은 대 끝이 시계태엽처럼 말린다
  const at = V(Math.cos(yaw) * 0.045, -0.02, Math.sin(yaw) * 0.045), out = V(Math.cos(yaw + 1), 0, Math.sin(yaw + 1)), R = h * 0.17, n = fine ? 30 : 14, pts = [];
  for (let i = 0; i < 5; i++) pts.push(at.clone().addScaledVector(UP, h * i / 5).addScaledVector(out, -h * 0.04 * Math.sin(i / 5 * Math.PI)));
  const hub = at.clone().addScaledVector(UP, h).addScaledVector(out, R); for (let i = 0; i <= n; i++) { const t = i / n, a = Math.PI - t * TAU * 1.7, q = R * (1 - t * 0.8); pts.push(hub.clone().addScaledVector(out, Math.cos(a) * q).addScaledVector(UP, Math.sin(a) * q)); }
  const c = t => mix([0.14, 0.075, 0.03], [0.26, 0.30, 0.08], Math.min(1, t * 1.6)); b.tube(pts, t => h * 0.036 * (1 - t * 0.55), fine ? 7 : 4, c, [0, 0, 0.25, 0.65]);
  if (fine) for (let i = 8; i < pts.length - 2; i++) for (const s of [-1, 1]) { const o = pts[i].clone().sub(hub).normalize(), w = out.clone().cross(UP).multiplyScalar(s), p = pts[i].clone().addScaledVector(w, h * 0.02), e = p.clone().addScaledVector(w, h * 0.03).addScaledVector(o, -h * 0.035), d = pts[i + 1].clone().sub(pts[i]).multiplyScalar(0.55), k = [0, 0, 0.5, 0.7]; b.idx.push(b.vert(p.clone().add(d), w, 0, 0, [0.20, 0.16, 0.05], k), b.vert(p.clone().sub(d), w, 0, 0, [0.20, 0.16, 0.05], k), b.vert(e, w, 0, 0, [0.30, 0.36, 0.10], k)); } // 말린 잎조각
}
export function ferns(fine) {
  return Array.from({ length: fine ? 3 : 2 }, (_, v) => { const r = random(211 + v * 53), b = new Builder(), n = [6, 5, 7][v];
    for (let i = 0; i < n; i++) frond(b, r, i / n * TAU + between(r, -0.3, 0.3), between(r, 0.12, 0.4), between(r, 1.0, 1.6), between(r, 0.5, 0.72), fine, r());
    for (let i = 0; i < 2 - v % 2; i++) fiddlehead(b, r, r() * TAU, between(r, 0.16, 0.27), fine); return b.build(); });
}

// ---- 배추잎, 낙엽 (무늬 그림은 tools/look/veg_tex.py) ----
export const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const surface = (b, along, across, f, part) => { b.grid(Array.from({ length: along + 1 }, (_, i) => Array.from({ length: across + 1 }, (_, j) => { const q = f(i / along, j / across * 2 - 1); return b.vert(V(...q.p), UP, ...q.uv, q.c ?? [1, 1, 1], part); }))); const g = b.build(); g.computeVertexNormals(); return g; };
// 배추 잎 두 가지: [벌어진 겉잎, 오므린 속잎]. 밑동이 원점, +y로 자라고 +z가 포기 바깥쪽이다. 굵은 줄기는 두껍고 가장자리는 물결친다
export function cabbageLeaves(fine, seg) { // seg: [길이, 폭] 칸 수. 밭에 심는 작은 배추가 쓴다
  const outline = v => v < 0.64 ? 0.15 + 0.37 * step(0, 0.64, v) ** 0.85 : 0.52 * Math.sqrt(Math.max(0, 1 - ((v - 0.64) / 0.345) ** 2));
  const dome = v => { let y = 0, z = 0; for (let i = 0; i < 30; i++) { const a = 0.62 - 2.45 * step(0.12, 1.02, (i + 0.5) / 30 * v); y += Math.cos(a) * v / 30; z += Math.sin(a) * v / 30; } return [y, z]; }; // 밖으로 부풀었다가 끝이 포기 위를 덮는다
  return [0, 1].map(inner => surface(new Builder(), seg?.[0] ?? (fine ? [24, 16][inner] : 12), seg?.[1] ?? (fine ? [18, 14][inner] : 10), (v, u) => {
    const x = u * Math.max(0.02, outline(v) * 1.05), a = Math.abs(u), s = Math.sign(u), edge = a ** 2.4 * step(0.1, 0.4, v), wave = edge * (0.052 * Math.sin(v * 21 + s * 1.4) + 0.032 * Math.sin(v * 39 + s * 2 + 1)), rib = 0.055 * (1 - v) * Math.max(0, 1 - (x / 0.13) ** 2), lump = 0.013 * Math.sin(x * 19) * Math.sin(v * 17), uv = [px(350 + x / 1.12 * 700), v];
    if (inner) { const R = 0.42, q = x / R, [y, z] = dome(v); return { p: [R * Math.sin(q), y + 0.02 * edge * Math.sin(v * 30), z - R * (1 - Math.cos(q)) * (0.35 + 0.65 * v) + wave * 0.5 + rib + lump], uv, c: [1.35, 1.22, 1.5] }; } // 속은 볕을 덜 받아 노르스름하다
    return { p: [x * (1 - 0.05 * a * Math.sin(v * 21 + s)), v - 0.05 * a * a * Math.cos(v * 21 + s * 1.4) * step(0.3, 0.6, v) - 0.10 * step(0.7, 1, v), 0.34 * v ** 2 + 0.14 * step(0.6, 1, v) - 0.20 * a * a * (1 - v * 0.8) + wave + rib + lump], uv };
  }, [1, 0.35, 0.5, 0.42]));
}
// 감잎, 떡갈잎, 벚잎이 마르며 저마다 다르게 말린다
export function deadLeaves(fine) {
  return Array.from({ length: 6 }, (_, k) => { const r = random(401 + k * 29), kind = k % 3, side = between(r, 0.12, 0.5), long = between(r, 0.1, 0.42) * (k < 4 ? 1 : -1), roll = between(r, -0.35, 0.35), p = r() * 6;
    return surface(new Builder(), fine ? 14 : 6, fine ? 12 : 5, (t, u) => { const y = t * 2 - 1, d = u - roll * y; return { p: [u * 0.8, 0.02 + side * d * d * 0.7 + long * (y * y - (long < 0 ? 1 : 0)) * 0.6 + 0.035 * Math.sin(u * 5 + y * 4 + p) + 0.05 * Math.abs(u) * Math.sin(y * 7 + p), y * -0.85], uv: [px(706 + (u * 0.5 + 0.5) * 316), 1 - px(341 * (kind + 1) - 2 - t * 337)] }; }, [1, 0.55, 0.3, 0.72]); });
}

// ---- 대파 ----
// 밭에 선 대파 사진을 보고 깎았다. 한 자리에 한두 대가 붙어 자란다
// 잎은 줄기 목에서 가늘고 밝은 연두로 나와, 통통한 청록 관으로 부풀었다가 길게 뾰족해진다. 거의 곧게 서고 끝만 누렇게 마른다. 밑동에는 마른 잎집이 늘어진다
// 높이 1이 줄기 자리 높이가 되게 줄여 둔다. uv.y는 흰 줄기 0에서 짙은 잎 1까지의 색 자리다
function leek(b, r, fine) {
  const sides = fine ? 22 : 10, rows = fine ? 20 : 11, n = fine ? 20 : 12, K = [0, 0, 0, 0.4], neck = between(r, 6.0, 7.2), turn = r() * 6, count = 5 + Math.floor(r() * 2.2), fold = r() < 0.55 ? Math.floor(r() * 2) : -1;
  const thick = y => 0.44 + 0.17 * Math.exp(-(((y - 0.2) / 0.5) ** 2)) - 0.05 * step(0.6, 2.4, y) + 0.05 * step(neck - 1, neck, y);
  b.grid(Array.from({ length: rows + 1 }, (_, i) => { const y = (neck + 0.5) * (i / rows) ** 1.25, R = thick(y) * (i ? 1 : 0.6) * (1 - 0.35 * step(neck, neck + 0.5, y)); return Array.from({ length: sides + 1 }, (_, j) => { const a = j / sides * TAU, k = 1 + 0.02 * Math.sin(a * 2 + y); return b.vert(V(Math.sin(a) * R * k, y, Math.cos(a) * R * k), V(Math.sin(a), 0, Math.cos(a)), j / sides, y / neck * 0.47, [1, 1, 1], K); }); }));
  for (let c = 0; c < 2; c++) { const y0 = neck - 0.25 - c * 0.85, tilt = turn + c * 2.4; b.grid([0, 0.4, 0.8, 1].map(t => Array.from({ length: sides + 1 }, (_, j) => { const a = j / sides * TAU, top = 0.30 + 0.22 * Math.cos(a - tilt) + 0.05 * Math.sin(a * 5 + c), y = y0 - 0.35 + (0.35 + top) * t, R = (thick(y) + 0.016 + 0.010 * t * t) * (1 + 0.02 * Math.sin(a * 2 + y)); return b.vert(V(Math.sin(a) * R, y, Math.cos(a) * R), V(Math.sin(a), 0, Math.cos(a)), j / sides, 0.47 - 0.07 * c - 0.09 * t, mix([1, 1, 1], [1.12, 1.06, 1.15], t), K); }))); } // 목을 감싼 얇은 잎집 테두리
  for (let k = 0; k < count; k++) {
    const f = k / (count - 1), y0 = neck - 0.55 + k * 0.13, yaw = turn + k * Math.PI + k * 0.32 + between(r, -0.2, 0.2), L = between(r, 11.0, 14.5) * (1 - 0.24 * f), lean = 0.34 * (1 - f) ** 1.1 + between(r, 0.02, 0.09), sag = between(r, -0.16, 0.20), hug = 0.75 / L, pts = [V(0, y0, 0)], p = V(0, y0, 0);
    for (let i = 1; i <= n; i++) { const t = i / n, a = lean * step(hug * 0.4, hug + 0.08, t) + sag * t * t + (k === fold ? 1.9 * step(0.62, 0.72, t) : 0); p.x += Math.sin(a) * Math.cos(yaw) * L / n; p.z += Math.sin(a) * Math.sin(yaw) * L / n; p.y += Math.cos(a) * L / n; pts.push(p.clone()); }
    const out = t => step(hug * 0.5, hug + 0.07, t), full = 0.30 - 0.06 * f, belly = t => 0.52 + 0.48 * step(hug, 0.42, t), taper = t => Math.max(0.012, 1 - 0.38 * step(0.45, 0.95, t) - 0.62 * t ** 5);
    const from = b.uv.length, dryAt = between(r, 0.86, 0.95), shade = between(r, 0.85, 1.12); // 마르는 자리와 짙기는 잎마다 다르다
    b.tube(pts, t => ((thick(neck) - 0.012 - 0.005 * k) * (1 - out(t)) + full * belly(t) * out(t)) * taper(t) * (k === fold ? 1 - 0.4 * Math.exp(-(((t - 0.67) / 0.04) ** 2)) : 1), fine ? 12 : 7,
      t => mix(mix([1, 1, 1], [0.34 * shade, 0.56 * shade, 0.66 * shade], step(hug * 0.8, hug + 0.24, t)), [2.7, 0.80, 1.3], step(dryAt, dryAt + 0.07, t)), K);
    for (let i = from + 1; i < b.uv.length; i += 2) b.uv[i] = 0.42 + 0.56 * step(hug * 0.7, hug + 0.22, b.uv[i]);
  }
  for (let c = 0; c < 2; c++) b.grid([0, 0.5, 1].map(t => Array.from({ length: sides + 1 }, (_, j) => { const a = j / sides * TAU, top = 0.95 + c * 0.75 + 0.30 * Math.cos(a - turn - c * 2.6) + 0.16 * Math.sin(a * 5 + c * 2) + 0.09 * Math.sin(a * 11 + turn), y = 0.25 + (top - 0.25) * t, R = thick(y) + 0.026 - 0.012 * c + 0.02 * t * t; return b.vert(V(Math.sin(a) * R, y, Math.cos(a) * R), V(Math.sin(a), 0, Math.cos(a)), j / sides, 0.17, mix([0.62, 0.42, 0.20], [1.0, 0.82, 0.48], t * (0.7 + 0.3 * Math.sin(a * 7))), K); }))); // 밑동을 감싼 찢어진 마른 잎집
  for (let k = 0; k < (fine ? 20 : 8); k++) { // 마른 잎집: 밑동에서 벌어져 갈색으로 늘어지고 돌돌 말린다
    const a = turn + k * GOLD, y = between(r, 0.7, 1.9), w = between(r, 0.045, 0.12), L = between(r, 0.7, 1.7), out = V(Math.sin(a), 0, Math.cos(a)), side = V(Math.cos(a), 0, -Math.sin(a)), m = fine ? 12 : 6, tone = mix([0.66, 0.40, 0.11], [1.12, 0.84, 0.30], r()), rows2 = [], p = out.clone().multiplyScalar(thick(y) + 0.01).setY(y);
    for (let i = 0; i <= m; i++) { const t = i / m, ang = 0.25 + 2.72 * step(0, 0.36, t) + 0.28 * Math.sin(t * 7 + k * 2) * t, curl = 0.6 + 1.2 * t, half = w * (1 - 0.88 * t ** 2) * (1 + 0.18 * Math.sin(t * 17 + k)); rows2.push([-1, -0.35, 0.35, 1].map(u => b.vert(p.clone().addScaledVector(side, Math.sin(u * curl) / curl * half * 1.6).addScaledVector(out, -(1 - Math.cos(u * curl)) * half), out.clone().addScaledVector(side, u * 0.7).addScaledVector(UP, 0.3).normalize(), 0.1 * k + u * 0.03, 0.17, tone.map(v => v * (0.75 + 0.25 * Math.abs(u))), K))); p.addScaledVector(out, Math.sin(ang) * L / m).addScaledVector(UP, Math.cos(ang) * L / m); if (p.y < 0.36) p.y = 0.36 + 0.03 * Math.sin(i * 3 + k); }
    b.grid(rows2);
  }
  for (let i = 0; i < (fine ? 18 : 6); i++) { const a = i * GOLD, q = V(Math.sin(a) * 0.5, 0.32, Math.cos(a) * 0.5), pts = [q.clone()]; for (let k = 1; k < 5; k++) pts.push(q.clone().add(V(Math.sin(a + k * 0.12) * k * 0.09, 0.08 * Math.sin(k * 1.2) - 0.08 * k, Math.cos(a + k * 0.12) * k * 0.09))); b.tube(pts, t => 0.022 * (1 - t * 0.8), 4, () => [1.6, 1.5, 1.4], K); } // 수염뿌리
}
export function leeks(fine) {
  return Array.from({ length: 4 }, (_, v) => { const r = random(701 + v * 37), b = new Builder(), mates = [1, 0, 1, 0][v];
    for (let k = 0; k <= mates; k++) { const from = b.pos.length; leek(b, r, fine); const a = v * 1.9 + k * 2.3, d = k ? between(r, 1.15, 1.6) : 0, size = k ? between(r, 0.66, 0.86) : 1, tip = k ? between(r, 0.03, 0.08) : 0; // 곁에 붙은 작은 포기는 바깥으로 살짝 기운다
      for (let i = from; i < b.pos.length; i += 3) { const y = b.pos[i + 1] * size; b.pos[i] = b.pos[i] * size + Math.sin(a) * (d + tip * y); b.pos[i + 1] = y; b.pos[i + 2] = b.pos[i + 2] * size + Math.cos(a) * (d + tip * y); } }
    return b.build().scale(1 / 0.65, 1 / 6.5, 1 / 0.65); });
}

// ---- 나뭇가지 ----
export function twigs(fine) { // 마디마다 굵어지고 조금씩 꺾인다. 곁가지와 겨울눈, 부러진 끝
  return Array.from({ length: 3 }, (_, v) => { const r = random(601 + v * 31), b = new Builder(), n = fine ? 16 : 7, pts = [], K = [0, 0, 0, 0.92]; let p = V(-0.8, 0.035, 0), yaw = 0;
    for (let i = 0; i <= n; i++) { pts.push(p.clone()); if (i % 4 === 3) yaw += between(r, -0.45, 0.45); p = p.clone().add(V(Math.cos(yaw) * 1.6 / n, between(r, -0.012, 0.016), Math.sin(yaw) * 1.6 / n)); }
    const bark = (d, s) => t => { const k = d * (0.8 + 0.35 * Math.sin(t * 61 + s) * Math.sin(t * 23)); return mix([0.17 * k, 0.115 * k, 0.075 * k], [0.24, 0.23, 0.17], 0.35 * step(0.2, 0.9, Math.sin(t * 13 + s))); }, knot = (R, end) => t => R * (1 - t * (1 - end)) * (1 + 0.30 * Math.max(0, Math.cos(t * TAU * 4)) ** 14);
    b.tube(pts, knot(0.046, 0.35), fine ? 8 : 5, bark(1, v), K);
    { const o = b.vert(pts[0], V(-1, 0, 0), 0, 0, [0.52, 0.38, 0.22], K), m = 7, ring = Array.from({ length: m }, (_, j) => b.vert(pts[0].clone().add(V(j % 2 ? -0.03 : 0.004, Math.cos(j / m * TAU) * 0.046, Math.sin(j / m * TAU) * 0.046)), V(-1, 0, 0), 0, 0, [0.42, 0.29, 0.16], K)); ring.forEach((q, j) => b.idx.push(o, q, ring[(j + 1) % m])); } // 부러진 속살
    for (let i = 0; i < 3 + v % 2; i++) { const k = Math.floor(n * (0.3 + i * 0.18)), s = i % 2 ? 1 : -1, side = arc(pts[k], s * between(r, 0.6, 1.0), 1.25, -0.35, between(r, 0.28, 0.62) * (1 - i * 0.12), 6, 1); b.tube(side, knot(0.021, 0.4), fine ? 6 : 4, bark(0.9, i), K); const e = side.at(-1), d = e.clone().sub(side.at(-2)).normalize(); b.tube([e, e.clone().addScaledVector(d, 0.02), e.clone().addScaledVector(d, 0.05)], t => 0.016 * (1 - t) + 0.001, 5, () => [0.26, 0.12, 0.06], K); }
    return b.build(); });
}

// 잎 가장자리의 투명한 값이 화면에 남으면 가벼운 화질에서 뒤의 웹 페이지가 비쳐 하얀 테두리가 된다. 색만 쓰고 투명도는 건드리지 않는다
const KEEP = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
// 재질 하나로 잎맥 무늬, 꽃 색, 비침, 거칠기를 부위마다 다르게 낸다. light: 잎을 뚫고 나오는 빛을 더하는 셰이더 문장
export const NEAR = 'transformed *= smoothstep(1.3, 3.6, distance(cameraPosition.xz, instanceMatrix[3].xz)); // 렌즈 코앞의 밭작물이 차를 가리지 않게 낮춘다\n';
export const CLOSE = { z: 0 }; // 휴대폰: 이보다 먼 잎은 굴곡 무늬를 셈하지 않는다(화면에서 구분되지 않는다). 0이면 모두 셈한다
export function plantMat({ map, normalMap, sway, light, uTime, uFar, fade, soft, wet, gale }) { // soft: 솜털처럼 가장자리를 번지게 그린다
  const near = CLOSE.z ? `if (vViewPosition.z < ${CLOSE.z.toFixed(1)}) ` : '', grass = !map, m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, map: map ?? null, normalMap: normalMap ?? null, alphaTest: grass ? 0 : soft ? 0.03 : 0.42, alphaToCoverage: !grass, ...(grass ? {} : KEEP) });
  m.userData.leaf = true; m.customProgramCacheKey = () => `plant${sway}${grass}${fade}${soft}${wet}${gale}`;
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime; sh.uniforms.uFar = uFar;
    sh.vertexShader = 'attribute vec4 part; varying vec4 vPart; varying vec2 vBlade; uniform float uTime, uFar;\n' + sh.vertexShader
      .replace('#include <color_vertex>', `vPart = part; vBlade = uv; vColor = vec4(color, 1.);
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= mix(vec3(1.), instanceColor.rgb, part.y);
        #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = instanceMatrix[3].xyz; float gust = ${gale ? `${gale.toFixed(2)} * (1. + .55*sin(uTime*2.3 - ip.x*.35 + ip.z*.2) + .35*sin(uTime*5.9 + ip.x*1.7 + ip.z))` : 'sin(uTime*1.6 + ip.x*.5 + ip.z*.4) + .5*sin(uTime*3.7 + ip.x*1.7)'}, bend = ${sway.toFixed(3)} * position.y * position.y;
          transformed.x += gust * bend; transformed.z += .5 * sin(uTime*2.3 + ip.z*1.3 + position.x*5.) * bend; // 잎마다 조금씩 어긋나게 흔들린다
          ${fade === 'near' ? NEAR : fade ? 'float away = distance(cameraPosition.xz, ip.xz); transformed *= smoothstep(uFar, uFar*.7, away) * smoothstep(.7, 1.9, away); // 렌즈 코앞의 풀은 화면을 가리지 않게 낮춘다' : ''}
        #endif`);
    sh.fragmentShader = 'varying vec4 vPart; varying vec2 vBlade;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', grass ? '' : 'vec4 leafTex = texture2D(map, vMapUv); leafTex = mix(vec4(1.), leafTex, vPart.x); diffuseColor *= leafTex;')
      .replace('#include <roughnessmap_fragment>', wet ? 'diffuseColor.rgb *= .88 * (1. + bead * (.55 * dot(bd, vec2(.3, -.8)) - .10)); float roughnessFactor = vPart.w * .6; roughnessFactor = mix(roughnessFactor, .04, bead);' : 'float roughnessFactor = vPart.w;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor *= .6; material.specularColorBlended *= .6; material.specularF90 = .2; // 잎은 비스듬한 햇빛에도 거울처럼 하얗게 타지 않는다')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${light} * vPart.z * mix(vec3(1.), vec3(.8, .91, 2.), vPart.y); // 꽃잎은 제 색 그대로 비친다`)
      .replace('#include <shadowmap_pars_fragment>', THREE.ShaderChunk.shadowmap_pars_fragment.replaceAll('interleavedGradientNoise( gl_FragCoord.xy )', '.3').replaceAll('shadowCoord.z += shadowBias;', `shadowCoord.z += shadowBias * ${grass ? '9.' : '3.5'};`)); // 가는 잎에 점박이 그림자가 생기지 않게 표본을 흩뜨리지 않고, 제 그림자에 줄무늬가 지지 않게 띄운다
    if (soft) sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', 'diffuseColor.a = min(1., diffuseColor.a * 2.1); if (diffuseColor.a < .05) discard;');
    // 풀 잎맥의 굴곡은 기울기를 식으로 구한다. 화면 미분으로 구하면 화소 격자가 보인다
    if (grass) sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float acr = abs(vBlade.x - .5) * 2., seen = 1. - smoothstep(.06, .22, fwidth(vBlade.x)), rib = 1. - smoothstep(.0, .13, acr), vein = .5 + .5*cos(vBlade.x * 75.4);
        diffuseColor.rgb *= 1. + seen * ((vein - .5) * .13 - .10 * acr); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.55 + vec3(.02,.02,.0), rib * .6 * seen * step(.001, vPart.z - .5));`)
      .replace('#include <normal_fragment_maps>', `${near}{ vec3 ax = dFdx(-vViewPosition), ay = dFdy(-vViewPosition); float slope = sign(vBlade.x - .5) * .012 - sin(vBlade.x * 75.4) * .011 * seen; vec3 r1 = cross(ay, normal), r2 = cross(normal, ax); float det = dot(ax, r1); normal = normalize(abs(det) * normal - sign(det) * slope * (dFdx(vBlade.x) * r1 + dFdy(vBlade.x) * r2)); }`);
    else sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `${near}{\n${THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale; mapN = mix(vec3(0., 0., 1.), mapN, vPart.x);')}\n}`);
    if (wet) { // 빗방울이 잎에 구슬로 맺힌다. 잎의 크기와 상관없이 방울 크기는 같다
      sh.vertexShader = 'varying vec2 vDrop;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 q = position; float k = 1.;
        #ifdef USE_INSTANCING
          k = length(instanceMatrix[1].xyz); q += fract(instanceMatrix[3].xyz);
        #endif
        vDrop = (q.xy + q.z * vec2(.37, .61)) * k * ${grass ? '9.' : '6.5'}; }`);
      sh.fragmentShader = 'varying vec2 vDrop;\n' + sh.fragmentShader.replace('#include <logdepthbuf_fragment>', `float bead = 0.; vec2 bd = vec2(0.), bx = dFdx(vDrop), by = dFdy(vDrop); float bseen = 1. - smoothstep(.10, .30, max(length(bx), length(by)));
        if (bseen > 0.) { vec2 g = floor(vDrop); vec3 r = fract(sin(vec3(dot(g, vec2(127.1, 311.7)), dot(g, vec2(269.5, 183.3)), dot(g, vec2(419.2, 371.9)))) * 43758.5453); float rad = .10 + .24 * r.z * r.z; vec2 d = (fract(vDrop) - .5 - (r.xy - .5) * .5) / rad; float l = dot(d, d); if (l < 1. && r.z > .3) { bead = smoothstep(1., .8, l) * bseen; bd = d * bead; } }
        #include <logdepthbuf_fragment>`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', `if (bead > 0.) { vec3 ax = dFdx(-vViewPosition), ay = dFdy(-vViewPosition), r1 = cross(ay, normal), r2 = cross(normal, ax); float det = dot(ax, r1); vec2 sl = -bd * ${grass ? '.10' : '.14'}; normal = normalize(abs(det) * normal - sign(det) * (dot(sl, bx) * r1 + dot(sl, by) * r2)); }
        #include <lights_physical_fragment>`);
    }
  };
  return m;
}

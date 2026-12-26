// 호박밭: 늙은 호박과 풋호박, 덩굴과 덩굴손, 호박잎, 호박꽃, 옥수수. 무늬 그림은 tools/look/gourd_tex.py가 만든다
import * as THREE from 'three';
import { Builder, V, arc, between, card, frames, px, random, step } from './plants.js';

const TAU = Math.PI * 2, GOLD = 2.39996, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const BARE = [0, 0, 0.12, 0.62], finish = b => { const g = b.build(); g.computeVertexNormals(); return g; };

// ---- 호박 ----
// 골의 폭이 제각각이고 한쪽으로 조금 기울었다. green이면 풋호박 껍질(그림의 아래 절반)을 쓴다. 높이 비율은 pickup.js의 pumpkinGeometry와 같아 호박 집의 문과 창이 그대로 맞는다
export function gourd(seed, { ribs = 14, green = false, fine = true, flat = 0.78, depth = 0.15, wild = 1 } = {}) {
  const r = random(seed * 97 + 3), seg = ribs * (fine ? 8 : 4), rings = fine ? 40 : 16, b = new Builder(), lean = r() * TAU, cuts = [0]; for (let i = 0; i < ribs; i++) cuts.push(cuts.at(-1) + 1 + wild * between(r, -0.22, 0.22)); const total = cuts.at(-1);
  const deep = Array.from({ length: ribs }, () => between(r, 0.8, 1.15));
  b.grid(Array.from({ length: rings + 1 }, (_, i) => { const q = i / rings * Math.PI, h = Math.sin(q), y0 = -Math.cos(q); return Array.from({ length: seg + 1 }, (_, j) => {
    const k = Math.floor(j / seg * ribs) % ribs, t = j === seg ? 0 : j / seg * ribs - k, a = (cuts[k] + (cuts[k + 1] - cuts[k]) * t) / total * TAU + (j === seg ? TAU : 0), lobe = Math.sin(Math.PI * t) ** 0.55, d = Math.min(deep[k], deep[(k + (t < 0.5 ? ribs - 1 : 1)) % ribs]);
    const R = h * (1 - depth * d * h * (1 - lobe)) * (1 + 0.035 * wild * Math.cos(a - lean)), y = y0 * flat * (1 + 0.05 * wild * Math.cos(a - lean) * h) - Math.sign(y0) * 0.16 * Math.exp(-h * h * 9) + 0.02 * lobe * h * y0;
    const shade = (0.50 + 0.50 * step(0, 0.75, lobe)) * (0.55 + 0.45 * step(-1, -0.55, y0)) * (1 - 0.35 * Math.exp(-h * h * 14)), v = 0.02 + 0.96 * i / rings;
    return b.vert(V(Math.cos(a) * R, y, -Math.sin(a) * R), V(0, 1, 0), j / seg, (green ? 0 : 0.5) + v * 0.5, [shade, shade, shade], [1, 0, 0, 0]); }); }));
  const g = finish(b), n = g.attributes.normal, w = seg + 1; for (let i = 0; i <= rings; i++) { const p = i * w, q = p + seg, m = V().fromBufferAttribute(n, p).add(V().fromBufferAttribute(n, q)).normalize(); n.setXYZ(p, m.x, m.y, m.z); n.setXYZ(q, m.x, m.y, m.z); } // 이음매
  g.deleteAttribute('part'); return g;
}
// 꼭지: 다섯 모가 나고 비틀리며, 껍질에 붙는 자리가 나팔처럼 벌어진다. 잘린 끝은 코르크처럼 마른다. 원점이 껍질에 닿는 자리
export function gourdStem(seed, fine) {
  const r = random(seed * 53 + 7), b = new Builder(), n = fine ? 14 : 6, m = fine ? 30 : 10, pts = arc(V(0, -0.05, 0), r() * TAU, 0.05, between(r, 0.5, 1.1), 0.52, n, 1.2), twist = between(r, 0.6, 1.5);
  const at = t => (0.082 + 0.17 * Math.exp(-t * 11) + 0.02 * step(0.8, 1, t)), rows = frames(pts).map(({ p, side, face }, i) => { const t = i / n; return Array.from({ length: m + 1 }, (_, j) => { const a = j / m * TAU, ridge = Math.abs(Math.cos(a * 2.5 + twist * t)) ** 0.7, R = at(t) * (0.74 + 0.36 * ridge) * (1 + 0.04 * Math.sin(t * 40 + a * 3)), c = mix(mix([0.34, 0.36, 0.13], [0.52, 0.40, 0.21], step(0.05, 0.8, t + 0.25 * Math.sin(a * 7 + seed))), [0.16, 0.13, 0.05], (1 - ridge) * 0.65); return b.vert(p.clone().addScaledVector(side, Math.cos(a) * R).addScaledVector(face, Math.sin(a) * R), V(0, 1, 0), j / m, t, c, BARE); }); });
  b.grid(rows); const end = pts.at(-1).clone().lerp(pts.at(-2), 0.3), o = b.vert(end, V(0, 1, 0), 0, 0, [0.42, 0.33, 0.20], BARE), rim = rows.at(-1).map(i => b.vert(V(b.pos[i * 3], b.pos[i * 3 + 1], b.pos[i * 3 + 2]), V(0, 1, 0), 0, 0, [0.62, 0.50, 0.32], BARE)); for (let j = 0; j < m; j++) b.idx.push(o, rim[j], rim[j + 1]); // 잘린 자리
  const g = finish(b); g.userData.end = pts.at(-1); return g;
}

// ---- 호박잎 ----
const ANG = [0, 31, 62, 94, 125, 153, 170, 180].map(v => v * Math.PI / 180), LEN = [1, 0.85, 0.95, 0.8, 0.84, 0.66, 0.34, 0.08]; // 잎 윤곽. gourd_tex.py와 같다
const outline = a => { a = Math.abs(a); let k = 0; while (k < 6 && a > ANG[k + 1]) k++; const t = (a - ANG[k]) / (ANG[k + 1] - ANG[k]); return LEN[k] + (LEN[k + 1] - LEN[k]) * t * t * (3 - 2 * t); };
function pad(b, r, at, yaw, tilt, size, fine, dry) { // at: 잎자루가 붙는 자리, yaw: 잎끝이 향하는 쪽, tilt: 잎끝이 처지는 각
  const T = V(Math.cos(yaw) * Math.cos(tilt), -Math.sin(tilt), Math.sin(yaw) * Math.cos(tilt)), S = V(-Math.sin(yaw), 0, Math.cos(yaw)), N = S.clone().cross(T).normalize(); if (N.y < 0) N.negate();
  const A = fine ? 52 : 22, K = fine ? 7 : 3, roll = between(r, -0.12, 0.12), curl = dry ? 0.5 : between(r, 0.10, 0.24), p0 = r() * 6, x0 = dry ? 306 : 0, y0 = dry ? 706 : 0, W = dry ? 314 : 700, tone = dry ? 1 : between(r, 1.55, 1.95);
  b.grid(Array.from({ length: K + 1 }, (_, k) => Array.from({ length: A + 1 }, (_, i) => {
    const a = (i / A * 2 - 1) * Math.PI, f = (k / K) ** 0.85, d = outline(a) * f * 1.02, x = Math.sin(a) * d, y = Math.cos(a) * d, vein = Math.cos(a * 5.8) * 0.5 + 0.5;
    const z = 0.20 * f * f * (1 - f * 0.4) - curl * f ** 3.2 - 0.055 * vein * f + 0.045 * f * f * Math.sin(a * 11 + p0) + 0.03 * f * f * f * Math.sin(a * 23 + p0 * 2) + roll * x; // 가운데는 오목하고 가장자리는 물결치며 처진다
    const c = tone * (0.72 + 0.28 * Math.min(1, f * 2)); return b.vert(at.clone().addScaledVector(S, x * size).addScaledVector(T, y * size).addScaledVector(N, z * size), N, px(x0 + (0.5 + x / 1.76) * W), 1 - px(y0 + (1.08 - y) / 1.76 * W), [c, c, c], [1, 0.8, 0.85, 0.62]); })));
}
// 잎자루까지 한 포기. 잎 반지름이 1, tall은 잎 높이
export const PAD_TALL = [0.75, 1.3, 1.9, 2.6, 3.4];
export function gourdLeaves(fine) {
  return PAD_TALL.map((tall, v) => { const r = random(311 + v * 41), b = new Builder(), yaw = r() * TAU, stalk = arc(V(-Math.cos(yaw) * tall * 0.12, -0.1, -Math.sin(yaw) * tall * 0.12), yaw, 0.02, 0.42, tall + 0.1, fine ? 12 : 5), top = stalk.at(-1);
    b.tube(stalk, t => 0.046 - 0.014 * t, fine ? 9 : 5, t => mix([0.20, 0.27, 0.08], [0.40, 0.47, 0.19], t), [0, 0, 0.35, 0.55]);
    if (fine) for (let i = 0; i < 46; i++) { const t = r(), k = Math.min(stalk.length - 2, Math.floor(t * (stalk.length - 1))), p = stalk[k].clone().lerp(stalk[k + 1], r()), a = r() * TAU, o = V(Math.cos(a), 0.15, Math.sin(a)), s = V(0, 0.006, 0), R = 0.040 - 0.012 * t, c = [0.62, 0.66, 0.44], q = [0, 0, 0.8, 0.6]; b.idx.push(b.vert(p.clone().addScaledVector(o, R).add(s), o, 0.5, 0, c, q), b.vert(p.clone().addScaledVector(o, R).sub(s), o, 0.5, 0, c, q), b.vert(p.clone().addScaledVector(o, R + 0.045), o, 0.5, 0, c, q)); } // 까슬까슬한 털
    pad(b, r, top, yaw, between(r, 0.15, 0.55), 1, fine, v === 0); return finish(b); });
}

// ---- 호박꽃과 덩굴손 ----
export function gourdFlowers(fine) {
  return [1, 0.25].map((open, v) => { const r = random(521 + v * 13), b = new Builder(), yaw = r() * TAU, stalk = arc(V(0, -0.05, 0), yaw, 0.05, 0.35, 0.95, 6), at = stalk.at(-1), n = fine ? 8 : 4;
    b.tube(stalk, () => 0.032, fine ? 7 : 4, t => mix([0.22, 0.30, 0.09], [0.42, 0.50, 0.20], t), [0, 0, 0.3, 0.6]); b.tube([at.clone(), at.clone().add(V(0, 0.07, 0)), at.clone().add(V(0, 0.17, 0))], t => 0.05 + 0.10 * t, fine ? 12 : 6, () => [0.34, 0.44, 0.14], [0, 0, 0.4, 0.6]);
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3, from = at.clone().add(V(Math.cos(a) * 0.06, 0.06, Math.sin(a) * 0.06)); card(b, frames(arc(from, a, 0.22, open * between(r, 1.7, 2.2), 0.78, n, 1.7), V(-Math.cos(a), 0.6, -Math.sin(a))), 0.33 * (0.55 + 0.45 * open), fine ? 6 : 2, [0, 706, 300, 1018], t => { const k = 0.78 + 0.22 * t; return [k, k, k]; }, [1, 0, 0.9, 0.6], 0.35); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, q = at.clone().add(V(Math.cos(a) * 0.12, 0.13, Math.sin(a) * 0.12)); b.tube(arc(q, a, 0.5, 0.7, 0.2, 3), t => 0.012 * (1 - t * 0.9), 4, () => [0.36, 0.46, 0.14], [0, 0, 0.4, 0.6]); }
    if (open > 0.5) b.tube([0, 0.1, 0.22, 0.30].map(y => at.clone().add(V(0, 0.06 + y, 0))), t => 0.036 * (1 - 0.5 * t ** 3), 8, () => [0.86, 0.46, 0.03], [0, 0, 0.2, 0.9]); return finish(b); });
}
// 땅을 기는 덩굴 한 줄기. pts는 땅 위의 점들이고, 마디마다 덩굴손이 용수철처럼 말린다
export function gourdVine(lines, fine) {
  const b = new Builder(), r = random(631), green = [0.27, 0.35, 0.11];
  for (const { pts, nodes } of lines) {
    b.tube(pts, t => 0.082 - 0.035 * t, fine ? 8 : 5, t => mix([0.36, 0.33, 0.14], green, step(0, 0.3, t)).map(v => v * (0.75 + 0.25 * Math.sin(t * 90))), [0, 0, 0.15, 0.6]);
    for (const p of nodes) { if (r() < 0.35) continue; const a = r() * TAU, o = V(Math.cos(a), 0, Math.sin(a)), coil = [], n = fine ? 34 : 14, L = between(r, 0.45, 0.8), turns = between(r, 2.5, 4); // 덩굴손
      for (let i = 0; i <= n; i++) { const t = i / n, c = step(0.35, 0.6, t), q = t * turns * TAU; coil.push(p.clone().addScaledVector(o, L * t).add(V(0, 0.45 * Math.sin(t * 2.2) * L, 0)).add(V(Math.cos(q) * 0.07 * c * (1.2 - t), Math.sin(q) * 0.07 * c * (1.2 - t), Math.sin(a) * 0.02))); } b.tube(coil, t => 0.017 * (1 - t * 0.7), fine ? 5 : 3, () => [0.40, 0.50, 0.18], [0, 0, 0.3, 0.5]); }
  }
  return b.build();
}

// ---- 옥수수 ----
// 키가 1. 마디마다 잎집이 줄기를 감싸고 잎이 좌우로 번갈아 난다. 아래 잎은 말라 처지고, 이삭 끝에는 수염, 꼭대기에는 수꽃이 달린다
export function corns(fine) {
  return Array.from({ length: 3 }, (_, v) => { const r = random(811 + v * 29), b = new Builder(), joints = 11, turn = r() * TAU, R0 = 0.0165, sides = fine ? 14 : 6, per = fine ? 5 : 2, high = i => 0.02 + 0.88 * (i / joints) ** 0.92;
    const rows = [], girth = y => R0 * (1.05 - 0.55 * y), bow = y => V(0.02 * Math.sin(y * 2.4 + v), y, 0.015 * Math.sin(y * 3 + v * 2)), ring = (y, R, c) => rows.push(Array.from({ length: sides + 1 }, (_, j) => { const a = j / sides * TAU, o = V(Math.cos(a), 0, Math.sin(a)); return b.vert(bow(y).addScaledVector(o, R), o, j / sides, y * 8, c, [0, 0, 0.12, 0.5]); }));
    ring(-0.02, girth(0) * 1.1, [0.20, 0.17, 0.08]);
    for (let i = 0; i < joints; i++) { const y0 = high(i), y1 = high(i + 1), dry = Math.max(0, 1 - i / 4), sheath = mix(mix([0.20, 0.29, 0.085], [0.26, 0.35, 0.12], r()), [0.42, 0.33, 0.17], dry * 0.8);
      ring(y0, girth(y0) * 1.10, [0.24, 0.20, 0.09]); for (let k = 0; k <= per; k++) { const t = k / per; ring(y0 + (y1 - y0) * (0.05 + 0.80 * t), girth(y0) * (1.02 + 0.13 * t), sheath.map(q => q * (0.72 + 0.28 * t))); } ring(y0 + (y1 - y0) * 0.87, girth(y1) * 0.98, [0.30, 0.38, 0.12]); } // 잎집 끝에서 줄기가 다시 가늘게 드러난다
    ring(0.93, girth(0.93) * 0.8, [0.42, 0.47, 0.19]); b.grid(rows);
    for (let i = 0; i < 9; i++) { const a = i * GOLD, o = V(Math.cos(a), 0, Math.sin(a)), h = between(r, 0.022, 0.045); b.tube([0, 0.4, 0.8, 1.1].map(t => o.clone().multiplyScalar(girth(0) * (0.9 + 1.5 * t)).setY(h * (1 - t) - 0.004 * t)), () => 0.0028, fine ? 6 : 3, t => mix([0.40, 0.30, 0.16], [0.17, 0.11, 0.06], t), BARE); } // 버팀뿌리
    for (let i = 0; i < joints - 1; i++) { // 잎
      const y0 = high(i) + (high(i + 1) - high(i)) * 0.84, dry = i < 2 || (i === 2 && r() < 0.6), yaw = turn + i * Math.PI + between(r, -0.35, 0.35), f = i / joints, L = between(r, 0.32, 0.42) * (1 - 0.45 * Math.max(0, f - 0.55) / 0.45) * (dry ? 0.85 : 1), n = fine ? 16 : 6, w0 = 0.027 * (dry ? 0.7 : 1), p0 = r() * 6, x0 = dry ? 806 : 704, tone = between(r, 0.88, 1.08);
      const spine = frames(arc(bow(y0).add(V(Math.cos(yaw), 0, Math.sin(yaw)).multiplyScalar(girth(y0) * 0.6)), yaw, dry ? 0.9 : between(r, 0.28, 0.5), dry ? between(r, 2.0, 2.4) : between(r, 1.5, 2.2), L, n, dry ? 0.7 : 1.25), V(-Math.cos(yaw), 0.4, -Math.sin(yaw)), between(r, -0.7, 0.7) * (dry ? 2 : 1));
      b.sheet(spine, fine ? 4 : 2, (t, u) => { const w = w0 * Math.min(1, 0.62 + t * 1.6) * Math.max(0.03, 1 - t ** 2.2) ** 0.85, wave = Math.sin(t * 25 + p0 + u * 1.2) * 0.010 * u * u * Math.sin(Math.PI * Math.min(1, t * 1.15)); return { x: u * w * (dry ? 0.8 : 1), z: Math.abs(u) * w * (dry ? 0.8 : 0.42) * (1 - t * 0.5) + wave, slope: u * 0.35, u: px(x0 + 2 + (u * 0.5 + 0.5) * 92), v: 0.004 + 0.99 * t, c: Array(3).fill(tone * (0.7 + 0.3 * Math.min(1, t * 5))) }; }, [1, dry ? 0.3 : 0.7, dry ? 0.35 : 0.8, dry ? 0.75 : 0.5]); }
    for (let e = 0; e < (v === 1 ? 1 : 2); e++) { // 이삭: 겉껍질 여러 장, 마른 수염
      const i = 4 + e, y0 = high(i) + 0.012, yaw = turn + (i - 1) * Math.PI + 0.25, L = 0.135 - e * 0.02, from = bow(y0).add(V(Math.cos(yaw), 0, Math.sin(yaw)).multiplyScalar(girth(y0))), axis = arc(from, yaw, 0.42, -0.12, L, fine ? 10 : 5, 1), fat = t => 0.0165 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.80)) ** 0.62 + 0.001;
      const core = frames(axis); b.grid(core.map(({ p, side, face }, k) => { const t = k / (axis.length - 1); return Array.from({ length: (fine ? 14 : 7) + 1 }, (_, j) => { const a = j / (fine ? 14 : 7) * TAU, o = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(face, Math.sin(a)), q = Math.abs(((j / (fine ? 14 : 7) * 3 + 0.2) % 1) - 0.5) * 2; return b.vert(p.clone().addScaledVector(o, fat(t) * (1 + 0.07 * q)), o, px(910 + 108 * ((j / (fine ? 14 : 7) * 3) % 1.0001 > 1 ? 1 : Math.abs(((j / (fine ? 14 : 7) * 3) % 2) - 1))), 1 - px(498 - 494 * t), Array(3).fill(0.72 + 0.28 * t - 0.12 * q), [1, 0.4, 0.3, 0.6]); }); }));
      const tip = core.at(-1); for (let k = 0; k < (fine ? 4 : 2); k++) { const a = k * GOLD, o = tip.side.clone().multiplyScalar(Math.cos(a)).addScaledVector(tip.face, Math.sin(a)), at = axis.at(-3).clone().addScaledVector(o, fat(0.8) * 0.9); card(b, frames([0, 1, 2, 3].map(q => at.clone().addScaledVector(tip.d, q * 0.014).addScaledVector(o, q * q * 0.0022)), o), 0.008, 2, [912, 4, 1016, 300], [0.95, 0.9, 0.8], [1, 0.3, 0.6, 0.6], 0.5); } // 벌어진 껍질 끝
      for (let k = 0; k < (fine ? 26 : 7); k++) { const a = k * GOLD, o = tip.side.clone().multiplyScalar(Math.cos(a)).addScaledVector(tip.face, Math.sin(a)), out = Math.atan2(o.z, o.x); b.tube(arc(axis.at(-1).clone().addScaledVector(o, 0.0035).addScaledVector(tip.d, -0.004), out, 0.5 + r() * 0.3, between(r, 1.2, 2.4), between(r, 0.035, 0.062), fine ? 6 : 3, 0.8), t => 0.0009 * (1 - t * 0.5), 3, t => mix([0.55, 0.33, 0.12], [0.20, 0.075, 0.035], t), [0, 0, 0.4, 0.6]); } } // 수염
    for (let i = 0; i < 8; i++) { const a = i * GOLD, at = bow(0.925 + (i ? 0.004 * i : 0.03)); for (const q of fine ? [0, 1] : [0]) { const F = frames(arc(at, a, i ? 0.25 : 0, i ? between(r, 0.5, 1.1) : 0.15, i ? between(r, 0.09, 0.12) : 0.15, 4, 1.2), V(-Math.cos(a), 0.5, -Math.sin(a))); if (q) F.forEach(s => { const e = s.side; s.side = s.face; s.face = e.clone().negate(); }); card(b, F, 0.0125, 1, [908, 506, 1020, 1018], [0.95, 0.92, 0.85], [1, 0.4, 0.5, 0.7]); } } // 수꽃
    return b.build(); });
}

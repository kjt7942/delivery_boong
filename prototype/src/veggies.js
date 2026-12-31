// 배달하는 채소와 과일 12종. 반지름 1인 공 안팎의 크기로 만들고 쓰는 쪽에서 줄인다
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas, surface } from './snail.js';
import { noise } from './track.js';

const { PI, sin, cos, exp, abs, max } = Math, ss = THREE.MathUtils.smoothstep, C = h => new THREE.Color(h), mix = (a, b, t) => a.clone().lerp(b, t);

// 맞닿은 이음매의 법선을 하나로 모아 금이 보이지 않게 한다
function weld(g) {
  const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2000)).join();
  for (let i = 0; i < p.count; i++) { const k = key(i), v = m.get(k) ?? m.set(k, new THREE.Vector3()).get(k); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); }
  for (let i = 0; i < p.count; i++) { const v = m.get(key(i)); const l = v.length() || 1; n.setXYZ(i, v.x / l, v.y / l, v.z / l); }
  return g;
}
// 위에서 아래로 도는 공. shape(각도, 높이각)는 [반지름, 높이, 색]. arc<1이면 속에 묻히는 아랫부분을 뺀다
const ball = (nu, nv, shape, arc = 1) => weld(surface(nu, nv, (u, v) => { const a = v * 2 * PI, [r, y, c] = shape(a, u * PI * arc); return [cos(a) * r, y, sin(a) * r, c, v * 3, u * 1.5]; }));
// 점들을 잇는 꼭지. 골이 지고 끝이 잘린 모양
function stalk(pts, r0, r1, ribs, base, tip, fine) {
  const path = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
  return weld(surface(fine ? 14 : 7, fine ? 30 : max(12, ribs * 3), (u, v) => {
    const a = v * 2 * PI, k = Math.min(1, u / 0.88), q = path.getPoint(k), flare = r0 * exp(-k * 7) * 0.7, r = u > 0.88 ? r1 * (1 - (u - 0.88) / 0.12) : (r0 + (r1 - r0) * k + flare) * (1 + 0.13 * cos(a * ribs));
    q.addScaledVector(X, cos(a) * r).addScaledVector(Z, sin(a) * r); return [q.x, q.y, q.z, u > 0.88 ? tip : mix(base, tip, k * 0.4 + 0.15 * cos(a * ribs) + 0.15), v, u];
  }));
}

function tomato(fine) {
  const red = C(0xd31f0c), deep = C(0xa80f08), sun = C(0xf0641c), green = C(0x3d7d22), pale = C(0x7fae45);
  const top = h => 0.9 * cos(h) - 0.2 * exp(-((h / 0.34) ** 2)); // 꼭지 자리가 살짝 파인다
  const body = ball(fine ? 40 : 20, fine ? 56 : 30, (a, h) => { const lobe = 1 + 0.022 * cos(a * 5 + 0.6) * sin(h) * (0.4 + 0.6 * max(0, cos(h))); return [sin(h) * lobe, top(h) + 0.03 * exp(-(((PI - h) / 0.2) ** 2)), mix(mix(red, sun, 0.75 * exp(-((h / 0.6) ** 2)) + 0.12 * noise(a * 2, h * 3)), deep, 0.5 * ss(h, 1.7, 3))]; });
  const leaves = Array.from({ length: 5 }, (_, i) => surface(fine ? 12 : 7, fine ? 6 : 4, (u, v) => {
    const a = i / 5 * 2 * PI + 0.25 * sin(i * 2.3), long = 0.72 + 0.12 * sin(i * 4.1), h = 0.06 + u * long, w = 0.17 * sin(PI * (0.18 + 0.82 * u) ** 0.8) * (v * 2 - 1), lift = 0.03 + 0.3 * u ** 3.2 + 0.05 * abs(v * 2 - 1), r = sin(h) + 0.02;
    return [cos(a) * r - sin(a) * w, top(h) + lift, sin(a) * r + cos(a) * w, mix(green, pale, 0.55 * (1 - abs(v * 2 - 1)) ** 5 + 0.25 * u), u, v];
  }));
  return { skin: body, rough: mergeGeometries([...leaves, stalk([[0, 0.66, 0], [0.02, 0.86, 0.01], [0.1, 1.04, 0.03], [0.24, 1.14, 0.05]], 0.07, 0.065, 5, green, pale, fine)]), mat: { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }, half: [1, 0.9, 1] };
}

function squash(fine) {
  const N = 9, dark = C(0x1c4a24), mid = C(0x34693a), light = C(0x9db77a), soil = C(0xd29a3c), cork = C(0xb09a62), cut = C(0xe0d2a0);
  const body = ball(fine ? 56 : 28, fine ? 126 : 54, (a, h) => {
    const g = abs(cos(a * N / 2 + 0.12 * sin(h * 3 + a))), rib = 1 - 0.12 * sin(h) * (1 - g ** 0.55), r = sin(h) ** 0.86 * rib, y = 0.76 * cos(h) - 0.24 * exp(-((h / 0.42) ** 2)) + 0.14 * exp(-(((PI - h) / 0.4) ** 2));
    const wob = noise(a * 5, h * 6) - 0.5, stripe = ss(1 - g + wob * 0.18, 0.72, 0.95) * (0.55 + 0.45 * noise(h * 9, a * 3)); // 골을 따라 난 옅은 줄
    return [r, y, mix(mix(mix(dark, mid, noise(a * 9 + 4, h * 7)), light, stripe * 0.75), soil, 0.75 * exp(-(((a - 4.1) / 0.55) ** 2) - (((h - 2.05) / 0.45) ** 2)))]; // 땅에 닿아 노랗게 익은 자리
  });
  return { skin: body, rough: stalk([[0, 0.42, 0], [0, 0.66, 0], [0.04, 0.88, 0.02], [0.13, 1.06, 0.05]], 0.17, 0.14, 5, cork, cut, fine), mat: { roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.35 }, speckle: true, half: [1, 0.76, 1], settle: 0.04 };
}

function pea(fine) {
  const out = C(0x5f9c2c), rim = C(0xa9d062), inn = C(0xc3df86), bean = C(0x86c232), hi = C(0xb4dd5c), green = C(0x3f7d25);
  const L = 1.2, R = x => 0.62 * max(0, 1 - abs(x / L) ** 2.6) ** 0.62 * (1 + 0.05 * cos(x * PI / 0.37)), Y = x => 0.2 * x * x - 0.12; // 콩 자리가 볼록하고 양 끝이 들린 배 모양
  const pod = weld(surface(fine ? 48 : 24, fine ? 32 : 18, (u, v) => {
    const x = -L * cos(u * PI), inner = v > 0.5, k = inner ? (1 - v) * 2 : v * 2, a = (k * 2 - 1) * 1.72, r = R(x) * (inner ? 0.87 : 1), edge = ss(abs(k * 2 - 1), 0.82, 1);
    return [x, Y(x) - cos(a) * r, sin(a) * r * 0.92, inner ? mix(inn, rim, edge) : mix(mix(out, rim, 0.25 * noise(x * 6, a * 5)), rim, edge * 0.8), u, v];
  }));
  const beans = [[-0.7, 0.33], [0, 0.42], [0.7, 0.34]].map(([x, r], i) => ball(fine ? 20 : 8, fine ? 28 : 16, (a, h) => [sin(h) * r, cos(h) * r, mix(bean, hi, 0.5 * max(0, cos(h)) + 0.25 * noise(a + i * 9, h * 2))], fine ? 1 : 0.72).translate(x, Y(x) + 0.05, 0));
  const cap = Array.from({ length: 5 }, (_, i) => surface(fine ? 8 : 4, fine ? 4 : 2, (u, v) => { const a = i / 5 * 2 * PI + 0.3, r = 0.1 + 0.2 * u + 0.05 * u * u, w = 0.1 * sin(PI * (0.2 + 0.8 * u)) * (v * 2 - 1); return [-L - 0.02 + 0.3 * u, Y(L) + cos(a) * r - sin(a) * w, sin(a) * r + cos(a) * w, mix(green, rim, 0.3 * u), u, v]; }));
  const curl = new THREE.CatmullRomCurve3([[1.16, 0.15, 0], [1.26, 0.22, 0], [1.3, 0.32, 0.02]].map(q => new THREE.Vector3(...q)));
  const tail = new THREE.TubeGeometry(curl, fine ? 8 : 5, 0.03, fine ? 6 : 5), col = new Float32Array(tail.attributes.position.count * 3); for (let i = 0; i < col.length; i += 3) rim.toArray(col, i); tail.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return { skin: mergeGeometries([pod, ...beans]), rough: mergeGeometries([...cap, tail, stalk([[-1.12, 0.15, 0], [-1.24, 0.2, 0], [-1.33, 0.3, 0], [-1.36, 0.42, 0.02]], 0.07, 0.06, 4, green, rim, fine)]), mat: { roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.25 }, half: [1.2, 0.66, 0.58], settle: 0.12 };
}

const mesh = (...parts) => mergeGeometries(parts), tone = (a, b, x, z) => mix(a, b, noise(x, z));
// x축으로 누운 길쭉한 몸. keys는 [x, 높이, 반지름]들, tint(길이 0~1, 둘레각)는 색, bump는 둘레 모양
function long(keys, tint, bump = () => 1, nu = 48, nv = 40) {
  const c = new THREE.CatmullRomCurve3(keys.map(([x, y]) => new THREE.Vector3(x, y, 0))), n = keys.length - 1, R = u => { const f = Math.min(u, 0.99999) * n, i = f | 0, t = f - i, k = j => keys[Math.max(0, Math.min(n, j))][2], [a, b, d, e] = [k(i - 1), k(i), k(i + 1), k(i + 2)]; return max(0.001, 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3)); };
  return weld(surface(nu, nv, (s, v) => { const u = 0.5 - 0.5 * cos(PI * s), a = v * 2 * PI, q = c.getPoint(u), t = c.getTangent(u), r = R(u) * Math.sqrt(max(0, 1 - max(0, abs(u * 2 - 1) - 0.72) ** 2 / 0.0784)) * bump(u, a), up = cos(a) * r; return [q.x - t.y * up, q.y + t.x * up, sin(a) * r, tint(u, a), v * 2, u * 2]; }));
}
// 끝에 달린 꼭지잎. at에서 -x쪽이 줄기, 몸을 감싸며 +x로 뻗는다
const calyx = (x, y, r, len, n, a, b, fine, curl = 0) => Array.from({ length: n }, (_, i) => surface(fine ? 10 : 6, fine ? 5 : 3, (u, v) => { const g = i / n * 2 * PI + 0.2, q = v * 2 - 1, w = r * 1.05 * sin(PI / n) * 2 * (1 - u) ** 0.7 * q * 0.62, d = r * (0.35 + 0.72 * Math.min(1, u * 2.2)) + curl * u * u + 0.012; return [x + len * u, y + cos(g) * d - sin(g) * w, sin(g) * d + cos(g) * w, mix(a, b, 0.5 * (1 - abs(q)) ** 3), u, v]; }));
const LEAF = C(0x3f7d25), LIME = C(0xa3c95c), WOOD = C(0x6b4a2a);
const glossy = { roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.12 }, waxy = { roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.3 };

function zucchini(fine) {
  const a = C(0x6fa53a), b = C(0xb8d873), c = C(0x3f7a28);
  return { skin: long([[-1.18, 0.02, 0.25], [-0.7, 0, 0.32], [0, -0.03, 0.38], [0.7, 0, 0.43], [1.2, 0.04, 0.36]], (u, g) => mix(mix(a, b, ss(noise(u * 26, g * 5), 0.45, 0.8) * 0.8), c, 0.55 * max(0, cos(g * 6 + 0.5 * sin(u * 20))) ** 4), (u, g) => 1 + 0.02 * cos(g * 6), fine ? 48 : 24, fine ? 40 : 24),
    rough: stalk([[-1.1, 0.02, 0], [-1.25, 0.05, 0], [-1.4, 0.12, 0.02]], 0.17, 0.13, 5, LIME, C(0xd8dca0), fine), mat: waxy, half: [1.25, 0.41, 0.41], settle: 0.1 };
}
function cucumber(fine) {
  const a = C(0x1f5a22), b = C(0x3f8a34), c = C(0xa8c860), wart = (u, g) => max(0, sin(u * 62 + 3 * sin(g * 4)) * sin(g * 9 + 2 * sin(u * 23))) ** 6;
  return { skin: long([[-1.2, 0.1, 0.24], [-0.75, 0.01, 0.31], [0, -0.05, 0.34], [0.75, 0.01, 0.32], [1.22, 0.12, 0.24]], (u, g) => mix(mix(tone(a, b, u * 14, g * 3), c, 0.75 * ss(u, 0.55, 1) * max(0, cos(g * 5)) ** 3), c, 0.55 * wart(u, g)), (u, g) => 1 + 0.03 * cos(g * 5) + 0.1 * wart(u, g), fine ? 110 : 50, fine ? 72 : 34),
    rough: mesh(stalk([[-1.12, 0.1, 0], [-1.26, 0.15, 0], [-1.36, 0.24, 0.02]], 0.08, 0.06, 5, LEAF, LIME, fine), ...Array.from({ length: 5 }, (_, i) => surface(fine ? 6 : 3, fine ? 4 : 2, (u, v) => { const g = i / 5 * 2 * PI, q = (v * 2 - 1) * 0.07 * sin(PI * (0.25 + 0.75 * u)), d = 0.03 + 0.15 * u; return [1.2 + 0.1 * u, 0.12 + cos(g) * d - sin(g) * q, sin(g) * d + cos(g) * q, mix(C(0xf4c62a), C(0xd88a18), u * 0.6), u, v]; }))), mat: waxy, half: [1.25, 0.36, 0.36], settle: 0.1 };
}
function eggplant(fine) {
  const a = C(0x1c0a2c), b = C(0x3a1650), c = C(0x8a4a96);
  return { skin: long([[-1.02, 0.14, 0.24], [-0.6, 0.06, 0.31], [-0.05, -0.02, 0.4], [0.6, -0.03, 0.5], [1.18, 0.06, 0.42]], (u, g) => mix(tone(a, b, u * 5, g * 2), c, 0.6 * exp(-((u / 0.16) ** 2))), (u, g) => 1 + 0.012 * cos(g * 5), fine ? 48 : 24, fine ? 44 : 25),
    rough: mesh(...calyx(-1.1, 0.15, 0.27, 0.55, 5, C(0x4b7a34), C(0x86a85a), fine), ball(fine ? 10 : 6, fine ? 20 : 12, (g, h) => [sin(h) * 0.2, cos(h) * 0.2, C(0x4b7a34)]).translate(-1.02, 0.15, 0), stalk([[-1.05, 0.15, 0], [-1.24, 0.2, 0], [-1.42, 0.32, 0.03]], 0.09, 0.09, 5, C(0x4b7a34), C(0xa9b878), fine)), mat: { roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06 }, half: [1.25, 0.49, 0.49], settle: 0.08 };
}
function pepper(fine) {
  const a = C(0xd4180c), b = C(0xf04a1e), c = C(0x9a0c08);
  return { skin: long([[-0.92, 0.12, 0.26], [-0.55, 0.06, 0.29], [0, -0.06, 0.26], [0.6, -0.06, 0.18], [1.1, 0.1, 0.08], [1.32, 0.26, 0.02]], (u, g) => mix(tone(a, b, u * 6, g * 2), c, 0.4 * u), (u, g) => 1 + 0.05 * cos(g * 3 + u * 2) + 0.02 * sin(u * 24), fine ? 48 : 26, fine ? 40 : 18),
    rough: mesh(ball(fine ? 12 : 5, fine ? 24 : 15, (g, h) => [sin(h) * 0.25 * (1 + 0.06 * cos(g * 5)), cos(h) * 0.13, mix(LEAF, LIME, 0.3 * cos(h) + 0.2)], fine ? 1 : 0.65).rotateZ(PI / 2).translate(-0.9, 0.13, 0), stalk([[-0.96, 0.13, 0], [-1.15, 0.16, 0], [-1.36, 0.3, 0.03]], 0.06, 0.07, 4, LEAF, LIME, fine)), mat: glossy, half: [1.3, 0.3, 0.29], settle: 0.1 };
}
function radish(fine) {
  const white = C(0xf6f3e6), green = C(0x9cc25a), soil = C(0xd9cfae);
  const leaves = Array.from({ length: 7 }, (_, i) => surface(fine ? 16 : 9, fine ? 6 : 4, (u, v) => { const g = i / 7 * 2 * PI + 0.3, q = v * 2 - 1, L = 0.62 + 0.1 * sin(i * 3), w = (u < 0.35 ? 0.035 : 0.035 + 0.13 * sin(PI * (u - 0.35) / 0.65) * (0.8 + 0.2 * cos(u * 40))) * q, d = 0.07 + 0.42 * u ** 1.5; return [-0.72 - L * u + 0.2 * u * u, cos(g) * d - sin(g) * w + 0.04, sin(g) * d + cos(g) * w, mix(mix(LIME, LEAF, ss(u, 0.2, 0.6)), LIME, 0.5 * (1 - abs(q)) ** 4), u, v]; }));
  return { skin: long([[-0.8, 0.04, 0.34], [-0.45, 0, 0.5], [0.1, -0.02, 0.55], [0.65, 0, 0.42], [1.02, 0.03, 0.14], [1.3, 0.1, 0.02]], (u, g) => mix(mix(white, green, 0.95 * (1 - ss(u, 0.06, 0.36))), soil, 0.35 * ss(noise(u * 30, 2 + sin(g)), 0.62, 0.9)), (u, g) => 1 + 0.01 * sin(u * 60 + sin(g * 2)), fine ? 56 : 28, fine ? 40 : 24),
    rough: mesh(...leaves, stalk([[-0.7, 0.03, 0], [-0.8, 0.04, 0], [-0.9, 0.05, 0]], 0.16, 0.12, 6, LIME, LIME, fine)), mat: { roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.4 }, half: [1.3, 0.55, 0.55], settle: 0.08 };
}
// 속이 꽉 찬 배추: 통 모양으로 겹겹이 오므린 잎. 아래는 넓은 흰 줄기, 위로 갈수록 초록이고 주름지며 끝이 둥글다
function cabbageRings(nu, nv, rings) {
  const rib = C(0xf7f6e6), inner = C(0xf3e884), mid = C(0xa6cc4e), outer = C(0x3f8a2a), deep = C(0x2c6a20);
  const leaf = (g0, r, tall, close, k, half) => surface(nu, nv, (u, v) => {
    const q = v * 2 - 1, w = half * (0.62 + 0.5 * sin(PI * (0.12 + u * 0.7))) * (1 - 0.12 * ss(u, 0.75, 1)), a = g0 + q * w, frill = ss(u, 0.3, 0.9) * (0.3 + 0.7 * q * q);
    const d = r * (0.62 + 0.38 * sin(PI * Math.min(0.5, 0.08 + u * 0.8))) * (1 - close * ss(u, 0.55, 1.02)) + 0.035 * frill * sin(q * 17 + u * 9 + g0 * 5) + 0.022 * ss(u, 0.35, 0.7) * sin(u * 34 + abs(q) * 9) - 0.05 * exp(-((q / 0.3) ** 2)) * u;
    const y = -0.92 + tall * u * (1 - 0.09 * q ** 4 * u) + 0.03 * frill * cos(q * 14 + g0), stem = 1 - ss(abs(q), 0.6 * (1 - u * 1.25), 0.6 * (1 - u * 1.25) + 0.2), vein = exp(-(((abs(q) - ((u * 5 + 0.4 * abs(q)) % 1) * 0.9) / 0.07) ** 2)) * 0.35 * ss(u, 0.2, 0.5);
    const c = mix(mix(inner, mid, ss(k, 0, 1)), mix(outer, deep, noise(q * 6 + g0 * 3, u * 8)), ss(k, 0.4, 2) * ss(u + 0.25 * abs(q), 0.35, 1)); return [cos(a) * d, y, sin(a) * d, mix(mix(c, rib, vein), rib, stem * (1 - 0.6 * u)), u, v];
  });
  const ring = (n, off, ...p) => Array.from({ length: n }, (_, i) => leaf(i / n * 2 * PI + off, ...p));
  return [ball(max(6, nu * 0.6 | 0), nv, (a, h) => [sin(h) * 0.42, cos(h) * 0.72 + 0.08, inner]), ...rings.flatMap(q => ring(...q))];
}
const HEAD = [[4, 0, 0.6, 1.86, 0.86, 0, 1], [4, 0.7, 0.7, 1.84, 0.62, 0.8, 1], [5, 0.3, 0.8, 1.74, 0.42, 1.5, 1], [4, 1.1, 0.88, 1.55, 0.14, 2, 1.12]];
function cabbage(fine) {
  const rings = fine ? cabbageRings(26, 26, HEAD) : [...cabbageRings(8, 8, HEAD.slice(0, 2)), ...cabbageRings(16, 18, HEAD.slice(2)).slice(1)]; // 안쪽 잎은 성기게, 겉잎 주름은 촘촘하게
  return { skin: mesh(...rings), rough: stalk([[0, -0.75, 0], [0, -0.86, 0], [0, -0.95, 0]], 0.2, 0.3, 7, C(0xf7f6e6), C(0xe6dfb8), fine), mat: { roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.45 }, half: [0.9, 0.95, 0.9], settle: 0.04 };
}
// 밭의 배추: 짐칸 배추와 같은 잎을 성기게 만들고, 활짝 벌어진 겉잎을 두른다. 바닥이 0, 키가 약 1
export const fieldCabbage = detail => cabbageRings(detail ? 12 : 6, detail ? 9 : 6, [...(detail ? HEAD.slice(1) : HEAD.slice(2)), [5, 0.2, 0.92, 1.12, -0.38, 1.7, 0.72]]).map(g => g.scale(0.56, 0.56, 0.56).translate(0, 0.5, 0));
// 꿀송이농장의 샤인머스캣: 길쭉한 연두색 알이 아래로 갈수록 좁아지는 송이. 알마다 꽃 진 자리와 뽀얀 분이 있다
function grape(fine) {
  const a = C(0x9cc63a), b = C(0xc6dc5c), sun = C(0xe6e27a), bloom = C(0xe9f2c4), tip = C(0x8a7a3a), beans = []; let n = 0;
  for (const [y, R, k] of [[0.56, 0.36, 5], [0.34, 0.6, 8], [0.06, 0.62, 8], [-0.22, 0.52, 7], [-0.5, 0.36, 5], [-0.76, 0.16, 3], [0.2, 0.22, 3], [-0.3, 0.14, 2]]) for (let i = 0; i < k; i++) {
    const g = (i + (n % 2) * 0.3) / k * 2 * PI + y * 3, r = 0.235 + 0.02 * sin(++n * 2.7), t = noise(n * 1.7, 3), out = R * (1 + 0.05 * sin(n * 5)), core = R < 0.25 && y > -0.6;
    beans.push(ball(fine ? 14 : core ? 5 : 7, fine ? 18 : core ? 8 : 11, (q, h) => [sin(h) * r, -cos(h) * r * 1.24, mix(mix(mix(a, b, t * 0.8 + 0.2 * noise(q * 2, h + n)), mix(sun, bloom, 0.5), 0.45 * ss(noise(q * 1.6 + n, h * 2), 0.45, 0.9)), tip, 0.8 * exp(-((h / 0.16) ** 2)))]).rotateZ(0.5 * R / 0.6).rotateY(-g).translate(cos(g) * out, y, sin(g) * out)); }
  const leaf = surface(fine ? 18 : 8, fine ? 30 : 18, (u, v) => { const g = (v * 2 - 1) * 2.8, r = u * 0.56 * (0.7 + 0.3 * abs(cos(g * 1.25)) ** 0.7 + 0.05 * cos(g * 14)), vein = max(0, cos(g * 2.5)) ** 24; return [-0.28 - cos(g) * r, 0.98 - 0.3 * u * u + 0.05 * sin(g * 5) * u, sin(g) * r - 0.12, mix(mix(LEAF, C(0x5f9c2c), u), LIME, vein * 0.8), u, v]; });
  const T = C(0x8f9a4a); // 농장에서 자른 T자 꼭지
  return { skin: mesh(...beans), rough: mesh(leaf, stalk([[0, 0.4, 0], [0, 0.8, 0], [0.01, 1.02, 0], [0.02, 1.2, 0]], 0.055, 0.06, 4, T, C(0xc9c48a), fine), stalk([[-0.2, 1.18, 0], [0, 1.2, 0], [0.12, 1.2, 0], [0.24, 1.17, 0]], 0.05, 0.05, 4, WOOD, C(0xa88452), fine)), mat: { roughness: 0.24, clearcoat: 0.7, clearcoatRoughness: 0.2 }, half: [0.88, 1.02, 0.88], settle: 0 };
}
// 꼭지와 배꼽이 패인 과일 몸. 꼭지 자리와 반점은 색으로
const pome = (shape, tint, fine) => ball(fine ? 44 : 22, fine ? 60 : 30, (a, h) => { const [r, y] = shape(a, h); return [r, y, tint(a, h)]; });
const twigLeaf = (y, s, fine) => surface(fine ? 12 : 7, fine ? 6 : 4, (u, v) => { const q = v * 2 - 1, w = 0.17 * s * sin(PI * u ** 0.8) * q; return [0.05 + 0.55 * s * u, y + 0.2 * sin(u * 2.4) - 0.05 * abs(q) + 0.05, w + 0.08 * u, mix(LEAF, LIME, 0.6 * (1 - abs(q)) ** 6), u, v]; });
function apple(fine) {
  const red = C(0xc4120f), deep = C(0x8a0a10), gold = C(0xe08a34), pit = C(0xa9a03c);
  return { skin: pome((a, h) => [sin(h) * (1.0 - 0.1 * ss(h, 1.5, 3)) * (1 + 0.025 * cos(a * 5) * ss(h, 1.6, 2.8)), 0.93 * cos(h) - 0.36 * exp(-((h / 0.36) ** 2)) + 0.2 * exp(-(((PI - h) / 0.3) ** 2))], (a, h) => { const streak = ss(noise(a * 13, h * 1.4), 0.35, 0.85); return mix(mix(mix(red, deep, streak * 0.6), gold, 0.5 * ss(noise(a * 1.1 + 5, h * 0.8), 0.6, 0.9) * (0.5 + 0.5 * streak)), pit, 0.9 * exp(-((h / 0.3) ** 2)) + 0.7 * exp(-(((PI - h) / 0.25) ** 2))); }, fine),
    rough: mesh(stalk([[0, 0.5, 0], [0.02, 0.8, 0], [0.09, 1.08, 0.03]], 0.045, 0.06, 4, WOOD, C(0x9a7446), fine), twigLeaf(0.86, 1, fine)), mat: glossy, speckle: true, half: [1, 0.92, 1], settle: 0 };
}
// 둥근 우리 배
function pear(fine) {
  const a = C(0xd9a84a), b = C(0xc48a34), c = C(0xe6c878);
  return { skin: pome((g, h) => [sin(h) * (1 + 0.02 * cos(g * 3 + 1)), 0.9 * cos(h) - 0.24 * exp(-((h / 0.3) ** 2)) + 0.2 * exp(-(((PI - h) / 0.3) ** 2))], (g, h) => mix(mix(tone(a, b, g * 2, h * 2), c, 0.4 * noise(g * 3 + 7, h * 3)), C(0x8a6a34), 0.6 * exp(-((h / 0.25) ** 2)) + 0.6 * exp(-(((PI - h) / 0.25) ** 2))), fine),
    rough: stalk([[0, 0.55, 0], [-0.02, 0.85, 0], [-0.1, 1.18, 0.02], [-0.16, 1.34, 0.03]], 0.05, 0.075, 4, WOOD, C(0xa88452), fine), mat: { roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.5 }, speckle: true, half: [1, 0.88, 1], settle: 0 };
}

const MAKE = { squash, cabbage, tomato, zucchini, eggplant, radish, cucumber, pea, pepper, grape, apple, pear }, made = {};
// 단호박 껍질의 자잘한 점과 거친 결
const dots = () => { const t = canvas(512, 256, (g, w, h) => { g.fillStyle = '#d2d2d2'; g.fillRect(0, 0, w, h); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.6 ? `rgba(255,255,235,${0.3 + r() * 0.6})` : `rgba(70,80,60,${r() * 0.35})`; g.beginPath(); g.ellipse(r() * w, r() * h, 0.6 + r() * 1.7, 0.6 + r() * 1.3, r() * 3, 0, 7); g.fill(); } }); t.colorSpace = THREE.SRGBColorSpace; return t; };
export function buildVeg(kind, r, fine = false) {
  const m = made[fine ? kind + '+' : kind] ??= (() => { const { skin, rough, mat, speckle, half, settle = 0 } = MAKE[kind](fine), map = speckle ? dots() : null, base = { vertexColors: true, side: THREE.DoubleSide };
    return { half, settle, parts: [[skin, new THREE.MeshPhysicalMaterial({ ...base, ...mat, map, bumpMap: map, bumpScale: 0.6 })], [rough, new THREE.MeshStandardMaterial({ ...base, roughness: 0.7 })]] }; })();
  const g = new THREE.Group(); for (const [geo, mat] of m.parts) { const o = new THREE.Mesh(geo, mat); o.scale.setScalar(r); o.castShadow = o.receiveShadow = true; g.add(o); }
  g.userData = { half: m.half.map(v => v * r), roll: new THREE.Quaternion(), settle: m.settle }; return g;
}
const d = new THREE.Vector3(), inv = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
// 납작한 채소는 구르다가도 꼭지나 콩이 위로 오게 스르르 눕는다
export const settle = g => { const { roll, settle: k } = g.userData; if (k) roll.premultiply(inv.identity().slerp(turn.setFromUnitVectors(d.copy(UP).applyQuaternion(roll), UP), k)); };
const turn = new THREE.Quaternion();
// 지금 자세에서 가운데부터 바닥까지의 거리. 둥글지 않은 채소도 바닥에 붙어 구른다
export const sole = (g, q) => { d.set(0, 1, 0).applyQuaternion(inv.copy(q).invert()); const [a, b, c] = g.userData.half; return Math.hypot(d.x * a, d.y * b, d.z * c); };

// 짐칸에 까는 볏짚. 채소를 받쳐 난간 위로 보이게 한다 (그림만 올리고 물리는 그대로)
export const STRAW = 0.2;
const straws = {};
export function strawBed({ hw, hl, y, z }, fine = false) {
  return (straws[fine] ??= (() => {
    let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, dark = C(0x8a6524), gold = C(0xd9b04c), pale = C(0xf0d584), at = [];
    const pad = surface(fine ? 20 : 12, fine ? 20 : 12, (u, v) => { const x = (u * 2 - 1) * hw, w = (v * 2 - 1) * hl; return [x, STRAW - 0.035 + 0.03 * noise(x * 9, w * 9), w, mix(dark, gold, 0.6 * noise(x * 24, w * 7)), u, v]; });
    for (let i = 0, n = fine ? 260 : 140; i < n; i++) { // 납작한 지푸라기 한 올
      const l = 0.07 + r() * 0.12, a = r() * PI, x = (r() * 2 - 1) * (hw - l * abs(cos(a)) - 0.01), w = (r() * 2 - 1) * (hl - l * abs(sin(a)) - 0.01), c = mix(gold, r() < 0.3 ? dark : pale, r()), tilt = (r() - 0.5) * 0.3, lift = STRAW - 0.02 + r() * 0.03;
      at.push(surface(2, 1, (u, v) => { const k = (u * 2 - 1) * l, q = (v - 0.5) * (fine ? 0.013 : 0.016); return [x + cos(a) * k - sin(a) * q, lift + k * tilt + 0.012 * sin(u * PI), w + sin(a) * k + cos(a) * q, c, u, v]; }));
    }
    const m = new THREE.Mesh(mergeGeometries([pad, ...at]), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 })); m.receiveShadow = true; m.position.set(0, y, z); return m;
  })()).clone();
}

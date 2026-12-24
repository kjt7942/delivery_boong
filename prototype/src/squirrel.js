// 도토리와 도토리를 굴리는 다람쥐 모형. 다람쥐는 +x를 보고 서고, 도토리 가운데가 원점이다
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dye, loft, surface } from './snail.js';
import { MOVER_R, noise } from './track.js';

const { PI, sin, cos, exp, abs, max } = Math, ss = THREE.MathUtils.smoothstep, C = h => new THREE.Color(h);
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// 깍정이: 비늘이 기와처럼 겹친 모자. 반지름 1, 아가리가 y=0, 꼭지가 위
export function cupGeometry(nu = 56, nv = 130) {
  const lo = C(0x5a3a1e), hi = C(0xc49a62);
  const bowl = surface(nu, nv, (u, v) => {
    const t = u * PI / 2, row = u * 8, col = v * 26 + (Math.floor(row) % 2) * 0.5, f = row % 1, g = (col % 1) - 0.5, tile = (1 - f) * (1 - 3.2 * g * g) * ss(u, 0, 0.04) * (1 - ss(u, 0.86, 1)), r = 1 + 0.075 * tile, a = -v * 2 * PI;
    return [cos(t) ** 0.8 * cos(a) * r, sin(t) * 0.62 * r - 0.02, cos(t) ** 0.8 * sin(a) * r, lo.clone().lerp(hi, 0.2 + 0.8 * max(0, tile) * (0.75 + 0.25 * noise(row * 3, col * 3))), u, v];
  });
  const under = surface(6, 40, (u, v) => [cos(v * 2 * PI) * (1 - u * 0.4), 0, sin(v * 2 * PI) * (1 - u * 0.4), lo, u, v]); // 아가리 안쪽 테
  return mergeGeometries([bowl, under, dye(new THREE.CylinderGeometry(0.05, 0.09, 0.3, 10).rotateZ(0.2).translate(-0.02, 0.7, 0), 0x6b4a2a)]);
}
// 알맹이: 세로 결이 있는 매끈한 몸과 뾰족한 끝(-y)
export function nutGeometry(nu = 48, nv = 64) {
  const a0 = C(0x8a4a1a), a1 = C(0xc98a3c), tip = C(0x3c2212);
  return surface(nu, nv, (u, v) => { const a = v * 2 * PI, r = u < 0.9 ? 0.95 * (1 - (u / 0.985) ** 3.2) ** 0.5 : 0.95 * (1 - (0.9 / 0.985) ** 3.2) ** 0.5 * (1 - ((u - 0.9) / 0.1) ** 0.7), y = 0.1 - u * 1.95; return [cos(a) * r, y, sin(a) * r, a0.clone().lerp(a1, 0.25 + 0.5 * noise(cos(a) * 9 + 20, sin(a) * 9 + 20) + 0.25 * (1 - u)).lerp(tip, ss(u, 0.86, 0.95)), u, v]; });
}
export const nutMat = () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.18, side: THREE.DoubleSide });
export const cupMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });

// 털: 바탕 곡면에 끝이 가는 가닥을 심는다. way가 1이면 뼈대 방향, -1이면 거꾸로 눕는다
export function fur(geo, count, len, way, lift = 0.45) {
  const P = geo.attributes.position, N = geo.attributes.normal, K = geo.attributes.color, I = geo.index.array, V = i => new THREE.Vector3().fromBufferAttribute(P, i), sum = []; let total = 0;
  for (let t = 0; t < I.length; t += 3) { const a = V(I[t]); total += V(I[t + 1]).sub(a).cross(V(I[t + 2]).sub(a)).length(); sum.push(total); }
  const p = [], n = [], c = [], uv = [], ix = [], q = new THREE.Vector3(), nn = new THREE.Vector3(), k = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const want = rnd() * total; let lo = 0, hi = sum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m] < want) lo = m + 1; else hi = m; }
    const t = lo * 3, id = [I[t], I[t + 1], I[t + 2]], flow = t % 6 ? V(id[2]).sub(V(id[1])) : V(id[2]).sub(V(id[0])); flow.normalize().multiplyScalar(way);
    let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = [1 - u - v, u, v];
    q.set(0, 0, 0); nn.set(0, 0, 0); k.setRGB(0, 0, 0); id.forEach((j, m) => { q.addScaledVector(V(j), w[m]); nn.x += N.getX(j) * w[m]; nn.y += N.getY(j) * w[m]; nn.z += N.getZ(j) * w[m]; k.r += K.getX(j) * w[m]; k.g += K.getY(j) * w[m]; k.b += K.getZ(j) * w[m]; }); nn.normalize();
    const l = len * (0.65 + 0.7 * rnd()), d = flow.addScaledVector(nn, lift).add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.45)).normalize(), side = d.clone().cross(nn).normalize().multiplyScalar(len * 0.1 + 0.004), b = p.length / 3, shade = 0.8 + 0.35 * rnd();
    q.addScaledVector(nn, -0.008);
    for (const [s, h, m] of [[-1, 0, 0.72], [1, 0, 0.72], [-0.8, 0.5, 1], [0.8, 0.5, 1], [0, 1, 1.25]]) { p.push(q.x + side.x * s + d.x * l * h, q.y + side.y * s + d.y * l * h - l * h * h * 0.12, q.z + side.z * s + d.z * l * h); n.push(nn.x, nn.y, nn.z); c.push(k.r * m * shade, k.g * m * shade, k.b * m * shade); uv.push(0, 0); }
    ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3, b + 2, b + 3, b + 4);
  }
  const g = new THREE.BufferGeometry(); g.setIndex(ix); for (const [a, s, d] of [['position', 3, p], ['normal', 3, n], ['color', 3, c], ['uv', 2, uv]]) g.setAttribute(a, new THREE.Float32BufferAttribute(d, s));
  return g;
}

const TAWNY = C(0xb8702e), DARK = C(0x2e1a10), CREAM = C(0xf6e2bd), RUST = C(0xcf8238), GREY = C(0x8f6a45);
const line = (a, at, w) => exp(-(((a - at) / w) ** 2));
const HIP = [-0.1, 0.42], NECK = [0.3, 1.26], TAIL = [-0.3, 0.42], REACH = 1.22; // REACH: 도토리 가운데에서 다람쥐 발끝까지

let kit; function make() {
  const coat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
  coat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }; // 털 뒷면도 몸의 방향으로 빛을 받는다
  const move = (g, x, y) => g.translate(-x, -y, 0);
  // 등에 난 다섯 줄이 다람쥐의 표시다
  const body = loft([[-0.36, 0.4, 0.12, 0.12], [-0.22, 0.47, 0.34, 0.33], [-0.02, 0.68, 0.38, 0.37], [0.14, 0.94, 0.33, 0.3], [0.26, 1.16, 0.25, 0.23], [0.33, 1.34, 0.2, 0.18]], 70, 48, (x, y, z, a) => { const d = abs(a); return TAWNY.clone().lerp(GREY, 0.5 * (1 - ss(d, 0.3, 1.2))).lerp(CREAM, 0.85 * line(d, 0.62, 0.1)).lerp(CREAM, 0.6 * line(d, 0.22, 0.08)).lerp(DARK, 0.92 * max(line(a, 0, 0.09), line(d, 0.42, 0.1), line(d, 0.83, 0.1))).lerp(RUST, 0.6 * line(d, 1.3, 0.25)).lerp(CREAM, ss(d, 1.75, 2.15)); });
  const headSkin = loft([[0.08, 1.42, 0.14, 0.14], [0.22, 1.47, 0.3, 0.29], [0.4, 1.47, 0.34, 0.31], [0.57, 1.41, 0.28, 0.24], [0.71, 1.34, 0.17, 0.15], [0.82, 1.31, 0.1, 0.09]], 60, 48, (x, y, z, a) => { const d = abs(a), f = 1 - ss(x, 0.7, 0.82); return TAWNY.clone().lerp(DARK, 0.45 * line(a, 0, 0.12) * f).lerp(CREAM, 0.95 * f * max(line(d, 0.86, 0.12), line(d, 1.5, 0.13))).lerp(DARK, 0.85 * f * line(d, 1.19, 0.1)).lerp(RUST, 0.7 * line(d, 1.85, 0.16)).lerp(CREAM, ss(d, 2, 2.3)); }, (u, a) => 1 + 0.2 * line(abs(a), 2, 0.55) * line(u, 0.55, 0.2));
  // 눈은 머리 겉면에 광선을 쏘아 붙인다
  const ray = new THREE.Raycaster(), skull = new THREE.Mesh(headSkin, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), eyes = [];
  for (const s of [-1, 1]) {
    ray.set(new THREE.Vector3(0.56, 1.5, s * 2), new THREE.Vector3(0, 0, -s)); const h = ray.intersectObject(skull)[0].point, ball = (r, x, y, z, c, k = 1) => dye(new THREE.SphereGeometry(r, 24, 18).scale(1, k, 0.7).rotateY(s * 0.45).translate(h.x + x, h.y + y, h.z + s * z), c);
    eyes.push(ball(0.1, 0, 0, -0.03, 0xf6e2bd, 0.95), ball(0.088, 0.008, 0, -0.008, 0x120a08, 1.05), ball(0.024, 0.045, 0.036, 0.042, 0xffffff), ball(0.011, 0.005, -0.03, 0.055, 0xffffff));
  }
  const bits = [dye(new THREE.SphereGeometry(0.042, 16, 12).scale(0.8, 0.8, 1.15).translate(0.845, 1.335, 0), 0x3a1a16)];
  for (const s of [-1, 1]) { bits.push(dye(new THREE.CapsuleGeometry(0.015, 0.035, 4, 8).scale(0.7, 1, 1).translate(0.775, 1.2, s * 0.0155), 0xfffaf0)); for (let i = 0; i < 4; i++) bits.push(dye(new THREE.ConeGeometry(0.0045, 0.42, 4).translate(0, 0.21, 0).rotateX(s * (1.35 + i * 0.13)).rotateY(s * (0.15 + i * 0.13)).translate(0.74, 1.31 - i * 0.012, s * 0.09), 0x2a1a12)); }
  const ear = s => { const o = surface(20, 24, (u, v) => { const a = v * 2 * PI, t = u * PI * 0.5, r = sin(t); return [-0.07 * cos(t) + 0.05, 0.15 * r * sin(a) * (1 + 0.2 * sin(a)), 0.115 * r * cos(a), C(0xe7a487).lerp(TAWNY, 0.15 + 0.85 * ss(u, 0.6, 0.95)), u, v]; }); return o.rotateZ(0.2).rotateY(-s * 0.55).rotateX(s * 0.28).translate(0.25, 1.83, s * 0.2); };
  const backEar = s => dye(new THREE.SphereGeometry(1, 20, 14).scale(0.05, 0.158, 0.118), 0xb8702e).rotateZ(0.2).rotateY(-s * 0.55).rotateX(s * 0.28).translate(0.262 - 0.035, 1.842, s * 0.2);
  const head = move(mergeGeometries([headSkin, backEar(-1), backEar(1), ear(-1), ear(1)]), ...NECK);
  const headFur = move(mergeGeometries([fur(headSkin, 5200, 0.06, -1, 0.3), fur(backEar(-1), 260, 0.05, 1), fur(backEar(1), 260, 0.05, 1)]), ...NECK);
  // 팔은 도토리를 짚고 있다
  const arm = s => { const g = loft([[0.12, 1.04, 0.1, 0.1], [0.32, 0.92, 0.1, 0.1], [0.52, 0.85, 0.075, 0.075], [0.7, 0.93, 0.055, 0.055], [0.79, 0.98, 0.06, 0.045]], 24, 16, (x, y, z, a) => TAWNY.clone().lerp(CREAM, ss(abs(a), 1.7, 2.4))); return [g.translate(0, 0, s * 0.25), ...[-1, 0, 1].map(i => dye(new THREE.CapsuleGeometry(0.018, 0.07, 4, 8).rotateZ(-0.75).translate(0.83, 0.995, s * 0.25 + i * 0.036), 0x6b3f2a))]; };
  const leg = loft([[-0.04, 0.16, 0.12, 0.13], [0.06, 0.05, 0.17, 0.2], [0.08, -0.13, 0.13, 0.15], [-0.03, -0.29, 0.07, 0.075], [0.06, -0.365, 0.075, 0.05], [0.26, -0.385, 0.06, 0.032]], 36, 20, (x, y) => TAWNY.clone().lerp(GREY, ss(-y, 0.2, 0.34)));
  const tail = loft([[-0.22, 0.42, 0.06, 0.06], [-0.55, 0.36, 0.11, 0.11], [-0.86, 0.6, 0.16, 0.18], [-0.95, 1.02, 0.19, 0.21], [-0.88, 1.44, 0.19, 0.21], [-1.02, 1.8, 0.15, 0.17], [-1.26, 1.86, 0.06, 0.07]], 70, 24, (x, y, z, a) => { const d = abs(a); return RUST.clone().lerp(DARK, 0.85 * max(line(d, 0.75, 0.22), 0.8 * line(d, 2.3, 0.2))).lerp(CREAM, 0.4 * line(d, 1.5, 0.2)); });
  const arms = [...arm(-1), ...arm(1)];
  return {
    coat, gloss: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.12, clearcoat: 1 }), nutM: nutMat(), cupM: cupMat(), nut: nutGeometry(), cup: cupGeometry(),
    body: mergeGeometries([body, ...arms]), bodyFur: mergeGeometries([fur(body, 6500, 0.085, -1), fur(arms[0], 700, 0.05, 1, 0.3), fur(arms[4], 700, 0.05, 1, 0.3)]), head, headFur, face: move(mergeGeometries([...eyes, ...bits]), ...NECK), leg, legFur: fur(leg, 900, 0.055, 1, 0.3), tailFur: move(fur(tail, 6500, 0.2, 1, 0.75), ...TAIL), tail: move(tail, ...TAIL),
  };
}
const add = (to, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; };

// 긴 축을 길 방향으로 눕혀 동글동글 굴러가는 도토리
export function acorn() {
  kit ??= make(); const g = new THREE.Group(), axis = new THREE.Group(), roll = new THREE.Group(), r = MOVER_R.acorn;
  axis.position.y = r; axis.rotation.set(0.06, 0.32, 0); g.add(axis); axis.add(roll); // 살짝 비껴 놓아 깍정이와 끝이 함께 보인다
  for (const [geo, mat, k] of [[kit.nut, kit.nutM, 0.96], [kit.cup, kit.cupM, 1]]) { const m = add(roll, geo, mat); m.rotation.x = PI / 2; m.scale.setScalar(r * k); m.position.z = r * 0.55; }
  return { g, tick(t, side = t * 0.5) { roll.rotation.z = -side / r; } };
}
export function squirrel() {
  const nut = acorn(), k = kit, g = nut.g, me = new THREE.Group(), pivot = (x, y, z = 0, to = me) => { const o = new THREE.Group(); o.position.set(x, y, z); to.add(o); return o; };
  const hair = [], coat = (to, name) => { add(to, k[name], k.coat); const h = add(to, k[`${name}Fur`], k.coat); h.castShadow = false; hair.push(h); };
  me.position.x = -REACH - 0.02; g.add(me); const trunk = pivot(0, 0); coat(trunk, 'body');
  const head = pivot(...NECK, 0, trunk), tail = pivot(...TAIL, 0, trunk), legs = [-1, 1].map(s => pivot(...HIP, s * 0.25)); coat(head, 'head'); add(head, k.face, k.gloss); coat(tail, 'tail'); for (const l of legs) coat(l, 'leg');
  // p.push: 1이면 밀고, 0이면 쉬면서 차가 오는 쪽을 쳐다본다
  return { g, tick(t, side, p, far = 0) {
    for (const h of hair) h.visible = far < 45; // 멀면 털 가닥은 보이지 않으니 그리지 않는다
    const dir = p?.dir ?? 1, go = side === undefined ? t * 1.2 : side * dir, push = p?.push ?? 1, step = go * 5.2, rest = 1 - push;
    nut.tick(t, go);
    legs[0].rotation.z = sin(step) * 0.55 * push; legs[1].rotation.z = -sin(step) * 0.55 * push; legs.forEach((l, i) => { l.position.y = HIP[1] + max(0, cos(step + i * PI)) * 0.07 * push; });
    trunk.position.y = abs(sin(step)) * 0.045 * push + sin(t * 7) * 0.006 * rest; trunk.rotation.z = -0.07 * push + 0.03 * rest;
    head.rotation.set(0, -dir * rest * (1.05 + 0.12 * sin(t * 2.3)), push * (0.1 + sin(step * 2) * 0.03) + rest * (0.08 + 0.05 * sin(t * 9)));
    tail.rotation.set(sin(t * 3 + step) * 0.07, 0, sin(t * 2.2) * 0.05 + sin(step * 2) * 0.05 * push + rest * 0.12 * max(0, sin(t * 11)));
  } };
}

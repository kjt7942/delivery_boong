// 달팽이 모형: 이어진 한 몸(관 모양 곡면), 발 주름, 감아 도는 껍데기, 졸린 눈. 앞이 +x, 길이 약 2.6
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height } from './track.js';

const { PI, sin, cos, exp, min, max } = Math, ss = THREE.MathUtils.smoothstep, uT = { value: 0 };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const canvas = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };

// (nu+1)×(nv+1) 격자 곡면. at(u, v)는 [x, y, z, 색, 텍스처 u, 텍스처 v]
export function surface(nu, nv, at) {
  const P = [], C = [], U = [], I = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [x, y, z, c, s, t] = at(i / nu, j / nv); P.push(x, y, z); C.push(c.r, c.g, c.b); U.push(s, t); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setIndex(I); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g;
}
// 뼈대 [x, y, 옆 반지름, 위 반지름]을 부드럽게 이은 관. 양 끝은 둥글게 닫는다
export function loft(keys, nu, nv, tint, bend = () => 1) {
  const n = keys.length - 1, K = (u, c) => { const f = min(u, 0.99999) * n, i = f | 0, t = f - i, k = j => keys[max(0, min(n, j))][c], [a, b, d, e] = [k(i - 1), k(i), k(i + 1), k(i + 2)]; return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3); };
  return surface(nu, nv, (s, v) => {
    const u = 0.5 - 0.5 * cos(PI * s), a = (v * 2 - 1) * PI, x = K(u, 0), y = K(u, 1), e = 0.002, tx = K(min(1, u + e), 0) - K(max(0, u - e), 0), ty = K(min(1, u + e), 1) - K(max(0, u - e), 1), l = Math.hypot(tx, ty) || 1;
    const end = min(1, Math.sqrt(max(0, 1 - max(0, (u - 0.88) / 0.12) ** 2))) * min(1, Math.sqrt(u / 0.03)), w = bend(u, a), h = K(u, 3) * cos(a) * end * w, X = x - (ty / l) * h, Y = y + (tx / l) * h, Z = K(u, 2) * sin(a) * end * w;
    return [X, Y, Z, tint(X, Y, Z, a), u * 5, v * 3];
  });
}

// 한 색으로 칠한다
export const dye = (g, c) => { c = new THREE.Color(c); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

const BACK = new THREE.Color(0xa9774a), SIDE = new THREE.Color(0xe3b782), PALE = new THREE.Color(0xf8e3bd), PINK = new THREE.Color(0xf08a78);
const bodyTint = (x, y, z, a) => new THREE.Color().copy(SIDE).lerp(BACK, ss(cos(a), 0.1, 1) * (1 - 0.6 * ss(x, 0.8, 1.3))).lerp(PALE, ss(-cos(a), 0.1, 0.9) * 0.8).lerp(PINK, 0.75 * exp(-((x - 1.33) ** 2 + (y - 0.76) ** 2) / 0.009) * ss(Math.abs(z), 0.08, 0.2));
const TURNS = 3.6, R = 0.53, W = 0.55;
function shellGeo() {
  const pale = new THREE.Color(0xffffff);
  const cap = new THREE.SphereGeometry(1, 24, 16), uv = cap.attributes.uv; cap.scale(0.1, 0.1, 0.425); cap.setAttribute('color', new THREE.BufferAttribute(new Float32Array(uv.count * 3).fill(1), 3)); for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.97, 0.05); // 소용돌이 한가운데를 메운다
  return mergeGeometries([cap, surface(300, 40, (s, v) => {
    const th = s ** 0.9 * TURNS, a = v * 2 * PI, r = R * W ** th, k = 0.5, lip = 1 + 0.13 * exp(-((th / 0.035) ** 2)), p = -PI * 0.36 - th * 2 * PI;
    const rib = 1 + 0.012 * sin(th * 95) * ss(th, 0.05, 0.3) * (1 - ss(th, 0.8, 1.6)), rho = r + cos(a) * r * k * lip * rib, dome = 0.43 - 0.13 * (r / R) ** 0.8;
    return [cos(p) * rho, sin(p) * rho, sin(a) * dome * lip * rib, pale, th / TURNS, v];
  })]);
}
// 껍데기 무늬: 가로는 감긴 방향, 세로는 관 둘레(0은 바깥, 0.25와 0.75는 옆면)
const SHELLS = [['#f2c47c', '#8a3f1c', '#c9763a'], ['#f3d3a6', '#7a3b34', '#c77a62'], ['#ecd08a', '#5f5426', '#a88c3e']];
const shellMap = ([base, dark, mid]) => { const t = canvas(2048, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { g.globalAlpha = 0.05 + rnd() * 0.16; g.fillStyle = rnd() < 0.6 ? mid : '#fff3d6'; g.fillRect(rnd() * w, 0, 2 + rnd() * 16, h); }
  // 띠: 붓으로 그은 듯 굵기가 흔들린다
  for (const [v, b, al] of [[0, 9, 0.85], [0.11, 4, 0.6], [0.235, 11, 0.9], [0.31, 3.5, 0.6]]) for (const q of [v, 1 - v]) { g.fillStyle = dark; for (let x = 0; x < w; x += 2) { const y = q * h + sin(x * 0.021) * 1.6, d = b * (0.8 + 0.25 * sin(x * 0.05 + v * 30) + 0.2 * rnd()); g.globalAlpha = al * (0.75 + 0.25 * sin(x * 0.13)); g.fillRect(x, y - d, 2, d * 2); } }
  for (let i = 0; i < 420; i++) { g.globalAlpha = 0.08 + rnd() * 0.2; g.fillStyle = rnd() < 0.65 ? '#5a2c14' : '#fff0cf'; g.fillRect(rnd() * w, 0, 1, h); }
  // 이음새 그늘과 밝은 입술
  g.globalAlpha = 1; for (const [y0, y1] of [[0.27, 0.42], [0.73, 0.58]]) { const l = g.createLinearGradient(0, y0 * h, 0, y1 * h); l.addColorStop(0, 'rgba(60,22,8,0)'); l.addColorStop(1, 'rgba(60,22,8,.75)'); g.fillStyle = l; g.fillRect(0, min(y0, y1) * h, w, 0.15 * h); }
  const x1 = w / TURNS; for (const [y0, y1] of [[0.13, 0.2], [0.87, 0.8]]) { const l = g.createLinearGradient(0, y0 * h, 0, y1 * h); l.addColorStop(0, 'rgba(60,22,8,.6)'); l.addColorStop(1, 'rgba(60,22,8,0)'); g.fillStyle = l; g.fillRect(x1, min(y0, y1) * h, w, 0.07 * h); }
  const l = g.createLinearGradient(0, 0, 46, 0); l.addColorStop(0, '#fff4dc'); l.addColorStop(0.5, '#fbe3bb'); l.addColorStop(1, 'rgba(251,227,187,0)'); g.fillStyle = l; g.fillRect(0, 0, 46, h);
}); t.colorSpace = THREE.SRGBColorSpace; return t; };

const PULL = [0.46, 0.3]; // 움츠릴 때 머리가 뒤로, 아래로 가는 거리
let kit; function make() {
  const grain = canvas(256, 256, (g, w) => { g.fillStyle = '#555'; g.fillRect(0, 0, w, w); for (let i = 0; i < 900; i++) { const x = rnd() * w, y = rnd() * w, r = 5 + rnd() * 6; for (const X of [x, x - w, x + w]) for (const Y of [y, y - w, y + w]) { if (X < -r || X > w + r || Y < -r || Y > w + r) continue; const l = g.createRadialGradient(X, Y, 0, X, Y, r); l.addColorStop(0, '#e8e8e8'); l.addColorStop(0.7, '#999'); l.addColorStop(1, '#2a2a2a'); g.fillStyle = l; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); } } });
  const lines = canvas(2048, 4, (g, w) => { g.fillStyle = '#999'; g.fillRect(0, 0, w, 4); for (let i = 0; i < 600; i++) { g.globalAlpha = 0.35; g.fillStyle = rnd() < 0.5 ? '#222' : '#fff'; g.fillRect(rnd() * w, 0, 1 + rnd() * 3, 4); } });
  const skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.3, bumpMap: grain, bumpScale: 0.6 });
  // 기는 동안 발 가장자리가 물결치고 목이 천천히 늘었다 준다 (머리에 붙은 눈은 tick에서 같은 식으로 움직인다)
  // 부딪히면(uIn) 머리와 목은 껍데기 쪽으로 낮게 끌려가고 꼬리도 짧아진다
  const move = uIn => s => { s.uniforms.uT = uT; s.uniforms.uIn = uIn; s.vertexShader = 'uniform float uT, uIn;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float neck = smoothstep(.6, 1.25, position.x); transformed.xy += neck * vec2(sin(uT * 1.7) * .05, sin(uT * 1.1) * .035);
    transformed.z *= 1. + .07 * sin(position.x * 9. - uT * 5.) * (1. - smoothstep(.05, .2, position.y));
    transformed.x += uIn * ((1. - smoothstep(-1.3, -.5, position.x)) * .42 - smoothstep(.1, .95, position.x) * ${PULL[0]}); transformed.y -= uIn * smoothstep(.1, .95, position.x) * smoothstep(.12, .62, position.y) * ${PULL[1]};`); };
  const hide = () => { const uIn = { value: 0 }, m = skin.clone(), depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = depth.onBeforeCompile = move(uIn); return { uIn, m, depth }; }; // 달팽이마다 따로 움츠린다. 그림자도 함께
  const flat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3 }), glossy = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.12, clearcoat: 1 });
  const body = loft([[-1.32, 0.05, 0.03, 0.02], [-0.95, 0.1, 0.13, 0.09], [-0.5, 0.18, 0.25, 0.19], [0, 0.26, 0.3, 0.27], [0.45, 0.27, 0.28, 0.25], [0.82, 0.36, 0.22, 0.22], [1.0, 0.6, 0.2, 0.2], [1.16, 0.84, 0.28, 0.26], [1.46, 0.86, 0.26, 0.23]], 90, 32, bodyTint, (u, a) => 1 - 0.32 * max(0, -cos(a)) * exp(-(((u - 0.84) / 0.09) ** 2)));
  const sole = loft([[-1.42, 0.03, 0.03, 0.02], [-1.0, 0.05, 0.2, 0.05], [-0.4, 0.06, 0.36, 0.07], [0.3, 0.06, 0.39, 0.075], [0.8, 0.06, 0.34, 0.07], [1.06, 0.06, 0.26, 0.06]], 90, 24, (x, y, z, a) => new THREE.Color().copy(PALE).lerp(SIDE, ss(cos(a), 0.2, 1)), (u, a) => 1 + 0.035 * sin(u * 75) * Math.abs(sin(a)));
  const stalk = side => { const c = new THREE.CatmullRomCurve3([[0, -0.1, 0], [0.03, 0.14, 0.03 * side], [0.07, 0.32, 0.08 * side], [0.13, 0.46, 0.13 * side]].map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, 20, 1, 14), p = g.attributes.position, o = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const t = ((i / 15) | 0) / 20, r = 0.036 + 0.085 * (1 - t) ** 4 + 0.012 * ss(t, 0.8, 1); c.getPointAt(t, o); p.setXYZ(i, o.x + (p.getX(i) - o.x) * r, o.y + (p.getY(i) - o.y) * r, o.z + (p.getZ(i) - o.z) * r); } g.computeVertexNormals(); return dye(g, 0xd9a970); };
  const eye = mergeGeometries([dye(new THREE.SphereGeometry(0.125, 28, 20), 0xfffbf2), dye(new THREE.SphereGeometry(0.128, 24, 10, 0, 7, 0, 0.72).rotateZ(-PI / 2), 0x6b3a1c), dye(new THREE.SphereGeometry(0.1305, 24, 8, 0, 7, 0, 0.52).rotateZ(-PI / 2), 0x140c08), dye(new THREE.SphereGeometry(0.028, 12, 8).translate(0.096, 0.05, 0.026), 0xffffff), dye(new THREE.SphereGeometry(0.013, 10, 6).translate(0.116, -0.024, -0.028), 0xffffff)]);
  const lid = dye(new THREE.SphereGeometry(0.139, 28, 12, 0, 7, 0, PI / 2), 0xc9935c);
  // 입은 머리 겉면에 광선을 쏘아 딱 붙인다
  const ray = new THREE.Raycaster(), face = new THREE.Mesh(body, new THREE.MeshBasicMaterial()), lip = [];
  for (let i = -6; i <= 6; i++) { const z = i * 0.02; ray.set(new THREE.Vector3(3, 0.755 + 4.2 * z * z, z), new THREE.Vector3(-1, 0, 0)); const h = ray.intersectObject(face)[0]; if (h) lip.push(h.point); }
  const smile = dye(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lip), 28, 0.011, 8), 0x7a3426);
  return { hide, flat, glossy, body, sole, eye, lid, stalk: [stalk(-1), stalk(1)], smile, shell: shellGeo(), shells: SHELLS.map(c => new THREE.MeshPhysicalMaterial({ map: shellMap(c), bumpMap: lines, bumpScale: 1.2, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.18, side: THREE.DoubleSide })) };
}

let count = 0;
export function snail() {
  kit ??= make(); const k = kit, root = new THREE.Group(), g = new THREE.Group(), n = count++, add = (to, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  g.scale.setScalar(0.9); root.add(g); // 부딪힘 반지름 0.85에 맞춘 크기
  const { uIn, m: skin, depth } = k.hide(); for (const geo of [k.body, k.sole]) add(g, geo, skin).customDepthMaterial = depth;
  const shell = add(g, k.shell, k.shells[n % 3]); shell.position.set(-0.24, 0.9, 0);
  const head = new THREE.Group(); g.add(head); add(head, k.smile, k.flat);
  const eyes = [-1, 1].map((s, i) => { const o = new THREE.Group(); o.position.set(1.2, 1.0, s * 0.11); head.add(o); const st = add(o, k.stalk[i], k.flat), e = add(o, k.eye, k.glossy); e.position.set(0.15, 0.53, s * 0.145); e.rotation.y = -s * 0.22; return { o, st, e, s, lid: add(e, k.lid, k.flat) }; });
  return { g: root, tick(t, _side, p, _near, hit = 99) { // hit: 차에 부딪힌 뒤 지난 시간(초)
    // 움찔 들어갔다가, 몸이 먼저 천천히 나오고 눈은 한 박자 늦게 빼꼼 나온다
    const shy = ss(hit, -0.02, 0.16) * (1 - ss(hit, 1.1, 2.6)), peek = ss(hit, -0.02, 0.1) * (1 - ss(hit, 1.5, 3.2)), shake = hit < 0.7 ? sin(hit * 38) * exp(-hit * 6) * 0.09 : 0; uIn.value = shy;
    if (p) { const c = cos(root.rotation.y), q = sin(root.rotation.y), at = (f, s) => height(p.x + f * c + s * q, p.z - f * q + s * c), a = at(1, 0), b = at(-1, 0); g.rotation.set(-0.8 * Math.atan((at(0, 0.35) - at(0, -0.35)) / 0.7), 0, Math.atan((a - b) / 2)); g.position.y = max(-0.03, min(0.12, (a + b - 2 * at(0, 0)) / 3)); } // 땅의 기울기를 따라 눕는다
    uT.value = t; head.position.set(sin(t * 1.7) * 0.05 - shy * PULL[0], sin(t * 1.1) * 0.035 - shy * PULL[1], 0); shell.position.y = 0.9 - shy * 0.07; shell.rotation.z = 0.06 + sin(t * 1.7 - 0.6) * 0.035 + shake; shell.rotation.x = sin(t * 0.9) * 0.03 + shake * 0.6;
    const b = (t + n * 1.3) % 4.2, blink = b < 0.3 ? sin((b / 0.3) * PI) : 0;
    for (const { o, st, e, s, lid } of eyes) { st.scale.set(1 + peek * 0.25, 1 - peek * 0.74, 1 + peek * 0.25); e.position.set(0.15 - peek * 0.07, 0.53 - peek * 0.42, s * (0.145 - peek * 0.02)); e.scale.setScalar(1 - peek * 0.22); o.rotation.set(s * 0.06 * sin(t * 1.4 + s), 0, sin(t * 1.2 + s * 0.8 + n) * 0.1); e.rotation.z = -o.rotation.z; lid.rotation.z = 0.75 - max(blink, min(1, peek * 1.15)) * 1.9; }
  } };
}

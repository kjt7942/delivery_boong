// 실사 화질의 논과 끊어진 다리: 흙을 바른 논둑, 줄 맞춰 낸 모, 모판, 개구리밥, 판자 발판과 부러진 널. 자리는 track.js가 정한다
import * as THREE from 'three';
import { DEPTH } from './winter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boardMat, bridgeBoard, planks, rope, ropeKnot, ropeMat } from './crafts.js';
import { dragonflies } from './dragonfly.js';
import { farmPaint, farmWood, timber } from './farmyard.js';
import { step, wildflowers } from './plants.js';
import { duckweed, rice, tray } from './rice.js';
import { birdTape, scarecrows } from './scarecrow.js';
import { snowmen } from './snowman.js';
import { strawField } from './straw.js';
import { RAMP, STAGE, base, canalWater, deck, ground, height, leveeOff, noise, pathDx, pathX, pathYaw } from './track.js';
import { deckWood, instanced, plant, quality, treadable, turf } from './world.js';
import { tex } from './tex.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
const mat4 = (x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz)).clone();
const at = (s, side) => { const n = Math.hypot(1, pathDx(s)); return [pathX(s) + side / n, -s + side * pathDx(s) / n]; };
const V = (...a) => new THREE.Vector3(...a);

// 논둑의 겉면. a: 0 길 가운데, 1 어깨, 3 논바닥. dir: 왼쪽 -1, 오른쪽 1
function face(c, s, a, dir) {
  const mid = leveeOff(s), top = deck(...at(s, mid)) ?? base(s), drop = top - base(s) + 1.25, n = noise(s * 1.1, dir * a * 2 + 9), m = noise(s * 0.37, dir * 5 + a * 0.6), w = c.half + 0.12;
  let out, y;
  if (a <= 1) { out = a * (w + 0.10 * (m - 0.5) * a); y = top + 0.015 - 0.035 * Math.exp(-(((out - 0.46) / 0.15) ** 2)) + 0.02 * step(0.25, 0, a) - 0.07 * step(0.75, 1, a) + 0.022 * (noise(s * 3.1, dir * out * 4) - 0.5); }
  else { const t = (a - 1) / 2; out = w + 0.10 * (m - 0.5) + t * (0.5 + drop * 0.62) + 0.30 * (m - 0.5) * Math.sin(Math.PI * t); y = top - 0.055 - (drop - 0.055) * t ** 1.12 + 0.10 * (n - 0.5) * Math.sin(Math.PI * t); }
  const [x, z] = at(s, mid + dir * out); return [x, y, z, out];
}
function bank(c, fine) {
  const L = c.b - c.a + 0.8, rows = Math.ceil(L / (fine ? 0.24 : 0.5)), half = [0, 0.18, 0.33, 0.45, 0.6, 0.76, 0.88, 1, 1.12, 1.28, 1.46, 1.66, 1.88, 2.12, 2.4, 2.7, 3].filter((_, i) => fine || i % 2 === 0), cut = [...half.slice(1).reverse().map(a => [a, -1]), ...half.map(a => [a, 1])], W = cut.length, pos = [], uv = [], skin = [], idx = [], wl = canalWater(c);
  for (let i = 0; i <= rows; i++) { const s = c.a - 0.4 + L * i / rows; for (const [a, dir] of cut) {
    const [x, y, z, out] = face(c, s, a, dir), n = noise(x * 0.9, z * 0.9), above = y - wl; pos.push(x, y, z); uv.push(dir * out * 0.16 + (a > 1 ? (a - 1) * 0.09 * dir : 0), s * 0.16);
    const green = a <= 1 ? Math.max(step(0.70, 0.98, a + 0.18 * (n - 0.5)), 0.55 * step(0.2, 0, a) * step(0.35, 0.7, n)) : step(0.16, 0.62, above + 0.4 * (n - 0.5)); // 가운데와 어깨에는 밟히지 않은 풀, 물가 쪽은 흙을 바른 자리
    skin.push(green, a > 1 ? step(0.50, 0.04, above + 0.25 * (n - 0.5)) : 0, Math.exp(-(((out - 0.46) / 0.17) ** 2)) * (a <= 1 ? 1 : 0));
  } if (i < rows) for (let j = 0; j < W - 1; j++) { const q = i * W + j; idx.push(q, q + 1, q + W, q + 1, q + W + 1, q + W); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skin', new THREE.Float32BufferAttribute(skin, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function bankMat(faded, wet) { // 다져진 흙, 어깨의 이끼와 풀, 손으로 매끈하게 바른 젖은 진흙
  const m = new THREE.MeshStandardMaterial({ map: tex('forest_ground_04_Diffuse.webp', true), normalMap: tex('forest_ground_04_nor_gl.webp'), normalScale: new THREE.Vector2(1.5, 1.5), roughness: 0.95, side: THREE.DoubleSide }), mud = { value: tex('forest_ground_06_Diffuse.webp', true) }, moss = { value: tex('mossy_rock_Diffuse.webp', true) };
  m.onBeforeCompile = sh => { sh.uniforms.tMud = mud; sh.uniforms.tMoss = moss;
    sh.vertexShader = 'attribute vec3 skin; varying vec3 vSkin;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSkin = skin;');
    sh.fragmentShader = 'uniform sampler2D tMud, tMoss; varying vec3 vSkin;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float br = dot(diffuseColor.rgb, vec3(.6))*2., grain = texture2D(map, vMapUv*5.3).g*1.9, big = texture2D(tMud, vMapUv*.31).r*1.9;
      vec3 soil = diffuseColor.rgb*vec3(1.5,1.2,.95)*(.62+.42*grain), slick = texture2D(tMud, vMapUv*vec2(.9,1.5)).rgb*vec3(.86,.66,.48), sod = texture2D(tMoss, vMapUv*1.9).rgb*mix(${faded ? 'vec3(.80,.80,.28), vec3(1.35,.96,.46)' : 'vec3(.60,.84,.25), vec3(.95,.92,.36)'}, smoothstep(.35,.75,big));
      float kWet = smoothstep(.15,.75, vSkin.y + (br-.5)*.25), kSod = smoothstep(.30,.72, vSkin.x + (br-.5)*.45);
      soil *= 1.-.20*vSkin.z; vec3 g = mix(mix(soil, sod, kSod), slick*(1.-.38*kWet), max(kWet, smoothstep(.0,.35,vSkin.y)*.8));
      diffuseColor.rgb = g*(.84+.30*big*.6)${wet ? '*.76' : ''};`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .42, kWet*.8) - .08*vSkin.z;' + (wet ? ' roughnessFactor = mix(roughnessFactor*.74, .22, vSkin.z*smoothstep(.62,.35,br)*.8);' : ''))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= mix(1., .10, kWet);'); };
  return m;
}

// 논바닥의 큰 눈사람 자리. 눈이 많은 코스일수록 크다(theme.giant). near: 그 곁의 등불 자리
export function giantAt({ giant: k }, near = 0) {
  const c = STAGE.canals.find(q => q.levee && !q.high), s = c.a + 0.47 * (c.b - c.a) - near, [x, z] = at(s, leveeOff(s) - 3 - (near ? 0.55 : 1.3) * k); return { x, y: canalWater(c) - 0.06, z, r: pathYaw(s) + 0.5, k };
}
export function finePaddies(scene, phone, theme) {
  const list = STAGE.canals.filter(c => c.levee); if (!list.length) return () => {};
  const { FINE, AUTUMN, WET } = quality(), cold = STAGE.frozen, kind = cold ? 'stub' : ['autumn', 'dusk'].includes(STAGE.theme) ? 'ripe' : theme.seedling ? 'seed' : 'green', dirt = treadable(bankMat(AUTUMN || cold, WET)), hills = [], sod = [], buds = [], weed = [], trays = [], homes = [], banks = [], crows = [], tapes = [], stakes = [], bales = [], stooks = [], giants = [];
  if (cold) dirt.userData.snow = DEPTH.k ? 'smoothstep(.15,.5,sUp)*(1.-.10*vSkin.z)' : 'smoothstep(.35,.8,sUp)*(.66-.24*vSkin.z-.42*smoothstep(.02,.16,-dent))'; // 겨울 논: 베고 남은 그루터기만 얼음 위로 나온다
  for (const c of list) {
    const bed = new THREE.Mesh(bank(c, FINE), dirt); bed.castShadow = bed.receiveShadow = true; bed.userData.still = true; scene.add(bed); banks.push([bed, c]);
    const y = canalWater(c), beds = kind !== 'seed' ? [] : [[c.a + 3, 1], [c.b - 4.2, -1]].flatMap(([q, dir]) => [0, 1, 2, 3].map(i => ({ s: q + (i % 2) * 0.86, side: leveeOff(q) + dir * (c.half + 2.1 + (c.high ? 1.2 : 0) + (i >> 1) * 1.62), i }))), gap = kind === 'seed' ? 1.0 : phone ? 1.25 : 1.05; let row = 0;
    for (const q of beds) { const [x, z] = at(q.s, q.side); trays.push(mat4(x, y - 0.03, z, 0, pathYaw(q.s) + 0.07 * (q.i - 1.5), 0, 1)); } // 모판은 논둑 곁 얕은 물에 띄워 둔다
    if (cold) { const L = c.b - c.a, put = (list, u, dir, d, r, k) => { const s = c.a + u * L, [x, z] = at(s, leveeOff(s) + dir * (d + (c.high ? 2 : 0))); list.push({ x, y, z, r: pathYaw(s) + r, k }); }; // 볏짚 곤포와 기대 세운 볏단
      for (const [u, d, r] of [[0.30, 7.2, 0.5], [0.345, 9.6, 0.9], [0.62, 6.6, -0.4], [0.80, 10, 1.4]]) put(bales, u, -1, d, r); for (const [u, d] of [[0.24, 5.2], [0.44, 5.6], [0.64, 5.1], [0.84, 5.7], [0.34, 9.6], [0.54, 9.9], [0.74, 9.5]]) put(stooks, u, 1, d, u * 40); }
    if (theme.giant && !c.high && !giants.length) { giants.push(giantAt(theme)); bales.splice(-4, 2); } // 앞을 가리는 곤포는 치운다
    const lain = (x, z) => giants.some(q => Math.hypot(q.x - x, q.z - z) < 0.68 * q.k + 0.2) || bales.some(q => Math.hypot(q.x - x, q.z - z) < 1.45) || stooks.some(q => Math.hypot(q.x - x, q.z - z) < 1.0);
    for (let s = c.a + 1.8; s < c.b - 1.6; s += gap, row++) for (const dir of [-1, 1]) for (let d = 0; d < 25; d += 0.8) {
      const reach = c.half + 1.1 + (c.arch + 1) * 0.62 * Math.sin(Math.PI * (s - c.a) / (c.b - c.a)), side = leveeOff(s) + dir * (reach + d); if (Math.abs(Math.abs(side) - 14) < 1) continue;
      const [x, z] = at(s, side), n = noise(x * 2.3, z * 2.3); if (n > 0.93 && !cold || cold && lain(x, z) || beds.some(q => Math.abs(q.s - s) < 0.75 && Math.abs(q.side - side) < 1.15)) continue; // 빠뜨린 자리
      hills.push(mat4(x + (n - 0.5) * 0.20, y - 0.05, z + 0.16 * (noise(z * 3, x) - 0.5), 0.10 * Math.sin(n * 40), n * 25, 0.10 * Math.cos(n * 31), (kind === 'seed' ? 1.05 : 1) * (0.84 + 0.36 * noise(x * 0.2, z * 0.2))));
      if (!cold && kind !== 'ripe' && noise(x * 0.7 + 3, z * 0.7) > 0.72 && row % 2) weed.push(mat4(x + 0.4, y + 0.006, z + 0.5, 0, n * 9, 0, 0.7 + 0.7 * n));
    }
    if (theme.scarecrow) { const L = c.b - c.a; [[0.36, 1, 6.2], [0.60, -1, 7.4], [0.86, 1, 5.4]].forEach(([u, dir, d], i) => { const s = c.a + u * L, [x, z] = at(s, leveeOff(s) + dir * (d + (c.high ? 2 : 0))); crows.push({ x, y: y - 0.25, z, r: pathYaw(s) - dir * 0.55, k: crows.length }); });
      for (const dir of [-1, 1]) for (const d of [4.2, 10.5]) { const tops = [0.08, 0.5, 0.92].map(u => { const s = c.a + u * L, [x, z] = at(s, dir * (d + (c.high ? 2.4 : 0.8))); stakes.push(between(V(x, y - 0.8, z), V(x + 0.06, y + 1.75, z), 0.07)); return V(x + 0.055, y + 1.68, z); }); tapes.push([tops[0], tops[1]], [tops[1], tops[2]]); } }
    // 논둑의 풀: 어깨를 따라 촘촘하고, 옆면 아래로 갈수록 드물다. 바퀴 자리는 비운다
    for (let s = c.a - 0.2; s < c.b + 0.2; s += FINE ? 0.21 : 0.32) for (const dir of [-1, 1]) {
      const n = noise(s * 5.3, dir * 7), m = noise(s * 1.9, dir * 3 + 20), a = 0.95 + 0.42 * n, [x, h, z] = face(c, s, a, dir), k = 0.24 + 0.34 * m; sod.push(mat4(x, h - 0.03, z, 0, s * 9.7, -dir * 0.18, k * 1.15, k, k * 1.15));
      if (c.high) { const b = 1.2 + 1.15 * noise(s * 8.1, dir * 11), [u, v, w] = face(c, s, b, dir); if (v > y + 0.2) { const q = 0.32 + 0.45 * noise(s * 2.7, dir * 4 + 9); sod.push(mat4(u, v - 0.04, w, 0, s * 13.1, -dir * 0.30, q * 1.1, q, q * 1.1)); } }
    }
    if (!cold) for (let s = c.a + 1.5; s < c.b - 1; s += 2.3) { const dir = noise(s * 2.1, 5) > 0.5 ? 1 : -1, [x, h, z] = face(c, s, 1.06 + 0.2 * noise(s, 2), dir); buds.push(mat4(x, h - 0.03, z, 0, s * 3, -dir * 0.12, 0.42 + 0.2 * noise(s, 8))); }
    if (!cold && !theme.rain) for (let i = 0; i < (phone ? 4 : 7); i++) { const s = c.a + (i + 0.5) * (c.b - c.a) / (phone ? 4 : 7), dir = i % 2 ? 1 : -1, sit = i % 3 === 1; if (sit) { const [x, h, z] = face(c, s, 1.1, dir); homes.push({ x, y: h + 0.62, z, s, sit }); } else { const [x, z] = at(s, leveeOff(s) + dir * (3 + 4 * noise(s, 6))); homes.push({ x, y: y + 1.5 + noise(s, 4), z, s }); } }
  }
  const geos = Object.assign([0, 1, 2].map(v => rice(kind, FINE, v)), { grass: true, lod: FINE && [0, 1, 2].map(v => rice(kind, false, v)) });
  plant(scene, geos, hills, cold ? 0 : 0.05, { small: true, mirror: !cold, fade: 'near', far: 100, crisp: 6, cast: FINE }); // 낟알과 잎맥은 가까운 포기에서만 보인다
  turf(scene, sod);
  if (buds.length) plant(scene, Object.assign(wildflowers(FINE), { lod: FINE && wildflowers(false) }), buds, 0.05, { small: true, cast: FINE, tint: (k, i) => k.set([0xffffff, 0xffd24a, 0xfff0a0][i % 3]) });
  if (weed.length) plant(scene, Object.assign([0, 1, 2].map(duckweed), { grass: true }), weed, 0, { small: true, cast: false, fade: false, far: 60 });
  if (trays.length) plant(scene, Object.assign([tray(FINE)], { grass: true, lod: FINE && [tray(false)] }), trays, 0.06, { small: true, fade: false, far: 80 });
  strawField(scene, bales, stooks, FINE); snowmen(scene, giants, FINE); scarecrows(scene, crows, FINE); if (tapes.length) { birdTape(scene, tapes, FINE); instanced(scene, timber(2, 1, 1, 4, FINE).scale(1, 0.5, 1), farmWood(), stakes); }
  const flit = dragonflies(scene, homes, AUTUMN);
  return (t, s) => { for (const [m, c] of banks) m.visible = c.b > s - 14 && c.a < s + 150; flit(t, s); };
}

// ---- 끊어진 다리 ----
function between(a, b, w, d = w) { const m = V().addVectors(a, b).multiplyScalar(0.5), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V().subVectors(b, a).normalize()); return new THREE.Matrix4().compose(m, q, V(w, a.distanceTo(b), d)); }
function snapped(seed, fine) { // 부러진 널: 한쪽 끝이 결을 따라 뾰족뾰족 찢겼다. 속살은 밝다
  const g = bridgeBoard(seed, fine), p = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), end = 0.16 + 0.10 * Math.sin(z * 17 + seed * 2) + 0.07 * Math.sin(z * 41 + seed); if (x > end) { const k = Math.min(1, (x - end) * 5); p.setX(i, end + 0.02 * k); p.setY(i, p.getY(i) * (1 - 0.75 * k)); c.setXYZ(i, 1.5, 1.25, 0.95); } }
  g.computeVertexNormals(); return g;
}
function arrowSkin() { // 붓으로 칠한 화살표. 바퀴에 닳아 군데군데 흙이 비친다
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); let n = 5; const r = () => (n = n * 16807 % 2147483647) / 2147483647;
  g.fillStyle = '#000000'; g.fillRect(0, 0, 256, 256); g.beginPath(); [[20, 190], [128, 88], [236, 190], [236, 122], [128, 20], [20, 122]].forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.lineWidth = 2; g.fillStyle = g.strokeStyle = '#ffffff'; g.fill(); g.stroke();
  g.fillStyle = '#000000'; for (let i = 0; i < 5200; i++) { const x = r() * 256, y = r() * 256, rut = Math.exp(-(((Math.abs(x - 128) - 62) / 26) ** 2)), q = 0.5 + r() * r() * (1.6 + 2 * rut); g.globalAlpha = (0.2 + 0.6 * r()) * (0.45 + 0.55 * rut); g.beginPath(); g.ellipse(x, y, q * (0.6 + r()), q * (0.8 + r() * 3), 0.2 * (r() - 0.5), 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
export function fineRamps(scene) {
  const list = STAGE.canals.filter(c => c.jump); if (!list.length) return () => {};
  const { FINE } = quality(), boards = [], edge = [], broken = [], posts = [], legs = [], knots = [], lines = [], marks = [], pt = (s, side, y) => { const [x, z] = at(s, side); return V(x, y, z); }, on = s => deck(...at(Math.min(s, STAGE.canals.find(c => c.jump && s < c.a + 1 && s > c.a - RAMP - 1)?.a ?? s), 0)) ?? base(s);
  for (const c of list) {
    const w = c.half * 2 + 0.24, a0 = c.a - RAMP;
    for (let s = a0, i = 0; s <= c.a + 0.2; s += 0.42, i++) { const [x, z] = at(s, (noise(s, 6) - 0.5) * 0.12), up = (on(Math.min(c.a, s + 0.2)) - on(s - 0.2)) / 0.4; (s > c.a - 0.55 ? edge : boards).push(mat4(x, on(s) - 0.045, z, Math.atan(up), pathYaw(s) + (noise(s * 3, 1) - 0.5) * 0.05, 0, w + 0.22 * noise(s, 4), 0.1, 0.395)); }
    for (const side of [-1, 1]) {
      let prev = null;
      for (const s of [a0 + 0.3, c.a - 2.4, c.a - 0.1]) { // 붉은 칠이 벗겨진 말뚝과 늘어진 새끼줄
        const q = side * (c.half + 0.24), foot = pt(s, q, Math.max(ground(...at(s, q)), base(s) - 0.4) - 0.5), top = pt(s, q + side * 0.04, on(s) + 1.15); posts.push(between(foot, top, 1)); const knot = top.clone(); knot.y -= 0.22; knots.push(mat4(knot.x, knot.y, knot.z, 0, pathYaw(s) + (side > 0 ? 0 : Math.PI), 0, 0.098));
        if (prev) { const m = prev.clone().lerp(knot, 0.5); m.y -= 0.24; lines.push(rope([prev, prev.clone().lerp(m, 0.5).setY(prev.y * 0.3 + m.y * 0.7), m, m.clone().lerp(knot, 0.5).setY(knot.y * 0.3 + m.y * 0.7), knot], 0.034, FINE)); } prev = knot;
      }
      const e = side * c.half * 0.72; for (let s = a0 + 0.2; s < c.a - 0.3; s += 1.2) legs.push(between(pt(s, e, on(s) - 0.19), pt(Math.min(c.a - 0.02, s + 1.24), e, on(Math.min(c.a - 0.02, s + 1.24)) - 0.19), 0.16, 0.16));
      for (const s of [c.a - 0.25, c.a - 2]) legs.push(between(pt(s + 0.12, e * 1.08, base(s) - 2), pt(s, e, on(s) - 0.12), 0.18)); legs.push(between(pt(c.a - 0.2, e, base(c.a) - 0.75), pt(c.a - 0.2, -e, on(c.a) - 0.3), 0.11));
      const far = side * (c.half + 0.2); posts.push(between(pt(c.b + 0.5, far, base(c.b) - 1), pt(c.b + 0.42, far + side * 0.12, base(c.b) + 0.85), 1)); legs.push(between(pt(c.b - 0.1, e, base(c.b) - 2), pt(c.b + 0.05, e * 1.1, base(c.b) - 0.05), 0.18), between(pt(c.b + 0.05, e, base(c.b) - 0.06), pt(c.b + 1.9, e, base(c.b) - 0.02), 0.15));
    }
    for (let s = c.b + 0.05, i = 0; s < c.b + 1.75; s += 0.42, i++) { const [x, z] = at(s, (noise(s, 8) - 0.5) * 0.3), n = noise(s * 5, 2) - 0.5; if (i > 1) boards.push(mat4(x, height(x, z) + 0.035, z, 0.03 * n, pathYaw(s) + n * 0.10, 0, w, 0.09, 0.39)); else for (const side of [-1, 1]) broken.push(mat4(x, height(x, z) + 0.02 - 0.05 * (2 - i), z, 0.16 * (1 - i), pathYaw(s) + (side > 0 ? Math.PI : 0) + n * 0.24, 0.06, w * (0.72 + 0.3 * noise(s, side)), 0.09, 0.38)); }
    for (let i = 0; i < 3; i++) { const s = c.a + 1.5 + i * 2, [x, z] = at(s, (i - 1) * 1.3 + 0.4), y = base(s) - 0.62; broken.push(mat4(x, y, z, 0.05, pathYaw(s) + 0.5 + i * 1.3, 0.10 - 0.09 * i, 2.1, 0.08, 0.36)); } // 물에 뜬 조각
    for (let s = c.a - 23; s < a0 - 1; s += 3.2) marks.push(s);
  }
  const wood = deckWood(), log = farmWood(), red = farmPaint();
  for (let v = 0; v < 3; v++) instanced(scene, bridgeBoard(v + 1, FINE), wood, boards.filter((_, i) => i % 3 === v), { tint: (k, i) => k.setHSL(0.08 + 0.03 * noise(i * 1.3, v), 0.16, 0.66 + 0.30 * noise(i * 0.9 + v, 3)) });
  const lip = boardMat(0xffffff), paint = planks(1, 0x9a7a58, '#c63c28', 31); for (const k of ['map', 'bumpMap']) { paint[k].wrapS = paint[k].wrapT = THREE.RepeatWrapping; lip[k] = paint[k]; } instanced(scene, bridgeBoard(5, FINE), lip, edge); // 뛰어오를 끝은 붉게 칠했다
  for (let v = 0; v < 2; v++) instanced(scene, snapped(v + 2, FINE), wood, broken.filter((_, i) => i % 2 === v));
  const post = timber(2.4, 0.19, 0.19, 3, FINE).scale(1, 1 / 2.4, 1); instanced(scene, post, red, posts); instanced(scene, timber(4, 1, 1, 6, FINE).scale(1, 0.25, 1), log, legs);
  const twine = ropeMat(); instanced(scene, ropeKnot(FINE), twine, knots); if (lines.length) { const m = new THREE.Mesh(mergeGeometries(lines), twine); m.castShadow = m.receiveShadow = true; m.userData.still = true; scene.add(m); }
  // 달려들 길바닥에 칠한 화살표. 땅의 굴곡을 따라 눕힌다
  const skin = arrowSkin(), flat = marks.map(s => { const N = 10, g = new THREE.PlaneGeometry(1.9, 1.7, N, N).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const [x, z] = at(s - p.getZ(i), p.getX(i)); p.setXYZ(i, x, height(x, z) + 0.045, z); } g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xffb81c, alphaMap: skin, transparent: true, roughness: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, emissive: 0xffa010, emissiveIntensity: 0 })); m.receiveShadow = true; scene.add(m); return { m, s }; });
  return (t, s) => { for (const { m, s: q } of flat) { m.visible = q > s - 8 && q < s + 60; const k = Math.max(0, Math.sin(t * 7 - q * 0.9)); m.material.opacity = 0.72 + 0.28 * k; m.material.emissiveIntensity = 0.16 * k; } };
}

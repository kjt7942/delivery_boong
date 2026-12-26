// 벌통과 꿀벌. 벌통: 칠이 벗겨진 나무 상자, 양철 뚜껑과 누름돌, 볏짚 고깔. 꿀벌: 솜털 가슴, 띠 두른 배, 꽃가루 뭉치. 벌은 앞이 +z, 몸길이 약 0.45
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { planks } from './crafts.js';
import { farmWood } from './farmyard.js';
import { Builder, GOLD, TAU, V, arc, between, frames, mix, random } from './plants.js';
import { instanced, plant } from './world.js';

const C = new THREE.Color(), D = new THREE.Color();
const tinted = (g0, f) => { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { f(p.getX(i), p.getY(i), p.getZ(i)); C.toArray(col, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; };

export function beeBody(fine) {
  const parts = [], add = (g, f) => parts.push(tinted(g, f)), k = fine ? 1 : 0.55, n = (a, b) => [Math.round(a * k), Math.round(b * k)], r = random(77);
  add(new THREE.SphereGeometry(0.066, ...n(20, 14)).scale(1, 0.98, 1.08).translate(0, 0.018, 0.03), (x, y, z) => C.set(0x6a4212).lerp(D.set(0x1c120a), y > 0.055 ? 0.7 : 0.1)); // 가슴
  const prof = []; for (let i = 0; i <= 26; i++) { const u = i / 26, seg = u * 6 % 1; prof.push(new THREE.Vector2(Math.max(0.0005, 0.076 * Math.sin(Math.PI * Math.min(1, 0.09 + u * 0.93)) ** 0.62 * (1 - 0.28 * u) * (1 - 0.05 * Math.exp(-((Math.min(seg, 1 - seg) / 0.12) ** 2)))), u * 0.23)); }
  add(new THREE.LatheGeometry(prof, Math.round(18 * k)).rotateX(-Math.PI / 2).rotateX(-0.14).translate(0, 0.012, -0.03), (x, y, z) => { const u = (-0.03 - z) / 0.23, seg = u * 6 % 1; C.set(0xd98a1c).lerp(D.set(0x23150a), Math.min(1, (seg > 0.52 ? 0.95 : 0.05) + (u > 0.80 ? 0.85 : 0))); if (seg < 0.16 && u > 0.1 && u < 0.85) C.lerp(D.set(0xe9d3a0), 0.7); C.multiplyScalar(y < -0.03 ? 0.6 : 1); }); // 마디마다 옅은 털띠가 있는 배
  add(new THREE.SphereGeometry(0.047, ...n(16, 12)).scale(1.06, 1, 0.78).translate(0, 0.006, 0.118), (x, y, z) => C.set(z > 0.13 && Math.abs(x) < 0.02 ? 0xc79a4a : 0x2a1a0e));
  for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(0.026, ...n(12, 10)).scale(0.62, 1.35, 0.95).rotateZ(-s * 0.22).translate(s * 0.040, 0.012, 0.122), () => C.set(0x0c0705));
    const rod = (a, b, w, w2, c) => { const p = V(...a), q = V(...b), g = new THREE.CylinderGeometry(w2, w, p.distanceTo(q), fine ? 6 : 4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize())).translate(...p.add(q).multiplyScalar(0.5)); add(g, () => C.set(c)); };
    rod([s * 0.012, 0.030, 0.150], [s * 0.030, 0.062, 0.166], 0.005, 0.0045, 0x1c120a); rod([s * 0.030, 0.062, 0.166], [s * 0.062, 0.050, 0.222], 0.0055, 0.0045, 0x1c120a); // 꺾인 더듬이
    for (const [z, out, back] of [[0.065, 0.10, 0.04], [0.03, 0.115, -0.03], [-0.005, 0.11, -0.11]]) { rod([s * 0.045, -0.02, z], [s * out, -0.05, z + back * 0.4], 0.008, 0.0065, 0x3a2412); rod([s * out, -0.05, z + back * 0.4], [s * out * 1.02, -0.115, z + back], 0.007, 0.004, 0x241509); }
    add(new THREE.SphereGeometry(0.021, 8, 6).scale(0.8, 1.3, 1).translate(s * 0.115, -0.080, -0.065), () => C.set(0xf0a81a)); // 뒷다리의 꽃가루
  }
  const hair = [], tone = [], N = fine ? 640 : 110; for (let i = 0; i < N; i++) { // 가슴과 목의 솜털
    const y = 1 - 1.94 * (i + 0.5) / N, a = i * GOLD, q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q, y, Math.sin(a) * q), p = V(d.x * 0.064, 0.018 + d.y * 0.063, 0.03 + d.z * 0.069), side = d.clone().cross(V(0.3, 0.2, 1)).normalize().multiplyScalar(fine ? 0.0030 : 0.006), tip = p.clone().addScaledVector(d, between(r, 0.016, 0.030)).add(V(0, 0.002, -0.010)); hair.push(...p.clone().add(side).toArray(), ...p.clone().sub(side).toArray(), ...tip.toArray()); tone.push(d.x, d.y, d.z, d.x, d.y, d.z, d.x, d.y, d.z); }
  const fur = new THREE.BufferGeometry(); fur.setAttribute('position', new THREE.Float32BufferAttribute(hair, 3)); fur.setAttribute('normal', new THREE.Float32BufferAttribute(tone, 3)); fur.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(hair.length / 3 * 2), 2)); add(fur, (x, y) => C.set(0xc08a34).lerp(D.set(0xe8c27a), Math.max(0, y * 9)));
  return mergeGeometries(parts);
}
function wingSkin() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.beginPath(); g.moveTo(3, 40); g.bezierCurveTo(90, 8, 220, 4, 250, 40); g.bezierCurveTo(262, 84, 180, 122, 110, 108); g.bezierCurveTo(60, 98, 20, 70, 3, 52); g.closePath(); g.fillStyle = 'rgba(226,206,166,.20)'; g.fill(); g.strokeStyle = 'rgba(74,46,20,.80)'; g.lineWidth = 3; g.stroke(); g.save(); g.clip(); g.lineWidth = 2;
  for (const d of ['M3 44C80 30 160 22 238 30', 'M3 46C70 50 130 52 190 50', 'M60 47C90 66 120 84 150 110', 'M120 30L132 52L176 36', 'M132 52L150 84L200 78', 'M40 47C60 70 80 84 104 104', 'M190 50L204 78L236 74']) g.stroke(new Path2D(d)); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function beeWings() {
  const wing = (L, w, z, yaw) => [-1, 1].map(s => new THREE.PlaneGeometry(L, w, 3, 1).rotateX(-Math.PI / 2).translate(L * 0.5, 0, 0).rotateY(yaw).rotateZ(0.38).scale(s, 1, 1).translate(s * 0.022, 0.066, z));
  const mat = new THREE.MeshStandardMaterial({ map: wingSkin(), transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.4, envMapIntensity: 0.7 }); mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= .15;'); };
  return [mergeGeometries([...wing(0.27, 0.105, 0.045, 0.42), ...wing(0.19, 0.08, 0.005, 0.80)]), mat];
}
// 볏짚 고깔: 꼭지를 묶고 아래로 퍼진 이엉
function straw(fine) {
  const r = random(19), b = new Builder(), n = fine ? 330 : 110;
  for (let i = 0; i < n; i++) { const a = i * GOLD, low = i / n, y0 = 0.62 - 0.05 * low, c = mix([0.42, 0.31, 0.12], [0.80, 0.64, 0.32], r()), L = between(r, 0.80, 0.98) * (1 - 0.22 * (1 - low)), pts = arc(V(Math.cos(a) * 0.05, y0, Math.sin(a) * 0.05), a, 1.94 - 0.16 * low + between(r, -0.05, 0.05), 0.28, L, fine ? 5 : 3), w = fine ? 0.016 : 0.032; b.sheet(frames(pts, V(0, 1, 0.01)), 1, (t, u) => ({ x: u * w, z: 0, u: u * 0.5 + 0.5, v: t, c: c.map(v => v * (0.70 + 0.35 * t)) }), [0, 0, 0.45, 0.8]); }
  for (let i = 0; i < 46; i++) { const a = i * GOLD, pts = arc(V(Math.cos(a) * 0.03, 0.56, Math.sin(a) * 0.03), a, between(r, 0.05, 0.5), 0.5, between(r, 0.16, 0.30), 3), c = mix([0.50, 0.38, 0.16], [0.84, 0.68, 0.36], r()); b.sheet(frames(pts, V(-Math.cos(a), 0.3, -Math.sin(a))), 1, (t, u) => ({ x: u * 0.016, z: 0, u: u * 0.5 + 0.5, v: t, c }), [0, 0, 0.45, 0.8]); } // 꼭지
  b.tube(Array.from({ length: 13 }, (_, i) => V(Math.cos(i / 12 * TAU) * 0.075, 0.60, Math.sin(i / 12 * TAU) * 0.075)), () => 0.022, fine ? 7 : 4, () => [0.34, 0.24, 0.10], [0, 0, 0, 0.85], V(0, 1, 0)); return b.build();
}
// hives: { x, y, z, r, n(층), k(번호), deep } y는 놓인 땅 높이
export function buildHives(scene, hives, fine) {
  const T = new THREE.Matrix4(), S = new THREE.Matrix4(), on = (h, x, y, z, s = 1, turn = 0) => T.makeRotationY(h.r + turn).setPosition(h.x + x * Math.cos(h.r) + z * Math.sin(h.r), h.y + y, h.z - x * Math.sin(h.r) + z * Math.cos(h.r)).multiply(S.makeScale(s, s, s)).clone(), box = [], trim = [], base = [], lid = [], cap = [], rock = [], gap = [], crew = [];
  hives.forEach(h => {
    base.push(on(h, 0, 0, 0)); gap.push(on(h, 0, 0.245, 0.482)); let y = 0.23; for (let i = 0; i < h.n; i++) { box.push([on(h, 0, y + 0.265, 0, 1 - 0.004 * i, (i % 2 ? 1 : -1) * 0.012), h.k + i]); trim.push(on(h, 0, y + 0.265, 0)); y += 0.53; }
    if (h.k % 3 === 2) cap.push(on(h, 0, y - 0.34, 0, 1.12, h.k)); else { lid.push(on(h, 0, y, 0)); rock.push(on(h, 0.12 * Math.sin(h.k * 3), y + 0.10, 0.08 * Math.cos(h.k * 5), 0.85 + 0.25 * Math.abs(Math.sin(h.k)), h.k * 2)); }
    for (let i = 0; i < (fine ? 8 : 4); i++) { const q = i * 2.4 + h.k; crew.push(i % 3 === 2 ? on(h, 0.40 * Math.sin(q * 1.7), 0.36 + 0.30 * Math.abs(Math.sin(q)), 0.49, 0.62).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2).multiply(new THREE.Matrix4().makeRotationY(q)).setPosition(0, 0, 0.13)) : on(h, 0.36 * Math.sin(q * 1.3), 0.262, 0.58 + 0.12 * Math.cos(q), 0.62, q * 2)); }
  });
  const wrap = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }, skin = planks(2, 0xa08058, '#f4ecd8', 23), paint = new THREE.MeshStandardMaterial({ map: wrap(skin.map), bumpMap: wrap(skin.bumpMap), bumpScale: 3, roughness: 0.72 }), wood = farmWood();
  const slab = (w, h, d, x, y, z, seed = 0, tone = 1) => { const g = new RoundedBoxGeometry(w, h, d, fine ? 2 : 1, Math.min(w, h, d) * 0.18).translate(x, y, z), p = g.attributes.position, nn = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const [px, py, pz] = [p.getX(i), p.getY(i), p.getZ(i)], ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)); uv.setXY(i, (ay > 0.6 ? pz : py) * 0.9 + seed, (ax > 0.6 ? pz : px) * 0.7 + seed * 0.7); } return tinted(g, () => C.setScalar(tone)); }; // 결이 가로로 간다
  const crate = mergeGeometries([slab(1.13, 0.515, 0.05, 0, 0, 0.445), slab(1.13, 0.515, 0.05, 0, 0, -0.445, 0.3), slab(0.05, 0.515, 0.84, 0.54, 0, 0, 0.6), slab(0.05, 0.515, 0.84, -0.54, 0, 0, 0.9)]);
  instanced(scene, crate, paint, box.map(b => b[0]), { tint: (k, i) => k.set([0xffffff, 0xf0c46a, 0xa9cfc4, 0xd8e2ea][box[i][1] % 4]) });
  instanced(scene, mergeGeometries([slab(0.42, 0.06, 0.05, 0, 0.10, 0.485, 0.2), slab(0.05, 0.05, 0.5, 0.585, 0.08, 0, 0.5), slab(0.05, 0.05, 0.5, -0.585, 0.08, 0, 0.1)]), wood, trim); // 손잡이 나무
  instanced(scene, mergeGeometries([slab(1.18, 0.07, 1.22, 0, 0.21, 0.14, 0.4), ...[-1, 1].flatMap(s => [slab(0.10, 1.2, 0.10, s * 0.48, -0.42, 0.38, 0.1), slab(0.10, 1.2, 0.10, s * 0.48, -0.42, -0.36, 0.7)]), slab(1.1, 0.08, 0.07, 0, 0.10, 0.40, 0.2)]), wood, base); // 받침과 벌이 내려앉는 널
  instanced(scene, new THREE.BoxGeometry(0.62, 0.05, 0.03), new THREE.MeshStandardMaterial({ color: 0x120b06, roughness: 1 }), gap, { cast: false });
  instanced(scene, mergeGeometries([new RoundedBoxGeometry(1.24, 0.035, 1.04, 2, 0.015).translate(0, 0.075, 0), ...[-1, 1].flatMap(s => [new RoundedBoxGeometry(1.24, 0.12, 0.03, 2, 0.012).translate(0, 0.02, s * 0.505), new RoundedBoxGeometry(0.03, 0.12, 1.04, 2, 0.012).translate(s * 0.605, 0.02, 0)])]), new THREE.MeshStandardMaterial({ color: 0xaeb4b4, roughness: 0.55, metalness: 0.45 }), lid); // 양철 뚜껑
  const stone = new THREE.IcosahedronGeometry(0.17, fine ? 5 : 2), p = stone.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = 1 + 0.14 * Math.sin(x * 17 + 1) * Math.cos(z * 13) + 0.08 * Math.sin(y * 29 + x * 11); p.setXYZ(i, x * k * 1.25, y * k * 0.62 + 0.07, z * k); } stone.computeVertexNormals(); instanced(scene, stone, new THREE.MeshStandardMaterial({ color: 0x8f8a7c, roughness: 0.92 }), rock);
  if (cap.length) plant(scene, Object.assign([straw(fine)], { grass: true }), cap, 0, { fade: false });
  if (crew.length) { instanced(scene, beeBody(false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }), crew, { small: true, far: 26 }); const [g, m] = beeWings(); instanced(scene, g.clone().scale(1, 0.25, 1), m, crew, { small: true, far: 26, cast: false }); }
}

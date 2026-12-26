// 길가의 눈사람: 굴려 뭉친 두 덩이에 숯 눈, 당근 코, 나뭇가지 팔, 빨간 털목도리와 빨간 양동이 모자. 농장지도의 눈사람(mapdecor.js)과 같은 모습이다. 앞이 +z, 키 약 1.9
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { arc, Builder, mix, random, TAU, V } from './plants.js';
import { surface } from './snail.js';
import { noise } from './track.js';
import { instanced } from './world.js';

const { sin, cos, PI, max, min, abs, exp } = Math, C = h => new THREE.Color(h), HEAD = 1.27;
const lump = (x, y, z, k) => noise(x * k + 9, y * k + z * k * 0.7 + 4) + noise(z * k + 17, y * k - x * k * 0.6 + 8) - 1;
// 손으로 두드려 뭉친 눈덩이. 바닥은 눌려 퍼졌다
function ball(R, y0, squash, m) {
  return surface(28 * m, 40 * m, (u, v) => {
    const th = u * PI, a = v * TAU, d = [sin(th) * cos(a), cos(th), sin(th) * sin(a)], r = R * (1 + 0.045 * lump(...d, 2.3) + 0.022 * lump(...d, 6) + 0.012 * lump(...d, 17)); let y = d[1] * r * squash; const low = -R * 0.8; if (y < low) y = low + (y - low) * 0.25;
    return [d[0] * r, y0 + y, d[2] * r, C(0xffffff).lerp(C(0x9db9e2), max(0, -lump(...d, 6)) * 0.5), v * 3, u * 2];
  });
}
const tone = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) C(f(p.getX(i), p.getY(i), p.getZ(i), i)).toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
function dress(m) { // 숯, 당근, 나뭇가지
  const r = random(97), parts = [], coal = (x, y, z, s) => { const g = new THREE.IcosahedronGeometry(s, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.86 + 0.28 * noise(p.getX(i) * 40 + x * 30 + 50, p.getY(i) * 40 + p.getZ(i) * 30 + 50); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); parts.push(tone(g, (a, b, c, i) => i % 9 < 3 ? 0x2b2a2c : 0x131214).translate(x, y, z)); };
  for (const s of [-1, 1]) coal(s * 0.145, HEAD + 0.10, 0.372, 0.056);
  const carrot = surface(18 * m, 12 * m, (u, v) => { const a = v * TAU, q = 0.078 * (1 - u) ** 0.75 * (1 + 0.05 * sin(u * 34) + 0.05 * sin(a * 3 + u * 20)) + 0.002; return [cos(a) * q + 0.02 * u, HEAD + 0.015 + sin(a) * q - 0.045 * u * u, 0.34 + 0.36 * u, C(0xf07a1c).lerp(C(0xb8480c), 0.45 * (0.5 + 0.5 * sin(u * 34 + a)) * (1 - u) + 0.25 * u), v, u]; }); parts.push(carrot.toNonIndexed());
  const b = new Builder(), bark = t => mix([0.10, 0.065, 0.04], [0.22, 0.14, 0.09], t), W = [0, 0, 0, 0.85];
  for (const s of [-1, 1]) { const yaw = s > 0 ? 0.12 : PI - 0.12, arm = arc(V(s * 0.45, 0.70, 0.06), yaw, s > 0 ? 0.85 : 0.95, -0.35, 0.98, 12 * m); arm.forEach((p, i) => { if (i) p.y += 0.018 * sin(i * 2.4 + s); }); b.tube(arm, t => 0.036 * (1 - 0.5 * t) * (1 + 0.12 * max(0, cos(t * 31)) ** 8), 8, bark, W); for (const [at, e, L] of [[0.55, 0.8, 0.28], [0.74, -0.75, 0.30], [0.98, 0.45, 0.24], [0.98, -0.45, 0.22]]) b.tube(arc(arm[Math.round(at * (arm.length - 1))], yaw + e * 0.9, 0.62 + e * 0.55, -0.1, L, 6), t => 0.019 * (1 - 0.6 * t), 6, bark, W); }
  const twigs = b.build(); twigs.deleteAttribute('part'); parts.push(twigs.toNonIndexed()); return mergeGeometries(parts.map(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g; }));
}
function scarf(m) { // 목을 한 바퀴 감고 앞으로 늘어뜨린 털목도리
  const wrap = surface(12 * m, 48 * m, (u, v) => { const a = v * TAU, b = u * TAU, R = 0.365 + 0.015 * sin(a * 3); return [cos(a) * (R + 0.105 * cos(b)), HEAD - 0.31 + 0.10 * sin(b) + 0.02 * sin(a * 2 + 1), sin(a) * (R + 0.105 * cos(b)), C(0xffffff), v * 14, u * 2]; });
  const tail = (x, L, turn, z0) => surface(20 * m, 10 * m, (u, v) => { const b = v * TAU, w = 0.105 + 0.012 * u, q = u * L, sway = 0.03 * sin(u * 5 + turn); return [x + turn * 0.16 * u + cos(b) * w + sway, HEAD - 0.30 - q, z0 + 0.235 * sin(min(1, u * 1.4) * PI / 2) + 0.03 * sin(b) - 0.05 * u * u, C(0xffffff), v * 3, u * L * 6]; });
  const fringe = []; for (const [x, L, t] of [[0.13, 0.62, 0.5], [0.02, 0.46, -0.4]]) for (let i = 0; i < 9; i++) fringe.push(tone(new THREE.CylinderGeometry(0.008, 0.012, 0.11, 5), () => 0xffffff).translate(x + t * 0.16 - 0.09 + i * 0.0225 + 0.03 * sin(5 + t), HEAD - 0.34 - L, 0.42 + 0.235 - 0.05));
  return mergeGeometries([wrap, tail(0.13, 0.62, 0.5, 0.42), tail(0.02, 0.46, -0.4, 0.42), ...fringe]);
}
const knit = () => { // 겉뜨기 V자 코
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = random(31); g.fillStyle = '#8c1f14'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) for (let x = 0; x < 128; x += 16) { for (const s of [-1, 1]) { g.save(); g.translate(x + 8 + s * 3.6, y + 8); g.rotate(-s * 0.55); const k = 0.80 + 0.20 * r(); g.fillStyle = `rgb(${216 * k},${38 * k},${26 * k})`; g.beginPath(); g.ellipse(0, 0, 3.7, 8.6, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(30,8,8,.55)'; g.lineWidth = 1.2; g.stroke(); g.restore(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
};
function bucket(m) { // 뒤집어쓴 양동이
  const g = new THREE.LatheGeometry([[0.001, 0.46], [0.235, 0.46], [0.25, 0.45], [0.256, 0.42], [0.318, 0.06], [0.345, 0.055], [0.352, 0.03], [0.345, 0.0], [0.32, 0.005], [0.30, 0.06]].map(p => new THREE.Vector2(...p)).reverse(), 26 * m), h = new THREE.TorusGeometry(0.33, 0.012, 6, 20 * m, PI).rotateX(PI / 2 + 0.25).translate(0, 0.05, 0.02);
  for (const q of [g, h]) tone(q, () => 0xffffff); return mergeGeometries([g.toNonIndexed(), h.toNonIndexed()]);
}
export function snowmen(scene, spots, fine) { // spots: { x, y, z, r, k(크기) }
  if (!spots.length) return; const m = fine ? 2 : 1, at = spots.map((q, i) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, q.r, 0.05 * sin(i * 2.7 + 1), 'YXZ')).scale(V(q.k, q.k, q.k)).setPosition(q.x, q.y, q.z));
  const snow = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }); snow.userData.snow = '1.'; instanced(scene, mergeGeometries([ball(0.62, 0.48, 0.92, m), ball(0.42, HEAD, 0.96, m)]), snow, at);
  const bits = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide }); bits.userData.snow = 'smoothstep(.7,1.,sUp)*.62'; instanced(scene, dress(m), bits, at);
  const map = knit(), wool = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.4, roughness: 0.95, vertexColors: true, side: THREE.DoubleSide }); wool.userData.snow = 'smoothstep(.75,1.,sUp)*.5'; instanced(scene, scarf(m), wool, at);
  const hat = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.05, 0, -0.12)).scale(V(1.02, 1.02, 1.02)).setPosition(0.04, HEAD + 0.27, -0.02), tin = new THREE.MeshStandardMaterial({ color: 0xd6452e, roughness: 0.5, vertexColors: true, side: THREE.DoubleSide }); tin.userData.snow = 'smoothstep(.86,1.,sUp)*.55'; instanced(scene, bucket(m), tin, at.map(q => q.clone().multiply(hat)));
}

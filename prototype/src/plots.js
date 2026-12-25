// 채소밭의 작물과 감나무, 떨어지는 홍시. 자리와 때는 track.js가 정하고 여기서는 그리기만 한다
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dye } from './snail.js';
import { STAGE, OBSTACLES, dropAt, partsAt, ground, pathX, pathDx, noise } from './track.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
const mat4 = (x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz)).clone();
const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, ...o });
const bent = (h, w, lean, turn, color) => { // 휘어진 긴 잎
  const g = new THREE.PlaneGeometry(w, h, 2, 6).translate(0, h / 2, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = p.getY(i) / h; p.setXYZ(i, p.getX(i) * Math.sin(Math.PI * (0.12 + 0.84 * v)), p.getY(i) * (1 - 0.18 * v * lean), lean * v * v * h * 0.6 + Math.abs(p.getX(i)) * 0.3); }
  g.rotateY(turn); g.computeVertexNormals(); return dye(g, color);
};
// 밭에 심긴 모습. 수백 포기가 한꺼번에 보여서 짐 모형보다 훨씬 가볍게 만든다
const CROPS = {
  cabbage: () => [[mergeGeometries([dye(new THREE.SphereGeometry(0.4, 14, 9).scale(1, 1.05, 1).translate(0, 0.36, 0), 0x9fc25e).toNonIndexed(), ...Array.from({ length: 16 }, (_, i) => { const out = i < 8;
    return bent(out ? 0.86 : 0.74, out ? 0.62 : 0.5, out ? 0.75 : 0.2, i * 0.785 + (out ? 0 : 0.4), [out ? 0x3f8a2c : 0x77b445, out ? 0x57a035 : 0x9acb5c][i % 2]).translate(Math.sin(i * 0.785 + (out ? 0 : 0.4)) * (out ? 0.2 : 0.3), 0.02, Math.cos(i * 0.785 + (out ? 0 : 0.4)) * (out ? 0.2 : 0.3)).toNonIndexed(); })]), std({ roughness: 0.5 }), 1, 0]],
  leek: () => [[mergeGeometries([0, 1, 2].flatMap(k => { const x = Math.cos(k * 2.1) * 0.17, z = Math.sin(k * 2.1) * 0.17; return [dye(new THREE.CylinderGeometry(0.075, 0.085, 0.62, 10, 1).translate(x, 0.3, z), 0xf1efd6).toNonIndexed(), ...[0, 1, 2, 3].map(i => dye(new THREE.ConeGeometry(0.07, 1.05, 8).translate(0, 0.52, 0).rotateZ(0.12 + 0.13 * i).rotateY(i * 1.7 + k).translate(x, 0.52, z), i % 2 ? 0x3f8a3c : 0x58a04a).toNonIndexed())]; })), std({ roughness: 0.45 }), 1, 0]],
  radish: () => [[mergeGeometries([dye(new THREE.SphereGeometry(0.29, 20, 12).scale(1, 0.95, 1).translate(0, 0.05, 0), 0xf6f4e6).toNonIndexed(), dye(new THREE.SphereGeometry(0.2, 16, 8, 0, 7, 0, 1.4).translate(0, 0.17, 0), 0xa9cf72).toNonIndexed(), ...Array.from({ length: 9 }, (_, i) => bent(0.95 + 0.2 * (i % 3), 0.26, 0.55 + 0.25 * (i % 2), i * 2.4, i % 2 ? 0x4c9a35 : 0x6bb446).translate(0, 0.28, 0).toNonIndexed())]), std(), 1, 0]],
};

function field(scene, [a, b, kind]) {
  const rows = OBSTACLES.filter(o => o.kind === 'crop' && o.s > a && o.s < b), spots = [], at = new Map();
  const put = (x, z, id) => { if (id) at.set(id, spots.length); const k = 0.9 + 0.25 * noise(x * 3, z * 3); spots.push({ x, y: ground(x, z), z, k, a: noise(x * 5, z * 5) * 6.3 }); };
  for (const o of rows) partsAt(o, 0).forEach((p, i) => put(p.x, p.z, `${o.s}:${i}`));
  // 차가 못 가는 길 양옆도 밭으로 채운다
  for (let s = a + 1; s < b; s += 2.2) for (const side of [-1, 1]) for (let d = 6.7; d < 12; d += 1.5) { const n = Math.hypot(1, pathDx(s)); put(pathX(s) + side * d / n, -s + side * d * pathDx(s) / n); }
  const pose = (p, lift, flat) => mat4(p.x, p.y + lift * (flat ? 0.3 : 1), p.z, flat ? 0.25 : 0, p.a, 0, p.k * (flat ? 1.25 : 1), p.k * (flat ? 0.22 : 1), p.k * (flat ? 1.25 : 1));
  const base = new THREE.Matrix4(), meshes = CROPS[kind]().map(([geo, mat, size, lift]) => {
    const m = new THREE.InstancedMesh(geo, mat, spots.length); m.userData = { size, lift };
    spots.forEach((p, i) => m.setMatrixAt(i, pose(p, lift, false).multiply(base.makeScale(size, size, size))));
    m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m;
  });
  const flat = new Set();
  return (crushed, z) => {
    for (const m of meshes) m.visible = -z > a - 90 && -z < b + 14;
    const set = (id, on) => { const i = at.get(id); for (const m of meshes) { const { size, lift } = m.userData; m.setMatrixAt(i, pose(spots[i], lift, on).multiply(base.makeScale(size, size, size))); m.instanceMatrix.needsUpdate = true; } };
    for (const id of crushed) if (at.has(id) && !flat.has(id)) { flat.add(id); set(id, true); }
    for (const id of flat) if (!crushed.has(id)) { flat.delete(id); set(id, false); } // 다시 시작하면 되살아난다
  };
}

// 감나무: 길 옆에 서서 길 위로 가지를 뻗는다
function tree(scene, s, side) {
  const n = Math.hypot(1, pathDx(s)), x = pathX(s) + side * 5.6 / n, z = -s + side * 5.6 * pathDx(s) / n, wood = [], leaf = [], fruit = [];
  const limb = (from, to, r0, r1) => { const a = new THREE.Vector3(...from), c = new THREE.Vector3(...to), mid = a.clone().lerp(c, 0.5).add(new THREE.Vector3(0, 0.35, 0)); wood.push(dye(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, c), 8, (r0 + r1) / 2, 7), 0x5b4636)); return c; };
  const g = new THREE.Group(); g.position.set(x, ground(x, z), z);
  wood.push(dye(new THREE.CylinderGeometry(0.3, 0.52, 4.4, 10, 3).translate(0, 1.9, 0), 0x5b4636));
  for (let i = 0; i < 9; i++) {
    const over = i < 5, a = over ? Math.PI * (side > 0 ? 1 : 0) + (i - 2) * 0.3 : i * 1.7, R = over ? 5 + (i % 3) * 1.2 : 2.6, end = limb([0, 3.6 + (i % 3) * 0.25, 0], [Math.cos(a) * R, 5.5 + noise(i, s) * 0.9, Math.sin(a) * R], 0.2, 0.08);
    for (let k = 0; k < 20; k++) { const t = 0.35 + 0.65 * noise(k * 1.7, i + s), px = end.x * t + (noise(k, i * 3) - 0.5) * 1.8, py = 4 + (end.y - 4) * t + 0.35 + noise(i, k * 3) * 0.9, pz = end.z * t + (noise(k * 2, i) - 0.5) * 1.8;
      leaf.push(mat4(px, py, pz, noise(k, i) * 3, k * 2.1, noise(i, k) * 2, 0.3 + 0.28 * noise(k, s)));
      if (k % 2 === 0) fruit.push(mat4(px, py - 0.4, pz, 0, k, 0, 0.3)); }
  }
  const mesh = new THREE.Mesh(mergeGeometries(wood.map(q => q.toNonIndexed())), std({ roughness: 0.95 })); g.add(mesh);
  const many = (geo, mat, list, tint) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((q, i) => { m.setMatrixAt(i, q); if (tint) m.setColorAt(i, tint(i)); }); g.add(m); };
  const c = new THREE.Color();
  many(leafGeo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.55 }), leaf, i => c.setHSL(0.06 + 0.2 * noise(i * 1.3, s), 0.62, 0.33 + 0.1 * noise(i, 4)));
  many(kakiGeo(), std({ roughness: 0.3 }), fruit);
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); scene.add(g); return g;
}
const leafGeo = new THREE.SphereGeometry(1, 7, 5).scale(1, 0.34, 0.75);
let kaki; const kakiGeo = () => (kaki ??= mergeGeometries([dye(new THREE.SphereGeometry(1, 20, 14).scale(1, 0.82, 1), 0xf0601a), ...[0, 1, 2, 3].map(i => dye(new THREE.SphereGeometry(0.42, 8, 6).scale(1, 0.22, 0.7).translate(0.36, 0.76, 0).rotateY(i * Math.PI / 2), 0x6f8a3a))]));
// 터진 홍시: 가장자리가 울퉁불퉁한 납작한 덩어리
const splatGeo = () => { const g = new THREE.SphereGeometry(1, 36, 10, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), r = 0.8 + 0.13 * Math.sin(a * 5 + 1) + 0.1 * Math.sin(a * 8); p.setXYZ(i, p.getX(i) * r, p.getY(i) * 0.13, p.getZ(i) * r); } g.computeVertexNormals(); return g; };

function persimmons(scene) {
  const list = OBSTACLES.filter(o => o.kind === 'persimmon'); if (!list.length) return () => {};
  const skin = std({ roughness: 0.28 }), jam = new THREE.MeshPhysicalMaterial({ color: 0xe8480f, roughness: 0.12, clearcoat: 1 }), spot = splatGeo(), disc = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
  const trees = list.filter((_, i) => i % 3 === 1).map((o, i) => ({ g: tree(scene, o.s, i % 2 ? 1 : -1), s: o.s }));
  const items = list.map(o => {
    const fruit = new THREE.Mesh(kakiGeo(), skin), mark = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: 0x3a1206, transparent: true, depthWrite: false })), jelly = new THREE.Mesh(spot, jam), p = dropAt(o, 0), y = ground(p.x, p.z);
    fruit.castShadow = jelly.receiveShadow = true; mark.position.set(p.x, y + 0.09, p.z); jelly.position.set(p.x, y + 0.02, p.z); jelly.rotation.y = o.s * 3; scene.add(fruit, mark, jelly); return { o, fruit, mark, jelly, y };
  });
  return (time, z) => {
    for (const t of trees) t.g.visible = -z > t.s - 110 && -z < t.s + 14;
    for (const { o, fruit, mark, jelly, y } of items) {
      const near = -z > o.s - 80 && -z < o.s + 12, p = dropAt(o, time); fruit.visible = near && p.splat === 0; mark.visible = near && p.warn > 0.02; jelly.visible = near && p.splat > 0.02;
      if (!near) continue;
      const shake = p.falling ? 0 : p.warn * 0.09 * Math.sin(time * 34); fruit.position.set(p.x + shake, y + 0.3 + p.y, p.z); fruit.scale.setScalar(p.falling || p.warn ? 0.4 : 0.32);
      mark.scale.setScalar(0.35 + 0.6 * p.warn); mark.material.opacity = 0.62 * p.warn; jelly.scale.setScalar(p.r * (0.25 + 0.75 * p.splat));
    }
  };
}

export function buildPlots(scene) {
  const fields = (STAGE.fields ?? []).map(f => field(scene, f)), drop = persimmons(scene);
  return (time, z, crushed) => { for (const tick of fields) tick(crushed, z); drop(time, z); };
}

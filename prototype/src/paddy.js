// 논둑길과 벼, 끊어진 다리의 발판, 벌통과 벌떼. 자리와 판정은 track.js와 sim.js가 정한다
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { snowball } from './rollers.js';
import { dye } from './snail.js';
import { beeBody, beeWings, buildHives } from './bees.js';
import { finePaddies, fineRamps } from './levee.js';
import { STAGE, RAMP, base, canalWater, deck, ground, height, leveeOff, noise, pathDist, pathDx, pathX, pathYaw } from './track.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
const mat4 = (x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz)).clone();
const at = (s, side) => { const n = Math.hypot(1, pathDx(s)); return [pathX(s) + side / n, -s + side * pathDx(s) / n]; };
const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, ...o });
const tl = new THREE.TextureLoader(), tex = (name, srgb) => { const t = tl.load(`${import.meta.env.BASE_URL}tex/${name}`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
function many(scene, geo, mat, list, tint) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, list.length), c = new THREE.Color();
  list.forEach((q, i) => { m.setMatrixAt(i, q); if (tint) m.setColorAt(i, tint(c, i)); });
  m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m;
}

// 논둑: 윗길은 다져진 흙, 어깨는 풀, 옆면은 비스듬히 논바닥까지 내려간다
function bank(scene, c, mat) {
  const rows = Math.ceil((c.b - c.a + 0.8) / 0.5), pos = [], uv = [], col = [], idx = [], k = new THREE.Color(), soil = new THREE.Color(0xc9a274), rut = new THREE.Color(0x8d6a48), grass = new THREE.Color(0x7f9c46), wet = new THREE.Color(0x5a4330);
  const cut = [-3, -2, -1, -0.72, -0.4, 0, 0.4, 0.72, 1, 2, 3], W = cut.length;
  for (let i = 0; i <= rows; i++) {
    const s = c.a - 0.4 + (c.b - c.a + 0.8) * i / rows, mid = leveeOff(s), top = deck(...at(s, mid)) ?? base(s), low = base(s) - 1.25, drop = top - low;
    for (const u of cut) {
      const a = Math.abs(u), wob = (noise(s * 0.7, u * 3 + 9) - 0.5) * 0.35, out = a <= 1 ? a * (c.half + 0.12) : c.half + 0.12 + (a - 1) / 2 * (0.5 + drop * 0.62) + wob, side = mid + Math.sign(u) * out;
      const y = a <= 1 ? top + 0.02 - (a === 0.4 ? 0.035 : 0) - (a === 1 ? 0.07 : 0) : top - drop * (a - 1) / 2 + (a === 2 ? 0.12 : 0), [x, z] = at(s, side);
      pos.push(x, y, z); uv.push(x * 0.16 + (a > 1 ? y * 0.16 : 0), z * 0.16 + (a > 1 ? y * 0.1 : 0));
      const g = noise(s * 1.3, u * 4);
      if (a === 3) k.copy(wet); else if (a === 2) k.copy(grass).lerp(wet, 0.25 + 0.4 * g); else if (a === 1) k.copy(grass).lerp(soil, 0.35 * g); else k.copy(soil).lerp(rut, a === 0.4 ? 0.75 : 0.25 * g);
      col.push(k.r * 1.5, k.g * 1.5, k.b * 1.5);
    }
    if (i < rows) for (let j = 0; j < W - 1; j++) { const q = i * W + j; idx.push(q, q + 1, q + W, q + 1, q + W + 1, q + W); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; scene.add(m);
}
// 벼 한 포기: 가늘게 휘는 잎 여러 장. 가을에는 이삭이 고개를 숙인다
function rice(ripe, stub) {
  const parts = Array.from({ length: 9 }, (_, i) => {
    const h = 0.75 + 0.35 * noise(i, 2), g = new THREE.PlaneGeometry(0.07, h, 1, 4).translate(0, h / 2, 0), p = g.attributes.position, lean = 0.25 + 0.4 * noise(i * 2, 5), col = new Float32Array(p.count * 3), a = new THREE.Color(ripe ? 0x8f8a34 : 0x4f8a2c), b = new THREE.Color(ripe ? 0xe0b64a : 0xa8d25a), c = new THREE.Color();
    for (let k = 0; k < p.count; k++) { const v = p.getY(k) / h; p.setX(k, p.getX(k) * (1 - 0.85 * v)); p.setY(k, p.getY(k) * (1 - 0.12 * v * lean)); p.setZ(k, lean * v * v * h); c.copy(a).lerp(b, v).toArray(col, k * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.rotateY(i * 2.4).translate(Math.sin(i * 2.4) * 0.06, 0, Math.cos(i * 2.4) * 0.06); return g.toNonIndexed();
  });
  if (ripe && !stub) for (let i = 0; i < 4; i++) parts.push(dye(new THREE.CapsuleGeometry(0.035, 0.22, 3, 6).rotateX(0.9).translate(0, 0.88, 0.32).rotateY(i * 1.6), 0xe8b93c).toNonIndexed());
  const g = mergeGeometries(parts); g.computeVertexNormals(); return g;
}

function paddies(scene, phone) {
  const list = STAGE.canals.filter(c => c.levee), stub = STAGE.frozen; if (!list.length) return () => {};
  const dirt = std({ map: tex('forest_ground_04_Diffuse.webp', true), normalMap: tex('forest_ground_04_nor_gl.webp'), roughness: 0.95, side: THREE.DoubleSide }), ripe = ['autumn', 'dusk'].includes(STAGE.theme), clump = stub ? rice(true, true).scale(0.9, 0.42, 0.7) : rice(ripe), leaf = std({ side: THREE.DoubleSide, roughness: 0.6 }), meshes = [];
  if (stub) dirt.userData.snow = 'smoothstep(.35,.8,sUp)*.62'; // 겨울 논: 베고 남은 그루터기만 얼음 위로 나온다
  const time = { value: 0 }; // 바람에 이삭과 잎이 물결친다
  leaf.onBeforeCompile = sh => { sh.uniforms.uT = time; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 ip = instanceMatrix[3].xyz; transformed.x += sin(uT*1.7 + ip.x*.35 + ip.z*.22)*.16*position.y*position.y;'); };
  const blade = new THREE.ConeGeometry(0.03, 0.42, 3).translate(0, 0.2, 0), tuft = mergeGeometries([0, 1, 2, 3, 4].map(i => dye(blade.clone().rotateZ(0.35 + 0.1 * (i % 2)).rotateY(i * 1.3), i % 2 ? 0x6f9a35 : 0x93b84a)));
  for (const c of list) {
    bank(scene, c, dirt);
    const y = canalWater(c), spots = [], grass = [], gap = phone ? 1.35 : 1.05;
    // 줄 맞춰 심은 벼. 논둑과 두렁 가까이는 비운다
    for (let s = c.a + 1.8; s < c.b - 1.6; s += gap) for (const dir of [-1, 1]) for (let d = 0; d < 21; d += 0.8) {
      const reach = c.half + 1.1 + (c.arch + 1) * 0.62 * Math.sin(Math.PI * (s - c.a) / (c.b - c.a)), side = leveeOff(s) + dir * (reach + d); if (Math.abs(Math.abs(side) - 14) < 0.9) continue;
      const [x, z] = at(s, side), n = noise(x * 2.3, z * 2.3); spots.push(mat4(x + (n - 0.5) * 0.16, y - 0.12, z, 0, n * 6.3, 0, 0.85 + 0.4 * noise(x * 0.2, z * 0.2)));
    }
    for (let s = c.a; s < c.b; s += 0.42) for (const dir of [-1, 1]) { const n = noise(s * 3, dir * 5), side = leveeOff(s) + dir * (c.half + 0.05 + n * 0.5), [x, z] = at(s, side); grass.push(mat4(x, (deck(...at(s, leveeOff(s))) ?? base(s)) - 0.08 - n * 0.25, z, 0, n * 6, 0, 0.6 + 0.7 * n)); }
    // 높은 논둑은 옆면까지 풀로 덮는다
    if (c.high) for (let s = c.a + 2; s < c.b - 2; s += 0.3) for (const dir of [-1, 1]) { const n = noise(s * 7, dir * 3), mid = leveeOff(s), top = deck(...at(s, mid)) ?? base(s), drop = top - base(s) + 0.6, u = 0.08 + 0.85 * n, [x, z] = at(s, mid + dir * (c.half + 0.12 + u * (0.5 + drop * 0.62))); grass.push(mat4(x, top - drop * u - 0.12, z, 0, n * 40, 0, 0.9 + 0.8 * noise(s * 3, dir))); }
    meshes.push([many(scene, clump, leaf, spots, (k, i) => k.setHSL(0.2, 0.12, 0.8 + 0.18 * noise(i * 0.31, 2))), c], [many(scene, tuft, std({ side: THREE.DoubleSide }), grass), c]);
    meshes.forEach(([m]) => { m.castShadow = m.geometry === tuft; });
  }
  return (t, s) => { time.value = t; for (const [m, c] of meshes) m.visible = c.b > s - 14 && c.a < s + 95; };
}

// 끊어진 다리: 오르막 발판과 빨간 화살표, 건너편에 남은 부러진 널
function ramps(scene) {
  const board = [], bar = [], arrow = [], chev = new THREE.Shape([[-0.5, -0.35], [0, 0.15], [0.5, -0.35], [0.5, 0.05], [0, 0.55], [-0.5, 0.05]].map(q => new THREE.Vector2(...q)));
  for (const c of STAGE.canals) if (c.jump) {
    const yaw = s => pathYaw(s);
    for (let s = c.a - RAMP; s <= c.a + 0.2; s += 0.42) { const [x, z] = at(s, 0), y = deck(x, z) ?? base(s), up = ((deck(...at(Math.min(c.a, s + 0.2), 0)) ?? y) - (deck(...at(s - 0.2, 0)) ?? y)) / 0.4; board.push(mat4(x, y - 0.05, z, Math.atan(up), yaw(s) + (noise(s * 3, 1) - 0.5) * 0.04, 0, c.half * 2 + 0.2 * noise(s, 4), 0.1, 0.38)); }
    for (let s = c.b + 0.1; s < c.b + 1.6; s += 0.42) { const [x, z] = at(s, (noise(s, 8) - 0.5) * 0.5); board.push(mat4(x, height(x, z) + 0.05, z, 0.05, yaw(s) + (noise(s * 5, 2) - 0.5) * 0.2, 0, c.half * (1.5 + 0.4 * noise(s, 3)), 0.09, 0.36)); }
    for (const side of [-1, 1]) for (const s of [c.a - RAMP + 0.3, c.a - 2.4, c.a - 0.1, c.b + 0.4]) { const [x, z] = at(s, side * (c.half + 0.12)), y = height(x, z); bar.push(mat4(x, Math.max(y, base(s)) - 0.3, z, (noise(s, side) - 0.5) * 0.12, 0, (noise(side, s) - 0.5) * 0.12, 0.09, 2.2, 0.09)); }
    // 달려들 길바닥에 그린 화살표
    for (let s = c.a - 23; s < c.a - RAMP - 1; s += 3.2) { const [x, z] = at(s, 0); arrow.push({ x, z, s, y: height(x, z) + 0.09 }); }
  }
  if (!board.length) return () => {};
  const wood = new THREE.MeshStandardMaterial({ roughness: 0.82 }); many(scene, new THREE.BoxGeometry(1, 1, 1), wood, board, (k, i) => k.setHSL(0.07 + 0.02 * noise(i, 0), 0.42, 0.2 + 0.1 * noise(i * 0.9, 3)));
  many(scene, new THREE.CylinderGeometry(1, 1.1, 1, 8).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xd8432a, roughness: 0.6 }), bar);
  const paint = new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), geo = new THREE.ShapeGeometry(chev).rotateX(-Math.PI / 2);
  const marks = arrow.map(a => { const m = new THREE.Mesh(geo, paint.clone()); m.position.set(a.x, a.y, a.z); m.rotation.y = pathYaw(a.s); m.scale.setScalar(1.5); scene.add(m); return { m, s: a.s }; });
  return (t, s) => { for (const { m, s: q } of marks) { m.visible = q > s - 8 && q < s + 60; m.material.opacity = 0.35 + 0.5 * Math.max(0, Math.sin(t * 7 - q * 0.9)); } };
}

// 겨울에는 벌떼 대신 큰 눈덩이가 길을 따라 굴러와 쫓는다. 카메라를 가리지 않게 차 오른쪽 뒤에서 나란히 구르고, 따라잡으면 차에 바짝 붙는다
function avalanche(scene) {
  const v = snowball(), K = 2.1, R = 0.72 * K; v.g.scale.setScalar(K); v.g.name = 'avalanche'; scene.add(v.g); let side = 4.4, last = 0;
  return (t, s, sim) => {
    const zone = STAGE.bees.find(([a, b]) => s > a - 40 && s < b + 12), rolling = sim.bee !== null; v.g.visible = !!zone; if (!zone) { side = 4.4; return; }
    if (rolling) last = sim.bee; else if (s < zone[0]) { last = zone[0] - 9; side = 4.4; }
    const near = rolling && s - last < 2.4, q = last + (near ? 0.4 : -0.6); side += ((rolling ? pathDist(sim.x, s) + (near ? R + 0.95 : R + 2) : side) - side) * 0.06;
    const [x, z] = at(q, side); v.g.position.set(x, height(x, z) - 0.05, z); v.g.rotation.y = pathYaw(q) + Math.PI / 2; v.tick(t, q / K, { dir: 1, fast: rolling ? 1 : 0 });
  };
}

// 벌통이 놓인 길가와, 뒤쫓는 벌떼
function apiary(scene, phone, fine) {
  if (!STAGE.bees?.length) return () => {};
  if (STAGE.frozen) return avalanche(scene);
  const box = [], lid = [], slot = [], hives = [];
  for (const [a, b] of STAGE.bees) for (let s = a - 3, i = 0; s < b; s += 7, i++) { const side = (i % 2 ? 1 : -1) * 4.9, [x, z] = at(s, side), y = ground(x, z), r = pathYaw(s) + (noise(s, 3) - 0.5) * 0.5, n = 1 + Math.round(noise(s, 7) * 1.4); hives.push({ x, y: Math.max(y, ground(x + 0.4, z), ground(x - 0.4, z), ground(x, z + 0.4)), z, r, n, k: hives.length }); for (let k = 0; k < n; k++) box.push(mat4(x, y + 0.42 + k * 0.62, z, 0, r, 0, 1.15, 0.58, 0.95)); lid.push(mat4(x, y + 0.18 + n * 0.62, z, 0, r, 0, 1.3, 0.12, 1.1)); slot.push(mat4(x + Math.sin(r) * 0.48, y + 0.26, z + Math.cos(r) * 0.48, 0, r, 0, 0.6, 0.09, 0.03)); }
  const cube = new THREE.BoxGeometry(1, 1, 1), plain = o => new THREE.MeshStandardMaterial({ roughness: 0.75, ...o });
  if (fine) buildHives(scene, hives, !phone); else { many(scene, cube, plain(), box, (k, i) => k.set([0xf3e6c4, 0xf2c14e, 0xbfd8c8][i % 3])); many(scene, cube, plain({ color: 0x8a5a34 }), lid); many(scene, cube, plain({ color: 0x2a1a10 }), slot); }
  // 벌: 앞(+z)부터 머리, 솜털 가슴, 줄무늬 배. 날개는 두 쌍이고 투명하다
  const ball = (r, w, h, l, z, y, c) => dye(new THREE.SphereGeometry(r, w, h).rotateX(Math.PI / 2).scale(1, 0.95, l).translate(0, y, z).toNonIndexed(), c);
  const tail = ball(0.088, 10, 12, 1.6, -0.12, -0.015, 0xf7a91a), p = tail.attributes.position, c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) { const q = [p.getZ(i), p.getZ(i + 1), p.getZ(i + 2)], z = (Math.min(...q) + Math.max(...q)) / 2; c.set(z < -0.225 || Math.floor((z + 0.3) / 0.042) % 2 ? 0x22150c : 0xf7a91a); for (let k = 0; k < 3; k++) c.toArray(tail.attributes.color.array, (i + k) * 3); }
  const feeler = d => dye(new THREE.CylinderGeometry(0.005, 0.008, 0.1, 4).rotateX(0.9).rotateY(d * 0.5).translate(d * 0.035, 0.07, 0.17).toNonIndexed(), 0x22150c);
  const body = mergeGeometries([tail, ball(0.075, 9, 7, 1, 0.045, 0.02, 0xe8b04a), ball(0.052, 8, 6, 0.9, 0.135, 0.01, 0x2b1c12), ...[-1, 1].map(d => ball(0.02, 5, 4, 1, 0.155, 0.02, 0x070504).translate(d * 0.042, 0, 0)), feeler(-1), feeler(1)]);
  const wing = (r, z, tilt) => new THREE.CircleGeometry(r, 10).scale(1, 0.48, 1).rotateX(-Math.PI / 2).translate(r * 0.95, 0, 0).rotateY(tilt).rotateZ(0.35).translate(0.03, 0.08, z), pair = [wing(0.13, 0.05, 0.35), wing(0.09, 0.01, 0.75)];
  const N = phone ? 26 : 44, wings = mergeGeometries([...pair, ...pair.map(g => g.clone().scale(-1, 1, 1))]);
  const [thin, film] = fine ? beeWings() : [];
  const swarm = new THREE.InstancedMesh(fine ? beeBody(!phone) : body, std({ roughness: 0.5, ...(fine && { side: THREE.DoubleSide }) }), N), air = new THREE.InstancedMesh(thin ?? wings, film ?? new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.62, roughness: 0.25, side: THREE.DoubleSide, depthWrite: false }), N);
  swarm.frustumCulled = air.frustumCulled = false; swarm.castShadow = true; swarm.name = 'bees'; if (fine) air.renderOrder = 2; scene.add(swarm, air); let near = 0;
  return (t, s, sim) => {
    const zone = STAGE.bees.find(([a, b]) => s > a - 40 && s < b); swarm.visible = air.visible = !!zone; if (!zone) return;
    // 쫓기 전에는 벌통 둘레를 맴돌고, 쫓을 때는 길을 따라 온다. 가까울수록 차를 에워싼다
    const chasing = sim.bee !== null, at0 = chasing ? sim.bee : zone[0] - 4; near += ((chasing && s - sim.bee < 2.2 ? 1 : 0) - near) * 0.08;
    for (let i = 0; i < N; i++) {
      const a = t * (2.1 + (i % 5) * 0.5) + i * 2.4, r = 0.5 + 1.5 * noise(i * 1.7, 3), side = Math.cos(a) * r * 1.2 + (chasing ? 0 : 3.4), q = at0 + Math.sin(a * 1.3) * r * 0.9 + near * 1.6, [bx, bz] = at(q, side), x = bx + (chasing ? (sim.x - pathX(s)) * 0.8 : 0), y = height(bx, bz) + 1.25 + Math.sin(a * 1.9 + i) * 0.55;
      swarm.setMatrixAt(i, mat4(x, y, bz, 0, pathYaw(q) + Math.PI + Math.cos(a) * 0.6, Math.sin(a) * 0.2, 1.15)); air.setMatrixAt(i, mat4(x, y, bz, 0, pathYaw(q) + Math.PI + Math.cos(a) * 0.6, 0, 1.15, 1.15 * (1 + 0.9 * Math.sin(t * 90 + i)), 1.15));
    }
    swarm.instanceMatrix.needsUpdate = air.instanceMatrix.needsUpdate = true;
  };
}

export function buildPaddies(scene, phone, theme) {
  const ticks = [theme.thru ? finePaddies(scene, phone, theme) : paddies(scene, phone), theme.thru ? fineRamps(scene) : ramps(scene), apiary(scene, phone, theme.thru)];
  return (time, sim) => { for (const tick of ticks) tick(time, -sim.z, sim); };
}

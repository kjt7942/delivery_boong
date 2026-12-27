// 작물과 홍시의 모양만 그린다. 자리·신호·판정은 track.js 값을 따른다
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dye, surface } from './snail.js';
import { cropGeo, cropTexture } from './crops.js';
import { fineCrop, hill } from './cropsfine.js';
import { kakiLeaf, kakiSkin, kakiCalyx, kakiFruit, kakiSplat } from './kaki.js';
import { STAGE, OBSTACLES, DROP_H, dropAt, partsAt, ground, pathX, pathDx, noise } from './track.js';

const { PI, sin, cos, abs, max } = Math;
const clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep;
const C = hex => new THREE.Color(hex), blend = (a, b, u) => a.clone().lerp(b, clamp(u, 0, 1));
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p3 = new THREE.Vector3(), scale = new THREE.Vector3();
const pose = (x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => m.compose(p3.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), scale.set(sx, sy, sz));
const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, ...o });
const wax = (o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, clearcoat: 0.35, clearcoatRoughness: 0.25, ...o });
const batch = (scene, geo, mat, n) => {
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.receiveShadow = true; scene.add(mesh); return mesh;
};

function field(scene, [a, b, kind], crops) {
  if (kind === 'leek' && crops?.twig) kind = 'twig'; // 한겨울에는 파 대신 마른 나뭇가지
  const spots = [];
  const put = (x, z, id) => {
    const r = noise(x * 3.7, z * 3.1), k = 0.83 + 0.36 * r, tilt = id ? 0.13 : 0.23;
    spots.push({ id, x, z, limit: 11.5 + 2.5 * r, tint: new THREE.Color().setRGB(0.87 + 0.13 * r, 0.89 + 0.11 * r, 0.82 + 0.18 * r),
      matrix: pose(x, ground(x, z), z, tilt * (noise(x, z) - 0.5), noise(x * 5, z * 5) * 2 * PI, tilt * (r - 0.5), k, k * (0.94 + 0.17 * noise(x, z * 6)), k).clone() });
  };
  for (const o of OBSTACLES) if (o.kind === 'crop' && o.s > a && o.s < b) partsAt(o, 0).forEach((p, i) => put(p.x, p.z, `${o.s}:${i}`));
  for (let s = a + 1; s < b; s += 2.2) for (const side of [-1, 1]) for (let d = 6.7; d < 12; d += 1.5) {
    const dx = pathDx(s), n = Math.hypot(1, dx); put(pathX(s) + side * d / n, -s + side * d * dx / n);
  }

  const mat = crops ? crops[kind] : kind === 'leek' ? wax({ side: THREE.DoubleSide, roughness: 0.75, clearcoat: 0.08, sheen: 0.25, sheenColor: C(0xa8c76b) })
    : std({ side: THREE.DoubleSide, roughness: 0.93, map: cropTexture(), bumpMap: cropTexture(), bumpScale: 0.018 });
  const near = crops?.fine ? 2 : 1, geos = crops ? [fineCrop(kind, 0), fineCrop(kind, near), fineCrop(kind, near, true), hill(near)] : [cropGeo(kind, false), cropGeo(kind, true), cropGeo(kind, false, true)];
  const meshes = geos.map((geo, i) => {
    const mesh = batch(scene, geo, i > 2 ? crops.soil : mat, spots.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0;
    return mesh;
  });
  meshes[1].castShadow = meshes[2].castShadow = true;
  // 같은 모양의 저해상도 잎과 교체한다. 포기마다 교체 거리를 조금씩 달리한다
  return (crushed, z) => {
    const active = -z > a - 80 && -z < b + 14;
    for (const mesh of meshes) { mesh.visible = false; mesh.count = 0; }
    if (!active) return;
    const x = pathX(-z);
    for (const spot of spots) {
      const dz = z - spot.z;
      if (dz < -12 || dz > 76) continue;
      const near = (spot.x - x) ** 2 + dz * dz < spot.limit ** 2;
      const mesh = meshes[spot.id && crushed.has(spot.id) ? 2 : near ? 1 : 0];
      for (const o of crops && kind !== 'twig' ? [mesh, meshes[3]] : [mesh]) { o.setMatrixAt(o.count, spot.matrix); o.setColorAt(o.count, spot.tint); o.count++; }
    }
    for (const mesh of meshes) if (mesh.count) {
      mesh.visible = true; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true; mesh.computeBoundingSphere();
    }
  };
}

// 납작한 사각형에 가까운 홍시. 어깨는 노랗고 끝 쪽은 익어 짙어진다
const orange = C(0xff9a25), red = C(0xc63112), gold = C(0xffc56d), dark = C(0x574026), dry = C(0x956743);
function skinGeo(detail) {
  return surface(detail ? 22 : 9, detail ? 32 : 14, (u, v) => {
    const a = 2 * PI * v, lat = PI * u, r = sin(lat) ** 0.78 * (0.97 + 0.041 * cos(4 * a + 0.12) * sin(lat));
    const y = cos(lat) * 0.73 - 0.1 * (1 - 2 * u) * (1 - sin(lat)) ** 5;
    const fleck = noise(u * 174, v * 132), tone = blend(orange, red, 0.08 + 0.71 * u + 0.13 * noise(u * 9, v * 13));
    return [r * cos(a), y, r * sin(a), blend(tone, fleck > 0.86 ? dark : gold, fleck > 0.86 ? 0.19 : 0.13 * (1 - u)), v, u];
  });
}

const calyx = mergeGeometries([
  dye(new THREE.CylinderGeometry(0.031, 0.064, 0.25, 6).translate(0.035, 0.72, 0), 0x624126),
  ...Array.from({ length: 4 }, (_, i) => {
    const a = i * PI / 2 + 0.24;
    return surface(8, 4, (u, v) => {
      const w = (2 * v - 1) * 0.23 * sin(PI * (0.16 + 0.84 * u)) ** 0.72;
      const r = 0.045 + 0.62 * u, curl = 0.11 * u ** 3 + 0.045 * sin(u * 17 + v * 6) * u;
      return [cos(a) * r - sin(a) * w, 0.66 + curl - 0.25 * u + abs(w) * 0.3, sin(a) * r + cos(a) * w,
        blend(dark, dry, 0.14 + 0.56 * u + 0.22 * sin(v * PI) ** 5), v, u];
    });
  }),
]);
const fruitLow = mergeGeometries([skinGeo(false), calyx]);

const canopy = surface(6, 4, (u, v) => {
  const d = 2 * v - 1, w = 0.33 * sin(PI * u) ** 0.78 * d * (1 - 0.25 * u);
  return [w, 0.12 * sin(u * PI) - 0.12 * u * u - 0.12 * abs(w) + 0.035 * sin(u * 18) * d * d, u,
    blend(C(0x557b30), C(0xabb65f), 0.49 * (1 - abs(d)) ** 5 + 0.18 * (1 + cos(28 * u - abs(d) * 3))), v, u];
});

function tree(scene, cluster, side, crops) {
  const s = cluster[Math.floor(cluster.length / 2)].s, dx = pathDx(s), n = Math.hypot(1, dx);
  const x = pathX(s) + side * 5.8 / n, z = -s + side * 5.8 * dx / n, y = ground(x, z);
  const g = new THREE.Group(); g.position.set(x, y, z);
  const wood = [], leaves = [], fruits = [];
  const bark = C(0x514033), ridge = C(0x93806a);
  const limb = (from, to, r0, r1, steps, sides) => {
    const start = new THREE.Vector3(...from), end = new THREE.Vector3(...to);
    const mid = start.clone().lerp(end, 0.5); mid.y += r0 * 1.5; mid.x += r0;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const around = max(1, Math.round(r0 * 5)), along = max(1, Math.round(start.distanceTo(end) / 1.6)); // 껍질 무늬를 두르는 횟수
    const axis = new THREE.Vector3(0, 0, 1), normal = new THREE.Vector3(), up = new THREE.Vector3();
    wood.push(surface(steps, sides, (u, v) => {
      const point = curve.getPoint(u), tangent = curve.getTangent(u), a = v * 2 * PI;
      normal.crossVectors(tangent, axis).normalize(); up.crossVectors(normal, tangent).normalize();
      const grain = 0.5 + 0.5 * sin(a * (sides < 10 ? 4 : 9) + 0.48 * sin(13 * u + 2 * a));
      const r = mix(r0, r1, u) * (1 + 0.21 * grain + 0.07 * cos(3 * a + 4 * u));
      point.addScaledVector(normal, r * cos(a)).addScaledVector(up, r * sin(a));
      if (crops) return [point.x, point.y, point.z, new THREE.Color().setScalar(1.15 + 0.6 * grain), v * around, u * along];
      return [point.x, point.y, point.z, blend(bark, ridge, 0.16 + 0.55 * grain + 0.17 * noise(u * 11, v * 19)), v, u];
    }));
    return curve;
  };

  const fork = [-0.1 * side, 5.63, 0.14];
  limb([0.12 * side, -0.23, 0], fork, 0.47, 0.17, 16, 18);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4, l = 0.57 + 0.4 * noise(i, s);
    limb([0, 0.55, 0], [l * cos(a), -0.08, l * sin(a)], 0.15, 0.018, 5, 7);
  }
  // 잔가지 하나와 거기 달린 잎. bears(j): 그 잎자리에 감도 달리는지
  const spray = (at, b, i, k, l, rise, bears) => {
    const twig = limb(at.toArray(), [at.x + cos(b) * l, at.y + rise, at.z + sin(b) * l], 0.062, 0.011, 5, 6);
    for (let j = 0; j < 8; j++) {
      const r = twig.getPoint(0.26 + 0.102 * j), len = 0.48 + 0.40 * noise(k * 4 + j, i);
      leaves.push(pose(r.x, r.y, r.z, -0.35 + 1.18 * noise(i + j, k), b + (j % 2 ? -0.9 : 0.9), 0.47 * sin(i + j), len).clone());
      if (bears(j)) {
        limb(r.toArray(), [r.x, r.y - 0.13, r.z], 0.023, 0.014, 2, 5);
        fruits.push(pose(r.x, r.y - 0.33, r.z, 0.13 * sin(i), k, -0.18, 0.23 + 0.11 * noise(i, k)).clone());
      }
    }
  };
  // 떨어질 홍시가 달린 가지: 길 위로 휘어 오르다가 감 무게로 처진다. 길 위에는 잎만 달아 떨어질 감과 헷갈리지 않게 한다
  cluster.forEach((o, c) => {
    const p = dropAt(o, 0), tip = [p.x - x, ground(p.x, p.z) - y + DROP_H + 0.65, p.z - z], out = Math.atan2(tip[2], tip[0]);
    const bough = limb(fork, [tip[0] * 0.7, tip[1] + 0.95, tip[2] * 0.75], 0.17, 0.06, 12, 9), droop = limb(bough.getPoint(1).toArray(), tip, 0.06, 0.02, 7, 6);
    for (let k = 0; k < 8; k++) {
      const at = k < 5 ? bough.getPoint(0.36 + 0.15 * k) : droop.getPoint(0.25 + 0.3 * (k - 5)), b = out + (k % 2 ? -1 : 1) * (0.6 + 0.4 * noise(c + 11, k));
      spray(at, b, c + 11, k, k < 5 ? 1.25 : 0.85, 0.12 + 0.3 * noise(k, c + s), j => k < 2 && j % 4 === 1);
    }
    for (let j = 0; j < 5; j++) leaves.push(pose(...tip, 0.1 + 0.5 * noise(j, c), out + j * 1.26, 0.3 * sin(j * 3), 0.5 + 0.25 * noise(c, j)).clone()); // 꼭지 둘레 잎
  });

  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, l = 1.5 + noise(i, s) * 2.2;
    const ex = l * cos(a), ey = 5.9 + noise(s, i) * 1.65, ez = l * sin(a);
    const branch = limb([0, 3.55 + 0.22 * i, 0], [ex, ey, ez], 0.18, 0.024, 10, 8);
    for (let k = 0; k < 5; k++) {
      const at = branch.getPoint(0.43 + 0.125 * k);
      const b = a + (k % 2 ? -1 : 1) * (0.65 + 0.38 * noise(i, k));
      spray(at, b, i, k, 1.38, 0.42 + 0.35 * noise(k, i), j => crops ? (j * 3 + i + k) % 7 === 0 : j === 3 && (i + k) % 2 === 0); // 가지마다 감이 주렁주렁
    }
  }
  if (crops) { // 나무 밑에 떨어진 감잎과 감
    const lay = (X, Z, lift, ...q) => { const h = ground(X, Z); if (abs(h - y) < 2.4) return pose(X - x, h - y + lift, Z - z, ...q).clone(); };
    for (let i = 0; i < 60; i++) { const a = i * 2.4 + s, d = 0.8 + 6.2 * Math.sqrt(noise(i * 1.3, s)), m = lay(x + d * cos(a), z + d * sin(a), 0.03, 0.5 * (noise(i, 3) - 0.5), a * 3, 0.5 * (noise(3, i) - 0.5), 0.55 + 0.35 * noise(i, 9)); if (m) leaves.push(m); }
    for (let i = 0; i < 5; i++) { const a = i * 1.7 + s, d = 1 + 1.3 * noise(i, s + 2), m = lay(x + d * cos(a), z + d * sin(a), 0.2, 0.5 + noise(i, 4), a, 0.7, 0.3); if (m) fruits.push(m); }
  }
  const trunk = new THREE.Mesh(mergeGeometries(wood), crops ? crops.bark : std({ roughness: 0.94, side: THREE.DoubleSide }));
  trunk.castShadow = trunk.receiveShadow = true; g.add(trunk);
  const white = i => new THREE.Color().setScalar(0.82 + 0.3 * noise(i, s)), gild = i => new THREE.Color().setRGB(1, 0.8 + 0.35 * noise(i, 4), 0.8 + 0.3 * noise(i, s));
  for (const [geo, mat, list, tint] of crops ? [
    ...[0, 1].map(red => [crops.leaf[red], crops.leafMat, leaves.filter((_, i) => (noise(i * 0.7, s) > 0.42) == red), white]),
    [crops.fruit, crops.fruitMat, fruits, gild],
  ] : [
    [canopy, std({ side: THREE.DoubleSide }), leaves, i => new THREE.Color().setHSL(0.11 + 0.12 * noise(i, s), 0.46, 0.45 + 0.18 * noise(i, 7))],
    [fruitLow, std({ roughness: 0.38, side: THREE.DoubleSide }), fruits, i => new THREE.Color().setRGB(0.87 + 0.13 * noise(i, s), 0.65 + 0.35 * noise(i, 4), 0.82)],
  ]) {
    const mesh = batch(g, geo, mat, list.length);
    list.forEach((matrix, i) => { mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, tint(i)); });
    mesh.castShadow = geo === canopy || !!crops; mesh.computeBoundingSphere();
  }
  scene.add(g); return { g, s };
}

// 둥근 과육 덩어리, 눌어붙은 껍질, 꼭지, 흩어진 즙을 한 번에 그린다
function splatGeo() {
  const pulp = C(0xee6728), juice = C(0xaf330c), flesh = C(0xf99842);
  const jelly = surface(8, 36, (u, v) => {
    const a = v * 2 * PI, r = u * (0.71 + 0.082 * sin(a * 2 + 0.7) + 0.053 * cos(a * 3) + 0.025 * sin(a * 6 + 1));
    const swell = 0.19 + 0.057 * cos(a * 2 + u * 7) * sin(PI * u) + 0.03 * sin(6 * a) * u;
    return [r * cos(a), 0.014 + swell * (1 - u ** 1.5) ** 1.05, r * sin(a),
      blend(pulp, u < 0.67 ? flesh : juice, 0.13 + 0.27 * u + 0.29 * noise(u * 10, v * 16)), v, u];
  });
  const peel = Array.from({ length: 4 }, (_, i) => surface(6, 4, (u, v) => {
    const w = 2 * v - 1, a = i * 2.4 + w * (0.12 + 0.26 * sin(PI * u)) + 0.11 * cos(u * 5 + i);
    const r = 0.27 + 0.34 * u + 0.09 * noise(i, 5) + 0.036 * cos(v * 13 + i) * u ** 3;
    const y = 0.046 + 0.15 * sin(PI * (0.35 + 0.56 * u)) + (0.07 * w * w - 0.024 * sin(11 * v)) * sin(PI * u);
    return [r * cos(a), y, r * sin(a), blend(red, orange, 0.16 + 0.25 * sin(PI * u) + 0.22 * noise(i + u * 26, v * 19)), v, u];
  }));
  const drips = Array.from({ length: 8 }, (_, i) => {
    const a = i * 2.4 + 0.4, r = 0.68 + 0.42 * noise(i, 42), w = 0.029 + 0.098 * noise(i, 36) ** 1.55;
    return dye(new THREE.SphereGeometry(1, 12, 2, 0, 2 * PI, 0, PI / 2)
      .scale(w * 1.7, w * 0.47, w).rotateY(-a).translate(r * cos(a), 0, r * sin(a)), blend(juice, pulp, 0.61 + 0.27 * noise(i, 13)));
  });
  return mergeGeometries([jelly, ...peel, ...drips, calyx.clone().scale(0.41, 0.32, 0.41).rotateZ(0.31).rotateY(0.65).translate(0.27, 0.023, 0.12)]);
}

function shadowAlpha() {
  const n = 48, data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const r = Math.hypot(2 * (i % n + 0.5) / n - 1, 2 * (Math.floor(i / n) + 0.5) / n - 1);
    data[i * 4 + 1] = 255 * (1 - smooth(r, 0.52, 0.99));
  }
  const tex = new THREE.DataTexture(data, n, n);
  tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; return tex;
}

function persimmons(scene, crops) {
  const list = OBSTACLES.filter(o => o.kind === 'persimmon'); if (!list.length) return () => {};
  if (crops) Object.assign(crops, { leaf: [0, 1].map(red => kakiLeaf(red, crops.fine)), fruit: kakiFruit(crops.fine) });
  const trees = [];
  for (let i = 0; i < list.length; i += 3) trees.push(tree(scene, list.slice(i, i + 3), i % 2 ? 1 : -1, crops));
  const skin = crops ? crops.fruitMat : wax({ clearcoat: 0.8, sheen: 0.4, sheenColor: C(0xff723a), sheenRoughness: 0.55 });
  const skinHi = crops ? kakiSkin(28, 40) : skinGeo(true), stalk = crops ? kakiCalyx(9, 6) : calyx, sepals = crops ? crops.fruitMat : std({ side: THREE.DoubleSide, roughness: 0.91 });
  const stain = crops ? kakiSplat() : splatGeo(), disc = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), alphaMap = shadowAlpha();
  const droplet = dye(new THREE.SphereGeometry(1, 10, 5), 0xf86a24), dp = droplet.attributes.position;
  for (let i = 0; i < dp.count; i++) {
    const x = dp.getX(i), taper = 0.88 + 0.49 * x;
    dp.setXYZ(i, x, dp.getY(i) * taper, dp.getZ(i) * taper);
  }
  droplet.computeVertexNormals();
  const drops = batch(scene, droplet, wax({ roughness: 0.19, clearcoat: 0.75 }), 18 * list.length);
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage); drops.count = 0;
  const items = list.map(o => {
    const p = dropAt(o, 0), y = ground(p.x, p.z), ripeness = noise(o.s, o.side);
    const fruit = new THREE.Group(), body = new THREE.Mesh(skinHi, skin.clone()), cap = new THREE.Mesh(stalk, sepals);
    if (crops) body.material.color.setRGB(1, 0.85 + 0.3 * ripeness, 0.9); else body.material.color.setRGB(0.88 + 0.12 * ripeness, 0.62 + 0.38 * ripeness, 0.77 + 0.20 * ripeness);
    body.castShadow = cap.castShadow = true; fruit.add(body, cap);
    const mark = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: 0x341707, alphaMap, transparent: true, depthWrite: false }));
    const jam = new THREE.Mesh(stain, crops ? Object.assign(crops.fruitMat.clone(), { transparent: true, roughness: 0.42, clearcoat: 0.2, envMapIntensity: 0.3, specularIntensity: 0.4 }) : wax({ side: THREE.DoubleSide, roughness: 0.21, clearcoat: 0.9, transparent: true, depthWrite: false, forceSinglePass: true }));
    const d = 0.45, slope = new THREE.Vector3(ground(p.x - d, p.z) - ground(p.x + d, p.z), 2 * d, ground(p.x, p.z - d) - ground(p.x, p.z + d)).normalize();
    mark.position.set(p.x, y + 0.09, p.z); jam.position.set(p.x, y + 0.04, p.z);
    mark.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), slope);
    jam.quaternion.copy(mark.quaternion); jam.rotateY(o.s * 3);
    jam.receiveShadow = true; scene.add(fruit, mark, jam);
    return { o, fruit, body, cap, mark, jam, y };
  });
  return (time, z) => {
    drops.count = 0;
    for (const { g, s } of trees) g.visible = -z > s - 81 && -z < s + 17;
    for (const { o, fruit, body, cap, mark, jam, y } of items) {
      const near = -z > o.s - 67 && -z < o.s + 13, p = dropAt(o, time);
      const phase = ((time / o.t + o.p) % 1 + 1) % 1, impact = max(0, (phase - 0.52) * o.t);
      const squish = p.splat && impact < 0.105, warn = p.warn;
      fruit.visible = near && (!p.splat || squish); mark.visible = near && warn > 0.02; jam.visible = near && p.splat > 0.02;
      if (!near) continue;
      body.castShadow = cap.castShadow = abs(z - p.z) < 23;
      if (fruit.visible) {
        const f = p.falling ? clamp((phase - 0.42) * 10, 0, 1) : squish ? 1 : 0;
        const squash = squish ? smooth(impact, 0, 0.075) : 0, stretch = sin(PI * f / 2);
        const fy = (1 + 0.34 * stretch) * (1 - 0.88 * squash), fx = 1 - 0.09 * stretch + 0.93 * squash;
        const shake = (p.falling || squish ? (1 - f) : 1) * warn * sin(time * 34 + o.s);
        fruit.position.set(p.x + 0.056 * shake, y + 0.31 * fy + p.y, p.z + 0.036 * shake);
        fruit.rotation.set((0.14 * shake + 1.52 * f) * (1 - squash), o.s + f * 2.1, 0.19 * shake + 0.48 * sin(PI * f));
        fruit.scale.set(0.40 * fx, 0.40 * fy, 0.40 * fx);
      }
      mark.scale.setScalar(0.35 + 0.6 * warn); mark.material.opacity = 0.73 * warn;
      if (jam.visible) {
        const spread = smooth(impact, 0, 0.27);
        jam.scale.set(p.r * mix(0.42, 1.13, spread), mix(1.13, 0.74, spread), p.r * mix(0.42, 1.13, spread));
        jam.material.opacity = p.splat * smooth(impact, 0, 0.1);
        if (impact < 0.52 && abs(z - p.z) < 32) for (let i = 0; i < 18; i++) {
          const a = i * 2.39996 + o.s, t = impact - 0.027 * noise(i, o.s);
          const lift = 1.15 + 1.8 * noise(i, o.s + 3), speed = 1.3 + 2.2 * noise(i, o.s + 7);
          const rise = t * (lift - 6 * t);
          if (rise <= 0) continue;
          const r = 0.24 + t * speed, size = (0.011 + 0.065 * noise(i, o.s + 9) ** 1.6) * (1 - t * 1.1);
          const x = p.x + r * cos(a), dz = p.z + r * sin(a);
          const pitch = Math.atan2(lift - 12 * t, speed), stretch = 1.38 + 1.75 * noise(i * 2.1, o.s);
          drops.setMatrixAt(drops.count++, pose(x, ground(x, dz) + 0.085 + rise, dz, 0, -a, pitch, size * stretch, size, size));
        }
      }
    }
    drops.visible = drops.count > 0;
    if (drops.count) { drops.instanceMatrix.needsUpdate = true; drops.computeBoundingSphere(); }
  };
}

export function buildPlots(scene, crops) {
  const fields = (STAGE.fields ?? []).map(f => field(scene, f, crops)), drop = persimmons(scene, crops);
  return (time, z, crushed) => { for (const tick of fields) tick(crushed, z); drop(time, z); };
}

import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

// 지도 카메라는 늘 38칸 넘게 떨어져 있다. 그 거리에서 화면 한 점이 안 되는 차이(err칸)까지만 면을 줄인다
// 법선, 색, 무늬 자리처럼 정점에 든 값도 모두 견주어 음영과 무늬를 지킨다. 물처럼 비치는 것은 그대로 둔다. 다른 장면과 나눠 쓰는 형상은 그대로 두고 지도 것만 바꾼다
const WEIGHT = 0.3; // 크면 음영을 엄하게 지키고, 작으면 더 깎는다
export const thinReady = MeshoptSimplifier.ready;
export function thinAll(root, err) {
  if (!MeshoptSimplifier.supported) return;
  const uses = new Map(); root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh || [o.material].flat().some(m => m.transparent) || o.geometry.groups.length > 1 || Object.keys(o.geometry.morphAttributes).length) return;
    let k = o.matrixWorld.getMaxScaleOnAxis();
    if (o.isInstancedMesh) k *= o.userData.scale ?? Infinity; // 크기를 모르는 묶음은 건드리지 않는다
    const u = uses.get(o.geometry) ?? { k: 0, list: [] }; u.k = Math.max(u.k, k); u.list.push(o); uses.set(o.geometry, u);
  });
  for (const [geo, { k, list }] of uses) { // 땅(contact)은 이득이 적어 그대로 둔다
    if ((geo.index ?? geo.attributes.position).count < 180 || geo.attributes.contact || !(k > 0 && k < Infinity) || Object.values(geo.attributes).some(a => a.isInterleavedBufferAttribute)) continue;
    const g = geo.index ? geo.clone() : mergeVertices(geo, 1e-6), p = g.attributes.position, kept = Object.keys(g.attributes).filter(n => n !== 'position');
    const weights = kept.flatMap(n => Array(g.attributes[n].itemSize).fill(WEIGHT)), w = weights.length, at = new Float32Array(p.count * w); let c = 0;
    for (const n of kept) { const a = g.attributes[n]; for (let q = 0; q < a.itemSize; q++, c++) for (let i = 0; i < p.count; i++) at[i * w + c] = a.getComponent(i, q); }
    const [index] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(g.index.array), p.array, 3, at, w, weights, null, 0, err / k, ['ErrorAbsolute', 'Permissive', 'Prune']);
    g.setIndex(new THREE.BufferAttribute(p.count < 65536 ? new Uint16Array(index) : index, 1));
    for (const o of list) o.geometry = g;
  }
}

// 같은 모양은 한 번에 그리되 카메라가 이동할 때 보이는 것만 앞에서부터 채운다.
export function mapBatches(parent, sun) {
  const batches = [], tiles = [], view = new THREE.Frustum(), vp = new THREE.Matrix4(), lens = new THREE.Matrix4(), at = new THREE.Vector3(1e9, 0, 0), turn = new THREE.Quaternion(), ROOM = 4; // 화면보다 ROOM칸 넓게 골라 두고, 카메라가 그만큼 움직였을 때만 다시 고른다
  function add(geo, mat, list, tint, cast) {
    // 병합하면서 풀린 정점 중 법선과 색까지 같은 것만 다시 공유한다.
    if (!geo.index && geo.attributes.position.count > 200) geo = mergeVertices(geo, 1e-6);
    geo.computeBoundingSphere();
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    mesh.castShadow = cast; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.scale = Math.max(...list.map(m => m.getMaxScaleOnAxis()));
    const cells = new Map();
    list.forEach((matrix, i) => {
      const sphere = geo.boundingSphere.clone().applyMatrix4(matrix);
      // 화면 밖 수관이 드리우는 그림자와 바람에 휘는 잎까지 남긴다.
      sphere.radius += 0.55;
      const shadow = sphere.center.clone();
      if (cast) shadow.addScaledVector(sun, -Math.max(0, sphere.center.y + sphere.radius + 0.6) / sun.y);
      const key = Math.floor(sphere.center.x / 22);
      if (!cells.has(key)) cells.set(key, { bounds: new THREE.Box3(), items: [] });
      const cell = cells.get(key);
      for (const p of [sphere.center, shadow]) {
        cell.bounds.expandByPoint(p.clone().addScalar(sphere.radius));
        cell.bounds.expandByPoint(p.clone().subScalar(sphere.radius));
      }
      cell.items.push({ matrix, sphere, shadow, color: tint && tint(new THREE.Color(), i) });
    });
    const batch = { mesh, cells, lit: 0, total: 0 };
    if (cast) {
      mesh.onBeforeShadow = () => { mesh.count = batch.total; };
      mesh.onAfterShadow = () => { mesh.count = batch.lit; };
    }
    batches.push(batch); parent.add(mesh);
  }
  function terrain(mesh) {
    mesh.geometry.computeBoundingBox(); tiles.push(mesh);
  }
  function visible({ sphere, shadow }) {
    for (const plane of view.planes) if (plane.distanceToPoint(sphere.center) < -sphere.radius &&
      plane.distanceToPoint(shadow) < -sphere.radius) return false;
    return true;
  }
  function update(camera) {
    camera.updateMatrixWorld();
    if (at.distanceTo(camera.position) < ROOM - 0.5 && turn.angleTo(camera.quaternion) < 0.003 && lens.equals(camera.projectionMatrix)) return;
    at.copy(camera.position); turn.copy(camera.quaternion); lens.copy(camera.projectionMatrix);
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    view.setFromProjectionMatrix(vp); for (const p of view.planes) p.constant += ROOM;
    for (const tile of tiles) tile.visible = view.intersectsBox(tile.geometry.boundingBox);
    for (const batch of batches) {
      const { mesh, cells } = batch, outside = [];
      let n = 0;
      const append = item => {
        mesh.setMatrixAt(n, item.matrix);
        if (item.color) mesh.setColorAt(n, item.color);
        n++;
      };
      for (const { bounds, items } of cells.values()) {
        if (!view.intersectsBox(bounds)) continue;
        for (const item of items) {
          if (view.intersectsSphere(item.sphere)) append(item);
          else if (mesh.castShadow && visible(item)) outside.push(item);
        }
      }
      // 화면에 그림자만 닿는 물체는 그림자 패스에서만 그린다.
      mesh.count = batch.lit = n;
      outside.forEach(append);
      batch.total = n; mesh.visible = n > 0;
      if (!n) continue;
      for (const a of [mesh.instanceMatrix, mesh.instanceColor]) if (a) {
        a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true;
      }
    }
  }
  return { add, update, terrain };
}

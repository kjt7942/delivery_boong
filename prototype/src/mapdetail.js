import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// 같은 모양은 한 번에 그리되 카메라가 이동할 때 보이는 것만 앞에서부터 채운다.
export function mapBatches(parent, sun) {
  const batches = [], tiles = [], view = new THREE.Frustum(), vp = new THREE.Matrix4(), last = new THREE.Matrix4();
  function add(geo, mat, list, tint, cast) {
    // 병합하면서 풀린 정점 중 법선과 색까지 같은 것만 다시 공유한다.
    if (!geo.index && geo.attributes.position.count > 200) geo = mergeVertices(geo, 1e-6);
    geo.computeBoundingSphere();
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    mesh.castShadow = cast; mesh.receiveShadow = true; mesh.frustumCulled = false;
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
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (last.equals(vp)) return;
    last.copy(vp); view.setFromProjectionMatrix(vp);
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

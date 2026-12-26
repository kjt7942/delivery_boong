// 심은 것 가운데 화면에 들어온 것만 그린다. 묶음(InstancedMesh)마다 보이는 것을 앞으로 모으고, 화면 카메라가 그릴 때만 그 수만큼 그린다
// 그림자와 물에 비친 모습에는 화면 밖의 것도 필요해서 전부 그린다
import * as THREE from 'three';

export function packer(camera) {
  const look = new THREE.Matrix4(), view = new THREE.Frustum(), M = new THREE.Matrix4(), ball = new THREE.Sphere(), was = new THREE.Vector3(1e9, 0, 0), turn = new THREE.Quaternion(); let frame = 0;
  const open = c => { // 자리마다 감싸는 공을 구해 둔다
    const m = c.m, n = m.count, g = c.geo; if (!g.boundingSphere) g.computeBoundingSphere();
    c.base = m.instanceMatrix.array.slice(); c.tint = m.instanceColor?.array.slice(); c.ball = new Float32Array(n * 4); c.kept = new Uint8Array(n).fill(1); c.wide = new Uint8Array(n); c.n = n;
    for (let i = 0; i < n; i++) { ball.copy(g.boundingSphere).applyMatrix4(M.fromArray(c.base, i * 16)); c.ball.set([ball.center.x, ball.center.y, ball.center.z, ball.radius * 1.15], i * 4); }
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor?.setUsage(THREE.DynamicDrawUsage);
    m.onBeforeRender = (r, s, cam) => { if (cam === camera) m.count = c.n; }; m.onAfterRender = () => { m.count = n; };
  };
  const check = c => {
    if (!c.ball) open(c); const { ball: b, kept, wide, m } = c, n = kept.length, P = view.planes, near = P[5].normal, nd = P[5].constant; let need = false, count = 0;
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const x = b[j], y = b[j + 1], z = b[j + 2]; let e = near.x * x + near.y * y + near.z * z + nd; const deep = Math.max(0, e);
      for (let k = 0; k < 4; k++) { const p = P[k], q = p.normal, d = q.x * x + q.y * y + q.z * z + p.constant; if (d < e) e = d; }
      e += b[j + 3]; if (e > -0.6 - 0.03 * deep && !kept[i]) need = true; count += wide[i] = e > -2.5 - 0.1 * deep ? 1 : 0; // 넉넉히 담아 두어 자주 고쳐 담지 않는다
    }
    if (!need && c.n - count <= Math.max(6, n * 0.25)) return;
    const to = m.instanceMatrix.array, hue = m.instanceColor?.array; let a = 0, z = count;
    for (let i = 0; i < n; i++) { const k = wide[i] ? a++ : z++; for (let q = 0, o = i * 16, t = k * 16; q < 16; q++) to[t + q] = c.base[o + q]; if (hue) for (let q = 0; q < 3; q++) hue[k * 3 + q] = c.tint[i * 3 + q]; kept[i] = wide[i]; }
    c.n = count; m.instanceMatrix.needsUpdate = true; if (hue) m.instanceColor.needsUpdate = true;
  };
  return list => {
    camera.updateMatrixWorld(); view.setFromProjectionMatrix(look.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const all = was.distanceTo(camera.position) > 1.2 || turn.angleTo(camera.quaternion) > 0.06; was.copy(camera.position); turn.copy(camera.quaternion); frame++; // 순간이동하면 한꺼번에, 평소에는 세 프레임에 나눠 살핀다
    list.forEach((c, i) => { if (c.m.visible && c.m.instanceMatrix.count > 5 && (all || !c.ball || (i + frame) % 3 === 0)) check(c); });
  };
}

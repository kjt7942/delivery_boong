// 심은 것을 포기마다 카메라와의 거리에 맞는 모양으로 그린다. 코앞은 정밀한 모양, 멀수록 가벼운 모양이고 화면 밖은 그리지 않는다
// 그림자와 물에 비친 모습은 화면 밖의 것도 필요해서, 화면에는 안 보이는 가벼운 묶음이 따로 맡는다
import * as THREE from 'three';

export const STEPS = [14, 34, 64], SHADE = [9, 20, 36], MIRROR = 2, SHADOW = 6; // 모양이 바뀌는 거리. 그림자는 SHADE에서 바뀐다. MIRROR: 물에 비칠 때만 그리는 레이어, SHADOW: shadows.js의 멈춘 그림자 레이어
const BACK = 20, MOVE = 0.8, TURN = 0.04, HOLD = 6, WINDOW = 30; // 카메라가 이만큼 움직이거나 돌면 다시 고른다. HOLD: 그림자 묶음을 다시 고르는 간격, WINDOW: 해가 비추는 창의 반폭(main.js의 SW)
const crowds = [];

// geos: [코앞, 0단계, 1단계, 2단계]. null인 단계는 그리지 않는다
export function crowd(scene, geos, mat, mats, { cast, receive, tint, mirror, far, grade }) { // grade: 이보다 작은 것은 작은 만큼 더 가까이서부터 가벼운 모양을 쓴다
  const n = mats.length, base = new Float32Array(n * 16), ball = new Float32Array(n * 4), B = new THREE.Sphere(), c = new THREE.Color(), hue = tint && new Float32Array(n * 3), tiny = new Float32Array(n).fill(1);
  if (!geos[0].boundingSphere) geos[0].computeBoundingSphere();
  mats.forEach((m, i) => { m.toArray(base, i * 16); B.copy(geos[0].boundingSphere).applyMatrix4(m); ball.set([B.center.x, B.center.y, B.center.z, B.radius * 1.15 + 0.1], i * 4); if (grade) tiny[i] = Math.min(3, Math.max(1, grade / B.radius)); if (tint) tint(c, i).toArray(hue, i * 3); });
  const make = (g, ghost) => {
    if (!g) return null;
    const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.frustumCulled = false; m.receiveShadow = receive; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (hue) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    m.layers.set(ghost ? SHADOW : 1); if (ghost) { m.castShadow = cast; m.userData.still = true; if (mirror) m.layers.enable(MIRROR); if (!cast) m.layers.disable(SHADOW); }
    scene.add(m); return m;
  };
  crowds.push({ n, base, ball, hue, tiny, far, mirror, near: geos.map(g => make(g)), ghost: mirror ? [make(geos[2], true)] : cast ? geos.map(g => make(g, true)) : [], // 물에 비치는 큰 것은 모양 하나로 그림자까지 맡는다
    step: new Uint8Array(n), at: new THREE.Vector3(1e9, 0, 0), turn: new THREE.Quaternion() });
}

const put = (c, m, i) => {
  const k = m.count++, a = m.instanceMatrix.array, o = i * 16, t = k * 16; for (let q = 0; q < 16; q++) a[t + q] = c.base[o + q];
  if (c.hue) for (let q = 0; q < 3; q++) m.instanceColor.array[k * 3 + q] = c.hue[i * 3 + q];
};
const send = m => { m.visible = m.count > 0; for (const [a, k] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * k); a.needsUpdate = true; } };
// 거리에 맞는 단계. 경계에서 깜빡이지 않게, 한 번 바뀐 것은 6% 더 움직여야 되돌아간다
export const stepOf = (d, was, at = STEPS) => { let k = 0; while (k < at.length && d > at[k] * (was > k ? 0.94 : 1)) k++; return k; };

const look = new THREE.Matrix4(), view = new THREE.Frustum(); let frame = 0, version = 0, held = 1e9;
const side = new THREE.Vector3(), rise = new THREE.Vector3(), mid = new THREE.Vector3();
export function herd(camera, sun) {
  frame++; view.setFromProjectionMatrix(look.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const { x: X, y: Y, z: Z } = camera.position, P = view.planes;
  if (Math.abs(held - Z) > HOLD) { // 그림자와 반사 묶음은 모두 한 번에 다시 고른다. 따로 고르면 멈춘 그림자를 그때마다 새로 그린다
    held = Z; version++; side.set(0, 1, 0).cross(sun).normalize(); rise.crossVectors(sun, side); mid.set(X, Y, Z - 23); const a = side.dot(mid), h = rise.dot(mid);
    for (const c of crowds) if (c.ghost.length) {
      for (const m of c.ghost) if (m) m.count = 0;
      for (let i = 0, b = 0; i < c.n; i++, b += 4) {
        const x = c.ball[b], y = c.ball[b + 1], z = c.ball[b + 2], w = WINDOW + HOLD + 3 + c.ball[b + 3];
        if (c.mirror ? z - Z > BACK + HOLD || Z - z > c.far : Math.abs(side.x * x + side.y * y + side.z * z - a) > w || Math.abs(rise.x * x + rise.y * y + rise.z * z - h) > w) continue;
        const m = c.ghost[c.mirror ? 0 : stepOf(Math.hypot(x - X, z - Z) * c.tiny[i], 0, SHADE)]; if (m) put(c, m, i);
      }
      for (const m of c.ghost) if (m) send(m);
    }
  }
  crowds.forEach((c, j) => {
    const gone = c.at.distanceTo(camera.position), spun = c.turn.angleTo(camera.quaternion);
    if (gone < MOVE && spun < TURN || gone < MOVE * 2 && spun < TURN * 2 && (j + frame) % 3) return; // 조금 움직였을 때는 세 프레임에 나눠 고른다
    c.at.copy(camera.position); c.turn.copy(camera.quaternion); for (const m of c.near) if (m) m.count = 0;
    for (let i = 0, b = 0; i < c.n; i++, b += 4) {
      const x = c.ball[b], y = c.ball[b + 1], z = c.ball[b + 2], r = c.ball[b + 3], ahead = Z - z;
      if (ahead < -BACK || ahead > c.far) continue;
      const d = Math.hypot(x - X, y - Y, z - Z), room = r + MOVE * 2 + TURN * 2 * d; let seen = true;
      for (let k = 0; k < 4 && seen; k++) { const p = P[k], q = p.normal; seen = q.x * x + q.y * y + q.z * z + p.constant > -room; }
      const k = c.step[i] = stepOf(d * c.tiny[i], c.step[i]); if (seen && c.near[k]) put(c, c.near[k], i);
    }
    for (const m of c.near) if (m) send(m);
  });
  return version;
}

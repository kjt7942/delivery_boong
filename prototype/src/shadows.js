// 움직이지 않는 그림자는 저장해 두고, 움직이는 것(차, 짐, 나비, 낙엽)의 그림자만 매번 그 위에 그린다
// 저장한 그림은 해가 비추는 창이 한 칸 옮겨 가거나, 보이는 구간이 바뀌거나, 1초가 지나면 다시 그린다
import * as THREE from 'three';

const MOVING = 5, STILL = 6; // 그림자 카메라만 보는 레이어 번호. 화면 카메라는 0과 1만 본다
export function sortCasters(root) { root.traverse(o => { if (o.isMesh && o.castShadow) o.layers.enable(o.userData.still ? STILL : MOVING); }); }

export function stillShadows(renderer, sun, sunDir) {
  const sm = renderer.shadowMap, draw = sm.render, sh = sun.shadow, gl = renderer.getContext(), texel = (sh.camera.right - sh.camera.left) / sh.mapSize.x, step = texel * Math.round(1.5 / texel);
  const right = new THREE.Vector3(0, 1, 0).cross(sunDir).normalize(), up = new THREE.Vector3().crossVectors(sunDir, right), p = new THREE.Vector3();
  let kept = null, live = null, was = '', key = '', age = 0;
  const copy = () => { // 지우는 대신 저장한 깊이를 옮겨 온다
    renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, renderer.properties.get(kept).__webglFramebuffer);
    gl.blitFramebuffer(0, 0, kept.width, kept.height, 0, 0, kept.width, kept.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.clear(gl.COLOR_BUFFER_BIT);
  };
  sm.render = (lights, scene, camera) => {
    if (lights[0] !== sun || (!sm.autoUpdate && !sm.needsUpdate)) return draw.call(sm, lights, scene, camera);
    const layers = sh.camera.layers, clear = renderer.clear;
    if (!kept || key !== was || ++age > 60) { layers.set(STILL); sh.map = kept; draw.call(sm, lights, scene, camera); kept = sh.map; was = key; age = 0; }
    if (!live) { live = new THREE.WebGLRenderTarget(kept.width, kept.height); live.depthTexture = kept.depthTexture.clone(); renderer.initRenderTarget(live); }
    layers.set(MOVING); sh.map = live; renderer.clear = copy;
    try { draw.call(sm, lights, scene, camera); } finally { renderer.clear = clear; }
  };
  // 해의 창을 그림자 화소에 딱 맞춰 옮긴다. seen: 보이는 구간의 상태
  return { aim(x, y, z, seen) {
    const [a, b, c] = [right, up, sunDir].map(v => Math.round(p.set(x, y, z).dot(v) / step));
    sun.target.position.set(0, 0, 0).addScaledVector(right, a * step).addScaledVector(up, b * step).addScaledVector(sunDir, c * step); key = `${a},${b},${c},${seen}`;
  } };
}

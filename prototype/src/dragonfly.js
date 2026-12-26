// 잠자리: 논 위를 맴돌다 휙 옮겨 가고, 몇 마리는 풀 끝에 앉아 있다가 차가 오면 날아오른다. 몸길이 약 1(실물 4cm). 앞이 +z
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise } from './track.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
function wingSkin() { // 그물맥과 앞쪽 끝의 까만 점
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d'); g.beginPath(); g.moveTo(4, 70); g.bezierCurveTo(120, 20, 380, 6, 492, 36); g.bezierCurveTo(520, 70, 470, 128, 330, 146); g.bezierCurveTo(190, 156, 60, 120, 4, 88); g.closePath();
  g.fillStyle = 'rgba(206,222,224,.13)'; g.fill(); g.save(); g.clip(); g.strokeStyle = 'rgba(22,18,14,.88)';
  const bow = (u, v) => [4 + u * 500, 78 - 58 * Math.sin(Math.min(1, u * 1.15) * 1.5) * (1 - v) + v * 72 * Math.sin(Math.min(1, u * 1.3) * 1.5) * (1 - 0.35 * u)]; // u: 뿌리에서 끝, v: 앞 가장자리에서 뒤
  for (let k = 0; k <= 8; k++) { g.lineWidth = k < 2 ? 4 : 2; g.beginPath(); for (let i = 0; i <= 40; i++) { const [x, y] = bow(i / 40, (k / 8) ** 1.2); g[i ? 'lineTo' : 'moveTo'](x, y); } g.stroke(); }
  g.lineWidth = 1.3; for (let k = 0; k < 8; k++) for (let i = 2; i < 40; i++) { const u = (i + (k % 2) * 0.5 + 0.3 * Math.sin(i * 7 + k * 3)) / 40, a = bow(u, (k / 8) ** 1.2), b = bow(u + 0.008, ((k + 1) / 8) ** 1.2); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  g.fillStyle = 'rgba(38,20,10,.96)'; g.beginPath(); g.ellipse(424, 26, 26, 7, 0.05, 0, 7); g.fill(); g.restore(); g.lineWidth = 4; g.strokeStyle = 'rgba(24,18,12,.92)'; g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// 몸: 줄무늬 가슴, 마디마다 띠가 있고 가운데가 잘록한 배, 머리를 덮는 겹눈
function build(red) {
  const C = new THREE.Color(), D = new THREE.Color(), main = red ? 0xb8280f : 0x86a9ba, back = red ? 0x7c3416 : 0x55522a, parts = [];
  const paint = (g0, f) => { const g = g0.toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { f(p.getX(i), p.getY(i), p.getZ(i)); C.toArray(col, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push(g); };
  paint(new THREE.SphereGeometry(0.072, 22, 16).scale(0.92, 1.12, 1.45).rotateX(0.16).translate(0, 0.004, 0.13), (x, y, z) => { const w = z + y * 0.7, k = Math.abs(x) > 0.022 ? Math.max(0, Math.cos((w - 0.13) * 78)) ** 2 : 0; C.set(back).lerp(D.set(red ? 0xd08a3a : 0xc9c46a), k * 0.85).multiplyScalar(0.75 + 0.35 * (y > 0 ? 1 : 0.4)); }); // 옆구리의 노란 줄
  const seg = [0.050, 0.050, 0.041, 0.031, 0.029, 0.030, 0.031, 0.030, 0.027, 0.021, 0.010], prof = []; for (let i = 0; i <= 60; i++) { const u = i / 60 * 10, k = Math.floor(Math.min(9.999, u)), f = u - k, r = seg[k] + (seg[k + 1] - seg[k]) * f; prof.push(new THREE.Vector2(r * (1 - 0.10 * Math.exp(-(((f < 0.5 ? f : 1 - f) / 0.09) ** 2))), i / 60 * 0.70)); }
  paint(new THREE.LatheGeometry(prof, 12).rotateX(-Math.PI / 2).translate(0, 0.004, 0.062), (x, y, z) => { const u = (0.062 - z) / 0.07, f = u - Math.floor(u), ring = Math.exp(-(((f < 0.5 ? f : 1 - f) / 0.10) ** 2)); C.set(main).lerp(D.set(0x15120e), Math.max(ring * 0.75, u > 7.4 ? 0.96 : 0, y < -0.012 ? 0.6 : 0)); if (u > 7.4 && Math.abs(x) > 0.017 && f > 0.35 && f < 0.7) C.set(red ? 0xd8842a : 0xb9b45a); });
  for (const s of [-1, 1]) { paint(new THREE.ConeGeometry(0.006, 0.05, 5).rotateX(-Math.PI / 2).translate(s * 0.010, 0.004, -0.655), () => C.set(0x15120e)); paint(new THREE.SphereGeometry(0.047, 18, 14).scale(0.98, 1.05, 0.98).translate(s * 0.028, 0.020, 0.258), (x, y) => C.set(red ? 0x8a2412 : 0x2c5a52).lerp(D.set(red ? 0xc8a05a : 0x9fae6a), Math.max(0, 0.35 - (y - 0.0) * 8) * 0.8)); }
  paint(new THREE.SphereGeometry(0.034, 12, 9).scale(1.1, 0.95, 0.9).translate(0, -0.008, 0.292), (x, y) => C.set(y > -0.012 ? 0xb9b45a : 0x4a4520)); // 얼굴
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const a = s * (0.55 + 0.2 * k); paint(new THREE.CylinderGeometry(0.005, 0.007, 0.10, 5).rotateZ(a).translate(s * 0.065, -0.075, 0.19 - k * 0.04), () => C.set(0x17120c)); paint(new THREE.CylinderGeometry(0.003, 0.005, 0.09, 5).rotateZ(-a * 0.4).translate(s * (0.092 + 0.010 * k), -0.150, 0.19 - k * 0.04), () => C.set(0x17120c)); }
  return mergeGeometries(parts);
}
export function dragonflies(scene, homes, red) { // homes: { x, y, z, s, sit } 맴도는 자리나 앉는 자리
  if (!homes.length) return () => {};
  const wing = (z, w, yaw) => [-1, 1].map(s => new THREE.PlaneGeometry(0.66, w, 6, 1).rotateX(-Math.PI / 2).translate(0.35, 0.066, 0).rotateY(yaw).scale(s, 1, 1).translate(0, 0, z)), n = homes.length;
  const body = new THREE.InstancedMesh(build(red), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38 }), n), beat = { value: 0 }, skin = new THREE.MeshStandardMaterial({ map: wingSkin(), transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.35, envMapIntensity: 0.7 });
  skin.onBeforeCompile = sh => { sh.uniforms.uBeat = beat; sh.vertexShader = 'uniform float uBeat; attribute float fly;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += abs(position.x) * (fly * .55*sin(uBeat*62. + float(gl_InstanceID)*1.7 + (position.z > .1 ? 0. : 2.4)) - (1.-fly)*.16);'); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= .12;'); };
  const wings = mergeGeometries([...wing(0.165, 0.165, 0.13), ...wing(0.09, 0.20, -0.12)]), fly = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); wings.setAttribute('fly', fly); const air = new THREE.InstancedMesh(wings, skin, n), rise = new Float32Array(n), dir = new Float32Array(n);
  body.frustumCulled = air.frustumCulled = false; body.castShadow = true; body.name = 'dragonfly'; air.renderOrder = 2; // 물보다 나중에 그려야 날개가 가려지지 않는다
  scene.add(body, air);
  return (t, s) => { beat.value = t; let any = false;
    homes.forEach((h, i) => { const seen = Math.abs(h.s - s - 12) < 34; any ||= seen; if (!seen) { S.setScalar(0); M.compose(P.set(h.x, h.y, h.z), Q.identity(), S); body.setMatrixAt(i, M); air.setMatrixAt(i, M); return; }
      const beatAt = t / 2.3 + i * 0.37, k = Math.floor(beatAt), u = Math.min(1, (beatAt - k) / 0.22), e = u * u * (3 - 2 * u), spot = (j, o) => (noise(j * 3.7 + i * 11.3, o) - 0.5) * 2; // 2.3초마다 새 자리로 휙 옮긴다
      rise[i] += ((h.sit ? Math.abs(h.s - s) < 6 : 1) - rise[i]) * 0.06; const w = rise[i], at = o => spot(k - 1, o) + (spot(k, o) - spot(k - 1, o)) * e, x = h.x + at(1) * 2.6 * w, y = h.y + (h.sit ? 1.1 : 0) * w + at(5) * 0.45 * w + 0.03 * Math.sin(t * 5 + i) * w, z = h.z + at(9) * 2.6 * w;
      const want = Math.atan2(spot(k, 1) - spot(k - 1, 1), spot(k, 9) - spot(k - 1, 9)); dir[i] = w > 0.05 ? dir[i] + Math.atan2(Math.sin(want - dir[i]), Math.cos(want - dir[i])) * 0.12 : dir[i] || i * 2.1;
      fly.setX(i, Math.min(1, w * 3)); M.compose(P.set(x, y, z), Q.setFromEuler(E.set(h.sit ? -0.25 * (1 - w) : 0.12 * (1 - e), dir[i], 0, 'YXZ')), S.setScalar(1)); body.setMatrixAt(i, M); air.setMatrixAt(i, M); });
    body.visible = air.visible = any; if (any) body.instanceMatrix.needsUpdate = air.instanceMatrix.needsUpdate = fly.needsUpdate = true; };
}

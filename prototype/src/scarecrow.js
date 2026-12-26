// 허수아비: 막대에 헌 저고리를 입히고 짚을 채웠다. 자루 머리에 먹으로 얼굴을 그리고 밀짚모자를 씌웠다. 앞이 +z, 키 약 3.6
// 새 쫓는 줄: 논을 가로질러 반짝이는 은빛 붉은빛 띠
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { farmWood, timber } from './farmyard.js';
import { Builder, GOLD, TAU, V, arc, between, frames, mix, random } from './plants.js';
import { surface } from './snail.js';
import { instanced, plant, uTime } from './world.js';

const C = new THREE.Color(), { sin, cos, PI, max, min, abs } = Math;
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), random(41)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const weave = (g, S, a) => { for (let i = 0; i < S; i += 2) { g.fillStyle = `rgba(0,0,0,${a})`; g.fillRect(i, 0, 1, S); g.fillRect(0, i, S, 1); g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(i + 1, 0, 1, S); } };
const cloth = () => canvas(256, 256, (g, r) => { // 물 빠진 격자무늬 천
  g.fillStyle = '#e9e2d2'; g.fillRect(0, 0, 256, 256); for (const [w, p, c] of [[26, 64, 'rgba(120,50,40,.50)'], [8, 64, 'rgba(40,50,90,.55)']]) for (let i = 0; i < 4; i++) { g.fillStyle = c; g.fillRect(i * p + (w < 10 ? 42 : 4), 0, w, 256); g.fillRect(0, i * p + (w < 10 ? 42 : 4), 256, w); }
  weave(g, 256, 0.09); for (let i = 0; i < 40; i++) { const x = r() * 256, y = r() * 256, q = 14 + r() * 40, k = g.createRadialGradient(x, y, 0, x, y, q); k.addColorStop(0, r() < 0.5 ? 'rgba(255,250,235,.20)' : 'rgba(90,66,40,.16)'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(x - q, y - q, q * 2, q * 2); } });
const face = () => canvas(512, 256, (g, r) => { // 삼베 자루에 먹으로 그린 얼굴. 그림 가운데(u .5)가 앞이다
  g.fillStyle = '#c9ab78'; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 512; i += 4) { g.fillStyle = `rgba(80,54,24,${0.10 + r() * 0.12})`; g.fillRect(i, 0, 2, 256); } for (let i = 0; i < 256; i += 4) { g.fillStyle = `rgba(250,228,180,${0.08 + r() * 0.12})`; g.fillRect(0, i, 512, 2); }
  g.strokeStyle = g.fillStyle = 'rgba(28,18,12,.92)'; g.lineCap = 'round'; const line = (w, d) => { g.lineWidth = w; g.stroke(new Path2D(d)); };
  line(8, 'M200 92Q216 78 238 90'); line(8, 'M274 90Q296 78 312 92'); for (const x of [220, 292]) { g.beginPath(); g.ellipse(x, 116, 8, 11, 0, 0, 7); g.fill(); } line(5, 'M256 116Q246 142 260 146'); line(7, 'M214 166Q256 200 298 166'); line(4, 'M210 160L218 172M302 160L294 172');
  for (const x of [196, 316]) { const k = g.createRadialGradient(x, 150, 2, x, 150, 24); k.addColorStop(0, 'rgba(206,70,44,.62)'); k.addColorStop(1, 'rgba(206,70,44,0)'); g.fillStyle = k; g.fillRect(x - 24, 126, 48, 48); } });
const plait = () => canvas(256, 256, (g, r) => { for (let y = 0; y < 256; y += 16) for (let x = 0; x < 256; x += 16) { const k = 0.72 + 0.28 * r(), odd = (x + y) / 16 % 2; g.fillStyle = `rgb(${226 * k},${188 * k},${112 * k})`; g.fillRect(x, y, 16, 16); g.strokeStyle = 'rgba(86,54,16,.55)'; g.lineWidth = 1.5; for (let i = 0; i <= 16; i += 4) { g.beginPath(); odd ? (g.moveTo(x + i, y), g.lineTo(x + i, y + 16)) : (g.moveTo(x, y + i), g.lineTo(x + 16, y + i)); g.stroke(); } } });

function shirt(fine) {
  const fold = (a, u, s) => 0.022 * sin(a * 5 + s) * u + 0.014 * sin(a * 11 + u * 7 + s) * u, m = fine ? 2 : 1, white = k => C.setScalar(k);
  const trunk = surface(12 * m, 22 * m, (u, v) => { const a = v * TAU, neck = min(1, u / 0.12), k = 0.14 + (1 - 0.14) * sin(neck * PI / 2), x = cos(a) * (0.40 + 0.13 * u) * k * (1 + fold(a, u, 1)), z = sin(a) * (0.22 + 0.13 * u) * max(k, 0.55) * (1 + fold(a, u, 3)); return [x, 2.56 - 0.10 * abs(x) * (1 - u) - 1.12 * max(0, u - 0.06) + 0.03 * sin(a * 3 + 1) * u, z, white(0.78 + 0.22 * sin(a * 5 + 1 + PI / 2) * u), v * 3, u * 1.6]; });
  const sleeve = s => surface(14 * m, 12 * m, (u, v) => { const a = v * TAU * s, r = 0.155 + 0.055 * u + 0.012 * sin(u * 21 + a * 2), sag = 0.10 * sin(u * PI) + 0.07 * u; return [s * (0.30 + 1.05 * u), 2.42 - sag + cos(a) * r - (cos(a) < 0 ? 0.10 * u : 0), sin(a) * r * 0.9, white(0.82 + 0.18 * cos(a * 3 + u * 9)), v * 1.3, u * 2]; });
  const lap = surface(10, 2, (u, v) => [-0.10 + 0.17 * u + (v - 0.5) * 0.085, 2.50 - 0.95 * u, 0.245 + 0.115 * u + 0.012, white(1.12), v * 0.2, u * 1.4]); return mergeGeometries([trunk, sleeve(1), sleeve(-1), lap]); // 앞섶
}
function straws(fine) { // 소매 끝, 목, 저고리 밑으로 삐져나온 짚
  const r = random(63), b = new Builder(), put = (p, yaw, lean, L) => { const c = mix([0.46, 0.34, 0.14], [0.84, 0.68, 0.34], r()), w = fine ? 0.011 : 0.022; b.sheet(frames(arc(p, yaw, lean, between(r, 0.1, 0.7), L, 3), V(-cos(yaw), 0.4, -sin(yaw)), between(r, -1, 1)), 1, (t, u) => ({ x: u * w * (1 - 0.4 * t), z: 0, u: u * 0.5 + 0.5, v: t, c: c.map(v => v * (0.6 + 0.4 * t)) }), [0, 0, 0.45, 0.7]); }, n = fine ? 46 : 16;
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = i * GOLD, d = 0.13 * Math.sqrt(i / n); put(V(s * 1.25, 2.30 + cos(a) * d, sin(a) * d), (s > 0 ? 0 : PI) + between(r, -0.4, 0.4), between(r, 1.3, 1.9), between(r, 0.26, 0.48)); }
  for (let i = 0; i < n; i++) { const a = i * GOLD; put(V(cos(a) * 0.09, 2.52, sin(a) * 0.09), a, between(r, 1.2, 1.8), between(r, 0.14, 0.26)); } for (let i = 0; i < n * 1.6; i++) { const a = i * GOLD, d = 0.42 * Math.sqrt(i / n / 1.6); put(V(cos(a) * d, 1.52, sin(a) * d * 0.6), a, between(r, 2.4, 3.0), between(r, 0.24, 0.44)); }
  return b.build();
}
export function strawHats(scene, at, fine) { // 챙이 y 3.05에 놓이는 밀짚모자
  const hat = new THREE.LatheGeometry([[0.001, 3.42], [0.10, 3.415], [0.19, 3.38], [0.255, 3.29], [0.29, 3.16], [0.315, 3.10], [0.46, 3.07], [0.62, 3.05], [0.70, 3.065], [0.71, 3.05], [0.62, 3.025], [0.30, 3.07]].map(p => new THREE.Vector2(...p)).reverse(), fine ? 40 : 20), p = hat.attributes.position, uv = hat.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z), a = Math.atan2(z, x); p.setY(i, p.getY(i) + max(0, d - 0.34) * (0.13 * sin(a * 2 + 0.6) + 0.05 * sin(a * 5))); uv.setXY(i, uv.getX(i) * 9, d * 3.4 + p.getY(i)); } hat.computeVertexNormals();
  instanced(scene, hat.rotateX(0.06), new THREE.MeshStandardMaterial({ map: plait(), roughness: 0.85, side: THREE.DoubleSide }), at); instanced(scene, new THREE.CylinderGeometry(0.318, 0.325, 0.085, 28, 1, true).translate(0, 3.135, 0).rotateX(0.06), new THREE.MeshStandardMaterial({ color: 0x9c2f22, roughness: 0.8 }), at);
}
export function scarecrows(scene, spots, fine) { // spots: { x, y, z, r, k }
  if (!spots.length) return;
  const at = spots.map(q => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.03 * sin(q.k * 5), q.r, 0.05 * sin(q.k * 3 + 1), 'YXZ')).setPosition(q.x, q.y, q.z)), m = fine ? 2 : 1, white = () => C.setScalar(1), coat = [0xffffff, 0xb9cfe0, 0xe8c890, 0xc4d6b0];
  instanced(scene, mergeGeometries([timber(4.2, 0.11, 0.11, 2, fine).translate(0, 0.9, -0.05), timber(2.8, 0.085, 0.085, 5, fine).rotateZ(PI / 2).translate(0, 2.40, -0.02)]), farmWood(), at);
  instanced(scene, shirt(fine), new THREE.MeshStandardMaterial({ map: cloth(), vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }), at, { tint: (k, i) => k.set(coat[spots[i].k % 4]) });
  const head = surface(14 * m, 18 * m, (u, v) => { const a = (v - 0.25) * TAU, th = u * PI, y = cos(th), q = sin(th), k = 1 + 0.03 * sin(a * 4 + y * 6) - (u > 0.86 ? 0.25 * (u - 0.86) / 0.14 : 0); return [-cos(a) * q * 0.30 * k, 2.90 + y * 0.35, sin(a) * -q * -0.29 * k, white(), v, 1 - u]; });
  instanced(scene, head, new THREE.MeshStandardMaterial({ map: face(), roughness: 0.95, side: THREE.DoubleSide }), at);
  strawHats(scene, at, fine);
  plant(scene, Object.assign([straws(fine)], { grass: true }), at, 0, { fade: false });
}
export function birdTape(scene, lines, fine) { // lines: [시작, 끝] 말뚝 꼭대기. 바람에 꼬였다 풀리며 번쩍인다
  if (!lines.length) return; const pos = [], side = [], uv = [], idx = [], n = fine ? 90 : 40;
  lines.forEach(([a, b], k) => { const o = pos.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= 0.28 * sin(PI * t); for (const s of [-1, 1]) { pos.push(p.x, p.y, p.z); side.push(s, t * a.distanceTo(b), k); uv.push(s * 0.5 + 0.5, t); } if (i < n) { const q = o + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('edge', new THREE.Float32BufferAttribute(side, 3)); g.setIndex(idx);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.75, envMapIntensity: 1.4, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => { sh.uniforms.uTime = uTime; const twist = 'float tw = edge.y*3.1 + edge.z*2. + 1.3*sin(uTime*2.1 + edge.y*.55 + edge.z*3.) + .5*sin(uTime*6.3 + edge.y*1.9);';
    sh.vertexShader = 'uniform float uTime; attribute vec3 edge; varying float vSide;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', `${twist} vec3 objectNormal = vec3(-sin(tw), cos(tw), .15);`).replace('#include <begin_vertex>', 'vec3 transformed = position + edge.x*.034*vec3(cos(tw), sin(tw), 0.); transformed.y += .05*sin(uTime*2.7 + edge.y*.8 + edge.z); vSide = step(0., cos(tw + .6));');
    sh.fragmentShader = 'varying float vSide;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = gl_FrontFacing ? vec3(.82,.05,.04) : vec3(.86,.88,.90);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular = min(reflectedLight.directSpecular*.35, vec3(2.2));'); };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.layers.set(1); scene.add(mesh);
}

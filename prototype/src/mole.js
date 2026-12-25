// 차고에서만 쓰는 정교한 두더지 운전사. 주행 중에는 pickup.js의 가벼운 모델을 쓴다
// 좌표는 pickup.js의 mole 그룹 기준: 얼굴 중심 (0, .44, -.03), 핸들 중심 (0, .298, -.345)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = (...p) => new THREE.Vector3(...p), sides = [-1, 1];
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });
const canvasMap = (w, h, draw, rx = 1, ry = 1, srgb = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
};
const tube = (pts, r, seg = 24, ring = 12) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), seg, r, ring);

// 털: 살갗을 법선 쪽으로 조금씩 부풀린 껍질을 겹쳐 그리고, 껍질마다 가는 기둥만 남긴다. 정점의 fur가 길이를 정한다
const LAYERS = 14;
function furMaterial(shell) {
  const m = std(0xffffff, { vertexColors: true, roughness: 0.95 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute float fur; varying vec3 vSkin; varying float vLay;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vSkin = position; vLay = ${shell ? `(float(gl_InstanceID) + 1.) / ${LAYERS}.` : '0.'};
      transformed += (normal * vLay + vec3(0., -.55, .25) * vLay * vLay) * fur;`);
    sh.fragmentShader = `varying vec3 vSkin; varying float vLay;
      float fh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 fq = vSkin * 260., fc = floor(fq); float fr = fh(fc);
      if (vLay > 0. && (fr < vLay * .92 || length(fract(fq) - .5) > .78 - vLay * .42)) discard;
      diffuseColor.rgb *= (.74 + .34 * vLay) * (.93 + .14 * fr);`);
  };
  m.customProgramCacheKey = () => 'mole-fur' + shell; return m;
}

export function buildMole(add, mole, straw, towelColor) {
  const skin = furMaterial(false), coat = furMaterial(true), pink = new THREE.MeshPhysicalMaterial({ color: 0xe89a94, roughness: 0.38, clearcoat: 0.5 }), black = new THREE.MeshPhysicalMaterial({ color: 0x0d0a09, roughness: 0.06, clearcoat: 1 });
  const white = std(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.4 }), ivory = new THREE.MeshPhysicalMaterial({ color: 0xfff4dc, roughness: 0.3, clearcoat: 0.6 }), line = std(0x3a211b), brass = std(0xd9a441, { metalness: 0.9, roughness: 0.28 });
  const furry = (geo, parent) => {
    add(geo, skin, 0, 0, 0, parent);
    const s = new THREE.InstancedMesh(geo, coat, LAYERS), I = new THREE.Matrix4(); for (let i = 0; i < LAYERS; i++) s.setMatrixAt(i, I);
    s.receiveShadow = true; parent.add(s);
  };
  // 색과 털 길이를 정점마다 넣는다
  const coatOf = (geo, f) => {
    const p = geo.attributes.position, col = new Float32Array(p.count * 3), fur = new Float32Array(p.count), v = V(), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { fur[i] = f(v.fromBufferAttribute(p, i), c); c.toArray(col, i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('fur', new THREE.BufferAttribute(fur, 1)); return geo;
  };
  const BROWN = new THREE.Color(0x7a5a47), DARK = new THREE.Color(0x59402f), CREAM = new THREE.Color(0xe2bd98), ROSE = new THREE.Color(0xe8826e), ss = THREE.MathUtils.smoothstep;

  // ── 얼굴 ──
  const face = new THREE.Group(); face.position.set(0, 0.44, -0.03); mole.add(face);
  const SNOUT = V(0, -0.2, -1).normalize(), CHEEK = sides.map(s => V(s * 0.62, -0.42, -0.72).normalize()), EYE = sides.map(s => V(s * 0.44, 0.2, -0.9).normalize());
  const radius = d => 0.162 * (1 + 0.78 * Math.max(0, d.dot(SNOUT)) ** 9 + CHEEK.reduce((a, c) => a + 0.13 * Math.max(0, d.dot(c)) ** 10, 0) - EYE.reduce((a, e) => a + 0.05 * Math.max(0, d.dot(e)) ** 60, 0));
  const on = (x, y, z, lift = 0) => { const d = V(x, y, z).normalize(); return d.multiplyScalar(radius(d) + lift); };
  const skull = new THREE.SphereGeometry(1, 80, 60), sp = skull.attributes.position, d = V();
  for (let i = 0; i < sp.count; i++) { d.fromBufferAttribute(sp, i).normalize(); const r = radius(d); sp.setXYZ(i, d.x * r, d.y * r, d.z * r); }
  skull.computeVertexNormals();
  coatOf(skull, (v, c) => {
    const n = v.clone().normalize(), muzzle = ss(n.dot(SNOUT) + 0.1 * Math.max(0, -n.y), 0.80, 0.93), eye = Math.max(...EYE.map(e => n.dot(e)));
    c.copy(BROWN).lerp(DARK, ss(n.y, 0.1, 0.8) * 0.7).lerp(CREAM, Math.max(muzzle, 0.75 * ss(eye, 0.955, 0.98)));
    c.lerp(ROSE, 0.5 * ss(Math.max(...CHEEK.map(q => n.dot(q))), 0.955, 0.995)); // 발그레한 볼
    return 0.018 * (1 - 0.72 * muzzle) * (1 - ss(eye, 0.965, 0.99)) * (1 - ss(n.dot(SNOUT), 0.972, 0.992)); // 눈가와 코끝은 맨살
  });
  furry(skull, face);
  // 분홍 코와 콧구멍, 웃는 입과 앞니
  const tip = on(SNOUT.x, SNOUT.y, SNOUT.z), nose = add(new THREE.SphereGeometry(0.041, 32, 24), pink, tip.x, tip.y + 0.012, tip.z + 0.004, face); nose.scale.set(1.18, 0.86, 0.8);
  for (const s of sides) add(new THREE.SphereGeometry(0.0085, 12, 10), line, s * 0.018, tip.y + 0.004, tip.z - 0.026, face).scale.set(1, 0.8, 0.6);
  const lip = x => on(x, -0.52 + 1.5 * x * x, -0.85, 0.006);
  add(tube(Array.from({ length: 11 }, (_, i) => lip(-0.3 + i * 0.06).toArray()), 0.0055, 40, 8), line, 0, 0, 0, face); add(tube([[0, tip.y - 0.02, tip.z + 0.012], on(0, -0.36, -0.93, 0.005).toArray(), lip(0).toArray()], 0.0045, 16, 8), line, 0, 0, 0, face);
  for (const s of sides) { const q = on(s * 0.045, -0.60, -0.80, 0.004), t = add(new RoundedBoxGeometry(0.019, 0.026, 0.009, 3, 0.004), ivory, q.x, q.y, q.z, face); t.rotation.x = 0.25; }
  // 눈: 반짝이는 검은 눈동자, 눈꺼풀, 눈썹
  const eyes = [];
  for (const [i, s] of sides.entries()) {
    const e = EYE[i], q = on(e.x, e.y, e.z, 0.004), g = new THREE.Group(); g.position.copy(q); g.lookAt(q.clone().add(e)); face.add(g); eyes.push(g);
    // Object3D.lookAt은 부모 회전을 빼고 본다. 얼굴이 정면일 때 만들므로 +z가 바깥이다
    add(new THREE.SphereGeometry(0.0265, 32, 24), black, 0, 0, 0, g).scale.set(1, 1.12, 0.7);
    add(new THREE.SphereGeometry(0.0078, 14, 12), white, 0.008, 0.011, 0.0165, g); add(new THREE.SphereGeometry(0.0036, 10, 8), white, -0.008, -0.009, 0.0175, g);
    const lid = coatOf(new THREE.SphereGeometry(0.0305, 28, 12, 0, Math.PI * 2, 0, 0.66), (_, c) => { c.copy(CREAM).multiplyScalar(0.8); return 0; }); add(lid, skin, 0, 0, 0, g).scale.set(1, 1.1, 0.75);
    const b = [-0.3, -0.05, 0.25].map((k, n) => on(e.x + s * (0.02 + k * 0.42), e.y + 0.33 + [0, 0.07, 0.06][n], e.z, 0.013).toArray()); add(tube(b, 0.0085, 14, 8), std(0x3b281f), 0, 0, 0, face);
    // 수염, 작은 귀
    const hairs = [-0.02, 0.012, 0.044].map((h, n) => { const a = on(s * 0.27, -0.24 - n * 0.09, -0.95), z = a.clone().add(V(s * 0.12, h * -1.1 + 0.02, 0.035)); return tube([a.toArray(), a.clone().lerp(z, 0.5).add(V(0, 0.008, 0)).toArray(), z.toArray()], 0.0011, 10, 5); });
    add(mergeGeometries(hairs), std(0xf5e6d2), 0, 0, 0, face).castShadow = false;
    const ear = coatOf(new THREE.SphereGeometry(0.05, 28, 20).scale(0.9, 1, 0.42), (_, c) => { c.copy(BROWN); return 0.010; }).rotateY(-s * 0.35).translate(s * 0.163, 0.052, 0.03); furry(ear, face);
    add(new THREE.SphereGeometry(0.034, 20, 14).scale(0.9, 1, 0.3).rotateY(-s * 0.35), pink, s * 0.172, 0.05, 0.004, face);
  }

  // ── 밀짚모자: 엮은 무늬, 물결치는 챙, 올 풀린 끝, 빨간 띠와 리본 ──
  const weave = (g, light, mid, dark) => { g.fillStyle = mid; g.fillRect(0, 0, 64, 64); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const h = (x + y) % 2; g.fillStyle = h ? light : dark; g.fillRect(x * 16 + 1, y * 16 + 1, 14, 14); g.fillStyle = 'rgba(70,40,5,.25)'; for (let k = 4; k < 14; k += 4) h ? g.fillRect(x * 16 + 1, y * 16 + k, 14, 1) : g.fillRect(x * 16 + k, y * 16 + 1, 1, 14); } };
  const strawFine = std(0xffffff, { side: THREE.DoubleSide, roughness: 0.8, map: canvasMap(64, 64, g => weave(g, '#f3cf7c', '#a87527', '#dfae52'), 34, 7), bumpMap: canvasMap(64, 64, g => weave(g, '#fff', '#000', '#999'), 34, 7, false), bumpScale: 1.2 });
  const hat = new THREE.Group(); hat.position.set(0, 0.1, 0.01); hat.rotation.x = 0.1; face.add(hat);
  const profile = new THREE.SplineCurve([[0.305, -0.004], [0.27, 0.012], [0.21, 0.026], [0.172, 0.044], [0.162, 0.08], [0.153, 0.13], [0.125, 0.168], [0.07, 0.182], [0.001, 0.18]].map(q => new THREE.Vector2(...q))).getPoints(48);
  const wave = (x, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x); return ss(r, 0.18, 0.305) * (0.014 * Math.cos(a * 2) + 0.005 * Math.sin(a * 5 + 1)); };
  const crown = new THREE.LatheGeometry(profile, 96), hp = crown.attributes.position; for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), z = hp.getZ(i); hp.setY(i, hp.getY(i) + wave(x, z) - 0.018 * Math.exp(-((x / 0.05) ** 2) - ((z / 0.1) ** 2)) * (hp.getY(i) > 0.15 ? 1 : 0)); } crown.computeVertexNormals();
  add(crown, strawFine, 0, 0, 0, hat);
  const edge = Array.from({ length: 73 }, (_, i) => { const a = i / 72 * Math.PI * 2, x = Math.cos(a) * 0.304, z = Math.sin(a) * 0.304; return [x, -0.004 + wave(x, z), z]; }); add(tube(edge, 0.0062, 144, 8), straw, 0, 0, 0, hat);
  const frays = []; for (let i = 0; i < 46; i++) { const a = i * 2.399, l = 0.014 + 0.022 * ((i * 0.618) % 1), x = Math.cos(a) * 0.305, z = Math.sin(a) * 0.305; frays.push(new THREE.CylinderGeometry(0.0009, 0.0016, l, 4).translate(0, l / 2, 0).rotateZ(-Math.PI / 2 + Math.sin(i * 7) * 0.5).rotateY(-a + Math.sin(i * 3) * 0.6).translate(x, -0.004 + wave(x, z), z)); }
  add(mergeGeometries(frays), straw, 0, 0, 0, hat).castShadow = false;
  const ribbon = std(0xc23a2c, { side: THREE.DoubleSide, roughness: 0.75, bumpMap: canvasMap(8, 8, g => { g.fillStyle = '#888'; g.fillRect(0, 0, 8, 8); g.fillStyle = '#fff'; g.fillRect(0, 0, 8, 3); }, 1, 10, false), bumpScale: 0.6 });
  add(new THREE.CylinderGeometry(0.1605, 0.1705, 0.038, 64, 1, true), ribbon, 0, 0.072, 0, hat);
  const bow = new THREE.Group(); bow.position.set(-0.142, 0.074, -0.1); bow.rotation.y = 0.95; hat.add(bow);
  for (const s of sides) { const l = add(new THREE.SphereGeometry(0.03, 20, 14), ribbon, s * 0.027, 0.003, -0.004, bow); l.scale.set(1, 0.62, 0.36); l.rotation.z = s * 0.3; const t = add(new RoundedBoxGeometry(0.017, 0.05, 0.004, 2, 0.002), ribbon, s * 0.016, -0.028, -0.004, bow); t.rotation.z = s * 0.35; }
  add(new THREE.SphereGeometry(0.0105, 14, 12), ribbon, 0, 0.002, -0.012, bow);

  // ── 옷: 체크 셔츠와 멜빵바지 ──
  const check = canvasMap(64, 64, g => { g.fillStyle = '#f6efe0'; g.fillRect(0, 0, 64, 64); g.fillStyle = 'rgba(196,58,44,.55)'; g.fillRect(0, 0, 32, 64); g.fillRect(0, 0, 64, 32); g.fillStyle = 'rgba(120,25,20,.35)'; g.fillRect(14, 0, 3, 64); g.fillRect(0, 14, 64, 3); }, 15, 9);
  const shirt = std(0xffffff, { map: check }), sleeve = std(0xffffff, { map: check.clone() }); sleeve.map.repeat.set(4, 4);
  const denim = std(0xffffff, { side: THREE.DoubleSide, map: canvasMap(64, 64, g => { g.fillStyle = '#35568a'; g.fillRect(0, 0, 64, 64); for (let i = -64; i < 64; i += 4) { g.strokeStyle = i % 8 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,20,.22)'; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.stroke(); } }, 10, 6) }), thread = std(0xe9a84a);
  const torso = (r, mat, ...a) => { const m = add(new THREE.SphereGeometry(r, 56, 40, ...a), mat, 0, 0.16, 0, mole); m.scale.set(1, 1.15, 0.9); return m; };
  const front = (x, y, lift = 0.006) => { const r = 0.2 + lift, v = (y - 0.16) / 1.15; return [x, y, -0.9 * Math.sqrt(Math.max(0, r * r - x * x - v * v))]; };
  torso(0.2, shirt); torso(0.205, denim, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48);
  // 앞가슴 판은 몸 곡면을 따라 놓는다
  const sheet = (x0, x1, y0, y1, lift) => { const g = new THREE.PlaneGeometry(1, 1, 16, 16), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = front(THREE.MathUtils.lerp(x1, x0, p.getX(i) + 0.5), THREE.MathUtils.lerp(y0, y1, p.getY(i) + 0.5), lift); p.setXYZ(i, ...q); } g.computeVertexNormals(); return g; };
  const stitch = (pts, lift) => tube(pts.map(([x, y]) => front(x, y, lift)), 0.0016, 24, 5);
  add(sheet(-0.095, 0.095, 0.12, 0.262, 0.008), denim, 0, 0, 0, mole); add(sheet(-0.05, 0.05, 0.155, 0.225, 0.013), denim, 0, 0, 0, mole);
  add(mergeGeometries([stitch([[-0.088, 0.13], [-0.088, 0.19], [-0.088, 0.255]], 0.010), stitch([[0.088, 0.13], [0.088, 0.19], [0.088, 0.255]], 0.010), stitch([[-0.088, 0.255], [0, 0.255], [0.088, 0.255]], 0.010), stitch([[-0.046, 0.22], [0, 0.22], [0.046, 0.22]], 0.015), stitch([[-0.046, 0.22], [-0.046, 0.16], [0, 0.158], [0.046, 0.16], [0.046, 0.22]], 0.015)]), thread, 0, 0, 0, mole);
  for (const s of sides) {
    const strap = tube([front(s * 0.078, 0.245, 0.012), front(s * 0.09, 0.31, 0.012), [s * 0.098, 0.362, -0.02], [s * 0.09, 0.33, 0.09], [s * 0.05, 0.22, 0.178]], 0.016, 40, 10); add(strap, denim, 0, 0, 0, mole);
    const q = front(s * 0.078, 0.243, 0.026); add(new THREE.CylinderGeometry(0.0125, 0.0125, 0.008, 20).rotateX(Math.PI / 2 - 0.35), brass, ...q, mole);

    // ── 팔과 손: 핸들 양옆을 실제로 쥔다 ──
    const G = V(s * 0.143, 0.298, -0.345);
    add(tube([[s * 0.15, 0.30, -0.015], [s * 0.215, 0.235, -0.07], [s * 0.222, 0.215, -0.155], [s * 0.205, 0.235, -0.215]], 0.05, 32, 20), sleeve, 0, 0, 0, mole);
    const cuff = add(new THREE.TorusGeometry(0.046, 0.013, 12, 32), sleeve, s * 0.203, 0.238, -0.222, mole); cuff.lookAt(mole.localToWorld(V(s * 0.17, 0.29, -0.33))); // 접어 올린 소매
    furry(coatOf(tube([[s * 0.206, 0.232, -0.21], [s * 0.19, 0.258, -0.265], [s * 0.165, 0.29, -0.315]], 0.031, 20, 20), (_, c) => { c.copy(BROWN); return 0.013; }), mole);
    const hand = new THREE.Group(); hand.position.copy(G); hand.rotation.x = 0.9 - Math.PI / 2; mole.add(hand); // 핸들과 같은 기울기: x는 바깥, z는 운전자 쪽
    add(new THREE.SphereGeometry(0.036, 28, 20), pink, s * 0.024, 0, 0.018, hand).scale.set(0.95, 1.15, 0.8);
    const fingers = [], claws = [];
    for (let i = 0; i < 4; i++) { const y = (i - 1.5) * 0.0185, k = 1 - Math.abs(i - 1.4) * 0.07; fingers.push(tube([[s * 0.036, y, 0.004], [s * 0.022, y, -0.021], [-s * 0.004, y, -0.0265], [-s * 0.021 * k, y, -0.013]], 0.0098, 14, 10), new THREE.SphereGeometry(0.0098, 10, 8).translate(-s * 0.021 * k, y, -0.013)); claws.push(new THREE.ConeGeometry(0.0062, 0.021, 10).rotateX(Math.PI / 2).translate(0, 0, 0.0105).rotateY(-s * 0.35).translate(-s * 0.023 * k, y, -0.009)); }
    fingers.push(tube([[s * 0.022, 0.034, 0.03], [s * 0.004, 0.045, 0.032], [-s * 0.012, 0.047, 0.022]], 0.0105, 12, 10), new THREE.SphereGeometry(0.0105, 10, 8).translate(-s * 0.012, 0.047, 0.022));
    add(mergeGeometries(fingers), pink, 0, 0, 0, hand); add(mergeGeometries(claws), ivory, 0, 0, 0, hand);
  }

  // ── 노란 수건: 보풀, 흰 줄, 매듭과 늘어진 끝 ──
  const terry = canvasMap(64, 64, g => { g.fillStyle = '#777'; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 700; i++) { g.fillStyle = i % 2 ? '#fff' : '#111'; g.fillRect((i * 37) % 64, (i * 53 + (i >> 3) * 7) % 64, 2, 2); } }, 14, 3, false);
  const towel = std(towelColor, { roughness: 1, bumpMap: terry, bumpScale: 1.4 }), stripe = std(0xfff7e0, { roughness: 1 });
  const loop = Array.from({ length: 25 }, (_, i) => { const a = i / 24 * Math.PI * 2; return [Math.sin(a) * 0.128, 0.327 + 0.022 * Math.cos(a) + 0.006 * Math.sin(a * 3), Math.cos(a) * 0.118 - 0.012]; }); // 앞(-z)이 낮다
  add(tube(loop, 0.037, 96, 18), towel, 0, 0, 0, mole);
  const [, ky, kz] = front(0, 0.272, 0.034); add(new THREE.SphereGeometry(0.031, 24, 18), towel, 0, ky + 0.012, kz - 0.012, mole).scale.set(1.1, 0.95, 0.8);
  for (const s of sides) {
    const flap = add(new RoundedBoxGeometry(0.046, 0.115, 0.015, 4, 0.007), towel, s * 0.03, ky - 0.045, kz - 0.012, mole); flap.rotation.set(-0.12, s * -0.15, s * 0.28);
    add(new RoundedBoxGeometry(0.047, 0.009, 0.0165, 2, 0.003), stripe, 0, -0.036, 0, flap);
  }
  face.traverse(o => { o.receiveShadow = false; }); // 모자챙과 거울 그림자가 안경다리나 수염처럼 보여 얼굴은 그림자를 받지 않는다
  return { face, blink: t => { const k = t % 3.7, shut = k < 0.16 ? Math.sin(k / 0.16 * Math.PI) : 0; for (const e of eyes) e.scale.y = 1 - 0.9 * shut; } };
}

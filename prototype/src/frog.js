// 청개구리: 웅크린 몸, 빨판 달린 발가락, 코에서 옆구리로 이어지는 검은 줄, 금빛 눈, 우는 주머니. 앞이 +z, 몸길이 약 1
import * as THREE from 'three';
import { sculpt } from './sculpt.js';
import { noise } from './track.js';

const LIME = new THREE.Color(0x6d9c1c), DARK = new THREE.Color(0x3c6310), CREAM = new THREE.Color(0xd9d3ae), STRIPE = new THREE.Color(0x2b1f12), PAD = new THREE.Color(0xa9a45c);
const near = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
let body, eyeGeo, eyeMat, skin, sac;

function build(fine) {
  const B = [], egg = (a, e, k = 0.09, tilt = 0) => B.push({ a, e, k, tilt }), rod = (a, b, r, r2, k) => B.push({ a, b, r, r2, k });
  egg([0, 0.29, -0.08], [0.25, 0.18, 0.40], 0.05, -0.32); egg([0, 0.41, 0.25], [0.215, 0.135, 0.21], 0.12, -0.05); egg([0, 0.385, 0.40], [0.135, 0.095, 0.12], 0.10); egg([0, 0.29, 0.26], [0.17, 0.11, 0.17], 0.10); egg([0, 0.20, -0.36], [0.16, 0.12, 0.14], 0.12);
  for (const s of [-1, 1]) {
    egg([s * 0.145, 0.495, 0.285], [0.082, 0.078, 0.088], 0.05);
    const hip = [s * 0.14, 0.18, -0.34], knee = [s * 0.37, 0.19, 0.0], ankle = [s * 0.25, 0.06, -0.36], ball = [s * 0.40, 0.03, -0.10];
    rod(hip, knee, 0.095, 0.062, 0.05); rod(knee, ankle, 0.062, 0.038, 0.025); rod(ankle, ball, 0.036, 0.026, 0.02);
    for (const [x, z] of [[0.60, -0.10], [0.60, 0.03], [0.53, 0.13], [0.43, 0.10]]) { rod(ball, [s * x, 0.018, z], 0.019, 0.014, 0.022); egg([s * x, 0.018, z], [0.032, 0.016, 0.032], 0.014); }
    const arm = [s * 0.17, 0.27, 0.16], elbow = [s * 0.34, 0.17, 0.12], wrist = [s * 0.29, 0.04, 0.33];
    rod(arm, elbow, 0.062, 0.044, 0.05); rod(elbow, wrist, 0.044, 0.028, 0.02);
    for (const [x, z] of [[0.45, 0.36], [0.41, 0.48], [0.29, 0.52], [0.19, 0.45]]) { rod(wrist, [s * x, 0.018, z], 0.019, 0.014, 0.022); egg([s * x, 0.018, z], [0.031, 0.016, 0.031], 0.014); }
  }
  return sculpt(B, fine ? 0.0155 : 0.026, (c, x, y, z, up) => {
    const ax = Math.abs(x), n = noise(x * 9 + 3, z * 9 + y * 5), limb = near(ax, 0.24, 0.32), line = 0.40 - near(z, 0.25, -0.3) * 0.12; // 줄은 코에서 눈을 지나 옆구리로 내려간다
    c.copy(LIME).lerp(DARK, 0.55 * near(n, 0.45, 0.8) + 0.25 * near(up, 0.4, -0.2)).multiplyScalar(0.85 + 0.4 * noise(x * 40, z * 40 + y * 30));
    if (limb) c.lerp(DARK, limb * 0.6 * near(Math.sin((x * 0.6 + z) * 34), 0.4, 0.9)); // 다리의 가로띠
    c.lerp(PAD, near(y, 0.055, 0.03) * near(ax, 0.3, 0.4) * 0.8);
    c.lerp(CREAM, (1 - limb * 0.6) * near(y + up * 0.07, line - 0.05, line - 0.12) * near(up, 0.75, 0.2));
    c.lerp(STRIPE, near(Math.abs(y - line + 0.02), 0.045, 0.022) * near(ax, 0.07, 0.12) * near(z, -0.30, -0.12) * (1 - near(ax, 0.26, 0.30)) * near(up, 0.8, 0.5));
    if (Math.hypot(ax - 0.045, y - 0.435, z - 0.50) < 0.016) c.setScalar(0.01); // 콧구멍
  });
}

function eye() { // 금빛 홍채에 옆으로 긴 눈동자. 그림을 옆에서 입힌다
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), r = g.createRadialGradient(64, 64, 10, 64, 64, 60);
  r.addColorStop(0, '#e8b43c'); r.addColorStop(0.6, '#b9791c'); r.addColorStop(0.9, '#3a240c'); r.addColorStop(1, '#0d0a06'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) { const a = i * 2.4, d = 18 + (i * 37 % 34); g.strokeStyle = i % 2 ? '#2a180680' : '#ffdf8a60'; g.beginPath(); g.moveTo(64 + Math.cos(a) * d, 64 + Math.sin(a) * d); g.lineTo(64 + Math.cos(a) * (d + 9), 64 + Math.sin(a) * (d + 9)); g.stroke(); }
  g.fillStyle = '#050403'; g.beginPath(); g.ellipse(64, 64, 34, 17, 0, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  eyeGeo = new THREE.SphereGeometry(0.066, 20, 16); const p = eyeGeo.attributes.position, uv = eyeGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getZ(i) / 0.128, 0.5 + p.getY(i) / 0.128);
  eyeMat = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.02 });
}

export function frog(fine) {
  if (!body) {
    body = build(fine); eye();
    skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.22 }); // 젖은 살갗
    skin.onBeforeCompile = sh => { // 오돌토돌한 살결
      sh.vertexShader = 'varying vec3 vL;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vL = position;');
      sh.fragmentShader = 'varying vec3 vL; float gr(vec3 p){ return sin(p.x)*sin(p.y+p.x*.4)*sin(p.z+p.y*.3); }\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 q=vL*92.; normal = normalize(normal + .13*(vec3(gr(q),gr(q.yzx+2.),gr(q.zxy+5.)))); }');
    };
    sac = new THREE.MeshPhysicalMaterial({ color: 0xb9b468, roughness: 0.3, clearcoat: 0.8, transparent: true, opacity: 0.88 });
  }
  const g = new THREE.Group(), m = new THREE.Mesh(body, skin), pouch = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), sac); m.castShadow = m.receiveShadow = true; g.add(m, pouch);
  const lids = [-1, 1].map(s => { const e = new THREE.Mesh(eyeGeo, eyeMat); e.position.set(s * 0.176, 0.503, 0.292); e.rotation.y = -s * 0.25; g.add(e); return e; });
  g.userData.tick = (t, p) => { // 숨 쉬고, 이따금 울고, 가끔 눈을 감는다
    const c = (t * 0.16 + p) % 1, sing = c < 0.42 ? Math.sin(c / 0.42 * Math.PI) ** 0.4 * (0.72 + 0.28 * Math.sin(t * 19)) : 0, r = 0.06 + 0.10 * sing; pouch.scale.set(r * 1.08, r, r); pouch.position.set(0, 0.285 - r * 0.25, 0.33 + r * 0.55);
    m.scale.set(1 + 0.012 * Math.sin(t * 5 + p * 9), 1, 1); const shut = (t * 0.23 + p * 3) % 1 < 0.03; for (const e of lids) e.scale.set(shut ? 0.7 : 1, shut ? 0.4 : 1, shut ? 0.8 : 1);
  };
  return g;
}

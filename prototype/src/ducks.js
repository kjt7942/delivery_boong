// 오리 가족: 겹깃이 덮인 크림색 어미와 솜털이 보송한 노란 새끼. 농장 지도의 오리와 같은 배색이다. 부리가 +x
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas, dye, loft, surface } from './snail.js';
import { fur } from './squirrel.js';

const { PI, sin, cos, max } = Math, ss = THREE.MathUtils.smoothstep, col = c => new THREE.Color(c);
const V = (x, y, z) => new THREE.Vector3(x, y, z), ball = (c, x, y, z, rx, ry = rx, rz = rx, n = 16) => dye(new THREE.SphereGeometry(1, n, n * 0.7 | 0).scale(rx, ry, rz).translate(x, y, z), c);
// 겹깃 무늬. 깃 끝은 꼬리(-u) 쪽을 보고, 앞쪽 깃이 뒤쪽 깃을 덮는다
function plumage() {
  const S = 512, R = 7, C = 5, w = S / R, h = S / C; let seed = 5; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const paint = bump => (g => { g.fillStyle = bump ? '#707070' : '#eee6d8'; g.fillRect(0, 0, S, S);
    for (let i = -1; i <= R + 1; i++) for (let j = -1; j <= C; j++) { const x = (i + 0.5) * w, y = (j + (i & 1 ? 0.5 : 0)) * h + h / 2; g.save(); g.translate(x, y); g.beginPath(); g.moveTo(w * 1.1, -h * 0.4); g.bezierCurveTo(-w * 0.2, -h * 0.66, -w * 0.82, -h * 0.4, -w * 0.82, 0); g.bezierCurveTo(-w * 0.82, h * 0.4, -w * 0.2, h * 0.66, w * 1.1, h * 0.4); g.closePath();
      g.shadowColor = bump ? 'rgba(0,0,0,.9)' : 'rgba(150,120,84,.34)'; g.shadowBlur = bump ? 9 : 14; g.shadowOffsetX = -3; const q = g.createLinearGradient(-w * 0.82, 0, w * 0.6, 0); q.addColorStop(0, bump ? '#d8d8d8' : '#ffffff'); q.addColorStop(1, bump ? '#6a6a6a' : '#f6efe2'); g.fillStyle = q; g.fill(); g.shadowColor = 'transparent'; g.clip();
      for (let k = 0; k < 34; k++) { const a = (k / 33 - 0.5) * h * 1.2, d = r() * 0.12 + 0.05; g.strokeStyle = bump ? `rgba(${k & 1 ? 0 : 255},${k & 1 ? 0 : 255},${k & 1 ? 0 : 255},${d * 2})` : `rgba(130,100,66,${d})`; g.lineWidth = 1; g.beginPath(); g.moveTo(w * 0.7, a * 0.15); g.quadraticCurveTo(-w * 0.1, a * 0.6, -w * 0.85, a); g.stroke(); } // 깃가지
      g.strokeStyle = bump ? 'rgba(255,255,255,.7)' : 'rgba(150,120,84,.2)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(w, 0); g.lineTo(-w * 0.76, 0); g.stroke(); g.restore(); } });
  const map = canvas(S, S, paint(false)); map.colorSpace = THREE.SRGBColorSpace; return { map, bumpMap: canvas(S, S, paint(true)) };
}
// 접은 날개: 어깨에서 꼬리로 갈수록 뾰족하다
const wing = (side, chick) => { const L = chick ? 0.34 : 0.82, H = chick ? 0.13 : 0.19, c = col(chick ? 0xffcb3e : 0xfffaf0), tip = col(chick ? 0xf4b62c : 0xe8dcc4); return surface(18, 14, (u, v) => { const a = (v * 2 - 1) * PI, k = Math.sqrt(max(0, 1 - (1 - u) ** 3.2)) * Math.sqrt(max(0, 1 - max(0, (u - 0.72) / 0.28) ** 2)), x = (u - 0.72) * L, y = H * k * cos(a) * (0.6 + 0.4 * u) + (1 - u) * 0.10 * L, z = side * (0.055 * k * (sin(a) + 0.5)) * (chick ? 0.8 : 1); return [x, y, z, tip.clone().lerp(c, ss(u, 0, 0.5)), u * (chick ? 2 : 1.7), v * 1.6]; }); };
// 넓적한 부리: 위아래 두 장, 끝은 둥글고 콧구멍이 있다
const bill = (x, y, k) => { const o = col(0xf79a22), d = col(0xd97612), up = loft([[0, 0.012, 0.082, 0.075], [0.09, 0.0, 0.078, 0.05], [0.18, -0.03, 0.086, 0.03], [0.27, -0.045, 0.076, 0.016]], 18, 14, (X, Y) => o.clone().lerp(d, ss(X, 0.2, 0.28) * 0.7)), low = loft([[0, -0.035, 0.066, 0.03], [0.12, -0.045, 0.068, 0.02], [0.235, -0.066, 0.062, 0.01]], 12, 10, () => d); return mergeGeometries([up, low, ...[-1, 1].map(s => ball(0x6a3308, 0.12, 0.026, s * 0.034, 0.016, 0.006, 0.007, 8))]).scale(k, k, k).translate(x, y, 0); };
const eye = (x, y, z, r) => [ball(0x120c08, x, y, z, r, r * 1.08, r * 0.7), ball(0xffffff, x + r * 0.42, y + r * 0.5, z + Math.sign(z) * r * 0.56, r * 0.22, r * 0.22, r * 0.14, 8)];
// 다리와 물갈퀴. 엉덩이 관절이 원점
const foot = k => { const o = col(0xf08a1e), w = 0.17 * k, L = 0.26 * k, web = surface(6, 12, (u, v) => { const a = (v - 0.5) * 1.5, scallop = 1 - 0.16 * Math.abs(sin((v * 2) * PI)), R = L * u * scallop, toe = Math.abs(cos(v * 2 * PI)) ** 8; return [R * cos(a) - 0.05 * k, 0.012 * k + 0.018 * k * toe * (1 - u * 0.5), R * sin(a) * (w / 0.14 / k), o.clone().multiplyScalar(0.82 + 0.25 * toe), u, v]; }); const h = 0.25 * k; return mergeGeometries([web, dye(new THREE.CylinderGeometry(0.026 * k, 0.021 * k, h, 8).translate(-0.03 * k, h / 2 + 0.01, 0), 0xe07c18).toNonIndexed(), ball(0xf6e2bd, -0.03 * k, h, 0, 0.055 * k, 0.07 * k, 0.055 * k, 8).toNonIndexed()].map(g => g.index ? g.toNonIndexed() : g)).translate(0, -h, 0); };

let kit;
const parts = fine => kit ??= (() => {
  const coat = new THREE.MeshStandardMaterial({ ...plumage(), bumpScale: 0.9, vertexColors: true, roughness: 0.82 }), skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }), down = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), hard = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, clearcoat: 0.2, clearcoatRoughness: 0.4, side: THREE.DoubleSide });
  const cream = col(0xfff7e8), shade = col(0xe6d8bd), warm = col(0xfff0d2);
  const mamaTint = (x, y, z, a) => cream.clone().lerp(shade, ss(-cos(a), 0.1, 1) * 0.6).lerp(warm, ss(x, 0.2, 0.4) * 0.5);
  const mama = loft([[-0.80, 0.70, 0.02, 0.012], [-0.66, 0.60, 0.13, 0.05], [-0.46, 0.51, 0.23, 0.15], [-0.20, 0.44, 0.305, 0.235], [0.08, 0.43, 0.315, 0.265], [0.30, 0.52, 0.25, 0.235], [0.40, 0.68, 0.165, 0.165], [0.42, 0.82, 0.135, 0.135], [0.44, 0.94, 0.13, 0.13]], 46, 30, mamaTint), mamaHead = loft([[0.27, 0.955, 0.03, 0.03], [0.33, 0.98, 0.125, 0.125], [0.45, 1.0, 0.162, 0.172], [0.56, 0.975, 0.125, 0.128], [0.66, 0.95, 0.078, 0.07]], 24, 26, mamaTint), dense = mama.attributes.uv; for (let i = 0; i < dense.count; i++) dense.setXY(i, dense.getX(i) * 0.75, dense.getY(i) * 1.45); const small = mamaHead.attributes.uv; for (let i = 0; i < small.count; i++) small.setXY(i, small.getX(i) * 0.5, small.getY(i) * 2);
  const yel = col(0xffd34a), deep = col(0xf5b52c), pale = col(0xffe78f), chickTint = (x, y, z, a) => yel.clone().lerp(deep, ss(cos(a), 0.2, 1) * 0.35).lerp(pale, ss(-cos(a), 0, 1) * 0.6);
  const chick = loft([[-0.46, 0.50, 0.03, 0.03], [-0.34, 0.43, 0.16, 0.13], [-0.12, 0.38, 0.265, 0.235], [0.10, 0.42, 0.26, 0.25], [0.24, 0.58, 0.18, 0.18], [0.27, 0.72, 0.17, 0.17]], 26, 22, chickTint), chickHead = dye(new THREE.SphereGeometry(1, 24, 18).scale(0.24, 0.225, 0.22).translate(0.30, 0.83, 0), 0xffd650);
  const n = fine ? 1 : 0.35, put = (g, x, y, z, rz = 0) => g.rotateZ(rz).translate(x, y, z);
  const family = [
    { body: mergeGeometries([mama, mamaHead, ...[-1, 1].map(s => put(wing(s), -0.02, 0.47, s * 0.30, -0.10))]), face: mergeGeometries([bill(0.625, 0.955, 1), ...[-1, 1].flatMap(s => eye(0.545, 1.035, s * 0.142, 0.03))]), foot: foot(1), hip: [-0.02, 0.26, 0.13] },
    { body: mergeGeometries([chick, chickHead, ...[-1, 1].map(s => put(wing(s, true), -0.04, 0.42, s * 0.235, -0.12))]), fluff: mergeGeometries([fur(chick, 3600 * n | 0, 0.075, -1, 0.5), fur(chickHead, 2300 * n | 0, 0.062, -1, 0.5)]), face: mergeGeometries([bill(0.50, 0.80, 0.82), ...[-1, 1].flatMap(s => eye(0.44, 0.895, s * 0.168, 0.036))]), foot: foot(0.95), hip: [-0.03, 0.245, 0.115] },
  ];
  return { coat, down, hard, skin, family };
})();
// 한 마리. walk(걸음 각도)로 발을 옮기고 몸을 뒤뚱거린다
export function duck(baby, fine) {
  const { coat, down, hard, skin, family } = parts(fine), F = family[baby ? 1 : 0], g = new THREE.Group(), body = new THREE.Group(), add = (to, geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; to.add(m); return m; }; g.add(body); g.rotation.order = 'YXZ';
  add(body, F.body, baby ? down : coat); if (F.fluff) add(body, F.fluff, down, false).layers.set(1); /* 솜털 올은 물에 비치지 않아도 티가 안 난다 */ add(body, F.face, hard);
  const legs = [-1, 1].map(s => { const m = add(g, F.foot, skin); m.position.set(F.hip[0], F.hip[1], s * F.hip[2]); return m; });
  return { g, walk(a) {
    legs.forEach((m, i) => { const p = a + i * PI, lift = max(0, cos(p)); m.rotation.z = 0.55 * sin(p) - 0.25 * lift; m.position.y = F.hip[1] + 0.055 * lift; });
    body.rotation.set(0.10 * sin(a), 0.07 * cos(a), 0.035 * sin(a * 2)); body.position.set(0.02 * sin(a * 2), 0.018 * cos(a * 2), 0.03 * sin(a));
  } };
}

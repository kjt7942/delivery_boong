// 농장 문과 울타리. 나무는 네모로 켠 각목이고 결, 닳은 모서리, 쇠붙이를 직접 만든다
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { planks, rope, ropeMat } from './crafts.js';
import { mergeParts } from './merge.js';
import { surface } from './snail.js';

const { PI, sin, min, abs } = Math;
// 세로로 선 각목. 모서리는 깎이고 조금 휘었으며, 잘린 끝은 밝다
export function timber(L, w, d, seed = 1, fine = true) {
  const c = min(w, d) * 0.16, X = w / 2, Z = d / 2, ring = [[X, Z - c], [X - c * 0.3, Z - c * 0.3], [X - c, Z], [c - X, Z], [c * 0.3 - X, Z - c * 0.3], [-X, Z - c], [-X, c - Z], [c * 0.3 - X, c * 0.3 - Z], [c - X, -Z], [X - c, -Z], [X - c * 0.3, c * 0.3 - Z], [X, c - Z]].reverse(), C = new THREE.Color();
  const at = (u, v, k = 1) => { const i = Math.round(v * 12) % 12, [x, z] = ring[i], y = (u - 0.5) * L, bow = 0.035 * min(w, 0.3) * sin(u * 5 + seed), chip = 1 - 0.03 * (0.5 + 0.5 * sin(y * 7 + i * 2.1 + seed)); return [x * chip * k + bow, y + 0.012 * sin(i * 1.7 + seed), z * chip * k + bow * 0.7]; };
  const tone = 0.86 + 0.14 * sin(seed * 3.7), side = surface(fine ? 12 : 3, 12, (u, v) => { const [x, y, z] = at(u, v), i = Math.round(v * 12) % 3, k = tone * (i === 1 ? 1.18 : 1) * (1 - 0.35 * Math.max(0, abs(u - 0.5) - 0.46) / 0.04); return [x, y, z, C.setScalar(k), v * (w + d) * 0.9 + seed * 0.37, y * 0.5 + seed * 0.21]; });
  const caps = [0, 1].map(e => surface(1, 12, (u, v) => { const [x, y, z] = at(e, v, e ? 1 - u : u); return [x, y, z, C.setScalar(tone * 1.12), x * 0.4 + seed, z * 0.4 + y * 0.01]; }));
  return mergeGeometries([side, ...caps]);
}
const old = (tone, paint, seed) => { const skin = planks(1, tone, paint, seed); for (const t of [skin.map, skin.bumpMap]) t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ ...skin, bumpScale: 4, vertexColors: true, roughness: 0.84 }); };
let kit; const mats = () => kit ??= { wood: old(0x8a6f52, null, 11), red: old(0x9a7a58, '#c63c28', 14), iron: new THREE.MeshStandardMaterial({ color: 0x3b3633, roughness: 0.55, metalness: 0.7 }), stone: new THREE.MeshStandardMaterial({ color: 0x8b8c78, roughness: 0.95 }), rope: ropeMat() };

export const farmWood = () => mats().wood, farmPaint = () => mats().red;
// 문루에 거는 이름판. 트럭 짐칸과 같은 농장 로고를 쓴다
function nameBoard() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'), map = new THREE.CanvasTexture(c), back = planks(1, 0xeed9b0, null, 3).map.image, im = new Image(); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  g.save(); g.rotate(-PI / 2); g.drawImage(back, -256, 0, 256, 1024); g.restore(); g.fillStyle = 'rgba(238,217,176,.6)'; g.fillRect(0, 0, 1024, 256); g.strokeStyle = 'rgba(70,40,18,.75)'; g.lineWidth = 12; g.strokeRect(18, 18, 988, 220);
  im.onload = () => { const k = min(940 / im.width, 206 / im.height); g.drawImage(im, 512 - im.width * k / 2, 128 - im.height * k / 2, im.width * k, im.height * k); map.needsUpdate = true; }; im.src = `${import.meta.env.BASE_URL}logo/old-wide.webp`;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.8, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.2 });
}

const LIFT = 2.7, BEAM = 4.42, GRIP = 1.06;
// 줄에 매달려 오르내리는 문. 문이 오르면 바깥쪽 돌추가 내려온다. post(side)는 길가 그 자리의 땅 { x, y, z }(g 안의 좌표)
export function farmGate(g, post, fine) {
  const { wood, red, iron, stone, rope: cord } = mats(), arm = new THREE.Group(); let seed = 1; g.add(arm);
  const add = (to, geo, mat, x = 0, y = 0, z = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const beam = (to, mat, [x, y, z], [X, Y, Z], w, d) => { const dir = new THREE.Vector3(X - x, Y - y, Z - z), m = add(to, timber(dir.length(), w, d, seed++, fine), mat, (x + X) / 2, (y + Y) / 2, (z + Z) / 2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()); return m; };
  const bolt = (to, x, y, z) => add(to, new THREE.SphereGeometry(0.036, 8, 6).scale(1, 1, 0.5), iron, x, y, z), hoop = (x, y, w) => { add(g, new THREE.BoxGeometry(w, 0.09, w), iron, x, y, 0); for (const q of [-0.1, 0.1]) bolt(g, x + q, y, w / 2); };
  beam(g, wood, [-5.6, BEAM, 0], [5.6, BEAM, 0], 0.3, 0.32);
  for (const s of [-1, 1]) {
    beam(g, wood, [s * 4.72, -0.5, 0], [s * 4.72, BEAM - 0.14, 0], 0.4, 0.4); beam(g, wood, [s * 4.6, BEAM - 1.0, 0], [s * 3.75, BEAM - 0.12, 0], 0.16, 0.18); hoop(s * 4.72, 0.75, 0.45); hoop(s * 4.72, BEAM - 0.55, 0.45);
    for (const x of [4.1, 5.28]) { add(g, new THREE.TorusGeometry(0.13, 0.045, 6, 18), iron, s * x, BEAM - 0.3, 0); add(g, new THREE.BoxGeometry(0.05, 0.3, 0.16), iron, s * x, BEAM - 0.22, 0); }
    add(g, rope([new THREE.Vector3(s * 4.1, BEAM - 0.19, 0.03), new THREE.Vector3(s * 4.7, BEAM - 0.2, 0.24), new THREE.Vector3(s * 5.28, BEAM - 0.19, 0.03)], 0.034, fine), cord);
    // 언덕을 따라 이어지는 울타리
    const row = [5.6, 6.7, 7.8, 8.9, 10].map(d => post(s * d)), T = [0.98, 1.06, 0.95, 1.03, 1];
    row.forEach((p, i) => { beam(g, wood, [p.x, p.y - 0.3, p.z], [p.x + 0.03 * sin(i * 3), p.y + T[i], p.z + 0.04 * sin(i * 5 + s)], 0.17, 0.17); if (i) for (const h of [0.34, 0.76]) { const q = row[i - 1], k = 0.03 * sin(i * 4 + h * 9); beam(g, wood, [q.x - s * 0.1, q.y + h + k, q.z + 0.1], [p.x + s * 0.1, p.y + h - k, p.z + 0.1], 0.13, 0.06); if (fine) for (const e of [p, q]) bolt(g, e.x, e.y + h, e.z + 0.14); } });
  }
  const name = nameBoard(), plate = add(g, new THREE.BoxGeometry(3.7, 0.92, 0.1), wood, 0, BEAM + 0.6, 0.02); plate.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(72).fill(0.8), 3)); add(g, new THREE.PlaneGeometry(3.62, 0.86), name, 0, BEAM + 0.6, 0.076); for (const x of [-1.3, 1.3]) add(g, new THREE.BoxGeometry(0.09, 0.5, 0.04), iron, x, BEAM + 0.16, 0.17);
  // 문짝: 가로대 셋, 세로대, 가새
  for (const [y, h] of [[0.32, 0.17], [0.62, 0.13], [0.94, 0.17]]) beam(arm, red, [-4.44, y, 0], [4.44, y, 0], h, 0.1);
  for (const x of [-4.3, -2.2, 0, 2.2, 4.3]) beam(arm, red, [x, 0.2, 0.08], [x, 1.08, 0.08], 0.16, 0.07);
  for (const [a, b] of [[-4.2, -2.3], [-0.1, -2.1], [0.1, 2.1], [4.2, 2.3]]) beam(arm, red, [a, 0.34, 0.07], [b, 0.92, 0.07], 0.11, 0.05);
  for (const x of [-4.3, -2.2, 0, 2.2, 4.3]) for (const y of [0.32, 0.94]) bolt(arm, x, y, 0.125);
  for (const s of [-1, 1]) { add(arm, new THREE.TorusGeometry(0.07, 0.02, 6, 14), iron, s * 4.1, GRIP + 0.02, 0); add(arm, new THREE.BoxGeometry(0.07, 0.3, 0.13), iron, s * 4.1, 0.93, 0); }
  mergeParts(g); mergeParts(arm);
  // 길이가 변하는 줄. 늘여도 꼬임 간격은 그대로다
  const live = cord.clone(); live.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n float len = length(modelMatrix[1].xyz); vMapUv.x *= len; vBumpMapUv.x *= len;'); };
  const line = x => add(g, rope([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.5, 0), new THREE.Vector3(0, -1, 0)], 0.034, fine), live, x, BEAM - 0.3, 0), ropes = [-1, 1].map(s => ({ s, up: line(s * 3.97), down: line(s * 5.41) }));
  const rock = new THREE.SphereGeometry(0.3, 22, 14), p = rock.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = 1 + 0.12 * sin(x * 13 + 1) * sin(y * 11) + 0.08 * sin(z * 17 + x * 9); p.setXYZ(i, x * k * 0.9, y * k * 1.15, z * k * 0.9); } rock.computeVertexNormals();
  for (const r of ropes) { r.rock = new THREE.Group(); g.add(r.rock); r.rock.position.x = r.s * 5.41; add(r.rock, rock, stone, 0, -0.32, 0); for (const y of [0, PI / 2]) { const m = add(r.rock, new THREE.TorusGeometry(0.31, 0.03, 6, 20).scale(1, 1.12, 1), cord, 0, -0.32, 0); m.rotation.y = y; } mergeParts(r.rock); }
  return (open, t) => { const y = LIFT * open, sway = 0.02 * sin(t * 2.3) * open; arm.position.y = y; arm.rotation.z = sway * 0.15; for (const r of ropes) { const up = BEAM - 0.3 - GRIP - y, down = 0.7 + 1.5 * open; r.up.scale.y = up; r.down.scale.y = down; r.rock.position.y = BEAM - 0.3 - down; r.rock.rotation.y = 0.4 * sin(t * 0.9 + r.s); } };
}

// 톱으로 켠 단면: 나이테, 마르며 갈라진 금, 톱자국
function endGrain() {
  const S = 512, c = document.createElement('canvas'), b = document.createElement('canvas'); c.width = c.height = b.width = b.height = S; const g = c.getContext('2d'), h = b.getContext('2d'); let s = 9; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  const q = g.createRadialGradient(250, 262, 10, 256, 256, 256); q.addColorStop(0, '#9a6232'); q.addColorStop(0.42, '#c48a4e'); q.addColorStop(0.55, '#dcb176'); q.addColorStop(0.93, '#e3bd86'); q.addColorStop(1, '#8a5c34'); g.fillStyle = q; g.fillRect(0, 0, S, S); h.fillStyle = '#909090'; h.fillRect(0, 0, S, S);
  for (let R = 7; R < 262; R += 5 + r() * 8) for (const [k, a] of [[g, 0.18 + r() * 0.4], [h, 0.5]]) { k.strokeStyle = `rgba(${k === g ? '96,54,22' : '30,30,30'},${a})`; k.lineWidth = 1 + r() * 2.2; k.beginPath(); for (let i = 0; i <= 60; i++) { const t = i / 60 * PI * 2, w = R * (1 + 0.03 * sin(t * 3 + 1) + 0.018 * sin(t * 5 + R * 0.02)); k.lineTo(250 + 6 * R / 256 + Math.cos(t) * w, 262 - 6 * R / 256 + sin(t) * w); } k.stroke(); }
  for (let i = 0; i < 90; i++) { const y = r() * S; for (const k of [g, h]) { k.strokeStyle = r() < 0.5 ? 'rgba(60,34,14,.10)' : 'rgba(255,236,200,.12)'; k.lineWidth = 1 + r() * 2; k.beginPath(); k.moveTo(0, y); k.lineTo(S, y + 40 * (r() - 0.5)); k.stroke(); } }
  for (const [a, L] of [[0.6, 210], [2.5, 170], [4.3, 235], [5.4, 120], [3.4, 90]]) for (const k of [g, h]) { k.fillStyle = 'rgba(34,16,6,.9)'; k.beginPath(); k.moveTo(250, 262); for (let i = 1; i <= 8; i++) { const d = L * i / 8, j = a + 0.05 * sin(i * 2.3 + a); k.lineTo(250 + Math.cos(j) * d + (i % 2) * 2, 262 + sin(j) * d); } for (let i = 7; i > 0; i--) { const d = L * i / 8, j = a + 0.05 * sin(i * 2.3 + a), w = 5 * sin(PI * i / 8); k.lineTo(250 + Math.cos(j) * d + (i % 2) * 2 - sin(j) * w, 262 + sin(j) * d + Math.cos(j) * w); } k.fill(); }
  const map = new THREE.CanvasTexture(c), bumpMap = new THREE.CanvasTexture(b); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return { map, bumpMap };
}
// 굴러다니는 통나무. 길이 2.4가 z축, 가운데가 원점, 반지름 약 0.6. bark는 { map, normalMap }
export function rollingLog(bark, fine) {
  const g = new THREE.Group(), C = new THREE.Color(), moss = new THREE.Color(0.95, 1.5, 0.35), pale = new THREE.Color(4.6, 3.3, 2.0), nu = fine ? 40 : 14, nv = fine ? 64 : 28;
  const R = (a, z) => (0.595 + 0.018 * z) * (1 + 0.022 * sin(a * 2 + 0.6) + 0.016 * sin(a * 5 + z * 1.4) + 0.012 * sin(a * 17 + 3 * sin(z * 2.2)) + 0.008 * sin(a * 31 - z * 4)), scar = (a, z) => Math.exp(-(((a - 1.1) / 0.34) ** 2) - ((z - 0.35) / 0.42) ** 2);
  const side = surface(nu, nv, (u, v) => { const a = v * PI * 2, z = (u - 0.5) * 2.4, t = a, k = scar(t, z), end = Math.max(0, abs(u - 0.5) - 0.485) / 0.015, r = R(a, z) * (1 - 0.05 * THREE.MathUtils.smoothstep(k, 0.3, 0.5)) * (1 - 0.03 * end), m = THREE.MathUtils.smoothstep(sin(t * 1.0 + 2.6) + 0.5 * sin(z * 3.1 + t * 2) + 0.3 * sin(z * 9 + t * 7), 0.75, 1.25); C.setScalar(1.7 + 0.25 * sin(t * 3 + z * 2)).lerp(moss, 0.7 * m * (1 - k)).lerp(pale, THREE.MathUtils.smoothstep(k, 0.34, 0.5)); return [Math.cos(a) * r, sin(a) * r, z, C, v * 4, u * 2.2]; });
  const skin = new THREE.MeshStandardMaterial({ ...bark, vertexColors: true, roughness: 0.93 }), cut = new THREE.MeshStandardMaterial({ ...endGrain(), bumpScale: 2.5, roughness: 0.8 }), add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  add(side, skin);
  for (const s of [-1, 1]) { const p = [0, 0, s * 1.195], uv = [0.5, 0.5], ix = []; for (let j = 0; j <= nv; j++) { const a = j / nv * PI * 2, r = R(a, s * 1.2) * 0.972; p.push(Math.cos(a) * r, sin(a) * r, s * 1.2); uv.push(0.5 + Math.cos(a) * 0.49, 0.5 + s * sin(a) * 0.49); if (j) ix.push(...(s > 0 ? [0, j, j + 1] : [0, j + 1, j])); } const cap = new THREE.BufferGeometry(); cap.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); cap.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cap.setIndex(ix); cap.computeVertexNormals(); add(cap, cut); }
  for (const [a, z, r] of [[2.6, -0.55, 0.11], [5.0, 0.62, 0.085]]) { // 짧게 잘린 곁가지
    const stub = surface(3, 14, (u, v) => { const t = v * PI * 2, k = r * (1.35 - 0.5 * min(1, u * 2)); return [u * 0.15 - 0.04, Math.cos(t) * k, sin(t) * k, C.setScalar(1.6), v * 1.2, u * 0.4]; }), m = add(stub, skin), q = add(new THREE.CircleGeometry(r * 0.86, 14).rotateY(PI / 2).translate(0.109, 0, 0), cut); for (const o of [m, q]) { o.position.set(Math.cos(a) * 0.585, sin(a) * 0.585, z); o.rotation.z = a; }
  }
  mergeParts(g); return g;
}

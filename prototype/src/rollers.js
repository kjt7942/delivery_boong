// 굴러오는 것: 알밤, 가시 돋은 밤송이, 눈덩이. 길을 가로지르는 방향(x)으로 구른다
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas, dye, surface } from './snail.js';
import { fur } from './squirrel.js';
import { MOVER_R, noise } from './track.js';

const { PI, sin, cos, exp, abs, max, min } = Math, ss = THREE.MathUtils.smoothstep, C = h => new THREE.Color(h), V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 23; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, range = (a, b) => a + (b - a) * rnd();
const add = (to, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
const onBall = () => { const y = range(-1, 1), a = rnd() * 2 * PI, q = Math.sqrt(1 - y * y); return V(q * cos(a), y, q * sin(a)); };
// 둥글지 않은 것도 땅에 딱 붙어 뒤뚱거리게, 구른 각도마다 바닥까지의 거리를 재 둔다
const TILT = 96, lifts = geos => { const t = new Float32Array(TILT); geos.forEach(g => { const p = g.attributes.position; for (let i = 0; i < p.count; i += 11) for (let k = 0; k < TILT; k++) { const a = k / TILT * 2 * PI; t[k] = max(t[k], -(p.getX(i) * sin(a) + p.getY(i) * cos(a))); } }); return t; };
const liftAt = (t, a) => { const f = ((a / (2 * PI)) % 1 + 1) % 1 * TILT, i = f | 0; return t[i] + (t[(i + 1) % TILT] - t[i]) * (f - i); };

// 알밤: 한쪽이 납작한 물방울꼴. 위(+y)가 뾰족한 끝, 아래가 거칠고 밝은 밑자리. 크기 1
const SEAT = 0.735; // 밑자리가 시작되는 세로 위치(0 끝, 1 바닥)
const seatAt = v => SEAT + 0.018 * sin(v * 2 * PI * 3 + 1) + 0.012 * sin(v * 2 * PI * 7);
const nutPoint = (u, v) => { const f = u * PI, a = v * 2 * PI, w = sin(f) ** 0.86 * (1 - 0.16 * ss(1 - u, 0.45, 1)), z = sin(a), low = ss(u, seatAt(v) - 0.012, seatAt(v) + 0.012); return [cos(a) * w * 1.02 * (1 - 0.012 * low), cos(f) * 0.84 + 0.2 * exp(-((f / 0.24) ** 2)) + 0.07 * ss(u, 0.86, 1), z * w * (z > 0 ? 0.86 : 0.58) * (1 - 0.012 * low)]; };
function chestnutKit() {
  const W = 1024, H = 512, paint = (g, shell, seat) => { g.fillStyle = shell; g.fillRect(0, 0, W, H); g.fillStyle = seat; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 4) g.lineTo(x, seatAt(x / W) * H); g.lineTo(W, H); g.fill(); };
  const map = canvas(W, H, g => {
    const l = g.createLinearGradient(0, 0, 0, SEAT * H); [[0, '#c79a68'], [0.1, '#8a4a22'], [0.22, '#6d2c12'], [0.6, '#7a3214'], [0.9, '#5a210d'], [1, '#3d1408']].forEach(q => l.addColorStop(...q)); paint(g, l, '#d8b27e');
    for (let i = 0; i < 900; i++) { const x = rnd() * W, y0 = range(0, 0.35) * H, y1 = range(0.45, 0.72) * H; g.globalAlpha = range(0.04, 0.2); g.strokeStyle = rnd() < 0.55 ? '#2c0d05' : '#c8743a'; g.lineWidth = range(0.6, 3); g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + range(-8, 8), (y0 + y1) / 2, x + range(-4, 4), y1); g.stroke(); }
    for (let i = 0; i < 2600; i++) { const x = rnd() * W, y = range(seatAt(x / W) + 0.012, 1) * H; g.globalAlpha = range(0.08, 0.35); g.fillStyle = rnd() < 0.6 ? '#8f6236' : '#f3dcb0'; g.fillRect(x, y, range(1, 9), range(1, 3)); }
    g.globalAlpha = 0.9; g.strokeStyle = '#2f1006'; g.lineWidth = 5; g.beginPath(); for (let x = 0; x <= W; x += 4) g.lineTo(x, seatAt(x / W) * H); g.stroke();
  }); map.colorSpace = THREE.SRGBColorSpace;
  // R은 광택막, G는 거칠기: 껍질은 반들반들, 밑자리는 퍼석하다
  const shine = canvas(W, H, g => { paint(g, 'rgb(255,66,0)', 'rgb(0,235,0)'); const l = g.createLinearGradient(0, 0, 0, 0.16 * H); l.addColorStop(0, 'rgb(0,220,0)'); l.addColorStop(1, 'rgba(255,66,0,0)'); g.fillStyle = l; g.fillRect(0, 0, W, 0.16 * H); });
  const bump = canvas(W, H, g => { paint(g, '#888', '#777'); for (let i = 0; i < 500; i++) { g.globalAlpha = 0.12; g.fillStyle = rnd() < 0.5 ? '#000' : '#fff'; g.fillRect(rnd() * W, 0, range(1, 5), SEAT * H); } for (let i = 0; i < 2600; i++) { const x = rnd() * W; g.globalAlpha = 0.5; g.fillStyle = rnd() < 0.5 ? '#222' : '#eee'; g.fillRect(x, range(seatAt(x / W) + 0.01, 1) * H, range(2, 7), 2); } });
  for (const t of [map, shine, bump]) t.flipY = false;
  const nut = surface(72, 96, (u, v) => [...nutPoint(u, v), C(0xffffff), v, u]);
  // 끝의 솜털과 마른 암술대
  const cap = surface(8, 28, (u, v) => { const [x, y, z] = nutPoint(0.012 + u * 0.1, v); return [x * 1.01, y + 0.003, z * 1.01, C(0xb98f62), u, v]; });
  const beard = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * 2 * PI + range(-0.3, 0.3), s = range(0.06, 0.13), h = range(0.16, 0.26); return dye(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.98, 0), V(cos(a) * s * 0.4, 1.03 + h * 0.5, sin(a) * s * 0.4), V(cos(a) * s * 1.6, 1.02 + h, sin(a) * s * 1.6)]), 6, 0.011, 5), rnd() < 0.5 ? 0xd9bd8a : 0x9a7446); });
  const fuzz = mergeGeometries([cap, fur(cap, 700, 0.075, -1, 0.5), ...beard]);

  // 밤송이: 네 갈래로 벌어진 껍질, 보송한 안쪽, 가시, 안에 든 밤 두 톨
  const rim = v => 0.31 + 0.075 * cos(v * 2 * PI * 4), wall = (u, v, r) => { const f = (rim(v) + u * (1 - rim(v))) * PI, a = -v * 2 * PI, open = 1 + 0.1 * exp(-u * 7); return [sin(f) * cos(a) * r * open, cos(f) * r, sin(f) * sin(a) * r * open]; };
  const burrGeo = (rows, cols, count, thick) => {
  const husk = surface(rows, cols, (u, v) => [...wall(u, 1 - v, 0.72), C(0x8b8a35).lerp(C(0x5d4a20), noise(u * 9, v * 14)), u, v]), lining = surface(rows * 0.6 | 0, cols, (u, v) => [...wall(u, v, 0.655), C(0xf0dfb4).lerp(C(0xb98f55), ss(u, 0.1, 0.7)), u, v]), edge = surface(3, cols, (u, v) => [...wall(0, v, 0.655 + u * 0.065), C(0xd9c58c), u, v]);
  const spine = new THREE.ConeGeometry(thick, 1, thick > 0.0125 ? 3 : 4, 1, true).translate(0, 0.5, 0), spines = [], up = V(0, 1, 0), root = C(0x7d8a30), end = C(0xe3cf7c), brown = C(0x9a6a2c);
  for (let i = 0; i < count; i++) {
    const d = onBall(), a = ((Math.atan2(-d.z, d.x) / (2 * PI)) + 1) % 1; if (Math.acos(d.y) / PI < rim(a) + 0.012) continue;
    const lean = d.clone().add(onBall().multiplyScalar(0.38)).normalize(), h = range(0.2, 0.31), g = spine.clone(), p = g.attributes.position, col = new Float32Array(p.count * 3), t = rnd(); for (let j = 0; j < p.count; j++) root.clone().lerp(brown, t * 0.7).lerp(end, p.getY(j)).toArray(col, j * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); spines.push(g.applyMatrix4(new THREE.Matrix4().compose(d.multiplyScalar(0.71), new THREE.Quaternion().setFromUnitVectors(up, lean), V(1, h, 1))));
  }
  return mergeGeometries([husk, lining, edge, ...spines]); };
  const burr = burrGeo(40, 72, 2600, 0.0125), inner = [-1, 1].map(s => nut.clone().scale(0.5, 0.56, 0.5).rotateX(s > 0 ? 0 : PI).rotateX(s > 0 ? 0 : -PI).rotateY(s > 0 ? 0 : PI).rotateX(s * 0.16).translate(0, 0.2, s * 0.24));
  return {
    shell: new THREE.MeshPhysicalMaterial({ map, roughnessMap: shine, clearcoatMap: shine, bumpMap: bump, bumpScale: 1.1, roughness: 1, clearcoat: 1, clearcoatRoughness: 0.12 }), dry: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }),
    burrGeo, small: (nu, nv) => surface(nu, nv, (u, v) => [...nutPoint(u, v), C(0xffffff), v, u]), nut, fuzz, nutLift: lifts([nut]), burr, inner: mergeGeometries(inner), burrLift: lifts([burr]),
  };
}

// 눈덩이: 굴러가며 눈을 말아 올린 자국, 알갱이, 박힌 낙엽과 지푸라기와 열매
function snowKit() {
  const n3 = (x, y, z) => (noise(x + z * 0.7 + 40, y + 40) + noise(y + x * 0.6 + 80, z + 60) + noise(z + y * 0.8 + 20, x + 90)) / 3;
  const shape = d => { // 방향마다의 반지름
    const a = (Math.atan2(d.y, d.x) / (2 * PI) + 1) % 1, ragged = 0.52 + 0.16 * (noise(a * 11 + 3, 5) - 0.5) + 0.06 * (noise(a * 37, 9) - 0.5), band = 1 - ss(abs(d.z), ragged - 0.035, ragged + 0.035);
    const turn = (a * 2 + 0.1 * noise(d.z * 6 + 10, 4)) % 1; // 두 번 말린 눈 이불의 끝단
    return 0.86 + band * (0.055 + 0.1 * (1 - ss(turn, 0, 0.94)) * ss(turn, 0, 0.035)) + 0.1 * (n3(d.x * 2.6, d.y * 2.6, d.z * 2.6) - 0.5) + 0.05 * (n3(d.x * 8, d.y * 8, d.z * 8) - 0.5) + 0.022 * (n3(d.x * 23, d.y * 23, d.z * 23) - 0.5);
  };
  const ico = new THREE.IcosahedronGeometry(1, 26); ico.deleteAttribute('uv'); ico.deleteAttribute('normal'); const ball = mergeVertices(ico, 1e-5), p = ball.attributes.position, col = new Float32Array(p.count * 3), d = V(0, 0, 0), white = C(0xffffff), blue = C(0x86acdf);
  for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); const r = shape(d), e = 0.05, around = (shape(V(d.x + e, d.y, d.z).normalize()) + shape(V(d.x - e, d.y, d.z).normalize()) + shape(V(d.x, d.y + e, d.z).normalize()) + shape(V(d.x, d.y - e, d.z).normalize()) + shape(V(d.x, d.y, d.z + e).normalize()) + shape(V(d.x, d.y, d.z - e).normalize())) / 6; white.clone().lerp(blue, min(0.9, max(0, (around - r) * 60 + 0.1))).toArray(col, i * 3); d.multiplyScalar(r); p.setXYZ(i, d.x, d.y, d.z); }
  ball.setAttribute('color', new THREE.BufferAttribute(col, 3)); ball.computeVertexNormals();
  const put = (g, dir, sink, twist = rnd() * 6.3) => g.applyMatrix4(new THREE.Matrix4().compose(dir.clone().multiplyScalar(shape(dir) - sink), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), twist)), V(1, 1, 1)));
  const plain = g => { g.deleteAttribute('uv'); return g; }, clod = r => { const g = new THREE.IcosahedronGeometry(r, 1); g.deleteAttribute('uv'); g.deleteAttribute('normal'); const m = mergeVertices(g, 1e-5), q = m.attributes.position; for (let i = 0; i < q.count; i++) { const k = range(0.72, 1.15); q.setXYZ(i, q.getX(i) * k, q.getY(i) * k * 0.8, q.getZ(i) * k); } m.computeVertexNormals(); return dye(m, 0xffffff); };
  const crumbs = Array.from({ length: 420 }, () => put(clod(0.009 + 0.034 * rnd() ** 4), onBall(), 0.004));
  const leaf = c => { const g = surface(18, 10, (u, v) => { const s = v * 2 - 1, w = 0.13 * sin(PI * u ** 0.8) * (1 + 0.28 * sin(u * 19)) + 0.006, x = u * 0.5 - 0.25; return [x, 0.02 - 0.5 * x * x * (u < 0.5 ? 1 : 0.1) + 0.03 * s * s + 0.01 * abs(sin(u * 22)), s * w, C(c).lerp(C(0x4a2410), 0.65 * exp(-((s / 0.12) ** 2)) + 0.25 * noise(u * 9, v * 7)), u, v]; }); return plain(g); };
  const rod = (r, h, c) => plain(dye(new THREE.CylinderGeometry(r * 0.6, r, h, 6), c)), dirs = [V(0.5, 0.75, 0.42), V(-0.8, 0.3, 0.52), V(0.2, -0.85, 0.5), V(-0.3, 0.6, -0.74), V(0.75, -0.4, 0.53), V(0.1, 0.15, 0.98), V(-0.55, -0.6, 0.58)].map(q => q.normalize());
  const stuck = [put(leaf(0xb5561f), dirs[0], -0.022), put(leaf(0xc98a2e), dirs[1], -0.022), put(leaf(0x8f3f1c), dirs[2], -0.022), put(leaf(0xb5561f), dirs[3], -0.022)];
  for (let i = 0; i < 16; i++) stuck.push(put(rod(0.007, range(0.2, 0.42), rnd() < 0.5 ? 0xd8bd74 : 0xa98a4a).rotateZ(range(1.1, 1.5)), onBall(), -0.012));
  for (let i = 0; i < 9; i++) { const g = plain(dye(new THREE.IcosahedronGeometry(range(0.025, 0.05), 2), [0x7c746a, 0x5e564c, 0x94897a][i % 3])); stuck.push(put(mergeVertices(g).toNonIndexed(), onBall(), 0.006)); }
  // 가지 하나에 빨간 열매 셋
  const twig = [rod(0.017, 0.5, 0x5b3a24).translate(0, 0.16, 0), rod(0.01, 0.22, 0x5b3a24).rotateZ(-0.8).translate(0.07, 0.26, 0)]; for (const [x, y, z] of [[0.17, 0.35, 0], [0.01, 0.43, 0.02], [0.11, 0.24, 0.04]]) twig.push(plain(dye(new THREE.SphereGeometry(0.045, 14, 10).translate(x, y, z), 0xd1261f)));
  stuck.push(...twig.map(g => put(g.rotateZ(0.5), dirs[4], 0.06, 0.4)));
  const snow = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }); snow.userData.bare = true;
  // 눈 결정: 보는 각도에 따라 점점이 반짝인다
  snow.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vSnow;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSnow = position;');
    s.fragmentShader = `varying vec3 vSnow; float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }\n` + s.fragmentShader
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 cell=floor(vSnow*70.); float near=1.-smoothstep(.25,.9,length(fwidth(vSnow*70.))); vec3 tiny=vec3(h31(cell),h31(cell+17.),h31(cell+41.))-.5; normal=normalize(normal+tiny*.22*near);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(.03,.045,.075) + vec3(.9,.96,1.)*pow(max(0.,dot(normalize(tiny),normalize(vViewPosition))),24.)*step(.82,h31(cell+73.))*2.2*near;`);
  };
  const flat = gs => mergeGeometries(gs.map(g => (g.index ? g.toNonIndexed() : g)));
  return { snow, ball: mergeGeometries([ball, ...crumbs]), stuck: flat(stuck), stuffM: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), chip: clod(1), lift: lifts([ball]) };
}

let nuts, snows, count = 0;
function roller(kind, lift, yaw, fill) {
  const g = new THREE.Group(), axis = new THREE.Group(), roll = new THREE.Group(), r = MOVER_R[kind]; g.add(axis); axis.add(roll); axis.rotation.y = yaw; roll.scale.setScalar(r); fill(roll);
  return { g, r, tick(t, side = t * 0.5) { const a = -side / r; roll.rotation.z = a; axis.position.y = liftAt(lift, a) * r; } };
}
// 바닥에 떨어져 있는 밤송이와 알밤 (world.js가 여러 개를 한꺼번에 놓는다)
export function fallenNuts(fine) {
  nuts ??= chestnutKit(); const k = nuts, nut = k.small(fine ? 26 : 12, fine ? 34 : 16), inside = mergeGeometries([-1, 1].map(s => nut.clone().scale(0.5, 0.56, 0.5).rotateY(s > 0 ? 0 : PI).rotateX(s * 0.16).translate(0, 0.2, s * 0.24)));
  return { nut, inside, burr: k.burrGeo(fine ? 18 : 8, fine ? 32 : 16, fine ? 900 : 260, fine ? 0.017 : 0.03), shell: k.shell, dry: k.dry, tiny: (fine ? [[18, 32, 520, 0.022], [16, 28, 230, 0.032], [12, 22, 100, 0.045]] : [[8, 16, 260, 0.03], [8, 16, 150, 0.04], [8, 16, 80, 0.05]]).map(a => k.burrGeo(...a)) }; // tiny: 멀리서 보는 밤송이. 벌어진 껍질은 그대로 두고 가시만 적고 굵게
}
// 세 번째마다 밤송이가 섞여 굴러온다
export function chestnut() {
  nuts ??= chestnutKit(); const k = nuts;
  return count++ % 3 === 2 ? roller('chestnut', k.burrLift, 0.3, o => { add(o, k.burr, k.dry); add(o, k.inner, k.shell); }) : roller('chestnut', k.nutLift, 0.35, o => { add(o, k.nut, k.shell); add(o, k.fuzz, k.dry); });
}
export function snowball() {
  snows ??= snowKit(); const k = snows, v = roller('snowball', k.lift, 0.18, o => { add(o, k.ball, k.snow); add(o, k.stuck, k.stuffM); }), N = 16, bits = new THREE.InstancedMesh(k.chip, k.snow, N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  bits.castShadow = true; bits.frustumCulled = false; v.g.add(bits); const spin = v.tick;
  // 뒤로 튀는 눈 부스러기. 빠를수록 크고, 언덕 끝에서 멈추면 사라진다
  return { g: v.g, tick(t, side = t * 0.5, p) {
    spin(t, side); const dir = p?.dir ?? 1, fast = p?.fast ?? 1;
    for (let i = 0; i < N; i++) { const h = noise(i * 7.3, 1), f = ((side * dir * 0.55 + i * 0.618) % 1 + 1) % 1, s = (0.03 + 0.05 * h) * (1 - f * f) * fast; m.compose(V(-dir * (0.15 + f * (0.9 + h * 0.7)), 0.05 + (0.35 + 0.5 * h) * 4 * f * (1 - f) * 0.7, (noise(i * 3.1, 8) - 0.5) * 1.3), q.setFromEuler(e.set(f * 7, i, f * 5)), V(s, s, s)); bits.setMatrixAt(i, m); }
    bits.instanceMatrix.needsUpdate = true;
  } };
}

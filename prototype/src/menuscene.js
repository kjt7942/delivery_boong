// 메뉴용 3D 무대 두 개: 차가 늘어선 헛간 차고, 코스가 이어진 농장 지도.
// 차는 CARS, 코스는 STAGES 개수만큼 자리가 저절로 늘어난다
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildPickup, pumpkinGeometry } from './pickup.js';
import { buildMover } from './movers.js';
import { cupGeometry } from './squirrel.js';
import { createSim } from './sim.js';
import { MOVER_R, noise, ss, clamp } from './track.js';
import { STAGES } from './stages.js';
import { THEMES } from './theme.js';
import { CARS, lookOf } from './garage.js';

const SMALL = matchMedia('(pointer: coarse)').matches, BASE = import.meta.env.BASE_URL, BAY = 6.4, GAP = 22;
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, range = (a, b) => a + (b - a) * rnd();
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
const at = (geo, x, y, z) => geo.translate(x, y, z);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const mat4 = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0, sy = s, sz = s) => M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, sy, sz)).clone();
const many = (parent, geo, mat, list, tint) => {
  if (!list.length) return;
  if (list.length > 60) { // 많은 것은 가로로 나눠, 화면 밖 묶음은 그리지 않는다
    const cells = new Map(); list.forEach((x, i) => { const k = Math.floor(x.elements[12] / 24); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); });
    if (cells.size > 1) { for (const ids of cells.values()) one(parent, geo, mat, ids.map(i => list[i]), tint && ((c, i) => tint(c, ids[i]))); return; }
  }
  one(parent, geo, mat, list, tint);
};
const one = (parent, geo, mat, list, tint) => {
  const m = new THREE.InstancedMesh(geo, mat, list.length), c = new THREE.Color();
  list.forEach((x, i) => { m.setMatrixAt(i, x); if (tint) m.setColorAt(i, tint(c, i)); });
  m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); parent.add(m);
};
const put = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
const colored = (geo, color) => { const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(color); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const lumpy = (r, detail, amp, f = 3) => { const g = new THREE.IcosahedronGeometry(r, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); const o = mergeVertices(g), p = o.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amp * (noise(x * f + 9, y * f + z * f * 1.3 + 4) - 0.5); p.setXYZ(i, x * k, y * k, z * k); } o.computeVertexNormals(); return o; };

// 널빤지: 나뭇결과 옹이를 셰이더로 그린다. 긴 쪽은 상자의 x축
function plankMat(o = {}) {
  const m = std(0xffffff, { roughness: 0.72, ...o });
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec3 vG; varying float vS;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); vG=position*sc; vS=dot(instanceMatrix[3].xyz,vec3(3.7,5.1,7.3));`);
    sh.fragmentShader = `varying vec3 vG; varying float vS;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 g=vec2(vG.x*.55+vS, (vG.y+vG.z)*5.+vS*3.); float w=n(g*vec2(1.,1.)), r=sin((g.y+w*3.)*7.)*.5+.5, f=n(vec2(g.x*6.,g.y*22.));
      diffuseColor.rgb*=(.66+.26*r+.24*f)*(1.-.45*smoothstep(.9,.97,n(g*vec2(2.6,.5)+31.)));`);
  };
  return m;
}
const strawMat = () => { const m = std(0xe3b64e, { roughness: 1 }); m.onBeforeCompile = sh => {
  sh.vertexShader = 'varying vec3 vG;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vG = position + instanceMatrix[3].xyz;');
  sh.fragmentShader = `varying vec3 vG; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float y=vG.y*46.+vG.z*40., x=vG.x*7.; float a=n(vec2(x+sin(y*.3),y)), b=n(vec2(x*1.7+y*.12,y*1.9)); diffuseColor.rgb*=.42+.75*a*b*1.5+.25*b;`);
}; return m; };
const paper = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const leafShape = (() => { const g = new THREE.PlaneGeometry(1, 1, 4, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + 0.5; p.setXYZ(i, u * (0.14 + 0.46 * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.06))), v, 0.5 * v * v - u * u * 0.2 + Math.sin(v * 20 + u * 3) * 0.03 * u * u); } g.computeVertexNormals(); return g; })();
const cabbage = mergeGeometries([colored(lumpy(0.42, 3, 0.2).translate(0, 0.38, 0), 0xb9d67a), ...Array.from({ length: 11 }, (_, i) => colored(leafShape.clone().rotateX(1.05 - i * 0.06).rotateY(i * 2.4), i < 6 ? 0x5c9436 : 0x7fb24a))]);
const broccoli = mergeGeometries([colored(new THREE.CylinderGeometry(0.28, 0.42, 1.6, 10).translate(0, 0.8, 0), 0xa9c77c), ...[[0, 2.3, 0, 0.95], [0.75, 1.9, 0.1, 0.68], [-0.7, 1.95, 0.25, 0.7], [0.1, 1.85, 0.75, 0.68], [-0.1, 1.9, -0.72, 0.66], [0.5, 2.4, -0.4, 0.6], [-0.45, 2.45, -0.3, 0.6]].map(([x, y, z, r], i) => colored(lumpy(r, SMALL ? 2 : 3, 0.42, 6).translate(x, y, z), i % 2 ? 0x4f8a34 : 0x3f7a2e))]);
const tomatoG = mergeGeometries([colored(new THREE.SphereGeometry(0.3, 20, 14).scale(1, 0.86, 1), 0xdf3a20), colored(new THREE.ConeGeometry(0.15, 0.07, 5).translate(0, 0.27, 0), 0x4c8a30)]);

export function createMenuScene(hdr, save, phone) {
  const scene = new THREE.Scene(); scene.environment = hdr;
  const sun = new THREE.DirectionalLight(0xffe2b0, 4), sunDir = new THREE.Vector3(), hemi = new THREE.HemisphereLight(0xdcebff, 0x8a6a40, 1);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 2048 : 4096); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
  const barn = new THREE.Group(), map = new THREE.Group(); scene.add(sun, sun.target, hemi, barn, map);
  scene.fog = new THREE.FogExp2(0xffffff, 0);
  const ids = Object.keys(CARS), rest = createSim({}), pose = (x, y, z, yaw, extra) => ({ ...rest, x, y, z, yaw, phase: 'idle', steam: 100, cargo: rest.cargo, ...extra });

  // ───── 헛간 차고 ─────
  const bayX = i => i * BAY, cars = {}, disks = [];
  const buildCar = id => {
    if (cars[id]) for (const o of [cars[id].root, ...cars[id].cargo]) o.removeFromParent();
    cars[id] = buildPickup(barn, lookOf({ ...save, car: id }));
  };
  {
    const x0 = -9, x1 = bayX(ids.length - 1) + 9, W = x1 - x0, wood = plankMat(), Z = -4.6, planks = [], beams = [];
    for (let z = Z; z < 9; z += 0.62) for (let x = x0 + rnd() * -2; x < x1; x += 4.4) planks.push(mat4(x + 2.2, -0.05, z, 0, 4.37, 0, 0, 0.1, 0.6));
    many(barn, new RoundedBoxGeometry(1, 1, 1, 1, 0.02), wood, planks, (c, i) => c.setHSL(0.07 + 0.015 * noise(i * 1.3, 1), 0.5, 0.25 + 0.09 * noise(i * 2.1, 5)));
    put(barn, new THREE.PlaneGeometry(W + 4, 16).rotateX(-Math.PI / 2), std(0x2a180c), (x0 + x1) / 2, -0.08, 2);
    const walls = [], win = i => bayX(i) - BAY / 2;
    for (let x = x0; x < x1; x += 0.72) { // 뒷벽은 세로 널, 창 자리는 비운다
      const hole = Array.from({ length: ids.length + 1 }, (_, i) => win(i)).some(w => Math.abs(x + 0.36 - w) < 1.1);
      for (const [a, b] of hole ? [[0, 1.75], [3.75, 6.6]] : [[0, 6.6]]) walls.push(mat4(x + 0.36, (a + b) / 2, Z + range(-0.02, 0.02), 0, b - a, 0, Math.PI / 2, 0.735, 0.14));
    }
    many(barn, new THREE.BoxGeometry(1, 1, 1), wood, walls, (c, i) => c.setHSL(0.025 + 0.012 * noise(i * 1.7, 3), 0.58, 0.25 + 0.06 * noise(i * 2.3, 7))); // 헛간 붉은 칠
    for (let i = 0; i <= ids.length; i++) {
      const w = win(i);
      beams.push(mat4(w + 1.05, 2.75, Z + 0.12, 0, 2.2, 0, Math.PI / 2, 0.16, 0.2), mat4(w - 1.05, 2.75, Z + 0.12, 0, 2.2, 0, Math.PI / 2, 0.16, 0.2), mat4(w, 1.72, Z + 0.2, 0, 2.5, 0, 0, 0.14, 0.42), mat4(w, 3.8, Z + 0.12, 0, 2.4, 0, 0, 0.16, 0.2), mat4(w, 2.75, Z + 0.08, 0, 2.1, 0, 0, 0.07, 0.07), mat4(w, 2.75, Z + 0.08, 0, 2.1, 0, Math.PI / 2, 0.07, 0.07));
    }
    beams.push(mat4((x0 + x1) / 2, 5.2, Z + 0.35, 0, W, 0, 0, 0.32, 0.3), mat4((x0 + x1) / 2, 0.2, Z + 0.14, 0, W, 0, 0, 0.4, 0.12));
    many(barn, new RoundedBoxGeometry(1, 1, 1, 1, 0.03), wood, beams, (c, i) => c.setHSL(0.085, 0.4, 0.45 + 0.08 * noise(i * 3.1, 2)));
    const shut = []; for (let i = 0; i <= ids.length; i++) for (const q of [-1, 1]) { for (const k of [-0.27, 0, 0.27]) shut.push(mat4(win(i) + q * 1.56 + k, 2.75, Z + 0.17, 0, 2.2, 0, Math.PI / 2, 0.25, 0.08)); for (const y of [2.05, 3.45]) shut.push(mat4(win(i) + q * 1.56, y, Z + 0.23, 0, 0.8, 0, 0, 0.14, 0.05)); }
    many(barn, new THREE.BoxGeometry(1, 1, 1), wood, shut, c => c.setHSL(0.3, 0.32, 0.4)); // 초록 덧문
    // 창밖 농장 풍경과 비쳐 드는 빛
    const view = new THREE.MeshBasicMaterial({ map: paper(256, 256, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#8fd0f2'); s.addColorStop(0.62, '#fdf3cf'); g.fillStyle = s; g.fillRect(0, 0, w, h); for (const [y, c, a] of [[165, '#b4d08a', 14], [190, '#86b558', 10], [220, '#5f9440', 7]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 4) g.lineTo(x, y + Math.sin(x * 0.024 + y) * a); g.lineTo(w, h); g.fill(); } }), color: 0xffffff });
    const shaft = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; void main(){ gl_FragColor=vec4(vec3(1.,.86,.6), smoothstep(0.,.35,u.x)*smoothstep(1.,.65,u.x)*u.y*u.y*.13); }' });
    for (let i = 0; i <= ids.length; i++) {
      put(barn, new THREE.PlaneGeometry(2.2, 2.1), view, win(i), 2.75, Z - 0.1).castShadow = false;
      for (const k of [-0.4, 0.4]) { const s = put(barn, new THREE.PlaneGeometry(1.5, 6), shaft, win(i) + 0.9 + k, 1.4, Z + 2.2); s.rotation.set(-0.95, 0, 0.22); s.castShadow = s.receiveShadow = false; }
    }
    // 소품: 꿀단지 선반, 채소 상자, 짚단, 호박, 농장 깃발, 연장
    const honey = new THREE.MeshPhysicalMaterial({ color: 0xf0a01c, emissive: 0xc86a00, emissiveIntensity: 0.35, roughness: 0.12, clearcoat: 1 }), cream = std(0xfff3d8), straw = strawMat(), leaf = std(0xffffff, { vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }), iron = std(0x4b4d50, { metalness: 0.7, roughness: 0.45 });
    const boards = [], jars = [], lids = [], bales = [], ropes = [], crates = [], toms = [], cabs = [], bulbs = [];
    const jar = new THREE.LatheGeometry([[0.001, 0], [0.2, 0], [0.24, 0.05], [0.25, 0.3], [0.2, 0.42], [0.18, 0.45]].map(p => new THREE.Vector2(...p)), 24), baleG = new RoundedBoxGeometry(1.5, 0.8, 0.9, 4, 0.12), bp = baleG.attributes.position;
    for (let i = 0; i < bp.count; i++) { const k = 1 + 0.05 * (noise(bp.getX(i) * 9 + 3, bp.getY(i) * 14 + bp.getZ(i) * 9) - 0.5); bp.setXYZ(i, bp.getX(i) * k, bp.getY(i) * k, bp.getZ(i) * k); } baleG.computeVertexNormals();
    const banner = paper(768, 384, (g, w, h) => { g.fillStyle = '#fff6e0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3f6b34'; g.lineWidth = 8; g.setLineDash([26, 16]); g.strokeRect(22, 22, w - 44, h - 44); });
    const im = new Image(); im.onload = () => { banner.image.getContext('2d').drawImage(im, 84, 92, 600, 200); banner.needsUpdate = true; }; im.src = `${BASE}logo/wide.png`;
    const cloth = std(0xffffff, { map: banner, side: THREE.DoubleSide, roughness: 0.95 });
    ids.forEach((id, i) => {
      const x = bayX(i);
      if (i % 2 === 0) { const f = new THREE.PlaneGeometry(2.3, 1.15, 24, 6), q = f.attributes.position; for (let k = 0; k < q.count; k++) q.setZ(k, Math.sin(q.getX(k) * 4.2) * 0.05 * (0.7 - q.getY(k))); f.computeVertexNormals(); put(barn, f, cloth, x, 3.15, Z + 0.3); }
      else for (const y of [2.3, 3.15]) { boards.push(mat4(x, y, Z + 0.35, 0, 2.3, 0, 0, 0.08, 0.5)); for (let k = 0; k < 5; k++) { jars.push(mat4(x - 0.9 + k * 0.45, y + 0.04, Z + 0.36)); lids.push(mat4(x - 0.9 + k * 0.45, y + 0.52, Z + 0.36)); } }
      const s = i % 2 ? 1 : -1;
      for (const [dx, y, r] of [[-0.8, 0.4, 0.1], [0.8, 0.4, -0.08], [0.05, 1.2, 0.06]]) { const bx = x - 3.2 + dx; bales.push(mat4(bx, y, Z + 1, r)); for (const k of [-0.4, 0.4]) ropes.push(mat4(bx + k * Math.cos(r), y, Z + 1 - k * Math.sin(r), r)); }
      const cx = x + s * 2.35, cz = Z + 1.5; for (const y of [0.16, 0.42, 0.68]) for (const [px, pz, ry, l] of [[0, 0.5, 0, 1.4], [0, -0.5, 0, 1.4], [0.68, 0, Math.PI / 2, 1], [-0.68, 0, Math.PI / 2, 1]]) crates.push(mat4(cx + px, y, cz + pz, ry, l, 0, 0, 0.2, 0.06));
      for (let k = 0; k < 12; k++) (i % 2 ? cabs : toms).push(mat4(cx - 0.45 + (k % 4) * 0.3, 0.68 + rnd() * 0.08, cz - 0.3 + Math.floor((k % 12) / 4) * 0.3, rnd() * 6, i % 2 ? 0.42 : 0.62));
      const pk = put(barn, pumpkinGeometry(1, 12, 60, 24), std(0xe07a1e, { roughness: 0.45 }), x + 2.6, 0.52, 2.6 + (i % 2)); pk.scale.setScalar(0.62 + 0.12 * (i % 3)); put(barn, new THREE.CylinderGeometry(0.05, 0.1, 0.3, 7), std(0x6f7436), x + 2.6, 1.05, 2.6 + (i % 2)).rotation.z = 0.3;
      // 갈퀴와 삽
      const tool = new THREE.Group(); tool.position.set(x + 1.02, 0, Z + 0.75); tool.rotation.set(-0.13, 0, -0.04); barn.add(tool); put(tool, new THREE.CylinderGeometry(0.035, 0.04, 2.1, 8), cream, 0, 1.05, 0); put(tool, new THREE.BoxGeometry(0.7, 0.06, 0.06), iron, 0, 2.1, 0); for (let k = 0; k < 6; k++) put(tool, new THREE.BoxGeometry(0.03, 0.22, 0.03), iron, -0.3 + k * 0.12, 2.22, 0);
      // 회전 받침
      const disk = new THREE.Group(); disk.position.x = x; barn.add(disk); disks.push(disk);
      put(disk, new THREE.CylinderGeometry(2.25, 2.32, 0.14, 72), std(0xd9bd86, { roughness: 0.7 }), 0, 0.07, 0); put(disk, new THREE.TorusGeometry(2.2, 0.05, 10, 90).rotateX(Math.PI / 2), std(0x4d8a3a, { roughness: 0.5 }), 0, 0.14, 0);
    });
    many(barn, new THREE.BoxGeometry(1, 1, 1), wood, [...boards, ...crates], c => c.setHSL(0.09, 0.42, 0.5)); many(barn, jar, honey, jars); many(barn, new THREE.CylinderGeometry(0.2, 0.2, 0.1, 20), cream, lids);
    many(barn, baleG, straw, bales); many(barn, new RoundedBoxGeometry(0.05, 0.84, 0.94, 2, 0.02), std(0x8a5a2c), ropes); many(barn, tomatoG, leaf, toms); many(barn, cabbage, leaf, cabs);
    for (let x = x0 + 0.5; x < x1; x += 0.95) { const u = ((x - win(0)) / BAY % 1 + 1) % 1; bulbs.push(mat4(x, 5.05 - Math.sin(u * Math.PI) * 0.62, Z + 1.3)); }
    many(barn, new THREE.SphereGeometry(0.085, 12, 10), new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb84a, emissiveIntensity: 2.6 }), bulbs);
    ids.forEach(buildCar);
  }

  // ───── 농장 지도 ─────
  const N = STAGES.length, site = i => new THREE.Vector3(i * GAP, 0, Math.sin(i * 1.9 + 0.4) * 5.5);
  const curve = new THREE.CatmullRomCurve3([site(-1).setX(-GAP * 0.8), ...STAGES.map((_, i) => site(i)), site(N).setX((N + 0.8) * GAP)], false, 'centripetal');
  const uOf = i => (i + 1) / (N + 1), road = curve.getPoints((N + 1) * 36), RIV = GAP * 1.5;
  const roadD = (x, z) => { let d = 1e9; for (const p of road) d = Math.min(d, (p.x - x) ** 2 + (p.z - z) ** 2); return Math.sqrt(d); };
  const riverD = (x, z) => N > 2 ? Math.abs(x - RIV - Math.sin(z * 0.14) * 2.4) : 99;
  const plots = []; for (let i = -1; i < N; i++) for (const s of [-1, 1]) if (i !== 1) plots.push({ x: i * GAP + GAP / 2, z: s * 14 + (site(i).z + site(i + 1).z) / 2, i: plots.length });
  const inPlot = (x, z, m = 0) => plots.find(p => Math.abs(p.x - x) < 5 + m && Math.abs(p.z - z) < 4 + m);
  const landH = (x, z, d = roadD(x, z)) => {
    const far = ss(3, 12, d), p = inPlot(x, z), flat = plots.reduce((m, q) => Math.min(m, ss(0, 5, Math.max(Math.abs(q.x - x) - 5.4, Math.abs(q.z - z) - 4.6))), 1);
    let y = far * ((noise(x * 0.07 + 5, z * 0.07) - 0.25) * 4 + noise(x * 0.3, z * 0.3) * 0.5) * (0.12 + 0.88 * flat) + ss(22, 46, Math.abs(z)) * 7 * noise(x * 0.05, 3);
    if (p) y += Math.sin(z * Math.PI / 0.8) * 0.12; // 이랑
    return y - 1.5 * (1 - ss(1.6, 3.8, riverD(x, z)));
  };
  const HOUSE_Z = -8.5, siteTint = { dawn: 0xa9c95a, dusk: 0xd09a4a, night: 0x35607a, rain: 0x4f8f6a, storm: 0x5f5488, meadow: 0x9fd456, autumn: 0xc9762f, oak: 0xc9a83e, snow: 0xf4f8ff }, pins = [], spin = [], fall = [], flash = [], crawl = [];
  const homes = STAGES.map((s, i) => { const p = site(i); return new THREE.Vector3(p.x, 0, p.z + HOUSE_Z); });
  {
    const x0 = -46, x1 = (N - 1) * GAP + 46, geo = new THREE.PlaneGeometry(x1 - x0, 110, Math.round((x1 - x0) * 1.9), 210).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, -10), p = geo.attributes.position, col = new Float32Array(p.count * 3), uv = geo.attributes.uv, c = new THREE.Color(), k = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), d = roadD(x, z); p.setY(i, landH(x, z, d)); uv.setXY(i, x * 0.12, z * 0.12);
      c.set(0x6f9c34).lerp(k.set(0xa3b045), noise(x * 0.12, z * 0.12)).lerp(k.set(0x477a2b), ss(0.55, 0.9, noise(x * 0.25 + 7, z * 0.25)));
      homes.forEach((h, j) => { const q = Math.hypot(x - h.x, z - h.z - 3); c.lerp(k.set(siteTint[STAGES[j].theme] ?? 0xa9c95a), (1 - ss(6, 11.5, q + noise(x * 0.5, z * 0.5) * 2)) * 0.85); });
      if (inPlot(x, z)) c.set(0x7a4f2c).lerp(k.set(0x9a6a3c), 0.5 + 0.5 * Math.sin(z * Math.PI / 0.8));
      c.lerp(k.set(0xc4935a), 1 - ss(1.5, 2.3, d + noise(x * 0.9, z * 0.9) * 0.5)); if (d < 2) c.multiplyScalar(1 - 0.16 * Math.exp(-(((d - 0.72) / 0.22) ** 2)));
      c.lerp(k.set(0xc9b083), (1 - ss(2.8, 4.4, riverD(x, z))) * (d < 2 ? 0 : 0.9)); c.toArray(col, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
    const tl = new THREE.TextureLoader(), t = tl.load(`${BASE}tex/forest_ground_04_Diffuse.webp`), nm = tl.load(`${BASE}tex/mossy_rock_nor_gl.webp`); for (const q of [t, nm]) { q.wrapS = q.wrapT = THREE.RepeatWrapping; q.anisotropy = 8; }
    const land = std(0xffffff, { map: t, normalMap: nm, normalScale: new THREE.Vector2(0.5, 0.5), vertexColors: true, roughness: 0.95 });
    land.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'vec3 av=texture2D(map,vMapUv,9.).rgb+.02, tx=texture2D(map,vMapUv).rgb+.02; diffuseColor.rgb*=mix(vec3(1.),clamp(tx/av,.4,1.7),.45);'); };
    put(map, geo, land).castShadow = false;
    if (N > 2) { const w = put(map, new THREE.PlaneGeometry(13, 110, 1, 1).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x3f9cb0, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.86, normalMap: nm, normalScale: new THREE.Vector2(0.12, 0.12) }), RIV, -0.62, -10); w.castShadow = false; }
    const wood = plankMat(), deckP = [], posts = [], fence = [];
    for (let k = -9; k <= 9; k++) { const i = Math.round(road.findIndex(q => q.x > RIV + k * 0.52)); if (N > 2 && i > 0) { const q = road[i], a = Math.atan2(-(road[i + 1].z - road[i - 1].z), road[i + 1].x - road[i - 1].x); deckP.push(mat4(q.x, 0.06, q.z, a + Math.PI / 2, 4.2, 0, 0, 0.14, 0.48)); if (k % 3 === 0) for (const s of [-1, 1]) posts.push(mat4(q.x + Math.sin(a) * s * 2.1, 0.4, q.z + Math.cos(a) * s * 2.1, 0, 1.4, 0, Math.PI / 2, 0.14, 0.14)); } }
    for (const q of plots) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { fence.push(mat4(q.x - 5.4 + i * 2.7, landH(q.x - 5.4 + i * 2.7, q.z + s * 4.7) + 0.5, q.z + s * 4.7, 0, 1.3, 0, Math.PI / 2, 0.16, 0.16)); if (i < 4) for (const y of [0.45, 0.85]) fence.push(mat4(q.x - 4.05 + i * 2.7, landH(q.x - 4.05 + i * 2.7, q.z + s * 4.7) + y, q.z + s * 4.7, 0, 2.7, 0, 0, 0.12, 0.07)); }
    many(map, new THREE.BoxGeometry(1, 1, 1), wood, [...deckP, ...posts], c => c.setHSL(0.085, 0.42, 0.52)); many(map, new THREE.BoxGeometry(1, 1, 1), wood, fence, c => c.setHSL(0.1, 0.25, 0.78));
    // 밭마다 다른 작물
    const veg = std(0xffffff, { vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }), crops = [[], [], [], []];
    for (const q of plots) for (let x = -4.4; x <= 4.5; x += 1.25) for (let r = 0; r < 5; r++) { const px = q.x + x + range(-0.1, 0.1), pz = q.z - 3 + r * 1.6; crops[q.i % 4].push(mat4(px, landH(px, pz) + 0.05, pz, rnd() * 6, range(0.8, 1.05))); }
    const onion = mergeGeometries([colored(new THREE.CylinderGeometry(0.1, 0.13, 0.7, 8).translate(0, 0.35, 0), 0xf2efda), ...[0, 1, 2, 3].map(i => colored(new THREE.ConeGeometry(0.09, 1.5, 6).translate(0, 1.3, 0).rotateZ(0.28).rotateY(i * 1.57), 0x4c9440))]);
    const vine = mergeGeometries([colored(new THREE.CylinderGeometry(0.04, 0.04, 1.7, 6).translate(0, 0.85, 0), 0x9a7442), colored(lumpy(0.55, 3, 0.7, 5).scale(1, 1.3, 1).translate(0, 0.95, 0), 0x4f8f36), ...[[0.45, 0.7, 0.3], [-0.42, 1.1, 0.35], [0.1, 1.4, 0.5], [0.4, 1.15, -0.35], [-0.3, 0.6, -0.42]].map(p => colored(new THREE.SphereGeometry(0.17, 12, 8).translate(...p), 0xe04024))]);
    const gourd = mergeGeometries([colored(pumpkinGeometry(0.5, 10, 30, 14).translate(0, 0.35, 0), 0xea8420), colored(new THREE.CylinderGeometry(0.04, 0.07, 0.24, 6).translate(0, 0.76, 0), 0x6f7436), ...[0, 1, 2].map(i => colored(new THREE.SphereGeometry(0.34, 10, 4, 0, 6.3, 0, 1.1).scale(1, 0.4, 1).translate(0.62, 0.12, 0).rotateY(i * 2.1 + 0.4), 0x5a9438))]);
    [cabbage, vine, gourd, onion].forEach((g, i) => many(map, g, veg, crops[i]));
    // 브로콜리 숲과 들꽃
    const trees = [], fl = [];
    for (let i = 0; i < 1400 && trees.length < 17 * (N + 3); i++) { const x = range(x0, x1), z = range(-50, 20), d = roadD(x, z); if (d < 6.5 || inPlot(x, z, 2) || riverD(x, z) < 5 || (z > 12 && rnd() < 0.7) || homes.some(h => Math.hypot(x - h.x, z - h.z) < 8.5)) continue; trees.push(mat4(x, landH(x, z, d) - 0.15, z, rnd() * 6, range(0.8, 1.75))); }
    for (let i = 0; i < 700 * (N + 2) / 3; i++) { const x = range(x0, x1), z = range(-30, 22), d = roadD(x, z); if (d < 2.6 || inPlot(x, z, 1) || riverD(x, z) < 3.5) continue; fl.push(mat4(x, landH(x, z, d) + 0.14, z, 0, range(0.7, 1.5))); }
    many(map, broccoli, veg, trees, (c, i) => c.setHSL(0.27, 0.1 + 0.2 * noise(i, 2), 0.75 + 0.2 * noise(i * 1.7, 6)));
    many(map, new THREE.IcosahedronGeometry(0.1, 1), std(0xffffff), fl, (c, i) => c.set([0xffffff, 0xffd84a, 0xff9fb8, 0xc9b0ff][i % 4]));

    const tuft = mergeGeometries(Array.from({ length: 5 }, (_, i) => new THREE.ConeGeometry(0.05, 0.62, 3).translate(0, 0.28, 0).rotateZ(0.45).rotateY(i * 1.26))), tufts = [];
    for (let i = 0; i < (phone ? 900 : 1700) * (N + 2) / 3; i++) { const x = range(x0, x1), z = range(-34, 24), d = roadD(x, z); if (d < 2.1 || inPlot(x, z, 0.3) || riverD(x, z) < 3.3) continue; tufts.push(mat4(x, landH(x, z, d) - 0.05, z, rnd() * 6, range(0.7, 1.7))); }
    many(map, tuft, std(0xffffff), tufts, (c, i) => c.setHSL(0.21 + 0.06 * noise(i * 0.7, 3), 0.55, 0.26 + 0.12 * noise(i * 1.3, 8)));

    // 코스마다 집과 날씨
    const jarG = new THREE.LatheGeometry(new THREE.SplineCurve([[0.62, 0], [0.88, 0.45], [1, 1.05], [0.92, 1.6], [0.7, 1.95], [0.78, 2.08]].map(q => new THREE.Vector2(...q))).getPoints(30), 48), lidG = new THREE.LatheGeometry(new THREE.SplineCurve([[0.86, 0], [0.88, 0.08], [0.6, 0.24], [0.2, 0.34], [0.17, 0.44], [0.001, 0.47]].map(q => new THREE.Vector2(...q))).getPoints(20), 40);
    const glaze = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.35, clearcoat: 0.8, side: THREE.DoubleSide }), lit = new THREE.MeshStandardMaterial({ color: 0x5a3a10, emissive: 0xffb040, emissiveIntensity: 2.4 }), door = std(0x3f7fae, { roughness: 0.5 }), frame = std(0xe9d2a0);
    const cupM = std(0xffffff, { vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }); let cupG;
    const puff = mergeGeometries([[0, 0, 0, 1.5], [1.5, -0.2, 0.2, 1.1], [-1.5, -0.25, 0, 1.15], [0.7, 0.6, -0.2, 1.1], [-0.7, 0.5, 0.2, 1], [2.4, -0.45, 0, 0.65], [-2.4, -0.45, 0.1, 0.7]].map(([x, y, z, r]) => lumpy(r, 4, 0.12, 2).translate(x, y, z)));
    STAGES.forEach((s, i) => {
      const h = homes[i], g = new THREE.Group(), pump = ['dusk', 'storm', 'autumn'].includes(s.theme); h.y = landH(h.x, h.z); g.position.copy(h); map.add(g);
      const pot = (x, z, r, c) => { if (pump) { const q = r * 1.2; put(g, pumpkinGeometry(1, 12, 60, 26), glaze(c), x, q * 0.7, z).scale.setScalar(q); put(g, new THREE.CylinderGeometry(0.12, 0.26, 0.6, 9), std(0x6f7436), x, q * 1.42, z).scale.setScalar(r); } else { put(g, jarG, glaze(c), x, 0, z).scale.setScalar(r); if (s.theme === 'oak') put(g, cupG ??= cupGeometry(), cupM, x, 1.5 * r, z).scale.set(r * 1.1, r * 1.35, r * 1.1); else put(g, lidG, glaze(c), x, 2.06 * r, z).scale.setScalar(r); } };
      const [c1, c2] = pump ? [0xe27420, 0xeea038] : s.theme === 'oak' ? [0xb06a24, 0xc98a3c] : [0x8a4a2a, 0xb06a38]; pot(0, 0, 2, c1); pot(-3.2, -1, 1.15, c2); pot(3.1, -1.3, 1.35, c1);
      const disc = new THREE.CylinderGeometry(1, 1, 0.24, 36).rotateX(Math.PI / 2), fz = pump ? 2.35 : 1.95; put(g, disc, frame, 0, 1.15, fz).scale.set(0.92, 0.92, 1); put(g, disc, door, 0, 1.15, fz + 0.06).scale.set(0.76, 0.76, 1);
      for (const q of [-1, 1]) { const w = new THREE.Group(); w.rotation.y = q * 0.72; g.add(w); put(w, disc, frame, 0, 2.6, fz + (pump ? -0.14 : 0.02)).scale.set(0.42, 0.42, 1); put(w, disc, lit, 0, 2.6, fz + (pump ? -0.08 : 0.08)).scale.set(0.31, 0.31, 1); }
      const sky = new THREE.Group(); sky.position.set(h.x + 3.6, h.y + 7.6, h.z - 1); map.add(sky); spin.push(sky);
      const glow = (c, e) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: 0.6 });
      if (s.theme === 'night') { const m = new THREE.Shape(); m.absarc(0, 0, 1.5, 0.9, 5.4, false); m.quadraticCurveTo(-0.5, 0, 0.93, 1.17); put(sky, new THREE.ExtrudeGeometry(m, { depth: 0.3, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 4, curveSegments: 40 }), glow(0xffe48a, 0.9)); for (const [x, y] of [[1.6, 0.9], [2.2, -0.4], [1.1, -1.1]]) put(sky, new THREE.OctahedronGeometry(0.2), glow(0xfff4c0, 1.2), x, y, 0); }
      else if (THEMES[s.theme]?.rain) {
        const storm = s.theme === 'storm'; put(sky, puff, std(storm ? 0x6c6590 : 0xc3d2dc, { roughness: 1 }));
        const n = 90, a = new Float32Array(n * 6); for (let k = 0; k < n; k++) { const x = range(-2.6, 2.6), y = -range(0, 6), z = range(-1.4, 1.4); a.set([x, y, z, x - 0.05, y - 0.55, z], k * 6); }
        const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(a, 3)); const r = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xd4efff, transparent: true, opacity: 0.8 })); r.position.y = -0.8; sky.add(r); fall.push(r);
        if (storm) { const b = new THREE.Shape([[0.2, 0], [-0.7, -1.7], [-0.05, -1.6], [-0.6, -3.1], [0.9, -1.2], [0.2, -1.25], [0.8, 0]].map(q => new THREE.Vector2(...q))), bolt = put(sky, new THREE.ExtrudeGeometry(b, { depth: 0.2, bevelSize: 0.05, bevelThickness: 0.05 }), glow(0xffdf4a, 1.6), 0.2, -1, 1.2); flash.push(bolt); }
      } else if (THEMES[s.theme]?.snow) {
        put(sky, puff, std(0xe6eef6, { roughness: 1 })); const a = new Float32Array(210); for (let k = 0; k < 70; k++) a.set([range(-2.6, 2.6), -range(0, 6), range(-1.4, 1.4)], k * 3);
        const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(a, 3)); const f = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.28 })); f.position.y = -0.8; sky.add(f); fall.push(f);
      } else { const low = s.theme === 'dusk' || s.theme === 'autumn'; put(sky, new THREE.SphereGeometry(1.15, 32, 24), glow(low ? 0xff9a4a : 0xffd24a, 0.75)); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, m = put(sky, new THREE.ConeGeometry(0.2, 0.62, 12), glow(low ? 0xff8a3a : 0xffc83a, 0.7), Math.cos(a) * 1.75, Math.sin(a) * 1.75, 0); m.rotation.z = a - Math.PI / 2; } }
      const live = s.movers?.find(o => MOVER_R[o.kind]); if (live && s.movers[0].kind !== 'rock') { const v = buildMover(live.kind); v.g.position.set(-3.4, 0, 4.4); v.g.rotation.y = -0.6; v.g.scale.setScalar(1.7); g.add(v.g); crawl.push(v); }
      pins.push(new THREE.Vector3(h.x, h.y + 6.2, h.z));
    });
  }
  let rider, ride = -1, riderId; const pt = new THREE.Vector3(), tan = new THREE.Vector3(); let spinA = 0;
  const buildRider = () => { if (rider) for (const o of [rider.root, ...rider.cargo]) o.removeFromParent(); rider = buildPickup(map, lookOf(save)); riderId = JSON.stringify(lookOf(save)); };

  const sky = new THREE.Mesh(new THREE.SphereGeometry(230, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new THREE.Color(0xf7efcf) }, b: { value: new THREE.Color(0x6fbbe8) } }, vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b; varying vec3 v; void main(){ gl_FragColor=vec4(mix(a,b,smoothstep(0.,.5,v.y)),1.); }' })); scene.add(sky);

  let mode = '', camX = 0, camZ = 0, look = new THREE.Vector3(), turn = 0, pan = 0, first = true;
  return {
    scene, sunDir, cars, pins, count: N,
    refresh(id) { buildCar(id); },
    set(m) {
      mode = m; first = true; pan = 0; barn.visible = m === 'garage'; map.visible = m === 'map'; if (m === 'map' && riderId !== JSON.stringify(lookOf(save))) buildRider();
      const g = m === 'garage'; sunDir.set(...(g ? [-0.45, 0.62, 0.85] : [-0.55, 0.8, 0.42])).normalize();
      sun.color.set(g ? 0xffdfae : 0xfff0cf); sun.intensity = g ? 2.7 : 3; hemi.intensity = g ? 0.4 : 0.55; scene.environmentIntensity = g ? 0.36 : 0.26;
      scene.fog.color.set(g ? 0xf0d9b0 : 0xf3edcb); scene.fog.density = g ? 0 : 0.0036;
      const S = g ? 9 : 34; Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 160 }); sun.shadow.camera.updateProjectionMatrix();
    },
    rotate(d) { turn += d; }, face() { turn = 0; },
    pan(d) { pan = clamp(pan + d, -GAP * N, GAP * N); }, center() { pan = 0; },
    // index: 고른 차나 코스 번호. pad: 화면에서 패널이 가린 만큼 [오른쪽, 아래] 비율
    tick(dt, time, index, camera, pad) {
      const k = first ? 1 : 1 - Math.exp(-6 * dt), wide = innerWidth > innerHeight;
      camera.fov = 32; camera.near = 0.2;
      if (mode === 'garage') {
        camX += (bayX(index) - camX) * k; turn += dt * 0.12;
        ids.forEach((id, i) => { const on = i === index, yaw = Math.PI - 0.72 + (on ? turn : 0); cars[id].update(pose(bayX(i), 0.15, 0, yaw), time, false); disks[i].rotation.y = yaw; });
        const d = wide ? 8.6 : 11.5; camera.position.set(camX, 2.3, d); look.set(camX, wide ? 1.05 : 0.9, 0); sun.target.position.set(camX, 0, 0);
      } else {
        const goal = uOf(index); if (ride < 0) ride = goal; const step = clamp(goal - ride, -dt * 0.16, dt * 0.16); ride += step; spinA += Math.abs(step) * (N + 1) * GAP;
        curve.getPoint(ride, pt); curve.getTangent(ride, tan); if (step < 0) tan.negate();
        const side = 1 - Math.min(1, Math.abs(goal - ride) * 60);
        rider.update(pose(pt.x, 0.05 + (riverD(pt.x, pt.z) < 5 ? 0.1 : 0) + landH(pt.x, pt.z) * (riverD(pt.x, pt.z) < 5 ? 0 : 1), pt.z, Math.atan2(-tan.x, -tan.z), { spin: spinA, steer: side * 0.3, bump: Math.min(1, Math.abs(step) * 80) }), time, step === 0);
        const s = site(index), cx = clamp(s.x + pan, -GAP * 0.5, (N - 0.5) * GAP); camX += (cx - camX) * k;
        camZ = first ? s.z : camZ + (s.z - camZ) * k; const z = camZ;
        if (wide) { look.set(camX, 0, z - 10.5); camera.position.set(camX - 6, 30, z + 37); } else { look.set(camX + 3, 0, z - 6); camera.position.set(camX - 34, 42, z + 38); }
        sun.target.position.set(Math.round(camX), 0, Math.round(z));
        spin.forEach((g, i) => { g.position.y += Math.sin(time * 1.2 + i * 2) * 0.004; g.rotation.y = Math.sin(time * 0.6 + i) * 0.35; });
        for (const v of crawl) v.tick(time);
        for (const r of fall) r.position.y = -0.8 - (time * 6 % 0.9); for (const b of flash) b.material.emissiveIntensity = Math.sin(time * 2.3) > 0.86 ? 6 : 1.2;
      }
      first = false; sky.position.copy(camera.position);
      sun.position.copy(sun.target.position).addScaledVector(sunDir, 80); camera.lookAt(look);
      camera.setViewOffset(innerWidth, innerHeight, innerWidth * pad[0] / 2, innerHeight * pad[1] / 2, innerWidth, innerHeight);
    },
  };
}

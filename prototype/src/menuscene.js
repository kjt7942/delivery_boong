// 메뉴용 3D 무대 두 개: 차가 늘어선 헛간 차고, 코스가 이어진 농장 지도.
// 차는 CARS, 코스는 STAGES 개수만큼 자리가 저절로 늘어난다
import { grassTufts, wildflowers, cabbageLeaves, plantMat } from './plants.js';
import { gourd, gourdStem } from './gourds.js';
import { jarSkin, planks, slab, bridgeBoard, boardMat, bamboo, ropeMat, rope, ropeKnot } from './crafts.js';
import { fieldFigures } from './mapfigures.js';
import { weatherCutouts, frost, reflection } from './mapcraft.js';
import { mapBatches, thinAll } from './mapdetail.js';
import * as THREE from 'three';
import { tex } from './tex.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildPickup, pumpkinGeometry } from './pickup.js';
import { buildMover } from './movers.js';
import { cupGeometry, cupMat, nutGeometry, nutMat } from './squirrel.js';
import {
  uMapTime, fallingSnow, organic, stoneGeometry, createRockMaterial, breezeMat,
  createLandMaterial, createWaterMaterial, buildCropGeometries,
  buildFoliageGeometries, buildPropGeometries,
} from './mapdecor.js';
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
const many = (parent, geo, mat, list, tint, cast = true) => {
  if (!list.length) return;
  if (parent.userData.batches) return parent.userData.batches.add(geo, mat, list, tint, cast);
  if (list.length > 48) { // 많은 것은 가로로 나눠, 화면 밖 묶음은 그리지 않는다
    const cells = new Map(); list.forEach((x, i) => { const k = Math.floor(x.elements[12] / 28); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); });
    if (cells.size > 1) { for (const ids of cells.values()) one(parent, geo, mat, ids.map(i => list[i]), tint && ((c, i) => tint(c, ids[i])), cast); return; }
  }
  one(parent, geo, mat, list, tint, cast);
};
const one = (parent, geo, mat, list, tint, cast = true) => {
  const m = new THREE.InstancedMesh(geo, mat, list.length), c = new THREE.Color();
  list.forEach((x, i) => { m.setMatrixAt(i, x); if (tint) m.setColorAt(i, tint(c, i)); });
  m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); parent.add(m);
  return m;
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
  const fineMap = new URLSearchParams(location.search).get('q') !== 'low';
  const mapSun = new THREE.Vector3(-0.92, 0.56, -0.44);
  if (fineMap) map.userData.batches = mapBatches(map, mapSun);
  scene.fog = new THREE.FogExp2(0xffffff, 0);
  const ids = Object.keys(CARS), rest = createSim({}), pose = (x, y, z, yaw, extra) => ({ ...rest, x, y, z, yaw, phase: 'idle', steam: 100, cargo: rest.cargo, ...extra });

  // ───── 헛간 차고 ─────
  const bayX = i => i * BAY, cars = {}, disks = [];
  const buildCar = id => {
    if (cars[id]) for (const o of [cars[id].root, ...cars[id].cargo]) o.removeFromParent();
    cars[id] = buildPickup(barn, lookOf({ ...save, car: id }), 1, true); // 차고에서는 운전사를 정교하게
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
    const im = new Image(); im.onload = () => { banner.image.getContext('2d').drawImage(im, 84, 92, 600, 200); banner.needsUpdate = true; }; im.src = `${BASE}logo/wide.webp`;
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
  }

  // ───── 농장 지도 ─────
  const N = STAGES.length, site = i => new THREE.Vector3(i * GAP, 0, Math.sin(i * 1.9 + 0.4) * 5.5);
  const curve = new THREE.CatmullRomCurve3([site(-1).setX(-GAP * 0.8), ...STAGES.map((_, i) => site(i)), site(N).setX((N + 0.8) * GAP)], false, 'centripetal');
  const uOf = i => (i + 1) / (N + 1), road = curve.getPoints((N + 1) * 36);

  // 길 점들을 x 구간 통에 담아 거리 계산을 O(1)로 줄인다 (열기 시간 단축)
  const RX0 = -GAP * 2, RBIN = 4, rBins = [];
  for (const p of road) { const b = Math.max(0, Math.floor((p.x - RX0) / RBIN)); (rBins[b] ??= []).push(p); }
  const roadD = (x, z) => {
    const b0 = Math.floor((x - RX0) / RBIN); let d = 196;
    for (let b = Math.max(0, b0 - 3); b <= Math.min(rBins.length - 1, b0 + 3); b++) {
      const arr = rBins[b]; if (!arr) continue;
      for (let i = 0; i < arr.length; i++) { const dx = arr[i].x - x, dz = arr[i].z - z, q = dx * dx + dz * dz; if (q < d) d = q; }
    }
    return Math.sqrt(d);
  };

  // 시냇물은 8코스 간격(1.5, 9.5, 17.5...)마다 흐르고, 코스 수가 늘면 저절로 추가된다
  const riverSlots = new Set(); if (N > 2) for (let i = 1; i < N - 1; i += 8) riverSlots.add(i);
  const rivers = [...riverSlots].map(i => (i + 0.5) * GAP);
  const streamX = (rx, z) => rx + Math.sin(z * 0.14 + rx * 0.04) * 2.4;
  const riverD = (x, z) => {
    if (!rivers.length) return 99;
    let d = 99;
    for (let i = 0; i < rivers.length; i++) { const q = Math.abs(x - streamX(rivers[i], z)); if (q < d) d = q; }
    return d;
  };

  const HOUSE_Z = -8.5, homes = STAGES.map((_, i) => { const p = site(i); return new THREE.Vector3(p.x, 0, p.z + HOUSE_Z); });
  const hasCargo = (s, kind) => s?.cargo?.some(q => (Array.isArray(q) ? q[0] : q) === kind);
  const hasDuck = s => s?.farmMovers?.some(o => o.kind === 'duck');
  const hasKaki = s => s?.movers?.some(o => o.kind === 'persimmon');

  // 밭과 오리 연못 배치: 오리 코스 옆이나 초원 어귀에는 둥근 오리 연못을, 나머지는 6종 작물 밭을 둔다
  const plots = [], plotGrid = new Map(), ponds = []; let lastPond = -9;
  for (let i = -1; i < N; i++) for (const s of [-1, 1]) {
    if (riverSlots.has(i)) continue;
    const px = i * GAP + GAP / 2, pz = s * 14 + (site(i).z + site(i + 1).z) / 2;
    const stA = STAGES[clamp(i, 0, N - 1)], stB = STAGES[clamp(i + 1, 0, N - 1)];
    const wantPond = s < 0 && i >= 0 && i < N - 1 && i - lastPond > 4 && (hasDuck(stA) || hasDuck(stB) || i === 5);
    if (wantPond) { lastPond = i; ponds.push({ x: px, z: pz, r: 4.5, wy: -0.22 }); continue; }
    let crop = (plots.length + (s > 0 ? 2 : 0)) % 6; // 0배추 1샤인머스캣 2호박 3토마토 4무·대파 5해바라기
    if ((hasCargo(stA, 'grape') || hasCargo(stB, 'grape') || i === 0) && s < 0 && i % 2 === 0) crop = 1;
    else if (['dusk', 'autumn'].includes(stA?.theme) && s > 0 && i % 2) crop = 2;
    const paddy = fineMap && s < 0 && stA.canals.some(c => c.levee);
    const obj = { paddy, frozen: paddy && stA.frozen, x: px, z: pz, s, slot: i, crop, i: plots.length };
    plots.push(obj);
    if (!plotGrid.has(i)) plotGrid.set(i, []);
    plotGrid.get(i).push(obj);
  }
  const nearPlots = x => {
    const k = Math.round((x - GAP / 2) / GAP);
    return [plotGrid.get(k - 1), plotGrid.get(k), plotGrid.get(k + 1)];
  };
  const inPlot = (x, z, m = 0) => {
    for (const arr of nearPlots(x)) if (arr) for (let i = 0; i < arr.length; i++) {
      const p = arr[i]; if (Math.abs(p.x - x) < 5 + m && Math.abs(p.z - z) < 4 + m) return p;
    }
    return null;
  };
  const nearPond = (x, z, m = 0) => {
    for (let i = 0; i < ponds.length; i++) { const p = ponds[i], d = Math.hypot(x - p.x, z - p.z); if (d < p.r + m) return { p, d }; }
    return null;
  };

  // 지형 높이: 길과 집터·밭은 평탄하게 다지고, 강바닥은 항상 수면보다 깊게 파서 모래톱 끊김을 막는다
  const WATER_Y = -0.48;
  const landH = (x, z, d = roadD(x, z)) => {
    const far = ss(2.8, 11.5, d), rd = riverD(x, z), bank = ss(2.1, 6.4, rd);
    let flat = 1, pHit = null;
    for (const arr of nearPlots(x)) if (arr) for (let i = 0; i < arr.length; i++) {
      const q = arr[i];
      flat = Math.min(flat, ss(0, 4.6, Math.max(Math.abs(q.x - x) - 5.4, Math.abs(q.z - z) - 4.6)));
      if (!pHit && Math.abs(q.x - x) < 5 && Math.abs(q.z - z) < 4) pHit = q;
    }
    // 집터와 마당도 평평하게 골라 장독대가 들뜨지 않게 한다
    const hi = clamp(Math.round(x / GAP), 0, N - 1);
    for (let j = Math.max(0, hi - 1); j <= Math.min(N - 1, hi + 1); j++) {
      const h = homes[j]; flat = Math.min(flat, ss(4.8, 9.2, Math.hypot(x - h.x, z - h.z - 0.8)));
    }
    let pondCarve = 0;
    for (let i = 0; i < ponds.length; i++) {
      const pd = Math.hypot(x - ponds[i].x, z - ponds[i].z);
      if (pd < 9.5) { flat = Math.min(flat, ss(5.2, 9.2, pd)); pondCarve = Math.max(pondCarve, 1 - ss(2.3, 4.7, pd)); }
    }
    const backHill = ss(19, 48, -z) * (3.6 + 5.2 * noise(x * 0.045 + 3, z * 0.045)) + ss(34, 58, -z) * 3.6 * noise(x * 0.09 + 11, 4);
    const foreHill = ss(18, 42, z) * 4.4 * noise(x * 0.05 + 7, 2);
    let y = bank * (far * ((noise(x * 0.07 + 5, z * 0.07) - 0.24) * 3.8 + noise(x * 0.28, z * 0.28) * 0.45) * (0.1 + 0.9 * flat) + (backHill + foreHill) * (0.2 + 0.8 * flat));
    if (pHit?.paddy) {
      const edge = Math.max(Math.abs(pHit.x - x) - 4, Math.abs(pHit.z - z) - 3);
      return -0.18 + 0.43 * ss(0, 0.75, edge);
    }
    if (pHit) y += 0.1 + Math.sin(z * Math.PI / 0.8) * 0.13;
    if (fineMap && rd < 5.2) {
      const bank = rd + 0.86 * (noise(x * 0.51, z * 0.6) - 0.5) + 0.38 * (noise(x * 1.8, z * 2.1) - 0.5);
      y = y * ss(2.8, 5.1, bank) - 1.44 + 0.79 * ss(0.65, 2.6, bank) + 0.65 * ss(2.35, 4.5, bank);
    } else y -= 1.56 * (1 - ss(1.4, 4.2, rd));
    y -= 1.12 * pondCarve;
    return y;
  };
  for (const pd of ponds) pd.wy = -0.24;

  const siteTint = {
    dawn: 0x97c954, dusk: 0xd49a4c, night: 0x3b6680, rain: 0x528e6c,
    storm: 0x5e5888, meadow: 0x94cf50, autumn: 0xcd7832, oak: 0xc6a23e, snow: 0xdde8f6,
  };
  const pins = [], spin = [], fall = [], flash = [], crawl = [], swim = [], yard = [], smoke = [], flies = [];
  let smokeMesh, flyMesh;

  {
    const tGrass = tex('forest_ground_04_Diffuse.webp', true), nGrass = tex('forest_ground_04_nor_gl.webp');
    const tMud = tex('forest_ground_06_Diffuse.webp', true), tRock = tex('mossy_rock_Diffuse.webp', true), nRock = tex('mossy_rock_nor_gl.webp');

    // 1. 지형 격자를 한 번만 계산해 가로 조각으로 나눠 화면 밖 조각을 통째로 가린다
    const x0 = -48, x1 = (N - 1) * GAP + 48, z0 = -65, z1 = 45;
    const step = phone ? 0.68 : 0.56, NX = Math.round((x1 - x0) / step), NZ = Math.round((z1 - z0) / step);
    const dx = (x1 - x0) / NX, dz = (z1 - z0) / NZ, stride = NZ + 1, total = (NX + 1) * stride;
    const GY = new Float32Array(total), GC = new Float32Array(total * 3), GS = new Float32Array(total * 4), GN = new Float32Array(total * 3);
    const c = new THREE.Color(), k = new THREE.Color();

    for (let ix = 0; ix <= NX; ix++) {
      const x = x0 + ix * dx, hi = clamp(Math.round(x / GAP), 0, N - 1);
      for (let iz = 0; iz <= NZ; iz++) {
        const z = z0 + iz * dz, id = ix * stride + iz, d = roadD(x, z), rd = riverD(x, z);
        GY[id] = landH(x, z, d);
        c.set(0x6c9c33).lerp(k.set(0x9fb244), noise(x * 0.11, z * 0.11)).lerp(k.set(0x447829), ss(0.52, 0.9, noise(x * 0.24 + 7, z * 0.24)));
        let weatherW = 0;
        for (let j = Math.max(0, hi - 1); j <= Math.min(N - 1, hi + 1); j++) {
          const h = homes[j], th = STAGES[j].theme, q = Math.hypot(x - h.x, z - h.z - 2.6);
          const w = 1 - ss(6.2, 13.5, q + noise(x * 0.45, z * 0.45) * 2.2);
          if (w > 0.001) {
            c.lerp(k.set(siteTint[th] ?? 0x97c954), w * 0.84);
            if (th === 'snow') weatherW = Math.max(weatherW, w);
            else if (th === 'rain' || th === 'storm') weatherW = Math.min(weatherW, -w * 0.9);
          }
        }
        // 마당 앞길도 본길과 자연스럽게 이어지게 흙길 마스크를 살짝 보탠다
        const hNear = homes[hi];
        const apron = (1 - ss(1.1, 2.5, Math.abs(x - hNear.x))) * (z > hNear.z + 1.2 && z < site(hi).z + 0.6 ? 0.58 : 0);
        const roadM = Math.max(1 - ss(0.2, 2.55, d), apron);
        let plotM = 0;
        for (const arr of nearPlots(x)) if (arr) for (let m = 0; m < arr.length; m++) {
          const pq = arr[m], pm = 1 - ss(0, 0.85, Math.max(Math.abs(pq.x - x) - 4.7, Math.abs(pq.z - z) - 3.85));
          if (pm > plotM) plotM = pm;
        }
        let bankM = 1 - ss(2.2, 4.9, rd);
        for (let m = 0; m < ponds.length; m++) bankM = Math.max(bankM, 1 - ss(3.8, 5.6, Math.hypot(x - ponds[m].x, z - ponds[m].z)));
        if (fineMap) {
          const dry = ss(0.37, 0.83, noise(x * 0.16 + 11, z * 0.19) + 0.18 * (noise(x * 1.9, z * 1.5) - 0.5));
          const bare = ss(0.64, 0.92, noise(x * 0.48 + 4, z * 0.42) + 0.24 * roadM);
          c.lerp(k.set(0x697233), 0.55).lerp(k.set(0xa28a52), dry * 0.78).lerp(k.set(0x785237), bare * 0.86);
          c.multiplyScalar(0.58 + 0.56 * noise(x * 0.84, z * 0.84));
          if (STAGES[hi].theme === 'snow') {
            const flakes = ss(0.43, 0.78, noise(x * 0.17, z * 0.19) + noise(x, z) * 0.2);
            weatherW = Math.max(weatherW, flakes * (1 - bankM) * (1 - plotM) * (1 - ss(8, 18, Math.abs(x - homes[hi].x))));
          }
        }
        c.toArray(GC, id * 3);
        GS[id * 4] = roadM; GS[id * 4 + 1] = plotM; GS[id * 4 + 2] = bankM; GS[id * 4 + 3] = weatherW;
      }
    }
    for (let ix = 0; ix <= NX; ix++) {
      const i0 = Math.max(0, ix - 1), i1 = Math.min(NX, ix + 1), spanX = (i1 - i0) * dx;
      for (let iz = 0; iz <= NZ; iz++) {
        const j0 = Math.max(0, iz - 1), j1 = Math.min(NZ, iz + 1), spanZ = (j1 - j0) * dz, id = ix * stride + iz;
        const nx = (GY[i0 * stride + iz] - GY[i1 * stride + iz]) / spanX;
        const nz = (GY[ix * stride + j0] - GY[ix * stride + j1]) / spanZ;
        const inv = 1 / Math.hypot(nx, 1, nz);
        GN[id * 3] = nx * inv; GN[id * 3 + 1] = inv; GN[id * 3 + 2] = nz * inv;
      }
    }
    const landMat = createLandMaterial(tGrass, nGrass, tMud, tRock, fineMap);
    const ground = [];
    const COLS = fineMap ? Math.round(24 / dx) : Math.max(80, Math.round(76 / dx));
    for (let cx0 = 0; cx0 < NX; cx0 += COLS) {
      const cx1 = Math.min(NX, cx0 + COLS), cw = cx1 - cx0, vCount = (cw + 1) * stride;
      const pos = new Float32Array(vCount * 3), nrm = new Float32Array(vCount * 3), uv = new Float32Array(vCount * 2);
      const col = new Float32Array(vCount * 3), srf = new Float32Array(vCount * 4), idx = [];
      let ptr = 0;
      for (let ix = cx0; ix <= cx1; ix++) {
        const x = x0 + ix * dx;
        for (let iz = 0; iz <= NZ; iz++) {
          const z = z0 + iz * dz, gid = ix * stride + iz;
          pos[ptr * 3] = x; pos[ptr * 3 + 1] = GY[gid]; pos[ptr * 3 + 2] = z;
          nrm[ptr * 3] = GN[gid * 3]; nrm[ptr * 3 + 1] = GN[gid * 3 + 1]; nrm[ptr * 3 + 2] = GN[gid * 3 + 2];
          uv[ptr * 2] = x * 0.13; uv[ptr * 2 + 1] = z * 0.13;
          col[ptr * 3] = GC[gid * 3]; col[ptr * 3 + 1] = GC[gid * 3 + 1]; col[ptr * 3 + 2] = GC[gid * 3 + 2];
          srf[ptr * 4] = GS[gid * 4]; srf[ptr * 4 + 1] = GS[gid * 4 + 1]; srf[ptr * 4 + 2] = GS[gid * 4 + 2]; srf[ptr * 4 + 3] = GS[gid * 4 + 3];
          ptr++;
        }
      }
      for (let ix = 0; ix < cw; ix++) for (let iz = 0; iz < NZ; iz++) {
        const a = ix * stride + iz, b = a + stride;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
      const cg = new THREE.BufferGeometry();
      cg.setIndex(idx);
      cg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      cg.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      cg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      cg.setAttribute('color', new THREE.BufferAttribute(col, 3));
      ground.push({ cg, cx0, cx1 });
      cg.setAttribute('surf', new THREE.BufferAttribute(srf, 4));
      cg.computeBoundingSphere();
      const cm = new THREE.Mesh(cg, landMat); cm.receiveShadow = true; map.add(cm);
      if (fineMap) map.userData.batches.terrain(cm);
    }

    // 2. 굽이치는 시냇물 리본과 둥근 오리 연못 물결
    const waterMat = createWaterMaterial(nRock, sunDir, fineMap);
    for (const rx of rivers) {
      const ZS = 88, WS = 8, HW = 3.85, vp = [], ve = [], vu = [], vi = [];
      for (let j = 0; j <= ZS; j++) {
        const v = j / ZS, z = z0 + v * (z1 - z0), cx = streamX(rx, z);
        for (let i = 0; i <= WS; i++) {
          const u = i / WS;
          vp.push(cx + (u * 2 - 1) * HW, WATER_Y, z);
          ve.push(1 - Math.abs(u * 2 - 1));
          vu.push(u, v * 12);
        }
      }
      for (let j = 0; j < ZS; j++) for (let i = 0; i < WS; i++) {
        const a = j * (WS + 1) + i, b = a + WS + 1;
        vi.push(a, b, a + 1, b, b + 1, a + 1); // 윗면(+y)을 향하게 감는다
      }
      const wg = new THREE.BufferGeometry();
      wg.setIndex(vi);
      wg.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3));
      wg.setAttribute('edge', new THREE.Float32BufferAttribute(ve, 1));
      wg.setAttribute('uv', new THREE.Float32BufferAttribute(vu, 2));
      wg.computeBoundingSphere();
      const wm = new THREE.Mesh(wg, waterMat); wm.renderOrder = 2; map.add(wm);
    }
    for (const pd of ponds) {
      const RS = 24, KR = 4, vp = [pd.x, pd.wy, pd.z], ve = [1], vu = [0.5, 0.5], vi = [];
      for (let r = 1; r <= KR; r++) {
        const f = r / KR;
        for (let i = 0; i <= RS; i++) {
          const a = (i / RS) * Math.PI * 2;
          vp.push(pd.x + Math.cos(a) * pd.r * f, pd.wy, pd.z + Math.sin(a) * pd.r * f);
          ve.push(1 - f * f); vu.push(0.5 + 0.5 * Math.cos(a) * f, 0.5 + 0.5 * Math.sin(a) * f);
        }
      }
      for (let i = 0; i < RS; i++) vi.push(0, 1 + i + 1, 1 + i);
      for (let r = 1; r < KR; r++) {
        const o0 = 1 + (r - 1) * (RS + 1), o1 = o0 + RS + 1;
        for (let i = 0; i < RS; i++) vi.push(o0 + i, o0 + i + 1, o1 + i, o1 + i, o0 + i + 1, o1 + i + 1);
      }
      const pg = new THREE.BufferGeometry();
      pg.setIndex(vi);
      pg.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3));
      pg.setAttribute('edge', new THREE.Float32BufferAttribute(ve, 1));
      pg.setAttribute('uv', new THREE.Float32BufferAttribute(vu, 2));
      pg.computeBoundingSphere();
      const pm = new THREE.Mesh(pg, waterMat); pm.renderOrder = 2; map.add(pm);
    }

    // 3. 아치형 널다리(받침 들보·말뚝·새끼줄 난간)와 4면 나무 울타리
    const knots = [], cord = fineMap && ropeMat();
    const wood = plankMat(), deckP = [], beams = [], posts = [], ropes = [], fence = [], UP = new THREE.Vector3(0, 1, 0);
    const span = (a, b, r) => { const d = b.clone().sub(a), l = d.length(); return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(r, l, r)); };
    for (const rx of rivers) {
      const ci = road.findIndex(q => q.x > streamX(rx, q.z));
      if (ci < 14) continue;
      const lines = [];
      for (const s of [-1, 1]) {
        let prevTop = null, prevBeam = null;
        for (let k = -9; k <= 9; k++) {
          const idx = clamp(ci + k, 1, road.length - 2), q = road[idx];
          const a = Math.atan2(-(road[idx + 1].z - road[idx - 1].z), road[idx + 1].x - road[idx - 1].x);
          const arch = Math.cos((k / 9.5) * Math.PI * 0.5) * 0.24;
          const nx = Math.sin(a), nz = Math.cos(a);
          if (s < 0) deckP.push(mat4(q.x, 0.06 + arch, q.z, a + Math.PI / 2 + range(-0.018, 0.018), 4.3 + range(-0.1, 0.14), 0, 0, 0.14, 0.52));
          if (k % 3 === 0) {
            const px = q.x + nx * s * 2.15, pz = q.z + nz * s * 2.15, topY = 0.92 + arch;
            if (fineMap) {
              posts.push(mat4(px, topY - 0.74, pz, a, 0.091, 0, 0, 1.86, 0.091));
              knots.push(mat4(px, topY, pz, a, 0.091));
            } else posts.push(mat4(px, topY - 0.65, pz, 0, 1.5, 0, Math.PI / 2, 0.15, 0.15));
            const top = new THREE.Vector3(px, topY, pz);
            if (prevTop) {
              const mid = prevTop.clone().add(top).multiplyScalar(0.5); mid.y -= 0.12;
              if (fineMap) lines.push(rope([prevTop, mid, top], 0.038, false));
              else ropes.push(span(prevTop, mid, 0.042), span(mid, top, 0.042));
            }
            prevTop = top;
            const bm = new THREE.Vector3(q.x + nx * s * 1.45, -0.06 + arch, q.z + nz * s * 1.45);
            if (prevBeam) beams.push(span(prevBeam, bm, 0.11));
            prevBeam = bm;
          }
        }
      }
      if (lines.length) put(map, mergeGeometries(lines), cord);
    }
    // 오리 연못의 작은 나무 선착장
    for (const pd of ponds) {
      for (let k = 0; k < 4; k++) deckP.push(mat4(pd.x - 3.6 + k * 0.52, pd.wy + 0.18, pd.z, Math.PI / 2, 1.45, 0, 0, 0.1, 0.42));
      for (const s of [-0.58, 0.58]) posts.push(fineMap ? mat4(pd.x - 2.05, pd.wy + 0.15, pd.z + s, 0, 0.08, 0, 0, 0.95, 0.08) : mat4(pd.x - 2.05, pd.wy + 0.15, pd.z + s, 0, 0.95, 0, Math.PI / 2, 0.11, 0.11));
    }
    // 4면 나무 울타리 (길 쪽 가운데에는 작은 출입구를 비운다)
    for (const q of plots) {
      for (const s of [-1, 1]) {
        const zf = q.z + s * 4.55, gateSide = s === -q.s;
        for (let i = 0; i < 5; i++) {
          const xf = q.x - 5.2 + i * 2.6;
          fence.push(mat4(xf, landH(xf, zf) + 0.48, zf, 0, 1.24, 0, Math.PI / 2, 0.15, 0.15));
          if (i < 4 && !(gateSide && (i === 1 || i === 2) && Math.abs(i - 1.5) < 0.6)) {
            if (gateSide && i === 1) continue; // 출입구 한 칸 비움
            const xm = xf + 1.3;
            for (const y of [0.42, 0.8]) fence.push(mat4(xm, landH(xm, zf) + y, zf, 0, 2.6, 0, 0, 0.11, 0.065));
          }
        }
      }
      for (const s of [-1, 1]) {
        const xf = q.x + s * 5.2;
        for (let i = 0; i < 3; i++) {
          const zf = q.z - 4.55 + (i + 0.5) * 3.03;
          if (i < 2) { const zp = q.z - 4.55 + (i + 1) * 3.03; fence.push(mat4(xf, landH(xf, zp) + 0.48, zp, 0, 1.2, 0, Math.PI / 2, 0.14, 0.14)); }
          for (const y of [0.42, 0.8]) fence.push(mat4(xf, landH(xf, zf) + y, zf, Math.PI / 2, 3.04, 0, 0, 0.11, 0.065));
        }
      }
    }
    const tmpC = new THREE.Color();
    if (fineMap) {
      many(map, bridgeBoard(3, true), boardMat(0x997452), deckP, (cl, i) => cl.setScalar(0.63 + noise(i * 3.4, 6) * 0.56));
      many(map, bamboo(false), std(0xddca92, { vertexColors: true }), posts);
      many(map, ropeKnot(false), cord, knots);
    } else many(map, new RoundedBoxGeometry(1, 1, 1, 1, 0.03), wood, [...deckP, ...posts], (cl, i) => cl.set(0xa47142).lerp(tmpC.set(0xc6935d), noise(i * 1.7, 5)));
    many(map, new THREE.CylinderGeometry(1, 1, 1, 7), std(0x634529, { roughness: 0.9 }), beams);
    many(map, new THREE.CylinderGeometry(1, 1, 1, 6), std(0xd8bc7e, { roughness: 0.95 }), ropes);
    many(map, fineMap ? new RoundedBoxGeometry(1, 1, 1, 1, 0.09) : new THREE.BoxGeometry(1, 1, 1), wood, fence, (cl, i) => cl.set(0xc4ae88).lerp(tmpC.set(0xdcc9a6), noise(i * 1.3, 4)));

    // 4. 6종 작물 밭 + 허수아비와 건초 더미
    const cropGeos = buildCropGeometries(phone || SMALL, fineMap), crops = Array.from({ length: 6 }, () => []);
    const vegMat = breezeMat(sunDir, 0.022, { vertexColors: true, roughness: 0.5 });
    const paddies = [], ice = [], seedlings = [], stubble = [];
    const propG = buildPropGeometries(phone || SMALL), scarecrows = [], bales = [];
    if (fineMap) Object.assign(propG, weatherCutouts(), fieldFigures());
    for (const q of plots) {
      if (q.paddy) {
        (q.frozen ? ice : paddies).push(mat4(q.x, 0.055, q.z));
        if (q.frozen) for (let x = -4; x <= 4; x += 0.72) for (let z = -3; z <= 3; z += 0.78) {
          if (noise(x * 3, z * 2) > 0.38) stubble.push(mat4(q.x + x, 0.05, q.z + z, x * z, 0.23 + noise(z, x) * 0.24));
        }
        if (!q.frozen) for (let x = -3.9; x <= 4; x += 0.65) for (let z = -2.9; z <= 3; z += 0.72)
          seedlings.push(mat4(q.x + x, 0.02, q.z + z, x * z, 0.53 + 0.3 * noise(x, z)));
      }
      const stepX = q.crop === 1 ? 1.55 : 1.28, rows = q.crop === 1 ? 4 : 5;
      for (let x = -4.2; x <= 4.3; x += stepX) for (let r = 0; r < rows; r++) {
        const px = q.x + x + range(-0.08, 0.08), pz = q.z - 3 + r * (6 / (rows - 1));
        const yaw = q.crop === 1 ? 0 : rnd() * 6.28, scale = range(0.84, 1.08);
        if (!q.paddy) crops[q.crop].push(mat4(px, landH(px, pz) + 0.03, pz, yaw, scale));
      }
      if (q.i % 3 === 0) scarecrows.push(mat4(q.x + range(-1.4, 1.4), landH(q.x, q.z) + 0.05, q.z + range(-0.6, 0.6), range(-0.45, 0.45), range(0.92, 1.06)));
      if (q.i % 2 === 1) {
        const bx = q.x + (q.i % 4 === 1 ? 5.95 : -5.95), bz = q.z - q.s * 3.2, by = landH(bx, bz);
        bales.push(mat4(bx, by + 0.36, bz, 0.25, 0.92), mat4(bx + 0.86, by + 0.34, bz + 0.28, -0.4, 0.88));
        if (!phone) bales.push(mat4(bx + 0.4, by + 1.02, bz + 0.12, 0.12, 0.86));
      }
    }
    const plant = (sway, file) => plantMat({
      ...(file && { map: tex(file + '.webp', true), normalMap: tex(file + '_n.webp') }),
      sway, uTime: uMapTime, light: 'reflectedLight.directDiffuse += diffuseColor.rgb * directLight.color * max(0., dot(-geometryNormal, directLight.direction)) * .14',
    });
    if (fineMap) {
      const surface = new THREE.PlaneGeometry(9.3, 7.3).rotateX(-Math.PI / 2);
      const pool = color => std(color, { normalMap: nRock, normalScale: new THREE.Vector2(0.15, 0.15), roughness: 0.24 });
      many(map, surface, pool(0x629d99), paddies, null, false);
      const frozen = pool(0xb4e3f4);
      Object.assign(frozen, { map: frost(paper), transparent: true, opacity: 0.88, roughness: 0.39 });
      many(map, surface, frozen, ice, null, false);
      const cut = mergeGeometries(Array.from({ length: 5 }, (_, i) =>
        new THREE.CylinderGeometry(0.046, 0.062, 0.45 + 0.12 * (i % 3), 5).translate(0, 0.23, 0.085).rotateX(0.26).rotateY(i * 2.4)));
      many(map, cut, std(0x78562f), stubble);
      const leaves = cabbageLeaves(false);
      cropGeos[0] = mergeGeometries(Array.from({ length: 13 }, (_, i) => {
        const inner = i >= 7;
        return leaves[+inner].clone().scale(0.66, 0.84, 0.66).rotateX(inner ? 0.14 : 0.58 - i * 0.05)
          .translate(0, inner ? 0.24 : 0, inner ? 0.19 : 0.08).rotateY(i * 2.4);
      }));
    }
    cropGeos.forEach((g, i) => many(map, g, fineMap && !i ? plant(0.02, 'veg') : vegMat, crops[i], fineMap && !i ? (cl, j) => cl.setRGB(0.82, 1.72 + noise(j, 3), 0.45) : null));
    const solidVertexMat = std(0xffffff, { vertexColors: true, roughness: 0.72, side: THREE.DoubleSide });
    if (fineMap) for (const m of scarecrows) m.scale(new THREE.Vector3(1.42, 1.42, 1.42));
    many(map, propG.scarecrow, solidVertexMat, scarecrows);
    many(map, new RoundedBoxGeometry(1.36, 0.74, 0.86, 3, 0.13), strawMat(), bales);

    // 5. 계절·테마별 숲(활엽수·전나무·홍시 감나무), 덤불, 이끼 바위, 부들 갈대, 들꽃, 풀포기
    const fol = buildFoliageGeometries(phone || SMALL, fineMap), dens = phone ? 0.58 : 1;
    const roundTrees = [], roundThemes = [], pineTrees = [], pineThemes = [], kakiTrees = [];
    const bushes = [], bushThemes = [], rocks = [], reeds = [], flowers = [], tufts = [];
    const themeNear = x => STAGES[clamp(Math.round(x / GAP), 0, N - 1)]?.theme ?? 'meadow';
    const stageNear = x => STAGES[clamp(Math.round(x / GAP), 0, N - 1)];
    // 카메라가 +z 위에서 내려다보므로 밭과 집의 앞쪽(+z 시야선)에는 큰 나무를 두지 않는다
    const blocksView = (x, z) => {
      for (const arr of nearPlots(x)) if (arr) for (let i = 0; i < arr.length; i++) {
        const p = arr[i]; if (Math.abs(x - p.x) < 6.8 && z > p.z - 5.2 && z < p.z + 8.6) return true;
      }
      const hi = clamp(Math.round(x / GAP), 0, N - 1);
      for (let j = Math.max(0, hi - 1); j <= Math.min(N - 1, hi + 1); j++) {
        const h = homes[j]; if (Math.abs(x - h.x) < 7.6 && z > h.z - 5.5 && z < h.z + 11.5) return true;
      }
      return false;
    };
    const blocked = (x, z, d, padPlot = 2.1, padHome = 8.6) =>
      d < 6.2 || blocksView(x, z) || inPlot(x, z, padPlot) || nearPond(x, z, 2.2) || riverD(x, z) < 5.0 || homes.some(h => Math.hypot(x - h.x, z - h.z) < padHome);

    // 감나무 코스·가을 코스 주변에는 홍시가 달린 감나무를 먼저 심는다
    STAGES.forEach((s, i) => {
      if (!hasKaki(s) && s.theme !== 'autumn') return;
      const h = homes[i];
      for (const [ox, oz] of [[-7.8, -3.8], [8.0, -4.0], [-4.8, -7.2], [5.2, -7.0]]) {
        const tx = h.x + ox, tz = h.z + oz, d = roadD(tx, tz);
        if (d > 4.6 && !inPlot(tx, tz, 1.8) && riverD(tx, tz) > 4.6 && !nearPond(tx, tz, 1.8)) {
          kakiTrees.push(mat4(tx, landH(tx, tz, d) - 0.1, tz, rnd() * 6.28, range(1.0, 1.38)));
        }
      }
    });

    const wantTrees = Math.round((phone ? 12 : 18) * (N + 3));
    for (let i = 0; i < wantTrees * 8 && roundTrees.length + pineTrees.length < wantTrees; i++) {
      const x = range(x0 + 4, x1 - 4), z = range(-56, 20), d = roadD(x, z);
      if (blocked(x, z, d, 2.1, 8.6) || (z > 6 && rnd() < 0.8)) continue;
      const th = themeNear(x), st = stageNear(x), y = landH(x, z, d) - 0.14, sc = range(0.85, 1.72);
      if ((hasKaki(st) || th === 'autumn') && rnd() < 0.24) {
        kakiTrees.push(mat4(x, y, z, rnd() * 6.28, sc * 0.95));
      } else if ((th === 'snow' || th === 'rain' || th === 'storm' || th === 'night' || z < -28) && rnd() < (th === 'snow' ? 0.68 : 0.36)) {
        pineTrees.push(mat4(x, y, z, rnd() * 6.28, sc * range(0.95, 1.16)));
        pineThemes.push(th);
      } else {
        roundTrees.push(mat4(x, y, z, rnd() * 6.28, sc));
        roundThemes.push(th);
      }
    }

    // 덤불과 이끼 바위, 길가 잔돌, 물가 갈대
    for (let i = 0; i < Math.round(13 * (N + 2) * dens); i++) {
      const x = range(x0 + 4, x1 - 4), z = range(-40, 20), d = roadD(x, z);
      if (d < 3.4 || inPlot(x, z, 1) || nearPond(x, z, 0.8) || riverD(x, z) < 3.9 || homes.some(h => Math.hypot(x - h.x, z - h.z) < 6.4)) continue;
      bushes.push(mat4(x, landH(x, z, d) - 0.06, z, rnd() * 6.28, range(0.65, 1.35)));
      bushThemes.push(themeNear(x));
    }
    for (let i = 0; i < Math.round(11 * (N + 2) * dens); i++) {
      const x = range(x0 + 4, x1 - 4), z = range(-44, 22), d = roadD(x, z);
      if (d < 2.35 || inPlot(x, z, 0.7) || nearPond(x, z, 0.4) || riverD(x, z) < 2.6 || homes.some(h => Math.hypot(x - h.x, z - h.z) < 5.8)) continue;
      const r = d < 3.6 ? range(0.18, 0.42) : range(0.35, 1.05);
      rocks.push(mat4(x, landH(x, z, d) + r * 0.14, z, rnd() * 6.28, r, range(-0.2, 0.2), range(-0.2, 0.2), r * range(0.7, 1), r));
    }
    for (const rx of rivers) for (let z = -52; z <= 32; z += phone ? 2.8 : 1.9) for (const s of [-1, 1]) {
      const bx = streamX(rx, z) + s * range(3.15, 4.35), d = roadD(bx, z);
      if (d < 3.6) continue;
      if (rnd() < 0.72) reeds.push(mat4(bx, landH(bx, z, d) - 0.05, z + range(-0.5, 0.5), rnd() * 6.28, range(0.8, 1.32)));
      if (rnd() < 0.55) { const r = range(0.28, 0.74); rocks.push(mat4(bx - s * 0.35, landH(bx - s * 0.35, z, d) + r * 0.12, z + range(-0.7, 0.7), rnd() * 6.28, r)); }
    }
    for (const pd of ponds) for (let k = 0; k < (phone ? 14 : 22); k++) {
      const a = (k / (phone ? 14 : 22)) * Math.PI * 2 + range(-0.1, 0.1);
      if (Math.abs(Math.cos(a) + 1) < 0.24) continue; // 작은 선착장 자리는 비운다
      const bx = pd.x + Math.cos(a) * (pd.r + range(-0.25, 0.45)), bz = pd.z + Math.sin(a) * (pd.r + range(-0.25, 0.45));
      if (k % 2 === 0) reeds.push(mat4(bx, landH(bx, bz) - 0.04, bz, rnd() * 6.28, range(0.78, 1.24)));
      else { const r = range(0.26, 0.62); rocks.push(mat4(bx, landH(bx, bz) + r * 0.14, bz, rnd() * 6.28, r)); }
    }

    // 들꽃(눈 지역 제외)과 풀포기
    for (let i = 0; i < Math.round(170 * (N + 2) / 3 * dens); i++) {
      const x = range(x0 + 2, x1 - 2), z = range(-32, 22), d = roadD(x, z);
      if (themeNear(x) === 'snow' || d < 2.45 || inPlot(x, z, 0.8) || nearPond(x, z, 0.8) || riverD(x, z) < 3.6) continue;
      flowers.push(mat4(x, landH(x, z, d) - 0.02, z, rnd() * 6.28, range(0.78, 1.32)));
    }
    for (let i = 0; i < Math.round((phone ? 780 : 1450) * (N + 2) / 3); i++) {
      const x = range(x0 + 2, x1 - 2), z = range(-36, 24), d = roadD(x, z);
      if (d < 2.15 || inPlot(x, z, 0.35) || nearPond(x, z, 0.6) || riverD(x, z) < 3.35) continue;
      tufts.push(mat4(x, landH(x, z, d) - 0.04, z, rnd() * 6.28, range(0.75, 1.55)));
    }

    if (fineMap) {
      // 담장과 돌틈의 군락. 기존 난수 순서를 건드리지 않는다.
      const cluster = (x, z, n, r, seed) => {
        for (let j = 0; j < n; j++) {
          const a = seed + j * 2.4, dx = x + Math.sin(a) * r * Math.sqrt(j / n), dz = z + Math.cos(a) * r * Math.sqrt(j / n);
          const y = landH(dx, dz);
          if (y < WATER_Y || roadD(dx, dz) < 1.92) continue;
          tufts.push(mat4(dx, y - 0.05, dz, a, 0.65 + noise(j + x, z) * 0.84));
        }
      };
      fence.forEach((m, i) => { if (m.elements[1] > 1) cluster(m.elements[12], m.elements[14], 5, 0.67, i); });
      rocks.forEach((m, i) => cluster(m.elements[12] + m.elements[0] * 0.78, m.elements[14], 4, 0.58, i));
      homes.forEach(h => { for (let j = 0; j < 13; j++) cluster(h.x + 5.1 * Math.cos(j * 2.4), h.z - 0.85 + 5.1 * Math.sin(j * 2.4), 5, 0.65, j); });
      for (let i = 1; i < road.length; i += 2) {
        const p = road[i], a = Math.atan2(p.z - road[i - 1].z, p.x - road[i - 1].x), d = (i % 4 === 1 ? -1 : 1) * (2.24 + noise(i, 7));
        cluster(p.x - Math.sin(a) * d, p.z + Math.cos(a) * d, 5, 0.82, i);
      }
      const stems = flowers.splice(0);
      stems.forEach((m, i) => {
        if (i % 3) return;
        const e = m.elements;
        for (let j = 0; j < 3; j++) {
          const a = i + j * 2.4, x = e[12] + Math.cos(a) * 0.44, z = e[14] + Math.sin(a) * 0.44;
          flowers.push(mat4(x, landH(x, z) - 0.025, z, a, 0.45 + 0.31 * noise(x * 2, z)));
        }
        cluster(e[12], e[14], 3, 0.6, i);
      });
    }

    if (fineMap) {
      waterMat.uniforms.canopy = { value: reflection(paper, [...roundTrees, ...pineTrees, ...kakiTrees], deckP) };
      for (const rx of rivers) for (let z = -45; z < 29; z += 0.37) for (const side of [-1, 1]) {
        const x = streamX(rx, z) + side * (2.47 + noise(rx, z * 2.9) * 1.76);
        const y = landH(x, z), r = 0.055 + noise(x * 5, z) ** 2 * 0.32;
        if (roadD(x, z) < 2.4) continue;
        rocks.push(mat4(x, y + 0.025, z, z * x, r, 0, 0, r * 0.7, r));
        if (y > WATER_Y - 0.12 && noise(x, z * 6) > 0.47)
          tufts.push(mat4(x, y - 0.04, z, x * 4, 0.65 + noise(z, x)));
      }
    }

    // sRGB 팔레트를 선형 공간으로 변환해 계절별 색감이 하얗게 날아가지 않고 깊고 따뜻하게 표현되게 한다
    const TREE_PAL = {
      dawn: [0x58a038, 0x72b642, 0x8cc64c],
      meadow: [0x4e9832, 0x6ab03d, 0x84c248],
      dusk: [0x689e36, 0x8eae3c, 0xbe9636],
      autumn: [0xd64a22, 0xee7c24, 0xf2b02e],
      oak: [0xae6426, 0xd28c2e, 0xa08832],
      night: [0x367056, 0x488666, 0x569460],
      rain: [0x407e48, 0x549458, 0x64a256],
      storm: [0x3c724c, 0x4e865e, 0x5e9262],
      snow: [0x7ea29c, 0x9cb6b4, 0xb8ced4],
    };
    const foliageTone = (cl, th, i) => {
      const pal = TREE_PAL[th] ?? TREE_PAL.meadow;
      cl.set(pal[i % 3]).lerp(tmpC.set(pal[(i + 1) % 3]), noise(i * 1.9, 5));
      return fineMap ? cl.lerp(tmpC.set(0x78834b), 0.24) : cl;
    };
    const treeMat = breezeMat(sunDir, 0.014, { vertexColors: true, roughness: 0.62 });
    const softWindMat = breezeMat(sunDir, 0.045, { vertexColors: true, roughness: 0.58 });
    many(map, fol.roundTree, treeMat, roundTrees, (cl, i) => foliageTone(cl, roundThemes[i], i));
    many(map, fol.pineTree, treeMat, pineTrees, (cl, i) => {
      const th = pineThemes[i], t = noise(i * 1.9, 4);
      return th === 'snow' ? cl.set(0x8fa6b2).lerp(tmpC.set(0xb8cad8), t) : cl.set(0x2c6442).lerp(tmpC.set(0x467e50), t);
    });
    many(map, fol.persimmonTree, treeMat, kakiTrees);
    many(map, fol.bush, treeMat, bushes, (cl, i) => foliageTone(cl, bushThemes[i], i + 31));
    if (fineMap) {
      // 길가에 모인 자갈. 도로 곡선의 법선 방향으로 흩뿌린다.
      const gravel = [];
      for (let i = 1; i < road.length; i++) {
        const p = road[i], a = Math.atan2(p.z - road[i - 1].z, p.x - road[i - 1].x);
        if (riverD(p.x, p.z) < 5) continue;
        for (let j = 0; j < 3; j++) {
          const d = (i % 2 ? 1 : -1) * (1.18 + noise(i * 2.3, j * 8) * 1.03);
          const x = p.x - Math.sin(a) * d + 0.2 * j, z = p.z + Math.cos(a) * d;
          const r = 0.038 + 0.088 * noise(i * 7.1, j);
          gravel.push(mat4(x, landH(x, z), z, i * 3.7, r, 0, 0, r * 0.56, r * 0.8));
        }
      }
      many(map, stoneGeometry(0), std(0xffffff), gravel, (cl, i) => cl.set(0x84603d).lerp(tmpC.set(0xe2c89c), noise(i * 4, 5)), false);
    }
    many(map, stoneGeometry(phone ? 1 : 2), createRockMaterial(tRock, nRock), rocks, (cl, i) => cl.set(0x9a9488).lerp(tmpC.set(0xc8c2b4), noise(i * 1.1, 2)));
    many(map, fol.reed, softWindMat, reeds);
    if (fineMap) {
      const petals = plant(0.045, 'plants'), grass = plant(0.08);
      wildflowers(false).forEach((g, j) => many(map, g.scale(0.86, 0.86, 0.86), petals,
        flowers.filter((_, i) => i % 2 === j), (cl, i) => cl.set([0xfff9ed, 0xffcd48, 0xffadc9, 0xc9b4ff][i % 4]), false));
      const blades = grassTufts(false);
      many(map, blades[1].clone(), grass, seedlings, cl => cl.set(0xceff82));
      for (const j of [0, 1, 2, 3]) {
        const list = tufts.filter((_, i) => (i % 11 === 0 ? 3 : i % 3) === j);
        many(map, blades[j].scale(1.1, 0.79, 1.1), grass, list, (cl, i) => {
          const th = themeNear(list[i].elements[12]);
          return cl.set(th === 'snow' ? 0xbcd4eb : th === 'autumn' || th === 'oak' ? 0xffb254 : 0xdaf3a3);
        }, false);
      }
    } else {
      many(map, fol.flower, softWindMat, flowers, (cl, i) => cl.set([0xf4f0e4, 0xffd23c, 0xf692b2, 0xc8aef8][i % 4]), false);
      many(map, fol.tuft, softWindMat, tufts, (cl, i) => {
        const x = tufts[i].elements[12], th = themeNear(x), t = noise(i * 1.3, 8);
        if (th === 'snow') return cl.set(0x8ca2b2).lerp(tmpC.set(0xb4c6d4), t);
        if (th === 'autumn' || th === 'oak') return cl.set(0x7c8a32).lerp(tmpC.set(0xb48c32), t);
        return cl.set(0x48842c).lerp(tmpC.set(0x74ab3c), t);
      }, false);
    }

    // 6. 엄마 뒤를 따르는 새끼들과 부채꼴 물살
    const foam = fineMap && new THREE.MeshBasicMaterial({ color: 0xe4ffff, transparent: true, opacity: 0.55, depthWrite: false });
    const down = fineMap && std(0xffffff, { vertexColors: true, emissive: 0x482501, roughness: 0.9 });
    const addDuckFamily = (cx, wy, cz, rad, phase, river = false) => {
      const birds = Array.from({ length: phone ? 3 : 4 }, (_, j) => {
        const bird = new THREE.Mesh(j ? propG.duckling : propG.duck, j && fineMap ? down : solidVertexMat);
        bird.castShadow = !j || fineMap; bird.receiveShadow = fineMap;
        bird.position.set(cx, wy, cz); map.add(bird);
        if (fineMap) {
          bird.scale.setScalar(j ? 1.22 - j * 0.04 : 1.23);
          const wake = new THREE.Mesh(propG.wake, foam);
          wake.scale.setScalar(j ? 0.58 : 1); wake.position.y = 0.067; wake.renderOrder = 3; bird.add(wake);
        }
        return bird;
      });
      swim.push({ cx, wy, cz, rad, phase, river, birds });
    };
    if (fineMap) rivers.forEach((rx, i) => {
      const bridge = road.find(p => p.x > streamX(rx, p.z));
      addDuckFamily(rx, WATER_Y - 0.04, bridge.z - 8, 1.45, i * 1.7, true);
    });
    else if (rivers.length) addDuckFamily(streamX(rivers[0], -12.5), WATER_Y - 0.04, -12.5, 1.45, 0.4);
    ponds.forEach((pd, i) => addDuckFamily(pd.x + 0.35, pd.wy - 0.04, pd.z, 1.9, i * 1.7));

    // 7. 코스마다 집(장독대 돌단·5개 항아리/호박·디딤돌·십자 창살·처마·우체통·수확 상자)과 날씨
    // 반복되는 집 부품은 모두 InstancedMesh로 묶어 드로콜을 크게 아낀다
    const jarSeg = phone ? 28 : 38;
    const jarG = new THREE.LatheGeometry(new THREE.SplineCurve([[0.62, 0], [0.88, 0.45], [1, 1.05], [0.92, 1.6], [0.7, 1.95], [0.78, 2.08]].map(q => new THREE.Vector2(...q))).getPoints(24), jarSeg);
    const lidG = new THREE.LatheGeometry(new THREE.SplineCurve([[0.86, 0], [0.88, 0.08], [0.6, 0.24], [0.2, 0.34], [0.17, 0.44], [0.001, 0.47]].map(q => new THREE.Vector2(...q))).getPoints(16), phone ? 24 : 32);
    const bandG = new THREE.TorusGeometry(0.99, 0.036, 6, jarSeg).rotateX(Math.PI / 2);
    const gourdG = fineMap ? gourd(9, { ribs: 12, depth: 0.16, wild: 0.68, fine: true }) : pumpkinGeometry(1, 12, phone ? 36 : 48, phone ? 16 : 22);
    const stalkG = fineMap ? gourdStem(3, true) : new THREE.LatheGeometry([[0.28, 0], [0.19, 0.1], [0.13, 0.3], [0.11, 0.5], [0.15, 0.56], [0.001, 0.57]].map(q => new THREE.Vector2(...q)), 8);
    const cupG = cupGeometry(phone ? 28 : 40, phone ? 64 : 96), nutG = nutGeometry(16, 22);
    const discG = new THREE.CylinderGeometry(1, 1, 0.24, 28).rotateX(Math.PI / 2);

    const stoneMat = std(0xd4c9b8, { map: tRock, normalMap: nRock, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.86 });
    const glazeMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.34, clearcoat: 0.82, clearcoatRoughness: 0.22, side: THREE.DoubleSide });
    if (fineMap) {
      Object.assign(glazeMat, jarSkin(true, true), { bumpScale: 3.4, roughness: 0.52, clearcoat: 0.36, clearcoatRoughness: 0.34 });
      glazeMat.color.setRGB(6.8, 8.6, 9.5);
      // 유약이 얇은 어깨와 흙먼지 낀 굽, 물레의 미세한 띠.
      glazeMat.onBeforeCompile = sh => {
        sh.uniforms.clay = { value: tMud };
        sh.fragmentShader = 'uniform sampler2D clay;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          vec2 uv = vMapUv; float grit = texture2D(clay, uv * vec2(3., 1.5)).r;
          float dust = smoothstep(.71, 1., uv.y + .24 * grit) + .8 * (1. - smoothstep(.0,.25,uv.y));
          diffuseColor.rgb *= .62 + 1.75 * grit + .075 * sin(uv.y * 125.);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.26,.135,.068), dust * .28);`);
      };
    }
    const rindMat = fineMap ? new THREE.MeshPhysicalMaterial({
      map: tex('rind.webp', true), normalMap: tex('rind_n.webp'), vertexColors: true,
      roughness: 0.61, clearcoat: 0.14, clearcoatRoughness: 0.48,
    }) : new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.38, clearcoat: 0.48, clearcoatRoughness: 0.32 });
    const litWarm = new THREE.MeshStandardMaterial({ color: 0x5c3b12, emissive: 0xffb246, emissiveIntensity: 2.6 });
    const litBright = new THREE.MeshStandardMaterial({ color: 0x6a4414, emissive: 0xffbe52, emissiveIntensity: 4.4 });
    const doorMat = std(0x3776a6, { roughness: 0.48 }), frameMat = std(0xe5cb96, { roughness: 0.72 }), brassMat = std(0xdba642, { metalness: 0.88, roughness: 0.28 });
    if (fineMap) {
      Object.assign(doorMat, planks(6, 0x866344, '#3279a5'), { bumpScale: 3, roughness: 0.62 });
      doorMat.color.set(0xffffff);
      Object.assign(frameMat, planks(4, 0xe5bd80, null, 9), { bumpScale: 1.5 });
      frameMat.color.set(0xffffff);
    }
    const snowMat = std(0xdde6f2, { roughness: 0.82 });

    const terraces = [], steps = [], jars = [], jarCols = [], bands = [], lids = [], lidCols = [], oakCups = [];
    const gourds = [], gourdCols = [], stalks = [], doorFrames = [], doors = [], awnings = [], hinges = [], knobs = [];
    const winFrames = [], winDay = [], winNight = [], winBars = [], mails = [], muscatCrates = [], harvestCrates = [];
    const hives = [], snowmen = [], snowCaps = [], acornDeco = [];
    const glow = (col, e) => new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: e, roughness: 0.55 });
    const sunHi = glow(0xffd24a, 0.78), sunLo = glow(0xff9642, 0.78), moonM = glow(0xffe58c, 0.95), starM = glow(0xfff4c2, 1.25);
    const grain = fineMap && planks(1, 0xfff2d6, null, 57);
    const paperMat = color => fineMap ? std(color, { ...grain, bumpScale: 1.2, vertexColors: true, roughness: 0.94, emissive: color, emissiveIntensity: 0.11 }) : std(color, { roughness: 0.88 });
    if (fineMap) for (const m of [sunHi, sunLo]) {
      Object.assign(m, grain, { vertexColors: true, bumpScale: 2, emissiveIntensity: 0.18 });
      m.color.set(m === sunHi ? 0xfffbe6 : 0xffb275);
    }
    const rainDropM = new THREE.MeshStandardMaterial({ color: 0xcfeeff, emissive: 0x8ccdff, emissiveIntensity: 0.35, transparent: true, opacity: 0.82, roughness: 0.2 });
    const snowFlakeM = fallingSnow(glow(0xffffff, 0.45));
    const cloudShadowG = new THREE.CircleGeometry(4.2, 20).rotateX(-Math.PI / 2);
    const cloudShadowM = new THREE.MeshBasicMaterial({ color: 0x263445, transparent: true, opacity: 0.16, depthWrite: false });

    STAGES.forEach((s, i) => {
      const h = homes[i], pump = ['dusk', 'storm', 'autumn'].includes(s.theme), oak = s.theme === 'oak', snowy = s.theme === 'snow';
      const cozyLit = ['night', 'dusk', 'rain', 'storm', 'snow'].includes(s.theme);
      h.y = landH(h.x, h.z);
      const by = h.y + 0.34;

      // 장독대 돌단과 길까지 이어지는 디딤돌
      terraces.push(mat4(h.x, h.y + 0.12, h.z - 0.85, i * 0.35));
      for (let k = 0; k < 4; k++) {
        const t = k / 3, sx = h.x + (k % 2 ? 0.26 : -0.22), sz = h.z + 3.45 + t * (site(i).z - 2.05 - (h.z + 3.45));
        steps.push(mat4(sx, landH(sx, sz) + 0.04, sz, k * 0.8, 0.92 - k * 0.08));
      }

      const [c1, c2] = pump ? [0xe06d1c, 0xf09c32] : oak ? [0xa86422, 0xc8883a] : [0x824426, 0xad6636];
      const addPot = (ox, oz, r, col) => {
        if (pump) {
          const q = r * 1.18;
          gourds.push(mat4(h.x + ox, by + q * 0.68, h.z + oz, i * 0.4, q, 0, 0, q * 1.04, q));
          gourdCols.push(col);
          stalks.push(mat4(h.x + ox, by + q * 1.42, h.z + oz, ox * 0.3, r));
        } else {
          jars.push(mat4(h.x + ox, by, h.z + oz, 0, r)); jarCols.push(col);
          bands.push(mat4(h.x + ox, by + 1.12 * r, h.z + oz, 0, r));
          if (oak) oakCups.push(mat4(h.x + ox, by + 1.5 * r, h.z + oz, ox * 0.4, r * 1.1, 0, 0, r * 1.35, r * 1.1));
          else { lids.push(mat4(h.x + ox, by + 2.06 * r, h.z + oz, 0, r)); lidCols.push(col); }
          if (snowy) snowCaps.push(mat4(h.x + ox, by + 2.34 * r, h.z + oz, 0, r * 0.78, 0, 0, r * 0.24, r * 0.78));
        }
      };
      addPot(0, 0, 2, c1); addPot(-3.15, -0.95, 1.16, c2); addPot(3.08, -1.25, 1.36, c1);
      if (!pump) { addPot(-1.95, -3.15, 1.24, c1); addPot(1.9, -3.25, 1.06, c2); }
      else { addPot(2.2, 1.25, 0.54, c2); }

      // 현관문·나무 처마·놋쇠 경첩과 손잡이·십자 창살 창문
      const fz = h.z + (pump ? 2.36 : 1.95), dy = by + 1.14;
      doorFrames.push(mat4(h.x, dy, fz, 0, 0.94, 0, 0, 0.94, 1));
      doors.push(mat4(h.x, dy, fz + 0.06, 0, 0.78, 0, 0, 0.78, 1));
      awnings.push(mat4(h.x, dy + 0.98, fz + 0.22, 0, 1.52, 0.18, 0, 0.12, 0.58));
      for (const hy of [-0.32, 0.32]) hinges.push(mat4(h.x - 0.32, dy + hy, fz + 0.2, 0, 0.72, 0, 0, 0.08, 0.06));
      knobs.push(mat4(h.x + 0.46, dy, fz + 0.24, 0, 0.085));

      const wr = pump ? 2.22 : 1.96, wy = by + 2.56;
      for (const q of [-1, 1]) {
        const a = q * 0.72, wx = h.x + Math.sin(a) * wr, wz = h.z + Math.cos(a) * wr;
        winFrames.push(mat4(wx, wy, wz, a, 0.44, 0, 0, 0.44, 1));
        (cozyLit ? winNight : winDay).push(mat4(wx + Math.sin(a) * 0.06, wy, wz + Math.cos(a) * 0.06, a, 0.33, 0, 0, 0.33, 1));
        const bx2 = wx + Math.sin(a) * 0.19, bz2 = wz + Math.cos(a) * 0.19;
        winBars.push(mat4(bx2, wy, bz2, a, 0.66, 0, 0, 0.055, 0.06), mat4(bx2, wy, bz2, a, 0.055, 0, 0, 0.66, 0.06));
      }

      // 마당 소품: 우체통, 배달 작물 상자(포도 코스는 연두색 샤인머스캣), 벌통, 눈사람, 도토리, 반딧불이, 굴뚝 연기
      if (fineMap && !snowy && (i % 4 === 0 || hasDuck(s))) {
        const x = h.x - 2.4, z = h.z + 4.85;
        const feet = put(map, propG.feet, solidVertexMat, x, landH(x, z), z);
        feet.rotation.y = -0.66; feet.scale.setScalar(1.24);
        const bird = put(feet, propG.duck, solidVertexMat, 0, 0.245, 0);
        yard.push({ bird, x, phase: i * 1.3 });
      }
      const mx = h.x + 2.55, mz = h.z + 4.25;
      mails.push(mat4(mx, landH(mx, mz), mz, -0.35, 0.92));
      const cx = h.x + 2.38, cz = h.z + 1.45;
      (hasCargo(s, 'grape') ? muscatCrates : harvestCrates).push(mat4(cx, by + 0.02, cz, -0.42, 0.94));
      if (s.bees?.length || i === 0) { const hx = h.x - 4.45, hz = h.z + 1.25; hives.push(mat4(hx, landH(hx, hz), hz, 0.35, 0.95)); }
      if (snowy) {
        const sx = h.x + 3.65, sz = h.z + 2.75;
        snowmen.push(mat4(sx, landH(sx, sz), sz, -0.35, 0.95));
        if (s.calm) { const tx = h.x - 3.6, tz = h.z + 2.9; put(map, propG.xmasTree, solidVertexMat, tx, landH(tx, tz), tz); }
        snowCaps.push(mat4(h.x - 1.55, h.y + 0.18, h.z + 2.7, 0, 1.25, 0, 0, 0.3, 1.05));
      }
      if (oak) acornDeco.push(mat4(h.x - 2.5, by + 0.28, h.z + 1.85, 0.5, 0.46, Math.PI / 2 - 0.2, 0.35));
      if (s.theme === 'night') {
        for (let f = 0; f < (phone ? 3 : 5); f++) flies.push({ x: h.x + range(-4.5, 4.5), y: h.y + range(0.8, 2.6), z: h.z + range(-2, 4.8), p: i * 3 + f * 1.7 });
      }
      if (!THEMES[s.theme]?.rain) {
        const topY = by + (pump ? 3.55 : oak ? 4.35 : 4.65);
        for (let p = 0; p < (phone ? 1 : 2); p++) smoke.push({ x: h.x, y: topY, z: h.z, p: (i * 0.37 + p * 0.5) % 1 });
      }

      // 하늘 날씨 모형 (그림자를 끄고 구름에는 부드러운 바닥 그림자만 드리운다)
      const skyG = new THREE.Group(); skyG.position.set(h.x + 3.7, h.y + 7.65, h.z - 1); map.add(skyG); spin.push(skyG);
      if (s.theme === 'night') {
        put(skyG, propG.moonIcon, moonM).castShadow = false;
        for (const [sx, sy, sc] of [[1.65, 0.92, 0.85], [2.25, -0.36, 0.68], [1.15, -1.12, 0.72]]) {
          const st = put(skyG, propG.starIcon, starM, sx, sy, 0.08); st.scale.setScalar(sc); st.castShadow = false;
        }
      } else if (THEMES[s.theme]?.rain) {
        const storm = s.theme === 'storm';
        put(skyG, propG.cloudIcon, paperMat(storm ? 0x625c86 : 0xd0dfe9)).castShadow = false;
        for (const off of [0, 1.35]) {
          const r = new THREE.Mesh(propG.rainCurtain, rainDropM); r.position.y = -0.6 - off; skyG.add(r); fall.push({ m: r, base: -0.6 - off, span: 1.35, speed: 4.8 });
        }
        const sh = put(map, cloudShadowG, cloudShadowM, h.x + 3.4, h.y + 0.08, h.z + 0.4); sh.castShadow = sh.receiveShadow = false;
        if (storm) {
          const b = new THREE.Shape([[0.2, 0], [-0.7, -1.7], [-0.05, -1.6], [-0.6, -3.1], [0.9, -1.2], [0.2, -1.25], [0.8, 0]].map(q => new THREE.Vector2(...q)));
          const bolt = put(skyG, new THREE.ExtrudeGeometry(b, { depth: 0.2, bevelSize: 0.05, bevelThickness: 0.05 }), glow(0xffdf4a, 1.6), 0.2, -1, 1.15);
          bolt.castShadow = false; flash.push(bolt);
        }
      } else if (THEMES[s.theme]?.snow) {
        put(skyG, propG.cloudIcon, paperMat(0xeef4fb)).castShadow = false;
        const f = new THREE.Mesh(propG.snowCurtain, snowFlakeM); f.position.y = -0.6; skyG.add(f);
        const sh = put(map, cloudShadowG, cloudShadowM, h.x + 3.4, h.y + 0.08, h.z + 0.4); sh.castShadow = sh.receiveShadow = false;
      } else {
        const low = s.theme === 'dusk' || s.theme === 'autumn';
        put(skyG, propG.sunIcon, low ? sunLo : sunHi).castShadow = false;
        if (s.theme === 'dawn' || s.theme === 'dusk') {
          const wisp = put(skyG, propG.miniCloud, fineMap ? paperMat(low ? 0xffd1b3 : 0xfff6e8) : std(low ? 0xffd1b3 : 0xfff6e8, { roughness: 0.85 }), -1.25, -0.78, 0.55);
          wisp.castShadow = false;
        }
      }

      const live = s.movers?.find(o => MOVER_R[o.kind]);
      if (live && s.movers[0].kind !== 'rock') {
        const v = buildMover(live.kind); v.g.position.set(h.x - 3.55, landH(h.x - 3.55, h.z + 4.45), h.z + 4.45);
        v.g.rotation.y = -0.6; v.g.scale.setScalar(1.7); map.add(v.g); crawl.push({ v, x: h.x });
      }
      pins.push(new THREE.Vector3(h.x, h.y + 6.2, h.z));
    });

    // 접지 그늘을 땅 정점에 구워 둔다. 경계의 두 정점도 같은 값을 쓴다.
    if (fineMap) {
      const ao = new Float32Array(total).fill(1);
      const shade = (list, radius, strength) => {
        for (const m of list) {
          const e = m.elements, x = e[12], z = e[14], r = radius * Math.hypot(e[0], e[1], e[2]);
          for (let i = Math.max(0, Math.ceil((x - r - x0) / dx)); i <= Math.min(NX, (x + r - x0) / dx); i++)
            for (let j = Math.max(0, Math.ceil((z - r - z0) / dz)); j <= Math.min(NZ, (z + r - z0) / dz); j++) {
              const f = Math.hypot(x0 + i * dx - x, z0 + j * dz - z) / r;
              ao[i * stride + j] *= 1 - strength * (1 - ss(0.25, 1, f));
            }
        }
      };
      shade(terraces, 5.6, 0.72); shade([...roundTrees, ...pineTrees, ...kakiTrees], 1.85, 0.7);
      shade(bushes, 1.4, 0.63); shade(rocks, 1.5, 0.75); shade(bales, 1.1, 0.55);
      shade(crops.flat(), 0.98, 0.58); shade(tufts, 0.55, 0.32); shade(hives, 1.1, 0.6);
      for (const { cg, cx0, cx1 } of ground)
        cg.setAttribute('contact', new THREE.BufferAttribute(ao.subarray(cx0 * stride, (cx1 + 1) * stride), 1));
    }
    many(map, fineMap ? slab(3, true).scale(5, 1.5, 5) : propG.terrace, stoneMat, terraces);
    many(map, fineMap ? slab(5, false).scale(0.77, 0.64, 0.62) : propG.stepStone, stoneMat, steps, null, false);
    many(map, jarG, glazeMat, jars, (cl, i) => cl.set(jarCols[i]));
    many(map, bandG, std(0x3a2012, { roughness: 0.5 }), bands, null, false);
    many(map, lidG, glazeMat, lids, (cl, i) => cl.set(lidCols[i]));
    many(map, cupG, cupMat(), oakCups);
    many(map, gourdG, rindMat, gourds, (cl, i) => cl.set(gourdCols[i]).lerp(tmpC.set(0xffffff), fineMap ? 0.7 : 0));
    many(map, stalkG, fineMap ? solidVertexMat : std(0x6b7234, { roughness: 0.8 }), stalks);
    many(map, discG, frameMat, [...doorFrames, ...winFrames]);
    many(map, discG, doorMat, doors);
    many(map, new RoundedBoxGeometry(1, 1, 1, 2, 0.04), wood, [...awnings, ...winBars], cl => cl.set(0x9e6c3b));
    many(map, new THREE.BoxGeometry(1, 1, 1), brassMat, hinges, null, false);
    many(map, new THREE.SphereGeometry(1, 10, 8), brassMat, knobs, null, false);
    many(map, discG, litWarm, winDay, null, false);
    many(map, discG, litBright, winNight, null, false);
    many(map, propG.mailbox, solidVertexMat, mails);
    many(map, propG.muscatCrate, solidVertexMat, muscatCrates);
    many(map, propG.harvestCrate, solidVertexMat, harvestCrates);
    many(map, propG.beehive, solidVertexMat, hives);
    many(map, propG.snowman, solidVertexMat, snowmen);
    many(map, organic(1, 2, 0.12, 3), snowMat, snowCaps, null, false);
    if (acornDeco.length) {
      many(map, nutG, nutMat(), acornDeco);
      many(map, cupG, cupMat(), acornDeco);
    }
    if (smoke.length) {
      smokeMesh = new THREE.InstancedMesh(organic(0.28, 1, 0.14, 3), new THREE.MeshStandardMaterial({ color: 0xfaf7f0, roughness: 1, transparent: true, opacity: 0.62, depthWrite: false }), smoke.length);
      smokeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); smokeMesh.frustumCulled = false; map.add(smokeMesh);
    }
    if (flies.length) {
      flyMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 6, 5), glow(0xdfff5e, 3.2), flies.length);
      flyMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); flyMesh.frustumCulled = false; map.add(flyMesh);
    }
  }
  const ERR = new URLSearchParams(location.search).get('trim') === '0' ? 0 : phone ? 0.03 : 0.02; // 화면 한 점 안팎이다. ?trim=0이면 깎지 않는다
  if (fineMap && ERR) thinAll(map, ERR);
  let rider, ride = -1, riderId, facingLeft = false; const pt = new THREE.Vector3(), tan = new THREE.Vector3(); let spinA = 0;
  const buildRider = () => { if (rider) for (const o of [rider.root, ...rider.cargo]) o.removeFromParent(); rider = buildPickup(map, lookOf(save)); if (fineMap) thinAll(rider.root, ERR); riderId = JSON.stringify(lookOf(save)); };

  const sky = new THREE.Mesh(new THREE.SphereGeometry(230, 28, 18), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { a: { value: new THREE.Color(0xf7efcf) }, b: { value: new THREE.Color(0x6fbbe8) }, uMap: { value: 0 }, uTime: uMapTime },
    vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 a,b; uniform float uMap,uTime; varying vec3 v;
      float sh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
      float sn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec3 d = normalize(v);
        vec3 col = mix(a, b, smoothstep(0., .5, d.y));
        if (uMap > .5 && d.y > -.02) {
          vec2 uv = d.xz / (max(d.y, 0.) + .18) * .9 + vec2(uTime * .005, 0.);
          float cl = sn(uv) * .6 + sn(uv * 2.1 + 7.) * .4;
          col = mix(col, vec3(.99, .97, .92), smoothstep(.56, .84, cl) * smoothstep(.03, .24, d.y) * .65);
        }
        gl_FragColor = vec4(col, 1.);
      }`,
  }));
  scene.add(sky);

  let mode = '', camX = 0, camZ = 0, look = new THREE.Vector3(), turn = 0, pan = 0, first = true;
  return {
    scene, sunDir, cars, pins, count: N,
    refresh(id) { buildCar(id); },
    // 모든 구역을 한 번 그려 형상과 셰이더를 미리 올린다. 처음 보는 구역으로 갈 때 끊기지 않는다
    warm(draw) {
      const kept = []; scene.traverse(o => { if (o.isMesh) { kept.push([o, o.visible, o.frustumCulled, o.count]); o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh) o.count = Math.max(1, o.count); } });
      draw(); for (const [o, visible, culled, count] of kept) { o.visible = visible; o.frustumCulled = culled; if (o.isInstancedMesh) o.count = count; }
    },
    get root() { return mode === 'garage' ? barn : map; },
    set(m) {
      mode = m; first = true; pan = 0; barn.visible = m === 'garage'; map.visible = m === 'map'; if (m === 'garage' && !cars[ids[0]]) ids.forEach(buildCar); if (m === 'map' && riderId !== JSON.stringify(lookOf(save))) buildRider();
      const g = m === 'garage'; sunDir.set(...(g ? [-0.45, 0.62, 0.85] : fineMap ? mapSun.toArray() : [-0.52, 0.75, 0.44])).normalize();
      sky.material.uniforms.uMap.value = g ? 0 : 1;
      sun.color.set(g ? 0xffdfae : fineMap ? 0xffdaa1 : 0xfff1d2); sun.intensity = g ? 2.7 : fineMap ? 4.45 : 3.15;
      sun.shadow.radius = g || !fineMap ? 1 : phone ? 2 : 3.5;
      sun.shadow.bias = g || !fineMap ? -0.0005 : -0.00016;
      hemi.color.set(g ? 0xdcebff : fineMap ? 0xafceff : 0xdff0ff); hemi.groundColor.set(g ? 0x8a6a40 : fineMap ? 0x746b65 : 0x9b7344); hemi.intensity = g ? 0.4 : fineMap ? 0.58 : 0.66;
      scene.environmentIntensity = g ? 0.36 : fineMap ? 0.21 : 0.32;
      scene.fog.color.set(g ? 0xf0d9b0 : 0xf3ecd0); scene.fog.density = g ? 0 : fineMap ? 0.0031 : 0.0034;
      const S = g ? 9 : 35; Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 160 }); sun.shadow.camera.updateProjectionMatrix();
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
        uMapTime.value = time;
        const goal = uOf(index); if (ride < 0) ride = goal; const step = clamp(goal - ride, -dt * 0.16, dt * 0.16); ride += step; spinA += Math.abs(step) * (N + 1) * GAP;
        // 멈춘 뒤에도 마지막으로 달리던 쪽을 바라본다.
        if (step !== 0) facingLeft = step < 0;
        curve.getPoint(ride, pt); curve.getTangent(ride, tan); if (facingLeft) tan.negate();
        const side = 1 - Math.min(1, Math.abs(goal - ride) * 60), rd = riverD(pt.x, pt.z), onBridge = rd < 4.9;
        const deckY = onBridge ? 0.13 + Math.cos(Math.min(1, rd / 4.9) * Math.PI * 0.5) * 0.24 : 0.05 + landH(pt.x, pt.z);
        rider.update(pose(pt.x, deckY, pt.z, Math.atan2(-tan.x, -tan.z), { spin: spinA, steer: side * 0.3, bump: Math.min(1, Math.abs(step) * 80) }), time, step === 0);
        const s = site(index), cx = clamp(s.x + pan, -GAP * 0.5, (N - 0.5) * GAP); camX += (cx - camX) * k;
        camZ = first ? s.z : camZ + (s.z - camZ) * k; const z = camZ;
        if (wide) { look.set(camX, 0, z - 10.5); camera.position.set(camX - 6, 30, z + 37); } else { look.set(camX + 3, 0, z - 6); camera.position.set(camX - 34, 42, z + 38); }
        const texSnap = 70 / (phone ? 2048 : 4096) * 8;
        sun.target.position.set(Math.round(camX / texSnap) * texSnap, 0, Math.round(z / texSnap) * texSnap);
        spin.forEach((g, i) => { if (Math.abs(g.position.x - camX) < 62) { g.position.y = homes[i].y + 7.65 + Math.sin(time * 1.3 + i * 2) * 0.18; g.rotation.y = Math.sin(time * 0.6 + i) * 0.32; } });
        for (const c of crawl) if (Math.abs(c.x - camX) < 62) c.v.tick(time);
        for (const f of fall) f.m.position.y = f.base - ((time * f.speed) % f.span);
        for (const b of flash) b.material.emissiveIntensity = Math.sin(time * 2.4) > 0.86 ? 6.2 : 1.2;
        for (const { bird, x, phase } of yard) if (Math.abs(x - camX) < 48) {
          const t = time * 1.65 + phase;
          bird.rotation.z = 0.035 * Math.sin(t) - 0.7 * Math.max(0, Math.sin(t * 1.7)) ** 6;
        }
        for (const d of swim) {
          if (Math.abs(d.cx - camX) > 65) continue;
          d.birds.forEach((bird, j) => {
            const lag = j === 0 ? 0 : fineMap ? 0.95 + (j - 1) * 0.66 : 0.42 + (j - 1) * 0.32;
            const a = time * (fineMap ? 0.39 : 0.48) + d.phase - lag;
            const rx = d.rad * (j ? 0.94 : 1), rz = d.river ? 2.52 : d.rad * (j ? 0.68 : 0.72);
            const z = d.cz + Math.sin(a) * rz, x = (d.river ? streamX(d.cx, z) : d.cx) + Math.cos(a) * rx;
            const dz = Math.cos(a) * rz, dx = -Math.sin(a) * rx + (d.river ? dz * (streamX(d.cx, z + 0.05) - streamX(d.cx, z - 0.05)) * 10 : 0);
            const bob = j ? Math.sin(time * 5 - j + 1) * 0.02 : Math.sin(time * 4.2 + d.phase) * 0.025;
            bird.position.set(x, d.wy + bob, z);
            bird.rotation.y = Math.atan2(-dz, dx);
          });
        }
        if (smokeMesh) {
          smoke.forEach((sm, i) => {
            const u = (time * 0.26 + sm.p) % 1, sc = (0.42 + u * 0.95) * (1 - u * 0.55);
            smokeMesh.setMatrixAt(i, M.compose(pt.set(sm.x + Math.sin(u * 5 + i) * 0.28 + u * 0.45, sm.y + u * 2.4, sm.z - u * 0.25), Q.identity(), tan.setScalar(Math.max(0.01, sc * Math.sin(u * Math.PI)))));
          });
          smokeMesh.instanceMatrix.needsUpdate = true;
        }
        if (flyMesh) {
          flies.forEach((fl, i) => {
            const pulse = 0.55 + 0.45 * Math.sin(time * 3.6 + fl.p);
            flyMesh.setMatrixAt(i, M.compose(pt.set(fl.x + Math.sin(time * 0.9 + fl.p) * 0.55, fl.y + Math.sin(time * 1.4 + fl.p * 1.3) * 0.32, fl.z + Math.cos(time * 0.8 + fl.p) * 0.55), Q.identity(), tan.setScalar(pulse)));
          });
          flyMesh.instanceMatrix.needsUpdate = true;
        }
      }
      first = false; sky.position.copy(camera.position);
      sun.position.copy(sun.target.position).addScaledVector(sunDir, 80); camera.lookAt(look);
      camera.setViewOffset(innerWidth, innerHeight, innerWidth * pad[0] / 2, innerHeight * pad[1] / 2, innerWidth, innerHeight);
      if (mode === 'map') map.userData.batches?.update(camera);
    },
  };
}

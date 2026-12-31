import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { cabbageLeaves, deadLeaves, leeks, twigs } from './plants.js';
import { noise } from './track.js';

export const ready = MeshoptSimplifier.ready;

// 배추, 낙엽, 대파, 잔가지, 돌, 이슬의 먼 거리용 모양. 단계는 [14~34칸, 34~64칸, 그 밖]
// 원본 속성과 UV를 유지하며 면만 줄인다. 준비가 끝난 뒤 호출한다.
export function thin(geo, k) {
  if (!MeshoptSimplifier.supported) return geo.clone();
  const g = geo.clone(), p = g.getAttribute('position');
  if (!g.index) g.setIndex(Array.from({ length: p.count }, (_, i) => i));
  const index = g.index.array, target = Math.max(3, Math.floor(index.length * Math.max(0, Math.min(1, k)) / 3) * 3);
  const [reduced] = MeshoptSimplifier.simplify(index, p.array, p.itemSize, target, 1);
  g.setIndex(new THREE.BufferAttribute(reduced, 1));
  return g;
}
const levels = (geos, budgets) => geos.map(g => budgets.map(b => thin(g, Math.min(1, b / (g.index.count / 3)))));
export function farCabbage() { return [0, 1].map((v) => [[[10, 10], [6, 7], [4, 5]], [[13, 5], [7, 4], [5, 3]]][v].map(s => cabbageLeaves(true, s)[v])); }
export function farDead() { return levels(deadLeaves(true), [160, 60, 20]); }
// 대파: 원본은 고리(sides칸)를 rows번 쌓은 관이다. 그 고리에서 몇 줄, 몇 칸만 골라 잇는다. 줄기는 22칸, 잎은 12칸이고 잎은 wide배 넓힌다
function leekGrid(geo, level) {
  const g = geo.clone(), uv = g.attributes.uv, pos = g.attributes.position, indices = [];
  const match = (start, sides, rows) => {
    if (start + (sides + 1) * (rows + 1) > uv.count) return false;
    for (let row = 0; row <= rows; row++) for (let j = 0; j <= sides; j++) {
      const i = start + row * (sides + 1) + j;
      if (Math.abs(uv.getX(i) - j / sides) > 0.001 || Math.abs(uv.getY(i) - uv.getY(start + row * (sides + 1))) > 0.001) return false;
    }
    return true;
  };
  const grid = (start, sides, rows, ns, nr, wide) => {
    const selected = [];
    for (let i = 0; i <= nr; i++) {
      const row = Math.round(i * rows / nr), base = start + row * (sides + 1), center = new THREE.Vector3();
      for (let j = 0; j < sides; j++) center.add(new THREE.Vector3().fromBufferAttribute(pos, base + j));
      center.multiplyScalar(1 / sides);
      selected.push(Array.from({ length: ns + 1 }, (_, j) => {
        const id = base + Math.round(j * sides / ns);
        if (wide !== 1 && j < ns) { const p = new THREE.Vector3().fromBufferAttribute(pos, id).sub(center).multiplyScalar(wide).add(center); pos.setXYZ(id, p.x, p.y, p.z); }
        return id;
      }));
    }
    for (let i = 1; i <= nr; i++) for (let j = 1; j <= ns; j++) { const a=selected[i-1][j-1], b=selected[i-1][j], c=selected[i][j], d=selected[i][j-1]; indices.push(a,b,c,a,c,d); }
  };
  for (let i=0; i<uv.count;) {
    if (match(i, 22, 20)) { grid(i, 22, 20, level===1?7:5, level===1?5:3, 1); i += 23*21; }
    else if (match(i, 12, 20) && uv.getY(i) >= 0.4) { grid(i, 12, 20, 3, level===1?6:3, 1.2); i += 13*21; }
    else i++;
  }
  g.setIndex(indices); return g;
}
export function farLeeks() { const g = leeks(true); return [...g, ...g].map(x => [thin(x, 4000 / (x.index.count / 3)), leekGrid(x, 1), leekGrid(x, 2)]); }
export function farTwigs() { return twigs(true).map(g => [0.5, 0.25, 0.12].map(k => thin(g, k))); }
function stone(seed) {
  const ico = new THREE.IcosahedronGeometry(1, 5); ico.deleteAttribute('uv'); ico.deleteAttribute('normal');
  const g = mergeVertices(ico), p = g.attributes.position, uv = new Float32Array(p.count * 2), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); v.x += seed * 7;
    const k = 0.66 + 0.52 * noise(v.x * 1.5, v.y * 1.5 + v.z * 1.3 + seed) + 0.16 * noise(v.x * 4, v.z * 4 + v.y * 3) + 0.07 * noise(v.x * 9 + v.y * 5, v.z * 9);
    v.x -= seed * 7; v.multiplyScalar(k); p.setXYZ(i, v.x, v.y * 0.65, v.z); uv.set([v.x * 0.5 + v.z * 0.3, v.y * 0.5 + v.z * 0.4], i * 2);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
export function farStones() { return levels([1, 2, 3].map(stone), [200, 80, 32]); }
export function farDew() { return [[8, 5], [5, 3], [4, 2]].map(([w, h]) => new THREE.SphereGeometry(1, w, h)); }

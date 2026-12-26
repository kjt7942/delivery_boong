// 함께 움직이는 부품을 한 덩어리로 합쳐 그리는 횟수를 줄인다. 모양과 색은 그대로다
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// 값이 완전히 같은 꼭짓점은 하나만 두고 함께 쓴다. 그림은 그대로이고 꼭짓점 계산만 준다
export function tight(g) {
  const t = mergeVertices(g, 1e-6), n = g.attributes.position.count;
  if (t.attributes.position.count > n * 0.9) return g;
  t.boundingSphere = g.boundingSphere; t.boundingBox = g.boundingBox; return t;
}
// 그림자에는 위치만 쓰인다. 법선이나 색이 달라 나뉜 꼭짓점도 같은 자리면 묶은 순서표를 그림자용으로 따로 둔다
const welds = new WeakMap();
function weld(g) {
  if (welds.has(g)) return welds.get(g);
  const p = g.attributes.position, seen = new Map(), to = new Uint32Array(p.count);
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i)},${p.getY(i)},${p.getZ(i)}`; if (!seen.has(k)) seen.set(k, i); to[i] = seen.get(k); }
  const index = seen.size > p.count * 0.85 ? null : new THREE.BufferAttribute(g.index ? Uint32Array.from(g.index.array, i => to[i]) : to, 1);
  welds.set(g, index); return index;
}
export function leanShadows(root, more = []) {
  root.traverse(o => {
    if (!o.isMesh || !o.castShadow || o.material.alphaTest || Array.isArray(o.material) || o.geometry.attributes.position.count < 300) return;
    weld(o.geometry); let own;
    o.onBeforeShadow = (r, ob, c, sc, g) => { own = g.index; g.index = weld(g) ?? own; };
    o.onAfterShadow = (r, ob, c, sc, g) => { g.index = own; };
  });
  more.forEach(weld);
}

const RAW = import.meta.env.DEV && /[?&]parts\b/.test(location.search); // 개발용 ?parts: 합치기 전과 비교한다

// 색, 거칠기, 금속성만 다른 민무늬 재질은 그 값을 정점에 적어 재질 하나로 그린다
const plain = m => m.type === 'MeshStandardMaterial' && m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile && !m.map && !m.bumpMap && !m.normalMap && !m.vertexColors && !m.flatShading && !m.polygonOffset && m.emissive.getHex() === 0 && !m.userData.snow;
function plainMaterial(side, shared) {
  if (shared[side]) return shared[side];
  const m = new THREE.MeshStandardMaterial({ side, vertexColors: true, roughness: 1, metalness: 1 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute vec2 gloss; varying vec2 vGloss;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGloss = gloss;');
    sh.fragmentShader = 'varying vec2 vGloss;\n' + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = vGloss.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = vGloss.y;');
  };
  m.customProgramCacheKey = () => 'plain-parts';
  return shared[side] = m;
}
const fill = (n, ...v) => new THREE.BufferAttribute(new Float32Array(n * v.length).map((_, i) => v[i % v.length]), v.length);

// 따로 움직이는 낱개 부품은 userData.moves를 켜 두면 빼놓는다
export function mergeParts(node, raw = RAW, shared = {}) {
  if (raw) return;
  const batches = new Map();
  for (const o of [...node.children]) {
    if (o.children.length || !o.isMesh) { mergeParts(o, raw, shared); continue; }
    const m = o.material;
    o.updateMatrix();
    // 투명한 것은 그리는 순서가, 뒤집힌 것은 면의 앞뒤가 바뀌므로 그대로 둔다
    if (o.isInstancedMesh || Array.isArray(m) || m.transparent || o.userData.moves || o.matrix.determinant() < 0) continue;
    const material = plain(m) ? plainMaterial(m.side, shared) : m, names = ['position', 'normal', ...(m.map || m.bumpMap || m.normalMap ? ['uv'] : []), ...(m.vertexColors ? ['color'] : [])];
    const key = [material.uuid, o.castShadow, o.receiveShadow, names].join();
    if (!batches.has(key)) batches.set(key, { material, names, parts: [] });
    batches.get(key).parts.push(o);
  }
  for (const { material, names, parts } of batches.values()) {
    if (parts.length < 2) continue;
    const geometry = tight(mergeGeometries(parts.map(o => {
      const g = o.geometry.clone().applyMatrix4(o.matrix), n = g.attributes.position.count, m = o.material;
      for (const k of Object.keys(g.attributes)) if (!names.includes(k)) g.deleteAttribute(k);
      if (material !== m) { g.setAttribute('color', fill(n, m.color.r, m.color.g, m.color.b)); g.setAttribute('gloss', fill(n, m.roughness, m.metalness)); }
      if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
      return g;
    })));
    const [first, ...rest] = parts;
    for (const o of parts) o.geometry.dispose();
    first.geometry = geometry; first.material = material; first.position.set(0, 0, 0); first.quaternion.identity(); first.scale.set(1, 1, 1);
    for (const o of rest) o.removeFromParent();
  }
}

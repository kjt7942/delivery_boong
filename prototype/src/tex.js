// 질감 그림: 같은 그림은 한 번만 받고 GPU에도 한 번만 올린다
import * as THREE from 'three';

const tl = new THREE.TextureLoader(), made = new Map(), coming = [];
export function tex(name, srgb) {
  const key = name + !!srgb; if (made.has(key)) return made.get(key);
  let done; coming.push(new Promise(r => { done = r; })); // 못 받아도 기다림은 끝낸다
  const t = tl.load(`${import.meta.env.BASE_URL}tex/${name}`, done, undefined, done);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  made.set(key, t); return t;
}
// 코스마다 쓰는 그림. 세상을 만드느라 바쁜 동안 받아 두려고 맨 먼저 부른다. 빠뜨려도 게임은 되고 그 그림만 늦게 받는다
const SETS = { v: ['veg'], g: ['gourd', 'rind'], a: ['autumn'], b: ['bark'], c: ['crop', 'kaki'] };
const USES = 'v vg v v vg v abg abv v v v vg abg abv v v abg v v bgv bv bcv bcgv bcgv bcv bcv abcv bcv bcv cv abcgv cgv cv bcv bcv bv'.split(' ');
export function preload(stageNo) {
  for (const n of ['forest_ground_04_Diffuse', 'forest_ground_06_Diffuse', 'mossy_rock_Diffuse', 'celandine_01_Leaf']) tex(`${n}.webp`, true);
  for (const n of ['forest_ground_04_nor_gl', 'mossy_rock_nor_gl']) tex(`${n}.webp`);
  const uses = USES[stageNo] ?? ''; if (uses.includes('c')) tex('forest_ground_06_nor_gl.webp');
  for (const n of ['plants', ...[...uses].flatMap(k => SETS[k])]) { tex(`${n}.webp`, true); tex(`${n}_n.webp`); }
}
const later = ms => new Promise(r => { setTimeout(r, ms); });
// 불러오는 화면이 떠 있는 동안 GPU에 올린다. 첫 화면을 그릴 때 한꺼번에 올리면 그만큼 멈춘다. 인터넷이 느리면 8초까지만 기다리고 시작한다
export async function uploadTextures(renderer) {
  await Promise.race([Promise.all(coming), later(8000)]);
  for (const t of made.values()) if (t.image?.complete && t.image.naturalWidth) { renderer.initTexture(t); await later(0); }
}

// 질감 그림: 같은 그림은 한 번만 받고 GPU에도 한 번만 올린다
import * as THREE from 'three';
import { STAGE } from './track.js';

// 크롬 계열은 그림을 다른 스레드에서 풀어 둔다. 보통 방식은 GPU에 올리는 순간 화면을 멈추고 푼다. 옛 사파리와 파이어폭스는 색이나 위아래가 달라질 수 있어 보통 방식을 쓴다
const tl = new THREE.TextureLoader(), OFF = /Chrom(e|ium)\//.test(navigator.userAgent) && typeof createImageBitmap === 'function';
const load = (url, done) => {
  if (!OFF) return tl.load(url, done, undefined, done);
  const t = new THREE.Texture(); t.flipY = false; // 아래 imageOrientation이 대신 뒤집는다
  fetch(url).then(r => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.blob(); }).then(b => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(i => { t.image = i; t.needsUpdate = true; }).catch(e => console.warn(e.message)).finally(done);
  return t;
};
const made = new Map(), coming = [];
export function tex(name, srgb) {
  const key = name + !!srgb; if (made.has(key)) return made.get(key);
  let done; coming.push(new Promise(r => { done = r; })); // 못 받아도 기다림은 끝낸다
  const t = load(`${import.meta.env.BASE_URL}tex/${name}`, done);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  made.set(key, t); return t;
}
// 코스마다 쓰는 그림. 세상을 만드느라 바쁜 동안 받아 두려고 맨 먼저 부른다. 빠뜨려도 게임은 되고 그 그림만 늦게 받는다
const SETS = { v: ['veg'], g: ['gourd', 'rind'], a: ['autumn'], b: ['bark'], c: ['crop', 'kaki'] };
const USES = 'v vg v v vg v abg abv v v v vg abg abv v v abg v v bgv bv bcv bcgv bcgv bcv bcv abcv bcv bcv cv abcgv cgv cv bcv bcv bv'.split(' ');
export function preload(stageNo, hd) { // hd: 스캔한 흙길. 예전 흙 그림은 논둑과 논이 있는 코스에서만 쓴다
  if (!hd || STAGE.canals.some(c => c.levee || c.jump)) tex('forest_ground_04_Diffuse.webp', true);
  for (const n of ['forest_ground_06_Diffuse', 'mossy_rock_Diffuse', 'celandine_01_Leaf']) tex(`${n}.webp`, true);
  for (const n of ['forest_ground_04_nor_gl', 'mossy_rock_nor_gl']) tex(`${n}.webp`);
  const uses = USES[stageNo] ?? ''; if (uses.includes('c')) tex('forest_ground_06_nor_gl.webp');
  for (const n of ['plants', ...[...uses].flatMap(k => SETS[k])]) { tex(`${n}.webp`, true); tex(`${n}_n.webp`); }
}
const later = ms => new Promise(r => { setTimeout(r, ms); });
// 불러오는 화면이 떠 있는 동안 GPU에 올린다. 첫 화면을 그릴 때 한꺼번에 올리면 그만큼 멈춘다. 인터넷이 느리면 8초까지만 기다리고 시작한다
export async function uploadTextures(renderer) {
  await Promise.race([Promise.all(coming), later(8000)]);
  for (const t of made.values()) if (t.image?.naturalWidth || t.image?.close) { renderer.initTexture(t); t.image.close?.(); await later(0); } // 올린 뒤에는 풀어 둔 그림을 메모리에서 비운다
}

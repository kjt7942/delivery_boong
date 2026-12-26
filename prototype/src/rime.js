// 상고대: 짙은 줄기에서 갈라진 가는 가지마다 하얀 서리꽃이 촘촘히 붙은 겨울나무. 밑동이 원점, 높이 약 1
// 굵은 가지는 깎아 만들고, 서리 붙은 잔가지는 캔버스에 그린 그림(아래 sprays)을 얇은 판에 입혀 가지마다 여러 장 꽂는다
import * as THREE from 'three';
import { arc, between, Builder, GOLD, mix, random, TAU, V } from './plants.js';

const UP = V(0, 1, 0), WOOD = [0, 0, 0, 0.88];
// 잔가지 네 가지를 한 장에. 가운데에 가는 가지가 비치고 양옆으로 서리 바늘이 자란다
function sprays() {
  const S = 1024, H = S / 2, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), r = random(4211); g.lineCap = 'round';
  const line = (x, y, a, L, w, style) => { g.strokeStyle = style; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); };
  const twig = (x, y, a, L, w, deep) => {
    const n = Math.max(4, Math.round(L / 9)), pts = [[x, y, a]]; for (let i = 0; i < n; i++) { a += between(r, -0.13, 0.13); x += Math.cos(a) * L / n; y += Math.sin(a) * L / n; pts.push([x, y, a]); }
    pts.forEach(([px, py, pa], i) => { const t = i / n; if (deep && i > 1 && i < n && r() < 0.55) twig(px, py, pa + (i % 2 ? 1 : -1) * between(r, 0.5, 1.0), L * between(r, 0.34, 0.52) * (1.15 - 0.6 * t), w * 0.6, deep - 1); });
    pts.forEach(([px, py, pa]) => { for (let k = 0; k < 6; k++) { const v = 205 + Math.floor(r() * 50), s = k % 2 ? 1 : -1; line(px + between(r, -4, 4), py + between(r, -4, 4), pa + s * between(r, 0.35, 1.25), between(r, 5, 14) * (0.7 + 0.3 * deep), between(r, 1.6, 3.8), `rgb(${v - 10},${v - 3},${Math.min(255, v + 6)})`); } });
    if (w > 1.5) for (let i = 1; i < pts.length; i++) if (r() < 0.6) { g.strokeStyle = `rgba(74,56,48,${0.55 + 0.4 * r()})`; g.lineWidth = w * (1 - 0.6 * i / n); g.beginPath(); g.moveTo(pts[i - 1][0], pts[i - 1][1]); g.lineTo(pts[i][0], pts[i][1]); g.stroke(); }
  };
  for (let k = 0; k < 4; k++) { const x0 = (k % 2) * H, y0 = (k >> 1) * H; g.save(); g.beginPath(); g.rect(x0 + 6, y0 + 6, H - 12, H - 12); g.clip(); twig(x0 + H / 2, y0 + H - 8, -Math.PI / 2 + between(r, -0.12, 0.12), H * 0.86, 6.5, 2); g.restore(); }
  const d = g.getImageData(0, 0, S, S); for (let i = 0; i < d.data.length; i += 4) if (!d.data[i + 3]) { d.data[i] = 214; d.data[i + 1] = 224; d.data[i + 2] = 238; } g.putImageData(d, 0, 0); // 가장자리가 검게 물들지 않게
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function frostMat() {
  const m = new THREE.MeshStandardMaterial({ map: sprays(), alphaTest: 0.36, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.8, color: 0xf2f6ff }); m.userData.bare = true; // 이미 하얗다
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')) // 뒷면도 같은 밝기로
    .replace('#include <alphatest_fragment>', '{ vec2 px = fwidth(vMapUv)*1024.; diffuseColor.a *= 1. + .30*max(0., .5*log2(max(1., dot(px, px)))); }\n#include <alphatest_fragment>') // 멀어져도 성글어지지 않게
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse += diffuseColor.rgb * (directLight.color * (.25 + .75*saturate(dot(-geometryNormal, directLight.direction)))) * RECIPROCAL_PI * .8; // 서리는 볕을 머금어 역광에서도 하얗게 빛난다'); };
  return m;
}
function grow(seed, level, shrub) {
  const r = random(seed), b = new Builder(), pos = [], nor = [], uv = [], idx = [], seg = [2, 5, 7][level], sides = [3, 5, 8][level], heart = V(0, shrub ? 0.3 : 0.55, 0), thin = level ? 1 : 0.5;
  const card = (p, d, size) => {
    const side = d.clone().cross(V(between(r, -1, 1), between(r, -1, 1), between(r, -1, 1))).normalize().multiplyScalar(size * 0.5), tip = p.clone().addScaledVector(d, size), k = Math.floor(r() * 4), u0 = (k % 2) * 0.5 + 0.004, v0 = k >> 1 ? 0.004 : 0.504, n = p.clone().sub(heart).normalize().addScaledVector(UP, 0.7).normalize(), o = pos.length / 3;
    for (const [q, s, u, v] of [[p, -1, 0, 0], [p, 1, 1, 0], [tip, 1, 1, 1], [tip, -1, 0, 1]]) { pos.push(q.x + side.x * s, q.y + side.y * s, q.z + side.z * s); nor.push(n.x, n.y, n.z); uv.push(u0 + u * 0.492, v0 + v * 0.492); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  const branch = (from, yaw, lean, sag, L, R, deep) => {
    const line = arc(from, yaw, lean, sag, L, seg); for (let i = 1; i < line.length; i++) { const w = L * 0.018 * (i % 2 ? 1 : -1); line[i].x += w * Math.sin(yaw); line[i].z -= w * Math.cos(yaw); }
    const old = [0.055, 0.040, 0.034], young = mix([0.12, 0.085, 0.07], [0.62, 0.66, 0.74], deep ? 0 : 0.35); if (deep || level) b.tube(line, t => R * (1 - 0.5 * t) * (1 + 0.10 * Math.sin(t * 19 + seed)), deep > 1 ? sides : Math.max(3, sides - 3), t => mix(old, young, deep > 1 ? 0.35 * t : 0.45 * t).map(v => v * (0.85 + 0.3 * Math.sin(t * 47 + yaw) ** 2)), WOOD);
    const at = t => { const x = Math.min(seg - 1e-3, t * seg), i = Math.floor(x); return [line[i].clone().lerp(line[i + 1], x - i), line[i + 1].clone().sub(line[i]).normalize()]; };
    if (deep < 2) for (let i = 0, n = Math.round((deep ? 2 : 4) * thin); i < n; i++) { const [p, d] = at(deep ? 0.35 + 0.65 * i / n : 0.12 + 0.88 * (i + r()) / n), a = between(r, 0.3, 1.0), way = d.clone().applyAxisAngle(V(between(r, -1, 1), between(r, -0.4, 0.4), between(r, -1, 1)).normalize(), a * 0.8); card(p, way, between(r, 0.12, 0.21) * (level ? 1 : 1.3)); }
    if (deep) for (let i = 0, n = deep > 2 ? 4 : deep > 1 ? 5 : 4; i < n; i++) { const t = deep > 2 ? 0.45 + 0.55 * i / (n - 1) : 0.28 + 0.72 * i / (n - 1), [p] = at(t); branch(p, yaw + (deep > 2 ? i * GOLD : (i % 2 ? 1 : -1) * between(r, 0.4, 1.1)), deep > 2 ? between(r, 0.35, 0.8) : lean + between(r, -0.1, 0.45), between(r, -0.3, 0.12), L * between(r, 0.5, 0.72), R * (1 - 0.5 * t) * 0.74, deep - 1); }
  };
  if (shrub) for (let i = 0; i < 6; i++) branch(V(Math.cos(i * GOLD) * 0.05, -0.04, Math.sin(i * GOLD) * 0.05), i * GOLD + r(), between(r, 0.15, 0.65), between(r, 0, 0.3), between(r, 0.5, 0.75), 0.013, 2);
  else for (let i = 0, n = 1 + seed % 2; i < n; i++) branch(V(i * 0.05, -0.05, i * 0.03), i * 2.6 + r() * TAU, n > 1 ? 0.14 + 0.1 * i : between(r, 0.02, 0.12), between(r, -0.1, 0.15), 0.52, 0.030 - 0.006 * i, 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return { wood: b.build(), frost: g };
}
export const rimeTrees = level => [grow(331, level), grow(912, level), grow(577, level), grow(640, level)];
export const rimeShrubs = level => [grow(271, level, true), grow(838, level, true)];

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas, surface } from './snail.js';
import { noise } from './track.js';
import { fieldCabbage } from './veggies.js';

const { PI, sin, cos, abs, max } = Math, mix = THREE.MathUtils.lerp;
const C = hex => new THREE.Color(hex);
const tint = (a, b, k) => a.clone().lerp(b, THREE.MathUtils.clamp(k, 0, 1));
const turn = i => i * 2.399963;
const moss = C(0x285f24), leaf = C(0x569d3d), pale = C(0xc6d88a), white = C(0xf6f0d4);

const smooth = THREE.MathUtils.smoothstep;
const green = C(0x32652b);
const atlas = (geo, tile) => {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (tile * 128 + 4 + uv.getX(i) * 120) / 512, (4 + uv.getY(i) * 120) / 128);
  return geo;
};

// 얇은 곁잎맥·잎 주름·흙 알갱이. 색과 미세한 높낮이를 같은 그림으로 준다
let texture;
export const cropTexture = () => (texture ??= canvas(512, 128, ctx => {
  ctx.fillStyle = '#e3e3e3'; ctx.fillRect(0, 0, 512, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 384; x++) {
    const soil = x >= 256, r = noise(x + 31, y + 29) - 0.5, grain = noise(x * 0.73, y * 0.68) - 0.5;
    const n = Math.round((soil ? 175 : 225) + (soil ? 49 : 11) * r + (soil ? 34 : 8) * grain);
    ctx.fillStyle = `rgb(${n},${n},${n})`; ctx.fillRect(x, y, 1, 1);
  }
  for (let i = 0; i < 9; i++) for (const side of [-1, 1]) {
    const y = 19 + i * 11.3, x = 64 + side * (50 - i * 0.7);
    ctx.strokeStyle = 'rgba(255,255,255,0.56)'; ctx.lineWidth = 1.28 - 0.065 * i;
    ctx.beginPath(); ctx.moveTo(64, y); ctx.quadraticCurveTo(64 + side * 12, y - 2, x, y - 14); ctx.stroke();
    ctx.strokeStyle = 'rgba(115,115,115,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(64 + side * 12, y + 4); ctx.quadraticCurveTo(64 + side * 29, y + 1, x, y - 11); ctx.stroke();
  }
  for (let i = 0; i < 13; i++) {
    const x = 134 + i * 9.2;
    ctx.strokeStyle = 'rgba(121,121,121,0.26)'; ctx.lineWidth = 1.45;
    ctx.beginPath(); ctx.moveTo(x, 2); ctx.bezierCurveTo(x + 10, 32, x - 8, 83, x + 4, 126); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 2, 3); ctx.bezierCurveTo(x + 12, 32, x - 6, 83, x + 6, 126); ctx.stroke();
  }
}));

// 무청의 긴 중심줄기는 솟았다가 바깥으로 눕고 깃꼴 잎살은 양옆으로 열린다
function radishLeaf(i, n, detail, crushed) {
  const a = 2 * PI * i / n + 0.22 * sin(i * 7.3);
  const reach = 0.75 + 0.51 * noise(i, 23), peak = 0.39 + 0.54 * noise(i, 62);
  return surface(detail ? 24 : 7, 4, (u, v) => {
    const q = 2 * v - 1, edge = abs(q);
    const crown = smooth(u, 0.18, 0.55), tip = sin(PI * u ** 1.46) ** 0.79;
    const lobe = 0.59 + 0.42 * (0.5 + 0.5 * cos((u - 0.13) * 33 + q * 0.38));
    const w = q * (0.022 * (1 - u) + 0.255 * crown * tip * lobe) * (0.87 + 0.22 * sin(i * 4));
    const rib = (1 - edge) ** 7 * (0.77 - 0.48 * u), riblets = max(0, cos(u * 34 - edge * 2.4)) ** 7 * edge;
    const r = 0.032 + reach * u ** (crushed ? 0.96 : 1.26);
    const up = 0.25 + peak * sin(2.67 * u ** 0.75) - 0.17 * u ** 3;
    const y = (crushed ? 0.06 + 0.1 * sin(PI * u) : up) - 0.085 * edge * crown + 0.038 * sin(5 * u + i) * q * crown;
    const col = tint(moss, leaf, 0.27 + 0.34 * crown + 0.11 * lobe + 0.1 * sin(i));
    return [sin(a) * r + cos(a) * w, y, cos(a) * r - sin(a) * w, tint(col, pale, rib + 0.28 * riblets), v, u];
  });
}


function radishRoot(detail, crushed) {
  return surface(detail ? 12 : 7, detail ? 20 : 12, (u, v) => {
    const a = 2 * PI * v, r = 0.34 * sin(PI * u) ** 0.59 * (1 + 0.039 * sin(5 * a + u * 7));
    const shoulder = tint(white, C(0xa2bb66), 0.91 * smooth(u + 0.053 * cos(a * 3), 0.43, 0.89));
    const soil = (1 - smooth(u, 0.4, 0.65)) * (0.08 + 0.4 * noise(u * 36, v * 48));
    return [cos(a) * r, crushed ? 0.045 + u * 0.105 : -0.235 + 0.545 * u, sin(a) * r, tint(shoulder, C(0x795537), soil), v, u];
  });
}

// 끝에서 안쪽으로 접은 이중 고리로 파 잎의 속 빈 단면을 만든다
function leek(k, i, detail, crushed) {
  const stalk = i === 0, a = turn(i) + k * 2.12, origin = k * 2.12;
  const height = stalk ? 0.58 : 0.87 + 0.48 * noise(k, i + 52);
  const bow = stalk ? 0.08 : 0.18 + noise(k, i + 6) * 0.66;
  const tip = i % 2 ? 0.25 : 0.05, steps = detail ? 12 : 7;
  const light = C(0x74aa51), dark = C(0x246744);
  return surface(steps, detail ? 10 : 7, (u, v) => {
    const inner = !stalk && u > 1 - 1 / steps / 2, t = inner ? 0.94 : u;
    const b = 2 * PI * v;
    const r = ((stalk ? 0.087 : 0.063) - 0.022 * t) * (inner ? 0.54 : 1);
    const d = (crushed ? bow + 0.65 : bow) * t ** 1.75;
    const drop = tip * THREE.MathUtils.smoothstep(t, 0.62, 1);
    const y = crushed ? 0.069 + 0.10 * sin(t * PI) : (stalk ? 0 : 0.42) + height * t - drop;
    const base = tint(dark, light, 0.32 + 0.22 * cos(b * 2) + 0.19 * (1 - t));
    const col = stalk ? tint(white, base, THREE.MathUtils.smoothstep(t, 0.36, 1)) : tint(base, white, inner ? 0 : 0.3 * (1 - t) ** 3);
    if (inner) col.multiplyScalar(0.43);
    return [cos(origin) * 0.16 + cos(a) * d + cos(b) * r, y + sin(b) * r * (crushed ? 0.37 : 0.35 + 0.55 * t), sin(origin) * 0.16 + sin(a) * d + sin(b) * r, col, v, u];
  });
}

export function cropGeo(kind, detail, crushed = false) {
  // 둔덕의 가장자리를 땅 아래로 내리고, 흙덩이마다 폭과 높이를 달리한다
  const earth = C(0x3c2417), clod = C(0x654632);
  const mound = surface(3, detail ? 12 : 8, (u, v) => {
    const a = v * 2 * PI, r = (kind === 'cabbage' ? 0.64 : 0.52) * u * (0.91 + 0.14 * sin(a * 3) + 0.11 * cos(a * 5 + 1));
    const x = r * cos(a), z = 0.86 * r * sin(a), grain = noise(25 * x, 25 * z);
    return [x, 0.115 * (1 - u * u) - 0.18 * u ** 3 + 0.066 * (grain - 0.5) * u, z, tint(earth, clod, grain), 0.5 + x * 0.63, 0.5 + z * 0.73];
  });
  const parts = [atlas(mound, 2)];
  if (kind === 'leek') {
    for (let k = 0; k < 3; k++) for (let i = 0; i < (detail ? 4 : 3); i++) parts.push(leek(k, i, detail, crushed));
  } else if (kind === 'radish') {
    parts.push(atlas(radishRoot(detail, crushed), 3));
    const n = detail ? 8 : 6;
    for (let i = 0; i < n; i++) parts.push(atlas(radishLeaf(i, n, detail, crushed), 0));
  } else {
    for (const g of fieldCabbage(detail)) parts.push(atlas(crushed ? g.scale(1.3, 0.2, 1.3) : g, 0));
  }
  return mergeGeometries(parts);
}

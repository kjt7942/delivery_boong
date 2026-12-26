// 실사 달팽이: 낮게 뻗은 몸, 오돌토돌한 살갗, 물결치는 발, 끝에 눈이 달린 큰 더듬이와 작은 더듬이, 옆으로 솟은 껍데기. 앞이 +x, 길이 약 2.9
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas, dye, loft, surface } from './snail.js';
import { height } from './track.js';

const { PI, sin, cos, exp, max, abs } = Math, ss = THREE.MathUtils.smoothstep, uT = { value: 0 }, C = h => new THREE.Color(h);
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const BACK = C(0x6a5842), SIDE = C(0x9a8462), PALE = C(0xbfa985), FOOT = C(0x8f7c5c);

// 껍데기: 감길수록 작아지며 한쪽(+z)으로 솟는 관. 가로는 감긴 방향, 세로는 관 둘레
const TURNS = 4.4;
const shellGeo = fine => surface(fine ? 260 : 130, fine ? 36 : 20, (s, v) => {
  const th = s ** 0.85 * TURNS, a = v * 2 * PI, k = 0.53 ** th, r = 0.36 * k, lip = 1 + 0.07 * exp(-((th / 0.03) ** 2)), p = -0.5 - th * 2 * PI;
  const line = 1 + 0.010 * sin(th * 70 + 2 * sin(a)) * ss(th, 0.05, 0.4), t = 0.375 * k * lip * line * (1 - 0.35 * ss(th, 3.6, TURNS)), rho = r + cos(a) * t;
  return [cos(p) * rho, sin(p) * rho, 0.60 * (1 - k ** 0.92) + sin(a) * t * 1.02, C(0xffffff), th / TURNS, v];
});
// 바탕, 띠, 얼룩 색
const SKINS = [['#94602c', '#2e1509', '#6b3c18'], ['#6e4524', '#1f0f08', '#4a2a14'], ['#b08848', '#4f2a10', '#8a5f2a']];
const shellMap = ([base, dark, mid], n) => { const t = canvas(2048, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (const [v, b, al] of [[[0.035, 20, 0.92], [0.17, 13, 0.85], [0.26, 5, 0.6]], [[0.0, 26, 0.8], [0.14, 15, 0.85], [0.24, 9, 0.7]], [[0.05, 9, 0.8], [0.13, 6, 0.7], [0.21, 6, 0.65], [0.93, 5, 0.6]]][n]) { g.fillStyle = dark; for (let x = 0; x < w; x += 2) { g.globalAlpha = al * (0.72 + 0.28 * sin(x * 0.043 + v * 9) * sin(x * 0.17)); const y = v * h + sin(x * 0.013) * 2, d = b * (0.85 + 0.2 * sin(x * 0.031 + v * 40)); g.fillRect(x, y - d / 2, 2, d); } }
  for (let i = 0; i < 1500; i++) { g.globalAlpha = 0.04 + rnd() * 0.17; g.fillStyle = [mid, dark, '#f3dcae'][i % 3]; const x = rnd() * w, lean = 4 + rnd() * 8; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 1 + rnd() * 3, 0); g.lineTo(x + lean, h); g.lineTo(x + lean - 1 - rnd() * 2, h); g.fill(); } // 자란 금
  g.globalAlpha = 0.5; for (let i = 0; i < 120; i++) { g.fillStyle = i % 2 ? '#e7cf9f' : dark; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 1 + rnd() * 5, 1 + rnd() * 2, rnd() * 3, 0, 7); g.fill(); } // 긁힌 자리와 묻은 흙
  g.globalAlpha = 1; for (const [y0, y1] of [[0.36, 0.5], [0.64, 0.5]]) { const l = g.createLinearGradient(0, y0 * h, 0, y1 * h); l.addColorStop(0, '#1a0c0400'); l.addColorStop(1, '#1a0c04cc'); g.fillStyle = l; g.fillRect(0, Math.min(y0, y1) * h, w, abs(y1 - y0) * h); } // 이음매 그늘
  const e = g.createLinearGradient(w * 0.72, 0, w, 0); e.addColorStop(0, '#d8b98a00'); e.addColorStop(1, '#d8b98a99'); g.fillStyle = e; g.fillRect(w * 0.72, 0, w * 0.28, h); // 오래된 꼭대기는 바랬다
  const l = g.createLinearGradient(0, 0, 12, 0); l.addColorStop(0, '#c9ad80'); l.addColorStop(1, '#c9ad8000'); g.fillStyle = l; g.fillRect(0, 0, 12, h);
}); t.colorSpace = THREE.SRGBColorSpace; return t; };

const SWAY = `float neck = smoothstep(.55, 1.5, position.x); transformed.xyz += neck * vec3(sin(uT*1.3)*.045, sin(uT*.9)*.030, sin(uT*.7)*.06);`;
const live = m => { m.onBeforeCompile = s => { s.uniforms.uT = uT;
  s.vertexShader = 'uniform float uT; varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vO = position; ${SWAY}
    float hem = 1. - smoothstep(.03, .16, position.y); transformed.z *= 1. + hem * (.05*sin(position.x*11. - uT*4.) + .03*sin(position.x*23. - uT*6.3)); transformed.y += hem * .014 * (1. + sin(position.x*11. - uT*4.));`);
  // 살갗의 오돌토돌한 알갱이와 그 사이 골. 가까울 때만 보인다
  s.fragmentShader = 'varying vec3 vO;\n uniform mat3 normalMatrix;\n vec4 cellAt(vec3 p){ vec3 i=floor(p), f=fract(p), to=vec3(0.); float a=9., b=9.; for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z), q=fract(sin(vec3(dot(i+g,vec3(127.1,311.7,74.7)),dot(i+g,vec3(269.5,183.3,246.1)),dot(i+g,vec3(113.5,271.9,124.6))))*43758.5453); float d=length(g+q-f); if(d<a){ b=a; a=d; to=f-g-q; } else b=min(b,d); } return vec4(to, b-a); }\n' + s.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>\n vec3 so = vO*vec3(17.,25.,25.); float px = max(length(dFdx(so)), length(dFdy(so))), nearK = 1.-smoothstep(.25,.7,px); vec4 ce = nearK > 0. ? cellAt(so) : vec4(0.,0.,0.,.3); float lump = smoothstep(.0,.45,ce.w), bumpK = nearK*smoothstep(.06,.18,vO.y); diffuseColor.rgb *= mix(1., mix(.70, 1.10, lump), bumpK);`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n if (bumpK > 0.) normal = normalize(normal + normalMatrix * ce.xyz * bumpK * .75); // 알갱이마다 봉긋하다`); };
  return m; };

let kit; function make(fine) {
  const nu = fine ? 90 : 44, nv = fine ? 32 : 18;
  const body = loft([[-1.42, 0.035, 0.03, 0.02], [-1.05, 0.07, 0.13, 0.06], [-0.55, 0.14, 0.24, 0.13], [0, 0.22, 0.30, 0.21], [0.4, 0.26, 0.30, 0.23], [0.8, 0.28, 0.265, 0.21], [1.15, 0.315, 0.225, 0.185], [1.42, 0.34, 0.185, 0.155], [1.6, 0.325, 0.12, 0.11]], nu, nv, (x, y, z, a) => {
    const c = C(0).copy(SIDE).lerp(BACK, ss(cos(a), -0.1, 0.8)).lerp(PALE, 0.55 * exp(-((z / 0.035) ** 2)) * ss(cos(a), 0.5, 0.9) * ss(x, 0.3, 0.9)).lerp(PALE, 0.6 * ss(-cos(a), 0.2, 0.9)); return c.lerp(PALE, 0.35 * ss(x, 1.35, 1.62)); }, (u, a) => (1 - 0.05 * max(0, sin(u * 40)) * abs(sin(a))) * (cos(a) < 0 ? 1 + 0.30 * sin(2 * a) ** 2 : 1)); // 아래쪽은 넓게 퍼져 발로 이어진다
  const sole = loft([[-1.55, 0.02, 0.02, 0.012], [-1.1, 0.04, 0.16, 0.035], [-0.4, 0.055, 0.30, 0.055], [0.3, 0.06, 0.345, 0.062], [0.9, 0.065, 0.31, 0.062], [1.3, 0.09, 0.245, 0.062], [1.55, 0.12, 0.16, 0.055]], nu, 22, (x, y, z, a) => C(0).copy(FOOT).lerp(BACK, 0.35 * ss(cos(a), 0, 0.8)).lerp(PALE, 0.35 * abs(sin(a)) ** 6));
  const stalk = (len, r0, r1, bulb) => { const g = new THREE.LatheGeometry(Array.from({ length: 19 }, (_, i) => { const u = i / 18, w = r0 + (r1 - r0) * u ** 0.7; return new THREE.Vector2(max(0.0005, u > 0.9 ? Math.sqrt(max(0, 1 - ((u - 0.93) / 0.07) ** 2)) * bulb : w + (bulb - r1) * ss(u, 0.8, 0.9)), u * len); }), fine ? 14 : 8), p = g.attributes.position, c = new Float32Array(p.count * 3), k = C(0); for (let i = 0; i < p.count; i++) k.copy(SIDE).lerp(BACK, 0.4).lerp(PALE, 0.5 * p.getY(i) / len).toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  const big = mergeGeometries([stalk(0.62, 0.05, 0.022, 0.034), dye(new THREE.SphereGeometry(0.019, 12, 8).scale(1, 1, 1.1).translate(0.017, 0.592, 0), 0x0b0806)]), small = stalk(0.17, 0.028, 0.018, 0.022);
  const wet = { vertexColors: true, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.3 };
  return { skin: live(new THREE.MeshPhysicalMaterial(wet)), horn: new THREE.MeshPhysicalMaterial(wet), body, sole, big, small, shell: shellGeo(fine), shells: SKINS.map((c, n) => new THREE.MeshPhysicalMaterial({ map: shellMap(c, n), roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.3, side: THREE.DoubleSide })) };
}

let count = 0;
export function wildSnail(fine) {
  kit ??= make(fine); const k = kit, root = new THREE.Group(), g = new THREE.Group(), n = count++, add = (to, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  g.scale.setScalar(0.88); root.add(g); add(g, k.body, k.skin); add(g, k.sole, k.skin);
  const home = new THREE.Group(), shell = add(home, k.shell, k.shells[n % 3]), side = n % 2 ? 1 : -1; home.position.set(-0.22, 0.86, 0); shell.position.z = -0.24; home.rotation.set(-0.42, 0.42, 0); home.scale.set(1.02, 1.02, 1.02); g.add(home);
  const head = new THREE.Group(); g.add(head);
  const horns = [-1, 1].flatMap(s => [[k.big, 1.40, 0.44, 0.085, -0.62, 0.34], [k.small, 1.56, 0.27, 0.075, -1.75, 0.35]].map(([geo, x, y, z, tilt, out], i) => { const o = new THREE.Group(); o.position.set(x, y, s * z); head.add(o); add(o, geo, k.horn); return { o, s, tilt, out, i }; }));
  let shy = 0, last = 0;
  return { g: root, tick(t, _side, p, near = 99) {
    const c = cos(root.rotation.y), q = sin(root.rotation.y), at = (f, s) => height(p.x + f * c + s * q, p.z - f * q + s * c), hf = at(1.1, 0), hb = at(-1.1, 0), hc = at(0, 0); // 땅의 기울기를 따라 눕는다
    g.rotation.set(-Math.atan((at(0, 0.35) - at(0, -0.35)) / 0.7) * 0.8, 0, Math.atan((hf - hb) / 2.2)); g.position.y = max(-0.04, Math.min(0.12, (hf + hb + hc) / 3 - hc)) - 0.02;
    uT.value = t; const dt = Math.min(0.1, Math.max(0, t - last)); last = t; shy += ((near < 3.2 ? 1 : 0) - shy) * (1 - exp(-dt * (near < 3.2 ? 5 : 0.8))); // 차가 다가오면 더듬이를 움츠린다
    head.position.set(sin(t * 1.3) * 0.045, sin(t * 0.9) * 0.03, sin(t * 0.7) * 0.06); home.rotation.z = 0.05 * sin(t * 1.3 - 0.8) * side; home.rotation.x = -0.42 + 0.025 * sin(t * 0.9);
    for (const { o, s, tilt, out, i } of horns) { o.rotation.set(s * (out + 0.10 * sin(t * (i ? 2.1 : 0.8) + s * 1.7 + n)), 0, tilt + (i ? 0.25 : 0.16) * sin(t * (i ? 2.6 : 0.9) + s * 2.3 + n)); o.scale.set(1 + shy * 0.25, 1 - shy * 0.68, 1 + shy * 0.25); }
  } };
}

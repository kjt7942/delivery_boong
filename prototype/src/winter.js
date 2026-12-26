// 겨울 코스의 눈과 식물. 눈은 이미 만든 재질마다 위를 보는 면에 한 겹 덧입힌다(world.js snowCover)
import * as THREE from 'three';
import { arc, between, Builder, GOLD, mix, random, TAU, V } from './plants.js';
import { noise } from './track.js';

const NOISE = `float sHash(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  uniform highp sampler3D tSpeck; float sNoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return textureLod(tSpeck, (i+f+.5)/64., 0.).r; }\n
  float sCrack(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); float d = length(g + vec2(sHash(vec3(i+g, 1.)), sHash(vec3(i+g, 8.))) - f); if (d < a) { b = a; a = d; } else b = min(b, d); } return b - a; }
`;
// 얼룩과 알갱이의 난수. 화소마다 셈하지 않고 미리 채운 입체 그림에서 읽는다
const speck = { value: (() => { const r = random(6151), t = new THREE.Data3DTexture(Uint8Array.from({ length: 64 ** 3 }, () => r() * 256), 64, 64, 64); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; })() };
// amount: 덮이는 정도의 식(sUp은 위를 보는 정도, sN은 얼룩). cap: 돌처럼 단단한 것 위에 도톰하게 부풀리는 두께
export const DEPTH = { k: 0 }; // 두텁게 쌓인 눈의 두께(theme.deep). 0이면 얇게 덮인 눈
export function snowLayer(sh, amount, cap, lean) { // lean: 휴대폰의 얇은 잎. 눈 알갱이와 반짝임은 잎에서 보이지 않아 색만 덮는다
  const deep = DEPTH.k > 0, dug = deep && sh.fragmentShader.includes('vec3 dig'); // 두터운 눈은 매끈하고, 바퀴 자국은 눈에 파인 골로 보인다
  sh.uniforms.tSpeck = speck; sh.vertexShader = 'varying vec3 vCover;\n' + sh.vertexShader.replace('#include <project_vertex>', `{ vec3 sUpL = vec3(0., 1., 0.); float sSize = 1.; vec4 sw = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
      sSize = length(instanceMatrix[1].xyz); sUpL = normalize(sUpL * mat3(instanceMatrix));
    #endif
    ${cap ? `transformed += sUpL * min(${cap.toFixed(2)} / sSize, ${DEPTH.k ? '.40' : '.30'}) * smoothstep(.30, .85, dot(normalize(objectNormal), sUpL)); sw.xyz = transformed;` : ''}
    #ifdef USE_INSTANCING
      sw = instanceMatrix * sw;
    #endif
    vCover = (modelMatrix * sw).xyz; }
    #include <project_vertex>`);
  sh.fragmentShader = 'varying vec3 vCover;\n' + NOISE + sh.fragmentShader
    .replace('#include <lights_physical_fragment>', `vec3 sGeo = normalize(vNormal) * (gl_FrontFacing ? 1. : -1.); float sFar = distance(cameraPosition, vCover), sN = ${lean ? 'sNoise(vCover*3.4)' : 'sNoise(vCover*2.3)*.6 + sNoise(vCover*7.1)*.4'}, sUp = inverseTransformDirection(normalize(mix(normal, sGeo, .35)), viewMatrix).y;
      float sK = clamp(${amount}, 0., 1.); sK = smoothstep(.34, .62, sK + (sN-.5)*.34);
      ${lean ? `diffuseColor.rgb = mix(diffuseColor.rgb, ${deep ? 'vec3(.90,.895,.905)' : 'vec3(.80,.845,.91)'}*(.93+.10*sN), sK); roughnessFactor = mix(roughnessFactor, .82, sK);` : `if (sK > 0.) { float sSee = 1.-smoothstep(9., 26., sFar); vec3 q = vCover*24.; vec3 grain = (vec3(sNoise(q), sNoise(q+31.7), sNoise(q+67.1))-.5) * sSee; // 눈 알갱이
        vec3 lump = vec3(sNoise(vCover*${deep ? '1.9' : '3.1'})-.5, 0., sNoise(vCover*${deep ? '1.9' : '3.1'}+19.)-.5); normal = normalize(mix(normal, normalize(sGeo + (viewMatrix*vec4(grain*${deep ? '.15' : '.42'} + lump*${deep ? '.95' : '.30'}${dug ? ' - clamp(dig, -1.1, 1.1)' : ''}, 0.)).xyz), sK*${deep ? '.97' : '.88'})); // 덮인 자리는 밑의 굴곡이 묻혀 매끈하다
        float rimS = sK*(1.-sK)*4.; diffuseColor.rgb = mix(diffuseColor.rgb*(1.-.35*rimS), ${deep ? 'vec3(.90,.895,.905)' : 'vec3(.80,.845,.91)'}*(.93+.10*sN)${dug ? '*mix(vec3(1.), vec3(.62,.67,.78), smoothstep(.02,.24,-dent))' : ''}, sK); roughnessFactor = mix(roughnessFactor, .82, sK); }`}
      #include <lights_physical_fragment>`)
  if (!lean) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      if (sK > .3 && sFar < 16.) { vec3 c = floor(vCover*46.); float r = sHash(c); // 볕을 받은 눈 결정이 보는 각도에 따라 반짝인다
        vec3 face = normalize(vec3(r, sHash(c+11.3), sHash(c+27.9))-.5), h = normalize((vec4(normalize(directionalLights[0].direction + normalize(vViewPosition)), 0.)*viewMatrix).xyz);
        float lit = smoothstep(.25, .9, dot(reflectedLight.directDiffuse, vec3(.4))); reflectedLight.directSpecular += vec3(1.,.95,.88) * smoothstep(.972, .995, abs(dot(face, h))) * lit * sK * ${deep ? '1.3' : '5.'} * (1.-smoothstep(5., 16., sFar)); }
      #endif`);
}
// 겨울 열매 떨기: 마른 가지에 빨간 열매가 송이송이 남아 있다. 높이 1
export function berries(fine) {
  return Array.from({ length: 3 }, (_, v) => {
    const r = random(1409 + v * 47), b = new Builder(), WOOD = [0, 0, 0, 0.85], SKIN = [0, 0, 0.12, 0.28], bark = t => mix([0.11, 0.07, 0.05], [0.24, 0.12, 0.08], t);
    const ball = (p, R, c) => { const n = fine ? 7 : 4, m = fine ? 10 : 6; b.grid(Array.from({ length: n + 1 }, (_, i) => { const f = i / n * Math.PI; return Array.from({ length: m + 1 }, (_, j) => { const a = -j / m * TAU, q = V(Math.sin(f) * Math.cos(a), Math.cos(f), Math.sin(f) * Math.sin(a)); return b.vert(p.clone().addScaledVector(q, R), q, 0, 0, i === n ? [0.05, 0.02, 0.015] : c, SKIN); }); })); };
    for (let i = 0; i < 5 + v; i++) {
      const yaw = i * GOLD + r(), stem = arc(V(Math.cos(yaw) * 0.03, -0.03, Math.sin(yaw) * 0.03), yaw, between(r, 0.1, 0.35), between(r, 0.4, 0.95), between(r, 0.75, 1.1), fine ? 12 : 6); b.tube(stem, t => 0.013 * (1 - 0.7 * t), fine ? 6 : 4, bark, WOOD);
      for (let k = 0, n = 5; k < n; k++) { const at = stem[Math.min(stem.length - 1, Math.round((0.35 + 0.65 * k / (n - 1)) * (stem.length - 1)))], a = yaw + (k % 2 ? 1 : -1) * between(r, 0.5, 1.4), twig = arc(at, a, between(r, 0.6, 1.2), 0.9, between(r, 0.07, 0.15), fine ? 5 : 3); b.tube(twig, t => 0.005 * (1 - 0.6 * t), 4, bark, WOOD);
        for (let h = 0, H = 3 + Math.floor(r() * 4); h < H; h++) { const e = twig.at(-1).clone().add(V(between(r, -0.03, 0.03), between(r, -0.045, 0.012), between(r, -0.03, 0.03))), k2 = between(r, 0.75, 1.1); if (fine) b.tube([twig.at(-1), e], () => 0.0018, 3, bark, WOOD); ball(e, between(r, 0.014, 0.019), [0.62 * k2, 0.035 * k2, 0.02 * k2]); } }
    }
    return b.build();
  });
}
// 위에 소복이 얹힌 눈: 가장자리가 둥글게 처지고 윗면이 울퉁불퉁하다. 바닥 가운데가 원점, 가로 w 높이 h 세로 d
const pile = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }); pile.userData.snow = '1.';
export function cushion(w, h, d, seed = 0) {
  const g = new THREE.SphereGeometry(1, 28, 18), p = g.attributes.position, sq = (v, k) => Math.sign(v) * Math.abs(v) ** k;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = noise(x * 2.1 + seed + 9, z * 2.1 + seed * 3 + 9), m = noise(x * 5 + seed + 20, z * 5 + 20); p.setXYZ(i, sq(x, 0.62) * w / 2 * (1 + 0.05 * (m - 0.5)), y > 0 ? y ** 0.7 * h * (0.72 + 0.45 * n + 0.12 * m) : y * h * (0.10 + 0.32 * n), sq(z, 0.62) * d / 2 * (1 + 0.10 * (m - 0.5))); }
  g.computeVertexNormals(); return g;
}
export const pileMat = pile;
// 잎이 진 가느다란 나뭇가지. 밑동에서 여러 대가 올라와 두 번 갈라진다. 높이 약 1
const BARK = [[0.15, 0.075, 0.05], [0.13, 0.095, 0.07], [0.20, 0.10, 0.06]], WOODY = [0, 0, 0, 0.86];
export function bareTwigs(b, r, n, level, { tall = 1, thick = 0.014, spread = 0.3, laid = 0, at = 0.06 } = {}) {
  const seg = [2, 8, 13][level], sides = [3, 4, 6][level], branch = (from, yaw, lean, sag, L, R, deep, tone) => {
    const line = laid ? arc(from, yaw, lean, sag * 0.3, L, seg) : arc(from, yaw, lean, sag, L, seg), k1 = between(r, 0.8, 1.25);
    for (let i = 1; i < line.length; i++) { const w = R * 1.1 * (i % 2 ? 1 : -1); line[i].x += w * Math.sin(yaw); line[i].z -= w * Math.cos(yaw); if (laid) line[i].y = Math.max(0.03, line[i].y * 0.35 + 0.03); } // 마디마다 살짝 꺾인다
    b.tube(line, t => R * (1 - 0.78 * t) * (1 + 0.12 * Math.max(0, Math.cos(t * TAU * 5)) ** 8), sides, t => mix(tone, [0.30, 0.17, 0.11], t * 0.6).map(v => v * k1), WOODY);
    if (deep) for (let i = 0, m = deep > 1 ? [3, 5, 7][level] : [1, 2, 3][level]; i < m; i++) { const t = 0.3 + 0.62 * (i + r() * 0.5) / m, p = line[Math.min(seg - 1, Math.round(t * seg))]; branch(p, yaw + (i % 2 ? 1 : -1) * between(r, 0.7, 1.7), lean * 0.4 + between(r, 0.35, 0.75), between(r, -0.35, 0), L * between(r, 0.26, 0.42) * (1.15 - 0.5 * t), R * (1 - 0.6 * t) * 0.62, deep - 1, tone); }
  };
  for (let i = 0; i < n; i++) { const yaw = i * GOLD + r() * 0.8, k = i ? between(r, 0.62, 0.95) : 1; branch(V(Math.cos(yaw) * at, -0.05, Math.sin(yaw) * at), yaw, laid ? between(r, 1.2, 1.45) : between(r, 0.04, spread), between(r, 0.05, 0.3), tall * k, thick * between(r, 0.75, 1.1), 2, BARK[i % 3]); }
  return b;
}

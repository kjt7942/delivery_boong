// 겨울 코스의 눈과 식물. 눈은 이미 만든 재질마다 위를 보는 면에 한 겹 덧입힌다(world.js snowCover)
import * as THREE from 'three';
import { arc, between, Builder, GOLD, mix, random, TAU, V } from './plants.js';

const NOISE = `float sHash(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float sNoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(sHash(i),sHash(i+vec3(1,0,0)),f.x),mix(sHash(i+vec3(0,1,0)),sHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(sHash(i+vec3(0,0,1)),sHash(i+vec3(1,0,1)),f.x),mix(sHash(i+vec3(0,1,1)),sHash(i+vec3(1,1,1)),f.x),f.y),f.z); }\n
  float sCrack(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); float d = length(g + vec2(sHash(vec3(i+g, 1.)), sHash(vec3(i+g, 8.))) - f); if (d < a) { b = a; a = d; } else b = min(b, d); } return b - a; }
`;
// amount: 덮이는 정도의 식(sUp은 위를 보는 정도, sN은 얼룩). cap: 돌처럼 단단한 것 위에 도톰하게 부풀리는 두께
export function snowLayer(sh, amount, cap) {
  sh.vertexShader = 'varying vec3 vCover;\n' + sh.vertexShader.replace('#include <project_vertex>', `{ vec3 sUpL = vec3(0., 1., 0.); float sSize = 1.; vec4 sw = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
      sSize = length(instanceMatrix[1].xyz); sUpL = normalize(sUpL * mat3(instanceMatrix));
    #endif
    ${cap ? `transformed += sUpL * min(${cap.toFixed(2)} / sSize, .30) * smoothstep(.30, .85, dot(normalize(objectNormal), sUpL)); sw.xyz = transformed;` : ''}
    #ifdef USE_INSTANCING
      sw = instanceMatrix * sw;
    #endif
    vCover = (modelMatrix * sw).xyz; }
    #include <project_vertex>`);
  sh.fragmentShader = 'varying vec3 vCover;\n' + NOISE + sh.fragmentShader
    .replace('#include <lights_physical_fragment>', `vec3 sGeo = normalize(vNormal) * (gl_FrontFacing ? 1. : -1.); float sFar = distance(cameraPosition, vCover), sN = sNoise(vCover*2.3)*.6 + sNoise(vCover*7.1)*.4, sUp = inverseTransformDirection(normalize(mix(normal, sGeo, .35)), viewMatrix).y;
      float sK = clamp(${amount}, 0., 1.); sK = smoothstep(.34, .62, sK + (sN-.5)*.34);
      if (sK > 0.) { float sSee = 1.-smoothstep(9., 26., sFar); vec3 q = vCover*24.; vec3 grain = (vec3(sNoise(q), sNoise(q+31.7), sNoise(q+67.1))-.5) * sSee; // 눈 알갱이
        vec3 lump = vec3(sNoise(vCover*3.1)-.5, 0., sNoise(vCover*3.1+19.)-.5); normal = normalize(mix(normal, normalize(sGeo + (viewMatrix*vec4(grain*.42 + lump*.30, 0.)).xyz), sK*.88)); // 덮인 자리는 밑의 굴곡이 묻혀 매끈하다
        float rimS = sK*(1.-sK)*4.; diffuseColor.rgb = mix(diffuseColor.rgb*(1.-.35*rimS), vec3(.80,.845,.91)*(.93+.10*sN), sK); roughnessFactor = mix(roughnessFactor, .82, sK); }
      #include <lights_physical_fragment>`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      if (sK > .3 && sFar < 16.) { vec3 c = floor(vCover*46.); float r = sHash(c); // 볕을 받은 눈 결정이 보는 각도에 따라 반짝인다
        vec3 face = normalize(vec3(r, sHash(c+11.3), sHash(c+27.9))-.5), h = normalize((vec4(normalize(directionalLights[0].direction + normalize(vViewPosition)), 0.)*viewMatrix).xyz);
        float lit = smoothstep(.25, .9, dot(reflectedLight.directDiffuse, vec3(.4))); reflectedLight.directSpecular += vec3(1.,.95,.88) * smoothstep(.972, .995, abs(dot(face, h))) * lit * sK * 5. * (1.-smoothstep(5., 16., sFar)); }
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

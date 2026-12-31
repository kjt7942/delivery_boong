// 마른 흙길 코스의 스캔한 땅(?look=plain이면 끈다): 흙길, 비탈의 잔풀, 돌. 질감과 돌은 Poly Haven CC0
import * as THREE from 'three';
import { tex } from './tex.js';

let rocks; const RAW = () => rocks ??= fetch(`${import.meta.env.BASE_URL}mdl/hd_rocks.bin`).then(r => { if (!r.ok) throw new Error(`hd_rocks ${r.status}`); return r.arrayBuffer(); });
export function preloadHd() { RAW().catch(() => {}); for (const n of ['hd_grit', 'hd_dirt', 'hd_bank']) { tex(`${n}.webp`, true); tex(`${n}_n.webp`); tex(`${n}_p.webp`); } tex('hd_rock.webp', true); tex('hd_rock_n.webp'); }

// 비탈: 붉은 흙 위의 잔풀. 가파른 벽은 옆에서 입힌다
export const BANK = `{ vec4 bk = vec4(texture2D(tBank, uBank).rgb, texture2D(tBankP, uBank).r); if(wall > 0.) bk = mix(bk, vec4(texture2D(tBank, uBankS).rgb, texture2D(tBankP, uBankS).r), wall);
          float leafy = smoothstep(-.02, .05, bk.g - bk.r*.85), lum = dot(bk.rgb, vec3(.5)); // 맨흙이 비치는 곳은 이끼로 덮는다
          vec3 mossy = mix(vec3(.62,.80,.22), vec3(.95,.90,.34), smoothstep(.35,.75, texture2D(tRock, uTone).g*1.6)) * lum * 1.35;
          g = mix(g, mix(mossy, bk.rgb * vec3(1.35,1.5,.9), leafy) * mix(.45, 1.1, bk.a), kMoss); }`;

// 잔돌 섞인 흙과 다져진 흙을 얼룩지게 섞는다. 가까운 곳은 높이 그림을 따라 시선을 옮겨 돌이 솟아 보이게 하고, 해 쪽도 더듬어 돌 그림자를 드리운다
// touch: 휴대폰은 더듬는 횟수를 줄이고 더 가까운 곳만 솟아 보이게 한다
export function hdGround(mat, touch) {
  const N = touch ? 8 : 14, M = touch ? 5 : 9, [out, full] = touch ? ['17.', '9.'] : ['24.', '13.'];
  const before = mat.onBeforeCompile; mat.map = tex('hd_grit.webp', true); mat.normalMap = null;
  mat.onBeforeCompile = (sh, r) => {
    before.call(mat, sh, r);
    for (const [u, n, c] of [['tMudN', 'forest_ground_04_nor_gl'], ['tGritN', 'hd_grit_n'], ['tGritP', 'hd_grit_p'], ['tDirt', 'hd_dirt', true], ['tDirtN', 'hd_dirt_n'], ['tDirtP', 'hd_dirt_p'], ['tBank', 'hd_bank', true], ['tBankN', 'hd_bank_n'], ['tBankP', 'hd_bank_p']]) sh.uniforms[u] = { value: tex(`${n}.webp`, c) };
    sh.fragmentShader = `uniform sampler2D tMudN, tGritN, tGritP, tDirt, tDirtN, tDirtP, tBank, tBankN, tBankP;
      const float DEEP = .10, TILE = .13; // 잔돌의 높이(칸), 한 칸이 차지하는 그림 비율\n` + sh.fragmentShader
      .replace('#include <map_fragment>', `
        vec2 hUv = vMapUv, hx = dFdx(vMapUv), hy = dFdy(vMapUv), sx = max(abs(hx), vec2(.0016)) * 1.5, sy = vec2(0., max(length(hy), .0016) * 1.5); float hCam = distance(cameraPosition, vP), hSun = 1.;
        vec3 hN = inverseTransformDirection(normalize(vNormal), viewMatrix), hV = normalize(cameraPosition - vP);
        float patch0 = texture2D(tMud, vP.xz*.021).r*1.5 + texture2D(tRock, vP.zx*.047).g*.7; // 넓은 얼룩
        float hDirt = smoothstep(.42, .80, patch0), hRise = (1. - hDirt*.85) * (1. - smoothstep(.2,.7, max(vB.x, vB.z))) * (1. - vB.w) * smoothstep(.72,.86, vUp) * smoothstep(${out}, ${full}, hCam);
        if (hRise > .02) {
          float amp = DEEP*hRise; vec2 go = -hV.xz / max(dot(hV, hN)/hN.y, .22) * amp * TILE; float d = 0., st = 1./${N}., last = 0., gap = 0.;
          for (int i = 0; i < ${N}; i++) { gap = (1. - textureGrad(tGritP, hUv + go*d, vec2(sx.x, 0.), sy).b) - d; if (gap <= 0.) break; last = gap; d += st; }
          d = clamp(d - st * -gap / max(last - gap, 1e-3), 0., 1.); hUv += go*d;
          vec3 L = inverseTransformDirection(directionalLights[0].direction, viewMatrix); vec2 up = L.xz / max(dot(L, hN)/hN.y, .16) * amp * TILE; float block = 0.;
          for (int i = 1; i < ${M}; i++) { float e = float(i)/${M - 1}.; e *= e; block = max(block, (d*(1. - e) - (1. - textureGrad(tGritP, hUv + up*d*e, vec2(sx.x, 0.), sy).b)) * (1. - e*.5)); }
          hSun = 1. - smoothstep(.02, .16, block) * .92 * min(1., hRise*1.5);
        }
        vec4 hP = vec4(textureGrad(tGritP, hUv, hx, hy).rgb, 1.); vec2 dUv = vMapUv*1.6, uBank = vMapUv*1.15, uBankS = vec2(vP.x + vP.z, vP.y)*TILE*1.15;
        hDirt = smoothstep(.3, .7, hDirt + (.45 - hP.b)*.5); // 다져진 흙은 돌 사이부터 메운다
        bool lawn = vB.z > .95 && vUp > .72 && vB.w <= 0.; // 잔풀로 다 덮인 비탈에서는 흙을 읽지 않는다
        vec3 hC = vec3(0.), hD = vec3(0.); if (!lawn && hDirt < 1.) { hC = textureGrad(map, hUv, hx, hy).rgb; hC = mix(hC, hC*vec3(1.12,.96,.82), .5); } if (!lawn && hDirt > 0.) hD = textureGrad(tDirt, dUv, hx*1.6, hy*1.6).rgb;
        diffuseColor.rgb *= mix(hC * mix(.45, 1.08, hP.r), hD, hDirt);
        float hAo = mix(hP.r, 1., hDirt), hRough = mix(mix(.55, 1., hP.g), .95, hDirt);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(hRough, .95, kMoss);')
      .replace('#include <normal_fragment_maps>', `{
        vec3 a = vec3(0.); if (!lawn && hDirt < 1.) a = (textureGrad(tGritN, hUv, hx, hy).xyz*2. - 1.) * (1. - hDirt); if (!lawn && hDirt > 0.) a += (textureGrad(tDirtN, dUv, hx*1.6, hy*1.6).xyz*2. - 1.) * hDirt;
        if (kMud > 0. && !lawn) a = mix(a, (textureGrad(tMudN, vMapUv, hx, hy).xyz*2. - 1.) * 1.2, kMud); // 진흙은 자갈이 아니라 덩어리진 결로
        if (kMoss > 0.) a = mix(a, texture2D(tBankN, uBank).xyz*2. - 1., kMoss*(1. - wall));
        normal = normalize(normal + (viewMatrix * vec4(a.x, 0., a.y, 0.)).xyz * mix(1.25, .7, smoothstep(12., 40., hCam))); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= hSun; reflectedLight.directSpecular *= hSun*hAo*.4; reflectedLight.indirectDiffuse *= hAo; reflectedLight.indirectSpecular *= hAo*hAo;`);
  };
}

// 돌 여섯 개. 저마다 { near, far } 두 모양이다(tools/look/hd_rocks.mjs)
export async function hdRocks() {
  const buf = await RAW(), n = new Uint32Array(buf, 0, 1)[0], head = new Uint32Array(buf, 4, n * 4); let at = 4 + n * 16;
  const take = i => {
    const v = new THREE.InterleavedBuffer(new Float32Array(buf, at, head[i] * 8), 8); at += head[i] * 32; const ix = new Uint32Array(buf, at, head[i + 1]); at += head[i + 1] * 4;
    const g = new THREE.BufferGeometry(), pick = (off, size) => { const a = new Float32Array(v.count * size); for (let k = 0; k < v.count; k++) for (let c = 0; c < size; c++) a[k * size + c] = v.array[k * 8 + off + c]; return new THREE.BufferAttribute(a, size); };
    g.setAttribute('position', pick(0, 3)); g.setAttribute('normal', pick(3, 3)); g.setAttribute('uv', pick(6, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g.scale(1.25, 1.45, 1.25).translate(0, 0.04, 0); // 예전 돌만큼 땅 위로 드러나게
  };
  return Array.from({ length: n }, (_, k) => ({ near: take(k * 4), far: take(k * 4 + 2) }));
}
// 윗면에 이끼가 앉은 돌
export function hdRockMat() {
  const m = new THREE.MeshStandardMaterial({ map: tex('hd_rock.webp', true), normalMap: tex('hd_rock_n.webp'), roughness: 0.86 });
  m.onBeforeCompile = sh => { sh.uniforms.tFine = { value: tex('mossy_rock_Diffuse.webp', true) }; sh.fragmentShader = 'uniform sampler2D tFine;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb *= mix(1., clamp(dot(texture2D(tFine, vMapUv*6.).rgb, vec3(.95)), .45, 1.6), .75); // 큰 돌을 가까이서 봐도 결이 보이게
      diffuseColor.rgb *= vec3(2.9,3.1,3.5); float up = inverseTransformDirection(normalize(vNormal), viewMatrix).y, gr = dot(diffuseColor.rgb, vec3(.5));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17,.24,.06)*(.5+gr*2.), smoothstep(.62,1.1, up + gr*.4)*.55);`); };
  return m;
}

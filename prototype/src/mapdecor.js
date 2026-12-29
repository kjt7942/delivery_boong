// 농장 지도 전용 지형·물·식생·미니어처 소품 모형과 셰이더.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { pumpkinGeometry } from './pickup.js';
import { noise, ss } from './track.js';

export const uMapTime = { value: 0 };
const C = h => new THREE.Color(h);

// 병합할 도형들의 속성(position, normal, color)을 하나로 맞춰 이음 오류를 막는다
export function paint(geo, tint) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3), c = new THREE.Color();
  const fn = typeof tint === 'function' ? tint : null;
  if (!fn) c.set(tint);
  for (let i = 0; i < p.count; i++) {
    if (fn) { const r = fn(p.getX(i), p.getY(i), p.getZ(i), n.getY(i), i, c); if (r) c.copy(r); }
    c.toArray(a, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

export function organic(r, detail, amp, freq = 3, sy = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const o = mergeVertices(g), p = o.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + amp * (noise(x * freq + 9, y * freq + z * freq * 1.3 + 4) - 0.5);
    p.setXYZ(i, x * k, y * k * sy, z * k);
  }
  o.computeVertexNormals();
  return o;
}

// 바위: 이끼 돌 질감을 세 방향 투영으로 입힌다
export function stoneGeometry(detail = 2) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const o = mergeVertices(g), p = o.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 0.74 + 0.44 * noise(x * 1.7 + 5, y * 1.7 + z * 1.6 + 9) + 0.1 * noise(x * 4.2 + 2, z * 4.2);
    p.setXYZ(i, x * k, y * k * 0.66, z * k);
    uv.set([x * 0.5 + z * 0.3, y * 0.5 + z * 0.4], i * 2);
  }
  o.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  o.computeVertexNormals();
  return o;
}

export function createRockMaterial(rockDiff, rockNor) {
  const m = new THREE.MeshStandardMaterial({ map: rockDiff, normalMap: rockNor, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.82 });
  m.customProgramCacheKey = () => 'mapRockMat';
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec3 vRP, vRN;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vRP = position * .55 + instanceMatrix[3].xyz * .35;
      #else
        vRP = position * .55;
      #endif
      vRN = normal;`);
    sh.fragmentShader = 'varying vec3 vRP, vRN;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `vec3 tw = pow(abs(vRN), vec3(4.)); tw /= max(tw.x + tw.y + tw.z, 1e-4);
        diffuseColor.rgb *= (texture2D(map, vRP.zy).rgb * tw.x + texture2D(map, vRP.xz).rgb * tw.y + texture2D(map, vRP.xy).rgb * tw.z) * 1.75;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float up = inverseTransformDirection(normalize(vNormal), viewMatrix).y;
        float gr = dot(diffuseColor.rgb, vec3(.33));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24, .36, .11) * (.65 + gr * 1.3), smoothstep(.48, .92, up + gr * .25) * .58);`);
  };
  return m;
}

// 산들바람에 흔들리고 햇빛에 은은히 비치는 잎 재질
export function breezeMat(sunDir, sway = 0.035, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.54, side: THREE.DoubleSide, ...o });
  m.customProgramCacheKey = () => `mapBreeze_${sway}_${!!o.vertexColors}`;
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = uMapTime;
    sh.uniforms.uSun = { value: sunDir };
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
        float w = sin(uTime * 1.7 + ip.x * .35 + ip.z * .45) + .45 * sin(uTime * 3.3 + ip.x * 1.1);
        float h = max(position.y, 0.);
        transformed.x += w * ${sway.toFixed(4)} * h * min(h, 2.2);
      #endif`);
    sh.fragmentShader = 'uniform vec3 uSun;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      float thru = pow(max(dot(-normalize(vViewPosition), normalize((viewMatrix * vec4(uSun, 0.)).xyz)), 0.), 2.8);
      reflectedLight.directDiffuse += diffuseColor.rgb * vec3(.95, .90, .38) * (.025 + .16 * thru);`);
  };
  return m;
}

// 지도의 눈: 송이마다 따로 살랑이며 떨어진다. 구름 밑에서 커지고 바닥에서 작아져 되돌아가는 순간이 보이지 않는다
const SNOW_H = 6.8;
export function fallingSnow(m) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = uMapTime;
    sh.vertexShader = 'attribute vec3 flake; uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float seed = fract(flake.x * 7.31 + flake.z * 3.17), down = mod(uTime * 1.2 - flake.y, ${SNOW_H.toFixed(1)});
        transformed = (transformed - flake) * smoothstep(0., .7, down) * smoothstep(${SNOW_H.toFixed(1)}, ${(SNOW_H - 0.7).toFixed(1)}, down)
          + vec3(flake.x + .16 * sin(uTime * (.9 + .6 * seed) + seed * 40.), -down + .22 * sin(uTime * (.7 + .5 * seed) + seed * 90.), flake.z + .1 * sin(uTime * .8 + seed * 70.)); }`);
  };
  return m;
}

// 농장 지도 지형: 잔디·흙길(바퀴 자국)·밭 이랑·모래 물가·눈 덮임·구름 그림자를 픽셀 단위로 합성한다
// surf 속성: x=길 중심도(0..1), y=밭(0..1), z=물가 모래(0..1), w=부호 있는 날씨(+눈 0..1, -젖은 길 0..-1)
export function createLandMaterial(tGrass, nGrass, tMud, tRock, fine) {
  const m = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: tGrass, normalMap: nGrass,
    normalScale: new THREE.Vector2(0.68, 0.68), vertexColors: true, roughness: 0.92,
  });
  m.customProgramCacheKey = () => 'mapLandDiorama' + fine;
  m.onBeforeCompile = sh => {
    sh.uniforms.tMud = { value: tMud };
    sh.uniforms.tRock = { value: tRock };
    sh.uniforms.uTime = uMapTime;
    sh.vertexShader = (fine ? 'attribute float contact; varying float vContact; ' : '') + 'attribute vec4 surf; varying vec4 vS; varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      ${fine ? 'vContact = contact;' : ''}
      vS = surf; vW = (modelMatrix * vec4(position, 1.)).xyz;`);
    sh.fragmentShader = `${fine ? 'varying float vContact;' : ''}
      uniform sampler2D tMud, tRock; uniform float uTime; varying vec4 vS; varying vec3 vW;
      float mh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float mn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mh(i), mh(i + vec2(1, 0)), f.x), mix(mh(i + vec2(0, 1)), mh(i + vec2(1, 1)), f.x), f.y); }
      float mfbm(vec2 p){ float s = 0., a = .5; for(int i = 0; i < 3; i++){ s += a * mn(p); p = p * 2.07 + 13.7; a *= .5; } return s; }\n` + sh.fragmentShader
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 txG = texture2D(map, vMapUv * 1.15).rgb;
        vec3 txM = texture2D(tMud, vMapUv * 1.45).rgb;
        vec3 txR = texture2D(tRock, vMapUv * 1.8).rgb;
        ${fine ? 'float macro = vColor.g, fine = clamp(txG.r * 3.5, 0., 1.);' : 'float macro = mfbm(vW.xz * .065), fine = mn(vW.xz * 1.7);'}

        // 풀밭: 정점 테마 색(vColor) 위에 잔디·토끼풀 결을 입힌다 (길과 밭, 눈은 풀색이 섞이지 않게 아래에서 따로 덮는다)
        vec3 base = diffuseColor.rgb * (${fine ? '.28 + .95' : '.82 + .34'} * clamp(txG / (texture2D(map, vMapUv * .18).rgb + .08), .6, 1.45));
        base *= .92 + .17 * macro;
        ${fine ? `base *= .78 + .56 * fine;
        base = mix(base, vec3(.105,.058,.025) * (.64 + 2. * txM.g), smoothstep(.52,.95,txG.r + .52*txR.g) * .68);` : ''}

        // 밭 이랑: 고랑은 촉촉하고 어둡게, 이랑 마루는 따뜻한 갈색 흙으로
        float plotM = smoothstep(.18, .72, vS.y + (fine - .5) * .16);
        float ridge = .5 + .5 * sin(vW.z * 3.927);
        vec3 soil = mix(vec3(.075, .036, .015), vec3(.22, .105, .042), ridge * .78 + .22 * txM.r) * (${fine ? '.65 + 1.6 * txM.g' : '.82 + .38 * txM.g'});
        base = mix(base, soil, plotM);

        // 모래·자갈 물가
        float bankM = smoothstep(.12, .78, vS.z + (txR.g - .5) * .22);
        vec3 sand = mix(vec3(.42, .31, .16), vec3(.26, .21, .13), txR.r) * (.88 + .24 * fine);
        ${fine ? `sand = mix(vec3(.065,.045,.022), vec3(.23,.157,.076), smoothstep(-.53,.12,vW.y)) * (.43 + 2.35 * txR.r + .66 * fine);` : ''}
        base = mix(base, sand, bankM * (1. - smoothstep(.35, .7, vS.x)));

        // 시골 흙길: 따스한 황토·비스킷 빛깔 길바닥과 잔자갈 길어깨, 두 줄 바퀴 자국
        float edgeN = (${fine ? 'fine' : 'mn(vW.xz * 1.15)'} - .5) * .16 + (txM.r - .5) * .1;
        float roadM = smoothstep(.16, .50, vS.x + edgeN);
        float verge = smoothstep(.03, .24, vS.x + edgeN) * (1. - roadM);
        base = mix(base, mix(base, vec3(.38, .28, .13), .42), verge * .58);
        float rut = exp(-${fine ? 'pow(abs(vS.x - .73) / .12, 2.)' : 'pow((vS.x - .73) / .11, 2.)'}) * .18;
        vec3 dirt = mix(vec3(.36, .20, .082), vec3(.52, .30, .13), smoothstep(.35, .95, vS.x) * .65 + .35 * txM.r);
        dirt = mix(dirt, vec3(.34, .27, .18), ${fine ? '(1. - smoothstep(.18, .52, vS.x))' : 'smoothstep(.52, .18, vS.x)'} * .35 * txR.g);
        dirt *= (1. - rut) * (${fine ? '.4 + 1.32 * txM.g + .52 * txR.g' : '.88 + .24 * txM.g'});

        float wet = clamp(-vS.w, 0., 1.);
        float puddle = wet * smoothstep(.58, .84, vS.x + (macro - .5) * .35);
        dirt = mix(dirt, dirt * vec3(.62, .56, .52), wet * .46 + puddle * .24);
        base = mix(base, dirt, roadM);

        // 첫눈 구간: 풀색이 배지 않는 깨끗한 흰 눈과 바퀴 자국
        float snowK = clamp(vS.w, 0., 1.);
        float snowM = smoothstep(.18, .68, snowK + (macro - .5) * .22) * (1. - roadM * (.56 + .34 * rut * 4.));
        vec3 snowC = mix(vec3(.68, .77, .88), vec3(.86, .90, .95), .45 + .55 * fine);
        base = mix(base, snowC, clamp(snowM, 0., .93));

        // 느리게 흐르는 구름 그림자로 미니어처 골짜기의 깊이감을 더한다
        float cld = smoothstep(.50, .77, ${fine ? 'mn' : 'mfbm'}(vW.xz * .026 + vec2(uTime * .018, -uTime * .009)));
        base *= 1. - .15 * cld;
        ${fine ? 'diffuseColor.rgb = base * vContact;' : 'diffuseColor.rgb = base;'}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float wetR = clamp(-vS.w, 0., 1.) * smoothstep(.35, .8, vS.x);
        roughnessFactor = mix(roughnessFactor, .16, wetR * .78);`);
  };
  return m;
}

// 맑게 흐르는 시냇물과 오리 연못: 얕은 물가에서 깊은 물빛으로 이어지고 물거품과 햇살 윤슬이 반짝인다
export function createWaterMaterial(normalTex, sunDir, fine) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      tN: { value: normalTex }, uTime: uMapTime, uSun: { value: sunDir },
      uFogC: { value: new THREE.Color(0xf3edcb) }, uFogD: { value: 0.0036 },
    },
    vertexShader: `attribute float edge; varying float vE; varying vec2 vU; varying vec3 vW;
      void main(){ vE = edge; vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${fine ? 'uniform sampler2D canopy;' : ''}
      uniform sampler2D tN; uniform float uTime, uFogD; uniform vec3 uSun, uFogC;
      varying float vE; varying vec2 vU; varying vec3 vW;
      void main(){
        vec2 n1 = texture2D(tN, vW.xz * .13 + vec2(.015, .048) * uTime).xy - .5;
        vec2 n2 = texture2D(tN, vW.zx * .26 - vec2(.032, -.022) * uTime).xy - .5;
        vec2 rp = n1 + n2 * .65;
        vec3 N = normalize(vec3(rp.x * .38, 1., rp.y * .38));
        vec3 V = normalize(cameraPosition - vW);
        float fres = .14 + .72 * pow(1. - max(dot(N, V), 0.), 3.2);

        // vE: 0 물가 -> 1 깊은 가운데 (선형 색공간 기준 맑은 옥색~청록색)
        float dep = clamp(vE + rp.x * .12, 0., 1.);
        vec3 shallow = vec3(.12, .36, .34);
        vec3 deep = vec3(.024, .14, .22);
        vec3 skyRef = vec3(.36, .62, .84);
        vec3 col = mix(shallow, deep, smoothstep(.08, .82, dep));
        col = mix(col, skyRef, fres * .72);

        // 물가 잔물결 거품과 흐름 결
        float shore = (1. - smoothstep(.02, .20, vE)) * (.55 + .45 * sin(vW.z * 2.4 - uTime * 2.8 + rp.x * 8.));
        float streak = smoothstep(.32, .48, rp.x + rp.y) * .12 * smoothstep(.15, .7, dep);
        col = mix(col, vec3(.78, .87, .91), clamp(shore * .68 + streak, 0., .82));

        // 햇빛 윤슬
        vec3 R = reflect(-V, normalize(vec3(rp.x * .7, 1., rp.y * .7)));
        float spec = pow(max(dot(R, normalize(uSun)), 0.), 150.);
        col += vec3(1., .95, .8) * spec * 1.15;

        ${fine ? `// 굴절된 물결 마루와 얕은 여울
        float eddy = sin(vW.x * 1.2 + vW.z * .8 + uTime) + sin(vW.z * 1.7 - uTime * .5);
        float crest = sin(vW.z * 14. + rp.x * 8. + eddy - uTime * 3.) + sin(vW.x * 5. + vW.z * 9. + rp.y * 12. - eddy + uTime);
        col *= vec3(.76, 1.05, .91) * (.91 + .24 * rp.y);
        col += vec3(.68, .93, .91) * smoothstep(1.55, 2., crest) * (.07 + .26 * (1. - dep)) * (.72 + .32 * eddy);
        col += vec3(1., .94, .75) * smoothstep(.13, .36, rp.x + rp.y) * smoothstep(1., 1.9, crest);` : ''}
        float dc = distance(cameraPosition, vW);
        col = mix(col, uFogC, 1. - exp(-uFogD * uFogD * dc * dc));
        float alpha = smoothstep(0., .08, vE) * mix(.74, .95, smoothstep(.08, .65, dep));
        ${fine ? `vec2 bend = vec2(eddy, crest) * .22 + 1.45 * rp;
        vec2 uv = (vW.xz + bend + vec2(48., 68.)) / vec2(1024., 128.);
        vec3 reflected = texture2D(canopy, vec2(uv.x, 1. - uv.y)).rgb;
        float openSky = smoothstep(.08, .9, reflected.g);
        vec3 glass = mix(vec3(.025,.054,.028), vec3(.22,.36,.42), openSky);
        col = mix(col * vec3(.58,.81,.62), glass, .15 + .25 * dep + .14 * sin(vW.z * .49 + eddy + rp.x * 6.));
        col += vec3(.74,.86,.83) * smoothstep(1.78, 2., crest) * (.08 + .22 * (1. - dep));
        col *= .49 + .51 * openSky;
        alpha = smoothstep(.05, .38, dep) * mix(.29, .9, smoothstep(.26, .78, dep));` : ''}
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return m;
}

// ───── 밭 작물 6종 (배추, 연두색 샤인머스캣, 호박, 토마토 지주대, 무·대파, 해바라기) ─────
// 잎맥을 따라 양쪽이 접힌 잎을 수관 바깥에 엇갈려 단다.
function leaves(x, y, z, r, sy, count, size, green = false) {
  const vertices = [], v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + y * 11, h = (i + 0.5) / count * 1.75 - 0.75, w = Math.sqrt(1 - h * h);
    const scale = size * (0.75 + 0.46 * noise(i * 4.3, y));
    const tilt = new THREE.Euler(-h * 0.85 + 0.34 * Math.sin(i), a, Math.cos(i) * 0.6, 'YXZ');
    const points = [[0, 0, 0], [-0.42, 0.15, 0.46], [0, 0, 0.55], [0.42, 0.15, 0.46], [0, -0.13, 1]];
    for (const j of [0, 1, 2, 2, 1, 4, 0, 2, 3, 3, 2, 4]) {
      v.fromArray(points[j]).multiplyScalar(scale);
      v.applyEuler(tilt);
      vertices.push(x + r * w * Math.sin(a) + v.x, y + r * sy * h + v.y, z + r * w * Math.cos(a) + v.z);
    }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  return paint(g, (px, py, pz, ny, i) => C(green ? 0x60942b : 0xe5edbf).multiplyScalar((i % 12 < 6 ? 0.78 : 1.1) * (0.68 + 0.5 * noise(px * 9, pz * 9))));
}

export function buildCropGeometries(small, fine) {
  const leaf = (() => {
    const g = new THREE.PlaneGeometry(1, 1, 4, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2, v = p.getY(i) + 0.5;
      p.setXYZ(i, u * (0.16 + 0.48 * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.06))), v, 0.48 * v * v - u * u * 0.2 + Math.sin(v * 18 + u * 3) * 0.03 * u * u);
    }
    g.computeVertexNormals();
    return g;
  })();

  // 1. 속이 노랗고 겉잎이 짙은 초록인 배추 (회전 전에 잎 끝 색을 먼저 칠해 하얗게 뜨지 않게 한다)
  const cabbage = mergeGeometries([
    paint(organic(0.4, 2, 0.18).translate(0, 0.36, 0), (x, y) => C(0xc8d25a).lerp(C(0x7cb63c), ss(0.15, 0.62, y))),
    ...Array.from({ length: small ? 10 : 14 }, (_, i) => {
      const out = i >= (small ? 4 : 6);
      const blade = paint(
        leaf.clone(),
        (x, y) => C(0xd2d69c).lerp(C(out ? (i % 2 ? 0x2d6e20 : 0x43882b) : 0x6ea838), ss(0.08, 0.58, y)),
      );
      return blade.scale(out ? 1.05 : 0.82, out ? 0.96 : 0.82, 1).rotateX(out ? 0.96 - (i % 6) * 0.05 : 0.48).rotateY(i * 2.399);
    }),
  ]);

  // 2. 연두색 샤인머스캣 포도 덩굴과 T자 나무 덕장 (보라색 금지, 위에서도 잘 보이는 싱그러운 연두 송이)
  const muscatBunch = (ox, oy, oz, s = 1) => {
    const parts = [paint(new THREE.CylinderGeometry(0.02 * s, 0.02 * s, 0.16 * s, 5).translate(ox, oy + 0.15 * s, oz), 0x6b822e)];
    const rings = [[0.08, 0.095, 4], [0, 0.125, 5], [-0.09, 0.095, 4], [-0.17, 0.05, 2]];
    let k = 0;
    for (const [dy, R, cnt] of rings) for (let i = 0; i < cnt; i++) {
      const a = (i / cnt) * Math.PI * 2 + dy * 7;
      const col = [0x92c82e, 0xaad63e, 0xbfe252, 0x82b828][k++ % 4];
      parts.push(paint(new THREE.SphereGeometry(0.068 * s, 7, 6).scale(1, 1.22, 1).translate(ox + Math.cos(a) * R * s, oy + dy * s, oz + Math.sin(a) * R * s), col));
    }
    return parts;
  };
  const shineMuscat = mergeGeometries([
    paint(new THREE.CylinderGeometry(0.055, 0.07, 1.42, 6).translate(0, 0.71, 0), 0x6b4726),
    paint(new THREE.CylinderGeometry(0.04, 0.04, 1.24, 6).rotateZ(Math.PI / 2).translate(0, 1.36, 0), 0x7c542e),
    paint(organic(0.42, 2, 0.28, 4, 0.36).scale(1.38, 1, 0.86).translate(0, 1.46, -0.04), (x, y) => C(0x275e1b).lerp(C(0x498a2c), ss(1.32, 1.6, y))),
    ...(fine ? [leaves(0, 1.44, 0, 0.4, 0.36, 28, 0.35, true)] : []),
    ...muscatBunch(-0.38, 1.08, 0.18, 1.22),
    ...muscatBunch(0.36, 1.06, 0.14, 1.18),
    ...(small ? [] : muscatBunch(0.0, 1.1, 0.24, 1.08)),
  ]);

  // 3. 골이 진 호박과 넓은 호박잎
  const pumpkinCrop = mergeGeometries([
    paint(pumpkinGeometry(0.48, 10, small ? 20 : 28, small ? 10 : 14).translate(0, 0.34, 0), (x, y, z) => {
      const rib = Math.abs(Math.cos(Math.atan2(z, x) * 5));
      return C(0xc95e14).lerp(C(0xf29727), 0.35 + 0.65 * rib);
    }),
    paint(new THREE.CylinderGeometry(0.035, 0.07, 0.24, 6).rotateZ(0.22).translate(-0.03, 0.72, 0), 0x677033),
    ...[0, 1, 2].map(i => paint(
      new THREE.CylinderGeometry(0.34, 0.36, 0.04, 7).scale(1, 1, 0.82).rotateX(0.22).translate(0.54, 0.22 + (i % 2) * 0.06, 0).rotateY(i * 2.1 + 0.3),
      0x498931,
    )),
  ]);

  // 4. 대나무 삼각 지주대와 방울토마토 덩굴
  const tomatoStake = mergeGeometries([
    ...[-1, 1].map(s => paint(new THREE.CylinderGeometry(0.028, 0.038, 1.72, 5).rotateZ(s * 0.18).translate(s * 0.16, 0.84, 0), 0xa5894a)),
    paint(organic(0.48, 2, 0.45, 5, 1.32).translate(0, 0.92, 0), (x, y) => C(0x367326).lerp(C(0x63a63c), ss(0.4, 1.45, y))),
    ...[[0.36, 0.68, 0.24, 0xe3341c], [-0.35, 1.04, 0.28, 0xee4b22], [0.1, 1.32, 0.36, 0xf27d24], [0.32, 1.08, -0.28, 0xd92b18], [-0.26, 0.62, -0.32, 0xe83f1e]].map(([x, y, z, col]) =>
      paint(new THREE.SphereGeometry(0.145, 9, 7).scale(1, 0.88, 1).translate(x, y, z), col)),
  ]);

  // 5. 통통한 무와 대파 이랑
  const radishLeek = mergeGeometries([
    paint(new THREE.CylinderGeometry(0.18, 0.13, 0.52, 10).translate(0, 0.22, 0), (x, y) => C(0xf7f5e8).lerp(C(0x9ac85c), ss(0.24, 0.46, y))),
    ...Array.from({ length: 6 }, (_, i) => paint(
      leaf.clone().scale(0.32, 0.78, 0.5).rotateX(0.52 + (i % 2) * 0.18).rotateY(i * 1.05).translate(0, 0.42, 0),
      i % 2 ? 0x469233 : 0x67b043,
    )),
  ]);

  // 6. 해를 바라보는 노란 해바라기
  const petals = Array.from({ length: small ? 10 : 12 }, (_, i) => {
    const a = (i / (small ? 10 : 12)) * Math.PI * 2;
    return paint(new THREE.SphereGeometry(0.12, 6, 5).scale(0.55, 1.45, 0.22).translate(0, 0.34, 0).rotateZ(a), i % 2 ? 0xffc928 : 0xffdf4d);
  });
  const head = mergeGeometries([
    paint(new THREE.CylinderGeometry(0.23, 0.23, 0.09, 12).rotateX(Math.PI / 2), 0x4e2f16),
    paint(new THREE.CylinderGeometry(0.26, 0.22, 0.07, 12).rotateX(Math.PI / 2).translate(0, 0, -0.03), 0x4c8a30),
    ...petals,
  ]).rotateX(-0.35).translate(0, 1.46, 0.08);
  const sunflower = mergeGeometries([
    paint(new THREE.CylinderGeometry(0.04, 0.055, 1.48, 6).translate(0, 0.74, 0), 0x568f33),
    paint(leaf.clone().scale(0.45, 0.55, 0.45).rotateX(0.85).rotateY(0.8).translate(0, 0.58, 0), 0x4a892e),
    paint(leaf.clone().scale(0.42, 0.5, 0.42).rotateX(0.85).rotateY(-2.2).translate(0, 0.86, 0), 0x589938),
    head,
  ]);

  return [cabbage, shineMuscat, pumpkinCrop, tomatoStake, radishLeek, sunflower];
}

// 뿌리에서 가지 끝까지 굵기가 달라지는 줄기와 세로로 갈라진 수피.
function bough(a, b, base, tip, ridges = 7) {
  const axis = b.clone().sub(a), g = new THREE.CylinderGeometry(tip, base, axis.length(), ridges, ridges > 10 ? 5 : 1, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const h = g.attributes.uv.getY(i), angle = g.attributes.uv.getX(i) * Math.PI * 2;
    const flare = ridges > 10 ? (1 - h) ** 5 * (0.32 + 0.27 * Math.cos(5 * angle)) : 0;
    const k = 1 + flare + 0.1 * Math.cos(angle * ridges / 2 + h * 2);
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k + 0.2 * base * Math.sin(6 * h));
  }
  g.computeVertexNormals();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()));
  const c = a.clone().lerp(b, 0.5);
  return paint(g.translate(c.x, c.y, c.z), (x, y, z, ny, i) =>
    C(0xe59150).multiplyScalar((0.28 + 0.62 * noise(x * 18, z * 18 + y)) * (i % 6 < 3 ? 0.78 : 1)));
}

function crown(puffs, small) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const parts = [bough(V(0, -0.1, 0), V(0.08, 2.5, -0.1), 0.3, 0.07, 30)];
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4;
    parts.push(bough(V(0, 0.57, 0), V(0.78 * Math.cos(a), 0, 0.78 * Math.sin(a)), 0.17, 0.04));
  }
  puffs.forEach(([px, py, pz, r], i) => {
    const x = px * 1.24, y = py + 0.16 * Math.sin(i * 7), z = pz * 1.22;
    const fork = V(x * 0.72, y - 0.48, z * 0.72);
    parts.push(bough(V(0, y - 1.15, 0), fork, 0.124, 0.072));
    for (const side of [-1, 1]) {
      const end = V(x + 0.28 * side * Math.sin(i), y + side * 0.17, z + 0.29 * side * Math.cos(i));
      parts.push(bough(fork, end, 0.071, 0.018, 5));
      parts.push(paint(organic(r * 0.42, 1, 0.64, 7, 0.78).translate(...end.toArray()), 0x586544));
      parts.push(leaves(...end.toArray(), r * 0.56, 0.82, small ? 32 : 43, 0.34));
    }
  });
  return mergeGeometries(parts);
}

// 가지 양옆의 가는 곁가지를 아래로 드리운다.
function firTier(y, r, h) {
  const vertices = [];
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4 + y, length = r * (0.73 + 0.37 * noise(i, y * 7));
    const point = (t, w, dy) => [length * (t * Math.cos(a) - w * Math.sin(a)),
      y + h * (0.41 - 0.65 * t - 0.13 * t * t + dy + 0.08 * Math.cos(i * 4)), length * (t * Math.sin(a) + w * Math.cos(a))];
    for (let k = 0; k < 4; k++) for (const sign of [-1, 1]) {
      const t = k * 0.21, w = sign * (0.32 - t * 0.27);
      vertices.push(...point(t, 0, 0), ...point(t + 0.34, w, -0.16), ...point(t + 0.44, 0, 0.03),
        ...point(t, 0, 0), ...point(t + 0.11, w * 0.7, -0.05), ...point(t + 0.34, w, -0.16));
    }
  }
  return paint(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)),
    (x, py, z) => C(0xd7e4cf).multiplyScalar(0.35 + 0.64 * Math.hypot(x, z) / r));
}

// ───── 나무 3종 + 덤불·들꽃·풀포기·부들 갈대 ─────
export function buildFoliageGeometries(small, fine) {
  const det = small ? 2 : 3;

  // 1. 뿌리와 가지가 드러난 풍성한 겹잎 활엽수 (인스턴스 색으로 사계절·테마 변주)
  const trunk = new THREE.CylinderGeometry(0.22, 0.46, 1.75, 9, 2);
  const tp = trunk.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const y = tp.getY(i), flare = Math.max(0, -y / 0.88) ** 2 * 0.34;
    const a = Math.atan2(tp.getZ(i), tp.getX(i)), root = 1 + flare * (1 + 0.35 * Math.cos(a * 5));
    tp.setXYZ(i, tp.getX(i) * root, y + 0.85, tp.getZ(i) * root);
  }
  trunk.computeVertexNormals();
  const puffs = [
    [0, 2.58, 0, 1.02, 0.92], [0.76, 2.08, 0.16, 0.74, 0.86], [-0.74, 2.12, 0.24, 0.76, 0.86],
    [0.14, 2.02, 0.78, 0.72, 0.85], [-0.16, 2.06, -0.74, 0.7, 0.86],
    [0.52, 2.58, -0.44, 0.64, 0.88], [-0.48, 2.62, -0.32, 0.65, 0.88], [0.05, 3.05, 0.08, 0.62, 0.85],
  ];
  // 잎 덩어리는 블룸 임계값 아래의 차분한 명암으로 칠해 인스턴스 색이 깊고 선명하게 먹히게 한다
  const roundTree = fine ? crown(puffs, small) : mergeGeometries([
    paint(trunk, (x, y) => C(0x563b24).lerp(C(0x7c5838), ss(0, 1.7, y))),
    paint(new THREE.CylinderGeometry(0.11, 0.18, 0.95, 6).rotateZ(0.62).translate(-0.34, 1.65, 0.08), 0x68482c),
    paint(new THREE.CylinderGeometry(0.1, 0.17, 0.9, 6).rotateZ(-0.58).rotateY(0.9).translate(0.28, 1.68, -0.18), 0x68482c),
    ...puffs.map(([x, y, z, r, sy], i) => paint(
      organic(r, det, 0.34, 5, sy).translate(x, y, z),
      (px, py, pz, ny) => C(0x7c8d78).lerp(C(0xf2f6ef), clamp01(0.24 + 0.44 * ss(1.4, 3.4, py) + 0.28 * Math.max(0, ny) + (i % 2) * 0.04)),
    )),
  ]);

  // 2. 층층이 포개진 미니어처 전나무 (언덕·겨울·비 테마에 어울리는 침엽수)
  const pineTier = (y, r, h, seg = small ? 9 : 12) => {
    if (fine) return firTier(y, r, h);
    const g = new THREE.ConeGeometry(r, h, seg, 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const py = p.getY(i), u = (h / 2 - py) / h, a = Math.atan2(p.getZ(i), p.getX(i));
      const scallop = 1 + 0.12 * u * Math.cos(a * seg * 0.5);
      p.setXYZ(i, p.getX(i) * scallop, py + u * u * 0.12, p.getZ(i) * scallop);
    }
    g.computeVertexNormals();
    return paint(g.translate(0, y, 0), (px, py, pz, ny) => C(0x768c7e).lerp(C(0xf0f5f0), clamp01(0.2 + 0.45 * ss(0.7, 3.7, py) + 0.3 * Math.max(0, ny))));
  };
  const pineTree = mergeGeometries([
    fine ? bough(new THREE.Vector3(), new THREE.Vector3(0, 3.78, 0), 0.25, 0.035, 16) : paint(new THREE.CylinderGeometry(0.18, 0.3, 1.1, 7).translate(0, 0.55, 0), 0x523720),
    pineTier(1.38, 1.24, 1.25),
    pineTier(2.12, 1.02, 1.18),
    pineTier(2.8, 0.78, 1.08),
    pineTier(3.38, 0.5, 0.92),
  ]);

  // 3. 주홍빛 홍시가 주렁주렁 열린 감나무(과실수 — 고유 정점색으로 짙은 잎과 주황 홍시를 선명히 대비)
  const fruitPositions = [
    [0.86, 1.92, 0.42], [-0.82, 1.98, 0.46], [0.3, 2.15, 0.88], [-0.34, 2.32, -0.78],
    [0.74, 2.52, -0.46], [-0.66, 2.64, -0.26], [0.14, 2.98, 0.38], [-0.2, 1.82, 0.8], [0.58, 2.24, 0.62],
  ];
  const persimmonTree = mergeGeometries([
    fine ? bough(new THREE.Vector3(), new THREE.Vector3(0, 2.25, 0), 0.27, 0.11, 18) : paint(trunk.clone().scale(0.88, 1.05, 0.88), 0x432e20),
    paint(new THREE.CylinderGeometry(0.09, 0.16, 1.15, 6).rotateZ(0.78).translate(-0.44, 1.78, 0.12), 0x432e20),
    paint(new THREE.CylinderGeometry(0.09, 0.15, 1.1, 6).rotateZ(-0.74).rotateY(0.7).translate(0.4, 1.82, -0.22), 0x432e20),
    ...[[0, 2.55, 0, 0.86], [0.68, 2.22, 0.22, 0.62], [-0.66, 2.26, 0.26, 0.64], [0.18, 2.32, -0.62, 0.6], [-0.22, 2.72, 0.22, 0.56]].map(([x, y, z, r]) =>
      paint(organic(r, 2, 0.32, 5, 0.8).translate(x, y, z), (px, py, pz, ny) => C(0x3a6424).lerp(C(0x789832), 0.25 + 0.6 * Math.max(0, ny)))),
    ...(fine ? [leaves(0, 2.43, 0, 0.98, 0.88, 160, 0.32, true)] : []),
    ...fruitPositions.map(([x, y, z]) => paint(new THREE.SphereGeometry(0.19, 8, 6).scale(1, 0.84, 1).translate(x, y, z), 0xf05212)),
  ]);

  // 4. 둥근 풀덤불
  const bush = mergeGeometries([
    ...(fine ? [leaves(0, 0.31, 0, 0.51, 0.73, 42, 0.24)] : []),
    paint(organic(0.52, 2, 0.28, 5, 0.78).translate(0, 0.36, 0), (x, y, z, ny) => C(0x6c8266).lerp(C(0xdde4d8), 0.25 + 0.55 * Math.max(0, ny))),
    paint(organic(0.38, 2, 0.28, 5, 0.76).translate(0.38, 0.28, 0.16), (x, y, z, ny) => C(0x6c8266).lerp(C(0xd6ded0), 0.25 + 0.55 * Math.max(0, ny))),
    paint(organic(0.35, 2, 0.28, 5, 0.76).translate(-0.34, 0.26, -0.14), (x, y, z, ny) => C(0x6c8266).lerp(C(0xd6ded0), 0.25 + 0.55 * Math.max(0, ny))),
  ]);

  // 5. 꽃잎과 노란 꽃술, 줄기가 있는 진짜 들꽃 (인스턴스 색으로 흰·노랑·분홍·연보라 변주)
  const flowerHead = mergeGeometries([
    ...Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return paint(new THREE.SphereGeometry(0.082, 6, 4).scale(0.75, 1.25, 0.28).translate(0, 0.105, 0).rotateZ(a), 0xffffff);
    }),
    paint(new THREE.SphereGeometry(0.062, 6, 5).scale(1, 1, 0.55).translate(0, 0, 0.02), 0xffbe1e),
  ]).rotateX(-1.18).translate(0, 0.38, 0.02);
  const flower = mergeGeometries([
    paint(new THREE.CylinderGeometry(0.016, 0.022, 0.38, 4).translate(0, 0.19, 0), 0x5c9638),
    flowerHead,
  ]);

  // 6. 부드럽게 휘어진 풀포기
  const blade = () => {
    const g = new THREE.ConeGeometry(0.055, 0.64, 3, 2).translate(0, 0.3, 0), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) + y * y * 0.36); }
    g.computeVertexNormals();
    return g;
  };
  const tuft = mergeGeometries(Array.from({ length: small ? 4 : 5 }, (_, i) =>
    paint(blade().rotateY(i * 1.256 + (i % 2) * 0.2).scale(1, 0.78 + (i % 3) * 0.16, 1), (x, y) => C(0x88a07c).lerp(C(0xffffff), ss(0, 0.62, y)))));

  // 7. 물가 부들과 갈대
  const reed = mergeGeometries([
    ...[[-0.12, 0, 0.06, 1], [0.14, 0.08, -0.05, 0.88], [0.02, -0.1, -0.04, 1.1]].flatMap(([ox, oz, tilt, h], idx) => [
      paint(new THREE.CylinderGeometry(0.022, 0.032, 1.35 * h, 5).translate(0, 0.67 * h, 0).rotateZ(tilt).translate(ox, 0, oz), 0x5d8f38),
      ...(idx < 2 ? [paint(new THREE.CapsuleGeometry(0.058, 0.24, 3, 6).translate(0, 1.16 * h, 0).rotateZ(tilt).translate(ox, 0, oz), 0x5e381e)] : []),
    ]),
    ...[0, 1, 2].map(i => paint(blade().scale(1.1, 1.35, 1.1).rotateY(i * 2.1 + 0.4), 0x6ba03e)),
  ]);

  return { roundTree, pineTree, persimmonTree, bush, flower, tuft, reed };
}

// ───── 농장 마당·길가 미니어처 소품 (허수아비, 우체통, 수확 상자, 오리, 벌통, 눈사람, 장독대, 날씨) ─────
export function buildPropGeometries(small) {
  // 9각 장독대 돌단과 디딤돌
  const terrace = new THREE.CylinderGeometry(4.85, 5.25, 0.54, 9);
  const stepStone = new THREE.CylinderGeometry(0.68, 0.76, 0.22, 8);

  // 밀짚모자 쓴 허수아비
  const scarecrow = mergeGeometries([
    paint(new THREE.CylinderGeometry(0.06, 0.075, 2.25, 6).translate(0, 1.12, 0), 0x7a5430),
    paint(new THREE.CylinderGeometry(0.045, 0.045, 1.65, 6).rotateZ(Math.PI / 2).translate(0, 1.58, 0), 0x865d36),
    paint(new THREE.ConeGeometry(0.46, 0.96, 8).translate(0, 1.32, 0), (x, y) => C(0xc8532c).lerp(C(0xe27938), ss(0.85, 1.75, y))),
    paint(new THREE.CylinderGeometry(0.16, 0.22, 0.55, 6).rotateZ(1.45).translate(-0.56, 1.58, 0), 0xd86834),
    paint(new THREE.CylinderGeometry(0.16, 0.22, 0.55, 6).rotateZ(-1.45).translate(0.56, 1.58, 0), 0xd86834),
    paint(new THREE.ConeGeometry(0.12, 0.25, 5).rotateZ(1.55).translate(-0.9, 1.56, 0), 0xe8c45c),
    paint(new THREE.ConeGeometry(0.12, 0.25, 5).rotateZ(-1.55).translate(0.9, 1.56, 0), 0xe8c45c),
    paint(new THREE.SphereGeometry(0.26, 10, 8).translate(0, 1.94, 0), 0xf2dfb8),
    paint(new THREE.CylinderGeometry(0.56, 0.62, 0.06, 12).rotateZ(0.08).translate(0, 2.13, 0), 0xe8bf52),
    paint(new THREE.ConeGeometry(0.32, 0.36, 10).rotateZ(0.08).translate(-0.02, 2.31, 0), 0xdcb044),
    paint(new THREE.CylinderGeometry(0.29, 0.31, 0.06, 10).rotateZ(0.08).translate(-0.01, 2.17, 0), 0xc43c24),
  ]);

  // 빨간 깃발이 달린 시골 우체통
  const mailbox = mergeGeometries([
    paint(new THREE.CylinderGeometry(0.055, 0.07, 1.08, 6).translate(0, 0.54, 0), 0x7d5530),
    paint(new RoundedBoxGeometry(0.38, 0.26, 0.6, 2, 0.06).translate(0, 1.12, 0.04), 0xd8462e),
    paint(new THREE.CylinderGeometry(0.19, 0.19, 0.6, 10).rotateX(Math.PI / 2).translate(0, 1.24, 0.04), 0xe45538),
    paint(new THREE.BoxGeometry(0.03, 0.24, 0.07).translate(0.21, 1.26, 0.12), 0xffcc38),
  ]);

  // 나무 수확 상자 + 코스별 농작물(연두색 샤인머스캣 / 호박·과일)
  const crateBase = [
    paint(new RoundedBoxGeometry(1.06, 0.44, 0.78, 2, 0.04).translate(0, 0.22, 0), (x, y) => C(0x6e4724).lerp(C(0x966538), ss(0, 0.44, y))),
    paint(new THREE.BoxGeometry(0.92, 0.12, 0.64).translate(0, 0.34, 0), 0xb89648),
  ];
  const muscatCrate = mergeGeometries([
    ...crateBase,
    ...[[-0.26, 0.48, -0.1], [0.04, 0.52, 0.08], [0.28, 0.48, -0.06], [-0.1, 0.46, 0.16], [0.18, 0.46, 0.18]].flatMap(([ox, oy, oz], j) =>
      [[0, 0, 0], [0.08, -0.02, 0.05], [-0.07, -0.02, 0.06], [0.02, 0.07, 0.02]].map(([dx, dy, dz], k) =>
        paint(new THREE.SphereGeometry(0.085, 7, 6).scale(1, 1.18, 1).translate(ox + dx, oy + dy, oz + dz), [0x8fc42c, 0xa8d63e, 0xbfe252, 0x7eb426][(j + k) % 4]))),
  ]);
  const harvestCrate = mergeGeometries([
    ...crateBase,
    paint(pumpkinGeometry(0.24, 8, 14, 8).translate(-0.22, 0.5, 0.02), 0xea7a1e),
    paint(new THREE.SphereGeometry(0.16, 8, 7).translate(0.14, 0.48, -0.12), 0xdf361e),
    paint(new THREE.SphereGeometry(0.15, 8, 7).translate(0.28, 0.47, 0.12), 0xe64822),
    paint(new THREE.SphereGeometry(0.16, 8, 7).translate(-0.02, 0.49, 0.16), 0x74b03c),
  ]);

  // 꿀벌 나무 벌통
  const beehive = mergeGeometries([
    paint(new THREE.BoxGeometry(0.86, 0.14, 0.86).translate(0, 0.07, 0), 0x7a5330),
    paint(new RoundedBoxGeometry(0.76, 0.42, 0.76, 2, 0.04).translate(0, 0.35, 0), 0xf6dca0),
    paint(new RoundedBoxGeometry(0.76, 0.38, 0.76, 2, 0.04).translate(0, 0.76, 0), 0xf0b83c),
    paint(new THREE.BoxGeometry(0.28, 0.07, 0.08).translate(0, 0.2, 0.39), 0x3d2816),
    paint(new THREE.ConeGeometry(0.66, 0.34, 4).rotateY(Math.PI / 4).translate(0, 1.11, 0), 0xd4722a),
  ]);

  // 겨울 마당 눈사람
  const snowman = mergeGeometries([
    paint(organic(0.56, 2, 0.08, 4, 0.9).translate(0, 0.48, 0), 0xf5f9ff),
    paint(organic(0.4, 2, 0.08, 4, 0.92).translate(0, 1.22, 0), 0xf8fbff),
    paint(new THREE.ConeGeometry(0.065, 0.28, 6).rotateX(Math.PI / 2).translate(0, 1.24, 0.46), 0xf0721c),
    paint(new THREE.SphereGeometry(0.045, 6, 5).translate(-0.13, 1.32, 0.35), 0x261c16),
    paint(new THREE.SphereGeometry(0.045, 6, 5).translate(0.13, 1.32, 0.35), 0x261c16),
    paint(new THREE.CylinderGeometry(0.24, 0.3, 0.36, 10).rotateZ(-0.12).translate(0.04, 1.66, 0), 0xd6452e),
    paint(new THREE.TorusGeometry(0.32, 0.075, 6, 14).rotateX(Math.PI / 2).translate(0, 0.92, 0), 0xd6452e),
  ]);

  // 다섯 꼭지 별
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 0.15 : 0.34;
    if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  starShape.closePath();
  const starIcon = new THREE.ExtrudeGeometry(starShape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }).center();

  // 크리스마스 코스 마당의 꾸민 트리: 눈 얹힌 층마다 색색 방울을 두르고 꼭대기에 별을 단다
  const tier = [[1.12, 1.15, 0.62], [0.9, 1.05, 1.24], [0.66, 0.95, 1.84], [0.42, 0.8, 2.42]], balls = [0xe23a2a, 0xffc93c, 0x3f8fe0, 0xfff1c4];
  const xmasTree = mergeGeometries([
    paint(new THREE.CylinderGeometry(0.13, 0.17, 0.5, 8).translate(0, 0.2, 0), 0x6d4526),
    ...tier.flatMap(([r, h, y], k) => [
      paint(new THREE.ConeGeometry(r, h, small ? 12 : 20, 3).translate(0, y + h / 2 - 0.25, 0), 0x2f7a43), paint(new THREE.ConeGeometry(r * 0.62, h * 0.6, small ? 12 : 20).translate(0, y + h * 0.71 - 0.25, 0), 0xf3f8ff),
      ...Array.from({ length: 9 - k * 2 }, (_, i) => { const a = (i / (9 - k * 2)) * Math.PI * 2 + k * 0.5; return paint(new THREE.SphereGeometry(0.085, 8, 6).translate(Math.cos(a) * r * 0.95, y - 0.2, Math.sin(a) * r * 0.95), balls[(i + k) % 4]); }),
    ]),
    paint(starIcon.clone().scale(1.1, 1.1, 1.4).rotateZ(Math.PI).translate(0, 3.42, 0), 0xffcf3a),
  ]);

  // 연못과 시냇가의 엄마 오리·아기 오리
  const duck = mergeGeometries([
    paint(new THREE.SphereGeometry(1, 12, 9).scale(0.54, 0.32, 0.34).translate(-0.06, 0.26, 0), 0xfff4df),
    paint(new THREE.SphereGeometry(1, 10, 8).scale(0.27, 0.29, 0.25).translate(0.26, 0.54, 0), 0xfff6e6),
    paint(new THREE.SphereGeometry(1, 8, 6).scale(0.2, 0.085, 0.14).translate(0.5, 0.48, 0), 0xf08624),
    paint(new THREE.SphereGeometry(1, 8, 6).scale(0.28, 0.13, 0.08).translate(-0.14, 0.3, 0.29), 0xf6cf54),
    paint(new THREE.SphereGeometry(1, 8, 6).scale(0.28, 0.13, 0.08).translate(-0.14, 0.3, -0.29), 0xf6cf54),
    paint(new THREE.SphereGeometry(0.038, 6, 5).translate(0.34, 0.6, 0.2), 0x261a12),
    paint(new THREE.SphereGeometry(0.038, 6, 5).translate(0.34, 0.6, -0.2), 0x261a12),
  ]);
  const duckling = mergeGeometries([
    paint(new THREE.SphereGeometry(1, 10, 8).scale(0.34, 0.24, 0.24).translate(-0.04, 0.18, 0), 0xffdc48),
    paint(new THREE.SphereGeometry(1, 9, 7).scale(0.2, 0.21, 0.19).translate(0.16, 0.37, 0), 0xffe45e),
    paint(new THREE.SphereGeometry(1, 7, 5).scale(0.13, 0.06, 0.1).translate(0.33, 0.34, 0), 0xf08220),
  ]);

  // 하늘 날씨 모형: 해(둥근 햇살 하나로 병합해 드로콜 10개 절약), 보송한 구름, 빗줄기, 눈송이, 초승달과 별
  const sunRays = Array.from({ length: 10 }, (_, k) => {
    const a = (k / 10) * Math.PI * 2;
    return new THREE.CapsuleGeometry(0.15, 0.36, 4, 8).translate(0, 1.66, 0).rotateZ(a);
  });
  const sunIcon = mergeGeometries([new THREE.SphereGeometry(1.12, small ? 20 : 28, small ? 14 : 20), ...sunRays]);

  const cloudIcon = mergeGeometries([
    [0, 0, 0, 1.45], [1.45, -0.18, 0.18, 1.08], [-1.45, -0.22, 0, 1.12],
    [0.68, 0.58, -0.16, 1.08], [-0.68, 0.5, 0.16, 0.98], [2.32, -0.42, 0, 0.68], [-2.32, -0.42, 0.08, 0.72],
  ].map(([x, y, z, r]) => organic(r, small ? 2 : 3, 0.08, 2, 0.92).translate(x, y, z)));

  const miniCloud = cloudIcon.clone().scale(0.46, 0.44, 0.46);

  // 빗줄기: 딱딱한 1픽셀 선 대신 입체 물방울 줄기를 한 메시로 묶는다
  const rainDrops = [];
  let rs = 19; const rr = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < (small ? 26 : 38); k++) {
    const x = (rr() * 2 - 1) * 2.35, y = -rr() * 5.2, z = (rr() * 2 - 1) * 1.15;
    rainDrops.push(new THREE.CapsuleGeometry(0.036, 0.46, 2, 5).rotateZ(-0.14).translate(x, y, z));
  }
  const rainCurtain = mergeGeometries(rainDrops);

  // 눈송이: 네모난 점(Points) 대신 동글동글한 입체 눈송이 묶음
  const flakes = [];
  for (let k = 0; k < (small ? 52 : 76); k++) {
    const x = (k * 0.618034 % 1 * 2 - 1) * 2.35, y = -(k + rr()) / (small ? 52 : 76) * SNOW_H, z = (rr() * 2 - 1) * 1.15, r = 0.09 + rr() * 0.08;
    const g = new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), n = g.attributes.position.count;
    g.setAttribute('flake', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [x, y, z][i % 3]), 3)); flakes.push(g);
  }
  const snowCurtain = mergeGeometries(flakes);

  // 통통한 초승달
  const moonShape = new THREE.Shape();
  moonShape.absarc(0, 0, 1.45, 0.78, 5.5, false);
  moonShape.absarc(0.56, 0.02, 1.14, 5.18, 1.1, true);
  const moonIcon = new THREE.ExtrudeGeometry(moonShape, {
    depth: 0.28, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.14, bevelSegments: 4, curveSegments: 32,
  }).center();

  return {
    terrace, stepStone, scarecrow, mailbox, muscatCrate, harvestCrate,
    beehive, snowman, xmasTree, duck, duckling,
    sunIcon, cloudIcon, miniCloud, rainCurtain, snowCurtain, moonIcon, starIcon,
  };
}

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

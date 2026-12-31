// 구리 굴뚝이 달린 하늘색 클래식 픽업트럭. 앞이 -z, 원점은 바퀴가 닿는 바닥
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BED } from './sim.js';
import { buildCub } from './cub.js';
import { CUT, NEW_BODIES, SIX_AXLES, SIX_TAIL } from './newcars.js';
import { FLAMES, LIFT, MONSTER_AXLES, MONSTER_R, MONSTER_SCALE, MONSTER_TAIL, MONSTER_WIDE, MONSTER_X, monsterWheel } from './monster.js';
import { hoodBadge, TRACTOR, TRACTOR_TAIL, tractorWheel } from './bigtractor.js';
import { buildMole } from './mole.js';
import { loft } from './loft.js';
import { mergeParts } from './merge.js';
import { STAGE } from './track.js';
import { CARGO_R } from './stages.js';
import { buildVeg, sole, settle, strawBed, STRAW } from './veggies.js';

// 골이 진 호박: 화물, 밭의 호박, 호박 집이 함께 쓴다
export function pumpkinGeometry(r, ribs = 10, seg = 60, rings = 28) {
  const g = new THREE.SphereGeometry(r, seg, rings), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = Math.hypot(x, z) / r, k = 1 - 0.13 * h * (1 - Math.abs(Math.cos(Math.atan2(z, x) * ribs / 2)) ** 0.6);
    p.setXYZ(i, x * k, (y * 0.78 - Math.sign(y) * 0.16 * r * Math.exp(-h * h * 9)), z * k);
  }
  g.computeVertexNormals(); return g;
}

// 꿀송이농장 로고 원본 (docs/꿀송이로고모음에서 잘라 옴)
const [OLD, NEW, WIDE, OLD_WIDE] = await Promise.all(['old', 'new', 'wide', 'old-wide'].map(async n => { const im = new Image(); im.src = `${import.meta.env.BASE_URL}logo/${n}.webp`; await im.decode(); return im; }));
function decal(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  // 깊이를 쓰면 투명한 테두리가 음영 효과(post.js)에 턱으로 잡혀, 흔들릴 때 로고 둘레가 깜빡인다
  return new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
}

// 탄소 섬유 무늬: 가까이에서만 보이는 촘촘한 격자
const CARBON = `vec2 cw = vec2(vL.z + vL.x, vL.y * 1.2 + vL.x) * 42.; float cf = clamp(1.3 - 1.6 * max(fwidth(cw.x), fwidth(cw.y)), 0., 1.) * (1. - mudK);
    diffuseColor.rgb *= 1. + cf * (mod(floor(cw.x) + floor(cw.y), 2.) * 1.3 - .35);`;

// 차마다 다른 타이어 자국 [무늬 번호(traces.js), 1칸에 들어가는 무늬 수, 눌리는 세기]. 험로 타이어를 달면 큰 블록으로 바뀐다
const TREADS = { cub: [0, 9, 0.9], mini: [1, 9, 0.8], classic: [2, 7, 1], trail: [3, 7, 1.05], prism: [5, 7, 0.95], bigboy: [4, 6, 1.15], hiker: [9, 5.5, 1.1], porter: [1, 6, 1.15], six: [8, 6, 1.25], tractor: [6, 3.4, 1.4], monster: [7, 3.2, 1.35] };
// 장난감 칠: 모서리가 닳아 드러난 쇠, 그 둘레의 밑칠, 윗면에 앉은 먼지와 티끌
const TOY = `
          float toyCurve = length(fwidth(vNormal)) / max(length(fwidth(vL)), 1e-5), toyEdge = smoothstep(7., 20., toyCurve), toyScuff = n3(vL*8.)*.55 + n3(vL*27.)*.45;
          float bareK = toyEdge * smoothstep(.50,.56, toyScuff) * (1.-mudK), toyPrimer = toyEdge * smoothstep(.44,.50, toyScuff) * (1.-mudK);
          float toyUp = smoothstep(.35,.95, normalize(cross(dFdx(vL), dFdy(vL))).y), dustK = clamp(toyUp*(.16+.42*smoothstep(.4,.75,n3(vL*4.))) + .75*smoothstep(.84,.90,n3(vL*62.))*(.35+toyUp), 0., .8) * (1.-uWet);
          diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(.42,.40,.36), toyPrimer*.7), vec3(.50,.49,.47), bareK); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.40,.32,.23), dustK);`;
export function buildPickup(scene, look = { car: 'classic', color: 0x74b3c6, opts: [], wall: BED.wall }, K = 1, closeUp = false, toy = false) {
  const six = look.car === 'six', monster = look.car === 'monster', farm = look.car === 'tractor', back = six ? SIX_TAIL : monster ? MONSTER_TAIL : farm ? TRACTOR_TAIL : 0, lift = monster ? LIFT : 0, cub = look.car === 'cub', mini = look.car === 'mini', has = id => look.opts.includes(id);
  const fresh = NEW_BODIES[look.car], own = cub || !!fresh; // own: 차체를 따로 짓는 차. fresh: 새 차
  const root = new THREE.Group(); root.rotation.order = 'YXZ'; scene.add(root);
  const hull = new THREE.Group(); hull.position.y = lift; root.add(hull); // 바퀴를 뺀 차체. 몬스터트럭은 통째로 떠 있다
  const big = six ? 1.07 : monster ? MONSTER_SCALE : farm ? 1.04 : 1, size = (cub ? 0.8 : mini ? 0.9 : big) * K, load = (cub ? 0.78 : mini ? 0.9 : big) * K; root.scale.set((cub ? 0.74 : mini ? 0.86 : big) * K, size, size); // 싼 차일수록 작고 홀쭉하게. 물리는 그대로
  const uMud = { value: 0 }, uWet = { value: 0 }, uInv = { value: new THREE.Matrix4() };
  // 아래쪽부터 진흙이 튀고, 물에 젖으면 번들거리는 칠
  const paint = (color, o = {}, wheel = false, extra = '') => {
    const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, metalness: 0.15, clearcoat: 0.5, clearcoatRoughness: 0.3, ...o });
    m.onBeforeCompile = sh => {
      sh.uniforms.uMud = uMud; sh.uniforms.uWet = uWet; sh.uniforms.uInv = uInv;
      sh.vertexShader = 'uniform mat4 uInv; varying vec3 vL;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vL = ${wheel ? 'position' : '(uInv*modelMatrix*vec4(position,1.)).xyz'};`);
      sh.fragmentShader = `uniform float uMud, uWet; varying vec3 vL;
        float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5); }
        float rr(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
        float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
        ` + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float spl = n3(vL*7.)*.5 + n3(vL*19.)*.35 + n3(vL*47.)*.15;
          float mudK = smoothstep(.0,.12, spl - .62 + (${fresh ? '.75*uMud' : '.25+.75*uMud'})*(.42 - vL.y*.55) - ${fresh ? '.2' : '.07'}*(1.-uMud)); // 새 차는 달리기 전에는 깨끗하다
          diffuseColor.rgb = mix(diffuseColor.rgb*(.86+.2*spl), vec3(.13,.075,.04), mudK*.92) * (1.-.2*uWet);
          ${extra}${toy && !wheel ? TOY : ''}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(mix(roughnessFactor,.9,mudK), .15, uWet*.7);' + (toy && !wheel ? ' roughnessFactor = mix(mix(roughnessFactor + .22*toyUp, .34, bareK), .95, dustK);' : ''));
      if (toy && !wheel) sh.fragmentShader = sh.fragmentShader
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, .9, bareK);')
        .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
          vec3 peel = vec3(n3(vL*21.), n3(vL*21.+9.), n3(vL*21.+23.)) - .5; normal = normalize(normal + peel*.09); clearcoatNormal = normalize(clearcoatNormal + peel*.07); // 두껍게 뿌린 칠의 잔물결`)
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularF90 *= 1.-.8*toyUp; material.clearcoat *= (1.-.75*toyUp)*(1.-bareK)*(1.-dustK)*(1.-mudK);');
    };
    m.customProgramCacheKey = () => 'paint' + wheel + extra + !!fresh + toy;
    return m;
  };
  const BLUE = look.color, stripe = mini ? 'vec3(.95,.9,.78)' : 'vec3(.88,.76,.52)', body = `if (abs(vL.y-.93)<.016) diffuseColor.rgb = mix(diffuseColor.rgb, ${stripe}, 1.-mudK*.8);`; // 허리 줄
  // 유리창은 곡면 차체를 셰이더에서 둥글게 파낸다
  const windows = `float wd, wy = vL.y-1.31;
    if (abs(vL.x)>.46) { float a = -.455+(vL.y-1.05)*.37+.11, b = .24; wd = rr(vec2((vL.z-(a+b)*.5)/(b-a)*.56, wy), vec2(.28,.15), .05); }
    else wd = vL.z<0. ? rr(vec2(vL.x,wy), vec2(.41-wy*.1,.15), .06) : rr(vec2(vL.x,wy), vec2(.32,.12), .05);
    if (wd<0.) discard; if (wd<.016) diffuseColor.rgb = vec3(.03);`;
  const blue = paint(BLUE, { clearcoat: 1, clearcoatRoughness: 0.12 }), coach = paint(BLUE, { clearcoat: 1, clearcoatRoughness: 0.12 }, false, body);
  const fenderMat = paint(BLUE, { clearcoat: 1, clearcoatRoughness: 0.12, side: THREE.DoubleSide }), roofColor = mini ? look.color : 0xf3e4c2, cream = paint(roofColor, { clearcoat: 0.9 }), topMat = paint(roofColor, { clearcoat: 0.9, side: THREE.DoubleSide }, false, windows);
  const dark = new THREE.MeshStandardMaterial({ color: 0x24211f, roughness: 0.85 }), chrome = new THREE.MeshStandardMaterial({ color: 0xe9e6e0, metalness: 1, roughness: 0.16 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xc8693a, metalness: 0.95, roughness: 0.26 }), brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.95, roughness: 0.28 });
  const wood = new THREE.MeshStandardMaterial({ color: 0xa9774a, roughness: 0.75 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xcfe6ea, roughness: 0.04, transparent: true, opacity: 0.16, depthWrite: false });
  const tail = new THREE.MeshStandardMaterial({ color: 0x7a1408, emissive: 0xff2a10, emissiveIntensity: 0.6 }), head = new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0xffd890, emissiveIntensity: 1.6 });
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = hull) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const box = (w, h, d, r = 0.05) => !closeUp && r <= 0.007 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, closeUp ? 4 : 1, r);
  const pipe = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), closeUp ? 40 : r < 0.02 ? 8 : 20, r, closeUp ? 12 : r < 0.02 ? 6 : 8);
  const bodyLoft = (sec, alongZ) => loft(sec, alongZ, closeUp ? 8 : 4, closeUp ? 96 : 48);

  const cap = new THREE.Group(); cap.position.set(0, 1.02, -1.2); hull.add(cap); // 보닛 장식
  if (!own) {
  // 차체: 보닛, 캐빈 아래, 캐빈 위(크림색 지붕), 유리
  add(bodyLoft(mini ? [[-0.38, 0.54, 0.45, 1.07, 8], [-0.8, 0.54, 0.45, 1.04, 8], [-1.2, 0.53, 0.46, 1.0, 8], [-1.38, 0.51, 0.48, 0.96, 7], [-1.43, 0.46, 0.53, 0.9, 6], [-1.445, 0.001, 0.7, 0.71, 2]] : [[-0.38, 0.48, 0.45, 1.08, 3.6], [-0.7, 0.44, 0.45, 1.075, 3.4], [-1.0, 0.39, 0.45, 1.05, 3.2], [-1.25, 0.34, 0.45, 1.0, 3], [-1.38, 0.3, 0.47, 0.94, 2.8], [-1.44, 0.22, 0.53, 0.85, 2.6], [-1.455, 0.001, 0.68, 0.69, 2]], true), coach);
  add(bodyLoft([[0.4, 0.5, -0.44, 0.33, 5], [0.46, 0.55, -0.47, 0.35, 5], [0.75, 0.585, -0.48, 0.36, 5], [0.98, 0.575, -0.47, 0.36, 5], [1.05, 0.55, -0.458, 0.348, 5], [1.075, 0.5, -0.42, 0.31, 5]]), coach);
  const cabinRows = o => (mini ? [[1.05, 0.56, -0.46, 0.345, 8], [1.3, 0.545, -0.39, 0.34, 8], [1.54, 0.525, -0.31, 0.335, 8], [1.6, 0.5, -0.29, 0.32, 6], [1.625, 0.4, -0.22, 0.26, 5], [1.632, 0.2, -0.08, 0.14, 3], [1.633, 0.001, 0.02, 0.03, 2]] : [[1.05, 0.545, -0.455, 0.345, 4.5], [1.3, 0.52, -0.37, 0.335, 4.5], [1.5, 0.485, -0.29, 0.32, 4.2], [1.58, 0.44, -0.25, 0.28, 3.8], [1.63, 0.33, -0.17, 0.2, 3.2], [1.65, 0.16, -0.05, 0.1, 2.6], [1.653, 0.001, 0.02, 0.03, 2]]).map(([y, w, a, b, n]) => [y - o * 0.3, Math.max(0.001, w - o), a + o, b - o, n]);
  add(bodyLoft(cabinRows(0)), topMat).castShadow = false;
  add(closeUp ? loft(cabinRows(0.014)) : loft(cabinRows(0.014).slice(0, 4), false, 2, 32), glass).castShadow = false;
  add(box(0.6, 0.03, 0.3, 0.012), cream, 0, 1.56, 0.02);
  }
  if (!monster && !farm) add(closeUp ? box(0.7, 0.16, 2.9 + back, 0.05) : new THREE.BoxGeometry(0.7, 0.16, 2.9 + back), dark, 0, 0.42, 0.1 + back / 2);
  for (const z of monster || farm ? [] : six ? SIX_AXLES : [-0.95, 0.98]) add(new THREE.CylinderGeometry(0.05, 0.05, 1.2, closeUp ? 12 : 8, 1, !closeUp).rotateZ(Math.PI / 2), dark, 0, 0.36, z);

  // 앞모습: 그릴, 범퍼, 떡잎 장식
  if (own) {
    const { hl, y, z } = BED, body = paint(look.color, { clearcoat: 1, clearcoatRoughness: 0.12 }, false, six ? CARBON : monster ? FLAMES : '');
    (fresh ?? buildCub)({ add, box, body, roof: body, dark, chrome, glass, head, tail, wall: look.wall, hw: BED.hw, hl, y, z, toy });
  } else if (mini) {
    add(box(0.98, 0.24, 0.06, 0.03), dark, 0, 0.74, -1.43);
    for (let i = 0; i < 3; i++) add(box(0.5, 0.018, 0.02, 0.006), chrome, 0, 0.68 + i * 0.06, -1.465);
    for (const s of [-1, 1]) {
      add(closeUp ? new THREE.SphereGeometry(0.095, 24, 16) : new THREE.SphereGeometry(0.095, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2), head, s * 0.37, 0.74, -1.455).scale.z = 0.4; add(new THREE.TorusGeometry(0.102, 0.018, closeUp ? 10 : 6, closeUp ? 32 : 20), chrome, s * 0.37, 0.74, -1.47);
      add(box(0.1, 0.07, 0.03, 0.012), new THREE.MeshStandardMaterial({ color: 0xff9a1f, emissive: 0xb85a00 }), s * 0.45, 0.56, -1.455);
    }
    add(box(1.36, 0.13, 0.14, 0.05), dark, 0, 0.42, -1.53); add(box(1.36, 0.11, 0.12, 0.045), dark, 0, 0.42, 1.73);
    for (const s of [-1, 1]) for (const bz of [-1.43, 1.62]) add(box(0.09, 0.07, 0.24, 0.015), dark, s * 0.36, 0.43, bz); // 범퍼를 차틀에 잇는 받침
  } else {
  add(box(0.5, 0.34, 0.1, 0.05), chrome, 0, 0.69, -1.425); add(box(0.44, 0.28, 0.1, 0.04), dark, 0, 0.69, -1.44);
  for (let i = 0; i < 4; i++) add(box(0.45, 0.028, 0.05, 0.012), chrome, 0, 0.6 + i * 0.06, -1.49);
  const bumper = (z, d, y) => add(pipe([[-0.8, y, z - d * 0.22], [-0.66, y, z], [0, y, z + d * 0.06], [0.66, y, z], [0.8, y, z - d * 0.22]], 0.055), chrome);
  bumper(-1.6, -1, 0.42); bumper(1.84, 1, 0.42);
  for (const s of [-1, 1]) for (const bz of [-1.46, 1.69]) add(box(0.07, 0.06, 0.34, 0.015), dark, s * 0.3, 0.42, bz); // 범퍼 받침
  for (const s of [-1, 1]) { add(box(0.07, 0.17, 0.07, 0.03), chrome, s * 0.3, 0.44, -1.66); add(box(0.07, 0.17, 0.07, 0.03), chrome, s * 0.3, 0.44, 1.9); }
  }
  if (!own) {
  add(new THREE.CylinderGeometry(0.035, 0.05, 0.05, closeUp ? 16 : 10, 1, !closeUp), brass, 0, 0, 0, cap);
  for (const s of [-1, 1]) { const l = add(new THREE.SphereGeometry(0.06, closeUp ? 16 : 8, closeUp ? 12 : 6), brass, s * 0.05, 0.075, 0, cap); l.scale.set(1.1, 0.35, 0.6); l.rotation.z = s * 0.6; }
  }

  // 흙받이: 바퀴 위를 감싸는 곡면. 안쪽은 차체까지, 뒤쪽은 발판까지 흘러내린다
  const fender = (side, inner, back) => {
    const pos = [], idx = [], A = closeUp ? 40 : 22, B = closeUp ? 18 : 14;
    for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) {
      const a = -0.12 + i / A * (Math.PI + 0.24), b = j / B * Math.PI, c = Math.cos(b), r = 0.4 + 0.115 * Math.sin(b) ** 0.6, cz = -Math.cos(a);
      pos.push(side * (c > 0 ? c * 0.17 : c * inner), Math.sin(a) * r, cz * r * (cz > 0 ? back : 1.06));
    }
    for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const p = i * (B + 1) + j, q = p + B + 1; idx.push(...(side > 0 ? [p, p + 1, q, q, p + 1, q + 1] : [p, q, p + 1, q, q + 1, p + 1])); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const { hw, hl, y, z } = BED, { wall } = look, deep = look.car === 'porter' ? CUT - 0.015 : 0, seat = deep && 0.1 - CUT; // deep: 짐칸이 앞으로 늘어난 길이. seat: 운전석을 앞으로 옮긴 거리
  // 꼬마 픽업의 흙받이는 각진 아치와 평평한 옆판
  const arch = new THREE.CylinderGeometry(0.42, 0.42, 0.26, 3, 1, true, 0, Math.PI).rotateZ(Math.PI / 2);
  const trim = new THREE.TorusGeometry(0.42, 0.024, 6, 3, Math.PI).rotateY(Math.PI / 2);
  if (!own) for (const s of [-1, 1]) {
    if (mini) {
      for (const [x, wz] of [[0.64, -0.95], [0.7, 0.98]]) { add(arch, fenderMat, s * x, 0.32, wz); add(trim, dark, s * (x + 0.13), 0.32, wz); }
      add(box(0.1, 0.24, 1.0, 0.03), coach, s * 0.62, 0.46, 0.02);
    } else {
      add(fender(s, 0.32, 1.25), fenderMat, s * 0.64, 0.36, -0.95); add(fender(s, 0.14, 1.12), fenderMat, s * 0.7, 0.36, 0.98);
      add(box(0.24, 0.06, 0.92, 0.025), dark, s * 0.66, 0.34, 0.02); add(box(0.02, 0.04, 0.9, 0.008), chrome, s * 0.785, 0.345, 0.02);
    }
    // 전조등, 문손잡이, 거울, 후미등
    if (!mini) {
    add(new THREE.SphereGeometry(0.125, closeUp ? 28 : 16, closeUp ? 20 : 12), blue, s * 0.53, 0.86, -1.22).scale.z = 1.5;
    add(closeUp ? new THREE.SphereGeometry(0.1, 24, 16) : new THREE.SphereGeometry(0.1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2), head, s * 0.53, 0.86, -1.355).scale.z = 0.55; add(new THREE.TorusGeometry(0.108, 0.02, closeUp ? 10 : 6, closeUp ? 32 : 20), chrome, s * 0.53, 0.86, -1.345);
    }
    add(box(0.03, 0.03, 0.13, 0.012), chrome, s * 0.592, 0.985, 0.14);
    add(pipe([[s * (mini ? 0.55 : 0.44), 1.04, -0.34], [s * 0.66, 1.12, -0.4], [s * 0.7, 1.2, -0.4]], 0.01), chrome); add(new THREE.SphereGeometry(0.075, closeUp ? 20 : 16, closeUp ? 14 : 12), chrome, s * 0.7, 1.24, -0.4).scale.z = 0.35;
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.05, closeUp ? 20 : 12).rotateX(Math.PI / 2), tail, s * 0.7, 0.62, 1.555); add(new THREE.TorusGeometry(0.062, 0.014, closeUp ? 8 : 5, closeUp ? 24 : 14), chrome, s * 0.7, 0.62, 1.58);
    add(box(0.18, 0.045, 0.045, 0.012), dark, s * 0.62, 0.62, 1.55); // 후미등을 짐칸 옆판에 잇는 받침
  }

  // 짐칸: BED 치수와 일치
  add(closeUp ? box(hw * 2 + 0.1, 0.08, hl * 2 + 0.1, 0.02) : new THREE.BoxGeometry(hw * 2 + 0.1, 0.08, hl * 2 + 0.1), dark, 0, y - 0.07, z);
  const plankMat = six || farm ? new THREE.MeshStandardMaterial({ color: 0xf4b51c, roughness: 0.45 }) : look.car === 'prism' ? new THREE.MeshStandardMaterial({ color: 0x59636c, metalness: 0.4, roughness: 0.5 }) : wood;
  for (let i = 0; i < 6; i++) add(closeUp ? box(hw / 3 - 0.012, 0.04, hl * 2 + deep, 0.008) : new THREE.BoxGeometry(hw / 3 - 0.012, 0.04, hl * 2 + deep), plankMat, (i - 2.5) * hw / 3, y - 0.02, z - deep / 2);
  const lip = new THREE.CylinderGeometry(0.035, 0.035, 1, closeUp ? 14 : 8, 1, !closeUp), top = wall - 0.07;
  if (!own) for (const s of [-1, 1]) {
    add(box(0.05, top + 0.12, hl * 2 + 0.12, 0.02), blue, s * (hw + 0.03), y + top / 2 - 0.06, z);
    const l = add(lip, blue, s * (hw + 0.04), y + top, z); l.rotation.x = Math.PI / 2; l.scale.y = hl * 2 + 0.14;
    add(box(0.045, 0.05, hl * 2 + 0.06, 0.015), wood, s * (hw + 0.035), y + wall - 0.005, z);
    add(box(0.09, top + 0.14, 0.09, 0.025), blue, s * (hw + 0.04), y + top / 2 - 0.05, z + hl + 0.05);
    add(box(hw * 2 + 0.06, top + 0.1, 0.05, 0.02), blue, 0, y + top / 2 - 0.05, z + s * (hl + 0.03));
    const e = add(lip, blue, 0, y + top, z + s * (hl + 0.03)); e.rotation.z = Math.PI / 2; e.scale.y = hw * 2;
  }
  // 문에는 둥근 심볼(첫 차는 옛것), 뒷문에는 같은 모양의 가로형 로고
  const badge = decal(512, 512, g => g.drawImage(cub ? OLD : NEW, 0, 0, 512, 512));
  const { r, g: green, b: blue_ } = new THREE.Color(look.color), pale = 0.21 * r + 0.72 * green + 0.07 * blue_ > 0.35; // 밝은 차에는 초록 글씨
  const wide = decal(1152, 384, g => {
    // 선이 가늘어서 겹쳐 그려 굵히고, 차 색에 맞춰 칠한다
    for (let i = 0; i < 9; i++) g.drawImage(cub ? OLD_WIDE : WIDE, i % 3 * 2 - 2, Math.floor(i / 3) * 2 - 2, 1152, 384);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = pale ? '#24451f' : '#fff6de'; g.fillRect(0, 0, 1152, 384);
  });
  // 포터는 가로 후미등 위로, 은빛 차는 라이트바 아래로 피한다
  const [wideW, wideY] = look.car === 'porter' ? [0.78, 0.19] : six ? [0.8, 0.2] : monster ? [0.84, 0.17] : farm ? [0.72, 0.2] : look.car === 'prism' ? [0.84, 0.11] : look.car === 'bigboy' ? [0.82, 0.14] : [0.93, 0.13];
  add(new THREE.PlaneGeometry(wideW, wideW / 3), wide, 0, y + wideY, z + hl + back + (own ? 0.11 : 0.058)).castShadow = false;
  // 로고 자리 [반지름, x, y, z]: 문손잡이 아래 빈 면의 가운데. 트랙터는 문이 유리라 보닛 옆에 붙인다
  const [dr, dx, dy, dz] = farm ? [0.115, 0.378, 0.925, -0.98] : monster ? [0.17, 0.752, 0.74, 0.14] : look.car === 'porter' ? [0.14, 0.752, 0.815, 0.235 - CUT] : fresh ? [0.17, 0.752, 0.745, 0] : cub ? [0.17, 0.743, 0.69, 0.05] : mini ? [0.15, 0.588, 0.747, -0.05] : [0.19, 0.588, 0.7, -0.06];
  for (const s of [-1, 1]) { const d = add(new THREE.CircleGeometry(dr, closeUp ? 48 : 24), badge, s * dx, dy, dz); d.rotation.y = s * Math.PI / 2; d.castShadow = false; }
  add(box(0.34, 0.12, 0.02, 0.01), chrome, 0, own ? 0.47 : 0.54, z + hl + back + (cub ? 0.14 : own ? 0.19 : 0.065) + (six ? 0.03 : 0));
  if (farm) add(hoodBadge(), badge).castShadow = false; // 보닛 위 로고
  if (six) add(new THREE.CircleGeometry(0.108, closeUp ? 40 : 20).rotateY(Math.PI), badge, 0, 0.893, -1.662).castShadow = false; // 그릴 가운데 농장 표지

  // 옵션 외형: 높은 난간의 덧대
  if (has('rails')) for (const s of [-1, 1]) for (const k of [-1, 0, 1]) add(box(0.04, 0.16, 0.04, 0.012), chrome, s * (hw + 0.035), y + wall - 0.07, z + k * hl);
  // 캐빈 뒤 구리 굴뚝
  const pipeZ = farm ? -0.62 : own ? 0.6 - deep : 0.42;
  if (has('boiler')) add(new THREE.CylinderGeometry(0.12, 0.12, 0.55, closeUp ? 20 : 12), copper, farm ? -0.5 : 0.44, farm ? 1.0 : 0.9, pipeZ);
  if (!farm) {
  add(new THREE.CylinderGeometry(0.038, 0.038, 1.15, closeUp ? 18 : 10, 1, !closeUp), copper, 0.44, 1.05, pipeZ); if (!own) add(box(0.05, 0.035, 0.18, 0.01), dark, 0.42, 1.0, 0.34); // 굴뚝을 캐빈 뒷벽에 잇는 받침
  add(new THREE.CylinderGeometry(0.058, 0.039, 0.1, closeUp ? 20 : 12), brass, 0.44, 1.66, pipeZ);
  add(new THREE.TorusGeometry(0.042, 0.011, closeUp ? 8 : 5, closeUp ? 20 : 12).rotateX(Math.PI / 2), brass, 0.44, 1.3, pipeZ);
  }
  // 실내: 의자와 핸들
  add(box(0.88, 0.14, 0.3, 0.05), wood, 0, 0.93, 0.1 + seat); add(box(0.84, 0.28, 0.08, 0.035), wood, 0, 1.07, 0.23 + seat); add(box(0.96, 0.1, 0.12, 0.04), blue, 0, 1.06, -0.36 + seat);
  const handle = new THREE.Group(); handle.position.set(-0.22, 1.13, -0.22 + seat); handle.rotation.x = 0.9 - Math.PI / 2; hull.add(handle);
  add(new THREE.TorusGeometry(0.12, 0.014, closeUp ? 8 : 5, closeUp ? 28 : 16), cream, 0, 0, 0, handle); add(new THREE.BoxGeometry(0.23, 0.018, 0.015), chrome, 0, 0, 0, handle);

  // 바퀴: 통통한 타이어, 크림색 휠, 크롬 캡
  const rubber = paint(0x2b2724, { roughness: 0.9, clearcoat: 0, metalness: 0 }, true), white = paint(0xe9dfca, { roughness: 0.8, clearcoat: 0 }, true);
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9cbc8, metalness: 0.7, roughness: 0.4 });
  const rim = new THREE.MeshPhysicalMaterial({ color: 0x3a3f44, metalness: 0.65, roughness: 0.32, clearcoat: 0.8 }), caliper = new THREE.MeshStandardMaterial({ color: 0xf4b51c, roughness: 0.4 });
  const tyreText = toy && decal(512, 512, g => { // 고리 모양에 둥글게 두른 글자
    g.translate(256, 256); g.font = '900 44px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    [...'KKULSONG FARM • 1:24 • '.repeat(2)].forEach((c, i, all) => { g.save(); g.rotate(i / all.length * Math.PI * 2); g.fillStyle = '#0c0b0a'; g.fillText(c, 2, -225); g.fillStyle = '#8d867c'; g.fillText(c, 0, -228); g.restore(); });
  });
  const wheel = (x, wz) => { // 1번 차는 차체 배율이 작아서, 2번 차와 같은 크기로 보이도록 바퀴 값을 키웠다
    const big = farm && (wz < 0 ? TRACTOR.front : TRACTOR.rear), r = farm ? big.r : monster ? MONSTER_R : cub ? 0.36 : mini ? 0.32 : fresh ? 0.39 : 0.36, w = has('tires') || fresh ? 0.3 : 0.23, thin = cub ? (has('tires') ? 1.1 : 0.906) : mini ? (has('tires') ? 0.95 : 0.78) : monster ? MONSTER_WIDE : farm ? big.wide : 1, side = Math.sign(x), pivot = new THREE.Group(); pivot.position.set(x, r, wz); root.add(pivot);
    const g = new THREE.Group(); g.scale.set(thin, r / 0.36, r / 0.36); pivot.add(g);
    if (farm) { tractorWheel(add, rubber, fenderMat, side, wz < 0, g, pivot, has('tires')); return { pivot, g, r }; }
    if (monster) { monsterWheel(add, rubber, side, g, has('tires')); return { pivot, g, r }; }
    const ws = closeUp ? 48 : 32, tread = [[0.2, -0.1], [0.27, -0.115], [0.32, -0.11], [0.345, -0.085], [0.35, 0], [0.345, 0.085], [0.32, 0.11], [0.27, 0.115], [0.2, 0.1]].map(p => new THREE.Vector2(...p));
    add(new THREE.LatheGeometry(tread, ws).rotateZ(Math.PI / 2), rubber, 0, 0, 0, g);
    if (toy) add(new THREE.RingGeometry(0.255, 0.325, ws).rotateY(side * Math.PI / 2), tyreText, side * 0.1165, 0, 0, g).castShadow = false; // 타이어 옆 돋을새김 글자
    if (!own) add(new THREE.TorusGeometry(0.245, 0.024, closeUp ? 8 : 5, ws).rotateY(Math.PI / 2), white, side * 0.1, 0, 0, g).scale.x = 0.8; // 백테 타이어
    if (six) { // 검은 살 바퀴. 살 사이로 노란 브레이크가 보인다
      add(new THREE.CylinderGeometry(0.262, 0.262, 0.1, closeUp ? 40 : 24).rotateZ(Math.PI / 2), dark, 0, 0, 0, g); add(new THREE.TorusGeometry(0.255, 0.017, closeUp ? 8 : 5, closeUp ? 44 : 28).rotateY(Math.PI / 2), rim, side * 0.1, 0, 0, g);
      const spokes = []; for (let i = 0; i < 7; i++) for (const k of [-0.13, 0.13]) spokes.push(new THREE.BoxGeometry(0.022, 0.2, 0.026).translate(0, 0.15, 0).rotateX(i / 7 * Math.PI * 2 + k)); spokes.push(new THREE.CylinderGeometry(0.062, 0.07, 0.04, closeUp ? 20 : 12).rotateZ(Math.PI / 2));
      add(mergeGeometries(spokes), rim, side * 0.092, 0, 0, g); add(new THREE.CylinderGeometry(0.17, 0.17, 0.02, closeUp ? 32 : 20).rotateZ(Math.PI / 2), steel, side * 0.055, 0, 0, g);
      add(box(0.035, 0.17, 0.075, 0.016), caliper, side * 0.07, 0.03, wz < 0 ? 0.15 : -0.15, pivot);
    } else add(new THREE.CylinderGeometry(0.21, 0.21, 0.17, closeUp ? 36 : 24).rotateZ(Math.PI / 2), cub ? steel : cream, 0, 0, 0, g);
    if (!six) add(new THREE.TorusGeometry(0.205, 0.014, closeUp ? 8 : 5, closeUp ? 40 : 28).rotateY(Math.PI / 2), chrome, side * 0.095, 0, 0, g);
    if (!six) add(closeUp ? new THREE.SphereGeometry(cub ? 0.075 : 0.11, 28, 18) : new THREE.SphereGeometry(cub ? 0.075 : 0.11, 16, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-side * Math.PI / 2), chrome, side * 0.08, 0, 0, g).scale.x = 0.5;
    if (cub) for (let i = 0; i < 8; i++) add(closeUp ? new THREE.SphereGeometry(0.028, 10, 8) : new THREE.SphereGeometry(0.028, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-side * Math.PI / 2), dark, side * 0.085, Math.cos(i * Math.PI / 4) * 0.135, Math.sin(i * Math.PI / 4) * 0.135, g).scale.x = 0.3;
    const nLug = closeUp ? 44 : 32, lugs = [];
    for (let i = 0; i < nLug; i++) {
      const b = new THREE.BoxGeometry(w * 0.4, has('tires') ? 0.06 : 0.025, has('tires') ? 0.045 : 0.026).rotateY((i % 2 ? 1 : -1) * 0.4).translate((i % 2 ? 1 : -1) * 0.052, 0.35, 0).rotateX(i / nLug * Math.PI * 2);
      if (!closeUp) { const idx = b.index.array; b.setIndex([...idx.slice(0, 18), ...idx.slice(24)]); } // 타이어 속에 묻히는 바닥면 제외
      lugs.push(b);
    }
    add(mergeGeometries(lugs), rubber, 0, 0, 0, g);
    if (look.car !== 'porter' || wz < 0) return { pivot, g, r };
    // 포터는 실차처럼 뒷바퀴가 두 겹이다. 좁힌 타이어 둘을 한 축에 묶어 함께 돌린다
    const axle = new THREE.Group(), inner = g.clone(); pivot.add(axle); axle.add(g, inner);
    g.scale.x = inner.scale.x = 0.65; g.position.x = side * 0.075; inner.position.x = -side * 0.105;
    return { pivot, g: axle, r, twin: [side * 0.075, -side * 0.105] };
  };
  const pair = q => [-1, 1].map(s => wheel(s * q.x, q.z));
  const front = farm ? pair(TRACTOR.front) : monster ? [-1, 1].map(s => wheel(s * MONSTER_X, MONSTER_AXLES[0])) : [wheel(-0.64, -0.95), wheel(0.64, -0.95)], rear = farm ? pair(TRACTOR.rear) : monster ? MONSTER_AXLES.slice(1).flatMap(a => [-1, 1].map(s => wheel(s * MONSTER_X, a))) : (six ? SIX_AXLES.slice(1) : [0.98]).flatMap(a => [wheel(-0.7, a), wheel(0.7, a)]);

  // 두더지 운전사: 밀짚모자와 노란 수건
  const mole = new THREE.Group(); mole.position.set(-0.22, 0.88, 0.07 + seat); mole.scale.setScalar(0.84); hull.add(mole);
  const fur = new THREE.MeshStandardMaterial({ color: 0x8a6f5e, roughness: 0.95 }), pink = new THREE.MeshStandardMaterial({ color: 0xe39a92, roughness: 0.6 });
  const straw = new THREE.MeshStandardMaterial({ color: 0xe0b765, roughness: 0.85, side: THREE.DoubleSide }), towel = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.9 });
  const fine = closeUp && buildMole(add, mole, straw, 0xf2c230), face = fine ? fine.face : new THREE.Group();
  if (!fine) {
  add(new THREE.SphereGeometry(0.2, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.75), fur, 0, 0.16, 0, mole).scale.set(1, 1.15, 0.9);
  face.position.set(0, 0.44, -0.03); mole.add(face);
  add(new THREE.SphereGeometry(0.165, 14, 10), fur, 0, 0, 0, face);
  add(new THREE.ConeGeometry(0.085, 0.18, 10, 1, true).rotateX(-Math.PI / 2), fur, 0, -0.03, -0.19, face); add(new THREE.SphereGeometry(0.04, 8, 6), pink, 0, -0.03, -0.28, face);
  for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(0.018, 6, 4), dark, s * 0.075, 0.03, -0.145, face);
    const arm = add(new THREE.CapsuleGeometry(0.045, 0.22, 2, 6), fur, s * 0.17, 0.27, -0.12, mole); arm.rotation.set(-1.1, 0, s * 0.25);
    add(new THREE.SphereGeometry(0.055, 8, 6), pink, s * 0.14, 0.33, -0.25, mole);
  }
  add(new THREE.TorusGeometry(0.125, 0.04, 5, 14).rotateX(Math.PI / 2), towel, 0, 0.32, -0.01, mole);
  const hat = new THREE.LatheGeometry([[0.3, 0], [0.29, 0.015], [0.17, 0.045], [0.155, 0.13], [0.1, 0.17], [0.001, 0.18]].map(q => new THREE.Vector2(...q)), 20);
  add(hat, straw, 0, 0.1, 0.01, face).rotation.x = 0.08; add(new THREE.CylinderGeometry(0.172, 0.18, 0.04, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xb5382a, side: THREE.DoubleSide }), 0, 0.165, 0.01, face);
  }

  if (!closeUp) mergeParts(root); // 주행용만. 차고의 운전사는 눈꺼풀이 따로 움직인다

  // 화물
  hull.add(strawBed({ ...BED, hl: hl + deep / 2, z: z - deep / 2 }, closeUp));
  const cargo = STAGE.cargo.map(([kind], i) => { const g = buildVeg(kind, CARGO_R[kind], closeUp); g.scale.setScalar(load); g.userData.roll.setFromEuler(new THREE.Euler(0.12 * Math.sin(i * 5), i * 2.4 + 0.5, 0.12 * Math.cos(i * 3))); scene.add(g); return g; });

  const v = new THREE.Vector3(), prev = cargo.map(() => new THREE.Vector3()), axis = new THREE.Vector3(), q = new THREE.Quaternion();
  // 땅에 닿는 바퀴 자리와 폭. 길 위의 자국이 이 값으로 찍힌다
  const [style, pitch, press] = TREADS[look.car] ?? TREADS.classic, grip = has('tires') && !farm && !monster, { x: sx, z: sz } = root.scale;
  const prints = [...front, ...rear].flatMap((w, i) => (w.twin ?? [0]).map(o => ({ lx: (w.pivot.position.x + o) * sx, lz: w.pivot.position.z * sz, half: (farm || monster ? 0.122 : 0.115) * (w.twin ? 0.65 : w.g.scale.x) * sx * (grip ? 1.1 : 1), front: i < 2, style: grip ? 4 : style, pitch: grip ? 6 : pitch, press: press * (grip ? 1.1 : 1) })));
  return {
    root, cargo, prints,
    spout: () => hull.localToWorld(v.set(farm ? 0.57 : 0.44, farm ? 2.08 : 1.75, pipeZ)).clone(),
    wheelAt: i => root.localToWorld(v.set(i ? 0.7 : -0.7, 0.05, 1.25)).clone(),
    update(m, time, braking) {
      const shake = (m.phase === 'drive' ? 0.006 : 0.002) * Math.sin(time * 42);
      root.position.set(m.x, m.y + shake, m.z); root.rotation.set(m.pitch, m.yaw, m.roll);
      for (const w of front) w.pivot.rotation.y = -m.steer * 0.38;
      handle.rotation.z = -m.steer * 1.4;
      for (const w of [...front, ...rear]) w.g.rotation.x = -m.spin / (w.r * size);
      cap.position.y = 1.02 + Math.max(0, Math.sin(time * 17)) * 0.012 * m.steam / 100;
      mole.rotation.z = -m.aR * 0.02; mole.rotation.x = m.aF * 0.012; mole.position.y = 0.88 + Math.min(0.05, m.bump * 0.03) * Math.abs(Math.sin(time * 13));
      if (fine) fine.blink(time);
      // 차고에서는 보는 사람 쪽(+z)으로 고개를 돌린다
      face.rotation.y = fine ? Math.max(-0.75, Math.min(0.75, Math.atan2(Math.sin(Math.PI - m.yaw), Math.cos(Math.PI - m.yaw)))) : -m.steer * 0.45; face.rotation.z = Math.sin(time * 1.3) * 0.05;
      tail.emissiveIntensity = braking ? 3.5 : 0.6; uMud.value = m.mud; uWet.value = m.wet;
      root.updateMatrixWorld(true); uInv.value.copy(root.matrixWorld).invert();
      m.cargo.forEach((c, i) => {
        if (c.state === 'delivered') return;
        // 늘어난 짐칸에서는 짐도 앞뒤로 고르게 벌려 놓는다. 물리는 다른 차와 같은 짐칸으로 계산한다
        const g = cargo[i], local = c.state === 'bed', roll = g.userData.roll;
        if (!local && !g.userData.out) roll.premultiply(root.quaternion); g.userData.out = !local; // 짐칸에서는 차를 기준으로, 떨어지면 땅을 기준으로 돈다
        v.set(c.x, c.y, c.z); if (local) { v.y += BED.y + lift + STRAW; v.z += BED.z + (c.z / hl - 1) * deep / 2; } else v.y -= c.r * (1 - load); // 떨어진 짐은 작아진 만큼 땅에 붙인다
        // 이동 거리만큼 굴린다
        const dx = v.x - prev[i].x, dz = v.z - prev[i].z, d = Math.hypot(dx, dz);
        if (d > 1e-5 && d < 0.5) roll.premultiply(q.setFromAxisAngle(axis.set(dz / d, 0, -dx / d), d / c.r));
        prev[i].copy(v); settle(g); v.y -= (c.r - sole(g, roll)) * (local ? 1 : load); g.quaternion.copy(roll); if (local) g.quaternion.premultiply(root.quaternion);
        g.position.copy(local ? root.localToWorld(v) : v);
      });
    },
  };
}

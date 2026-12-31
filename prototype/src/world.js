// 텃밭 풍경: 지형, 채소, 풀, 물, 장독대. 질감·스캔 식물은 Poly Haven CC0 (smallSpace에서 가져옴)
import { surface } from './snail.js';
import { cupGeometry, cupMat, nutGeometry, nutMat } from './squirrel.js';
import * as THREE from 'three';
import { leanShadows, mergeParts, tight } from './merge.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { BANK, hdGround, hdRockMat, hdRocks } from './hdground.js';
import { hdBed } from './hdwater.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { base, ground, deck, blendAt, pathX, pathDx, pathYaw, pathDist, iceAt, partsAt, gateOpen, bridgeSway, fogAt, height, canalWater, HOUSE, GOAL_S, STAGE, WATER_Y, puddleY, pools, forkK, LANE, bypassDist, fieldK, noise, ss, surfaceAt, laneScale, laneX } from './track.js';
import { tex } from './tex.js';
import { createWater } from './water.js';
import { kakiFruit } from './kaki.js';
import { grassTufts, wildflowers, ferns, CLOSE, plantMat, cabbageLeaves, deadLeaves, leeks, twigs, NEAR } from './plants.js';
import { PAD_TALL, corns, gourd, gourdFlowers, gourdLeaves, gourdStem, gourdVine } from './gourds.js';
import { duck } from './ducks.js';
import { drift as driftFog, on as foggy } from './fogbank.js';
import { farmGate, farmWood, rollingLog, timber } from './farmyard.js';
import { sign } from './movers.js';
import { giantAt } from './levee.js';
import { BUTTERFLIES, bamboo, boardMat, bridgeBoard, jarSkin, planks, rope, ropeKnot, ropeMat, slab, wingSkin } from './crafts.js';
import { LANE_L, LANE_S0, LANE_W, leafLitter, trackMap } from './traces.js';
import { pumpkinGeometry } from './pickup.js';
import { crowns, driftLeaves, RILL, RINGS, streaks } from './rain.js';
import { frog } from './frog.js';
import { VINE_SPAN, cluster, grapeMat, grapeSkin, trellis } from './grape.js';
import { ivy, ivySkin } from './ivy.js';
import { LAMP_AT, lanternGeometry, lanternHalo, lanternMat } from './lantern.js';
import { boughs, fallenLeaves, leafFall, mushrooms, sheaves, silverGrass, trunks, wither } from './autumn.js';
import { fallenNuts } from './rollers.js';
import { snowmen } from './snowman.js';
import { TREE_H, xmasTrees } from './xmastree.js';
import { frostMat, rimeShrubs, rimeTrees } from './rime.js';
import { packer } from './pack.js';
import { MIRROR, crowd, herd } from './crowd.js';
import { farCabbage, farDead, farDew, farLeeks, farStones, farTwigs, ready, thin } from './farcrops.js';
import { farFerns, farFlowers, farGrass } from './farplants.js';
import { steam } from './spa.js';
import { greenMat, snowBush, snowFir } from './snowwood.js';
import { berries, cushion, DEPTH, pileMat, snowLayer } from './winter.js';

export const uTime = { value: 0 };
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const range = (a, b) => a + (b - a) * rnd();
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
const mat4 = (x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) =>
  M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz)).clone();

const culls = [], lands = [], GRASS = { value: 48 }; // 풀이 보이는 거리. 끝에서는 작아지며 사라진다
let FAR_LOD = 30; // 1칸은 약 4cm. 이만큼(120cm) 멀면 초점이 충분히 풀려 가벼운 모양으로 바꾼다. PC는 buildWorld에서 늘린다
const CHUNK = 48; // 코스 방향(z) 구간 길이. 구간별 메시라 화면·그림자·반사 밖은 그리지 않는다
// 정해진 자리(z)에서 움직이는 큰 것: 멀리서는 면을 줄인다. 같은 모양은 한 번만 줄인다
const slimmed = new WeakMap(), distant = (root, z) => { if (TRIM) root.traverse(m => { const g = m.geometry; if (!m.isMesh || !(g.index?.count > 9000)) return; if (!slimmed.has(g)) slimmed.set(g, [g, thin(g, 0.3), thin(g, 0.1)]); lands.push({ m, b: z, geos: slimmed.get(g), at: [26, 60, Infinity] }); }); };
export function instanced(scene, geo, mat, mats, { cast = true, receive = true, tint, lod, small = false, mirror = !small, crisp = FAR_LOD, far = small ? Math.max(72, GRASS.value) : 170, steps, solid, grade } = {}) {
  if (TRIM && solid && mats.length > 3) steps = [0.4, 0.18, 0.07].map(k => thin(geo, Math.max(k, 60 / (geo.index.count / 3)))); // solid: 속이 찬 것(열매, 돌, 줄기)은 면만 줄여도 모양이 남는다
  if (TRIM && steps) return mats.length && crowd(scene, (FINE ? [geo, ...steps] : LIGHT ? [geo, steps[1], steps[1], steps[2]] : [geo, geo, steps[1], steps[2]]).map(g => g && tight(g)), mat, mats, { cast, receive, tint, mirror, far, grade }); // steps: 멀수록 가벼운 모양 셋
  const chunks = new Map(), c = new THREE.Color(); geo = tight(geo);
  // 삼각형이 적은 묶음은 나눠 봐야 드로콜만 늘어서 통째로 둔다
  const size = (geo.index?.count ?? geo.attributes.position.count) / 3 * mats.length > 20000 ? (small ? CHUNK / 2 : CHUNK) : Infinity;
  mats.forEach((x, i) => { const k = Math.floor(x.elements[14] / size); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(i); });
  for (const [k, ids] of chunks) {
    const m = new THREE.InstancedMesh(geo, mat, ids.length);
    ids.forEach((i, n) => { m.setMatrixAt(n, mats[i]); if (tint) m.setColorAt(n, tint(c, i)); });
    m.castShadow = cast; m.receiveShadow = receive; m.userData.still = true;
    m.computeBoundingSphere(); m.boundingSphere.radius += 1; // 바람에 흔들리는 폭만큼 여유
    if (!mirror) m.layers.set(1); // 작은 것은 물 반사에서 뺀다
    scene.add(m); if (size < Infinity) culls.push({ m, a: k * size, b: (k + 1) * size, far, geo, lod, crisp, cast: THRU && cast && small });
  }
}
// 바람 흔들림 + 역광에서 잎이 비치는 효과
// veins: 잎맥 무늬와 요철을 uv로 그린다
// 잎 뒤에서 비쳐 나오는 햇빛. 테마에 thru가 있으면 그림자까지 반영한 실제 햇빛 색으로 계산해 그늘진 잎은 빛나지 않는다. 잎 반대쪽 하늘빛도 조금 비친다
let THRU = 0, NIGHT = false, WET = false, RAIN = false, GALE = 0, AUTUMN = 0, MAPLE = false, KAKI = false, REAP = false, SOAK = false, IVY = false, SNOW = false; // AUTUMN: 풀과 땅이 바랜 정도
const thruLight = (old, k) => !THRU ? old : `
      reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.25,1.1,.5) * (directLight.color * saturate(dot(-geometryNormal, directLight.direction)) + .8 * getHemisphereLightIrradiance(hemisphereLights[0], -geometryNormal)) * RECIPROCAL_PI * ${(THRU * k).toFixed(3)}`;
// 세밀하게 깎은 식물(plants.js)을 심는다. 모양이 여러 개면 번갈아 쓴다
const stickMat = (field = true) => { const m = plantMat({ sway: field ? 0.012 : 0, light: thruLight('', 1), uTime, uFar: GRASS, fade: field && 'near', wet: WET, gale: GALE }); m.userData.snow = field ? 'smoothstep(-.35,.35,sUp)*.95' : 'smoothstep(.0,.45,sUp)*.95'; return m; };
const range2 = (i, a, b) => a + (b - a) * noise(i * 1.37, 8.1);
let HD = false, CLEAR = false, TRIM = false, LIGHT = false, FINE = true; export const quality = () => ({ THRU, FINE, SNOW, AUTUMN, WET }); const atlas = {}, crops = {}; // crops: 밭작물과 감나무(plots.js)에 넘기는 재질
export function plant(scene, geos, mats, sway, opts, pick = i => i % geos.length) {
  const grass = geos.grass, file = geos.file ?? 'plants'; if (!grass) atlas[file] ??= { map: tex(`${file}.webp`, true), normalMap: tex(`${file}_n.webp`) };
  const mat = plantMat({ ...(grass ? {} : atlas[file]), soft: geos.soft, sway, light: thruLight('', 1), uTime, uFar: GRASS, fade: opts.fade ?? opts.small, wet: WET, gale: GALE }); if (SNOW) mat.userData.snow = geos.snow ?? (DEPTH.k ? grass ? 'smoothstep(.3,.8,sUp)*.85' : 'smoothstep(.2,.65,sUp)*.95' : grass ? 'smoothstep(.5,.95,sUp)*.62' : 'smoothstep(.35,.8,sUp)*.80');
  geos.forEach((g, k) => { const ids = mats.map((_, i) => i).filter(i => pick(i) === k); if (ids.length) instanced(scene, g, mat, ids.map(i => mats[i]), { ...opts, lod: geos.lod && geos.lod[k % geos.lod.length], steps: geos.steps?.[k] ?? (geos.lod && Array(3).fill(geos.lod[k % geos.lod.length])), tint: opts.tint && ((c, i) => opts.tint(c, ids[i])) }); });
}
// 풀 포기 심기: 다섯 가지 풀을 섞고, 강아지풀의 솜털은 따로 그린다
export function turf(scene, tufts) {
  const geos = grassTufts(FINE), away = TRIM && farGrass(); geos.grass = true; geos.steps = away.tufts; geos.lod = FINE && grassTufts(false); if (AUTUMN || SNOW) { const k = [0.55, 0.95, 0.3, 0.75, 0.85].map(q => SNOW ? 1.15 : q * AUTUMN); wither(geos, k); if (geos.lod) wither(geos.lod, k); if (TRIM) away.tufts.forEach((list, v) => wither(list, k[v])); } const sow = (cast, list, pick) => plant(scene, list, tufts, 0.07, { cast, small: true, far: GRASS.value, tint: (k, i) => k.setHSL(0.17 + 0.07 * noise(i * 0.13, 1), 0.25, 0.72 + 0.2 * noise(i * 0.7, 5)) }, pick), kind = i => { const n = noise(i * 0.37, 7); return n < 0.4 ? 0 : n < 0.62 ? 1 : n < 0.78 ? 2 : n < 0.88 ? 3 : 4; };
    sow(FINE, geos, kind); for (const [v, h] of Object.entries(geos.hairs)) sow(false, Object.assign([h], { soft: true, steps: TRIM && [away.hairs[v]] }), i => kind(i) === +v ? 0 : -1);
}
function leafy(mat, sway, sun, veins = false, fade = false) {
  mat.customProgramCacheKey = () => `leafy${sway}${veins}${fade}`;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime; sh.uniforms.uFar = GRASS; sh.uniforms.uSun = { value: sun };
    sh.vertexShader = 'uniform float uTime, uFar;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
        float w = sin(uTime*1.6 + ip.x*.5 + ip.z*.4) + .5*sin(uTime*3.7 + ip.x*1.7);
        transformed.x += w * ${sway.toFixed(3)} * position.y * position.y;
        ${fade ? 'transformed *= smoothstep(uFar, uFar*.7, distance(cameraPosition.xz, ip.xz));' : ''}
      #endif`);
    if (veins) {
      sh.vertexShader = 'varying vec2 vL;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vL = uv;');
      sh.fragmentShader = `varying vec2 vL;
        float veinH(vec2 q){ float u=abs(q.x-.5)*2., v=q.y;
          float mid=smoothstep(.10*(1.15-v),.0,u), side=fract((v-u*.42)*8.), s1=smoothstep(.09,.0,abs(side-.5))*(1.-u*.6);
          float f=fract((u*7.+sin(v*40.)*.3)), s2=smoothstep(.12,.0,abs(f-.5))*.35; return max(mid,max(s1*.75,s2)); }
        ` + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float vf=1.-smoothstep(.015,.05,length(fwidth(vL))); float vh=veinH(vL); diffuseColor.rgb*=mix(1.,mix(.74,1.,smoothstep(0.,.25,vh)),vf); diffuseColor.rgb=mix(diffuseColor.rgb, vec3(.42,.52,.22), vh*.3*vf);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition); float hx=veinH(vL+dFdx(vL))-vh, hy=veinH(vL+dFdy(vL))-vh;
            vec3 r1=cross(py,normal), r2=cross(normal,px); float det=dot(px,r1);
            vec3 gr=sign(det)*(hx*r1+hy*r2); normal=normalize(abs(det)*normal - gr*.035*vf); }`);
    }
    sh.fragmentShader = 'uniform vec3 uSun;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${thruLight(`
      float thru = pow(max(dot(-normalize(vViewPosition), normalize((viewMatrix*vec4(uSun,0.)).xyz)), 0.), 3.);
      reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.15,1.05,.45) * (.12 + .8*thru)`, 1)};`);
  };
  return mat;
}
const isPumpkin = () => ['dusk', 'storm', 'autumn'].includes(STAGE.theme);
// 긴 코스는 같은 밀도가 되도록 개수를 늘린다
const longer = () => Math.max(1, (GOAL_S + 40) / 222);
// 길가에 흩뿌리기: 길에서 min~max 떨어진 자리, 도착 마당은 비운다
function scatter(n, min, max, s0 = -14, s1 = GOAL_S + 26, clear = 9.5) {
  const [p0, , , p1] = STAGE.pond;
  const out = [], sy = Math.sin(HOUSE.yaw), cy = Math.cos(HOUSE.yaw);
  // 도착 장면: 카메라에서 집까지 보이는 길에는 키 큰 식물을 두지 않는다 (집 기준 앞쪽 0~22)
  const blocks = (x, z) => { const dx = x - HOUSE.x, dz = z - HOUSE.z, f = dx * sy + dz * cy, r = dx * cy - dz * sy; return f > 0 && f < 23 && Math.abs(r - f * 0.3) < 6; };
  n = Math.round(n * longer());
  for (let i = 0; i < n * 3 && out.length < n; i++) {
    const s = range(s0, s1), side = rnd() < 0.5 ? -1 : 1, d = min + (max - min) * rnd() ** 1.4 + LANE * forkK(s); // 갈림길에서는 바깥으로 비킨다
    const x = pathX(s) + side * d * Math.hypot(1, pathDx(s)), z = -s, y = ground(x, z);
    if (Math.hypot(x - HOUSE.x, z - HOUSE.z) < clear || (min >= 5 && blocks(x, z)) || (s > p0 - 6 && s < p1 + 6 && y < WATER_Y + 0.05) || pools().some(p => Math.abs(s - p.s) < 5 && y < puddleY(p.s) + 0.05) || STAGE.canals.some(c => s > c.a - (c.jump ? 5.5 : 0.5) && s < c.b + 0.5 && (!c.jump || d < 15))) continue;
    if (d < 15 && fieldK(s) > 0.1) continue; // 밭에는 심은 것만 둔다
    const by = Math.abs(bypassDist(x, s)); if (by < min) continue; // 도는 길도 비운다
    out.push({ x, y, z, d: Math.min(d, by), s });
  }
  return out;
}

export async function buildWorld(scene, camera, sun, theme, low, touch, hd, trim) { // hd: 스캔한 흙길과 돌(ground), 맑은 물 시험판(water). trim: 포기마다 거리별로 깎은 모양을 쓴다
  HD = hd?.has('ground') && { rocks: await hdRocks().catch(() => null) }; CLEAR = !!hd?.has('water'); TRIM = !!trim; LIGHT = low; if (TRIM) await ready;
  THRU = theme.thru ?? 0; NIGHT = THRU > 0 && !!(theme.star || theme.dark); RAIN = THRU > 0 && !!theme.rain; WET = RAIN || THRU > 0 && !!theme.dew; GALE = theme.gale ?? 0; AUTUMN = THRU > 0 && theme.autumn ? theme.dry ?? 1 : 0; SNOW = THRU > 0 && !!theme.snow; DEPTH.k = SNOW ? theme.deep ?? 0 : 0; MAPLE = !!theme.maple; KAKI = !!theme.kaki; REAP = !!theme.reap; SOAK = !!theme.bow; IVY = !!theme.ivy; FINE = !low && !touch;
  if (low || touch) GRASS.value = low ? 26 : 34; else { GRASS.value = 120; FAR_LOD = 48; } /* PC: 풀이 자라나고 모양이 바뀌는 곳을 멀리 밀어 눈에 띄지 않게 한다 */ CLOSE.z = touch ? 11 : 0;
  terrain(scene);
  const water = createWater(scene, camera, uTime, sun, theme, low, touch, CLEAR, SNOW && { ...tracks, treadable, glsl: `vec2 tk = vec2(vLane.x/${LANE_W.toFixed(1)}+.5, (vLane.y-(${LANE_S0.toFixed(1)}))/${LANE_L.toFixed(1)}); float print = abs(tk.x-.5) < .495 && tk.y > .002 ? smoothstep(.03,.18,.5-texture2D(tTrack,tk).r)*smoothstep(24.,9.,dc) : 0.;` }), [p0, , , p1] = STAGE.pond, mid = (p0 + p1) / 2;
  water.add(pathX(mid), -mid, WATER_Y, 26, p1 - p0 + 10);
  for (const p of pools()) water.add(pathX(p.s) + p.off * Math.hypot(1, pathDx(p.s)), -p.s, puddleY(p.s), p.off ? 4.6 : 9, 9, low || touch, 0.2, false); // 겨울에도 얼지 않는 온천. // 휴대폰은 큰 웅덩이만 거울 반사
  for (const [a, b] of STAGE.bogs ?? []) if (THRU) water.mire(a, b); else for (let s = a + 3; s < b; s += 6) water.add(pathX(s), -s, base(s) - 0.17, 5.4, 6, true); // 진창: 움푹한 곳마다 흙탕물이 고인다 (반사 없는 물)
  for (const c of STAGE.canals) { const m = (c.a + c.b) / 2; water.add(pathX(m), -m, canalWater(c), 72, c.b - c.a - 0.6, low || touch, c.levee ? 0.45 : 0.2, STAGE.frozen, THRU && c.levee && !STAGE.frozen); } // 넓은 논물은 햇빛에 하얗게 번쩍이지 않게
  const bridgeTick = bridges(scene), hazardTick = farmHazards(scene);
  hazardTick(0, 0);
  (isPumpkin() ? pumpkinField : vegetables)(scene, sun);
  if (THRU && (STAGE.fields?.length || STAGE.movers?.some(o => o.kind === 'persimmon'))) { // 밭작물과 감나무: 심는 일은 plots.js가 한다
    const skin = (file, fade = 'near') => { atlas[file] ??= { map: tex(`${file}.webp`, true), normalMap: tex(`${file}_n.webp`) }; return plantMat({ ...atlas[file], sway: 0.012, light: thruLight('', 1), uTime, uFar: GRASS, fade, wet: WET, gale: GALE }); };
    Object.assign(crops, { on: true, fine: FINE, cabbage: skin('veg'), radish: skin('crop'), leafMat: skin('crop', false), bark: new THREE.MeshStandardMaterial({ map: tex('kaki.webp', true), normalMap: tex('kaki_n.webp'), vertexColors: true, roughness: 0.94, side: THREE.DoubleSide }),
      twig: SNOW && stickMat(), fruitMat: kakiMat(), leek: leek(new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.45, clearcoat: 0.1, clearcoatRoughness: 0.35 }), sun, true), soil: new THREE.MeshStandardMaterial({ map: tex('forest_ground_06_Diffuse.webp', true), normalMap: tex('forest_ground_06_nor_gl.webp'), color: new THREE.Color(1.15, 0.9, 0.67), roughness: 0.95 }) });
  }
  smallPlants(scene, sun, low || touch ? 1 : 1.7); litter(scene, theme.autumn ? 3.2 : DEPTH.k ? 0.3 : 1); if (AUTUMN) (theme.oak ? oakGrove : chestnutGrove)(scene); else if (theme.oak) oaks(scene); if (!theme.snow) flowers(scene, sun); else if (SNOW) winterPlants(scene, theme.snowman); if (theme.dark) merry(scene, !low); if (DEPTH.k) snowWoods(scene);
  await scans(scene, sun);
  if (WET) scene.traverse(o => { const m = o.material; if (o.isMesh && m?.isMeshStandardMaterial && !m.userData.dry && m.roughness > 0.45 && !m.transparent) { m.userData.dry = true; m.roughness = Math.max(0.62, m.roughness * 0.7); m.color.multiplyScalar(RAIN ? 0.84 : 0.92); } }); // 비에 젖으면 짙어지고 번들거린다
  if (THRU && theme.vineyard) vineyard(scene); if (SNOW && STAGE.frozen) hotSprings(scene, theme);
  const lamps = THRU && theme.lantern && lanterns(scene, theme);
  const home = house(scene, theme.blizzard ? 0.55 : 0); if (theme.snow) snowCover(scene);
  leanShadows(scene, culls.map(c => c.lod).filter(Boolean));
  const sky = air(scene, theme), rain = theme.rain ? (RAIN ? downpour(scene) : rainfall(scene)) : theme.dark ? snowglow(scene) : theme.snow ? snowfall(scene, theme.blizzard) : null, drift = WET && !RAIN ? afloat(scene) : AUTUMN && falling(scene); if (lamps) { const tick = sky.tick; sky.tick = t => { tick(t); lamps(t, camera.position.z); }; }
  const pack = packer(camera), cull = z => { let seen = 0; for (const c of culls) { c.m.visible = c.a - z < 20 && z - c.b < c.far; const soft = z - c.b > FAR_LOD; if (c.lod) c.m.geometry = z - c.b > c.crisp ? c.lod : c.geo; if (c.cast) c.m.castShadow = !soft; seen = (seen * 31 + (c.m.visible ? 1 : 0) + (soft ? 2 : 0) + (z - c.b > c.crisp ? 4 : 0)) | 0; } pack(culls); for (const l of lands) { const d = z - l.b; if (l.reach) l.m.visible = l.a - z < 20 && d < l.reach; l.m.geometry = l.geos[l.at.findIndex(q => d < q)]; } return TRIM ? seen * 31 + herd(camera, sun) | 0 : seen; }; // 지나온 곳과 너무 먼 곳은 그리지 않는다
  return { crops: crops.on && crops, distant, water, cull, house: home, tracks, leaves: litterBox, farmTick(t, z) { bridgeTick(t); hazardTick(t, z); }, air: rain ? { tick: (t, gust, z) => { sky.tick(t); rain.value = gust; rain.tick?.(t, z); } } : drift ? { tick: (t, _, z) => { sky.tick(t); drift(t, z); } } : sky };
}

// 널다리: 상판 널, 받침 들보, 대나무 말뚝과 새끼줄
function bridges(scene) {
  if (!STAGE.canals.length) return () => {};
  const uSwing = { value: 0 }, slung = [], pillars = [], boards = [], moving = [], poles = [], ropes = [], beams = [], knots = [], lines = [], up = new THREE.Vector3(0, 1, 0);
  const point = (s, side, dy = 0) => { const n = Math.hypot(1, pathDx(s)), x = pathX(s) + side / n, z = -s + side * pathDx(s) / n; return new THREE.Vector3(x, (deck(x, z, 0.6) ?? ground(x, z)) + dy, z); };
  const between = (a, b, r) => { const d = b.clone().sub(a), l = d.length(); return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, d.normalize()), new THREE.Vector3(r, l, r)); };
  // 새끼줄 다리: 양 끝 기둥에 건 굵은 줄이 늘어지고, 거기서 엮어 내린 줄이 발판을 붙든다. 발판과 같은 축으로 함께 출렁인다
  const swung = (points, s0, s1, r) => {
    const g = rope(points, r, FINE), n = g.attributes.position.count, row = g.parameters.radialSegments + 1, all = g.parameters.tubularSegments, at = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const s = s0 + (s1 - s0) * Math.floor(i / row) / all, c = point(s, 0); at.set([c.x, c.y, bridgeSway(s, Math.PI / 6.8)], i * 3); }
    g.setAttribute('swing', new THREE.BufferAttribute(at, 3)); slung.push(g);
  };
  const hang = c => {
    const A = c.a - 0.7, B = c.b + 0.7, N = Math.round((B - A) / 1.1), edge = c.half + 0.16, S = i => A + (B - A) * i / N, cable = (i, side) => point(S(i), side * (edge + 0.12), 0.72 + 1.25 * Math.abs(2 * i / N - 1) ** 2.2), sill = (s, side) => point(s, side * edge, 0.03);
    for (const side of [-1, 1]) {
      for (const [s, out] of [[A, -1], [B, 1]]) { // 기둥과 뒤로 당겨 묶은 줄, 말뚝
        const top = point(s, side * (edge + 0.12), 2.12), foot = point(s, side * (edge + 0.12), -1.2), back = point(s + out * 2.6, side * (edge + 0.75)); pillars.push(between(foot, top, 0.17)); pillars.push(between(back.clone().setY(back.y - 0.5), back.clone().setY(back.y + 0.34), 0.085));
        const tie = top.clone().setY(top.y - 0.15); knots.push(mat4(tie.x, tie.y, tie.z, 0, pathYaw(s), 0, 0.17), mat4(back.x, back.y + 0.2, back.z, 0, pathYaw(s), 0, 0.085)); const mid = tie.clone().lerp(back, 0.5); mid.y -= 0.12; swung([tie, mid, back.clone().setY(back.y + 0.2)], s, s, 0.055);
      }
      for (let i = 0; i < N; i++) {
        const p = cable(i, side), q = cable(i + 1, side), e = 0.35 * (q.y - p.y), k = (a, b, t) => a.clone().lerp(b, t); swung([p, k(p, q, 0.5).setY((p.y + q.y) / 2 - 0.03), q], S(i), S(i + 1), 0.062);
        const u = sill(S(i), side), v = sill(S(i + 1), side), m = sill(S(i + 0.5), side); swung([u, m, v], S(i), S(i + 1), 0.055);
        if (i) swung([p, k(p, u, 0.5), u], S(i), S(i), 0.026); swung([p, k(p, m, 0.5), m], S(i), S(i + 0.5), 0.022); swung([q, k(q, m, 0.5), m], S(i + 1), S(i + 0.5), 0.022);
      }
    }
  };
  for (const c of STAGE.canals) {
    if (c.levee || c.jump) continue; // 논둑과 발판은 paddy.js가 그린다
    const n = Math.round((c.b - c.a + 0.6) / 0.4);
    for (let i = 0; i <= n; i++) {
      const s = c.a - 0.3 + i * 0.4, l = point(s, -c.half), q = point(s, c.half), f = point(s + 0.2, 0), k = point(s - 0.2, 0);
      const plank = mat4((l.x + q.x) / 2, (l.y + q.y) / 2 - 0.05, (l.z + q.z) / 2, Math.atan2(f.y - k.y, 0.4), pathYaw(s) + range(-0.025, 0.025), Math.atan2(q.y - l.y, 2 * c.half), 2 * c.half + range(0.1, 0.45), 0.1, 0.36);
      if (c.sway) moving.push({ s, plank }); else boards.push(plank);
    }
    if (THRU && c.sway) { hang(c); continue; }
    for (const side of [-1, 1]) {
      let prev = null, pb = null;
      for (let s = c.a - 0.5; s <= c.b + 0.6; s += (c.b - c.a + 1) / Math.round((c.b - c.a + 1) / 1.9)) {
        const foot = point(s, side * (c.half + 0.32), -1.6), top = point(s, side * (c.half + 0.32), 0.75); poles.push(between(foot, top, THRU ? 0.072 : 0.055));
        const knot = top.clone(); knot.y -= THRU ? 0.2 : 0.12; if (THRU) knots.push(mat4(knot.x, knot.y, knot.z, 0, pathYaw(s) + (side > 0 ? 0 : Math.PI), 0, 0.072));
        if (prev) { const m = prev.clone().add(knot).multiplyScalar(0.5); m.y -= 0.16; if (THRU) lines.push(rope([prev, prev.clone().lerp(m, 0.5).setY(prev.y * 0.35 + m.y * 0.65), m, m.clone().lerp(knot, 0.5).setY(knot.y * 0.35 + m.y * 0.65), knot], 0.03, FINE)); else ropes.push(between(prev, m, 0.025), between(m, knot, 0.025)); } prev = knot;
        const bm = point(s, side * c.half * 0.6, -0.2); if (pb) beams.push(between(pb, bm, 0.1)); pb = bm;
      }
    }
  }
  if (THRU) { // 비바람에 바랜 널, 대나무 말뚝, 꼬인 새끼줄
    const twine = ropeMat(), wood = deckWood(), log = boardMat(0x6b5238), post = new THREE.CylinderGeometry(1, 1, 1, 12), white = new Float32Array(post.attributes.position.count * 3).fill(1); post.setAttribute('color', new THREE.BufferAttribute(white, 3));
    for (let v = 0; v < 3; v++) instanced(scene, bridgeBoard(v + 1, FINE), wood, boards.filter((_, i) => i % 3 === v), { solid: true, lod: FINE && bridgeBoard(v + 1, false), tint: (k, i) => k.setHSL(0.08 + 0.03 * noise(i * 1.3, v), 0.16, 0.66 + 0.30 * noise(i * 0.9 + v, 3)) });
    instanced(scene, bamboo(FINE), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), poles, { solid: true, tint: (k, i) => k.setHSL(0.11 + 0.05 * noise(i * 0.8, 1), 0.3, 0.72 + 0.2 * noise(i * 1.7, 4)) });
    instanced(scene, ropeKnot(FINE), twine, knots, { solid: true }); instanced(scene, post, log, beams);
    if (lines.length) { const m = new THREE.Mesh(mergeGeometries(lines), twine); m.castShadow = m.receiveShadow = true; m.userData.still = true; scene.add(m); }
    if (slung.length) {
      const bend = sh => { sh.uniforms.uSwing = uSwing; sh.vertexShader = 'attribute vec3 swing; uniform float uSwing;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { float a = .12*swing.z*uSwing, c = cos(a), s = sin(a); transformed.xy = swing.xy + mat2(c, s, -s, c)*(transformed.xy - swing.xy); }'); };
      const cord = twine.clone(); cord.onBeforeCompile = bend; const m = new THREE.Mesh(mergeGeometries(slung), cord); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.customDepthMaterial.onBeforeCompile = bend; scene.add(m); if (TRIM) { const pale = new THREE.Mesh(thin(m.geometry, 0.3), cord); m.layers.set(1); pale.layers.set(MIRROR); scene.add(pale); }
      instanced(scene, timber(1, 2, 2, 3, FINE), farmWood(), pillars);
    }
    if (!moving.length) return () => {};
  }
  const plank = THRU ? bridgeBoard(1, FINE) : new THREE.BoxGeometry(1, 1, 1, 6, 1, 1), rod = new THREE.CylinderGeometry(1, 1, 1, 9);
  const wood = THRU ? deckWood() : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  if (!THRU) wood.onBeforeCompile = sh => { // 나뭇결
    sh.vertexShader = 'varying vec3 vG;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vG = (instanceMatrix*vec4(position,1.)).xyz; vG.x = position.x*3.; vG.y = position.z + instanceMatrix[3].z*3.7;');
    sh.fragmentShader = 'varying vec3 vG;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n float gr = sin(vG.y*46. + sin(vG.x*2.3 + vG.y*5.)*2.2)*.5+.5; diffuseColor.rgb *= .74 + .26*gr - .3*smoothstep(.93,1.,sin(vG.y*17.+vG.x*.3));');
  };
  if (!THRU) instanced(scene, plank, wood, boards, { tint: (k, i) => k.setHSL(0.075 + 0.02 * noise(i * 1.3, 0), 0.34, 0.4 + 0.18 * noise(i * 0.9, 3)) });
  if (!THRU) instanced(scene, rod, new THREE.MeshStandardMaterial({ color: 0xa9a05a, roughness: 0.5 }), poles);
  if (!THRU) instanced(scene, rod, new THREE.MeshStandardMaterial({ color: 0xc9ab72, roughness: 1 }), ropes);
  if (!THRU) instanced(scene, rod, new THREE.MeshStandardMaterial({ color: 0x5b4028, roughness: 0.9 }), beams);
  if (!moving.length) return () => {};
  const deckMesh = new THREE.InstancedMesh(plank, wood, moving.length);
  const tilt = new THREE.Matrix4(), m = new THREE.Matrix4();
  deckMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  deckMesh.castShadow = deckMesh.receiveShadow = true;
  for (let i = 0; i < moving.length; i++) {
    deckMesh.setMatrixAt(i, moving[i].plank);
    deckMesh.setColorAt(i, THRU ? new THREE.Color().setHSL(0.08 + 0.03 * noise(i * 1.3, 2), 0.16, 0.64 + 0.32 * noise(i * 0.9, 3)) : new THREE.Color().setHSL(0.08, 0.36, 0.44 + 0.13 * noise(i, 1)));
  }
  deckMesh.computeBoundingSphere();
  scene.add(deckMesh);
  return t => {
    uSwing.value = Math.sin(t * 3.4);
    for (const [i, { s, plank }] of moving.entries()) {
      m.makeTranslation(-plank.elements[12], -plank.elements[13], -plank.elements[14]);
      m.multiply(plank).premultiply(tilt.makeRotationZ(0.12 * bridgeSway(s, t))).setPosition(plank.elements[12], plank.elements[13], plank.elements[14]);
      deckMesh.setMatrixAt(i, m);
    }
    deckMesh.instanceMatrix.needsUpdate = true;
  };

}

function farmHazards(scene) {
  if (!STAGE.hills) return () => {};
  const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.82 });
  const oak = mat(0x79512d), cut = mat(0xd49855), red = mat(0xb94931);
  const cream = mat(0xffecd3), yellow = mat(0xffca41), orange = mat(0xe88528), ink = mat(0x34251b);
  const mesh = (g, geo, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, material); m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true; g.add(m); return m;
  };
  const box = (g, w, h, d, material, x, y, z) => mesh(g, new THREE.BoxGeometry(w, h, d), material, x, y, z);
  const oval = (g, radii, material, x, y, z) => {
    const m = mesh(g, new THREE.SphereGeometry(1, 14, 10), material, x, y, z); m.scale.set(...radii); return m;
  };
  const group = (s, side = 0) => {
    const g = new THREE.Group(), n = Math.hypot(1, pathDx(s));
    const x = pathX(s) + side / n, z = -s + side * pathDx(s) / n;
    g.position.set(x, height(x, z), z); g.rotation.y = pathYaw(s); scene.add(g); return g;
  };
  const put = (s, kind, name) => { const o = sign(kind, name), g = group(s, 3.6); g.rotation.y -= 0.2; g.add(o); };
  const ducks = parent => {
    oval(parent, [0.56, 0.31, 0.32], cream, -0.08, 0.43, 0);
    oval(parent, [0.29, 0.31, 0.26], cream, 0.25, 0.73, 0);
    oval(parent, [0.22, 0.09, 0.15], orange, 0.51, 0.66, 0);
    for (const side of [-1, 1]) {
      oval(parent, [0.29, 0.14, 0.075], yellow, -0.18, 0.46, side * 0.29);
      oval(parent, [0.039, 0.044, 0.025], ink, 0.33, 0.79, side * 0.22);
      oval(parent, [0.15, 0.045, 0.09], orange, 0.04, 0.11, side * 0.13);
    }
  };
  const ticks = STAGE.farmMovers.map(o => {
    put(o.s - 10, o.kind, { gate: '농장 문', duck: '오리 가족', log: '통나무' }[o.kind]);
    if (o.kind === 'gate') {
      if (THRU) { const g = group(o.s), tick = farmGate(g, d => { const p = group(o.s, d); scene.remove(p); return g.worldToLocal(p.position.clone()); }, FINE); return t => tick(gateOpen(o, t), t); }
      const g = group(o.s);
      const arm = new THREE.Group(); g.add(arm);
      for (const side of [-1, 1]) {
        box(g, 0.34, 3.7, 0.36, oak, side * 4.65, 1.85, 0);
        for (let offset = 5.5; offset <= 9; offset += 1) {
          const post = group(o.s, side * offset);
          box(post, 0.16, 1.04, 0.18, oak, 0, 0.5, 0);
          for (const y of [0.34, 0.77]) box(post, 1.05, 0.15, 0.15, cut, 0, y, 0);
        }
      }
      for (const y of [0.38, 0.93]) box(arm, 9.3, 0.19, 0.17, red, 0, y, 0);
      for (let x = -4; x <= 4; x += 1.6) box(arm, 0.11, 0.86, 0.13, cut, x, 0.65, 0);
      return t => { arm.position.y = 2.7 * gateOpen(o, t); };
    }
    if (o.kind === 'duck') {
      if (THRU) {
        const family = [0, 1, 2, 3].map(i => { const d = duck(i > 0, FINE); scene.add(d.g); distant(d.g, -o.s); d.g.scale.setScalar(i ? 0.6 : 1); return d; }), yaw = pathYaw(o.s), sy = Math.sin(yaw), cy = Math.cos(yaw);
        return t => partsAt(o, t).forEach((p, i) => { // 새끼는 보폭이 짧아 발을 더 자주 놀린다
          const { g, walk } = family[i], gap = i ? 0.2 : 0.34, y = ground(p.x, p.z); g.visible = p.k > 0.02; if (!g.visible) return;
          g.position.set(p.x, y - 0.012, p.z); g.rotation.set(0, yaw, Math.atan2(ground(p.x + cy * gap, p.z - sy * gap) - ground(p.x - cy * gap, p.z + sy * gap), gap * 2)); walk(t * (i ? 15 : 10) + i * 1.7);
        });
      }
      const family = Array.from({ length: 4 }, () => { const bird = new THREE.Group(); scene.add(bird); ducks(bird); mergeParts(bird); return bird; });
      return t => partsAt(o, t).forEach((p, i) => {
        const bird = family[i]; bird.visible = p.k > 0.02;
        bird.position.set(p.x, ground(p.x, p.z) + 0.035 * Math.sin(t * 13 - i), p.z);
        bird.rotation.set(0, pathYaw(o.s), 0.09 * Math.sin(t * 11 - i));
        bird.scale.setScalar(i ? 0.6 : 1);
      });
    }
    const log = THRU ? rollingLog({ map: tex('bark.webp', true), normalMap: tex('bark_n.webp') }, FINE) : new THREE.Group(); scene.add(log);
    if (!THRU) mesh(log, new THREE.CylinderGeometry(0.58, 0.63, 2.4, 12), oak).rotation.x = Math.PI / 2;
    if (!THRU) for (const side of [-1, 1]) {
      mesh(log, new THREE.CylinderGeometry(0.53, 0.53, 0.04, 24), cut, 0, 0, side * 1.2).rotation.x = Math.PI / 2;
      for (const r of [0.19, 0.34, 0.45]) mesh(log, new THREE.TorusGeometry(r, 0.014, 6, 24), oak, 0.05, -0.03, side * 1.23);
    }
    return t => {
      const [p] = partsAt(o, t); log.visible = p.k > 0.02;
      log.position.set(p.x, ground(p.x, p.z) + 0.59, p.z);
      log.rotation.set(0, pathYaw(o.s), -p.side / 0.59, 'YXZ');
    };
  });
  for (const c of STAGE.canals) if (c.sway) put(c.a - 9, 'sway', '흔들다리');
  for (const [a] of STAGE.fogZones) put(a - 10, 'fog', STAGE.frozen ? '눈보라' : '안개');
  for (const [, , a] of STAGE.hills) { put(a - 26, 'down', '곧 내리막'); if (!STAGE.calm) put(a - 10, 'steep', '급한 내리막'); }
  const density = scene.fog?.density, thick = foggy();
  return (t, z) => {
    for (const tick of ticks) tick(t);
    if (density !== undefined) scene.fog.density = density + (thick ? 0 : 0.105 * fogAt(-z)); driftFog(t, -z);
  };
}

const leafTint = i => new THREE.Color().setHSL(0.06 + 0.06 * noise(i * 1.7, 4), 0.25, 0.62 + 0.36 * noise(i * 0.8, 9));
// 빗물에 떠내려가는 잎이 지나는 자리: 길섶 물길, 다리 밑 도랑, 연못과 웅덩이
function leafRuns() {
  const runs = [], flat = new THREE.Quaternion(); let s0 = 77; const r = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
  const lean = (x, z) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(height(x - 0.2, z) - height(x + 0.2, z), 0.4, height(x, z - 0.2) - height(x, z + 0.2)).normalize());
  for (let s = 6, i = 0; s < GOAL_S - 4; s += 1.1, i++) { // 물길. 물가나 다리에 걸리면 그 앞에서 끝난다
    const side = i % 2 ? 1 : -1, off = (r() - 0.5) * 0.12, pts = []; for (let q = s, end = s - 3 - 4 * r(); q > end && q > 1; q -= 0.5) { const x = pathX(q) + RILL.at(side, q) / laneScale(q) + off, z = -q; if (['water', 'wood'].includes(surfaceAt(x, z)) || height(x, z) > base(q) + 0.6) break; pts.push({ p: new THREE.Vector3(x, height(x, z) + 0.025, z), q: lean(x, z) }); }
    if (pts.length > 3) runs.push({ pts, time: (pts.length - 1) * 0.5 / (RILL.v * (0.75 + 0.35 * r())), size: 0.17 + 0.13 * r() });
  }
  const float = (at, n, y, time) => { const pts = []; for (let k = 0; k <= n; k++) { const [x, z] = at(k / n); if (ground(x, z) > y - 0.04) { if (pts.length > 3) break; pts.length = 0; continue; } pts.push({ p: new THREE.Vector3(x, y + 0.012, z), q: flat }); } if (pts.length > 3) runs.push({ pts, time: time * (pts.length - 1) / n, size: 0.2 + 0.16 * r() }); };
  for (const c of STAGE.canals) for (let i = 0; i < 18; i++) { const s = c.a + 2.5 + (c.b - c.a - 5) * r(), x0 = pathX(s) - 14 + 15 * r(), p = r() * 6; float(u => [x0 + u * 13, -s + 0.35 * Math.sin(u * 5 + p)], 26, canalWater(c), 34); }
  const [a, , , b] = STAGE.pond; for (let i = 0; i < 26; i++) { const s = a + 3 + (b - a - 6) * r(), d = (r() - 0.5) * 9, p = r() * 6; float(u => [pathX(s) + d + u * 1.8, -s + 0.4 * Math.sin(u * 4 + p)], 10, WATER_Y, 30); }
  for (const q of pools()) for (let i = 0; i < 4; i++) { const d = (r() - 0.5) * 4, p = r() * 6; float(u => [pathX(q.s) + q.off + d + u * 0.7, -q.s + (r() - 0.5) * 2.4 + 0.2 * Math.sin(u * 4 + p)], 8, puddleY(q.s), 22); }
  return runs;
}
const afloat = scene => atlas.veg && driftLeaves(scene, deadLeaves(false), plantMat({ ...atlas.veg, sway: 0, light: thruLight('', 1), uTime, uFar: GRASS, fade: true, wet: WET }), leafRuns(), leafTint); // 젖은 잎은 날지 않고 물에 떠내려간다
// 낙엽과 잔가지: 미니어처 크기감을 만든다
function litter(scene, k0 = 1) {
  const leaf = new THREE.PlaneGeometry(1, 1.7, 5, 7), p = leaf.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 2, y = p.getY(i) / 0.85; p.setXYZ(i, x * 0.5 * Math.max(0, 1 - y * y) ** 0.65, p.getY(i), 0.22 * x * x + 0.18 * y * y + 0.05 * Math.sin(y * 7 + x * 3)); }
  leaf.rotateX(-Math.PI / 2); leaf.computeVertexNormals();
  const leaves = scatter(230 * k0, 1.2, 9, -10, GOAL_S + 12, 8).map(q => mat4(q.x, q.y + 0.03, q.z, range(-0.25, 0.25), rnd() * 6.3, range(-0.25, 0.25), range(0.22, 0.6)));
  // 잎과 가지를 땅의 기울기에 맞춰 눕힌다
  const lay = m => { if (!THRU) return m; const [x, z] = [m.elements[12], m.elements[14]], y = m.elements[13], n = new THREE.Vector3(height(x - 0.25, z) - height(x + 0.25, z), 0.5, height(x, z - 0.25) - height(x, z + 0.25)).normalize(); return m.setPosition(0, 0, 0).premultiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n))).setPosition(x, y, z); };
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7 });
  if (THRU) { // 길에도 몇 장 더 떨어뜨린다. 밟거나 스치면 움직인다(traces.js)
    let s = 91; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, fallen = leaves.map(lay);
    for (let i = 0; i < 110; i++) { const at = 1 + r() * (GOAL_S - 4), d = (r() + r() - 1) * 2.3, x = pathX(at) + d, z = -at, k = 0.2 + r() * 0.26, e = [r() * 0.3 - 0.15, r() * 6.3, r() * 0.3 - 0.15]; if (surfaceAt(x, z) !== 'water' && height(x, z) > WATER_Y + 0.05) fallen.push(lay(mat4(x, height(x, z) + 0.03, z, ...e, k))); }
    const file = KAKI ? 'crop' : AUTUMN ? 'autumn' : 'veg'; atlas[file] ??= { map: tex(`${file}.webp`, true), normalMap: tex(`${file}_n.webp`) };
    const skin = plantMat({ ...atlas[file], sway: 0, light: thruLight('', 1), uTime, uFar: GRASS, fade: true, wet: WET }); if (SNOW) skin.userData.snow = 'smoothstep(.55,1.,sUp)*.46'; // 잎 무늬가 비치게 살짝만 덮인다
    const carpet = cells => fallenLeaves(FINE, STAGE.theme === 'oak', MAPLE, KAKI, cells), sets = AUTUMN && TRIM && [[8, 5], [6, 4], [3, 2]].map(carpet), far = sets && sets[0].map((_, k) => sets.map(g => g[k]));
    litterBox = leafLitter(scene, AUTUMN ? carpet() : deadLeaves(FINE), skin, fallen.map((matrix, i) => ({ matrix, color: leafTint(i) })), WET, TRIM && lands, TRIM && (AUTUMN ? far : farDead()));
  }
  else instanced(scene, leaf, leafy(mat, 0, new THREE.Vector3(0, 1, 0)), leaves, { small: true, tint: (k, i) => k.setHSL(0.05 + 0.07 * noise(i * 1.7, 4), 0.6, 0.24 + 0.2 * noise(i * 0.8, 9)) });
  const twig = mergeGeometries([new THREE.CylinderGeometry(0.03, 0.05, 1.6, 6).rotateZ(1.5), new THREE.CylinderGeometry(0.015, 0.03, 0.7, 5).rotateZ(0.8).translate(0.35, 0.16, 0.05), new THREE.CylinderGeometry(0.012, 0.025, 0.5, 5).rotateX(1.1).translate(-0.3, 0.05, 0.2)]);
  const sticks = scatter(110, 2.6, 8, -8, GOAL_S + 8, 8).map(q => mat4(q.x, q.y + 0.04, q.z, range(-0.15, 0.15), rnd() * 6.3, range(-0.12, 0.12), range(0.5, 1.3)));
  if (THRU) plant(scene, Object.assign(twigs(FINE), { grass: true, steps: TRIM && farTwigs() }), sticks.map(lay), 0, { small: true });
  else instanced(scene, twig, new THREE.MeshStandardMaterial({ color: 0x4c3524, roughness: 0.95 }), sticks, { small: true });
}

// 눈 덮기: 이미 만든 재질마다, 위를 보는 면을 하얗게 칠하는 한 단계를 덧붙인다
const done = new WeakSet(); // 같은 재질을 두 번 덮으면 셰이더가 깨진다
export function snowCover(scene) {
  scene.traverse(o => { const m = o.material; if (!m?.isMeshStandardMaterial || done.has(m) || SNOW && m.userData.bare) return; done.add(m); // bare: 제 눈을 가진 것(눈덩이)
    const before = m.onBeforeCompile, key = m.customProgramCacheKey(), amount = m.userData.snow ?? 'smoothstep(.25,.7,sUp)*.92', cap = (m.userData.cap ?? 0) * (DEPTH.k ? 2.6 : 1), lean = !FINE && !!m.userData.leaf;
    m.onBeforeCompile = (sh, r) => { before.call(m, sh, r); if (SNOW) return snowLayer(sh, amount, cap, lean); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', `float sUp=inverseTransformDirection(normal,viewMatrix).y; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.86,.95),${amount});
      #include <lights_physical_fragment>`); };
    m.customProgramCacheKey = () => 'snow' + SNOW + cap + lean + key + amount; });
}
// 함박눈: 빗줄기와 같은 방식으로 카메라 둘레에서 되풀이해 내린다
function snowfall(scene, wild) { // wild: 눈보라 구간에서 눈발이 굵어지고 옆으로 휘몰아친다
  const n = wild ? FINE ? 9000 : 6000 : 1100, a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = rnd();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const gust = { value: 0 }, storm = { value: 0 }, blow = { value: 0 }; let last = 0;
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime, gust, storm, blow, h: { value: 1 } },
    vertexShader: `uniform float uTime,gust,h${wild ? ',storm,blow' : ''}; varying float a;${wild ? ' varying vec2 k;' : ''} void main(){ vec3 b=vec3(30.,15.,30.), o=cameraPosition-b*.5, q=position*b+vec3(sin(uTime*.8+position.y*40.)*.5+uTime*.4,-uTime*(${wild ? '1.0+.8*position.x' : '1.3+position.x'}),cos(uTime*.6+position.x*30.)*.5);${wild ? `
      q+=vec3(blow*(.8+.5*position.y), .5*sin(blow*.35+position.z*30.)*storm-blow*.12, blow*.28*(position.x-.2));` : ''}
      vec3 w=o+mod(q-o,b)+vec3(gust*.2,0.,0.); vec4 m=viewMatrix*vec4(w,1.); float d=-m.z; a=${wild ? 'smoothstep(1.8,4.2,d)' : 'smoothstep(.8,2.5,d)'}*smoothstep(15.,11.,d);${wild ? ' k=fract(position.xz*vec2(91.7,57.3)); float big=position.z*position.z*position.z; a*=step(k.x,mix(.8,1.,storm));' : ''} gl_PointSize=h*(${wild ? '.055+.115*big)*(1.+.9*storm' : '.05+.05*position.z'})/max(d,.5); gl_Position=projectionMatrix*m; }`,
    fragmentShader: wild ? 'uniform float storm; varying float a; varying vec2 k; void main(){ vec2 p=(gl_PointCoord-.5)*2.; p=vec2(p.x,(p.y-.22*p.x*storm)*(1.+8.*storm)); float t=atan(p.y,p.x+1e-4), r=length(p)*(1.+(1.-storm)*(.20*sin(t*2.+k.x*40.)+.16*sin(t*3.+k.y*50.)+.08*sin(t*7.+k.x*90.))); gl_FragColor=vec4(vec3(1.,.985,.96),a*mix(.92,.62,storm)*smoothstep(1.,.35,r)); }' /* 여러 송이가 엉겨 붙어 모양이 제각각이다 */ : 'varying float a; void main(){ gl_FragColor=vec4(1.,1.,1.,a*.9*smoothstep(1.,.35,length(gl_PointCoord-.5)*2.)); }' }));
  if (wild) gust.tick = (t, z) => { storm.value = fogAt(-z); blow.value += Math.min(0.1, Math.max(0, t - last)) * 15 * storm.value; last = t; };
  pts.onBeforeRender = r => { pts.material.uniforms.h.value = r.domElement.height * 1.3; }; pts.frustumCulled = false; scene.add(pts); return gust;
}

// 밤의 함박눈: 헤드라이트 빛줄기에 든 눈송이가 환하게 빛나고, 밖에서는 어렴풋하다. 트리와 등불 곁에서는 그 빛에 물든다
// 밝기는 송이마다 한 번만 셈한다. 상자는 차 앞쪽에 둔다
export const headlight = { at: { value: new THREE.Vector3() }, aim: { value: new THREE.Vector3(0, 0, -1) }, near: { value: [new THREE.Vector4(), new THREE.Vector4()] } };
function snowglow(scene) {
  const n = FINE ? 15000 : 7000, a = new Float32Array(n * 3), g = new THREE.BufferGeometry(), gust = { value: 0 }; for (let i = 0; i < a.length; i++) a[i] = rnd(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime, gust, at: headlight.at, aim: headlight.aim, near: headlight.near, h: { value: 1 } },
    vertexShader: `uniform float uTime,gust,h; uniform vec3 at,aim; uniform vec4 near[2]; varying vec4 c; varying vec2 k;
      void main(){ vec3 b=vec3(32.,14.,34.), o=mix(cameraPosition,at,.5)+vec3(aim.x*9.,1.5,aim.z*9.)-b*.5, q=position*b+vec3(sin(uTime*.7+position.y*40.)*.55+uTime*.25,-uTime*(.85+.7*position.x),cos(uTime*.5+position.x*30.)*.55);
      vec3 u=mod(q-o,b), w=o+u+vec3(gust*.2,0.,0.), e=min(u,b-u); vec4 m=viewMatrix*vec4(w,1.); float d=-m.z; k=fract(position.xz*vec2(91.7,57.3));
      vec3 L=w-at; float r=length(L), t=dot(L/max(r,.01),aim), cone=smoothstep(.84,.96,t)*(.45+.55*smoothstep(.94,.995,t)); // 빛줄기 안쪽일수록 밝다
      vec3 lit=vec3(.055,.075,.12)+vec3(1.,.86,.66)*cone*min(1.35,38./(16.+r*r*.45)); for(int i=0;i<2;i++){ vec3 v=w-near[i].xyz; lit+=vec3(1.,.55,.26)*near[i].w*.95/(1.+dot(v,v)*.32); }
      c=vec4(lit*(.75+.5*k.x), smoothstep(1.4,3.6,d)*smoothstep(0.,3.,min(e.x,min(e.y,e.z)))*mix(.55,.96,min(1.,lit.r*2.))); float big=position.z*position.z*position.z;
      gl_PointSize=h*(.06+.12*big)/max(d,.5); gl_Position=c.a<.01 ? vec4(2.,2.,2.,1.) : projectionMatrix*m; }`, // 보이지 않는 눈송이는 그리지 않는다
    fragmentShader: 'varying vec4 c; varying vec2 k; void main(){ vec2 p=(gl_PointCoord-.5)*2.; float t=atan(p.y,p.x+1e-4), r=length(p)*(1.+.20*sin(t*2.+k.x*40.)+.16*sin(t*3.+k.y*50.)+.08*sin(t*7.+k.x*90.)); gl_FragColor=vec4(c.rgb,c.a*smoothstep(1.,.48,r));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  pts.onBeforeRender = r => { pts.material.uniforms.h.value = r.domElement.height * 1.3; }; pts.frustumCulled = false; scene.add(pts); return gust;
}

// 빗줄기: 카메라를 둘러싼 상자 안에서 되풀이해 떨어지고, 돌풍 쪽으로 기운다
function rainfall(scene) {
  const n = 1400, a = new Float32Array(n * 6), tip = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const p = [rnd(), rnd(), rnd()]; a.set([...p, ...p], i * 6); tip[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('tip', new THREE.BufferAttribute(tip, 1));
  const gust = { value: 0 };
  const lines = new THREE.LineSegments(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime, gust },
    vertexShader: `uniform float uTime, gust; attribute float tip; void main(){ vec3 b=vec3(26.,14.,26.), o=cameraPosition-b*.5, q=position*b+vec3(0.,-uTime*17.,0.);
      vec3 w=o+mod(q-o,b)+tip*vec3(gust*.14,-.85,0.); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: 'void main(){ gl_FragColor=vec4(.9,.95,1.,.55); }',
  }));
  lines.frustumCulled = false; scene.add(lines);
  return gust;
}

// 실사 비: 빗줄기와 바닥에서 튀는 물방울, 길가의 청개구리. 구간별로 나눠 가까운 곳만 그린다
function downpour(scene) {
  const rain = streaks(scene, uTime, (FINE ? 2600 : 1300) * (GALE ? 1.35 : 1) | 0, rnd, GALE ? 0.24 : 0.05), spots = new Map(), crown = crowns([], uTime, FINE), step = 12, full = pools();
  for (let i = 0, n = Math.round(GOAL_S * (FINE ? 46 : 20)); i < n; i++) {
    const s = range(-8, GOAL_S + 14), d = range(-1, 1), x = pathX(s) + Math.sign(d) * Math.abs(d) ** 1.5 * 13, z = -s, g = height(x, z); let w = -9;
    if (s > STAGE.pond[0] && s < STAGE.pond[3]) w = WATER_Y; for (const p of full) if (Math.abs(s - p.s) < 4.5) w = Math.max(w, puddleY(p.s)); for (const c of STAGE.canals) if (s > c.a + 0.3 && s < c.b - 0.3) w = canalWater(c);
    const k = Math.floor(s / step); if (!spots.has(k)) spots.set(k, []); spots.get(k).push([x, Math.max(g, w) + 0.01, z, w > g ? 1 : 0]);
  }
  const parts = [...spots].map(([k, list]) => { const m = crown.make(list); scene.add(m); return { m, s: k * step }; });
  // 청개구리는 길섶에 앉아 울다가, 차가 다가오면 바깥으로 폴짝 뛴다
  const frogs = (GALE ? [] : [9, 55.5, 85, 101, 119.5, 146, 178, 211]).filter(s => s < GOAL_S - 4).map((s, i) => {
    const side = i % 2 ? 1 : -1, f = frog(FINE), d = 3.5 + 0.4 * (i % 3), x = pathX(s) + side * d * Math.hypot(1, pathDx(s)), z = -s; f.scale.setScalar(0.95 + 0.12 * (i % 3)); f.position.set(x, ground(x, z) - 0.01, z); f.rotation.y = -side * (0.9 + 0.5 * (i % 2)); scene.add(f);
    return { f, s, side, x, y: f.position.y, turn: f.rotation.y, p: i * 0.37, hop: -1, far: 1.7 };
  });
  const leaves = afloat(scene);
  rain.tick = (t, z) => {
    const s = -z; if (leaves) leaves(t, z); for (const q of parts) q.m.visible = q.s > s - 16 && q.s < s + (FINE ? 30 : 22);
    for (const q of frogs) {
      const a = q.s - s; q.f.visible = a > -12 && a < 60; if (!q.f.visible) { if (a > 20) { q.hop = -1; q.f.position.set(q.x, q.y, -q.s); q.f.rotation.set(0, q.turn, 0); } continue; }
      if (q.hop < 0 && a < 4.5 && a > -1) q.hop = t; const u = q.hop < 0 ? 0 : Math.min(1, (t - q.hop) / 0.42), x = q.x + q.side * q.far * u, y = q.y + (ground(q.x + q.side * q.far, -q.s) - q.y) * u;
      q.f.position.set(x, y + 1.15 * 4 * u * (1 - u), -q.s - 0.5 * u); q.f.rotation.set(-0.7 * Math.sin(u * Math.PI) * Math.cos(u * Math.PI), q.hop < 0 ? q.turn : q.turn + (q.side * 1.2 - q.turn) * Math.min(1, u * 5), 0); q.f.userData.tick(t, q.p);
    }
  };
  return rain;
}

// 햇빛에 뜬 먼지와 나비
function air(scene, theme) {
  const n = 320, a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = rnd();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime, c: { value: new THREE.Color(theme.air ?? theme.sun) } },
    vertexShader: `uniform float uTime; varying float a; void main(){ vec3 b=vec3(22.,8.,22.), o=cameraPosition-b*.5, q=position*b+vec3(sin(uTime*.3+position.y*40.)*.6,uTime*.09,uTime*.16+cos(uTime*.23+position.x*30.)*.6);
      vec3 w=o+mod(q-o,b); vec4 m=viewMatrix*vec4(w,1.); float d=-m.z; a=smoothstep(1.,4.,d)*smoothstep(11.,6.,d)*(.45+.55*sin(uTime*1.3+position.z*60.)); gl_PointSize=clamp(22./max(d,.1)*(.5+position.x),1.,7.); gl_Position=projectionMatrix*m; }`,
    fragmentShader: 'uniform vec3 c; varying float a; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c*1.3, a*.55*smoothstep(1.,0.,r)); }',
  });
  if (THRU && theme.star) { // 반딧불이: 풀 위를 느리게 떠다니며 저마다 다른 박자로 깜빡인다
    g.setDrawRange(0, 110); mat.vertexShader = `uniform float uTime; varying float a; void main(){ vec3 b=vec3(30.,6.,30.), o=vec3(cameraPosition.x-15.,cameraPosition.y-5.2,cameraPosition.z-27.), q=position*b+vec3(sin(uTime*.5+position.y*40.)*1.1+sin(uTime*.23+position.x*9.),sin(uTime*.7+position.z*50.)*.4,cos(uTime*.41+position.x*30.)*1.2);
      vec3 w=o+mod(q-o,b); vec4 m=viewMatrix*vec4(w,1.); float d=-m.z, k=max(0.,sin(uTime*(.8+position.x*.7)+position.z*60.)); a=k*k*k*smoothstep(1.,3.,d)*smoothstep(27.,16.,d); gl_PointSize=projectionMatrix[1][1]*uTall*.16/max(d,.1); gl_Position=projectionMatrix*m; }`.replace('uniform float uTime;', 'uniform float uTime, uTall;');
    mat.uniforms.uTall = { value: 900 }; mat.fragmentShader = 'uniform vec3 c; varying float a; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(mix(c, vec3(1.,1.,.8), smoothstep(.22,.05,r))*3., a*(smoothstep(.2,.08,r)+.20*pow(max(0.,1.-r),2.5))); }';
  }
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; scene.add(pts); if (mat.uniforms.uTall) pts.onBeforeRender = r => { mat.uniforms.uTall.value = r.domElement.height; };
  const wing = new THREE.CircleGeometry(0.3, 18).scale(1.05, 0.58, 1).rotateZ(0.55).translate(0.27, 0.13, 0), hind = new THREE.CircleGeometry(0.19, 14).scale(1, 0.75, 1).rotateZ(-0.7).translate(0.17, -0.13, 0), geo = mergeGeometries([wing, hind]).rotateX(-Math.PI / 2);
  { const q = geo.attributes.position, a = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i++) a.fill(i === 0 || i === 20 ? 1 : 0.55, i * 3, i * 3 + 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  const wm = new THREE.MeshStandardMaterial({ vertexColors: true, color: isPumpkin() ? 0xf0b040 : 0xf6f3e4, side: THREE.DoubleSide, roughness: 0.8 }), flies = [];
  const fine = THRU && { wing: new THREE.PlaneGeometry(0.66, 0.66, 6, 6).translate(0.335, 0.02, 0).rotateX(-Math.PI / 2), kinds: BUTTERFLIES.map(k => ({ ...k, mat: new THREE.MeshStandardMaterial({ map: wingSkin(k), color: 0xc2bdae, ...(NIGHT && { emissive: 0x46525e, emissiveMap: wingSkin(k) }), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75 }), fur: new THREE.MeshStandardMaterial({ color: k.body, roughness: 0.95 }) })) };
  if (fine) { const p = fine.wing.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.05 * Math.sin(p.getX(i) * 4)); fine.wing.computeVertexNormals(); }
  for (let i = 0; i < (theme.snow || RAIN ? 0 : THRU ? 12 : 7); i++) { // 눈 오는 날에는 나비가 없다
    const kind = fine && fine.kinds[(theme.star ? [6, 7, 7, 6, 7, 7, 6, 7, 7, 6, 7, 7] : [0, 2, 1, 4, 3, 5, 0, 1, 3, 2, 4, 1])[i]]; // 밤에는 나방이 난다
    const b = new THREE.Group(), l = new THREE.Mesh(geo, wm), q = new THREE.Mesh(geo, wm); q.scale.x = -1; b.add(l, q, new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.3, 3, 6).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3028 }))); scene.add(b);
    if (fine) { // 털 난 가슴, 마디진 배, 머리, 더듬이
      l.geometry = q.geometry = fine.wing; l.material = q.material = kind.mat; b.scale.setScalar(kind.size); l.castShadow = q.castShadow = true; b.children[2].removeFromParent(); const bit = (g, x, y, z) => { const m = new THREE.Mesh(g, kind.fur); m.position.set(x, y, z); b.add(m); return m; };
      bit(new THREE.SphereGeometry(0.045, 12, 8).scale(1, 0.95, 1.7), 0, 0, -0.03); bit(new THREE.LatheGeometry([[0.001, 0], [0.026, 0.02], [0.022, 0.05], [0.031, 0.08], [0.027, 0.11], [0.034, 0.14], [0.030, 0.18], [0.035, 0.22], [0.02, 0.27]].map(([x, y]) => new THREE.Vector2(x, y)), 10).rotateX(-Math.PI / 2), 0, -0.012, 0.30); bit(new THREE.SphereGeometry(0.034, 12, 8), 0, 0.005, -0.12);
      for (const s of [-1, 1]) { bit(new THREE.CylinderGeometry(0.003, 0.003, 0.2, 4).rotateX(-1.15).rotateY(-s * 0.4), s * 0.045, 0.05, -0.22); bit(new THREE.SphereGeometry(0.009, 6, 5), s * 0.084, 0.09, -0.305); }
      l.userData.moves = q.userData.moves = true; mergeParts(b); // 날개만 따로 움직인다
    }
    flies.push({ b, l, q, s: i < 7 ? 14 + i * (GOAL_S - 14) / 6.5 : 6 + (i - 7) * 31, side: (i % 2 ? 1 : -1) * (i < 7 ? range(2.5, 4.5) : 2.2 + (i % 3) * 0.8), p: i * 2.1, beat: kind ? kind.beat : 13 });
  }
  return { tick(t) { for (const f of flights(t)) f(); } };
  function* flights(t) { for (const f of flies) yield () => { const s = f.s + Math.sin(t * 0.31 + f.p) * 5, x = pathX(s) + f.side + Math.sin(t * 0.53 + f.p) * 1.8; f.b.position.set(x, ground(x, -s) + 1.7 + Math.sin(t * 1.1 + f.p) * 0.5 + Math.sin(t * 11 + f.p) * 0.05, -s); f.b.rotation.y = Math.sin(t * 0.31 + f.p + 1) * 2.5; const w = Math.sin(t * f.beat + f.p) * 0.95; f.l.rotation.z = w; f.q.rotation.z = -w; }; }
}

// 2단계 호박밭: 호박, 우산 같은 호박잎, 거목처럼 선 옥수수
const rindMat = () => new THREE.MeshPhysicalMaterial({ map: tex('rind.webp', true), normalMap: tex('rind_n.webp'), normalScale: new THREE.Vector2(0.9, 0.9), vertexColors: true, roughness: 0.52, clearcoat: 0.22, clearcoatRoughness: 0.42 });
function pumpkinPatch(scene) {
  const kinds = [{ ribs: 14, flat: 0.62, depth: 0.17 }, { ribs: 12, flat: 0.78 }, { ribs: 16, flat: 0.56, depth: 0.19 }, { ribs: 11, flat: 0.7, green: true, depth: 0.12 }], pick = i => [0, 1, 2, 0, 3, 1, 2][i % 7], spots = [];
  for (const q of scatter(200, 6.5, 24, -10, GOAL_S + 22, 13)) { const R = range(1.3, 3.6); if (spots.length < 40 * longer() && Math.abs(q.d) > R + 4 && spots.every(o => Math.hypot(o.x - q.x, o.z - q.z) > o.R + R + 0.6)) spots.push({ ...q, R: pick(spots.length) === 3 ? R * 0.75 : R, a: rnd() * 6, t: range(-0.2, 0.2) }); }
  const skin = rindMat(), stems = [0, 1].map(v => gourdStem(v + 1, FINE)), ends = [], lie = spots.map((q, i) => mat4(q.x, q.y + q.R * kinds[pick(i)].flat * 0.80, q.z, q.t, q.a, q.t * 0.7, q.R)); // 바닥이 흙에 조금 묻힌다
  kinds.forEach((k, v) => { const ids = spots.map((_, i) => i).filter(i => pick(i) === v); instanced(scene, gourd(v + 1, { ...k, fine: FINE }), skin, ids.map(i => lie[i]), { solid: true, lod: FINE && gourd(v + 1, { ...k, fine: false }), tint: (c, n) => { const i = ids[n]; return c.setHSL(k.green ? 0.2 : 0.06 + 0.07 * noise(i * 1.9, 2), 0.16 + 0.3 * noise(i * 1.3, 6), 0.86 + 0.12 * noise(i * 0.7, 8)); } }); });
  const tops = spots.map((q, i) => lie[i].clone().multiply(mat4(0, kinds[pick(i)].flat - 0.17, 0, 0, q.a * 3, 0, 0.9)));
  stems.forEach((g, v) => { plant(scene, Object.assign([g], { grass: true }), tops.filter((_, i) => i % 2 === v), 0, { small: false }); }); tops.forEach((m, i) => ends.push(stems[i % 2].userData.end.clone().applyMatrix4(m)));
  // 덩굴: 꼭지에서 땅으로 내려와 길 바깥으로 기어간다. 마디마다 잎이나 꽃, 덩굴손이 난다
  const pads = PAD_TALL.map(() => []), blooms = [], groups = new Map();
  spots.forEach((q, i) => { const pts = [], nodes = [], away = Math.sign(pathDist(q.x, q.s)) || 1; let a = (away > 0 ? 0 : Math.PI) + range(-1, 1), x = ends[i].x, z = ends[i].z; const n = 26, L = range(0.30, 0.42);
    for (let k = 0; k <= n; k++) { const d = Math.hypot(x - q.x, z - q.z) / q.R, floor = ground(x, z) + 0.07, over = d < 1.12 ? q.y + q.R * kinds[pick(i)].flat * (0.80 + 0.95 * Math.sqrt(Math.max(0, 1 - (d / 1.12) ** 2))) + 0.05 : floor; pts.push(new THREE.Vector3(x, k ? Math.max(floor, over) : ends[i].y, z)); if (k > 7 && k % 4 === 0) nodes.push(pts.at(-1));
      a += range(-0.3, 0.3); x += Math.cos(a) * L; z += Math.sin(a) * L; if (Math.abs(pathDist(x, -z)) < 3.4) break; }
    if (pts.length > 4) { const key = Math.floor(q.z / CHUNK); if (!groups.has(key)) groups.set(key, []); groups.get(key).push({ pts: new THREE.CatmullRomCurve3(pts).getPoints(FINE ? 60 : 26), nodes }); }
    nodes.forEach((p, k) => { if ((i + k) % 3 === 1) blooms.push(mat4(p.x, p.y, p.z, range(-0.2, 0.2), rnd() * 6.3, range(-0.2, 0.2), range(0.75, 1.15))); else pads[(i + k) % 5 === 0 ? 0 : 1].push(mat4(p.x, p.y, p.z, 0, rnd() * 6.3, 0, range(0.7, 1.25))); }); });
  for (const [key, lines] of groups) { const m = new THREE.Mesh(gourdVine(lines, FINE), plantMat({ sway: 0, light: thruLight('', 1), uTime, uFar: GRASS, wet: WET })); m.castShadow = m.receiveShadow = true; m.userData.still = true; scene.add(m);
    if (TRIM && FINE) { const light = gourdVine(lines, false), pale = new THREE.Mesh(thin(light, 0.4), m.material), b = (key + 1) * CHUNK; m.layers.set(1); pale.layers.set(MIRROR); scene.add(pale); lands.push({ m, b, geos: [m.geometry, light], at: [24, Infinity] }); } } // pale: 물에 비칠 때만 쓰는 가벼운 덩굴
  for (const q of scatter(210, 5, 22, -12, GOAL_S + 22, 12.5)) { const h = range(1.6, 5.2), R = range(1.1, 2.6); if (q.d < R + 2.7) continue; const v = PAD_TALL.reduce((b, t, i) => i && Math.abs(t - h / R) < Math.abs(PAD_TALL[b] - h / R) ? i : b, 1); pads[v].push(mat4(q.x, q.y, q.z, 0, rnd() * 6.3, 0, R)); if (rnd() < 0.18) blooms.push(mat4(q.x + 0.5, ground(q.x + 0.5, q.z + 0.4), q.z + 0.4, 0, rnd() * 6.3, 0, range(1, 1.5))); }
  const dry = AUTUMN ? g => wither(g, 0.95 * AUTUMN) : g => g, leafy = Object.assign(dry(gourdLeaves(FINE)), { file: 'gourd' }), light = FINE && dry(gourdLeaves(false)); pads.forEach((list, v) => plant(scene, Object.assign([leafy[v]], { file: 'gourd', lod: light && [light[v]] }), list, 0.012, { tint: (k, i) => k.setHSL(0.17 + 0.06 * noise(i * 1.3, v), 0.28, 0.74 + 0.2 * noise(i * 0.6, 3)) }));
  plant(scene, Object.assign(gourdFlowers(FINE), { file: 'gourd', lod: FINE && gourdFlowers(false) }), blooms, 0.03, { small: true }, i => +(i % 3 === 2));
  const tall = scatter(80, 6.5, 30, -14, GOAL_S + 26, 14).map(q => mat4(q.x, q.y - 0.1, q.z, 0, rnd() * 6.3, range(-0.03, 0.03), range(14, 20)));
  plant(scene, Object.assign(dry(corns(FINE)), { file: 'gourd', lod: FINE && dry(corns(false)) }), tall, 0.008, { tint: (k, i) => k.setHSL(0.14 + 0.08 * noise(i * 1.1, 5), 0.25, 0.78 + 0.18 * noise(i * 0.5, 1)) });
}
function pumpkinField(scene, sun) {
  if (THRU) return pumpkinPatch(scene);
  const big = pumpkinGeometry(1, 12, 60, 20), stem = new THREE.CylinderGeometry(0.07, 0.15, 0.4, 7, 3), sp = stem.attributes.position; for (let i = 0; i < sp.count; i++) sp.setX(i, sp.getX(i) + (sp.getY(i) + 0.2) ** 2 * 0.5);
  const spots = [];
  for (const q of scatter(200, 6.5, 24, -10, GOAL_S + 22, 13)) { const R = range(1.3, 3.6); if (spots.length < 40 * longer() && Math.abs(q.d) > R + 4 && spots.every(o => Math.hypot(o.x - q.x, o.z - q.z) > o.R + R + 0.6)) spots.push({ ...q, R, a: rnd() * 6, t: range(-0.2, 0.2) }); }
  const skin = new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  skin.onBeforeCompile = sh => { // 골은 어둡게, 껍질은 얼룩지게
    sh.vertexShader = 'varying vec3 vP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position;');
    sh.fragmentShader = 'varying vec3 vP;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n float an=atan(vP.z,vP.x), rb=abs(cos(an*6.)); diffuseColor.rgb*=mix(.5,1.05,smoothstep(0.,.55,rb)); diffuseColor.rgb*=.9+.12*sin(an*61.+sin(vP.y*9.)*2.)*sin(vP.y*23.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.35,.33,.08),smoothstep(.45,.75,vP.y)*.5);');
  };
  instanced(scene, big, skin, spots.map(q => mat4(q.x, q.y + q.R * 0.55, q.z, q.t, q.a, q.t, q.R)), { tint: (k, i) => k.setHSL(0.055 + 0.03 * noise(i * 1.9, 2), 0.85, 0.4 + 0.1 * noise(i * 0.7, 8)) });
  instanced(scene, stem, new THREE.MeshStandardMaterial({ color: 0x6f7436, roughness: 0.8 }), spots.map(q => mat4(q.x, q.y + q.R * 1.24, q.z, q.t, q.a, q.t, q.R)));
  // 호박잎: 다섯 갈래, 가운데가 오목하다
  const leaf = new THREE.CircleGeometry(1, 40, 0, Math.PI * 2), rings = [], col = [];
  const lobes = (a, f) => (0.8 + 0.2 * Math.abs(Math.cos(a * 2.5)) ** 0.7 - 0.45 * Math.exp(-(((a - Math.PI) / 0.28) ** 2))) * f;
  const pos = [], uv = [], idx = [], A = 40, K = 6, c = new THREE.Color();
  for (let k = 0; k <= K; k++) for (let i = 0; i <= A; i++) { const a = i / A * Math.PI * 2, f = k / K, q = lobes(a, f); pos.push(Math.sin(a) * q, -0.16 + 0.3 * f - 0.22 * f * f * f + 0.05 * Math.sin(a * 9) * f * f, Math.cos(a) * q); uv.push(0.5 + 0.5 * f * Math.sin(a * 2.5), f); const v = Math.abs(Math.sin(a * 2.5)); c.setHSL(0.25, 0.42, 0.26 + 0.16 * Math.exp(-((v / 0.12) ** 2))); col.push(c.r, c.g, c.b); if (k < K && i < A) { const o = k * (A + 1) + i; idx.push(o, o + A + 1, o + 1, o + 1, o + A + 1, o + A + 2); } }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); lg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); lg.setIndex(idx); lg.computeVertexNormals();
  const pads = [], stalks = [];
  for (const q of scatter(210, 5, 22, -12, GOAL_S + 22, 12.5)) { const h = range(1.6, 5.2), R = range(1.1, 2.6); if (q.d < R + 2.7) continue; pads.push(mat4(q.x, q.y + h, q.z, range(-0.35, 0.35), rnd() * 6.3, range(-0.35, 0.35), R)); stalks.push(mat4(q.x, q.y + h / 2 - 0.15, q.z, 0, 0, 0, 0.09, h, 0.09)); }
  instanced(scene, lg, leafy(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 }), 0.02, sun, true), pads, { tint: (k, i) => k.setHSL(0.2 + 0.05 * noise(i, 1), 0.3, 0.7 + 0.2 * noise(i * 0.6, 3)) });
  instanced(scene, new THREE.CylinderGeometry(0.8, 1, 1, 8), new THREE.MeshStandardMaterial({ color: 0x7f9a4a, roughness: 0.6 }), stalks);
  // 옥수수
  const cane = new THREE.CylinderGeometry(0.85, 1, 1, 12, 30), cp = cane.attributes.position; for (let i = 0; i < cp.count; i++) { const k = 1 + 0.13 * Math.max(0, Math.cos((cp.getY(i) + 0.5) * Math.PI * 14)) ** 14; cp.setX(i, cp.getX(i) * k); cp.setZ(i, cp.getZ(i) * k); } cane.translate(0, 0.5, 0); cane.computeVertexNormals();
  const strap = new THREE.PlaneGeometry(1, 1, 2, 9), st = strap.attributes.position;
  for (let i = 0; i < st.count; i++) { const u = st.getX(i) * 2, v = st.getY(i) + 0.5; st.setXYZ(i, u * 0.075 * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.1)) ** 0.6, 0.75 * v - 0.95 * v * v, 0.85 * v + Math.abs(u) * -0.02); } strap.computeVertexNormals();
  const canes = [], straps = [];
  for (const q of scatter(80, 6.5, 30, -14, GOAL_S + 26, 14)) { const h = range(14, 20), w = range(0.3, 0.45), a = rnd() * 6; canes.push(mat4(q.x, q.y - 0.3, q.z, 0, a, range(-0.03, 0.03), w, h, w)); for (let i = 0; i < 8; i++) straps.push(mat4(q.x, q.y + h * (0.2 + i * 0.1), q.z, range(-0.35, 0), a + i * Math.PI + range(-0.4, 0.4), 0, range(5, 8))); }
  instanced(scene, cane, new THREE.MeshStandardMaterial({ color: 0x8a9a4c, roughness: 0.55 }), canes);
  instanced(scene, strap, leafy(new THREE.MeshStandardMaterial({ color: 0x6d8a38, side: THREE.DoubleSide, roughness: 0.55 }), 0.004, sun), straps);
}

// 바퀴가 누른 자국: 흙이 눌린 만큼 어둡고, 고무 돌기 모양대로 패이고, 젖은 자국은 반들거린다. 그림은 traces.js가 달리는 동안 찍는다
let tracks = null, litterBox = null;
function trodden(sh, own) { // own: 땅이 아닌 재질. 길 좌표를 스스로 구한다
  sh.uniforms.tTrack = tracks.uniform; const w = tracks.target.width, h = tracks.target.height, f = v => v.toFixed(6);
  if (own) { sh.uniforms.tWay = tracks.way; sh.vertexShader = 'uniform sampler2D tWay; varying vec2 vLane; varying vec3 vTread;\n' + sh.vertexShader.replace('#include <project_vertex>', `{ vec4 tw = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
      tw = instanceMatrix * tw;
    #endif
    tw = modelMatrix * tw; float ts = clamp(-tw.z, 0., ${f(tracks.last)}), ti = floor(ts); vTread = tw.xyz; vLane = vec2(tw.x - mix(texelFetch(tWay, ivec2(int(ti), 0), 0).r, texelFetch(tWay, ivec2(int(ti) + 1, 0), 0).r, ts - ti), -tw.z); }
    #include <project_vertex>`); sh.fragmentShader = 'varying vec3 vTread;\n' + sh.fragmentShader.replace('#include <color_fragment>', 'float cam = distance(cameraPosition, vTread);\n#include <color_fragment>'); }
  else sh.vertexShader = 'attribute vec2 lane; varying vec2 vLane;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLane = lane;');
  sh.fragmentShader = 'uniform sampler2D tTrack; varying vec2 vLane;\n' + sh.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 tk = vec2(vLane.x / ${f(LANE_W)} + .5, (vLane.y - ${f(LANE_S0)}) / ${f(LANE_L)}); float seen = smoothstep(24., 9., cam) * step(abs(tk.x - .5), .495) * step(.002, tk.y);
        vec4 trk = vec4(.5, 0., 0., 0.); if (seen > 0.) trk = mix(trk, texture2D(tTrack, tk), seen); float dent = trk.r - .5;
        diffuseColor.rgb *= clamp(1. + dent * 1.6, .32, 1.3) * (1. - .42 * trk.g);${SNOW && !own ? ' diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.66,.74,.82), icy*.85*smoothstep(.03,.18,-dent)); // 얼음에는 바퀴에 묻은 눈이 무늬대로 찍힌다' : ''}${WET && !own ? ' film = max(film, smoothstep(-.05,-.22,dent)*.85*smoothstep(.80,.93,vUp)); // 바퀴 자국에 물이 찬다' : ''}`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 dig = vec3(0.); if (seen > 0.) { vec2 e = vec2(${f(1 / w)}, ${f(1 / h)}); float hx = texture2D(tTrack, tk + vec2(e.x, 0.)).r - texture2D(tTrack, tk - vec2(e.x, 0.)).r, hs = texture2D(tTrack, tk + vec2(0., e.y)).r - texture2D(tTrack, tk - vec2(0., e.y)).r;
          dig = vec3(hx * ${f(0.17 / (2 * LANE_W / w))}, 0., -hs * ${f(0.17 / (2 * LANE_L / h))}) * seen; normal = normalize(normal - (viewMatrix * vec4(clamp(dig, -1.4, 1.4), 0.)).xyz); }`)
    .replace('#include <lights_physical_fragment>', 'roughnessFactor = mix(roughnessFactor, .30, trk.g * .75);\n#include <lights_physical_fragment>');
}
// 땅이 아닌 곳(논둑, 얼음판, 눈 덮인 널)에도 바퀴 자국이 남게 한다
export function treadable(m) {
  if (!tracks) return m; const before = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { before.call(m, sh, r); trodden(sh, true); }; m.customProgramCacheKey = () => 'tread' + key; return m;
}
export const deckWood = () => { const m = boardMat(); if (!SNOW) return m; m.userData.snow = 'smoothstep(.25,.7,sUp)*(.92-.62*smoothstep(.02,.16,-dent))'; return treadable(m); };
// 길 밖에 두텁게 쌓인 눈의 두께. 길은 눈을 치운 골처럼 남고 그 옆에 밀어낸 눈이 둔덕을 이룬다. 보이기만 하고 판정에는 쓰지 않는다
function deepAt(x, z, g = null) {
  if (!DEPTH.k) return 0;
  const s = -z, e = Math.min(Math.abs(pathDist(x, s)) - LANE * forkK(s), Math.abs(bypassDist(x, s))), edge = 2.05 + 0.5 * noise(s * 0.45 + 3, x > pathX(s) ? 5 : 40); if (e < edge) return 0;
  g ??= ground(x, z); const home = Math.hypot(x - HOUSE.x, z - HOUSE.z); let k = ss(edge, edge + 1.15, e) * ss(7, 11, home);
  for (const c of STAGE.canals) { const w = c.jump ? 6 : 1.5; if (s > c.a - w - 3 && s < c.b + w + 3) k *= Math.max(1 - ss(c.a - w - 3, c.a - w, s), ss(c.b + w, c.b + w + 3, s)); }
  for (const p of pools()) if (Math.abs(s - p.s) < 7) k *= Math.max(ss(4.5, 7, Math.abs(s - p.s)), ss(0.05, 0.45, g - puddleY(p.s)));
  if (s > STAGE.pond[0] - 6 && s < STAGE.pond[3] + 6) k *= ss(0.05, 0.5, g - WATER_Y);
  for (const o of STAGE.movers ?? []) if (o.kind === 'snowball' && Math.abs(s - o.s) < 3) k *= ss(1, 3, Math.abs(s - o.s)); // 눈덩이가 굴러다니며 다져 놓은 골
  if (k <= 0) return 0;
  const berm = 0.42 * Math.exp(-(((e - edge - 1.15) / 0.75) ** 2)) * (0.4 + 1.2 * noise(x * 0.9 + 7, z * 0.9)), lump = 0.72 + 0.5 * noise(x * 0.35 + 11, z * 0.35 + 5) + 0.16 * noise(x * 1.3, z * 1.3 + 8);
  return DEPTH.k * k * (lump * (1 - 0.55 * fieldK(s)) + berm);
}
// 온천의 더운 물에 눈이 녹은 정도(0~1)
const meltAt = (x, z, g) => pools().reduce((k, p) => Math.abs(-z - p.s) < 7 ? Math.max(k, (1 - ss(0.02, 0.25, g - puddleY(p.s))) * (1 - ss(4.6, 6.4, Math.abs(-z - p.s)))) : k, 0);
function terrain(scene) {
  const hot = SNOW && STAGE.frozen && pools().length, slim = TRIM && !DEPTH.k && !hot, cols = slim ? 73 : 151; // 두텁게 쌓인 눈은 촘촘해야 해서 그대로 둔다. 깎은 땅은 길 둘레만 촘촘히 나누고 바깥으로 갈수록 성기다
  const geo = new THREE.PlaneGeometry(76, GOAL_S + 62, cols - 1, Math.round((GOAL_S + 62) * 2.1)).rotateX(-Math.PI / 2);
  const p = geo.attributes.position, uv = geo.attributes.uv, blend = new Float32Array(p.count * 4), ice = new Float32Array(p.count), lane = THRU && new Float32Array(p.count * 2), fore = [], back = []; // fore, back: 앞뒤 0.9 자리의 땅 높이. 한 줄씩 구해야 track.js가 기억한 값을 쓴다
  const wide = w => slim ? 38 * Math.sign(w) * (0.45 * Math.abs(w / 38) + 0.55 * Math.abs(w / 38) ** 4) : (DEPTH.k ? Math.sign(w) * (Math.abs(w) / 38) ** 1.35 * 38 : w);
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i) - (GOAL_S + 6) / 2, mid = pathX(-z) * 0.9, x = wide(p.getX(i)) + mid; // 눈이 두터우면 길섶을 촘촘히 나눈다
    const g = ground(x, z), deep = deepAt(x, z, g), col = i % cols;
    if (WET && !STAGE.ice && !col) for (const [row, dz] of [[fore, 0.9], [back, -0.9]]) for (let k = 0; k < cols; k++) row[k] = ground(wide(p.getX(i + k)) + mid, z + dz);
    p.setXYZ(i, x, g + deep, z); uv.setXY(i, x * 0.13, z * 0.13);
    if (THRU && STAGE.forks) { const k = forkK(-z), d = pathDist(x, -z); if (k > 0) uv.setX(i, (x + Math.sign(d) * 2 * k * k * ss(0.7 * k, 1.8 * k + 0.01, Math.abs(d))) * 0.13); } // 둔덕 옆면은 비탈 길이만큼 결을 펴서 늘어지지 않게 한다
    const melt = hot ? meltAt(x, z, g) : 0; blend.set(blendAt(x, z, g), i * 4); if (lane) lane.set([laneX(x, -z), -z], i * 2); if (STAGE.ice) ice[i] = iceAt(x, -z) * (1 - Math.min(1, deep * 9)); else if (WET && Math.abs(x - pathX(-z)) < 12) ice[i] = (ground(x + 0.9, z) + ground(x - 0.9, z) + fore[col] + back[col]) / 4 - g; if (melt) ice[i] = -melt; // 둘레보다 낮은 만큼 빗물이 고인다
  }
  geo.setAttribute('blend', new THREE.BufferAttribute(blend, 4)); geo.setAttribute('ice', new THREE.BufferAttribute(ice, 1));
  if (lane) { geo.setAttribute('lane', new THREE.BufferAttribute(lane, 2)); tracks = trackMap(!FINE); }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: tex(HD ? 'hd_grit.webp' : 'forest_ground_04_Diffuse.webp', true), normalMap: HD ? null : tex('forest_ground_04_nor_gl.webp'), normalScale: new THREE.Vector2(1.5, 1.5), roughness: 0.95 });
  const mudT = tex('forest_ground_06_Diffuse.webp', true), rockT = tex('mossy_rock_Diffuse.webp', true);
  const icy = !STAGE.ice?.length ? 'float icy = 0.;' : `float icy = smoothstep(.25,.6, vIce), crack = smoothstep(.06,.0, abs(texture2D(tRock, vP.xz*.09).g - texture2D(tMud, vP.zx*.07).g + .02));
        diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOW ? 'mix(diffuseColor.rgb*.45 + vec3(.16,.25,.31), vec3(.62,.72,.79), crack*.55 + .5*smoothstep(.35,.75, texture2D(tRock, vP.xz*.11).r*1.7))' : 'vec3(.32,.56,.72) + crack*.22 + .1*texture2D(tRock, vP.xz*.21).r'}, icy*.94); // 빙판: 파랗게 비치고 금이 갔다`;
  mat.onBeforeCompile = sh => {
    sh.uniforms.tMud = { value: mudT }; sh.uniforms.tRock = { value: rockT };
    sh.vertexShader = 'attribute vec4 blend; attribute float ice; varying float vIce; varying vec4 vB; varying vec3 vP; varying float vUp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vIce = ice; vB = blend; vP = position; vUp = normal.y;');
    sh.fragmentShader = 'uniform sampler2D tMud, tRock; varying float vIce; varying vec4 vB; varying vec3 vP; varying float vUp;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 dry = diffuseColor.rgb * vec3(1.5,1.2,.95);
        float cam = distance(cameraPosition, vP), near = smoothstep(26., 6., cam), wall = smoothstep(.72,.5, vUp);
        // 섞는 비율이 0인 질감은 읽지 않는다. 좌표는 갈라지기 전에 구해 둔다
        vec2 uMud = vMapUv*1.3, uRock = vMapUv*1.9, uSide = vec2(vP.x+vP.z, vP.y)*.13*1.9, uTone = vMapUv*.17, uGrain = vMapUv*5.3; // uSide: 가파른 벽은 옆에서 입혀 늘어지지 않게 한다
        float br = dot(diffuseColor.rgb, vec3(.6)) * 2., kMud = smoothstep(.1,.8, vB.x + br*.3 - .15), kMoss = smoothstep(.25,.75, vB.z + br*.35 - .2), kGrain = ${HD ? '0.' : 'near*.6*(1.-vB.w)'};
        vec3 g = mix(dry, dry*vec3(1.05,1.08,1.15), vB.y);
        if(kMud > 0. && kMoss < 1.) g = mix(g, texture2D(tMud, uMud).rgb * vec3(.95,.72,.52), kMud);
        if(kMoss > 0.)${HD ? BANK : `{ vec3 moss = texture2D(tRock, uRock).rgb; if(wall > 0.) moss = mix(moss, texture2D(tRock, uSide).rgb, wall);
          g = mix(g, moss * mix(${AUTUMN ? `mix(vec3(.62,.86,.26), vec3(.80,.80,.28), ${AUTUMN.toFixed(2)}), mix(vec3(.95,.92,.36), vec3(1.35,.96,.46), ${AUTUMN.toFixed(2)})` : 'vec3(.62,.86,.26), vec3(.95,.92,.36)'}, smoothstep(.35,.75, texture2D(tRock, uTone).g*1.6)), kMoss); }`}
        if(kGrain > 0.) g *= mix(1., clamp(dot(texture2D(map, uGrain).rgb, vec3(1.1))*1.25, .45, 1.7), kGrain); // 가까운 흙에는 잔알갱이를 더한다
        g *= .86 + .28*smoothstep(.2,.8, texture2D(tMud, vMapUv*.11).r*1.8);
        diffuseColor.rgb = g * mix(1., ${WET ? '.76' : '.55'}, vB.w);${WET ? ` diffuseColor.rgb *= .82; float film = smoothstep(${SOAK ? '-.004,.022' : '.012,.050'}, vIce + (.42-br)*.05) * smoothstep(.95,.99, vUp) * (1.-kMoss); // 움푹한 데 얇게 고인 빗물
        float rillX = rillAt(vLane), rill = smoothstep(1., .6, abs(rillX)/rillWide(vLane.y) + (br-.42)*.5) * smoothstep(.80,.93, vUp); film = max(film, rill*.85); diffuseColor.rgb *= 1.-.25*rill; // 길섶을 따라 흐르는 물길` : ''}
        ${icy}${SNOW ? ' diffuseColor.rgb *= 1.-.45*smoothstep(.2,.6,-vIce); // 눈 녹은 물에 젖은 흙' : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, ${NIGHT ? '.40' : '.22'}, vB.w * smoothstep(.55,.1, br*.8));${WET ? ` roughnessFactor = mix(.92, .66, vB.w*(1.-kMoss)); film *= 1.-smoothstep(.985,1., vB.w); roughnessFactor = mix(roughnessFactor, .09, film);` : ''}${THRU ? ' roughnessFactor = mix(roughnessFactor, .95, smoothstep(.985,1., vB.w)); // 물에 잠긴 바닥은 번쩍이지 않는다. 번쩍이면 물 위로 하얗게 비친다\n' : ''} roughnessFactor = mix(roughnessFactor, .07, icy);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mix(normal, normalize(vNormal), icy*.93));' + (WET ? ` { vec2 rr = ${RAIN ? 'cam < 20. && film > .02' : 'false'} ? rainRings(vP.xz, uTime)*.30*smoothstep(20.,10.,cam) : vec2(0.); normal = normalize(mix(normal, normalize((viewMatrix*vec4(rr.x,1.,rr.y,0.)).xyz), film*.95));
 if (cam < 24. && rill > .02) { float fy = vLane.y + uTime*${RILL.v.toFixed(2)}, a = sin(rillX*31. + 1.3*sin(fy*2.7)), b = sin(fy*8.3 + rillX*13. + 1.7*sin(fy*3.1)), c = sin(fy*17. - rillX*19.); vec2 fl = vec2(a*.10 + b*.05, b*.09 + c*.05) * rill * smoothstep(24.,10.,cam); normal = normalize(normal + (viewMatrix*vec4(fl.x, 0., fl.y, 0.)).xyz); } }` : ''));
    if (WET) { sh.uniforms.uTime = uTime; sh.fragmentShader = 'uniform float uTime;' + RINGS + RILL.glsl + '\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 reflectedLight.directSpecular *= ${RAIN ? '.08' : '.20'}; reflectedLight.indirectSpecular *= mix(.8, .9, film); // 해가 젖은 땅에 하얗게 번쩍이지 않게`); }
    else if (THRU && STAGE.bogs) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= 1. - .72*vB.w; // 젖은 진흙이 한낮 해에 하얗게 번쩍이지 않게');
    if (THRU) trodden(sh);
  };
  if (HD) hdGround(mat, !FINE); if (CLEAR) hdBed(mat, geo);
  mat.userData.snow = DEPTH.k ? MELT + '(1.-icy)*(1.-.30*smoothstep(.15,.6,vB.w)*(1.-smoothstep(1.6,2.4,abs(vLane.x)+(sN-.5)*1.2)))*smoothstep(.0,.3,sUp)'
    : SNOW ? MELT + '(1.-icy)*(1.-smoothstep(.15,.6,vB.w)*(1.-smoothstep(1.7,2.7,abs(vLane.x)+(sN-.5)*1.6)))*mix(.64 - .20*exp(-pow((abs(vLane.x)-.45)/.22, 2.)), 1., smoothstep(.1,.5,vB.z))*(1. - .52*smoothstep(.02,.16,-dent))*smoothstep(.25,.6,sUp)' // 오래 다닌 바퀴 골과 방금 난 자국에는 흙이 비친다
    : '(1.-icy)*(1.-vB.w)*mix(.38+.3*smoothstep(.4,.7,br), .95, smoothstep(.1,.6,vB.z))*smoothstep(.3,.7,sUp)'; // 길은 바퀴에 밟혀 흙이 비친다
  // 코스 방향으로 잘라 화면 밖 구간은 그리지 않는다. 정점은 함께 쓰므로 이음매가 없다
  const rows = p.count / cols, step = slim ? 48 : Math.round(CHUNK * 2.1), v = new THREE.Vector3(), box = new THREE.Box3();
  for (let r = 0; r < rows - 1; r += step) {
    const end = Math.min(r + step, rows - 1), part = new THREE.BufferGeometry(); Object.assign(part.attributes, geo.attributes);
    part.setIndex(new THREE.BufferAttribute(geo.index.array.slice(r * (cols - 1) * 6, end * (cols - 1) * 6), 1));
    const loose = (dr, dc) => { const g = new THREE.BufferGeometry(), idx = []; Object.assign(g.attributes, geo.attributes); // 꼭짓점은 함께 쓰고 몇 줄씩 건너뛴 모양
      for (let y = r; y < end; y += dr) for (let x = 0; x < cols - 1; x += dc) { const a = y * cols + x, b = Math.min(y + dr, end) * cols + x; idx.push(a, b, a + dc, b, b + dc, a + dc); } g.setIndex(idx); g.boundingSphere = part.boundingSphere; return g; };
    box.makeEmpty(); for (let i = r * cols; i < (end + 1) * cols; i++) box.expandByPoint(v.fromBufferAttribute(p, i));
    part.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(part, mat); m.receiveShadow = true; scene.add(m);
    if (TRIM) { m.layers.set(1); const at = k => (k / (rows - 1) - 0.5) * (GOAL_S + 62) - (GOAL_S + 6) / 2; lands.push({ m, b: at(end), geos: slim ? [part, loose(2, 2), loose(4, 3)] : [part], at: slim ? [16, 60, Infinity] : [Infinity] }); /* 눈 땅은 줄이면 먼 언덕의 윤곽이 달라져 물에 비친 것만 줄인다 */ const pale = new THREE.Mesh(loose(4, 3), mat); pale.receiveShadow = true; pale.layers.set(MIRROR); scene.add(pale); lands.push({ m: pale, a: at(r), b: at(end), reach: 150, geos: [pale.geometry], at: [Infinity] }); }
  }
}

function vegetables(scene, sun) {
  // 배추 잎 한 장: 밑동이 원점, +y로 자라고 -z 쪽으로 휜다
  const leaf = new THREE.PlaneGeometry(1, 1, 8, 7), p = leaf.attributes.position, col = new Float32Array(p.count * 3);
  const green = new THREE.Color(0x4f8a2c), pale = new THREE.Color(0xdfe8b4), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, v = p.getY(i) + 0.5, w = 0.16 + 0.5 * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.04)) ** 0.8;
    const ruffle = Math.sin(v * 23 + u * 3) * 0.05 * u * u;
    p.setXYZ(i, u * w, v, 0.42 * v * v - u * u * 0.2 + ruffle);
    const vein = Math.max(Math.exp(-((u / (0.2 * (1.15 - v))) ** 2)), 0.45 * Math.max(0, Math.sin((v - Math.abs(u) * 0.35) * 40)) ** 8);
    c.copy(green).lerp(pale, Math.min(1, vein * 0.85 + (1 - v) ** 3 * 0.6)); col.set([c.r, c.g, c.b], i * 3);
  }
  leaf.setAttribute('color', new THREE.BufferAttribute(col, 3)); leaf.computeVertexNormals();
  const leafMat = leafy(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.48 }), 0.012, sun, true);
  const leaves = [], dew = [], big = THRU && cabbageLeaves(FINE);
  const spots = [];
  for (const q of scatter(120, 8.5, 24, -10, GOAL_S + 22, 13)) {
    const R = range(3.2, 5.6);
    if (spots.length < 34 * longer() && spots.every(o => Math.hypot(o.x - q.x, o.z - q.z) > (o.R + R) * 0.8) && Math.abs(q.d) > R + 4.2) spots.push({ ...q, R });
  }
  for (const q of spots) for (let i = 0; i < 20; i++) {
    const t = i / 20, m = mat4(q.x, q.y - 0.3, q.z, 1.05 * (1 - t) ** 0.8 + 0.05, i * 2.4 + q.x, 0, q.R * (1.05 - 0.3 * t));
    leaves.push(m);
    if (t < 0.6) for (let k = 0; k < 2; k++) { const j = Math.floor(range(0.45, 0.95) * p.count); dew.push(new THREE.Matrix4().makeTranslation((big ? P.fromBufferAttribute(big[+(i > 8)].attributes.position, Math.floor(j / p.count * big[+(i > 8)].attributes.position.count)) : P.fromBufferAttribute(p, j)).applyMatrix4(m)).scale(S.setScalar(range(0.05, 0.13) * (THRU ? 0.45 : 1)))); }
  }
  if (THRU) plant(scene, Object.assign(big, { file: 'veg', lod: FINE && cabbageLeaves(false), steps: TRIM && farCabbage() }), leaves, 0.012, { tint: (k, i) => k.setHSL(0.2 + 0.05 * Math.sin(i * 7), 0.3, 0.80 + 0.12 * Math.sin(i * 3.1)) }, i => +(i % 20 > 8));
  else instanced(scene, leaf, leafMat, leaves, { tint: (k, i) => k.setHSL(0.24 + 0.03 * Math.sin(i * 7), 0.25, 0.72 + 0.12 * Math.sin(i * 3.1)) });
  instanced(scene, new THREE.SphereGeometry(1, THRU ? 12 : 6, THRU ? 8 : 4), new THREE.MeshPhysicalMaterial({ color: THRU ? 0x9fb58a : 0xffffff, roughness: 0.02, transparent: true, opacity: THRU ? 0.38 : 0.55, envMapIntensity: 2.5 }), dew, { cast: false, small: true, steps: TRIM && farDew() });

  // 대파: 거목처럼 서는 흰 줄기 + 속 빈 잎
  const stalk = new THREE.CylinderGeometry(0.8, 1, 1, 28, 6).translate(0, 0.5, 0);
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05, 0.6, 0), new THREE.Vector3(0.35, 1, 0));
  const tube = new THREE.TubeGeometry(curve, 10, 0.045, 8), stalks = [], tubes = [];
  for (const q of scatter(75, 6.2, 30, -14, GOAL_S + 26, 14)) {
    const r = range(0.45, 0.85), h = range(5, 8), y = q.y - 0.3;
    stalks.push(mat4(q.x, y, q.z, 0, rnd() * 6, range(-0.05, 0.05), r, h, r));
    for (let i = 0; i < 5; i++) tubes.push(mat4(q.x, y + h * 0.93, q.z, 0, i * 1.3 + q.z, range(-0.1, 0.25), range(8, 13)));
  }
  const waxy = leek(new THREE.MeshPhysicalMaterial({ vertexColors: !!THRU, side: THRU ? THREE.DoubleSide : THREE.FrontSide, roughness: THRU ? 0.45 : 0.38, clearcoat: THRU ? 0.1 : 0.3, clearcoatRoughness: 0.35 }), sun);
  if (SNOW) { // 한겨울에는 파 대신 상고대가 핀 나무와 떨기를 채운다
    const top = FINE ? 2 : 1, frost = frostMat(), bark = stickMat(false), lay = (k, i, j) => { const e = k.elements, h = j ? range2(i, 1.7, 2.9) : e[5] * 1.05, a = i * 2.4 + j * 2.1, d = j ? 1.6 + 0.8 * j : 0, x = e[12] + d * Math.sin(a), z = e[14] + d * Math.cos(a); return Object.assign(mat4(x, ground(x, z) - 0.1 + deepAt(x, z) * 0.5, z, 0, a, 0, h, h, h), { h }); };
    const room = k => Math.abs(pathDist(k.elements[12], -k.elements[14])) > 4.6 + 0.42 * k.h && Math.abs(bypassDist(k.elements[12], -k.elements[14])) > 4 + 0.42 * k.h && surfaceAt(k.elements[12], k.elements[14]) === 'grass';
    for (const [make, list] of [[rimeTrees, stalks.map((k, i) => lay(k, i, 0))], [rimeShrubs, stalks.flatMap((k, i) => [lay(k, i, 1), lay(k, i, 2)])]]) {
      const near = make(top), far = make(0), mid = FINE ? make(1) : near, at = list.filter(room), steps = (v, k) => TRIM && [mid[v][k], far[v][k], far[v][k]]; near.forEach((g, v) => { const own = at.filter((_, i) => i % near.length === v); instanced(scene, g.wood, bark, own, { steps: steps(v, 'wood'), lod: far[v].wood, crisp: FINE ? FAR_LOD : 8 }); instanced(scene, g.frost, frost, own, { steps: steps(v, 'frost'), lod: far[v].frost, crisp: FINE ? FAR_LOD : 8, receive: false }); });
    }
  }
  else if (THRU) { const lod = FINE && leeks(false), steps = TRIM && farLeeks(); leeks(FINE).forEach((g, v) => instanced(scene, g, waxy, stalks.filter((_, i) => i % 8 === v), { lod: lod && lod[v], steps: TRIM && (FINE ? steps[v] : [g, g, steps[v][1]]) })); } // 자리의 절반만 심는다. 휴대폰의 대파는 원래 가벼워 64칸 밖만 줄인다
  else instanced(scene, stalk, waxy, stalks);
  if (!THRU) instanced(scene, tube, leafy(new THREE.MeshStandardMaterial({ color: 0x4c8a45, roughness: 0.45, side: THREE.DoubleSide }), 0.03, sun), tubes);
}

// 대파 줄기: 세로 섬유결, 흙 묻은 밑동, 위로 갈수록 초록
function leek(mat, sun, near) {
  if (near) mat.customProgramCacheKey = () => 'leekrow';
  mat.onBeforeCompile = sh => {
    sh.uniforms.uSun = { value: sun }; sh.uniforms.uTime = uTime;
    sh.vertexShader = 'varying vec3 vK; uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vK = vec3(uv, instanceMatrix[3].x);${THRU ? ' { vec3 ip = instanceMatrix[3].xyz; float up = max(0., position.y - .8); transformed.x += (sin(uTime*1.3 + ip.x*.5 + ip.z*.4) + .5*sin(uTime*2.9 + ip.x + position.x*2.)) * .035 * up * up; }' : ''}${near ? NEAR : ''}`);
    sh.fragmentShader = `uniform vec3 uSun; varying vec3 vK; float h1(float n){ return fract(sin(n*91.7)*4375.5); }
      float fib(float x){ float i=floor(x), f=fract(x); return mix(h1(i),h1(i+1.),f*f*(3.-2.*f)); }\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float fx = vK.x*6.2832, f = fib(vK.x*70.+sin(vK.y*5.)*.6)*.55 + fib(vK.x*190.)*.45, y = vK.y + (f-.5)*.16;
      vec3 col = mix(vec3(.88,.87,.72), vec3(.58,.78,.28), smoothstep(.2,.55,y)); col = mix(col, vec3(.15,.42,.10), smoothstep(.5,.95,y));
      col *= .74 + .4*f; col = mix(vec3(.20,.13,.075), col, smoothstep(.0,.1, vK.y + (f-.5)*.09));
      ${THRU ? 'col = mix(col / (.74 + .4*f), col, .35) * vColor.rgb * vec3(.84,.82,.76);' : ''} diffuseColor.rgb = col;`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(.75, roughnessFactor, f);').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${thruLight(`
      float thru = pow(max(dot(-normalize(vViewPosition), normalize((viewMatrix*vec4(uSun,0.)).xyz)), 0.), 3.); // 초록 부분은 잎처럼 빛이 비친다
      reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.15,1.05,.45) * (.12 + .8*thru)`, 1)} * smoothstep(.35,.9,y);`);
  };
  return mat;
}

// 울퉁불퉁한 돌. detail이 높을수록 매끈하다
function stoneGeometry(detail, seed = 0) {
  const ico = new THREE.IcosahedronGeometry(1, detail); ico.deleteAttribute('uv'); ico.deleteAttribute('normal');
  const stone = mergeVertices(ico), sp = stone.attributes.position, suv = new Float32Array(sp.count * 2);
  for (let i = 0; i < sp.count; i++) {
    P.fromBufferAttribute(sp, i); if (seed) { P.x += seed * 7; const k = 0.66 + 0.52 * noise(P.x * 1.5, P.y * 1.5 + P.z * 1.3 + seed) + 0.16 * noise(P.x * 4, P.z * 4 + P.y * 3) + 0.07 * noise(P.x * 9 + P.y * 5, P.z * 9); P.x -= seed * 7; P.multiplyScalar(k); } else P.multiplyScalar(0.7 + 0.5 * noise(P.x * 1.6 + 5, P.y * 1.6 + P.z * 1.6 + 9) + 0.12 * noise(P.x * 4 + 2, P.z * 4 + P.y * 3));
    sp.setXYZ(i, P.x, P.y * 0.65, P.z); suv.set([P.x * 0.5 + P.z * 0.3, P.y * 0.5 + P.z * 0.4], i * 2);
  }
  stone.setAttribute('uv', new THREE.BufferAttribute(suv, 2)); stone.computeVertexNormals();
  return stone;
}
// 깨진 바위: 둥근 돌을 여러 면으로 쪼개 모난 산돌로 만든다
function cragGeometry(detail, seed) {
  const g = stoneGeometry(detail, seed), p = g.attributes.position, n = new THREE.Vector3();
  for (let k = 0; k < 15; k++) { const a = k * 2.4 + seed, h = 1 - 2 * (k + 0.5) / 15, w = Math.sqrt(1 - h * h), o = 0.42 + 0.26 * noise(k * 1.7, seed * 3.1); n.set(Math.cos(a) * w, h, Math.sin(a) * w);
    for (let i = 0; i < p.count; i++) { P.fromBufferAttribute(p, i); const e = P.dot(n) - o * (1 - 0.3 * Math.abs(h)); if (e > 0) { P.addScaledVector(n, -e * 0.93); p.setXYZ(i, P.x, P.y, P.z); } } }
  g.computeVertexNormals(); return g.scale(1.3, 1.3, 1.3);
}
// 갈림길 가운데 둔덕: 마루에 풀이 덮이고 비탈에도 드문드문 붙어 자란다. at(가로 비율 -1~1, 길 위치)
const onMound = (d, s) => { const x = pathX(s) + d * Math.hypot(1, pathDx(s)); return [x, ground(x, -s), -s]; };
function mound(f, tufts) {
  for (let i = 0, n = (f.b - f.a) * (FINE ? 13 : 7); i < n; i++) {
    const s = range(f.a + 2, f.b - 2), k = forkK(s), d = (rnd() + rnd() - 1) * 1.55 * k, [x, y, z] = onMound(d, s), a = rnd() * 6.3, h = range(0.55, 1.25) * (1 - 0.45 * Math.abs(d) / 1.55) * (0.55 + 0.45 * k);
    if (noise(x * 0.8, z * 0.8) > 0.28) tufts.push(mat4(x, y - 0.04, z, 0.12 * Math.sin(a), a, 0, h * 0.95, h, h * 0.95));
  }
}
// 도착 장면에서 카메라와 차 사이. 여기 풀은 낮게 자라 차를 가리지 않는다
const inShot = (x, z) => { const dx = x - HOUSE.x, dz = z - HOUSE.z, sy = Math.sin(HOUSE.yaw), cy = Math.cos(HOUSE.yaw), f = dx * sy + dz * cy, r = dx * cy - dz * sy; return f > 5 && f < 24 && Math.abs(r - f * 0.3) < 4.5; };
function smallPlants(scene, sun, dense) {
  const blade = new THREE.PlaneGeometry(0.065, 1, 1, 4).translate(0, 0.5, 0), p = blade.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - y * 0.92)); p.setZ(i, y * y * 0.45); }
  blade.computeVertexNormals();
  const grass = [], tufts = [];
  for (const q of scatter(2300 * dense, 2.7, 15)) {
    const n = 4 + Math.floor(rnd() * 5), k = 0.5 + noise(q.x * 0.3, q.z * 0.3);
    for (let i = 0; i < n; i++) { const x = q.x + range(-0.3, 0.3), z = q.z + range(-0.3, 0.3); grass.push(mat4(x, ground(x, z) - 0.04, z, range(-0.2, 0.45), rnd() * 6.3, 0, 1, range(0.35, 1.1) * k, 1)); }
    if (THRU) { for (let i = 0; i < (FINE && noise(q.x * 2.3, q.z * 2.1) > 0.5 ? 3 : 2); i++) { // 큰 포기 곁에 작은 포기가 붙어 자란다
      const a = q.x * 37 + q.z * 23 + i * 2.4, d = i * 0.24, x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d, h = (0.7 + 0.8 * noise(q.x * 1.7 + i, q.z * 1.3)) * k * (i ? 0.62 : 1) * (inShot(x, z) ? 0.35 : 1);
      tufts.push(mat4(x, ground(x, z) - 0.03, z, 0.12 * Math.sin(a), a, 0, h * 0.95, h, h * 0.95));
    } }
  }
  if (THRU) for (const f of STAGE.forks ?? []) mound(f, tufts);
  if (SNOW) tufts.splice(0, tufts.length, ...tufts.filter((m, i) => noise(i * 0.61, 3) < (DEPTH.k ? 0.34 : 0.42) && (!DEPTH.k || deepAt(m.elements[12], m.elements[14]) < m.elements[5] * 0.6))); // 눈 위로 마른 풀이 드문드문 솟는다
  if (THRU) turf(scene, tufts);
  else instanced(scene, blade, leafy(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6 }), 0.09, sun, false, true), grass, { cast: false, small: true, far: GRASS.value, tint: (k, i) => k.setHSL(0.19 + 0.09 * noise(i * 0.13, 1), 0.62, 0.2 + 0.16 * noise(i * 0.7, 5)) });

  // 자갈: 자갈밭은 촘촘히, 나머지는 드문드문
  const stone = stoneGeometry(dense > 1 ? 4 : 2);
  const stones = [], crags = [];
  for (const q of [...scatter(150, 0.2, 4.5, STAGE.gravel[0], STAGE.gravel[3]), ...scatter(260, 2.4, 8, -8, GOAL_S + 10, 7)]) {
    const r = q.d < 2.2 ? range(0.05, 0.13) : range(0.1, 0.5) * (rnd() < 0.12 ? 1.8 : 1);
    if (r > 0.16 && q.d - r < 4.4 && STAGE.movers?.some(o => o.kind === 'rock' && Math.abs(o.s - q.s) < 6)) continue; // 돌길에서는 부딪히지 않는 장식 돌이 빈 쪽을 막아 보이지 않게
    stones.push(mat4(q.x, q.y + r * 0.15, q.z, rnd(), rnd() * 6, rnd() * 0.5, r));
  }
  // 바위 지름길: 길바닥은 잔돌로 덮고, 도는 길 쪽에는 큰 바위를 쌓아 두 길을 가른다
  for (const f of STAGE.bypass ?? []) for (let i = 0; i < 170; i++) {
    const s = range(f.a + 11, f.b - 11), heap = i < 34, d = heap ? f.dir * range(4, 6.5) : range(-3.6, 3.2), n = Math.hypot(1, pathDx(s)), x = pathX(s) + d / n, z = -s + d * pathDx(s) / n, r = heap ? range(0.5, 1.15) : range(0.07, 0.24);
    if (Math.abs(bypassDist(x, s)) > 4) (THRU ? crags : stones).push(mat4(x, ground(x, z) + r * (THRU ? 0 : 0.12), z, rnd(), rnd() * 6, rnd() * 0.5, r));
  }
  // 바위길 바닥에 반쯤 묻힌 넓적돌
  if (THRU) for (const f of STAGE.bypass ?? []) for (let i = 0; i < 150; i++) { const s = range(f.a + 11, f.b - 11), d = range(-2.6, 2.6), n = Math.hypot(1, pathDx(s)), x = pathX(s) + d / n, z = -s + d * pathDx(s) / n, r = range(0.16, 0.5), a = Math.atan(ground(x, z - 0.3) - ground(x, z + 0.3)) / 0.6; crags.push(mat4(x, ground(x, z) - r * 0.1, z, a, rnd() * 6.3, range(-0.1, 0.1), r, r * 0.42)); }
  // 두 길이 갈리고 만나는 자리의 돌탑
  if (THRU) for (const f of STAGE.bypass ?? []) for (const s of [f.a + 13, f.b - 13]) { const n = Math.hypot(1, pathDx(s)), x = pathX(s) + f.dir * 4.9 / n, z = -s + f.dir * 4.9 * pathDx(s) / n; let y = ground(x, z) - 0.1;
    for (let i = 0; i < 7; i++) { const r = 0.62 * 0.8 ** i * range(0.9, 1.1), k = (i ? 0.1 : 0) * r; crags.push(mat4(x + range(-k, k), y + r * 0.42, z + range(-k, k), range(-0.05, 0.05), rnd() * 6.3, range(-0.05, 0.05), r, r * 0.8)); y += r * 0.7; }
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + rnd(), d = range(0.6, 1), u = x + Math.cos(a) * d, v = z + Math.sin(a) * d, r = range(0.08, 0.22); crags.push(mat4(u, ground(u, v) + r * 0.2, v, rnd(), rnd() * 6, rnd() * 0.5, r)); } }
  if (THRU) for (const f of STAGE.forks ?? []) for (let i = 0, n = (f.b - f.a) * 2.4; i < n; i++) { // 둔덕 발치와 비탈에 박힌 돌
    const s = range(f.a + 1, f.b - 1), k = forkK(s), foot = i % 3, d = (rnd() < 0.5 ? -1 : 1) * (foot ? range(1.45, 1.85) : range(0.2, 1.3)) * k, r = foot ? range(0.08, 0.26) : range(0.12, 0.3), [x, y, z] = onMound(d, s), low = Math.min(y, ...[-0.3, 0.3].flatMap(e => [ground(x + e, z), ground(x, z + e)])); stones.push(mat4(x, low + r * 0.1, z, rnd(), rnd() * 6, rnd() * 0.5, r)); }
  // 길을 막은 큰 돌과 그 둘레에 굴러떨어진 잔돌
  const big = (STAGE.movers ?? []).filter(o => o.kind === 'rock').flatMap(o => partsAt(o, 0));
  for (const b of big) for (let i = 0; i < 5; i++) { const a = rnd() * 6.3, d = b.r * range(1, 1.35), x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d, r = range(0.05, 0.17); stones.push(mat4(x, ground(x, z) + r * 0.2, z, rnd(), rnd() * 6, rnd() * 0.5, r)); }
  const rockMat = moss => { const rock = new THREE.MeshStandardMaterial({ map: tex('mossy_rock_Diffuse.webp', true), normalMap: tex('mossy_rock_nor_gl.webp'), roughness: 0.8 }); rock.userData.cap = 0.11; rock.defines.MOSS = moss;
  rock.onBeforeCompile = sh => { // 윗면에 이끼
    sh.vertexShader = 'varying vec3 vP, vN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position*.62 + instanceMatrix[3].xyz; vN = normal;');
    sh.fragmentShader = 'varying vec3 vP, vN;\n' + sh.fragmentShader.replace('#include <map_fragment>', `vec3 tw = pow(abs(vN), vec3(4.)); tw /= tw.x+tw.y+tw.z;
      diffuseColor.rgb *= texture2D(map, vP.zy).rgb*tw.x + texture2D(map, vP.xz).rgb*tw.y + texture2D(map, vP.xy).rgb*tw.z;`).replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb *= 1.9; float up = inverseTransformDirection(normalize(vNormal), viewMatrix).y, gr = dot(diffuseColor.rgb, vec3(.5));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2,.27,.07)*(.6+gr*1.6), smoothstep(.6,1.05, up + gr*.3)*MOSS);${SOAK ? ' float soak = smoothstep(.05,.75, up*.5 + .62 - gr*.55 + .35*(texture2D(map, vec2((vP.x+vP.z)*.9, vP.y*.10)).g - .3)); diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.12))*mix(.74, .40, soak);' : ''}`);
    if (SOAK) sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.66, .24, soak);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mix(normal, normalize(vNormal), soak*.25));'); // 비에 젖어 짙어지고, 물이 흘러내린 줄기마다 하늘이 비친다
  }; return rock; }, rock = rockMat('.6');
  if (big.length && THRU) for (let v = 0; v < 3; v++) instanced(scene, stoneGeometry(FINE ? 13 : 7, v + 4), rock, big.filter((_, i) => i % 3 === v).map((b, i) => mat4(b.x, ground(b.x, b.z) + b.r * 0.32, b.z, range(-0.12, 0.12), rnd() * 6.3, range(-0.12, 0.12), b.r * 1.06)), { solid: true, tint: (k, i) => k.setHSL(0.09, 0.06 + 0.12 * noise(i * 1.7, v), 0.8 + 0.2 * noise(i * 0.9, 2 + v)) });
  else if (big.length) instanced(scene, stoneGeometry(9), rock, big.map(b => mat4(b.x, ground(b.x, b.z) + b.r * 0.32, b.z, range(-0.15, 0.15), rnd() * 6.3, range(-0.15, 0.15), b.r * 1.08)), { tint: (k, i) => k.setHSL(0.1, 0.1, 0.85 + 0.15 * noise(i * 0.9, 2)) });
  if (crags.length) { const m = rockMat('.22'); for (let v = 0; v < 3; v++) instanced(scene, cragGeometry(FINE ? 9 : 5, v + 1), m, crags.filter((_, i) => i % 3 === v), { solid: true, small: true, tint: (k, i) => k.setHSL(0.09, 0.04 + 0.1 * noise(i * 0.7, v), 0.78 + 0.34 * noise(i * 0.9, 2 + v)) }); }
  const pebble = (k, i) => k.setHSL(0.09, 0.12, 0.6 + 0.3 * noise(i * 0.9, 2));
  if (HD?.rocks) { const m = hdRockMat(); HD.rocks.forEach((g, v) => instanced(scene, FINE ? g.near : thin(g.near, 0.33), m, stones.filter((_, i) => i % 6 === v), { small: true, lod: g.far, grade: 0.5, steps: TRIM && [thin(g.near, 0.33), thin(g.near, 0.12), thin(g.far, 0.25)], tint: (k, i) => k.setHSL(0.09, 0.05 + 0.16 * noise(i * 0.7, v), 0.62 + 0.36 * noise(i * 0.9, 2 + v)) })); }
  else if (THRU) for (let v = 0, steps = TRIM && farStones(); v < 3; v++) instanced(scene, stoneGeometry(FINE ? 5 : 3, v + 1), rock, stones.filter((_, i) => i % 3 === v), { small: true, steps: steps[v], grade: 0.5, tint: (k, i) => k.setHSL(AUTUMN ? 0.07 : 0.09, (AUTUMN ? 0.2 : 0.05) + 0.16 * noise(i * 0.7, v), 0.62 + 0.36 * noise(i * 0.9, 2 + v)) });
  else instanced(scene, stone, rock, stones, { small: true, tint: pebble });
}

// 길가의 작은 들꽃
function flowers(scene, sun) {
  const petal = new THREE.PlaneGeometry(0.16, 0.36, 2, 3).translate(0, 0.24, 0), p = petal.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.42; p.setX(i, p.getX(i) * Math.sin(Math.PI * (0.15 + 0.72 * y))); p.setZ(i, 0.1 * y * y); }
  petal.computeVertexNormals();
  const paintAll = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const head = mergeGeometries([...Array.from({ length: 11 }, (_, i) => paintAll(petal.clone().rotateZ(i / 11 * 6.2832), 0xffffff)), paintAll(new THREE.SphereGeometry(0.1, 10, 6).scale(1, 1, 0.5).translate(0, 0, 0.03), 0xf2b21c)]).rotateX(-1.25).translate(0, 1, 0);
  const stem = paintAll(new THREE.CylinderGeometry(0.018, 0.024, 1, 5).translate(0, 0.5, 0), 0x5d8a35);
  const tints = [0xffffff, 0xffe9a8, 0xf7c3d2, 0xd8c8f5];
  const spots = scatter(150, 3, 9, -10, GOAL_S + 16, 8).flatMap(q => Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => { const x = q.x + range(-0.5, 0.5), z = q.z + range(-0.5, 0.5); return mat4(x, ground(x, z) - 0.04, z, range(-0.1, 0.3), rnd() * 6.3, 0, range(0.5, 0.9)); }));
  if (THRU) for (const f of STAGE.forks ?? []) for (let i = 0; i < (f.b - f.a) * 0.7; i++) { const s = range(f.a + 6, f.b - 6), [x, y, z] = onMound((rnd() + rnd() - 1) * 0.9, s); spots.push(mat4(x, y - 0.04, z, range(-0.1, 0.3), rnd() * 6.3, 0, range(0.45, 0.8))); }
  const tint = (k, i) => k.set(tints[Math.floor(noise(i * 0.21, 3) * 3.99)]);
  // 구절초 흰색과 분홍, 산국 노랑, 쑥부쟁이 연보라
  if (THRU) return plant(scene, Object.assign(wildflowers(FINE), { lod: FINE && wildflowers(false), steps: TRIM && farFlowers() }), spots, 0.05, { small: true, cast: FINE, far: GRASS.value, tint: (k, i) => k.set([0xffffff, 0xffd24a, 0xffc4d6, 0xc9b4ff][Math.floor(noise(i * 0.21, 3) * 3.99)]) });
  instanced(scene, mergeGeometries([head, stem]), leafy(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 }), 0.07, sun, false, true),
    spots, { small: true, far: GRASS.value, tint });
}

// 스캔 식물: 고사리, 애기똥풀 비슷한 셀런다인
async function scans(scene, sun) {
  // 모양만 쓰고 재질은 아래에서 새로 입힌다. FBX가 찾는 원본 그림(저장소에 없음)은 빈 그림으로 돌려 404를 막는다
  const manager = new THREE.LoadingManager(); manager.setURLModifier(u => u.endsWith('.fbx') ? u : 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7');
  const load = f => new FBXLoader(manager).loadAsync(`${import.meta.env.BASE_URL}mdl/${f}.fbx`);
  const [fern, cel] = await Promise.all([THRU ? null : load('FernScan'), load('CelandineScan')]);
  const place = (root, map, spots, size, tint) => {
    root.updateMatrixWorld(true);
    const meshes = []; root.traverse(o => o.isMesh && o.geometry.attributes.position.count < 4500 && meshes.push(o));
    const mat = leafy(new THREE.MeshStandardMaterial({ map: tex(map, true), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.55, color: tint }), 0.02, sun);
    mat.userData.snow = 'smoothstep(.55,1.,sUp)*.4'; // 다 덮으면 흰 나비처럼 보여 살짝만
    meshes.forEach((o, k) => {
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld); g.computeBoundingBox();
      const b = g.boundingBox, w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
      g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2).scale(1 / w, 1 / w, 1 / w);
      instanced(scene, g, mat, spots.filter((_, i) => i % meshes.length === k).map(q => mat4(q.x, q.y - 0.05, q.z, 0, rnd() * 6.3, 0, range(...size))), { small: size[0] < 2, steps: TRIM && [0.3, 0.2, 0.15].map(k => thin(g, k)) });
    });
  };
  // 돌길에서는 카메라가 길가로 붙으니 잎이 차를 가리지 않게 물린다
  const open = d => q => q.d > d || !STAGE.movers?.some(o => o.kind === 'rock' && q.s > o.s - 10 && q.s < o.s + 5);
  const shade = scatter(60, 5.5, 17, -10, GOAL_S + 22, 11).filter(open(9));
  if (THRU) plant(scene, Object.assign(AUTUMN || SNOW ? wither(ferns(FINE), 0.8 * (AUTUMN || SNOW * 1.2)) : ferns(FINE), { steps: TRIM && farFerns().map(list => AUTUMN || SNOW ? wither(list, 0.8 * (AUTUMN || SNOW * 1.2)) : list), lod: FINE && (AUTUMN || SNOW ? wither(ferns(false), 0.8 * (AUTUMN || SNOW * 1.2)) : ferns(false)) }), shade.map(q => mat4(q.x, q.y - 0.05, q.z, 0, rnd() * 6.3, 0, range(3.2, 6))), 0.02, { small: false });
  else place(fern, 'fern_02_Leaf.png', shade, [3, 6], 0xd8e8b0);
  place(cel, 'celandine_01_Leaf.webp', scatter(210, 3.2, 10, -10, GOAL_S + 18, 8).filter(open(6.2)).filter(q => deepAt(q.x, q.z) < 0.15), [1, 2.3], 0xe6f0c8);
}

// 도착지. 1단계는 장독대 항아리 집, 2단계는 호박 집
// 참나무 숲: 길 멀리 선 큰 줄기와 길가에 떨어진 도토리
// 숲: 길 양옆의 줄기와 길 위로 늘어진 가지. 열매가 매달릴 자리를 돌려준다
function woods(scene, oak) {
  const skin = new THREE.MeshStandardMaterial({ map: tex('bark.webp', true), normalMap: tex('bark_n.webp'), vertexColors: true, roughness: 0.92 }), limbs = [[], [], []], hung = [], shapes = boughs(FINE, oak, MAPLE, KAKI);
  const trees = []; // 논에는 나무 그늘이 지지 않게 둘레를 비운다
  for (const q of scatter(90, 10, 24, -8, GOAL_S + 20, 14)) if (trees.length < 24 * longer() && !STAGE.canals.some(c => c.levee && q.s > c.a - 9 && q.s < c.b + 15) && trees.every(o => Math.hypot(o.x - q.x, o.z - q.z) > 10)) trees.push({ ...q, w: range(1.15, 2.1), a: rnd() * 6.3 });
  const light = FINE && trunks(false), stems = trunks(FINE); stems.forEach((g, v) => instanced(scene, g, skin, trees.filter((_, i) => i % 3 === v).map(q => mat4(q.x, q.y, q.z, 0, q.a, 0, q.w)), { solid: true, lod: light && light[v], tint: k => k.set(oak ? 0xe6dccb : 0xffffff) }));
  if (IVY) { atlas.ivy = ivySkin(); plant(scene, Object.assign(stems.map((g, v) => ivy(g, 501 + v * 37, FINE)), { file: 'ivy', lod: light && light.map((g, v) => ivy(g, 501 + v * 37, false)) }), trees.map(q => mat4(q.x, q.y, q.z, 0, q.a, 0, q.w)), 0, { tint: k => k.set(0xffffff) }); } // 담쟁이는 나무와 같은 자리, 같은 크기로 감긴다
  trees.forEach((q, i) => { const side = Math.sign(q.x - pathX(q.s)), home = side > 0 ? Math.PI : 0; // 길 쪽을 향한 가지일수록 많이 늘어진다
    for (let k = 0; k < 3; k++) { const yaw = home + (k - 1) * 1.0 + range(-0.25, 0.25), h = range(9.5, 13.5) + k % 2 * 2, [cx, cz] = stems[i % 3].at(h / q.w), ca = Math.cos(q.a), sa = Math.sin(q.a), m = mat4(q.x + (cx * ca + cz * sa + Math.cos(yaw) * 0.25) * q.w, q.y + h, q.z + (cz * ca - cx * sa - Math.sin(yaw) * 0.25) * q.w, range(-0.12, 0.12), yaw, 0, range(0.95, 1.25)), v = (i + k) % 3; limbs[v].push(m); shapes[v].tips.forEach((p, j) => { if ((i + j + k) % 4 === 0) hung.push(p.clone().applyMatrix4(m)); }); } });
  const far = FINE && boughs(false, oak, MAPLE, KAKI); shapes.forEach((g, v) => plant(scene, Object.assign([g], { file: KAKI ? 'crop' : 'autumn', lod: far && [far[v]] }), limbs[v], 0, { tint: (k, i) => k.set(0xffffff) }));
  return { trees, hung };
}
// 샤인머스캣 시렁: 트인 길섶을 따라 서너 칸씩 이어 세운다. 땅이 기울면 칸도 따라 기운다
function vineyard(scene) {
  const open = s => ![...STAGE.canals, ...(STAGE.fields ?? []).map(([a, b]) => ({ a, b })), ...(STAGE.bypass ?? []), ...(STAGE.forks ?? [])].some(c => s > c.a - 4 && s < c.b + 4) && !(s > STAGE.pond[0] - 6 && s < STAGE.pond[3] + 6) && !pools().some(p => Math.abs(p.s - s) < 7);
  const bays = [[], [], []], hang = [[], []], shapes = [0, 1, 2].map(v => trellis(FINE, v)), M4 = new THREE.Matrix4(); let side = 1;
  for (let s = 9; s < GOAL_S - 14; side = -side) { let n = 0; for (; n < 4 && open(s) && open(s + VINE_SPAN); n++, s += VINE_SPAN) {
    const spot = q => { const k = Math.hypot(1, pathDx(q)), d = side * 5.7, x = pathX(q) + d / k, z = -q + d * pathDx(q) / k; return new THREE.Vector3(x, ground(x, z), z); }, a = spot(s), c = spot(s + VINE_SPAN), X = c.clone().sub(a).divideScalar(VINE_SPAN), flat = Math.hypot(X.x, X.z), Z = new THREE.Vector3(-X.z / flat, 0, X.x / flat).multiplyScalar(-side); if (Math.abs(X.y) > 0.55) continue;
    const v = Math.floor(rnd() * 3), m = M4.makeBasis(X, new THREE.Vector3(0, 1, 0), Z).setPosition(a).clone(); bays[v].push(m); for (const p of shapes[v].drops) { const w = p.clone().applyMatrix4(m), k = range(0.68, 1.12); hang[Math.floor(rnd() * 2)].push(mat4(w.x, w.y, w.z, range(-0.08, 0.08), rnd() * 6.3, range(-0.08, 0.08), k)); }
  } s += n ? range(12, 24) : 5; }
  atlas.grape = grapeSkin(); const all = bays.flat(), of = i => (i < bays[0].length ? 0 : i < bays[0].length + bays[1].length ? 1 : 2);
  plant(scene, Object.assign(shapes, { file: 'grape', lod: FINE && [0, 1, 2].map(v => trellis(false, v)) }), all, 0, { tint: k => k.set(0xffffff) }, of);
  const skin = grapeMat(thruLight('', 0.36)); hang.forEach((list, v) => instanced(scene, cluster(FINE, v), skin, list, { lod: FINE && cluster(false, v), steps: TRIM && (FINE ? [cluster(true, v, [10, 7]), cluster(true, v, [7, 5]), cluster(false, v)] : [null, cluster(false, v), cluster(false, v, [5, 4])]) }));
}
// 온천 둘레: 눈이 녹아 젖은 돌이 드러나고, 물 위로 김이 피어오른다. 길이 드나드는 앞뒤는 비워 둔다
const MELT = '(1.-smoothstep(.22,.55,-vIce+(sN-.5)*.45))*'; // 녹은 정도는 ice 속성에 음수로 담는다
function hotSprings(scene, theme) {
  const rocks = [[], [], []], at = []; let i = 0;
  for (const p of pools()) {
    const cx = pathX(p.s) + p.off * Math.hypot(1, pathDx(p.s)), y = puddleY(p.s); let wide = 0;
    for (let a = 0; a < 6.28; a += 0.13, i++) { const dx = Math.cos(a), dz = Math.sin(a); let r = 0.6; while (r < 6 && ground(cx + dx * r, -p.s + dz * r) < y + 0.03) r += 0.08; if (r >= 6 || r < 1) continue; wide = Math.max(wide, Math.abs(dx * r));
      const x = cx + dx * (r + 0.12), z = -p.s + dz * (r + 0.12); if (Math.abs(pathDist(x, -z)) < 1.9) continue; // 차가 지나는 자리
      for (let k = 0; k < 2; k++) { const R = k ? range2(i + 40, 0.10, 0.22) : range2(i, 0.20, 0.46), o = k ? range2(i + 9, 0.35, 0.8) : 0, u = x + dx * o + (noise(i, 3) - 0.5) * 0.2, v = z + dz * o; rocks[(i + k) % 3].push(mat4(u, ground(u, v) + R * 0.18, v, noise(i, 5) - 0.5, i * 2.4 + k, noise(i, 9) - 0.5, R, R * 0.8, R)); } }
    at.push({ x: cx, y, z: -p.s, w: Math.min(3.4, Math.max(1.6, wide * 0.8)), d: 2.4 });
  }
  const wet = new THREE.MeshStandardMaterial({ map: tex('mossy_rock_Diffuse.webp', true), normalMap: tex('mossy_rock_nor_gl.webp'), color: 0x8d8a86, roughness: 0.34 }); wet.userData.bare = true; // 더운 김에 젖어 눈이 쌓이지 않는다
  rocks.forEach((list, v) => instanced(scene, stoneGeometry(FINE ? 6 : 3, v + 1), wet, list, { small: true, tint: (k, j) => k.setScalar(0.7 + 0.5 * noise(j * 0.9, v)) }));
  scene.add(steam(at, uTime, new THREE.Color(theme.fog).lerp(new THREE.Color(1, 1, 1), 0.75), FINE));
}
// 청사초롱: 길 양쪽에 번갈아 세운다. 차 앞의 두 등만 진짜 빛을 내고, 나머지는 빛무리로 보인다
function lanterns(scene, theme) {
  const at = [], spots = [], e = new THREE.Vector3();
  if (theme.dark) for (const q of party.lamps) { const m = mat4(q.x, q.y, q.z, 0, q.side > 0 ? Math.PI - 0.25 : 0.25, 0, 1); at.push(m); spots.push(e.copy(LAMP_AT).applyMatrix4(m).clone()); } // 어두운 밤길에는 눈사람 곁에만 켠다
  else for (let s = 12, i = 0; s < GOAL_S - 6; s += 15.5, i++) for (const side of i % 2 ? [1, -1] : [-1, 1]) {
    const x = pathX(s) + side * 5, z = -s; if (Math.abs(pathDist(x, s)) < 4.6 || surfaceAt(x, z) === 'water' || STAGE.fields?.some(f => s > f.a - 2 && s < f.b + 2) || STAGE.canals.some(c => s > c.a - 3 && s < c.b + 3)) continue;
    const m = mat4(x, ground(x, z) - 0.05, z, 0, side > 0 ? Math.PI - 0.25 : 0.25, 0, 1); at.push(m); spots.push(e.copy(LAMP_AT).applyMatrix4(m).clone()); break;
  }
  if (theme.giant) { const q = giantAt(theme, 4.2), m = mat4(q.x, q.y, q.z, 0, Math.PI - 0.9, 0, 1.25), p = e.copy(LAMP_AT).applyMatrix4(m).clone(), i = spots.findIndex(v => v.z < p.z); at.splice(i, 0, m); spots.splice(i, 0, p); } // 큰 눈사람을 비추는 등불
  instanced(scene, lanternGeometry(FINE), lanternMat(uTime), at, { lod: FINE && lanternGeometry(false) }); scene.add(lanternHalo(spots, uTime));
  if (DEPTH.k) instanced(scene, cushion(0.85, 0.26, 0.85, 3), pileMat, spots.map((p, i) => mat4(p.x, p.y + 0.60, p.z, 0, i * 2.4, 0, range(0.9, 1.1))));
  if (theme.dark) return glows(scene, spots);
  if (!FINE) return () => {};
  const lights = [0, 1].map(() => { const l = new THREE.PointLight(0xffa05a, 0, 11, 1.6); scene.add(l); return l; });
  return (t, z) => { const n = Math.max(0, spots.findIndex(p => p.z < z - 3)); for (const i of [n, n + 1]) { const p = spots[i], l = lights[i % 2]; if (!p) { l.intensity = 0; continue; } const d = z - p.z; l.position.set(p.x, p.y - 0.1, p.z); l.intensity = (NIGHT ? 26 : 5) * Math.min(1, Math.max(0, (d - 3) / 3)) * Math.min(1, Math.max(0, (33 - d) / 8)) * (0.95 + 0.05 * Math.sin(t * 9 + i)); } };
}
// 밤나무길: 둘레에 떨어진 밤송이와 알밤, 볕 드는 자리의 억새
function chestnutGrove(scene) {
  const { hung } = REAP ? { hung: [] } : woods(scene, false);
  if (KAKI) instanced(scene, kakiFruit(false), kakiMat(), hung.map(p => mat4(p.x, p.y - 0.5, p.z, range(-0.2, 0.2), rnd() * 6.3, range(-0.2, 0.2), range(0.44, 0.58))), { solid: true, tint: (k, i) => k.setRGB(1, 0.8 + 0.35 * noise(i * 0.9, 4), 0.9) });
  else if (!MAPLE) {
  const parts = fallenNuts(FINE), low = FINE && fallenNuts(false), high = low || parts, burrs = [], nuts = [], put = (list, geo, mat, lod, opts) => instanced(scene, geo, mat, list, { solid: true, small: true, lod, ...opts });
  for (const q of scatter(80, 2.7, 9, -10, GOAL_S + 14, 8)) { const r = range(0.36, 0.5), tip = rnd() < 0.7; burrs.push(mat4(q.x, q.y + r * 0.72, q.z, tip ? range(-0.6, 0.6) : range(1.6, 2.6), rnd() * 6.3, tip ? range(-0.6, 0.6) : 0, r));
    for (let i = 0, n = 1 + Math.floor(rnd() * 3.4); i < n; i++) { const a = rnd() * 6.3, d = range(0.55, 1.3), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d, k = range(0.17, 0.25); if (Math.abs(pathDist(x, -z)) > 2.3 && surfaceAt(x, z) !== 'water') nuts.push(mat4(x, ground(x, z) + k * 0.5, z, Math.PI / 2 + range(-0.4, 0.4), rnd() * 6.3, rnd() * 6.3, k)); } }
  put(burrs, parts.burr, parts.dry, low && low.burr, { solid: !TRIM, steps: TRIM && parts.tiny }); put(burrs, parts.inside, parts.shell, low && low.inside, { cast: false }); put(nuts, parts.nut, parts.shell, low && low.nut);
  const hang = hung.map(p => mat4(p.x, p.y - 0.42, p.z, Math.PI + range(-0.3, 0.3), rnd() * 6.3, range(-0.3, 0.3), range(0.42, 0.56))); instanced(scene, high.burr, parts.dry, hang, { solid: !TRIM, steps: TRIM && high.tiny, tint: (k, i) => k.set(i % 3 ? 0xd8f070 : 0xffe0a0) }); instanced(scene, high.inside, parts.shell, hang, { solid: true, cast: false }); // 높이 달린 것은 성긴 모형으로 충분하다
  }
  if (REAP) { // 가을걷이한 들: 묶어 세운 볏단과 쓰러진 단
    const spots = [[], [], []]; for (const q of scatter(64, 5.2, 15, -6, GOAL_S + 16, 11)) { const v = rnd() < 0.42 ? 0 : rnd() < 0.72 ? 1 : 2, h = range(1.9, 2.7); if (Math.abs(pathDist(q.x, q.z * -1)) > 4.8) spots[v].push(mat4(q.x, q.y - 0.06, q.z, 0, rnd() * 6.3, 0, h)); }
    plant(scene, Object.assign(sheaves(FINE), { grass: true, lod: FINE && sheaves(false) }), spots.flat(), 0.008, { tint: k => k.set(0xffffff) }, i => i < spots[0].length ? 0 : i < spots[0].length + spots[1].length ? 1 : 2);
  }
  const plume = Object.assign(silverGrass(FINE), { grass: true, lod: FINE && silverGrass(false) }), reeds = []; for (const q of scatter(34, 5.4, 13, -10, GOAL_S + 18, 10)) for (let i = 0; i < 3; i++) { const x = q.x + range(-0.9, 0.9), z = q.z + range(-0.9, 0.9), h = range(3.2, 5); if (Math.abs(pathDist(x, -z)) > 4.6) reeds.push(mat4(x, ground(x, z) - 0.05, z, range(-0.06, 0.06), range(-0.5, 0.5), 0, h)); }
  plant(scene, plume, reeds, 0.05, { small: true, tint: k => k.set(0xffffff) });
}
const kakiMat = () => (atlas.crop ??= { map: tex('crop.webp', true), normalMap: tex('crop_n.webp') }, crops.fruitMat ??= new THREE.MeshPhysicalMaterial({ map: atlas.crop.map, normalMap: atlas.crop.normalMap, vertexColors: true, side: THREE.DoubleSide, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3 }));
const falling = scene => { const fall = leafFall(scene, fallenLeaves(false, STAGE.theme === 'oak', MAPLE, KAKI), plantMat({ ...atlas[KAKI ? 'crop' : 'autumn'], sway: 0, light: thruLight('', 1), uTime, uFar: GRASS }), leafTint, (x, z) => ground(x, z), FINE ? 26 : 14); return (t, z) => fall(t, z, wz => pathX(-wz)); };
// 겨울 길가: 빨간 열매 떨기와 마른 억새
function winterPlants(scene, men) {
  const red = []; for (const q of scatter(46, 3.6, 11, -8, GOAL_S + 16, 9)) red.push(mat4(q.x, q.y - 0.05, q.z, range(-0.08, 0.08), rnd() * 6.3, range(-0.08, 0.08), range(1.6, 3)));
  plant(scene, Object.assign(berries(FINE), { grass: true, lod: FINE && berries(false) }), red, 0.02, { small: true, tint: k => k.set(0xffffff) });
  if (men) snowmen(scene, scatter(3, 3.7, 4.9, 20, GOAL_S - 30, 9).map((q, i) => ({ x: q.x, y: q.y - 0.1 + deepAt(q.x, q.z) * 0.8, z: q.z, r: pathYaw(-q.z) - Math.sign(pathDist(q.x, -q.z)) * 0.45, k: i % 3 === 2 ? 0.95 : 1.35 })), FINE);
  const reeds = []; for (const q of scatter(26, 5.4, 13, -10, GOAL_S + 18, 10)) for (let i = 0; i < 2; i++) { const x = q.x + range(-0.9, 0.9), z = q.z + range(-0.9, 0.9); if (Math.abs(pathDist(x, -z)) > 4.6) reeds.push(mat4(x, ground(x, z) - 0.05, z, range(-0.06, 0.06), range(-0.5, 0.5), 0, range(2.8, 4.4))); }
  plant(scene, Object.assign(silverGrass(FINE), { grass: true, lod: FINE && silverGrass(false) }), reeds, 0.05, { small: true, tint: k => k.set(0xffffff) });
}
// 크리스마스 밤길: 반짝이는 트리와 눈사람을 번갈아 세운다. 어둠 속에서 다음에 갈 곳을 알려 주는 길잡이다
const party = { trees: [], men: [], lamps: [] }, nearby = (list, x, z, r) => list.some(q => Math.hypot(q.x - x, q.z - z) < r);
function merry(scene, rich) { // rich: 휴대폰도 정밀한 트리를 쓴다. 삼각형 수는 휴대폰 부담에 거의 영향이 없다
  const open = (x, z, gap) => { const s = -z; return deepAt(x, z) > 0.1 && Math.abs(pathDist(x, s)) > gap && !STAGE.canals.some(c => s > c.a - 5 && s < c.b + 5) && !pools().some(p => Math.abs(s - p.s) < 6) && !(s > STAGE.pond[0] - 5 && s < STAGE.pond[3] + 5); };
  const put = (list, s0, side, d, gap, k) => { for (const [ds, m] of [[0, 1], [4, 1], [-4, 1], [0, -1], [8, 1], [-8, 1], [4, -1]]) { const s = s0 + ds, dir = side * m, x = pathX(s) + dir * d * Math.hypot(1, pathDx(s)), z = -s; if (!open(x, z, gap)) continue; const q = { x, y: ground(x, z) + deepAt(x, z) * 0.75, z, s, side: dir, k, r: pathYaw(s) - dir * 0.45 }; list.push(q); return q; } };
  for (let s = 20, i = 0; s < GOAL_S - 24; s += 30, i++) {
    const side = i % 4 < 2 ? 1 : -1;
    if (i % 2 === 0) put(party.trees, s, side, 6.4 + 1.2 * noise(i * 1.7, 3), 5, range2(i, 1.0, 1.5));
    else { const q = put(party.men, s, side, 4.5, 3.9, i % 4 === 1 ? 1.45 : 1.1); if (q) party.lamps.push({ ...q, x: q.x + q.side * 1.7, z: q.z + 2.3, y: ground(q.x + q.side * 1.7, q.z + 2.3) + deepAt(q.x + q.side * 1.7, q.z + 2.3) * 0.75 }); }
  }
  for (const side of [-1, 1]) { const x = HOUSE.x + side * 6.5, z = HOUSE.z + 5.5; if (Math.abs(pathDist(x, -z)) > 4) party.trees.push({ x, y: ground(x, z), z, s: -z, side, k: 1.7, r: 0 }); } // 집 앞에서 맞아 주는 큰 트리
  snowmen(scene, party.men, FINE); xmasTrees(scene, party.trees, { fine: rich, uTime });
}
// 트리와 등불의 빛. 가까운 둘만 진짜로 둘레를 비추고, 내리는 눈도 그 빛에 물든다
function glows(scene, lamps) {
  const all = [...party.trees.map(q => ({ p: new THREE.Vector3(q.x - q.side * 2.1, q.y + TREE_H * q.k * 0.40, q.z + 2.4), c: 0xffc890, k: 18 * q.k })), ...lamps.map(p => ({ p: p.clone().add(new THREE.Vector3(0, -0.1, 0)), c: 0xffb87c, k: 15 }))].sort((a, b) => b.p.z - a.p.z);
  const lights = (FINE ? [0, 1] : [0]).map(() => { const l = new THREE.PointLight(0xffffff, 0, 13, 1.5); scene.add(l); return l; });
  return (t, z) => { const n = Math.max(0, all.findIndex(q => q.p.z < z - 1)), ease = lights.length > 1 || !n ? 1 : Math.min(1, (all[n - 1].p.z - z + 1) / 9); for (const i of [n, n + 1]) { const q = all[i], j = i % 2, l = lights[FINE ? j : i - n], u = headlight.near.value[j]; if (!q) { u.w = 0; if (l) l.intensity = 0; continue; }
    const d = z - q.p.z, k = Math.min(1, Math.max(0, (d - 1) / 3)) * Math.min(1, Math.max(0, (44 - d) / 10)) * (0.96 + 0.04 * Math.sin(t * 1.7 + i * 2)); u.set(q.p.x, q.p.y, q.p.z, k * q.k / 20); if (l) { l.position.copy(q.p); l.color.set(q.c); l.intensity = q.k * k * ease; } } }; // ease: 등이 하나뿐인 휴대폰에서는 다음 불빛으로 서서히 옮겨 간다
}
// 눈 덮인 숲길: 길섶의 눈 이불 덤불, 그 뒤의 전나무, 멀찍이 선 굵은 나무 밑동
function snowWoods(scene) {
  const near = [], firs = [], stems = [], R = (i, a, b) => range2(i, a, b), lamp = (s, side) => Math.abs(((s - 12) % 15.5 + 15.5) % 15.5 - 7.75) > 6.2 && side;
  const free = (x, z, gap) => { const s = -z; return deepAt(x, z) > 0.12 && Math.abs(pathDist(x, s)) - LANE * forkK(s) > gap && Math.abs(bypassDist(x, s)) > gap && fieldK(s) < 0.05 && Math.hypot(x - HOUSE.x, z - HOUSE.z) > 11 && !nearby(party.trees, x, z, 3.4) && !nearby(party.men, x, z, 2.4) && !nearby(party.lamps, x, z, 1.3) && !STAGE.canals.some(c => s > c.a - (c.jump ? 7 : 2.5) && s < c.b + (c.jump ? 7 : 2.5)) && !pools().some(p => Math.abs(s - p.s) < 4.6) && !(s > STAGE.pond[0] - 4 && s < STAGE.pond[3] + 4) && !STAGE.movers?.some(o => (o.kind === 'snowball' && Math.abs(s - o.s) < 3) || (o.kind === 'rock' && s > o.s - 10 && s < o.s + 5)); };
  const put = (list, i, s, side, d, h, gap, sink) => { const x = pathX(s) + side * d * Math.hypot(1, pathDx(s)), z = -s; if (free(x, z, gap)) list.push(mat4(x, ground(x, z) + deepAt(x, z) * sink, z, R(i + 7, -0.06, 0.06), i * 2.4, R(i + 13, -0.06, 0.06), h, h * R(i + 3, 0.85, 1.1), h)); };
  for (let i = 0, s = -8; s < GOAL_S + 20; i++, s += 1.45) for (const side of [-1, 1]) {
    const j = i * 2 + (side > 0 ? 1 : 0); if (noise(s * 0.16 + side * 20 + 40, 7) > 0.30 && !lamp(s, side)) put(near, j, s, side, R(j, 2.75, 4.4), R(j + 31, 0.9, 1.7), 2.6, 0.3); // 등불 앞은 비운다
    if (i % 2) put(near, j + 500, s, side, R(j + 5, 6.2, 11), R(j + 41, 1.8, 3.2), 5, 0.3);
    if (i % 5 === 2) put(firs, j, s, side, R(j + 9, 8.5, 17), R(j + 17, 5, 11), 7, 0.6);
    if (i % 6 === 4) put(stems, j, s, side, R(j + 21, 9.5, 19), R(j + 23, 1.2, 2.2), 8.5, 0);
  }
  const green = greenMat(), lay = (make, list) => { const top = FINE ? 2 : 1, low = make(top - 1), least = FINE ? make(0) : low, steps = (v, k) => TRIM && [low[v][k], least[v][k], least[v][k]], opts = { crisp: FINE ? FAR_LOD : 8, far: 120 }; make(top).forEach((g, v, all) => { const own = list.filter((_, i) => i % all.length === v); instanced(scene, g.green, green, own, { ...opts, steps: steps(v, 'green'), lod: low[v].green }); instanced(scene, g.snow, pileMat, own, { ...opts, steps: steps(v, 'snow'), lod: low[v].snow }); }); };
  lay(k => [snowBush(411, k), snowBush(733, k), snowBush(958, k)], near); lay(k => [snowFir(127, k), snowFir(642, k)], firs);
  const skin = new THREE.MeshStandardMaterial({ map: tex('bark.webp', true), normalMap: tex('bark_n.webp'), vertexColors: true, roughness: 0.92 }), light = FINE && trunks(false); trunks(FINE).forEach((g, v) => instanced(scene, g, skin, stems.filter((_, i) => i % 3 === v), { solid: true, lod: light && light[v] }));
}
// 참나무 숲: 떨어진 도토리와 깍정이, 가지에 달린 도토리, 나무 밑동의 버섯 무더기
function oakGrove(scene) {
  const { trees, hung } = woods(scene, true), nut = nutGeometry(FINE ? 22 : 12, FINE ? 30 : 16), cup = cupGeometry(FINE ? 30 : 14, FINE ? 104 : 48), low = FINE && [nutGeometry(10, 14), cupGeometry(12, 40)], nutM = nutMat(), cupM = cupMat();
  const spots = scatter(125, 2.5, 8, -10, GOAL_S + 10, 8), lying = [], bare = [], caps = []; spots.forEach((q, i) => { const k = range(0.18, 0.3), m = (dy, ...e) => mat4(q.x, q.y + dy, q.z, ...e, k); if (i % 5 === 3) caps.push(m(0.62 * k, Math.PI + range(-0.3, 0.3), rnd() * 6.3, range(-0.3, 0.3))); else (i % 5 === 1 ? bare : lying).push(m(k * 0.8, Math.PI / 2 + range(-0.3, 0.3), 0, rnd() * 6.3)); });
  instanced(scene, nut, nutM, [...lying, ...bare], { solid: true, small: true, lod: low && low[0] }); instanced(scene, cup, cupM, [...lying, ...caps], { solid: true, small: true, lod: low && low[1] });
  const hang = hung.flatMap(p => [-0.3, 0.3].map(d => mat4(p.x + d, p.y - 0.35, p.z + d * 0.4, d * 0.7, rnd() * 6.3, -d, range(0.26, 0.34)))), [hn, hc] = low || [nut, cup]; instanced(scene, hn, nutM, hang, { solid: true, tint: (k, i) => k.set(i % 3 ? 0xffffff : 0xb8d070) }); instanced(scene, hc, cupM, hang, { solid: true });
  const caps3 = []; trees.forEach((q, i) => { for (let j = 0; j < 2; j++) { const a = rnd() * 6.3, d = q.w * range(1.7, 2.4), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d; caps3.push(mat4(x, ground(x, z), z, 0, rnd() * 6.3, 0, range(0.45, 0.85))); } });
  for (const q of scatter(38, 3.4, 8, -8, GOAL_S + 12, 9)) caps3.push(mat4(q.x, q.y, q.z, range(-0.1, 0.1), rnd() * 6.3, range(-0.1, 0.1), range(0.26, 0.5)));
  plant(scene, Object.assign(mushrooms(FINE), { grass: true, lod: FINE && mushrooms(false) }), caps3, 0, { small: true, tint: k => k.set(0xffffff) });
}
function oaks(scene) {
  const lo = new THREE.Color(0x2c2018), hi = new THREE.Color(0x8d7355), moss = new THREE.Color(0x6f7d34);
  const bark = surface(34, 48, (u, v) => {
    const a = -v * Math.PI * 2, y = u ** 1.6 * 58 - 1.5, cx = Math.cos(a), cz = Math.sin(a), ridge = Math.abs(noise(cx * 5 + 30 + noise(y * 0.5, 3) * 0.6, cz * 5 + 30 + y * 0.09) * 2 - 1), fine = noise(cx * 14 + 50, cz * 14 + y * 0.8 + 50);
    const root = Math.exp(-Math.max(0, y + 0.5) * 0.55) * (0.35 + 0.45 * Math.cos(a * 5 + 1)), r = (1 - 0.35 * u) * (1 + root) + 0.16 * ridge + 0.05 * fine;
    return [cx * r, y, cz * r, lo.clone().lerp(hi, Math.min(1, ridge * 1.5 + fine * 0.25)).lerp(moss, 0.6 * Math.exp(-Math.max(0, y) * 0.22) * ss(0.35, 0.7, noise(cx * 3 + 9, y * 0.6))), u, v];
  });
  instanced(scene, bark, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), scatter(26, 13, 26).map(q => { const w = range(1.7, 2.9); return mat4(q.x, q.y, q.z, range(-0.04, 0.04), rnd() * 6.3, range(-0.04, 0.04), w, range(0.85, 1.1), w); }));
  // 알맹이와 깍정이는 같은 자리에 같은 난수로 눕힌다
  const lying = scatter(120, 2.4, 8, -10, GOAL_S + 10, 8).map(q => { const k = range(0.2, 0.34); return mat4(q.x, q.y + k * 0.8, q.z, Math.PI / 2 + range(-0.3, 0.3), 0, rnd() * 6.3, k); });
  instanced(scene, nutGeometry(12, 16), nutMat(), lying, { solid: true, small: true }); instanced(scene, cupGeometry(16, 52), cupMat(), lying, { solid: true, small: true, cast: false });
}
function house(scene, warm = 0) { // warm: 도착하기 전에도 켜 두는 불빛
  const dusk = isPumpkin(), oak = STAGE.theme === 'oak';
  const g = new THREE.Group(); g.position.set(HOUSE.x, ground(HOUSE.x, HOUSE.z), HOUSE.z); g.rotation.y = HOUSE.yaw; scene.add(g);
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const V = (x, y) => new THREE.Vector2(x, y);
  const body = new THREE.LatheGeometry(new THREE.SplineCurve([V(0.62, 0), V(0.88, 0.45), V(1, 1.05), V(0.92, 1.6), V(0.7, 1.95), V(0.72, 2.05), V(0.78, 2.08)]).getPoints(TRIM ? 24 : 40), THRU && FINE && !TRIM ? 112 : 56);
  const lid = oak ? cupGeometry().scale(1.1, 1.35, 1.1) : new THREE.LatheGeometry(new THREE.SplineCurve([V(0.86, 0), V(0.88, 0.08), V(0.6, 0.24), V(0.2, 0.34), V(0.17, 0.44), V(0.001, 0.47)]).getPoints(28), 48);
  const skins = THRU && !dusk && [jarSkin(true, !FINE), jarSkin(false, true)], glaze = (c, k = 0) => skins ? new THREE.MeshPhysicalMaterial({ ...skins[k], bumpScale: 2.2, color: new THREE.Color().setRGB(...(c === 0x4a2616 ? [1.0, 1.0, 1.0] : [1.8, 1.65, 1.4])), roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.28, side: THREE.DoubleSide }) : new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.25, side: THREE.DoubleSide });
  const dark = glaze(oak ? 0x9a5a20 : 0x4a2616), ochre = glaze(oak ? 0xb87a34 : 0x7d4522), cupM = oak && cupMat(), caps = THRU && new Map([[dark, glaze(0x4a2616, 1)], [ochre, glaze(0x7d4522, 1)]]);
  const squash = THRU ? gourd(9, { ribs: 12, depth: 0.14, wild: 0.6, fine: FINE }) : pumpkinGeometry(1, 12, 72, 32), peel = THRU && dusk && rindMat(), rind = c => peel ? Object.assign(peel.clone(), { color: new THREE.Color(c).lerp(new THREE.Color(0xffffff), c === 0xd9661a ? 0.78 : 0.45) }) : new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.4 });
  const stalkGeo = new THREE.LatheGeometry([V(0.3, 0), V(0.2, 0.1), V(0.13, 0.3), V(0.12, 0.5), V(0.16, 0.56), V(0.001, 0.57)], 9), stalkMat = THRU ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ color: 0x6f7436, roughness: 0.8 }), peg = THRU ? gourdStem(3, FINE) : stalkGeo;
  const pot = (x, z, r, m) => {
    if (dusk) { const q = r * 1.22; add(squash, rind(m === dark ? 0xd9661a : 0xe89a2c), x, 0.3 + q * 0.72, z).scale.set(q, q * 1.12, q); const l = add(peg, stalkMat, x, 0.3 + q * (0.72 + 0.66 * 1.12), z); if (THRU) l.rotation.y = x; l.scale.setScalar(r); return l; } add(body, m, x, 0.35, z).scale.setScalar(r); const l = add(lid, cupM || (caps && caps.get(m)) || m, x, 0.35 + (oak ? 1.5 : 2.06) * r, z); l.scale.setScalar(r); if (DEPTH.k) add(cushion(1.72, 0.52, 1.72, x), pileMat, x, 0.35 + 2.17 * r, z).scale.setScalar(r); return l; };
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex('mossy_rock_Diffuse.webp', true), roughness: 0.85, color: 0xcfc4b4 });
  if (THRU) { // 막돌로 두른 장독대
    stoneMat.color.setRGB(1.75, 1.62, 1.45); stoneMat.onBeforeCompile = sh => { // 세 방향에서 무늬를 입혀 옆면이 늘어나지 않게 한다
      sh.vertexShader = 'varying vec3 vP, vN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position*.42; vN = normal;');
      sh.fragmentShader = 'varying vec3 vP, vN;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'vec3 tw = pow(abs(vN), vec3(4.)); tw /= tw.x+tw.y+tw.z; diffuseColor.rgb *= texture2D(map, vP.zy).rgb*tw.x + texture2D(map, vP.xz).rgb*tw.y + texture2D(map, vP.xy).rgb*tw.z;');
    };
    add(slab(3, FINE).scale(6.1, 2.7, 6.1), stoneMat, 0, 0, -1.6);
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.2832; if (Math.cos(a) > 0.95) continue; const k = noise(i * 3.1, 5), // 문 앞 디딤돌 자리는 비운다
      s = 0.62 + 0.5 * k, m = add(stoneGeometry(TRIM ? 4 : FINE ? 6 : 3, 1 + i % 3), stoneMat, Math.sin(a) * (6.35 + 0.3 * k), 0.02 + 0.12 * k, -1.6 + Math.cos(a) * (6.35 + 0.3 * k)); m.scale.set(s * 1.15, s * 0.85, s * 0.9); m.rotation.y = a + k; }
  } else add(new THREE.CylinderGeometry(6.4, 6.8, 0.8, 9), stoneMat, 0, 0, -1.6);
  const R = 2.7, main = pot(0, 0, R, dark);
  pot(-4.1, -1.6, 1.5, ochre); pot(4, -2, 1.9, dark); pot(-2.6, -4.6, 2, dark); pot(2.4, -5, 1.6, ochre);

  const wood = new THREE.MeshStandardMaterial({ color: 0x9a6a3c, roughness: 0.7 }), blue = new THREE.MeshStandardMaterial({ color: 0x2f5f8a, roughness: 0.5 }), brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.9, roughness: 0.3 });
  const front = R * (dusk ? 1.2 : 0.93); // 항아리 배 앞면
  const door = new THREE.Group(); door.position.set(0, 1.75, front); g.add(door);
  const flat = new THREE.CylinderGeometry(1, 1, 0.3, THRU ? 72 : 40).rotateY(THRU ? Math.PI / 2 : 0).rotateX(Math.PI / 2);
  if (THRU) { // 칠이 벗겨진 널문, 둥근 문틀, 못 박은 쇠띠
    Object.assign(wood, planks(5, 0x8a5c34, null, 8), { bumpScale: 3 }).color.set(0xffffff); Object.assign(blue, planks(6, 0x8a6a48, '#2f628c', 5), { bumpScale: 4, roughness: 0.62 }).color.set(0xffffff); brass.color.set(0xa87a34); brass.roughness = 0.42;
    add(new THREE.TorusGeometry(1.08, 0.1, 14, 72), wood, 0, 0, 0.16, door); for (const y of [-0.45, 0.45]) for (let i = -2; i <= 2; i++) add(new THREE.SphereGeometry(0.036, 10, 6), brass, i * 0.34, y, 0.255, door);
    add(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 24).rotateX(Math.PI / 2), brass, 0.62, 0, 0.22, door);
  }
  if (THRU && dusk) add(new THREE.TorusGeometry(1.17, 0.13, 12, 72), new THREE.MeshStandardMaterial({ color: 0xd99a4e, roughness: 0.8 }), 0, 0, -0.02, door); // 문을 파낸 자리에 드러난 속살
  add(flat, wood, 0, 0, 0, door).scale.set(1.12, 1.12, 1); add(flat, blue, 0, 0, 0.06, door).scale.set(0.98, 0.98, 1);
  for (const y of [-0.45, 0.45]) add(new THREE.BoxGeometry(1.6, 0.1, 0.05), brass, 0, y, 0.22, door);
  add(new THREE.SphereGeometry(0.1, 14, 10), brass, 0.62, 0, 0.3, door);
  const winY = dusk ? 3.7 : 3.75, winR = R * (dusk ? (THRU ? 1.14 : 1.03) : 0.93);
  const glow = new THREE.MeshStandardMaterial({ color: 0x2a2018, emissive: 0xffa63d, emissiveIntensity: 3 * warm });
  for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.rotation.y = s * 0.68; g.add(w);
    add(flat, wood, 0, winY, winR, w).scale.set(0.5, 0.5, 1); add(flat, glow, 0, winY, winR + 0.05, w).scale.set(0.4, 0.4, 1);
    add(new THREE.BoxGeometry(0.8, 0.06, 0.06), wood, 0, winY, winR + 0.22, w); add(new THREE.BoxGeometry(0.06, 0.8, 0.06), wood, 0, winY, winR + 0.22, w);
  }
  [[0, 4.1, 0.95], [0.5, 5.4, 0.75], [-0.3, 6.6, 0.65]].forEach(([x, z, r], i) => add(THRU ? slab(i * 2 + 1, FINE).scale(r, 1, r) : new THREE.CylinderGeometry(r, r * 1.08, 0.3, 10), stoneMat, x, z < 5 ? 0.42 : 0.12, z));
  const lamp = new THREE.PointLight(0xffa040, 45 * warm, 16, 1.6); lamp.position.set(0, 3.4, front + 1.8); g.add(lamp);
  const lidY = main.position.y;
  main.userData.moves = true; mergeParts(g);
  if (TRIM) g.traverse(m => { if (m.isMesh && m.geometry.index?.count > 3000) lands.push({ m, b: HOUSE.z, geos: [m.geometry, thin(m.geometry, 0.08)], at: [45, Infinity] }); }); // 멀리 보이는 집은 윤곽만 남긴다
  g.updateMatrixWorld(true);
  return {
    group: g,
    // 현관 디딤돌 윗면의 자리
    doorstep: i => g.localToWorld(new THREE.Vector3((i - 2.5) * 0.27, 0.57, 4.2 + (i % 2) * 0.32)),
    chimney: () => g.localToWorld(new THREE.Vector3(0, lidY + 0.6, 0)),
    // k: 0 닫힘/꺼짐, 1 불 켜짐. pop: 뚜껑 들썩임
    set(k, pop) { k = Math.max(k, warm); glow.emissiveIntensity = (dusk ? 5 : 3) * k; lamp.intensity = (dusk ? 16 : 45) * k; main.position.y = lidY + pop * 0.5; main.rotation.z = pop * 0.12; },
  };
}

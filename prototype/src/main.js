import '@fontsource/jua';
import { t as tr } from './lang.js'; // 이 파일에서는 t가 시간이라 다른 이름으로 쓴다
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { createSim, autopilot, SIZE } from './sim.js';
import { createTraces } from './traces.js';
import './install.js';
import { fogAt, pathX, bypassDist, height, GOAL_S, HOUSE, STAGE, CM_PER_UNIT, WATER_Y, clamp, setStage, roughAt } from './track.js';
import { STAGES } from './stages.js';
import { THEMES } from './theme.js';
import { buildWorld, headlight, snowCover, uTime } from './world.js';
import { leanShadows } from './merge.js';
import { sortCasters, stillShadows } from './shadows.js';
import { buildMovers } from './movers.js';
import { buildPaddies } from './paddy.js';
import { buildPickup } from './pickup.js';
import { createPost } from './post.js';
import { lightShaft } from './shaft.js';
import { drawOrder } from './pack.js';
import { createAudio } from './audio.js';
import { createAdapt, gpuName, LAPTOP, PHONE, pickTier, stepDown } from './adapt.js';
import { CARS, load, nextStage, store, specOf, lookOf, reward, record, starsOf } from './garage.js';
import { stageHint, downhillHint, rushHint, waterSpotHint, lowWaterHint } from './hints.js';
import { createMenu, $, el, won, stars } from './menu.js';
import { createMinimap } from './minimap.js';
import { BOLT, createStorm } from './storm.js';
import { fogBank } from './fogbank.js';
import { preload, uploadTextures } from './tex.js';
import { thinReady } from './mapdetail.js';
import { preloadHd } from './hdground.js';
import { GEARS, REACH, STOP, WHEEL, coast, notch, stickInput, wheelInput } from './stick.js';

const params = new URLSearchParams(location.search), BASE = import.meta.env.BASE_URL;
const save = load(localStorage);
if (import.meta.env.DEV) { save.free = true; save.cars = Object.keys(CARS); save.money = Math.max(save.money, 99999); } // 개발 서버에서만 모든 차와 코스를 연다. 배포판에는 들어가지 않는다
const stageNo = clamp((parseInt(params.get('stage')) || nextStage(save, STAGES.length) + 1) - 1, 0, STAGES.length - 1); setStage(stageNo);
const theme = THEMES[STAGE.mood ?? STAGE.theme] ?? THEMES.dawn, auto = params.has('auto'), phone = matchMedia('(pointer: coarse)').matches, q = params.get('q');
const tier = pickTier(q, phone, gpuName, localStorage), low = tier === 'low', lite = tier !== 'high'; // 화질 세 단계(adapt.js). ?q=high, mid, low로 직접 고른다. phone은 조작 방식, lite는 화질이다
const dirt = !['rain', 'dew', 'snow', 'autumn'].some(k => theme[k]); // 마른 흙길 코스. 젖은 길, 눈길, 낙엽길은 땅의 결이 달라 예전 흙길을 쓴다
const hd = dirt && !low ? new Set((params.get('look') ?? '').split(/[ ,]+/)) : null; if (hd && !hd.has('plain')) { hd.add('ground'); preloadHd(); } preload(stageNo, hd?.has('ground')); if (stageNo) hd?.delete('water'); // 스캔한 흙길과 돌(ground)이 기본이고 ?look=plain이면 예전 흙길. water는 맑은 물과 햇빛 그물 시험판(1코스만)

// 빛이 닿지 않는 화소(전조등 밖, 완전히 그늘진 곳)는 그 빛의 반사를 셈하지 않는다. 더해질 값이 0이라 그림은 같다
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight,', 'if ( directLight.color != vec3( 0. ) ) RE_Direct( directLight,');
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: low, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, low || (lite && !phone) ? 1 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = theme.exposure;
renderer.shadowMap.enabled = true; if (lite) renderer.setOpaqueSort(drawOrder); renderer.info.autoReset = false;

const FOG = theme.fog, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.2, 260);
camera.layers.enable(1);
scene.fog = new THREE.FogExp2(FOG, theme.fogD);
const sunDir = new THREE.Vector3(...theme.dir).normalize();
const sun = new THREE.DirectionalLight(theme.sun, theme.sunI); sun.castShadow = !theme.dark;
const SH = low ? 1024 : lite ? 2048 : 4096, SW = lite ? 25 : 30; sun.shadow.mapSize.set(SH, SH); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3;
Object.assign(sun.shadow.camera, { left: -SW, right: SW, top: SW, bottom: -SW, near: 1, far: 140 });
const hemi = new THREE.HemisphereLight(...theme.hemi); scene.add(sun, sun.target, hemi);
// 하늘: 해나 달, 흐르는 구름, 별, 안개 너머 먼 언덕 세 겹
// 뭉게구름: 바닥은 평평하고 위로 몽글몽글 솟는다. 해 쪽은 희고 반대쪽과 바닥은 푸르스름하다
const HEAP = `
      { float t=a+uTime*.0011, tall=smoothstep(.40,.72,n(vec2(t*3.6+1.3,2.)))*(.05+.24*n(vec2(t*2.3,9.))), base=.085+.02*n(vec2(t*3.,5.)); vec2 q=vec2(t*8.,y*9.);
        if(tall>.0 && y<base+tall+.12){ float w=fbm(q*1.3+3.), up=(y-base)/max(tall,.02), puff=(1.-abs(2.*fbm(q*1.9+w)-1.))*.55+(1.-abs(2.*fbm(q*4.3+w*2.)-1.))*.28;
          float body=1.02-up+(puff-.62)*1.5, m=smoothstep(.0,.16,body)*smoothstep(-.10,.10,(y-base)/.05+(w-.5)*.8);
          vec2 to=normalize(vec2(atan(sun.x,-sun.z)-a+.001,.9))*.13; float w2=fbm((q+to)*1.3+3.), puff2=(1.-abs(2.*fbm((q+to)*1.9+w2)-1.))*.55+(1.-abs(2.*fbm((q+to)*4.3+w2*2.)-1.))*.28;
          float lum=clamp(.62+(puff-puff2)*1.9+(up-.45)*.42,0.,1.); vec3 heap=mix(top*.35+fog*.42, sunC*.22+vec3(.52,.55,.60), lum); c=mix(c,heap,m*.94); } }`;
// 은하수: 비스듬한 띠를 따라 별먼지와 어두운 틈, 잔별이 모인다. 가끔 별똥별이 지난다
const GALAXY = `
      { float q=dot(d,normalize(vec3(.62,.42,.27))), along=dot(d,normalize(vec3(-.52,.80,-.12))), k=fbm(vec2(along*5.,q*9.)), band=exp(-pow((q+(k-.5)*.16)/.19,2.)), rift=smoothstep(.30,.62,fbm(vec2(along*7.+3.,q*22.)))*exp(-pow((q+.02)/.085,2.));
        float dust=band*(.35+.9*fbm(vec2(along*11.,q*16.)+5.))*(1.-.72*rift); c+=(vec3(.080,.112,.205)*dust+vec3(.135,.095,.085)*pow(dust,3.))*smoothstep(.03,.30,y);
        for(int i=0;i<2;i++){ float z=i<1 ? 62. : 105.; vec2 g=vec2(atan(d.x,-d.z)*z,d.y*z*1.1), f=fract(g)-.5; float r=h(floor(g)+float(i)*7.); vec2 o=(vec2(h(floor(g)+3.),h(floor(g)+9.))-.5)*.5; c+=mix(vec3(.62,.76,1.),vec3(1.,.86,.70),h(floor(g)+21.))*step(.91-.13*band,r)*smoothstep(.30,.0,length(f-o))*(.12+.85*pow(h(floor(g)+13.),3.))*(.75+.25*sin(uTime*3.+r*700.))*smoothstep(.05,.25,y); }
        float t=uTime/7., id=floor(t), u=fract(t)*7.; if(u<.9){ vec2 p0=vec2(-.45+.9*h(vec2(id,1.)),.34+.16*h(vec2(id,2.))), dir=normalize(vec2(h(vec2(id,3.))<.5?1.:-1.,-.42)), a2=vec2(atan(d.x,-d.z),d.y)-p0-dir*u*.42; float l=-dot(a2,dir), w=abs(dot(a2,vec2(-dir.y,dir.x))); c+=vec3(.9,.95,1.)*2.2*smoothstep(.0035,.0,w)*smoothstep(.17,.0,l)*step(0.,l)*sin(3.14*u/.9); } }`;
// 무지개: 해를 등진 쪽 42도 둘레에 뜬다. 안쪽은 환하고, 바깥에 색 차례가 뒤집힌 흐린 쌍무지개가 있다
const BOW = `
      { float g=degrees(acos(clamp(-dot(d,sun),-1.,1.))), veil=.45+.75*smoothstep(.25,.7,fbm(vec2(a*2.2+4.,y*5.))), foot=smoothstep(-.02,.05,d.y)*smoothstep(.52,.10,y);
        #define HUE(t) (exp(-pow(((t)-vec3(.84,.52,.20))/vec3(.21,.20,.19),vec2(2.).xxx))+vec3(.32,.0,.12)*exp(-pow(((t)-.02)/.12,2.)))
        float t=(g-39.8)/2.9, u=(54.2-g)/4.2; c*=1.-.10*smoothstep(42.4,44.,g)*smoothstep(51.5,49.5,g)*foot; c+=sunC*.055*smoothstep(41.,34.,g)*foot;
        c+=(HUE(t)*step(-.5,t)*step(t,1.6)*.34+HUE(u)*step(-.5,u)*step(u,1.6)*.075)*veil*foot*sunC; }`;
// 보름달: 지평선 가까이 커다랗고 노랗게. 바다 무늬와 달무리가 있다
const MOON = `
      { vec3 r=normalize(cross(sun,vec3(0.,1.,0.))), u=cross(r,sun); vec2 q=vec2(dot(d,r),dot(d,u))/.078; float l=length(q); disc=0.;
        float sea=smoothstep(.36,.66,fbm(q*1.5+vec2(3.7,1.2))+.12*q.x*-1.), spot=fbm(q*6.+9.); vec3 face=mix(vec3(1.,.83,.52),vec3(.42,.32,.21),sea)*(.86+.28*spot)*(1.-.30*l*l*l);
        c+=vec3(1.,.72,.38)*(.085*exp(-max(l-1.,0.)*1.3)+.022*exp(-pow((l-4.2)/.7,2.))); c=mix(c,face*.62,smoothstep(1.015,.985,l)*step(0.,dot(d,sun))); }`;
// 구름바다: 먼 산허리에 깔려 봉우리만 섬처럼 떠오른다. 해 쪽 마루가 밝고 골은 푸르스름하다
const SEA = `
      for(int i=0;i<4;i++){ float f=float(i), w=fbm(vec2(a*(4.+f*1.6)+uTime*(.0016+.0009*f)+f*7.3,f*3.)), puff=1.-abs(2.*fbm(vec2(a*(15.+f*5.)+uTime*.003,d.y*(46.-f*7.))+w*2.4+f*4.)-1.), e=.090-f*.034+(w-.5)*.11+(puff-.5)*.022, deep=e-d.y;
        float lit=exp(-max(deep,0.)*30.)*(.30+.85*puff)+.16*puff; vec3 sea=mix(top*.62+vec3(.20,.19,.25), sunC*.40+vec3(.42,.38,.40), clamp(lit,0.,1.))+sunC*(.14*pow(s,3.)+.30*pow(s,14.))*lit; c=mix(c,sea,smoothstep(-.003,.007+.004*f,deep)*(.80+.05*f)); }`;
// 먹구름 틈: 지평선 가까이 찢어진 구름 사이로 저녁놀이 새어 든다
const RIFT = `
      { float b=fbm(vec2(a*3.2+uTime*.005,y*17.)), rag=fbm(vec2(a*9.+uTime*.008,y*30.)+4.), band=smoothstep(.0,.03,y)*smoothstep(.27,.11,y+(b-.5)*.26+(rag-.5)*.06), near=.22+.78*pow(max(dot(normalize(d.xz),normalize(sun.xz)),0.),4.);
        c=mix(c, mix(vec3(.62,.24,.16),vec3(1.5,.86,.38),smoothstep(.21,.09,y+(b-.5)*.14))*(.7+.55*b), band*near*.92); c+=vec3(.20,.085,.04)*near*smoothstep(.42,.08,y)*smoothstep(.40,.75,b); }`;
const sky = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 20), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { uTime, sun: { value: sunDir }, fog: { value: new THREE.Color(FOG) }, top: { value: new THREE.Color(...theme.skyTop) }, sunC: { value: new THREE.Color(theme.sun) }, hill: { value: new THREE.Color(theme.hill) }, cloud: { value: theme.cloud }, star: { value: theme.star ? 1 : 0 }, glow: { value: theme.glow ?? 1 }, ...(theme.bolt && { bolt: { value: new THREE.Vector3() } }), ...(theme.blizzard && { veil: { value: 0 } }) },
  vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform vec3 sun,fog,top,sunC,hill; uniform float uTime,cloud,star,glow; varying vec3 v;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+17.; a*=.5; } return s; }${theme.bolt ? '\n' + BOLT : ''}${theme.blizzard ? '\n uniform float veil;' : ''}
    void main(){ vec3 d=normalize(v); float s=max(dot(d,sun),0.), y=max(d.y,0.);
      vec3 c=mix(fog, top, smoothstep(${theme.sea ? '.02,.34' : theme.heap ? '.0,.46' : '.06,.62'},y)); float disc=star>.5 ? smoothstep(.9985,.9989,s)*(glow<1. ? 1.1+2.2*smoothstep(.75,.35,fbm(d.xy*62.+3.)) : 2.6) : ${theme.dark ? '0.' : 'pow(s,900.)*7.'};${theme.moon ? MOON : ''}
      c+=sunC*((pow(s,5.)*.3+pow(s,60.)*.55)*glow+disc);
      if(star>.5){ vec2 g=vec2(atan(d.x,d.z)*60.,d.y*70.), q=fract(g)-.5; float r=h(floor(g)); c+=vec3(.8,.9,1.)*step(.93,r)*(glow<1. ? .42*smoothstep(.30,.0,length(q)) : smoothstep(.12,.0,length(q)))*(.5+.5*sin(uTime*2.+r*400.))*smoothstep(.1,.4,y); }${theme.galaxy ? GALAXY : ''}
      vec2 p=d.xz/(y+.16)*1.1+vec2(uTime*.006,0.); float k=fbm(p), m=smoothstep(.62-cloud*.3,.95-cloud*.2,k)*smoothstep(.03,.22,y);
      vec3 lit=mix(fog*1.12+sunC*.12*pow(s,2.), top*.55+fog*.35, smoothstep(.45,.9,fbm(p+sun.xz*.25))); c=mix(c,lit,m*.85);
      float a=atan(d.x,-d.z);${theme.heap ? HEAP : ''}${theme.rift ? RIFT : ''}${theme.bolt ? ' c+=lightning(d,a,m);' : ''}
      for(int i=0;i<3;i++){ float f=float(i), r=.115-f*.036+(fbm(vec2(a*(3.+f*2.)+f*9.,f))-.5)*(.13-f*.025); r+=(n(vec2(a*(70.+f*50.),f))-.5)*.006*f;
        c=mix(c, mix(hill,fog,.74-f*.17)+sunC*.05*pow(s,3.), smoothstep(r+.0025,r-.0025,d.y)); }${theme.sea ? SEA : ''}${theme.bow ? BOW : ''}${theme.blizzard ? ` c=mix(c,vec3(${theme.blizzard.map(v => v.toFixed(3))}),veil*(1.-.35*y));` : ''}
      gl_FragColor=vec4(mix(c,fog,smoothstep(${theme.sea ? '-.02,-.10' : '.02,-.06'},d.y)*.7),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
scene.add(sky); fogBank(sky, theme, sunDir);
// 밤 코스의 전조등. 그림자는 없다
const beam = theme.beam && (!low || theme.dark) ? theme.dark ? new THREE.SpotLight(0xffdcae, theme.beam, 48, 0.50, 0.9, 0.95) : new THREE.SpotLight(0xffd6a0, theme.beam, 26, 0.52, 0.85, 1.25) : null; if (beam) scene.add(beam, beam.target);
if (theme.dark && !lite) { beam.castShadow = true; beam.shadow.mapSize.set(2048, 2048); beam.shadow.bias = -0.0015; beam.shadow.normalBias = 0.06; beam.shadow.radius = 3; beam.shadow.camera.near = 0.6; } // 길섶의 덤불과 눈사람 그림자가 길게 눕는다
const shaft = theme.dark && lightShaft(); if (shaft) scene.add(shaft);

const AHEAD = new THREE.Vector3(0, 0, -1), aimBeam = () => { if (!beam) return; const fx = -Math.sin(sim.yaw), fz = -Math.cos(sim.yaw); beam.position.set(sim.x + fx * 1.15 * SIZE, sim.y + 0.62 * SIZE, sim.z + fz * 1.15 * SIZE); beam.target.position.set(sim.x + fx * 9, sim.y - 0.6, sim.z + fz * 9);
  if (theme.dark) { beam.position.y += 0.35; const far = -sim.z + 14; beam.target.position.set(sim.x + fx * 16, clamp(height(pathX(far), -far) + 0.5, sim.y - 5, sim.y + 5), sim.z + fz * 16); /* 언덕에서는 길을 따라 위아래로 비춘다 */ shaft.position.set(sim.x + fx * 1.05 * SIZE, sim.y + 0.62 * SIZE, sim.z + fz * 1.05 * SIZE);  headlight.at.value.copy(beam.position); headlight.aim.value.copy(beam.target.position).sub(beam.position).normalize(); shaft.quaternion.setFromUnitVectors(AHEAD, headlight.aim.value); } };

let gotSky; const skyCame = new Promise(r => { gotSky = r; }), hdr = new HDRLoader().load(BASE + 'tex/env-512.hdr', r => { r.mapping = THREE.EquirectangularReflectionMapping; gotSky(); }, undefined, gotSky);
hdr.image = { data: null, width: 0, height: 0 }; hdr.mapping = THREE.EquirectangularReflectionMapping; /* 받는 동안에도 세상을 만든다. 다 오기 전에는 three가 빈 하늘로 둔다 */ scene.environment = hdr; scene.environmentIntensity = theme.env;
if ((theme.rain || theme.dew || theme.snow || theme.heap) && theme.thru) { // 젖은 땅과 차에 노을 사진 대신 이 코스의 흐린 하늘이 비치게 한다
  const dome = new THREE.Scene(), soil = new THREE.Mesh(new THREE.CircleGeometry(200, 24).rotateX(-Math.PI / 2).translate(0, -9, 0), new THREE.MeshBasicMaterial({ color: theme.hemi[1] })), pm = new THREE.PMREMGenerator(renderer);
  dome.add(sky, soil); scene.environment = pm.fromScene(dome, 0.02, 0.1, 400).texture; pm.dispose(); scene.add(sky);
}
await new Promise(r => { setTimeout(r); }); // 그림 요청은 이 틈에 나간다. 없으면 세상을 다 만들 때까지 밀린다
const world = await buildWorld(scene, camera, sunDir, theme, low, lite, hd, params.get('trim') !== '0'), sim = createSim(specOf(save)), audio = createAudio();
const ready = new Set(scene.children), tickMovers = buildMovers(scene, world.crops, world.distant), tickPaddies = buildPaddies(scene, lite, theme);
if (theme.snow) for (const o of scene.children) if (!ready.has(o)) snowCover(o); // 나중에 놓은 표지판, 채소, 논둑에도 눈이 쌓인다
const toy = !!theme.soft && !low; // 1코스: 차를 손때 묻은 장난감처럼 칠한다
const still = theme.thru && stillShadows(renderer, sun, sunDir), lean = () => [truck.root, ...truck.cargo].forEach(o => { leanShadows(o); if (still) sortCasters(o); }); // 1코스: 움직이지 않는 그림자는 저장해 두고 쓴다
let truck = buildPickup(scene, lookOf(save), SIZE, false, toy), look = JSON.stringify(lookOf(save)); lean();
// 차고에서 차나 부품이 바뀌었으면 달릴 차를 다시 만든다
function fitTruck() {
  sim.tune(specOf(save)); const now = JSON.stringify(lookOf(save)); if (now === look) return;
  for (const o of [truck.root, ...truck.cargo]) o.removeFromParent();
  truck = buildPickup(scene, lookOf(save), SIZE, false, toy); look = now; traces?.fit(truck.prints); lean();
}
const post = low ? null : createPost(renderer, scene, camera, sunDir, theme.sun, { touch: lite, sat: theme.sat, ray: theme.ray, soft: theme.soft });

const storm = theme.bolt && createStorm(scene, sky, hemi, audio);
const traces = world.tracks && createTraces(renderer, scene, world.tracks, world.leaves, new THREE.Color(theme.sun), lite, truck.prints); // 1코스: 바퀴 자국, 먼지, 물보라, 낙엽

// 입자: 증기, 흙먼지, 진흙, 물방울을 한 풀에서
const N = 420, pt = { pos: new Float32Array(N * 3), col: new Float32Array(N * 4), size: new Float32Array(N) };
const parts = Array.from({ length: N }, () => ({ life: 0 })); let next = 0;
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pt.pos, 3)); pGeo.setAttribute('col', new THREE.BufferAttribute(pt.col, 4)); pGeo.setAttribute('size', new THREE.BufferAttribute(pt.size, 1));
const pMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { h: { value: 800 } },
  vertexShader: 'attribute vec4 col; attribute float size; uniform float h; varying vec4 c; void main(){ c=col; vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=size*h/-p.z; gl_Position=projectionMatrix*p; }',
  fragmentShader: 'varying vec4 c; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c.rgb, c.a*smoothstep(1.,.1,r)); }',
});
const points = new THREE.Points(pGeo, pMat); points.frustumCulled = false; scene.add(points);
const KIND = {
  steam: { c: [1, 0.96, 0.9], a: 0.2, s: 0.16, grow: 0.5, g: -0.6, life: 1.3 }, dust: { c: [0.5, 0.39, 0.28], a: 0.11, s: 0.16, grow: 0.7, g: -0.1, life: 0.9 },
  snow: { c: [0.92, 0.96, 1], a: 0.4, s: 0.08, grow: 0.3, g: 1.5, life: 0.8 },
  mud: { c: [0.1, 0.06, 0.035], a: 1, s: 0.07, grow: 0, g: 9, life: 0.8 }, water: { c: [0.9, 0.92, 0.95], a: 0.6, s: 0.06, grow: 0.06, g: 9, life: 0.7 },
};
const jit = a => (Math.random() - 0.5) * a;
const WHIRL = new THREE.Color(...theme.blizzard || []); let boulder; // 쫓아오는 큰 눈덩이
function emit(kind, p, vx, vy, vz, spread) { Object.assign(parts[next++ % N], { k: KIND[kind], t: 0, life: KIND[kind].life * (0.7 + Math.random() * 0.6), x: p.x + jit(0.15), y: p.y, z: p.z + jit(0.15), vx: vx + jit(spread), vy: vy + jit(spread * 0.5), vz: vz + jit(spread) }); }
function tickParts(dt) {
  parts.forEach((p, i) => {
    if (p.life <= 0 || !p.k) { pt.size[i] = 0; return; }
    p.t += dt; const u = p.t / p.life; if (u >= 1) { p.life = 0; pt.size[i] = 0; return; }
    p.vy -= p.k.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    pt.pos.set([p.x, p.y, p.z], i * 3); pt.col.set([...p.k.c, p.k.a * (1 - u)], i * 4); pt.size[i] = (p.k.s + p.k.grow * u) * SIZE;
  });
  for (const a of Object.values(pGeo.attributes)) a.needsUpdate = true;
}
// 물 파문
const rings = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff0dc, transparent: true, opacity: 0, depthWrite: false })); m.position.y = WATER_Y + 0.02; m.userData.t = 9; scene.add(m); return m; });

// 버튼을 누를 때 짧은 진동. 주행 버튼은 누르는 순간, 나머지는 눌린 뒤에 울린다
// 아이폰은 진동 API가 없어서 스위치를 누를 때 나는 기본 햅틱을 빌린다 (iOS 버전에 따라 안 될 수 있다)
const tap = el('label', { ariaHidden: 'true' }, Object.assign(el('input', { type: 'checkbox', tabIndex: -1 }), { switch: true })); tap.firstChild.setAttribute('switch', ''); tap.style.display = 'none'; document.body.append(tap);
const haptic = () => { if (navigator.vibrate) navigator.vibrate(20); else if (phone) tap.click(); };
addEventListener('click', e => { if (e.target.closest?.('button, a.btn')) haptic(); }, true);

// 입력
const keys = new Set(), touch = { steer: 0, go: 0, brake: false, low: false };
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'F1'].includes(e.code) && (e.code !== 'Space' || (started && !paused && sim.phase === 'drive'))) e.preventDefault();
  if (guiding()) { if (['Enter', 'Escape', 'Space'].includes(e.code)) { e.preventDefault(); if (!e.repeat) $('guide-ok').click(); } return; }
  if (e.repeat || busy) return; keys.add(e.code);
  if (e.code === 'KeyM') mute();
  if (menu.mode) return menu.key(e);
  if (e.code === 'KeyR') sim.recover();
  if (e.code === 'KeyT' && started) restart();
  if ((e.code === 'Escape' || e.code === 'KeyP') && started && sim.phase === 'drive') rest(!paused);
  if (e.code === 'F1') $('debug').hidden = !$('debug').hidden;
  if (e.code === 'Enter' && !['BUTTON', 'A'].includes(document.activeElement?.tagName)) (!started ? $('open-map') : $('card').hidden ? null : document.querySelector('#card .btn:not([hidden])'))?.click();
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const mute = () => { const m = audio.toggle(); $('mute').setAttribute('aria-pressed', m); $('mute').textContent = tr(m ? '소리 켜기' : '소리 끄기'); };
$('mute').onclick = mute;
if (phone) document.body.classList.add('touch');
const hold = (el, on, off) => { el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); el.classList.add('on'); on(e); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, () => { el.classList.remove('on'); off(); }); };
// 한 손은 조이스틱(전진, 방향, 후진), 다른 손은 저속과 멈춤. 저속은 누르는 동안만 걸린다
const base = $('stick'), knob = base.firstElementChild; let from = null, lever = false; // lever: 기어 조작을 쓰는 중
const turn = e => { // 기어 조작의 핸들. 위아래 움직임은 무시한다
  let dx = e.clientX - from.x; if (Math.abs(dx) > WHEEL) { from.x += dx - Math.sign(dx) * WHEEL; dx = Math.sign(dx) * WHEEL; }
  $('wheel').firstElementChild.style.transform = `translateX(${dx * 0.88}px)`; touch.steer = wheelInput(dx);
};
const push = e => {
  if (lever) return turn(e);
  let dx = e.clientX - from.x, dy = e.clientY - from.y; const r = Math.hypot(dx, dy);
  if (r > REACH) { from.x += dx * (1 - REACH / r); from.y += dy * (1 - REACH / r); dx *= REACH / r; dy *= REACH / r; } // 멀리 끌면 받침이 따라와 되돌리기 쉽다
  const rest = $('steer').getBoundingClientRect(), half = base.offsetWidth / 2;
  Object.assign(base.style, { left: `${from.x - rest.left - half}px`, top: `${from.y - rest.top - half}px`, right: 'auto', bottom: 'auto' });
  knob.style.transform = `translate(${dx * 0.78}px, ${dy * 0.78}px)`; /* 손잡이가 받침을 너무 벗어나 보이지 않게 */ Object.assign(touch, stickInput(dx, dy));
};
const letStick = () => { from = null; touch.steer = 0; if (!lever) touch.go = 0; base.removeAttribute('style'); knob.style.transform = $('wheel').firstElementChild.style.transform = ''; };
hold($('steer'), e => { from = { x: e.clientX, y: e.clientY }; push(e); }, letStick);
$('steer').addEventListener('pointermove', e => { if (from) push(e); });
// 단추를 정확히 안 눌러도 가까운 쪽이 눌리고, 누른 채 밀어 저속과 멈춤을 오갈 수 있다
const far = (id, e) => { const q = $(id).getBoundingClientRect(); return Math.hypot(e.clientX - q.left - q.width / 2, e.clientY - q.top - q.height / 2) - q.width / 2; };
const pedal = id => { if (id && !touch[id === 'stop' ? 'brake' : 'low']) haptic(); touch.brake = id === 'stop'; touch.low = id === 'low'; for (const k of ['stop', 'low']) $(k).classList.toggle('on', k === id); };
const press = e => pedal(far('stop', e) < far('low', e) ? 'stop' : 'low');
// 기어 레버: 칸을 누르거나 밀어서 옮긴다. 잡고 있는 동안만 힘을 내고, 손을 떼면 그 칸에 흐리게 남아 무동력으로 굴러간다
let gear = STOP, sliding = false;
const shift = i => { gear = i; Object.assign(touch, GEARS[i]); $('gear').classList.remove('coast'); $('gear').style.setProperty('--n', i); [...$('gear').children].forEach((k, n) => k.classList.toggle('on', n === i)); };
const slide = (e, cur) => { const q = $('gear').getBoundingClientRect(), i = notch((e.clientY - q.top) / q.height, cur); if (i !== gear) { haptic(); shift(i); } };
hold($('pedals'), e => { if (!lever) return press(e); sliding = e.clientY > $('gear').getBoundingClientRect().top - 16; if (sliding) { shift(gear); slide(e); } }, () => { sliding = false; if (!lever) return pedal(''); Object.assign(touch, coast(gear)); $('gear').classList.toggle('coast', gear !== STOP); });
$('pedals').addEventListener('pointermove', e => { if (sliding) slide(e, gear); else if (!lever && (touch.low || touch.brake)) press(e); });
const letGo = () => { letStick(); if (lever) shift(STOP); else pedal(''); };
$('undo').onclick = () => { sim.recover(); rest(false); };
// 조작 방식(조이스틱, 기어 레버)과 왼손, 오른손 바꾸기. 고른 것을 기억한다
const HAND = 'kkulsong-hand', swapHands = right => { document.body.classList.toggle('swapped', right); $('hands').textContent = lever ? tr`핸들: ${right ? '오른쪽' : '왼쪽'}` : tr`조이스틱: ${right ? '오른손' : '왼손'}`; };
const CTRL = 'kkulsong-control', setLever = on => { letGo(); lever = on; letGo(); document.body.classList.toggle('lever', on); $('ctrl').textContent = tr`조작: ${on ? '기어 레버' : '조이스틱'}`; swapHands(document.body.classList.contains('swapped')); };
try { setLever(localStorage.getItem(CTRL) === 'lever'); swapHands(localStorage.getItem(HAND) === 'right'); } catch { /* 저장 불가면 기본 배치 */ }
$('hands').onclick = () => { const right = !document.body.classList.contains('swapped'); swapHands(right); try { localStorage.setItem(HAND, right ? 'right' : 'left'); } catch { /* 저장 불가 */ } };
$('ctrl').onclick = () => { setLever(!lever); try { localStorage.setItem(CTRL, lever ? 'lever' : 'stick'); } catch { /* 저장 불가 */ } };
const on = (...c) => c.some(k => keys.has(k));
function readInput() {
  if (!started || guiding()) return { throttle: 0, steer: 0, low: false, brake: true };
  if (auto) return autopilot(sim, 7);
  return {
    throttle: clamp((on('KeyW', 'ArrowUp') ? 1 : 0) - (on('KeyS', 'ArrowDown') ? 1 : 0) + (touch.brake ? 0 : touch.go), -1, 1),
    steer: clamp((on('KeyD', 'ArrowRight') ? 1 : 0) - (on('KeyA', 'ArrowLeft') ? 1 : 0) + touch.steer, -1, 1),
    low: on('ShiftLeft', 'ShiftRight') || touch.low, brake: on('Space') || touch.brake,
  };
}

let started = false, arriveT = 0, hintT = 0, lostSeen = 0, wasFall = false, seenFalls = 0, seenHits = 0; const flights = [];
let paused = false;
const vegs = box => $(box).replaceChildren(...sim.cargo.map(c => el('i', { className: `veg ${c.kind}` })));
function start() {
  menu.close(); fitTruck(); restart(); started = true; document.body.classList.add('playing'); audio.start();
  if (stageNo === 0 && !save.best[0] && !auto) guide(true); // 첫 코스를 깨기 전에는 물 보충 방법부터 알려 준다
}
const guiding = () => !$('guide').hidden;
function guide(on) { $('guide').hidden = !on; keys.clear(); if (on) $('guide-ok').focus({ focusVisible: false }); else document.activeElement?.blur(); }
function restart() { sim.reset(); traces?.reset(); rest(false); flights.length = 0; arriveT = 0; lostSeen = 0; seenFalls = 0; seenHits = 0; $('card').hidden = true; world.house.set(0, 0); vegs('cargo'); snap(); document.activeElement?.blur(); }
function rest(on) { paused = on; $('rest').hidden = !on; keys.clear(); letGo(); if (on) $('resume').focus(); if (started) audio.pause(on); }
// 달리던 판을 접고 첫 화면이나 메뉴로
function leave() { started = false; document.body.classList.remove('playing'); restart(); camera.clearViewOffset(); camera.near = 0.2; audio.quiet(); }
let busy = false; const breath = () => new Promise(r => { setTimeout(r, 50); });
async function prepare(show, stage) {
  busy = true; keys.clear(); document.body.classList.add('leaving', 'now');
  try {
    await breath(); await thinReady; show(); menu.tick(0, time, camera); const { scene: sc, root } = menu; // 가림막이 그려질 틈을 준 뒤 만든다
    if (renderer.extensions.has('KHR_parallel_shader_compile')) { renderer.setRenderTarget(post ? post.light.target : null); const shaders = renderer.compileAsync(root, camera, sc); renderer.setRenderTarget(null); await shaders; }
    await Promise.race([uploadTextures(renderer), new Promise(r => { setTimeout(r, 3000); })]); beat = 0; stage().warm(draw); beat = 0; draw();
  } finally { busy = false; frames = fpsT = last = 0; document.body.classList.remove('leaving', 'now'); }
}
const openMenu = m => { leave(); menu.open(m); audio.start(); };
const goTo = i => { if (i === stageNo) return start(); document.body.classList.add('leaving'); location.search = `?stage=${i + 1}&go`; };
const menu = createMenu({ save, stageNo, hdr, phone: lite, start: goTo, home: leave, bought: () => audio.arrive(), prepare });
const minimap = createMinimap($('minimap'));
$('open-map').onclick = $('menu').onclick = $('card-map').onclick = () => openMenu('map');
$('again').onclick = $('retry').onclick = restart; $('pause').onclick = () => rest(true); $('resume').onclick = () => rest(false); $('how').onclick = () => guide(true); $('guide-ok').onclick = () => guide(false); $('next').onclick = () => goTo(stageNo + 1);
$('lang').onclick = () => { try { localStorage.setItem('kkulsong-lang', document.documentElement.lang === 'en' ? 'ko' : 'en'); } catch { /* 저장 불가 */ } location.search = ''; };
$('full').hidden = !document.fullscreenEnabled; $('full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
// 새 코스로 넘어온 직후에는 소리가 막혀 있어서 첫 입력에 켠다
for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { if (started && !paused) audio.start(); });
$('track').append(...STAGE.canals.map(c => { const i = el('i'); i.style.cssText = `left:${c.a / GOAL_S * 100}%;width:${(c.b - c.a) / GOAL_S * 100}%`; return i; }), ...[...(STAGE.ice ?? []), ...(STAGE.frozen ? [STAGE.pond] : [])].map(q => { const i = el('i', { className: 'ice' }); i.style.cssText = `left:${q[0] / GOAL_S * 100}%;width:${(q[3] - q[0]) / GOAL_S * 100}%`; return i; }), ...[['bog', STAGE.bogs ?? []], ['fork', [...(STAGE.forks ?? []), ...(STAGE.bypass ?? [])].map(q => [q.a, q.b])], ['field', STAGE.fields ?? []]].flatMap(([cls, list]) => list.map(([a, b]) => { const i = el('i', { className: cls }); i.style.cssText = `left:${a / GOAL_S * 100}%;width:${(b - a) / GOAL_S * 100}%`; return i; })), el('i', { className: 'done' }), ...(STAGE.movers ?? []).filter(o => o.kind !== 'crop' && o.kind !== 'persimmon').map(o => { const i = el('i', { className: 'mv' }); i.style.left = `${o.s / GOAL_S * 100}%`; return i; }), el('b'));
const result = () => { vegs('dots'); [...$('dots').children].forEach((d, i) => d.classList.toggle('lost', sim.cargo[i].state === 'lost')); };
function showFail() {
  result(); $('stars').replaceChildren(...stars(0));
  $('result').textContent = tr(sim.kept() ? '시간이 다 됐어요' : '짐을 모두 흘렸어요'); $('pay').textContent = ''; $('time').textContent = tr('다시 도전해 보세요'); $('next').hidden = true; $('card').hidden = false; $('again').focus({ focusVisible: false });
}

const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), wantP = new THREE.Vector3(), wantL = new THREE.Vector3(), tmp = new THREE.Vector3();
function cameraGoal(t) {
  const f = tmp.set(-Math.sin(sim.yaw), 0, -Math.cos(sim.yaw)), rx = -f.z, rz = f.x;
  if (!started) {
    const wide = innerWidth > innerHeight, a = sim.yaw + 0.75 + Math.sin(t * 0.12) * 0.2, k = wide ? 1.3 : 0, D = wide ? 5 : 5.6;
    wantP.set(sim.x + Math.sin(a) * D, sim.y + 1.2, sim.z + Math.cos(a) * D);
    wantL.set(sim.x - Math.cos(a) * k, sim.y + (wide ? 0.85 : 0.95), sim.z + Math.sin(a) * k);
  }
  else if (sim.phase === 'arrive') { const q = world.house.group.localToWorld(wantP.set(5.5, 0, 18.5)); q.y = Math.max(height(q.x, q.z) + 1.2, sim.y + 2.7); world.house.group.localToWorld(wantL.set(innerWidth > innerHeight ? -4.2 : -0.5, 0, 5)); wantL.y = sim.y + 2.2; }
  else { const v = clamp(sim.speed / 9, 0, 1), up = (sim.spec.lift ?? 0) * 0.3, D = 5.1 + v * 0.8 + up, o = innerWidth > innerHeight ? 0.7 : 0.2; wantP.set(sim.x - f.x * D + rx * o, sim.y + 1.8 + up * 1.3, sim.z - f.z * D + rz * o); wantL.set(sim.x + f.x * 3 + rx * o * 0.5, sim.y + 0.85 + up * 0.4, sim.z + f.z * 3 + rz * o * 0.5); }
  if (sim.fall > 0) { wantP.y = Math.max(height(wantP.x, wantP.z), sim.y) + 4.2; wantL.set(sim.x, sim.y + 0.8, sim.z); } // 빠지면 위에서 내려다본다
  wantP.y = Math.max(wantP.y, height(wantP.x, wantP.z) + 0.7);
}
function snap() { cameraGoal(0); camPos.copy(wantP); camLook.copy(wantL); }
function tickCamera(t, dt) {
  cameraGoal(t); const slow = sim.phase === 'arrive' ? 1.5 : 4.5;
  camPos.lerp(wantP, 1 - Math.exp(-slow * dt)); camLook.lerp(wantL, 1 - Math.exp(-(slow + 2.5) * dt));
  camPos.y = Math.max(camPos.y, height(camPos.x, camPos.z) + 0.6);
  camera.position.copy(camPos); if (started && sim.phase === 'drive') camera.position.y += Math.sin(t * 47) * 0.012 * Math.min(1.5, sim.bump);
  camera.lookAt(camLook);
  const base = innerWidth < innerHeight ? 62 : 42, fov = base + (sim.phase === 'drive' ? clamp(sim.speed, 0, 9) * 0.8 : 0);
  camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
}

const stand = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.3, 0)); // 현관에는 꼭지가 위로 오게 바로 놓는다
function tickArrive(dt) {
  if (sim.phase !== 'arrive') return;
  const before = arriveT; arriveT += dt;
  const at = x => before < x && arriveT >= x;
  if (at(0.2)) audio.arrive();
  const kept = sim.cargo.filter(c => c.state === 'bed');
  kept.forEach((c, i) => { if (arriveT > 2.2 + i * 0.35) { c.state = 'delivered'; flights.push({ g: truck.cargo[c.id], from: truck.cargo[c.id].position.clone(), turn: truck.cargo[c.id].quaternion.clone(), to: world.house.doorstep(c.id).add(tmp.set(0, truck.cargo[c.id].userData.half[1] * truck.cargo[c.id].scale.y, 0)), t: 0, i }); } });
  for (const f of flights) { if (f.t >= 1) continue; f.t = Math.min(1, f.t + dt / 0.75); f.g.position.lerpVectors(f.from, f.to, f.t); f.g.position.y += Math.sin(f.t * Math.PI) * 1.7; f.g.quaternion.slerpQuaternions(f.turn, stand, f.t); if (f.t === 1) audio.ding(f.i); }
  const lit = clamp((arriveT - 4.6) / 0.8, 0, 1), pop = arriveT > 4.6 ? Math.abs(Math.sin((arriveT - 4.6) * 7)) * Math.exp(-(arriveT - 4.6) * 1.8) : 0;
  world.house.set(lit, pop);
  if (lit > 0 && Math.random() < 0.15) emit('steam', world.house.chimney(), 0, 0.7, 0, 0.3);
  if (at(6.3)) {
    const n = sim.kept(), all = sim.cargo.length; $('next').hidden = stageNo + 1 >= STAGES.length; result(); $('stars').replaceChildren(...stars(starsOf(n, all)));
    $('result').textContent = n === all ? tr('하나도 흘리지 않았어요') : n ? tr`${n}개를 전했어요` : tr('짐칸이 비어 있네요');
    const pay = auto ? 0 : reward(stageNo, n, all);
    const best = !auto && record(save, stageNo, n, all, sim.time);
    save.money += pay; store(localStorage, save);
    $('pay').textContent = `+${won(pay)}`;
    $('time').textContent = `${best ? tr('새 기록! ') : ''}${tr`${sim.time.toFixed(1)}초`}${sim.falls ? `, ${STAGE.frozen ? tr`얼음판에 ${sim.falls}번 떨어짐` : tr`물에 ${sim.falls}번 빠짐`}` : ''}`; $('card').hidden = false; if ($('next').hidden) $('again').focus({ focusVisible: false }); else document.activeElement?.blur(); // 다음 코스가 있으면 Enter가 그리로 간다(keydown 처리)
  }
}

const goalPos = new THREE.Vector3(HOUSE.x, height(HOUSE.x, HOUSE.z) + 7.6, HOUSE.z), pr = new THREE.Vector3();
let mapKey = '', mapBox;
function tickHud(dt) {
  const drive = started && sim.phase === 'drive', W = innerWidth, H = innerHeight;
  pr.copy(goalPos).project(camera); if (pr.z > 1) { pr.x *= -1; pr.y = 0.8; }
  $('pin').hidden = !drive;
  const key = `${W},${H},${$('minimap').hidden},${document.body.className}`; if (key !== mapKey) { mapKey = key; mapBox = $('minimap').getBoundingClientRect(); } // 미니맵 자리는 화면이 바뀔 때만 다시 잰다
  const py = clamp((0.5 - pr.y * 0.5) * H, 156, H * 0.4), beside = mapBox.width && py - 19 < mapBox.bottom && py + 19 > mapBox.top, west = mapBox.left < W / 2; // 집까지 거리 표시는 미니맵을 가리지 않는다
  $('pin').style.transform = `translate(${clamp((pr.x * 0.5 + 0.5) * W, beside && west ? mapBox.right + 25 : 44, beside && !west ? mapBox.left - 136 : W - 130)}px, ${py}px)`; $('hud').hidden = sim.phase === 'arrive';
  $('dist').textContent = `${Math.max(0, Math.round((GOAL_S + sim.z) * CM_PER_UNIT))} cm`;
  $('steam').querySelector('i').style.transform = `scaleX(${sim.steam / 100})`; $('steam').classList.toggle('low', sim.steam < 25);
  const go = clamp(-sim.z / GOAL_S, 0, 1) * 100; $('track').querySelector('.done').style.width = $('track').querySelector('b').style.left = `${go}%`;
  const left = Math.max(0, Math.ceil(STAGE.limit - sim.time));
  $('clock').textContent = tr`${left}초`; $('clock').classList.toggle('low', left <= 15);
  // 상황 안내는 한 줄만, 필요할 때만
  const idle = drive && Math.abs(sim.speed) < 0.5; hintT = idle ? hintT + dt : 0; const t = document.body.classList.contains('touch') && (lever ? 'lever' : 'stick');
  let h = '', next, warn = false;
  if (drive && !auto) {
    if (sim.fall > 0) h = STAGE.frozen ? '얼음판에 떨어졌어요. 앞에서 다시 출발해요' : '물에 빠졌어요. 앞에서 다시 출발해요';
    else if (next = rushHint(sim)) { h = next; warn = true; }
    else if (next = downhillHint(sim, t)) { h = next; warn = true; }
    else if (next = waterSpotHint(sim, t, stageNo < 3)) h = next;
    else if (next = stageHint(sim, save)) h = next;
    else if (STAGE.climbSlip && -sim.z > STAGE.climb[0] - 9 && -sim.z < STAGE.climb[1] && !readInput().low) h = t === 'lever' ? '진흙 언덕이에요. 레버를 저속에서 잡고 오르세요' : t ? '진흙 언덕이에요. 저속 버튼을 누른 채 오르세요' : '진흙 언덕이에요. Shift를 누른 채 저속 기어로 오르세요';
    else if (next = STAGE.movers?.find(o => o.kind !== 'crop' && o.kind !== 'persimmon' && !(o.kind === 'rock' && Math.abs(bypassDist(sim.x, -sim.z)) < 4) && o.s + sim.z > 1 && o.s + sim.z < 13)) h = { rock: '돌멩이가 길을 막았어요. 빈 쪽으로 피해 가세요', snail: '달팽이가 건너요. 비켜 가세요', chestnut: '알밤이 굴러와요. 틈을 노리세요', snowball: '눈덩이가 언덕을 오가요. 지나간 뒤에 가세요', squirrel: '다람쥐가 도토리를 굴려요. 빈 쪽으로 가세요', acorn: '도토리가 굴러와요. 틈을 노리세요' }[next.kind];
    else if (next = lowWaterHint(sim, t)) h = next;
    else if ((STAGE.frozen ? [...STAGE.ice, STAGE.pond] : STAGE.ice)?.some(q => q[0] + sim.z < 12 && q[3] + sim.z > 0)) h = '빙판이에요. 살살 달리세요';
    else if (Math.abs(sim.speed) > 4.2 && Math.max(roughAt(-sim.z), roughAt(4 - sim.z)) > 0.1) h = '울퉁불퉁한 길이에요. 천천히 가야 짐이 안 튀어요';
    else if (Math.abs(sim.gust) > 2) h = '옆바람이 세요. 가운데를 지키세요';
    else if (sim.falls === 0 && Math.abs(sim.speed) > 4.5 && STAGE.canals.some(c => !c.levee && !c.jump && c.a + sim.z > 1 && c.a + sim.z < 14)) h = '널다리예요. 속도를 줄이세요';
    else if (next = STAGE.forks?.find(q => q.a + sim.z > 0 && q.a + sim.z < 14)) h = next.water > 0 ? '갈림길! 오른쪽은 물웅덩이, 왼쪽은 진흙길' : '갈림길! 왼쪽은 물웅덩이, 오른쪽은 진흙길';
    else if ((sim.surface === 'mud' || sim.surface === 'bog') && !readInput().low) h = t === 'lever' ? '진흙길에서는 레버를 저속에서 잡고 있으세요' : t ? '진흙길에서는 저속 버튼을 누르고 있으세요' : '진흙길에서는 Shift를 눌러 저속 기어로 가세요';
    else if (hintT > 1 && !sim.filling) h = t === 'lever' ? '레버를 전진에서 잡고 달리고, 핸들을 옆으로 밀어 방향을 바꾸세요' : t ? '조이스틱을 위로 밀어 달리고, 옆으로 기울여 방향을 바꾸세요' : 'W로 달리고, A와 D로 방향을 바꾸세요';
  }
  h = tr(h);
  if ($('hint').textContent !== h && h) $('hint').textContent = h; if (h) $('hint').classList.toggle('warn', warn); $('hint').style.opacity = h ? 1 : 0;
  minimap.update(sim, drive);
}

function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); post?.resize(innerWidth, innerHeight); pMat.uniforms.h.value = innerHeight * renderer.getPixelRatio() * 1.2; minimap.resize(); if (paused) { minimap.update(sim, started && sim.phase === 'drive'); draw(); } }
addEventListener('resize', resize); resize();
document.addEventListener('visibilitychange', () => audio.pause(document.hidden || paused));

const STEP = 1 / 120; let acc = 0, last = performance.now(), time = 0, emitAcc = 0, frames = 0, fpsT = 0, ringT = 0;
function tick(dt) {
  time += dt; uTime.value = time; if (menu.mode) return menu.tick(dt, time, camera); const input = readInput();
  // 첫 화면과 물 보충 안내 중에는 제한 시간이 흐르지 않는다
  acc += dt; while (acc >= STEP) { if (!started || guiding()) sim.time = 0; sim.step(input, STEP); acc -= STEP; }
  truck.update(sim, time, input.brake || input.throttle < 0);
  const v = Math.abs(sim.speed); emitAcc += dt * 60;
  while (emitAcc > 1) {
    emitAcc--;
    if (Math.random() < 0.12 + 0.45 * Math.abs(input.throttle) + (sim.filling ? 0.4 : 0)) emit('steam', truck.spout(), sim.vx * 0.35, 0.9, sim.vz * 0.35, 0.3);
    const k = { water: 'water', mud: 'mud', bog: 'mud', slush: 'mud', dry: theme.snow ? 'snow' : 'dust', gravel: theme.snow ? 'snow' : 'dust', ice: 'snow', frozen: 'snow', drift: 'snow' }[sim.surface];
    if (!traces && k && v > 1.5 && Math.random() < v / (k === 'dust' || k === 'snow' ? 16 : 7)) emit(k, truck.wheelAt(Math.random() < 0.5 ? 0 : 1), -sim.vx * 0.1, k === 'dust' ? 0.3 : 2, -sim.vz * 0.1, k === 'dust' ? 0.5 : 1.8);
  }
  if (STAGE.frozen && theme.thru && sim.bee !== null) { boulder ??= scene.getObjectByName('avalanche'); for (let i = 0; i < 2; i++) if (Math.random() < 0.8) emit('snow', { x: boulder.position.x + jit(1.6), y: boulder.position.y + 0.2 + Math.random() * 0.5, z: boulder.position.z + 0.9 }, 0, 1.5, 1.2, 1.8); } // 큰 눈덩이가 구르며 눈을 피워 올린다
  tickParts(dt); traces?.tick(dt, time, sim); aimBeam();
  ringT += dt; if (sim.surface === 'water' && v > 0.4 && ringT > 0.22) { ringT = 0; const r = rings.reduce((a, b) => (a.userData.t > b.userData.t ? a : b)); r.userData.t = 0; r.position.x = sim.x; r.position.z = sim.z; }
  for (const r of rings) { r.userData.t += dt; const u = r.userData.t / 1.6; r.visible = u < 1; r.scale.setScalar((0.8 + u * 2.4) * SIZE); r.material.opacity = (traces ? 0.09 : 0.07) * (1 - u); }
  if (sim.fall > 0 && !wasFall) { STAGE.frozen ? audio.bump() : audio.splash(); for (let i = 0; i < 26; i++) emit(STAGE.frozen ? 'snow' : 'water', { x: sim.x, y: sim.y + 0.3, z: sim.z }, 0, 3.4, 0, 3.4); } wasFall = sim.fall > 0;
  if (sim.hits > seenHits) { audio.bump(); for (let i = 0; i < 10; i++) emit('dust', { x: sim.x, y: sim.y + 0.4, z: sim.z }, 0, 1.2, 0, 2.6); } seenHits = sim.hits;
  if (sim.falls > seenFalls) snap(); seenFalls = sim.falls;
  const lost = sim.cargo.length - sim.kept(); if (lost > lostSeen) { audio.drop(); sim.cargo.forEach((c, i) => $('cargo').children[i]?.classList.toggle('lost', c.state === 'lost')); } lostSeen = lost;
  if (sim.phase === 'fail' && $('card').hidden) showFail();
  tickArrive(dt); tickCamera(time, dt); world.water.tick(-sim.z); world.farmTick(started ? sim.time : 0, sim.z); const seen = world.cull(camera.position.z); tickMovers(started ? sim.time : time, sim.z, sim.crushed, sim.bumped); tickPaddies(time, sim); world.air.tick(time, sim.gust, sim.z); storm?.(time); audio.update(sim, input.throttle, time, dt, started); tickHud(dt);
  sky.position.copy(camera.position); if (theme.blizzard) { const k = fogAt(-sim.z); sky.material.uniforms.veil.value = k; scene.fog.color.set(FOG).lerp(WHIRL, k); } // 눈보라 속에서는 하늘도 뿌옇게 덮인다
  // 그림자 텍셀에 맞춰 이동해 떨림을 막는다
  const g = SW * 2 / SH * 8; if (still) still.aim(sim.x, sim.y, sim.z - (SW - 13), seen); else sun.target.position.set(Math.round(sim.x / g) * g, sim.y, Math.round((sim.z - (SW - 13)) / g) * g); sun.position.copy(sun.target.position).addScaledVector(sunDir, 65);
}
const dir = new THREE.Vector3();
let beat = 0; // 농장 지도의 그림자는 거의 움직이지 않아서, 휴대폰과 내장그래픽에서는 세 장면에 한 번만 다시 그린다
function draw() {
  renderer.info.reset();
  const m = menu.mode; renderer.shadowMap.autoUpdate = !(lite && m === 'map'); if (!renderer.shadowMap.autoUpdate && beat++ % 3 === 0) renderer.shadowMap.needsUpdate = true;
  const sc = m ? menu.scene : scene; renderer.toneMappingExposure = m ? 1.02 : theme.exposure;
  if (post) {
    post.light.scene = sc; post.light.sunDir = m ? menu.sunDir : sunDir; const soft = !m && theme.soft; // 1코스: 150cm(38칸)부터 초점이 풀린다. 흐려질 곳은 접촉 그림자를 세지 않는다
    const at = soft ? Math.max(2, tmp.copy(truck.root.position).sub(camera.position).dot(camera.getWorldDirection(dir))) : 0; // 초점은 늘 차에 맞춘다
    post.lens.focus.value = at; post.lens.far0.value = m ? 120 : soft ? theme.crisp ?? at * 2 : 55; post.lens.far1.value = m ? 360 : soft ? theme.crisp ? 130 : 70 : 165; post.lens.blur.value = soft || 0.0022; post.light.gather.uniforms.reach.value.set(soft ? 34 : 60, soft ? 20 : 30);
    post.lens.speed.value = started && sim.phase === 'drive' ? clamp((sim.speed - 3) / 6, 0, 1) : 0; post.render();
  } else renderer.render(sc, camera);
}
if (import.meta.env.DEV) $('debug').hidden = false; // 개발 서버에서는 프레임 표시를 켜 둔다. F1로 끄고 켠다
// 느린 기기에서는 해상도를 단계적으로 낮춘다
const adapt = createAdapt(() => renderer.getPixelRatio(), r => { renderer.setPixelRatio(r); resize(); }, phone ? low ? { ...PHONE, min: 0.75 } : PHONE : lite ? LAPTOP : undefined, () => { if (!menu.mode) stepDown(tier, localStorage); }); // 해상도를 끝까지 낮춰도 느리면 다음 코스부터 한 단계 낮은 화질로 연다
function frame(now) {
  requestAnimationFrame(frame); if (busy) return; const raw = last && (now - last) / 1000; /* 준비를 마친 첫 장면은 0초로 센다 */ last = now;
  frames++; fpsT += raw; // 해상도를 바꾸면 캔버스가 비워진다. 그린 뒤에 바꾸면 초록 배경이 비치므로 꼭 그리기 전에 바꾼다
  if (fpsT > 0.5) { game.fps = frames / fpsT; adapt(game.fps, document.hidden); if (!$('debug').hidden) $('debug').textContent = `${game.fps.toFixed(0)} fps\n${renderer.info.render.calls} calls\n${(renderer.info.render.triangles / 1000).toFixed(0)}k tris (그림자 포함)\ns ${(-sim.z).toFixed(1)}  v ${sim.speed.toFixed(1)}  ${sim.surface}`; frames = fpsT = 0; }
  if (!paused) { tick(Math.min(raw, 0.05)); draw(); }
}
const game = window.__game = { scene, camera, sim, renderer, post, tick, draw, snap, start, menu, fps: 0 };
if (still) sortCasters(scene);
if (scene.environment === hdr) await skyCame; // 흐린 하늘을 쓰는 코스는 노을 사진을 기다리지 않는다
snap(); let shaders; if (renderer.extensions.has('KHR_parallel_shader_compile')) { renderer.setRenderTarget(post ? post.light.target : null); shaders = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); } // 셰이더 수십 개를 한꺼번에 준비한다. 하나씩 하면 첫 화면이 10초 넘게 멈춘다
await uploadTextures(renderer); await shaders; // 셰이더가 준비되는 동안 그림을 올린다
world.water.warm(draw); draw(); // 첫 장면을 가려진 채로 한 번 그려 남은 준비를 끝낸다
document.body.classList.add('ready'); vegs('cargo'); if (auto || params.has('go')) start(); else if (params.has('courses')) openMenu('map'); requestAnimationFrame(frame);

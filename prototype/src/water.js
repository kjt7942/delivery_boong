// 거울 반사 물: 주변 풍경을 실제로 비추고, 물가로 갈수록 투명해진다
import * as THREE from 'three';
import { DEPTH } from './winter.js';
import { MIRROR } from './crowd.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { base, ground, pathX, STAGE } from './track.js';
import { RINGS } from './rain.js';
import { SPRING } from './spa.js';
import { BANK, bankGlsl } from './fogbank.js';
import { clearWater } from './hdwater.js';

export function createWater(scene, camera, uTime, sunDir, theme, low, touch, clear, tread) { // clear: ?look=water 시험판의 맑은 물. // tread: 언 물 위에 바퀴 자국을 찍는 것
  const N = 256, data = new Uint8Array(N * N * 4), waves = [];
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 18; i++) waves.push([Math.round(rnd() * 20 - 10), Math.round(rnd() * 20 - 10), rnd() * 6.28]); // 정수 주파수라 이음매가 없다
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let dx = 0, dy = 0; for (const [a, b, p] of waves) { const c = Math.cos((a * x + b * y) / N * 6.2832 + p) / waves.length; dx += a * c; dy += b * c; }
    data.set([128 + dx * 30, 128 + dy * 30, 255, 255], (y * N + x) * 4);
  }
  const wet = theme.rain && theme.thru; // 빗방울 파문
  const nm = new THREE.DataTexture(data, N, N); nm.wrapS = nm.wrapT = THREE.RepeatWrapping; nm.magFilter = THREE.LinearFilter; nm.minFilter = THREE.LinearMipmapLinearFilter; nm.generateMipmaps = true; nm.needsUpdate = true;
  const pools = [];
  const add = (x, z, y, w, d, plain = low, rough = 0.2, cold = STAGE.frozen, calm = false) => { if (cold && DEPTH.k) plain = true; // 눈에 덮인 얼음은 비칠 것이 없다
    // plain: 거울 반사 없이 그린다. 반사 물 하나마다 화면을 한 번 더 그리고 메모리를 쓴다
    const fine = theme.thru && w < 12, geo = new THREE.PlaneGeometry(w, d, Math.ceil(w * (fine ? 3 : 1.6)), Math.ceil(d * (fine ? 3 : 1.6))), p = geo.attributes.position, depth = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) depth[i] = y - ground(x + p.getX(i), z - p.getY(i)) - (fine ? 0.4 * Math.max(0, 1 - (d / 2 - Math.abs(p.getY(i))) / 1.4) : 0); // 물판 끝이 잘려 보이지 않게
    geo.setAttribute('depth', new THREE.BufferAttribute(depth, 1));
    let m;
    if (plain) {
      m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: cold ? theme.thru ? 0x54798c : 0xbcd6e4 : STAGE.frozen ? 0x3f8f94 : calm ? 0x2a2216 : 0x3d3424, roughness: calm ? 0.1 : rough, normalMap: nm, normalScale: new THREE.Vector2(0.15, 0.15).multiplyScalar(calm ? 0.22 : theme.thru ? 0.55 : 1), transparent: true, opacity: cold ? 0.97 : 0.75, envMapIntensity: calm ? 2.6 : theme.thru ? 1.5 : 2 }));
      if (cold) m.material.userData.snow = 'max(smoothstep(' + (DEPTH.k ? '.25,.33' : '.50,.58') + ',sNoise(vCover*.62)*.72+sNoise(vCover*1.9)*.28)*.95, .85*smoothstep(.035,.008,sCrack(vCover.xz*.42 + .10*sNoise(vCover*2.)))*smoothstep(.36,.5,sNoise(vCover*.9+5.)))' + (tread ? '*(1.-1.85*smoothstep(.03,.18,-dent)) + .85*smoothstep(.03,.18,-dent)' : ''); // 바람에 쓸린 눈이 군데군데 남고 흰 금이 갔다
      if (cold && theme.thru) m.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= .3; // 낮은 해와 달이 얼음을 하얗게 태우지 않게'); };
      if (cold && tread) tread.treadable(m.material);
      const spa = theme.thru && STAGE.frozen && !cold; if (spa) { m.material.userData.bare = true; m.material.color.set(0xffffff); m.material.opacity = 1; m.material.envMapIntensity = 0.7; m.material.roughness = 0.35; }
      const shore = theme.thru && !cold; // 얕아지며 스러지는 물가
      if (wet || shore) m.material.onBeforeCompile = sh => { sh.uniforms.uTime = uTime;
      if (shore) { sh.vertexShader = 'attribute float depth; varying float vD;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vD = depth;'); sh.fragmentShader = 'varying float vD;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(1.7, 1., smoothstep(.0,.25,vD)); diffuseColor.a *= smoothstep(.0,.075,vD) * mix(.75,1.2,smoothstep(.05,.45,vD));').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= .3;'); } // 낮은 해가 웅덩이를 하얗게 태우지 않게
      if (spa) { sh.vertexShader = 'varying vec3 vS;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vS = (modelMatrix * vec4(position, 1.)).xyz;'); // 옥빛 온천: 뽀얗고, 군데군데 거품이 올라온다
        sh.fragmentShader = 'uniform float uTime; varying vec3 vS;' + SPRING + '\n' + sh.fragmentShader.replace('diffuseColor.rgb *= mix(1.7, 1., smoothstep(.0,.25,vD)); diffuseColor.a *= smoothstep(.0,.075,vD) * mix(.75,1.2,smoothstep(.05,.45,vD));', `float sfar = distance(cameraPosition, vS); vec3 bub = sfar < 24. ? spaBubbles(vS.xz, uTime)*smoothstep(24.,14.,sfar)*smoothstep(.04,.14,vD) : vec3(0.);
 diffuseColor.rgb = mix(vec3(.50,.62,.55), vec3(.19,.46,.44), smoothstep(.02,.34,vD)) + bub.z*vec3(.42,.42,.38); diffuseColor.a = smoothstep(.0,.05,vD)*mix(.80,.97,smoothstep(.04,.2,vD));`)
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb*vec3(.06,.20,.18); // 노을 아래서도 옥빛이 남는다')
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix*vec4(bub.x, 0., bub.y, 0.)).xyz*.45);'); }
      if (calm) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= .10; // 넓은 논물은 하늘만 비추고 해에 하얗게 타지 않는다');
      if (!wet) return; sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.)).xyz;');
      sh.fragmentShader = 'uniform float uTime; varying vec3 vW;' + RINGS + '\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { float far = distance(cameraPosition, vW); if (far < 26.) { vec2 q = rainRings(vW.xz, uTime) * .30 * (1. - smoothstep(12., 26., far)); normal = normalize(normal + (viewMatrix * vec4(q.x, 0., q.y, 0.)).xyz); } }'); };
    } else {
      m = new Reflector(geo, { textureWidth: touch ? 512 : 1024, textureHeight: touch ? 288 : 576, clipBias: 0.003, multisample: 0, shader: {
        name: 'Pond', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tN: { value: null }, uTime: { value: 0 }, sun: { value: null }, sunC: { value: null }, fogC: { value: null }, fogD: { value: 0 }, uBank: { value: BANK }, ...(cold && tread && { tTrack: { value: null }, tWay: { value: null } }) },
        vertexShader: (cold && tread ? '#define TREAD\nuniform sampler2D tWay; varying vec2 vLane;\n' : '') + 'attribute float depth; uniform mat4 textureMatrix; varying vec4 vR; varying vec3 vW; varying float vD; void main(){ vD=depth; vR=textureMatrix*vec4(position,1.); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;' + (cold && tread ? ` float ts=clamp(-w.z,0.,${tread.last.toFixed(1)}), ti=floor(ts); vLane=vec2(w.x-mix(texelFetch(tWay,ivec2(int(ti),0),0).r,texelFetch(tWay,ivec2(int(ti)+1,0),0).r,ts-ti),-w.z);` : '') + ' }',
        fragmentShader: `${cold && tread ? '#define TREAD\nuniform sampler2D tTrack; varying vec2 vLane;\n' : ''}${wet ? '#define RAIN\n' + RINGS : ''}${cold ? '#define FROZEN\n' + (theme.thru ? '#define CLEARICE\n' : '') : STAGE.frozen ? '#define SPA\n' + SPRING : ''}${calm ? '\n#define CALM\n' : ''}\nconst vec3 DAY = vec3(${(theme.ice ?? [1, 1, 1]).map(v => v.toFixed(2))});\nuniform sampler2D tDiffuse,tN; uniform float uTime,fogD; uniform vec3 sun,sunC,fogC; varying vec4 vR; varying vec3 vW; varying float vD;${bankGlsl}
          vec2 h22(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
          float crack(vec2 p){ vec2 i=floor(p), f=fract(p); float a=9., b=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); float d=length(g+h22(i+g)-f); if(d<a){ b=a; a=d; } else b=min(b,d); } return b-a; }
          void main(){
            #ifdef FROZEN
            // 언 물: 결은 멈추고, 깊이 비치는 푸른 얼음에 금과 기포, 바람에 쓸린 눈이 얹힌다
            vec3 v=normalize(cameraPosition-vW); float dc=distance(cameraPosition,vW), sharp=1.-smoothstep(12.,40.,dc);
            vec2 e=texture2D(tN,vW.xz*.05).xy-.502, k=texture2D(tN,vW.zx*.31).xy-.502; vec2 q=vW.xz+e*.7+k*.12;
            float big=crack(q*.42), fine=crack(q*1.5+7.), lines=(1.-smoothstep(.0,.035,big))+.45*(1.-smoothstep(.0,.05,fine))*smoothstep(.45,.1,big)*sharp;
            vec2 under=q-v.xz/max(v.y,.2)*.22; float deep=(1.-smoothstep(.0,.09,crack(under*.42)))*.4; // 금이 얼음 속으로 이어진 그늘
            vec2 cell=floor(vW.xz*5.), bp=fract(vW.xz*5.)-.5-(h22(cell)-.5)*.6; float bubble=step(.8,h22(cell+3.).x)*smoothstep(.14,.09,length(bp))*sharp;
            vec3 body=mix(vec3(.40,.60,.70), vec3(.09,.25,.36), smoothstep(.0,.8,vD)); body+=vec3(.05,.08,.09)*(k.x+e.y)*2.5;
            #ifdef CLEARICE
            body=mix(vec3(.34,.44,.49), vec3(.045,.095,.125), smoothstep(.0,.7,vD)) + vec3(.03,.045,.05)*(k.x+e.y)*2.; lines*=.75; // 맑은 연못 얼음은 깊을수록 검푸르다
            float haze=smoothstep(.40,.75,texture2D(tN,q*.021).x+k.y*.5); body=mix(body, vec3(.42,.52,.58), haze*.45); // 기포가 갇혀 뿌연 자리
            #endif
            body*=DAY; vec3 refl=vec3(0.); for(int i=0;i<6;i++){ float a=float(i)*1.047+h22(vW.xz*31.).x*6.28; refl+=min(texture2D(tDiffuse, vR.xy/vR.w+vec2(cos(a),sin(a)*1.7)*(.006+.004*float(i))).rgb, vec3(1.4))/6.; } // 간유리처럼 흐린 반사
            float F=.08+.5*pow(1.-max(v.y,0.),3.);
            vec3 c=mix(body,refl,clamp(F,0.,.8)); c+=vec3(.05,.12,.16)*DAY*deep; c=mix(c,vec3(.80,.90,.96)*DAY,clamp(lines,0.,1.)*.7); c+=vec3(.2,.25,.28)*DAY*bubble;
            float g=pow(max(dot(reflect(-v,normalize(vec3(k.x*.12,1.,k.y*.12))),sun),0.),180.); c+=sunC*g*.7;
            vec2 d1=texture2D(tN,vec2(vW.x*.035,vW.z*.09)).xy-.502; float drift=smoothstep(.42,.95,.5+d1.x*4.+k.y*.8)*.8, rim=1.-smoothstep(.02,.16,vD+k.x*.35);
            #ifdef CLEARICE
            { vec2 d2=texture2D(tN,vW.xz*.13).xy-.502, d3=texture2D(tN,vW.zx*.55).xy-.502; drift=smoothstep(.60,.78,.5+d1.x*3.2+d2.y*1.4+d3.x*.5)*.92; } // 바람에 쓸려 모인 눈
            #endif
            #ifdef TREAD
            { ${tread ? tread.glsl : ''} drift=mix(drift,.8*(1.-drift),print); } // 맨얼음에는 눈이 무늬대로 찍히고, 눈 얹힌 자리는 얼음이 드러난다
            #endif
            c=mix(c,vec3(.80,.86,.93)*DAY,max(drift,rim*.95));
            c=mix(c,fogC,1.-exp(-fogD*fogD*dc*dc)); gl_FragColor=vec4(c, smoothstep(-.02,.02,vD));
            #else
            vec2 a=texture2D(tN,vW.xz*.11+vec2(.013,.02)*uTime).xy-.502, b=texture2D(tN,vW.zx*.27-vec2(.02,.011)*uTime).xy-.502, w=a+b*.6;
            #ifdef CALM
            w*=mix(.10,.62,smoothstep(.50,.80,.5+(texture2D(tN,vW.xz*.017+uTime*.004).x-.502)*3.4)); // 논물은 잔잔하다가 바람이 스치는 자리에만 잔물결이 인다
            #endif
            #ifdef RAIN
            vec2 rr=vec2(0.); { float far=distance(cameraPosition,vW); if(far<26.) rr=rainRings(vW.xz,uTime)*(1.-smoothstep(12.,26.,far)); } w=w*.6+rr*.10;
            #endif
            vec3 n=normalize(vec3(w.x*.22,1.,w.y*.22)), v=normalize(cameraPosition-vW); float dc=distance(cameraPosition,vW);
            vec3 refl=min(texture2D(tDiffuse, vR.xy/vR.w + w*.055).rgb, vec3(3.));
            float F=.2+.8*(.05+.95*pow(1.-max(dot(n,v),0.),3.));
            vec3 bed=mix(vec3(.16,.105,.055), vec3(.035,.045,.035), smoothstep(.1,.9,vD));
            #ifdef SPA
            vec3 bub=dc<30. ? spaBubbles(vW.xz,uTime)*smoothstep(30.,18.,dc)*smoothstep(.04,.14,vD) : vec3(0.); n=normalize(n+vec3(bub.x,0.,bub.y)*.35);
            #endif
            #ifdef CALM
            bed=mix(vec3(.20,.135,.075), vec3(.085,.060,.034), smoothstep(.1,.6,vD)+w.y*2.);
            #endif
            #ifdef SPA
            bed=mix(vec3(.48,.60,.54), vec3(.18,.45,.43), smoothstep(.02,.34,vD)) + bub.z*vec3(.42,.42,.38); F=min(F*.62,.6); // 온천은 뽀얀 옥빛
            #endif
            float g=pow(max(dot(reflect(-v,normalize(vec3(w.x*.55,1.,w.y*.55))),sun),0.),260.);
            vec3 c=mix(bed,refl,clamp(F*1.15,0.,.92))+sunC*g*.9;
            #ifdef RAIN
            c*=1.+clamp(dot(rr,vec2(-.35,.8)),-.5,.7)*.75; // 파문의 볕 드는 쪽은 밝고 뒤쪽은 어둡다
            #endif
            float edge=smoothstep(.0,.05,vD)*(1.-smoothstep(.05,.13,vD)); c+=vec3(.16,.13,.1)*edge*(.5+w.x);
            c=mix(c,fogC,1.-exp(-fogD*fogD*dc*dc));${bankGlsl ? ' { vec4 bk=fogBankOf(vW-cameraPosition); c=mix(c,fogC*.97+bk.rgb,bk.a); }' : ''}
            gl_FragColor=vec4(c, smoothstep(-.01,.05,vD)*mix(.62,.95,smoothstep(.05,.7,vD)+F*.3));
            #endif
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }` } });
      if (clear) m.material.fragmentShader = clearWater(m.material.fragmentShader);
      const get = m.getReflectionCamera; m.getReflectionCamera = c => { const r = get.call(m, c); r.layers.set(0); r.layers.enable(MIRROR); return r; };
      // 멀리 있는 물은 비춘 그림을 그대로 두고, 휴대폰은 두 프레임에 한 번만 다시 비춘다
      const reflect = m.onBeforeRender; let drawn = 0;
      m.onBeforeRender = (...a) => { if (a[2] !== camera) return; if (drawn++ && (!m.userData.near || (touch && drawn % 2))) return; reflect.apply(m, a); }; // 풀, 돌 같은 작은 것은 비추지 않는다
      const u = m.material.uniforms; u.tN.value = nm; if (cold && tread) { u.tTrack = tread.uniform; u.tWay = tread.way; } u.uTime = uTime; u.sun.value = sunDir; u.sunC.value = new THREE.Color(theme.sun); u.fogC.value = new THREE.Color(theme.fog); u.fogD.value = theme.fogD; m.material.transparent = true;
    }
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.userData.s = -z; scene.add(m); pools.push(m);
  };
  // 진창에 고인 흙탕물: 길을 따라 휘는 한 장. 얕은 데서는 비치며 스러져 물가가 저절로 생긴다
  const mire = (a, b) => {
    const L = b - a + 5, nx = low || touch ? 24 : 32, nz = Math.ceil(L * (low || touch ? 2.4 : 3)), geo = new THREE.PlaneGeometry(11, 1, nx, nz), p = geo.attributes.position, depth = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) { const u = (p.getY(i) + 0.5) * L, s = a - 2.5 + u, w = p.getX(i), x = pathX(s) + w, y = base(s) - 0.17; p.setXYZ(i, x, y, -s); const near = Math.max(...[-0.3, 0.3].flatMap(e => [ground(x + e, -s), ground(x, e - s)])), g = ground(x, -s); depth[i] = y - (g + Math.max(g, near)) / 2 - 0.35 * Math.max(0, 1 - Math.min(u, L - u, 5.5 - Math.abs(w)) / 2); } // 가장자리로 갈수록 얕아져 끝이 잘려 보이지 않는다
    geo.setAttribute('depth', new THREE.BufferAttribute(depth, 1)); geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0x33210f, roughness: 0.1, normalMap: nm, normalScale: new THREE.Vector2(0.1, 0.1), transparent: true, envMapIntensity: 1.5 });
    mat.onBeforeCompile = sh => { sh.uniforms.uTime = uTime; sh.uniforms.tN = { value: nm };
      sh.vertexShader = 'attribute float depth; varying float vD; varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vD = depth; vW = position;');
      sh.fragmentShader = `uniform sampler2D tN; uniform float uTime; varying float vD; varying vec3 vW;${wet ? RINGS : ''}\n` + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float silt = texture2D(tN, vW.xz*.09 + uTime*.002).x*.6 + texture2D(tN, vW.zx*.31).y*.4, dd = vD + (silt-.5)*.22; // 흙이 풀려 뿌연 데와 맑은 데
          diffuseColor.rgb = mix(vec3(.175,.112,.062), vec3(.060,.040,.022), smoothstep(.02,.22,dd)) * (.8 + .8*(silt-.3)); diffuseColor.a = smoothstep(.0,.055,vD) * mix(.62,.96,smoothstep(.02,.16,vD));`)
        .replace('#include <normal_fragment_maps>', `vec2 rp = (texture2D(tN, vW.xz*.23 + vec2(.010,.016)*uTime).xy + texture2D(tN, vW.zx*.61 - vec2(.014,.009)*uTime).xy - 1.004)*.16;${wet ? ' { float far = distance(cameraPosition, vW); if (far < 26.) rp += rainRings(vW.xz, uTime)*.30*(1.-smoothstep(12.,26.,far)); }' : ''}
          normal = normalize((viewMatrix * vec4(normalize(vec3(rp.x, 1., rp.y)), 0.)).xyz);`)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= .16;'); };
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.userData.s = (a + b) / 2; scene.add(m); pools.push(m);
  };
  // 불러오는 동안 반사를 한 번 그려 둔다. 달리다가 첫 웅덩이가 보일 때 준비하면 휴대폰이 0.1초 멈춘다
  const warm = draw => {
    const m = pools.find(q => q.getReflectionCamera); if (!m) return; const { x, y, z } = m.position, p = camera.position.clone(), q = camera.quaternion.clone();
    camera.position.set(x, y + 3, z + 30); camera.lookAt(x, y + 1, z - 30); camera.updateMatrixWorld(); draw(); camera.position.copy(p); camera.quaternion.copy(q); camera.updateMatrixWorld();
  };
  return { add, mire, warm, tick(s) { if (low) nm.offset.set(uTime.value * 0.012, uTime.value * 0.02); for (const m of pools) { const d = m.userData.s - s; m.visible = d > -18 && d < 150; m.userData.near = d < 52; } } };
}

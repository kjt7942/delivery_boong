// ?look=water 시험판(1코스, PC): 얕은 물이 맑게 비치고 바닥에 햇빛 그물이 일렁인다
import * as THREE from 'three';
import { WATER_Y, STAGE, ground, pools, puddleY } from './track.js';
import { uTime } from './world.js';

// 물결이 렌즈처럼 빛을 모은 세기. 잔물결 여섯 겹을 지난 햇빛이 바닥에서 얼마나 좁게 모이는지(야코비 행렬식의 역수) 바로 셈한다. 평균은 0.5쯤이다
const WAVES = Array.from({ length: 6 }, (_, i) => { const a = i * 2.4 + 0.5, k = 2.4 * 1.13 ** i; return [Math.cos(a) * k, Math.sin(a) * k, 0.55 * Math.sqrt(k) * (i % 2 ? 1 : -1), 0.55 / (k * k), i * 1.9]; });
const NET = `float sunNet(vec2 p, float t, float focus){
    p += .22*vec2(sin(p.y*1.1 + t*.31), sin(p.x*1.3 - t*.27)); float xx = 0., yy = 0., xy = 0., s;
    ${WAVES.map(w => { const [x, y, v, a, o] = w.map(n => +n.toFixed(4)); return `s = ${(-a).toFixed(5)}*sin(dot(p, vec2(${x.toFixed(4)}, ${y.toFixed(4)})) + t*${v.toFixed(3)} + ${o.toFixed(2)}); xx += s*${(x * x).toFixed(4)}; yy += s*${(y * y).toFixed(4)}; xy += s*${(x * y).toFixed(4)};`; }).join('\n    ')}
    return min(.25/(abs((1. + focus*xx)*(1. + focus*yy) - focus*focus*xy*xy) + .10), 2.); }`;

// 땅: 꼭짓점마다 물 깊이를 적어 두고, 물에 잠긴 바닥의 햇빛에 그물 무늬를 곱한다. 그늘에는 저절로 생기지 않는다
export function hdBed(mat, geo) {
  const p = geo.attributes.position, sunk = new Float32Array(p.count), [a, , , b] = STAGE.pond, all = pools();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), pool = all.find(q => Math.abs(q.s + z) < 5); let y = -z > a - 5 && -z < b + 5 ? WATER_Y : pool ? puddleY(pool.s) : -Infinity;
    sunk[i] = Math.max(-1, y - ground(x, z));
  }
  geo.setAttribute('sunk', new THREE.BufferAttribute(sunk, 1));
  const before = mat.onBeforeCompile; mat.onBeforeCompile = (sh, r) => {
    before.call(mat, sh, r); sh.uniforms.uNet = uTime;
    sh.vertexShader = 'attribute float sunk; varying float vSunk;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSunk = sunk;');
    sh.fragmentShader = `uniform float uNet; varying float vSunk; ${NET}\n` + sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if (vSunk > -.45) { float far = smoothstep(46., 22., distance(cameraPosition, vP)); // 물 밖 물가에는 되비친 빛이 옅게 어른거린다
        if (far > 0.) { float net = sunNet(vP.xz*1.5, uNet*1.5, mix(1., 1.5, smoothstep(.0, .4, vSunk))) - .45;
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, dot(reflectedLight.directDiffuse, vec3(.4,.5,.1))*vec3(1.12,1.,.72), under*.75); // 물속에서는 붉은빛이 먼저 스러진다
          reflectedLight.directDiffuse *= 1. + net * far * (vSunk > 0. ? 3.4*under : .0);
          reflectedLight.directDiffuse += diffuseColor.rgb * max(net, 0.) * far * .32 * smoothstep(-.45, -.04, vSunk) * smoothstep(.06, .0, vSunk) * directionalLights[0].color * RECIPROCAL_PI * hNetLit; } }`)
      .replace('#include <lights_fragment_begin>', 'float under = smoothstep(.0, .10, vSunk); normal = normalize(mix(normal, normalize(vNormal), under*.85)); // 물속 바닥은 요철을 눌러 그물이 또렷하게 앉는다\n#include <lights_fragment_begin>\n float hNetLit = smoothstep(0., .02, dot(reflectedLight.directDiffuse, vec3(1.)));'); // 볕이 드는 곳에만
  };
}

// 물: 비친 풍경과 바닥 흙빛을 섞던 것을, 비침 + 깊을수록 흐려지는 물빛 + 비쳐 보이는 진짜 바닥으로 나눈다
export function clearWater(src) {
  const swap = (from, to) => { if (!src.includes(from)) throw new Error('물 셰이더가 바뀌었다: ' + from); src = src.replace(from, to); };
  swap('float F=.2+.8*(.05+.95*pow(1.-max(dot(n,v),0.),3.));', 'float F=min(.03+.36*pow(1.-max(dot(n,v),0.),3.6)+.40*smoothstep(16.,46.,dc),.85), murk=1.-exp(-vD*.9), cover=F+(1.-F)*murk;');
  swap('vec3 c=mix(bed,refl,clamp(F*1.15,0.,.92))+sunC*g*.9;', 'vec3 c=(refl*F+vec3(.060,.075,.040)*(1.-F)*murk)/max(cover,.02)+sunC*g*.9;');
  swap('smoothstep(-.01,.05,vD)*mix(.62,.95,smoothstep(.05,.7,vD)+F*.3)', 'smoothstep(-.01,.05,vD)*clamp(cover+g,0.,1.)');
  return src;
}

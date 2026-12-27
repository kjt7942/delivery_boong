// 길에 깔린 안개 더미. 화면 전체를 뿌옇게 하는 대신, 시선이 안개를 지나는 길이만큼만 가린다. 그래서 밖에서도 보이고 안에 들어가면 둘러싸인다
import * as THREE from 'three';
import { base, STAGE } from './track.js';

// [흐른 시간, 안개 바닥 높이, -, 켜짐]. 모든 재질이 이 배열 하나를 함께 본다
export const BANK = new Float32Array(4), on = () => BANK[3] > 0;
export let bankGlsl = ''; // 자기 셰이더로 그리는 웅덩이가 가져다 쓴다
const f = x => Number(x).toFixed(4), v3 = a => `vec3(${a.map(f).join(',')})`;
export function fogBank(sky, theme, sunDir) {
  const zones = STAGE.frozen || !theme.thru ? [] : STAGE.fogZones ?? []; if (!zones.length) return;
  BANK[3] = 1; const warm = new THREE.Color(theme.sun);
  const glsl = `
    uniform vec4 uBank;
    float bkH(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float bkN(vec3 x){ vec3 i=floor(x), q=fract(x); q=q*q*(3.-2.*q); return mix(mix(mix(bkH(i),bkH(i+vec3(1,0,0)),q.x),mix(bkH(i+vec3(0,1,0)),bkH(i+vec3(1,1,0)),q.x),q.y),mix(mix(bkH(i+vec3(0,0,1)),bkH(i+vec3(1,0,1)),q.x),mix(bkH(i+vec3(0,1,1)),bkH(i+vec3(1,1,1)),q.x),q.y),q.z); }
    float bkR(float x){ return x<0. ? 0. : x<10. ? x*x*.05 : x-5.; } // 가장자리 10칸에서 서서히 짙어지는 띠의 누적 두께
    vec4 fogBankOf(vec3 v){ // v: 눈에서 그 점까지. 돌려주는 값은 [빛깔, 가리는 정도]
      float s0=-cameraPosition.z, ds=-v.z, edge=abs(ds)>.02 ? ds : .02, lo=min(s0,s0+edge), hi=max(s0,s0+edge); if(!(${zones.map(([a, b]) => `lo<${f(b + 5)} && hi>${f(a - 5)}`).join(' || ')})) return vec4(0.); // 시선이 안개 띠에 닿지 않으면 셈할 것이 없다
      float L=length(v), clear=1.; vec3 rd=v/max(L,.001);
      ${zones.map(([a, b]) => `{ float A=${f(a - 5)}, B=${f(b - 5)}, s1=s0+edge, dens=((bkR(s1-A)-bkR(s1-B))-(bkR(s0-A)-bkR(s0-B)))/edge;
        if(dens>.002){ float m=clamp((mix(clamp(s0,A,B+10.),clamp(s1,A,B+10.),.4)-s0)/edge,0.,1.); vec3 p=cameraPosition+v*m, w=p*vec3(.20,.42,.20)+vec3(uBank.x*.16,-uBank.x*.05,uBank.x*.09); float puff=bkN(w)*.65+bkN(w*2.3+7.)*.35;
          vec2 hi=max(vec2(p.y,cameraPosition.y+v.y)-uBank.y-1.6-3.2*puff,0.); float low=.6*exp(-hi.x*.34)+.4*exp(-hi.y*.34), tau=.112*L*dens*low*(.62+.76*puff); clear*=exp(-tau*tau); } }`).join('\n')}
      float s=max(dot(rd,${v3(sunDir.toArray())}),0.); return vec4(${v3(warm.toArray())}*(.09*s+.20*pow(s,8.)), 1.-clear); }`;
  bankGlsl = glsl;
  const C = THREE.ShaderChunk, put = (k, a, b) => { C[k] = C[k].replace(a, b); };
  put('fog_pars_vertex', 'varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFogV;');
  put('fog_vertex', 'vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z; vFogV = mvPosition.xyz * mat3(viewMatrix);');
  put('fog_pars_fragment', 'varying float vFogDepth;', `varying float vFogDepth; varying vec3 vFogV;${glsl}`);
  // 지도 화면도 같은 재질을 쓰므로, 코스의 안개 짙기(0.0045 이상)일 때만 그린다
  put('fog_fragment', 'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', 'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );\n if (fogDensity > .0045) { vec4 bk = fogBankOf(vFogV); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor*.97 + bk.rgb, bk.a); }');
  for (const lib of Object.values(THREE.ShaderLib)) if (lib.uniforms?.fogColor) lib.uniforms.uBank = { value: BANK };
  const m = sky.material; m.uniforms.uBank = { value: BANK }; const cut = m.fragmentShader.indexOf('void main()'); m.fragmentShader = m.fragmentShader.slice(0, cut) + glsl + '\n' + m.fragmentShader.slice(cut).replace('#include <colorspace_fragment>', '#include <colorspace_fragment>\n      { vec4 bk = fogBankOf(d*90.); gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(fog, 1.)).rgb*.97 + bk.rgb, bk.a); }');
}
export function drift(t, s) { if (!on()) return; BANK[0] = t; const [a, b] = STAGE.fogZones.reduce((p, q) => Math.abs((q[0] + q[1]) / 2 - s) < Math.abs((p[0] + p[1]) / 2 - s) ? q : p); BANK[1] = base(Math.min(b, Math.max(a, s))); }

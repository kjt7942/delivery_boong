// 폭풍우: 먼 하늘의 번개, 번쩍이는 구름과 들판
import * as THREE from 'three';

const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const SLOT = 9; // 아홉 칸 초마다 한 번. 눈부심을 막으려고 한 번에 두 번까지만 번쩍인다
const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// 하늘 셰이더에 끼울 번개. bolt: [가로 방향, 밝기, 모양 씨앗]
export const BOLT = `uniform vec3 bolt;
    vec3 lightning(vec3 d, float a, float cloudy){ float f=bolt.y; if(f<=.002) return vec3(0.); float s=bolt.z, y=d.y, off=0., amp=.055, fr=9.;
      for(int i=0;i<5;i++){ off+=(n(vec2(y*fr+s*31.,s*7.+float(i)))-.5)*amp; fr*=2.1; amp*=.56; }
      float x=a-bolt.x-off, top=smoothstep(.62,.48,y)*smoothstep(-.01,.02,y), core=smoothstep(.0021,.0005,abs(x))*top, halo=exp(-abs(x)*46.)*top*.34;
      float y0=.20+.16*fract(s*5.3), fork=(n(vec2(y*26.+s*17.,3.))-.5)*.05, side=fract(s*3.7)>.5?1.:-1., x2=x-side*(y0-y)*.55-fork*smoothstep(y0,y0-.05,y); core+=.55*smoothstep(.0014,.0003,abs(x2))*step(y,y0)*smoothstep(.02,.07,y);
      vec2 q=vec2((a-bolt.x)*1.5,(y-.42)*1.9); return vec3(.78,.86,1.15)*f*(core*5.+halo+(.10+.55*cloudy)*exp(-dot(q,q)*2.6)); }`;

export function createStorm(scene, sky, hemi, audio) {
  const u = sky.material.uniforms.bolt.value, h0 = hemi.intensity, e0 = scene.environmentIntensity, fog0 = scene.fog.color.clone(), lit = new THREE.Color(0x9fb0cc); let last = -1;
  return t => {
    const k = Math.floor(t / SLOT), a = t - k * SLOT - 2 - hash(k) * 5, p2 = 0.17 + 0.1 * hash(k + 5); let f = 0;
    if (a > 0 && a < 1.4) f = calm ? 0.3 * Math.exp(-a * 3) : Math.exp(-a * 11) + (a > p2 ? 0.75 * Math.exp(-(a - p2) * 6) : 0);
    if (a > 0 && a < 1.4 && last !== k) { last = k; u.x = (hash(k + 2) - 0.5) * 0.95; u.z = hash(k + 9); audio.thunder(0.9 + 1.4 * hash(k + 4), 0.5 + 0.5 * hash(k + 3)); }
    u.y = Math.min(1, f); hemi.intensity = h0 * (1 + 1.5 * u.y); scene.environmentIntensity = e0 * (1 + 0.8 * u.y); scene.fog.color.copy(fog0).lerp(lit, 0.32 * u.y);
  };
}


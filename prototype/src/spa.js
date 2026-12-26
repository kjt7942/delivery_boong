// 겨울 온천: 옥빛 물에 보글거리는 거품과, 물 위로 피어오르는 김
import * as THREE from 'three';

// 물 셰이더(water.js)가 함께 쓴다. xy: 거품이 일으키는 물결, z: 거품 테의 흰빛
export const SPRING = `
  vec3 spaSeed(vec2 p){ return fract(sin(vec3(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)),dot(p,vec2(419.2,371.9))))*43758.5453); }
  vec3 spaLayer(vec2 p, float t){ vec2 g=floor(p); vec3 r=spaSeed(g); float k=t*(.5+.6*r.z)+r.x*9., n=floor(k), u=k-n; vec3 q=spaSeed(g+n*5.1); if(q.z<.42) return vec3(0.); // 칸마다 하나씩 부풀다 터진다
    vec2 d=fract(p)-.3-.4*q.xy; float l=length(d), R=(.10+.16*q.z)*sqrt(min(u*1.35,1.)), pop=step(u,.74), rim=smoothstep(R,R-.035,l)*smoothstep(R-.10,R-.02,l), w=(l-R-(u-.74)*1.1)*16.;
    return vec3(d/max(l,.001)*(pop*rim*.9+(1.-pop)*sin(w)*exp(-w*w*.16)*(1.-u)*3.), pop*(rim*.75+.30*smoothstep(R,R*.2,l))); }
  vec3 spaBubbles(vec2 p, float t){ return spaLayer(p*2.1,t)+spaLayer(p*3.7+5.3,t*1.2)*.8+spaLayer(p*6.1+1.7,t*1.5)*.55; }`;

// 김: 뭉게뭉게 부풀며 올라가 옅어지는 뭉치들. 한 번에 그리고, 멀거나 코앞에 온 뭉치는 접는다. at: {x, y, z, w 옆 폭, d 앞뒤 폭}
export function steam(at, uTime, tint, fine) {
  const N = 64, data = new Uint8Array(N * N * 4), waves = []; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) { const f = 1 + i * 0.22, a = rnd() * 6.28; waves.push([Math.cos(a) * f, Math.sin(a) * f, rnd() * 6.28, 1 / f]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / (N - 1) * 2 - 1, v = y / (N - 1) * 2 - 1, r = Math.hypot(u, v); let n = 0; for (const [a, b, p, k] of waves) n += k * Math.cos(a * u * 2.4 + b * v * 2.4 + p); const e = Math.max(0, 1 - r * (1.05 - 0.13 * n)); data.set([255, 255, 255, 255 * Math.min(1, e * e * (3 - 2 * e) * (0.85 + 0.13 * n))], (y * N + x) * 4); }
  const puff = new THREE.DataTexture(data, N, N); puff.magFilter = THREE.LinearFilter; puff.minFilter = THREE.LinearMipmapLinearFilter; puff.generateMipmaps = true; puff.needsUpdate = true;
  const each = fine ? 26 : 13, home = [], seed = [];
  for (const p of at) for (let i = 0; i < each; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()); home.push(p.x + Math.cos(a) * r * p.w, p.y, p.z + Math.sin(a) * r * p.d); seed.push((i + rnd()) / each, rnd(), rnd()); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('home', new THREE.InstancedBufferAttribute(new Float32Array(home), 3)); g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 3)); g.instanceCount = home.length / 3;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime, puff: { value: puff }, tint: { value: tint } },
    vertexShader: `attribute vec3 home, seed; uniform float uTime; varying vec2 q; varying float k; void main(){ float u=fract(uTime*(.10+.05*seed.y)+seed.x), size=mix(.45,1.75,sqrt(u))*(.75+.5*seed.z), a=seed.y*6.28+u*(seed.z-.5)*2.2;
      vec3 p=home+vec3(sin(uTime*.5+seed.z*9.)*.3*u+.5*u*u, .1+3.1*pow(u,.85), cos(uTime*.4+seed.y*7.)*.25*u); vec4 m=viewMatrix*vec4(p,1.); float d=-m.z;
      k=smoothstep(0.,.16,u)*pow(1.-u,1.3)*smoothstep(48.,30.,d)*smoothstep(1.6,4.5,d); q=position.xy*.5+.5; mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a)); m.xy+=r*position.xy*size; gl_Position=k<.004 ? vec4(2.,2.,2.,1.) : projectionMatrix*m; }`,
    fragmentShader: `uniform sampler2D puff; uniform vec3 tint; varying vec2 q; varying float k; void main(){ gl_FragColor=vec4(tint, texture2D(puff,q).a*k*${fine ? '.46' : '.62'}); }` }));
  m.frustumCulled = false; m.layers.set(1); return m;
}

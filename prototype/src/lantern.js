// 밤길의 청사초롱: 굽은 막대 끝에 매달린 붉고 푸른 비단 등. 속불이 흔들리고 바람에 살랑인다
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { sin, cos, PI } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z), HANG = V(1.3, 3.72, 0);
// lit: 1 비단(속불이 비친다), 0 나무와 끈. swing: 매단 자리에서 아래로 내려간 길이(막대는 0)
function part(g, color, lit = 0, swing = false) {
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), k = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const q = V().fromBufferAttribute(p, i), v = color(q); c.set(v, i * 3); k[i * 2] = lit; k[i * 2 + 1] = swing ? Math.max(0, -q.y) : 0; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('lamp', new THREE.BufferAttribute(k, 2)); return g;
}
export function lanternGeometry(fine) {
  const N = fine ? 48 : 16, wood = q => [0.10, 0.045, 0.022].map(v => v * (0.8 + 0.4 * sin(q.y * 60 + q.x * 25))), gold = () => [0.55, 0.34, 0.07], red = q => { const k = 0.7 + 0.3 * sin(Math.atan2(q.z, q.x) * 20); return [0.42 * k, 0.018 * k, 0.018 * k]; }, line = [];
  for (let i = 0; i <= (fine ? 26 : 9); i++) { const t = i / (fine ? 26 : 9), y = -0.30 - 0.92 * t; line.push(new THREE.Vector2(0.335 + 0.10 * sin(PI * t) ** 0.8, y)); }
  const silk = new THREE.LatheGeometry(line, N), body = [
    part(silk, q => (q.y > -0.76 ? [1, 0.034, 0.016] : [0.012, 0.055, 0.62]), 1, true),
    ...[-0.285, -1.235].map(y => part(new THREE.CylinderGeometry(0.375, 0.375, 0.065, fine ? 32 : 12).translate(0, y, 0), wood, 0, true)), part(new THREE.TorusGeometry(0.437, 0.017, 5, N).rotateX(PI / 2).translate(0, -0.76, 0), gold, 0, true),
    part(new THREE.CylinderGeometry(0.13, 0.32, 0.09, fine ? 24 : 8).translate(0, -0.21, 0), wood, 0, true), part(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 5).translate(0, -0.09, 0), red, 0, true),
    part(new THREE.CylinderGeometry(0.013, 0.013, 0.16, 5).translate(0, -1.33, 0), red, 0, true), part(new THREE.SphereGeometry(0.055, fine ? 14 : 7, 8).translate(0, -1.42, 0), gold, 0, true)];
  for (let i = 0, n = fine ? 26 : 7; i < n; i++) { const a = i * 2.4, r = 0.055 * Math.sqrt((i + 0.5) / n); body.push(part(new THREE.CylinderGeometry(0.008, 0.011, 0.42, 4).translate(0, -0.21, 0).rotateX(sin(a) * r * 1.6).rotateZ(-cos(a) * r * 1.6).translate(cos(a) * r * 0.6, -1.44, sin(a) * r * 0.6), red, 0, true)); } // 술
  for (const g of body) g.translate(...HANG);
  const pole = new THREE.CatmullRomCurve3([V(0, -0.5, 0), V(0.02, 1.5, 0.02), V(0.03, 3.1, 0), V(0.32, 3.86, 0), V(0.86, 4.0, 0), V(1.3, 3.76, 0)]);
  return mergeGeometries([...body, part(new THREE.TubeGeometry(pole, fine ? 40 : 14, 0.062, fine ? 10 : 6), q => [0.20, 0.10, 0.045].map(v => v * (0.75 + 0.3 * sin(q.y * 9 + sin(q.y * 3) * 2)))), ...(fine ? [0.7, 1.9, 2.9].map(y => part(new THREE.TorusGeometry(0.064, 0.012, 5, 14).rotateX(PI / 2).translate(0.02, y, 0), wood)) : [])].map(g => { g.deleteAttribute('uv'); return g; }));
}
const FLICKER = 'float flick(float s, float t){ return .90+.06*sin(t*7.3+s*3.)+.05*sin(t*12.7+s*5.)*sin(t*3.1+s); }';
export function lanternMat(uTime) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = `attribute vec2 lamp; varying vec3 vL; varying float vLit, vFl; uniform float uTime; ${FLICKER}\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float seed = instanceMatrix[3].z*.7; vL = position - vec3(${HANG.x},${HANG.y},0.); vLit = lamp.x; vFl = flick(seed, uTime);
      transformed.x -= lamp.y*.05*sin(uTime*1.3+seed); transformed.z -= lamp.y*.07*sin(uTime*1.05+seed*1.7);`);
    sh.fragmentShader = 'varying vec3 vL; varying float vLit, vFl;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (vLit > .5) { float a = atan(vL.z, vL.x), rib = smoothstep(.0,.10, abs(fract(a*1.90986)-.5)), h = (vL.y+.80)/.42, weave = .93+.07*sin(a*210.)*sin(vL.y*380.);
        vec3 nv = normalize(vNormal); float face = abs(dot(nv, normalize(vViewPosition))), core = exp(-h*h*1.1)*(.30+.95*face*face);
        vec3 warm = vColor.rgb*mix(vec3(1.), vec3(1.35,1.2,.85), core); totalEmissiveRadiance += (warm*(.36+.95*core) + vec3(1.,.42,.12)*pow(core,3.)*.10)*mix(.38,1.,rib)*weave*vFl; diffuseColor.rgb *= .35; }`);
  };
  return m;
}
// 등 둘레로 번지는 빛무리. 한 번에 그린다
export function lanternHalo(spots, uTime) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap(p => [p.x, p.y, p.z])), 3)); g.instanceCount = spots.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime },
    vertexShader: `attribute vec3 at; varying vec2 q; varying float k; uniform float uTime; ${FLICKER} void main(){ q=position.xy; vec4 m=viewMatrix*vec4(at,1.); float d=-m.z; k=flick(at.z*.7,uTime)*smoothstep(90.,30.,d)*smoothstep(.8,4.,d); m.xy+=q*2.3; m.xyz*=1.-.5/max(d,1.); gl_Position=projectionMatrix*m; }`,
    fragmentShader: 'varying vec2 q; varying float k; void main(){ float r=length(q); if(r>1.) discard; float a=pow(1.-r,2.6); gl_FragColor=vec4(vec3(1.,.40,.13)*a*k*.42,1.); }' }));
  m.frustumCulled = false; return m;
}
export const LAMP_AT = V(HANG.x, HANG.y - 0.78, 0);

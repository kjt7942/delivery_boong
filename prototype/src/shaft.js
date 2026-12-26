// 눈발에 비친 헤드라이트 빛줄기: 등마다 앞으로 퍼지는 원뿔 하나. 옆에서 볼수록 옅고 멀수록 스러진다. 원점은 두 등의 한가운데, 앞이 -z
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const LONG = 13, WIDE = 3.3;
export function lightShaft() {
  const cone = x => new THREE.CylinderGeometry(WIDE, 0.05, LONG, 28, 1, true).rotateX(-Math.PI / 2).scale(1, 0.62, 1).translate(0, 0, -LONG / 2).rotateY(-x * 0.10).rotateX(-0.03).translate(x, 0, 0);
  const m = new THREE.Mesh(mergeGeometries([cone(-0.34), cone(0.34)]), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n, e; varying float a; void main(){ a=uv.y; vec4 q=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; e=-q.xyz; gl_Position=projectionMatrix*q; }',
    fragmentShader: 'varying vec3 n, e; varying float a; void main(){ float k=abs(dot(normalize(n),normalize(e))); gl_FragColor=vec4(vec3(1.,.82,.56)*pow(k,2.2)*.16*pow(1.-a,1.6)*smoothstep(.0,.05,a),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  m.frustumCulled = false; m.renderOrder = 2; return m;
}

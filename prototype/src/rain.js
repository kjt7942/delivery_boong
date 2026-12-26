// 실사 비: 거리마다 굵기가 다른 빗줄기, 땅에 부딪혀 튀는 물방울, 물 위의 동그란 파문
import * as THREE from 'three';

// 빗줄기: 카메라 둘레 상자를 되풀이한다. 가는 띠라서 가까운 것은 굵고 흐리게, 먼 것은 실처럼 보인다
export function streaks(scene, uTime, n, rnd, slant = 0.05) { // slant: 늘 부는 바람에 기운 정도
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
  const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = rnd(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const gust = { value: 0 }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime, gust, tall: { value: 900 } },
    vertexShader: `uniform float uTime, gust, tall; attribute vec4 seed; varying vec2 vQ; varying float vA;
      void main(){ vec3 b=vec3(30.,16.,34.), o=cameraPosition-vec3(15.,7.,31.); float v=21.+seed.w*7.;
        vec3 fall=normalize(vec3(gust*.16+${slant.toFixed(3)},-1.,.03)), q=seed.xyz*b+fall*uTime*v, w=o+mod(q-o,b); float len=.55+.55*seed.w;
        vec4 p=viewMatrix*vec4(w,1.), e=viewMatrix*vec4(w-fall*len,1.); float d=-p.z; vec2 s=normalize(vec2(e.y-p.y,p.x-e.x)+1e-5);
        float px=d*2./(projectionMatrix[1][1]*tall), r=max(.0085,px*.55); // 화소보다 가늘면 굵기 대신 옅게 한다
        vec4 c=mix(p,e,position.y); c.xy+=s*position.x*r; vQ=position.xy; vA=min(1.,.0085/(px*.55))*smoothstep(1.4,4.,d)*(1.-smoothstep(20.,31.,d)); gl_Position=projectionMatrix*c; }`,
    fragmentShader: `varying vec2 vQ; varying float vA; void main(){ float x=abs(vQ.x), body=smoothstep(1.,.35,x), tail=smoothstep(0.,.12,vQ.y)*smoothstep(1.,.25,vQ.y);
        gl_FragColor=vec4(mix(vec3(.62,.70,.76), vec3(1.05,1.08,1.1), smoothstep(.55,.0,x)), body*tail*vA*.46); }`,
  }));
  m.layers.set(1); m.frustumCulled = false; m.onBeforeRender = r => { m.material.uniforms.tall.value = r.domElement.height; }; m.renderOrder = 5; scene.add(m); return gust;
}

// 왕관 물보라: 한 자리에 방울 예닐곱 개가 포물선으로 튀고, 바닥에는 얇은 물 고리가 번진다. spots: [x, y, z, 물 위인가]
export function crowns(spots, uTime, fine) {
  const k = fine ? 7 : 4, pos = [], part = [], idx = [];
  for (let d = -1; d < k; d++) { const o = pos.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x, y, 0); part.push(d); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const base = new THREE.InstancedBufferGeometry(); base.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); base.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); base.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime },
    vertexShader: `uniform float uTime; attribute float part; attribute vec4 spot; varying vec2 vQ; varying float vA, vRing;
      float h(float n){ return fract(sin(n)*43758.5453); }
      void main(){ float id=dot(spot.xz,vec2(12.989,78.233)), T=.75+.9*h(id), k=uTime/T+h(id+3.), n=floor(k), t=fract(k)*T, life=.30, u=t/life; vQ=position.xy; vRing=step(part,-.5);
        vec3 c=spot.xyz+vec3(h(id+n)-.5,0.,h(id+n*1.7)-.5)*.5*(1.-spot.w*.3); float big=.55+.75*h(id+n*2.3);
        if(u>1.){ gl_Position=vec4(2.,2.,2.,1.); vA=0.; return; }
        if(vRing>.5){ float r=(.04+.22*sqrt(u))*big; c+=vec3(position.x,0.,position.y)*r; c.y+=.025; vA=(1.-u)*(1.-u)*.25; gl_Position=projectionMatrix*viewMatrix*vec4(c,1.); return; }
        float a=part*(6.283/${k}.)+h(id+n+part)*1.1, sp=(.35+.45*h(id+part*7.+n))*big, up=(1.1+1.1*h(id+part*3.+n))*sqrt(big);
        c+=vec3(cos(a)*sp*t, up*t-7.5*t*t*.5+.02, sin(a)*sp*t); vec4 p=viewMatrix*vec4(c,1.); float r=(.006+.010*h(id+part*11.))*big, vy=up-7.5*t; p.xy+=position.xy*vec2(r, r*(1.+abs(vy)*.55)); vA=.62*smoothstep(0.,.08,u)*(1.-smoothstep(.75,1.,u)); gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 vQ; varying float vA, vRing; void main(){ float r=length(vQ), a=vRing>.5 ? smoothstep(.80,.95,r)*smoothstep(1.,.95,r) : smoothstep(1.,.6,r);
        vec3 c=vRing>.5 ? vec3(.78,.84,.88) : mix(vec3(.45,.52,.56), vec3(.98,1.02,1.05), smoothstep(.9,.0,length(vQ-vec2(-.25,.35)))); if(a*vA<.01) discard; gl_FragColor=vec4(c,a*vA); }`,
  });
  return { mat, make(list) { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; Object.assign(g.attributes, base.attributes); g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4)); g.instanceCount = list.length; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.layers.set(1); m.renderOrder = 4; return m; } };
}

// 파문: 칸마다 한 방울씩, 저마다 다른 때에 떨어져 고리로 번진다. 기울기(xz)를 돌려준다
export const RINGS = `
  vec3 dropSeed(vec2 p){ return fract(sin(vec3(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)),dot(p,vec2(419.2,371.9))))*43758.5453); }
  vec2 ringsAt(vec2 p, float t){ vec2 g=floor(p), f=fract(p), s=vec2(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); vec3 r=dropSeed(g+o); float k=t*(.65+.35*r.z)+r.z*9., n=floor(k), u=k-n; vec3 q=dropSeed(g+o+n*7.3);
      vec2 d=f-o-.15-.7*q.xy; float l=length(d), w=(l-u*.92)*13.; s+=d/max(l,.001)*sin(w)*exp(-w*w*.10)*(1.-u)*(1.-u)*(.35+.65*q.z); } return s; }
  vec2 rainRings(vec2 p, float t){ return ringsAt(p*.95,t*1.5)+ringsAt(p*1.9+4.3,t*1.9)*.7; }`;

// 길섶 물길: 빗물이 길 양옆 둑 밑을 따라 출발점 쪽(언덕에서는 아래쪽)으로 흐른다. 땅 셰이더와 떠내려가는 잎이 같은 식을 쓴다
export const RILL = { v: 0.42, glsl: `
  float rillAt(vec2 lane){ float e=sign(lane.x), s=lane.y; return abs(lane.x)-(2.55+.24*sin(s*.31+e*2.)+.12*sin(s*.83+e)); }
  float rillWide(float s){ return .23+.07*sin(s*.61+1.)+.04*sin(s*1.9); }`,
  at: (side, s) => side * (2.55 + 0.24 * Math.sin(s * 0.31 + side * 2) + 0.12 * Math.sin(s * 0.83 + side)) };

// 물에 떠내려가는 젖은 잎. runs: 잎마다 { pts: 지나는 자리들, time: 다 지나는 데 걸리는 초, size }. 끝에서는 가라앉듯 작아지고 처음 자리에서 다시 떠오른다
export function driftLeaves(scene, geos, mat, runs, tint) {
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), T = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), hash = n => { n = Math.sin(n * 91.7) * 43758.5453; return n - Math.floor(n); };
  const sets = geos.map((g, j) => { const own = runs.filter((_, i) => i % geos.length === j), m = new THREE.InstancedMesh(g, mat, own.length); own.forEach((_, i) => m.setColorAt(i, tint(i * 7 + j))); m.frustumCulled = false; m.receiveShadow = true; m.layers.set(1); scene.add(m); return { m, own, j }; });
  return (t, z0) => { for (const { m, own, j } of sets) { own.forEach((l, i) => {
    const r = i * 7 + j + 1, a = t / l.time + hash(r), u = a - Math.floor(a), f = Math.min(0.9999, u + 0.02 * Math.sin(u * 25 + r)) * (l.pts.length - 1), k = Math.max(0, Math.floor(f)), p = l.pts[k], q = l.pts[k + 1], far = z0 - p.p.z;
    if (far < -6 || far > 44) { M.makeScale(0, 0, 0); m.setMatrixAt(i, M); return; }
    P.lerpVectors(p.p, q.p, f - k); P.y += 0.006 * Math.sin(t * 2.3 + r); Q.slerpQuaternions(p.q, q.q, f - k).multiply(T.setFromAxisAngle(UP, r * 2.4 + u * 2.2 + 0.25 * Math.sin(t * 0.7 + r)));
    m.setMatrixAt(i, M.compose(P, Q, S.setScalar(l.size * Math.min(1, u * 12, (1 - u) * 12))));
  }); m.instanceMatrix.needsUpdate = true; } };
}

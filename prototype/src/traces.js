// 차가 지나간 흔적: 바퀴 자국, 흙먼지, 물보라, 밟히거나 날리는 낙엽. 고화질 빛(theme.js의 thru)을 쓰는 코스에서만 만든다
// 바퀴 자국은 길을 곧게 편 그림(가로 길 폭, 세로 거리)에 바퀴가 지나갈 때마다 GPU로 찍어 두고, 땅 셰이더(world.js terrain)가 그 그림으로 흙을 누른다
import * as THREE from 'three';
import { GOAL_S, STAGE, WATER_Y, canalWater, height, laneScale, laneX, pathX, pools, puddleY, surfaceAt } from './track.js';
import { SIZE } from './sim.js';

export const LANE_W = 9, LANE_S0 = -10, LANE_L = 180; // 자국을 남기는 길 폭과, 시작점, 그림 한 장의 거리. 더 긴 코스는 같은 그림을 돌려 쓴다
const TAU = Math.PI * 2, jit = a => (Math.random() - 0.5) * a, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const waterY = (x, z) => { const c = STAGE.canals.find(q => -z > q.a && -z < q.b); if (c) return canalWater(c); const p = pools().find(q => Math.abs(q.s + z) < 5); return p ? puddleY(p.s) : WATER_Y; };

// ---- 바퀴 자국 그림 ----
// R: 높이(0.5가 원래 땅, 낮으면 눌린 곳), G: 젖은 정도, B: 자국이 있는 정도
export function trackMap(small) {
  const target = new THREE.WebGLRenderTarget(small ? 512 : 1024, 8192, { depthBuffer: false, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  const n = Math.ceil(GOAL_S) + 60, way = new THREE.DataTexture(Float32Array.from({ length: n }, (_, s) => pathX(s)), n, 1, THREE.RedFormat, THREE.FloatType); way.needsUpdate = true; // 거리마다 길 가운데의 x. 논둑이나 널처럼 땅이 아닌 것도 제 자리의 자국을 찾는다
  return { target, uniform: { value: target.texture }, way: { value: way }, last: n - 2 };
}
function stamper(renderer, target) {
  const MAX = 16, geo = new THREE.BufferGeometry(), pos = new Float32Array(MAX * 12), uv = new Float32Array(MAX * 8), force = new Float32Array(MAX * 16), idx = [];
  for (let i = 0; i < MAX; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('force', new THREE.BufferAttribute(force, 4)); geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 force; varying vec4 k; varying vec2 q; void main(){ k=force; q=uv; gl_Position=vec4(position.xy,0.,1.); }',
    // q.x: 자국을 가로지르는 -1.35~1.35(±1이 바퀴 끝), q.y: 굴러간 거리에 무늬 촘촘함을 곱한 값, k.w: 무늬 번호(TREADS). 자국 바깥은 밀려 올라온 흙 턱
    fragmentShader: `varying vec4 k; varying vec2 q;
      float bar(float s, float duty){ return 1.-smoothstep(duty*.5-.07, duty*.5+.07, abs(fract(s)-.5)); } // 한 칸에서 duty만큼 눌린 막대
      float tread(vec2 p, float n){ float a=abs(p.x), half2=p.x>0.?.5:0.;
        if(n<.5) return bar(p.y+a*1.1+half2,.52)*smoothstep(.05,.14,a);                                       // 0 엇갈린 잔빗살
        if(n<1.5) return bar(p.x*2.+.5,.72)*(1.-.45*bar(p.y,.22));                                            // 1 세로줄 넷과 가는 가로 홈
        if(n<2.5) return bar(p.x*1.5+.34*(abs(fract(p.y*.8)-.5)*2.-.5)+.5,.66);                               // 2 지그재그 세로줄
        if(n<3.5){ float c=(p.x+1.)*2.; return bar(c,.76)*bar(p.y+floor(c)*.5,.70); }                         // 3 네 줄 엇갈린 네모 블록
        if(n<4.5) return a<.46 ? bar(p.x*1.09+.5,.96)*bar(p.y+p.x*.7+half2,.58)*smoothstep(.02,.09,a) : bar(p.y+half2+.25,.56)*smoothstep(.50,.58,a); // 4 가운데 블록과 큰 어깨 돌기
        if(n<5.5) return max(bar(p.y+a*1.5,.74)*smoothstep(.20,.27,a), 1.-smoothstep(.10,.16,a));             // 5 가운데 줄과 날렵한 V
        if(n<6.5) return bar(p.y+a*1.25+half2,.36)*smoothstep(-.06,.02,a);                                    // 6 농기계 빗살: 굵고 드문드문
        if(n<7.5) return bar(p.y+a*.55+half2,.50)*smoothstep(.03,.10,a)*(1.-.8*bar(a+.02,.10));                // 7 큰 삽날 돌기
        if(n<8.5) return a<.42 ? bar(p.y+a*2.4,.60) : bar(p.y*.5+.25,.70)*smoothstep(.48,.56,a);              // 8 가운데 다이아몬드 사슬과 넓은 어깨 판
        return bar(p.y+p.x*1.3,.62)*bar(p.x*1.5+.5,.80); }                                                    // 9 한쪽으로 기운 세 줄 블록
      void main(){ float a=abs(q.x), in1=1.-smoothstep(.90,1.02,a), big=step(5.5,k.w)*step(k.w,7.5), lug=tread(q,k.w);
      float rim=smoothstep(.92,1.08,a)*(1.-smoothstep(1.12,1.34,a))*(.7+.3*sin(q.y*2.6)); float h=.5-(mix(.15,.08,big)+mix(.22,.34,big)*lug)*in1*k.x+.20*rim*k.x;
      gl_FragColor=vec4(h, k.y*in1, in1*k.x, k.z*(1.-smoothstep(1.2,1.34,a))); }` });
  const mesh = new THREE.Mesh(geo, mat), scene = new THREE.Scene(), cam = new THREE.Camera(); mesh.frustumCulled = false; scene.add(mesh); let n = 0;
  const blank = new THREE.Color().setRGB(0.5, 0, 0, THREE.LinearSRGBColorSpace); let clean = LANE_S0 + LANE_L; // clean: 여기까지는 앞이 비어 있다
  const paint = clear => { const old = renderer.getRenderTarget(), auto = renderer.autoClear, c = new THREE.Color(), a = renderer.getClearAlpha(); renderer.getClearColor(c); renderer.setRenderTarget(target); renderer.autoClear = false;
    if (clear) { renderer.setClearColor(blank, 1); renderer.clear(); renderer.setClearColor(c, a); } else renderer.render(scene, cam);
    renderer.setRenderTarget(old); renderer.autoClear = auto; };
  return {
    clear() { n = 0; clean = LANE_S0 + LANE_L; paint(true); },
    // 앞쪽 48칸을 미리 비운다. 한 바퀴(180칸) 전에 찍은 자국이 다시 나타나지 않는다
    ahead(s) { while (s + 48 > clean) { const h = target.height, y = Math.floor((clean - LANE_S0) / LANE_L % 1 * h); target.scissorTest = true; target.scissor.set(0, y, target.width, Math.ceil(8 / LANE_L * h) + 1); paint(true); target.scissorTest = false; target.scissor.set(0, 0, target.width, h); clean += 8; } },
    // a→b로 굴러간 바퀴 한 토막. 좌표는 [길 가운데에서 벗어난 거리, 출발점부터의 거리]
    add(a, b, half, roll0, roll1, depth, wet, style, lap = Math.floor((a[1] - LANE_S0) / LANE_L)) {
      if (n >= MAX) return; const dx = b[0] - a[0], ds = b[1] - a[1], l = Math.hypot(dx, ds) || 1, nx = ds / l * half * 1.35, ns = -dx / l * half * 1.35, at = (p, i, k, s, r) => { pos.set([(p[0] + nx * k) / LANE_W * 2, ((p[1] + ns * k - LANE_S0) / LANE_L - lap) * 2 - 1, 0], (n * 4 + i) * 3); uv.set([k * 1.35, r], (n * 4 + i) * 2); force.set([depth, wet, 1, style], (n * 4 + i) * 4); };
      at(a, 0, -1, 0, roll0); at(a, 1, 1, 0, roll0); at(b, 2, 1, 0, roll1); at(b, 3, -1, 0, roll1); n++;
      const end = Math.floor((b[1] - LANE_S0) / LANE_L); if (end !== lap && lap === Math.floor((a[1] - LANE_S0) / LANE_L)) this.add(a, b, half, roll0, roll1, depth, wet, style, end); // 그림의 이음매를 넘는 토막은 양쪽에 찍는다
    },
    flush() { if (!n) return; geo.setDrawRange(0, n * 6); for (const k of ['position', 'uv', 'force']) geo.attributes[k].needsUpdate = true; paint(false); n = 0; },
  };
}

// ---- 먼지와 물보라 ----
// 그림 네 칸: 뭉게먼지, 튀는 물방울 떼, 물방울 하나, 진흙 튄 것
function sprites() {
  const S = 512, H = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const blot = (x, y, R, v, a) => { const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${v},${v},${v},${a})`); q.addColorStop(0.5, `rgba(${v},${v},${v},${a * 0.45})`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); };
  for (let i = 0; i < 150; i++) { const a = r() * TAU, d = r() ** 0.7 * 76, R = 14 + r() * 32 * (1 - d / 130); blot(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, R, 170 + Math.floor(r() * 85), 0.16); }
  for (let i = 0; i < 230; i++) { const a = r() * TAU, d = r() ** 0.8 * 112, R = (0.6 + r() ** 4 * 5) * (1.1 - d / 150); g.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.65})`; g.beginPath(); g.ellipse(H + 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, R, R * (1 + r() * 1.4), a + Math.PI / 2, 0, TAU); g.fill(); }
  for (let i = 0; i < 26; i++) { const a = r() * TAU, d = r() * 70; blot(H + 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 26 + r() * 22, 255, 0.10); } // 물방울 사이의 물안개
  { const x = 128, y = H + 128, q = g.createRadialGradient(x - 26, y - 30, 4, x, y, 92); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.3, 'rgba(225,230,230,.75)'); q.addColorStop(0.85, 'rgba(190,198,196,.55)'); q.addColorStop(1, 'rgba(190,198,196,0)'); g.fillStyle = q; g.fillRect(x - 100, y - 100, 200, 200); }
  for (let i = 0; i < 46; i++) { const a = r() * TAU, d = r() ** 0.8 * 104, R = 2 + r() ** 2 * 15 * (1.1 - d / 140); g.fillStyle = `rgba(${200 + r() * 55},${200 + r() * 55},${200 + r() * 55},1)`; g.beginPath(); g.ellipse(H + 128 + Math.cos(a) * d, H + 128 + Math.sin(a) * d, R, R * (0.7 + r() * 0.6), r() * 3, 0, TAU); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
const KINDS = { // 칸, 색, 짙기, 크기, 커지는 정도, 중력, 공기 저항, 수명, 속도 방향으로 늘어나는 정도
  dust: { f: 0, c: [0.60, 0.44, 0.30], a: 0.13, s: 0.28, grow: 0.95, g: -0.12, drag: 1.7, life: 1.5, long: 0 },
  powder: { f: 0, c: [0.86, 0.90, 0.96], a: 0.20, s: 0.22, grow: 0.8, g: 0.7, drag: 1.5, life: 1.1, long: 0 },
  mist: { f: 0, c: [0.80, 0.80, 0.76], a: 0.08, s: 0.30, grow: 0.9, g: 0.5, drag: 1.8, life: 0.8, long: 0 },
  spray: { f: 1, c: [0.80, 0.81, 0.77], a: 0.55, s: 0.21, grow: 0.66, g: 7.5, drag: 0.5, life: 0.75, long: 0.06 },
  drop: { f: 2, c: [0.88, 0.90, 0.88], a: 0.75, s: 0.024, grow: 0, g: 9, drag: 0.1, life: 0.95, long: 0.10 },
  clod: { f: 3, c: [0.055, 0.033, 0.021], a: 1, s: 0.13, grow: 0.12, g: 9, drag: 0.2, life: 0.7, long: 0 },
};
function sprayer(scene, N, sunColor) {
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const at = (k, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * n), n); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); return a; }, iP = at('iP', 4), iV = at('iV', 4), iC = at('iC', 4), iK = at('iK', 2);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: sprites() }, sunC: { value: sunColor } },
    vertexShader: `attribute vec4 iP,iV,iC; attribute vec2 iK; varying vec2 u,q; varying vec4 c; varying float puff;
      void main(){ q=position.xy; vec4 m=viewMatrix*vec4(iP.xyz,1.); vec2 p=position.xy; float s=sin(iK.y), k=cos(iK.y); vec2 v=(viewMatrix*vec4(iV.xyz,0.)).xy; float L=length(v);
        if(iV.w>0. && L>.01){ vec2 d=v/L; p=vec2(d.y,-d.x)*p.x + d*p.y*(1.+iV.w*L*3.); } else p=mat2(k,s,-s,k)*p;
        m.xy+=p*iP.w; gl_Position=projectionMatrix*m; vec2 cell=vec2(mod(iK.x,2.), 1.-floor(iK.x*.5)); u=(position.xy*.49+.5+cell)*.5; c=iC; puff=iK.x<.5?1.:0.; c.a*=smoothstep(.5,1.4,-m.z); }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 sunC; varying vec2 u,q; varying vec4 c; varying float puff; void main(){ vec4 t=texture2D(map,u); float a=t.a*c.a; if(a<.004) discard;
      vec3 k=c.rgb*mix(t.rgb, vec3(.72+.5*t.r)*(.85+.25*q.y)*mix(vec3(1.),sunC,.35), puff); gl_FragColor=vec4(k,a); }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.layers.set(1); scene.add(mesh); // 물에는 비추지 않는다
  const list = Array.from({ length: N }, () => ({ t: 1, life: 0 })); let next = 0, alive = 0;
  return {
    clear() { for (const p of list) p.life = 0; },
    emit(kind, x, y, z, vx, vy, vz, size = 1, alpha = 1) { const k = KINDS[kind]; Object.assign(list[next++ % N], { k, t: 0, life: k.life * (0.7 + Math.random() * 0.6), x, y, z, vx, vy, vz, size: size * (0.7 + Math.random() * 0.6), alpha, turn: Math.random() * TAU, spin: jit(1.2) }); },
    tick(dt, wind) {
      let n = 0; for (const p of list) { if (p.life <= 0) continue; p.t += dt; const u = p.t / p.life; if (u >= 1) { p.life = 0; continue; }
        const k = p.k, d = Math.exp(-k.drag * dt); p.vx = p.vx * d + wind * k.drag * dt * 0.12; p.vy = p.vy * d - k.g * dt; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.turn += p.spin * dt;
        const s = (k.s + k.grow * (1 - (1 - u) ** 2)) * p.size * SIZE, fade = Math.min(1, p.t / 0.07) * (1 - u) ** (k.f === 2 || k.f === 3 ? 0.5 : 1.3);
        iP.setXYZW(n, p.x, p.y, p.z, s); iV.setXYZW(n, p.vx, p.vy, p.vz, k.long); iC.setXYZW(n, ...k.c, k.a * fade * p.alpha); iK.setXY(n, k.f, p.turn); n++; }
      geo.instanceCount = n; mesh.visible = n > 0; if (n || alive) for (const a of [iP, iV, iC, iK]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } alive = n;
    },
  };
}

// ---- 낙엽 ----
// 바퀴에 밟히면 납작해지고, 빠르게 지나가면 바람에 떠올라 뒤집히며 내려앉는다
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
const slope = (x, z, out) => out.set(height(x - 0.2, z) - height(x + 0.2, z), 0.4, height(x, z - 0.2) - height(x, z + 0.2)).normalize();
export function leafLitter(scene, geos, mat, list, wet, lands, far) { // lands, far: 구간으로 나눠 먼 잎을 가벼운 모양으로 그린다(world.js)
  // wet: 비에 젖은 잎은 바닥에 붙어 날리지 않는다
  const leaves = list.map((m, i) => { const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); m.matrix.decompose(p, q, s); return { home: { p: p.clone(), q: q.clone(), s: s.x }, p, q, s: s.x, flat: 0, press: 0, air: false, v: new THREE.Vector3(), spin: new THREE.Vector3(), color: m.color, wait: 0 }; });
  const L = geos.length > 3 ? 128 : 16, part = l => lands ? Math.floor(l.p.z / L) : 0, sort = k => leaves.filter((_, i) => i % geos.length === k); geos.forEach((g, k) => new Set(sort(k).map(part)).forEach(z => { const own = sort(k).filter(l => part(l) === z), m = new THREE.InstancedMesh(g, mat, own.length); own.forEach((l, i) => { l.mesh = m; l.i = i; m.setColorAt(i, l.color); }); m.receiveShadow = m.castShadow = true; m.frustumCulled = false; m.layers.set(1); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); if (lands) lands.push({ m, a: z * L, b: (z + 1) * L, reach: 120, geos: [g, ...far[k]], at: [6, 26, 56, Infinity] }); }));
  const put = l => { M.compose(l.p, l.q, B.set(l.s, l.s * (1 - 0.86 * l.flat), l.s)); l.mesh.setMatrixAt(l.i, M); l.mesh.instanceMatrix.needsUpdate = true; }; leaves.forEach(put); if (lands) for (const m of new Set(leaves.map(l => l.mesh))) { m.computeBoundingSphere(); m.boundingSphere.radius += 6; m.frustumCulled = true; } // 6: 바람에 날려 가는 거리
  const near = leaves.filter(l => Math.abs(l.p.x - pathX(-l.p.z)) < 5.5), stain = (l, k) => { l.mesh.setColorAt(l.i, C.copy(l.color).multiplyScalar(k)); l.mesh.instanceColor.needsUpdate = true; };
  return {
    reset() { for (const l of near) { l.p.copy(l.home.p); l.q.copy(l.home.q); l.flat = l.press = l.wait = 0; l.air = false; stain(l, 1); put(l); } },
    tick(dt, time, car, wheels) {
      const v = Math.hypot(car.vx, car.vz), fx = -Math.sin(car.yaw), fz = -Math.cos(car.yaw);
      for (const l of near) {
        if (!l.air) {
          const dx = l.p.x - car.x, dz = l.p.z - car.z; if (l.press !== l.flat) { l.flat = Math.min(l.press, l.flat + dt * 12); put(l); } if (dx * dx + dz * dz > 9 || v < 0.6) continue; l.wait -= dt;
          const reach = l.s * 0.45; let hit = false; for (const w of wheels) if (Math.abs((l.p.x - w.x) * fz - (l.p.z - w.z) * fx) < w.half + reach && Math.abs((l.p.x - w.x) * fx + (l.p.z - w.z) * fz) < 0.16 + reach) hit = true;
          if (hit) { if (!l.press) { l.press = 1; l.p.y = height(l.p.x, l.p.z) + 0.018; slope(l.p.x, l.p.z, A); Q2.setFromUnitVectors(A.set(0, 1, 0).applyQuaternion(l.q), slope(l.p.x, l.p.z, B)); l.q.premultiply(Q2); stain(l, 0.72); put(l); } l.wait = 0.25; continue; }
          if (wet) continue;
          // 차가 막 지나간 자리: 뒤따르는 바람에 떠오른다. 밟혀 붙은 잎은 잘 뜨지 않는다
          const along = dx * fx + dz * fz, across = dx * -fz + dz * fx; if (l.wait > 0 || v < 2.6 || along > 0.9 || along < -2.0 || Math.abs(across) > 1.5) continue; if (Math.random() > dt * v * (l.press ? 0.25 : 2.2)) { continue; }
          const side = Math.sign(across) || 1, k = clamp(v / 8, 0.3, 1.2) * (l.press ? 0.7 : 1); l.air = true; l.v.set(car.vx * 0.32 + -fz * side * (0.7 + Math.random()) * k + jit(0.8), (1.5 + Math.random() * 1.7) * k, car.vz * 0.32 + fx * side * (0.7 + Math.random()) * k + jit(0.8)); l.spin.set(jit(14), jit(9), jit(14)); l.phase = Math.random() * 6;
        } else {
          const drag = Math.exp(-1.5 * dt); l.v.x = l.v.x * drag + Math.sin(time * 5 + l.phase) * dt * 1.6; l.v.z = l.v.z * drag + Math.cos(time * 4.3 + l.phase) * dt * 1.6; l.v.y = Math.max(-0.9, l.v.y - 3.4 * dt); l.p.addScaledVector(l.v, dt); l.flat = Math.max(0, l.flat - dt * 1.5); l.spin.multiplyScalar(Math.exp(-0.7 * dt));
          const w = l.spin.length(); if (w > 0.01) l.q.premultiply(Q2.setFromAxisAngle(A.copy(l.spin).divideScalar(w), w * dt));
          const inWater = surfaceAt(l.p.x, l.p.z) === 'water', g = (inWater ? waterY(l.p.x, l.p.z) : height(l.p.x, l.p.z)) + 0.03;
          if (l.p.y < g + 0.25 && l.v.y < 0) { slope(l.p.x, l.p.z, B); if (inWater) B.copy(UP); A.set(0, 1, 0).applyQuaternion(l.q); if (A.dot(B) < 0) B.negate(); Q2.setFromUnitVectors(A, B); l.q.premultiply(Q.identity().slerp(Q2, Math.min(1, dt * 9))); } // 내려앉으며 땅에 눕는다
          if (l.p.y <= g) { l.p.y = g; l.air = false; l.press = l.flat = 0; l.wait = 0.6; slope(l.p.x, l.p.z, B); if (inWater) B.copy(UP); A.set(0, 1, 0).applyQuaternion(l.q); if (A.dot(B) < 0) B.negate(); l.q.premultiply(Q2.setFromUnitVectors(A, B)); }
          put(l);
        }
      }
    },
  };
}

// ---- 모두 묶기 ----
// prints: 바퀴마다 [옆, 뒤로 떨어진 거리, 반폭, 앞바퀴인지]와 무늬, 촘촘함, 눌리는 세기. 차 모형(pickup.js)이 실제 바퀴에서 뽑아 준다
export function createTraces(renderer, scene, map, litter, sunColor, small, prints) {
  const stamp = stamper(renderer, map.target), spray = sprayer(scene, small ? 260 : 620, sunColor), k0 = small ? 0.55 : 1;
  let wheels = []; const fit = list => { wheels = list.map(p => ({ ...p, side: Math.sign(p.lx), roll: 0, wet: 0, dirty: 0, last: null })); }; fit(prints);
  let was = false, debt = 0; stamp.clear();
  const reset = () => { stamp.clear(); spray.clear(); litter?.reset(); for (const w of wheels) { w.last = null; w.wet = w.dirty = 0; } was = false; };
  const rainy = ['rain', 'storm'].includes(STAGE.theme) || STAGE.mood === 'clearMeadow'; // 비 오는 날에는 먼지 대신 물이 튄다
  const snowy = STAGE.theme === 'snow'; // 눈길에서는 흙먼지 대신 눈가루가 날린다
  return { reset, fit,
    tick(dt, time, sim) {
      const sy = Math.sin(sim.yaw), cy = Math.cos(sim.yaw), v = Math.abs(sim.speed), dir = Math.sign(sim.speed) || 1, rate = dt * 60 * k0; let inWater = 0, frontWater = false; stamp.ahead(-sim.z);
      for (const w of wheels) {
        w.x = sim.x + w.lx * cy + w.lz * sy; w.z = sim.z - w.lx * sy + w.lz * cy; w.y = height(w.x, w.z); const under = surfaceAt(w.x, w.z), on = under === 'bog' ? 'mud' : under, s = -w.z, p = [laneX(w.x, s), s], grounded = sim.fall <= 0;
        const step = w.last ? Math.hypot(p[0] - w.last[0], p[1] - w.last[1]) : 0; w.on = on; if (on === 'water') { inWater++; frontWater ||= w.front; w.wet = 1; } else { w.wet *= Math.exp(-step / 5); }
        if (on === 'mud') w.dirty = 1; else w.dirty *= Math.exp(-step / 3.5);
        if (step > 2.5 || !w.last || !grounded || on === 'wood' && !snowy) w.last = p; // 되돌아가거나 건너뛴 자리에는 긋지 않는다
        else if (step > 0.05) { const deep = { mud: 1, slush: 0.62, dry: snowy ? 0.6 : rainy ? 0.5 : 0.34, gravel: snowy ? 0.42 : 0.16, grass: snowy ? 0.55 : 0.12, water: 0.5, drift: 1, ice: 0.8, frozen: 0.8, wood: 0.5 }[on] ?? 0; w.roll += step * dir; stamp.add(w.last, p, w.half * laneScale(s) * (on === 'mud' ? 1.12 : 1), (w.roll - step * dir) * w.pitch, w.roll * w.pitch, Math.min(1.25, Math.max(deep, w.dirty * 0.6, w.wet * 0.5) * w.press), Math.max(w.wet * 0.9, on === 'mud' ? 0.45 : w.dirty * 0.5), w.style); w.last = p; }
        // 흙먼지: 마른 길에서 빠를수록, 뒷바퀴에서 더 난다
        if (rainy && on !== 'water' && on !== 'wood' && v > 2 && Math.random() < rate * clamp(v / 14, 0, 0.5)) spray.emit('drop', w.x + jit(0.15), w.y + 0.06, w.z + jit(0.15), -sim.vx * 0.10 + jit(0.8), 0.8 + v * 0.16 + Math.random(), -sim.vz * 0.10 + jit(0.8), 0.8);
        if (!rainy && (on === 'dry' || on === 'gravel') && v > 1.2 && w.wet < 0.2 && Math.random() < rate * clamp((v - 1) / 13, 0, 0.6) * (w.front ? 0.35 : 1)) spray.emit(snowy ? 'powder' : 'dust', w.x + jit(0.12), w.y + 0.07, w.z + jit(0.12), sim.vx * 0.16 + cy * w.side * 0.3 + jit(0.5), 0.35 + Math.random() * 0.45, sim.vz * 0.16 - sy * w.side * 0.3 + jit(0.5), 0.7 + v * 0.05);
        if (on === 'mud' && v > 1 && Math.random() < rate * v / 16) spray.emit('clod', w.x, w.y + 0.12, w.z, -sim.vx * 0.12 + cy * w.side * 0.5 + jit(0.9), 1.2 + Math.random() * (0.8 + v * 0.22), -sim.vz * 0.12 - sy * w.side * 0.5 + jit(0.9));
        if (on === 'water' && v > 0.8) { const y = waterY(w.x, w.z), out = 0.7 + v * 0.26; // 바퀴 옆으로 갈라지는 물
          if (Math.random() < rate * clamp(v / 9, 0, 0.75)) spray.emit('spray', w.x + cy * w.side * 0.1, y + 0.05, w.z - sy * w.side * 0.1, sim.vx * 0.35 + cy * w.side * out + jit(0.6), 0.9 + v * 0.22 + Math.random() * 0.6, sim.vz * 0.35 - sy * w.side * out + jit(0.6), 0.55 + v * 0.06, clamp(v / 5, 0.3, 1));
          for (let i = 0; i < 2; i++) if (Math.random() < rate * clamp(v / 8, 0, 0.8)) spray.emit('drop', w.x, y + 0.06, w.z, sim.vx * 0.3 + cy * w.side * out * 1.3 + jit(1.4), 1.4 + Math.random() * (1 + v * 0.3), sim.vz * 0.3 - sy * w.side * out * 1.3 + jit(1.4)); }
        if (on !== 'water' && w.wet > 0.5 && Math.random() < rate * 0.12) spray.emit('drop', w.x + jit(0.2), w.y + 0.35, w.z + jit(0.2), sim.vx * 0.5, 0.2, sim.vz * 0.5, 0.7); // 물에서 나와 떨어지는 물방울
      }
      // 물에 뛰어드는 순간: 앞바퀴 양옆으로 크게 솟는 물벽
      if (frontWater && !was && v > 1.2) { const k = clamp(v / 6, 0.35, 1.25), n = Math.round(34 * k * k0), y = waterY(sim.x, sim.z), fx = -sy * dir, fz = -cy * dir;
        for (let i = 0; i < n; i++) { const w = wheels[i % 2], a = Math.random(), o = (1.2 + a * 2.4) * k, f = (0.6 + Math.random() * 1.8) * k, x = w.x + fx * 0.15 + jit(0.35), z = w.z + fz * 0.15 + jit(0.35), up = (1.7 + Math.random() * 2.4) * k; spray.emit(i % 3 ? 'spray' : 'mist', x, y + 0.08, z, fx * f + cy * w.side * o + jit(0.5), up * (i % 3 ? 1 : 0.5), fz * f - sy * w.side * o + jit(0.5), (i % 3 ? 1.1 : 1.5) * k); }
        for (let i = 0; i < n * 2; i++) { const w = wheels[i % 2], o = (0.8 + Math.random() * 3.4) * k; spray.emit('drop', w.x + jit(0.3), y + 0.1, w.z + jit(0.3), fx * Math.random() * 2.4 * k + cy * w.side * o + jit(1), (2 + Math.random() * 3) * k, fz * Math.random() * 2.4 * k - sy * w.side * o + jit(1), 0.8 + Math.random()); } }
      was = frontWater || (inWater > 0 && was);
      stamp.flush(); litter?.tick(dt, time, sim, wheels); spray.tick(dt, sim.gust || 1);
    },
  };
}

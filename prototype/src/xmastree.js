import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { instanced } from './world.js';
import { random } from './plants.js';

export const TREE_H = 5.2;
const { sin, cos, PI } = Math, TAU = 2 * PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const polar = (a, r, y) => V(cos(a) * r, y, sin(a) * r);
const C = hex => new THREE.Color(hex);
const bulbs = [0xffcb8b, 0xff5c42, 0x8bffab, 0xffdfac, 0x77b2ff, 0xffac49].map(C);
const gold = C(0xffbd59);
const bend = (y, angle) => (4.75 - y) * (.40 + .014 * sin(angle * 5));

function lights() {
  return Array.from({ length: 74 }, (_, i) => {
    const t = i / 73, y = 0.93 + t * 3.62, a = t * TAU * 5.55 + .5;
    return { p: polar(a, bend(y, a) + .13, y), c: bulbs[(i * 7 + (i >> 2)) % bulbs.length], phase: i * 2.399, size: .169 };
  });
}

function treeGeometry(level) {
  const r = random(36051), parts = [], lamps = lights(), star = { p: V(0, 4.89, 0), c: gold, phase: 99, size: .39 };
  const color = hex => C(hex);
  // 한 정점에 가장 가까운 전구의 색을 구워 넣는다. 발광부와 같은 주기로 움직인다.
  const add = (g, c, glow = null, lit = false, surface = .76) => {
    if (g.index) g = g.toNonIndexed();
    if (!g.attributes.normal) g.computeVertexNormals();
    g.deleteAttribute('uv');
    const p = g.attributes.position, tint = [], light = [], phase = [], polish = [];
    for (let i = 0; i < p.count; i++) {
      const q = V().fromBufferAttribute(p, i);
      const base = typeof c === 'function' ? c(q, i) : c;
      let lamp = glow, d = glow ? 0 : .115;
      if (lit) for (const b of lamps) {
        const dist = q.distanceToSquared(b.p);
        if (dist < d) { d = dist; lamp = b; }
      }
      const k = glow ? .76 : lamp ? .23 * (1 - d / .115) ** 2 : 0;
      tint.push(base.r, base.g, base.b);
      light.push(k * (lamp?.c.r ?? 0), k * (lamp?.c.g ?? 0), k * (lamp?.c.b ?? 0));
      phase.push(lamp?.phase ?? 0); polish.push(surface);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
    g.setAttribute('xGlow', new THREE.Float32BufferAttribute(light, 3));
    g.setAttribute('xPhase', new THREE.Float32BufferAttribute(phase, 1));
    g.setAttribute('xSurface', new THREE.Float32BufferAttribute(polish, 1));
    parts.push(g);
  };
  const place = (g, p) => g.translate(p.x, p.y, p.z);
  const branch = (a, b, w, h, c) => {
    const d = b.clone().sub(a), g = new THREE.CylinderGeometry(w * .12, w, d.length(), h, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
    add(place(g, a.clone().lerp(b, .5)), c, null, true);
  };
  const tuft = (a, b, w, leaf) => {
    const d = b.clone().sub(a), s = V(-d.z, 0, d.x).setLength(w);
    const middle = a.clone().lerp(b, .45), ridge = middle.clone().add(V(0, w * .68, 0));
    const l = middle.clone().add(s), rr = middle.clone().sub(s);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([a, ridge, l, a, rr, ridge, l, ridge, b, ridge, rr, b].flatMap(v => v.toArray()), 3));
    add(g, (_, i) => i % 3 === 1 ? leaf.clone().multiplyScalar(1.22) : leaf, null, true);
  };

  add(new THREE.CylinderGeometry(.045, .17, 4.52, 9).translate(0, 2.26, 0), color(0x523625));
  const rings = [5, 7, 9, 13][level], per = [6, 10, 11, 16][level], fans = [2, 4, 3, 6][level];
  const near = level === 3;
  // 잔가지 뒤에서 보이는 잎을 불규칙한 층으로 메워 속 빈 실루엣을 막는다.
  for (let i = 0; i < 6; i++) {
    const y = .87 + i * .61, n = level > 1 ? 15 : 9, p = [];
    for (let j = 0; j < n; j++) {
      const a = j * TAU / n, b = (j + 1) * TAU / n;
      const point = t => polar(t, bend(y, t) * (.44 + .105 * sin(t * 7 + i)), y + .045 * sin(t * 5));
      p.push(...V(0, y + .87, 0), ...point(a), ...point(b));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    add(g, (q, j) => color(j % 3 === 0 ? 0x102b24 : 0x1b4636).multiplyScalar(.86 + .12 * sin(q.x * 24 + q.z * 27)), null, true);
  }

  // 처진 큰 가지에서 양옆으로 잔가지가 뻗고, 끝부분은 조금 들린다.
  for (let j = 0; j < rings; j++) {
    const y = .70 + j * 3.86 / (rings - 1);
    for (let i = 0; i < per; i++) {
      const a = TAU * i / per + j * 2.4 + (r() - .5) * .36;
      const len = bend(y, a) * (.78 + r() * .37), yy = y + (r() - .5) * .15;
      const root = V(0, yy + .27, 0), mid = polar(a, len * .57, yy + .035), end = polar(a, len, yy - .075);
      const leaf = color(0x174937).multiplyScalar(.55 + r() * .8);
      branch(root, mid, len * .105, near ? 5 : 4, leaf);
      tuft(mid, end, Math.max(.018, len * .13), leaf);
      for (let n = 0; n < fans; n++) {
        const t = .15 + .77 * (n + 1) / fans, side = n % 2 ? 1 : -1;
        const p = root.clone().lerp(mid, Math.min(1, t * 1.7));
        if (t > .59) p.copy(mid).lerp(end, (t - .59) / .41);
        const d = polar(a + side * (.47 + r() * .49), len * (.41 - t * .28), .015 + r() * .10);
        const tip = p.clone().add(d);
        tuft(p, tip, len * (.095 - t * .044), leaf);
        for (let k = 0; k < (near ? 7 : level === 1 ? 2 : 1); k++) {
          const z = (k + 1) / (near ? 8 : level === 1 ? 3 : 2), b = p.clone().lerp(tip, z);
          const q = b.clone().add(polar(a + (k % 2 ? 1 : -1) * (1 + r() * .5), len * (.055 + r() * .065), (r() - .3) * .065));
          if (near && k === 0) tuft(b, q, .006 + len * .013, leaf);
          else {
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute([...b, ...q, ...b.clone().add(V(.013, .017, 0))], 3));
            add(g, leaf, null, true);
          }
        }
      }
      // 눈은 가지 중간과 바깥 잔가지 위에 작은 덩이로 불규칙하게 남는다.
      for (let n = 0, count = near ? 3 : level === 1 ? 2 : 1; n < count; n++) {
        if (r() < .14) continue;
        const p = mid.clone().lerp(end, n / count * .89).add(polar(a + PI / 2, (r() - .5) * len * .21, .065));
        const g = new THREE.IcosahedronGeometry(1, 0);
        const attr = g.attributes.position;
        for (let k = 0; k < attr.count; k++) {
          const x = attr.getX(k), y = attr.getY(k), z = attr.getZ(k), kf = 1 + .13 * sin(x * 12 + z * 6);
          attr.setXYZ(k, x * kf, y * (y > 0 ? 1 : .34), z * kf);
          g.attributes.normal.setXYZ(k, x, y, z);
        }
        g.scale(len * (.13 + r() * .075), .028 + len * .047, len * (.075 + r() * .05)).rotateY(-a);
        add(place(g, p), color(0xdceaf6).multiplyScalar(.79 + r() * .20), null, true);
      }
    }
  }

  const step = near ? 1 : level ? 2 : 4;
  const wire = new THREE.CatmullRomCurve3(lamps.map(b => b.p.clone().multiply(V(.985, 1, .985))));
  if (level) add(new THREE.TubeGeometry(wire, near ? 176 : level === 1 ? 56 : 85, .009, 3, false), color(0x17241d));
  for (let i = 0; i < lamps.length; i += step) {
    const b = lamps[i];
    add(place(new THREE.IcosahedronGeometry(.044, near ? 1 : 0), b.p), b.c, b);
  }
  const ornaments = [0xbe202d, 0xe4a542, 0xb9d5e5, 0x348957].map(C);
  for (let i = 3; i < 64; i += (near ? 3 : level ? 5 : 9)) {
    const { p } = lamps[i], center = p.clone().multiply(V(1.015, 1, 1.015)).add(V(0, -.14, 0)), rr = .075 + r() * .048;
    add(place(new THREE.SphereGeometry(rr, near ? 12 : 6, near ? 8 : level ? 4 : 3), center), ornaments[i % 4], null, true, .23);
    add(place(new THREE.CylinderGeometry(rr * .24, rr * .27, .038, 5), center.clone().add(V(0, rr + .008, 0))), gold);
  }
  // 벨벳 리본의 고리와 아래로 늘어진 두 끝을 같은 메시로 굽는다.
  for (const i of (level ? [4, 13, 24, 35, 46, 58] : [4, 24, 46])) {
    const { p } = lamps[i], a = Math.atan2(p.x, p.z);
    for (const side of [-1, 1]) {
      const g = new THREE.PlaneGeometry(.23, .29, level ? 4 : 2, level ? 4 : 2), pos = g.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const x = pos.getX(k), y = pos.getY(k);
        pos.setXYZ(k, side * (x + .137 + .18 * Math.max(0, -y)), y - .03 + x * side * .56, .08 * cos(x * 15) * cos(y * 8) + .055);
      }
      g.computeVertexNormals();
      add(place(g.rotateY(a), p.clone().add(V(0, -.19, 0))), q => color(0xb9232c).multiplyScalar(.76 + .21 * sin(q.y * 45)), null, true);
    }
  }

  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = PI / 2 + i * PI / 5, rr = i % 2 ? .137 : .299;
    shape[i ? 'lineTo' : 'moveTo'](cos(a) * rr, sin(a) * rr);
  }
  shape.closePath();
  add(place(new THREE.ExtrudeGeometry(shape, { depth: .07, bevelSize: .011, bevelThickness: .015, bevelSegments: 1, steps: 1 }).translate(0, 0, -.035), star.p), gold, star, false, .38);

  const box = (w, h, d, x, y, z, a, c) => add(new THREE.BoxGeometry(w, h, d).translate(0, y, 0).rotateY(a).translate(x, 0, z), color(c));
  for (const [x, z, w, h, d, a, paper] of [[-.54,.77,.49,.32,.40,.31,0xb82637],[.46,.95,.43,.47,.37,-.39,0x24635a],[.98,.46,.54,.26,.44,.26,0x8d302c],[-1.04,.21,.38,.23,.35,-.55,0x344c6d]]) {
    box(w, h, d, x, h / 2, z, a, paper);
    box(w + .027, .066, d + .027, x, h - .031, z, a, paper);
    box(w + .031, .045, .052, x, h - .006, z, a, 0xe8b86b);
    box(.052, .045, d + .031, x, h - .006, z, a, 0xe8b86b);
    for (const side of [-1, 1]) {
      const p = V(x + side * .067, h + .043, z), bow = new THREE.TorusGeometry(.061, .013, 4, 9).scale(1,.57,1).rotateY(a).rotateZ(side * .32);
      add(place(bow, p), gold);
      const cap = new THREE.IcosahedronGeometry(1, level ? 1 : 0).scale(.11, .033, .092);
      add(place(cap, V(x + side * w * .29, h + .009, z + side * d * .22)), color(0xe4edf6));
    }
  }

  const halo = new THREE.BufferGeometry(), xyz = [], corners = [], colors = [], phase = [];
  const sparse = level > 1 ? step * 2 : step;
  const bright = lamps.filter((_, i) => i % sparse === 0);
  const extra = lamps.filter((_, i) => i % step === 0 && i % sparse !== 0);
  for (const b of [star, ...bright, ...extra]) {
    for (const [x, y] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) {
      xyz.push(...b.p); corners.push(x, y, b.size); colors.push(b.c.r, b.c.g, b.c.b); phase.push(b.phase);
    }
  }
  halo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  halo.setAttribute('corner', new THREE.Float32BufferAttribute(corners, 3));
  halo.setAttribute('haloColor', new THREE.Float32BufferAttribute(colors, 3));
  halo.setAttribute('xPhase', new THREE.Float32BufferAttribute(phase, 1));
  return { solid: mergeGeometries(parts), halo };
}

const twinkle = `
float glimmer(float s, float t) {
  return .73 + .20*sin(t*(.66+.25*sin(s*1.3))+s) + .07*sin(t*.38+s*2.7);
}
`;
function solidMaterial(uTime) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 });
  m.userData.bare = true;
  m.userData.snow = '0.';
  m.userData.leaf = true;
  m.customProgramCacheKey = () => 'xmas-bulb-spill';
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = `attribute vec3 xGlow; attribute float xPhase, xSurface; uniform float uTime; varying vec3 vXGlow; varying float vXSurface; ${twinkle}\n` + sh.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vXSurface = xSurface; vXGlow = xGlow * glimmer(xPhase + instanceMatrix[3].z*.17, uTime);
    `);
    sh.fragmentShader = 'varying vec3 vXGlow; varying float vXSurface;\n' + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        roughnessFactor *= vXSurface;
      `)
      .replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        totalEmissiveRadiance += vXGlow;
      `);
  };
  return m;
}
function haloMaterial(uTime) {
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsLib.fog, uTime }, fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec3 corner, haloColor; attribute float xPhase; uniform float uTime;
      varying vec2 vCorner; varying vec3 vHalo; varying float vStrength;
      ${twinkle}
      void main() {
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        mvPosition.xy += corner.xy * corner.z * length(instanceMatrix[0].xyz);
        mvPosition.z += .06;
        vCorner = corner.xy;
        vHalo = haloColor;
        vStrength = glimmer(xPhase + instanceMatrix[3].z*.17, uTime);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 vCorner; varying vec3 vHalo; varying float vStrength;
      void main() {
        float d = length(vCorner);
        float fogFade = 1.;
        #ifdef FOG_EXP2
        fogFade = exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
        #endif
        gl_FragColor = vec4(vHalo, pow(max(0.,1.-d), 2.5) * vStrength * .39 * fogFade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}
const geometries = [];
export function xmasTrees(scene, spots, { fine, uTime }) {
  if (!spots.length) return;
  const level = fine ? 3 : 2, farLevel = fine ? 1 : 0;
  const near = geometries[level] ??= treeGeometry(level);
  const far = geometries[farLevel] ??= treeGeometry(farLevel);
  const unitY = V(0, 1, 0);
  const matrices = spots.map(({ x, y, z, r, k }) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(unitY, r), V(k, k, k)));
  const opts = { small: true, crisp: fine ? 23 : 17, far: fine ? 90 : 64 };
  const start = scene.children.length;
  instanced(scene, near.solid, solidMaterial(uTime), matrices, { ...opts, lod: far.solid, cast: fine });
  const glow = haloMaterial(uTime);
  for (const solid of scene.children.slice(start)) {
    const group = Array.from({ length: solid.count }, (_, i) => {
      const m = new THREE.Matrix4();
      solid.getMatrixAt(i, m);
      return m;
    });
    instanced(solid, near.halo, glow, group, { ...opts, cast: false, receive: false });
    const halo = solid.children[0];
    halo.instanceMatrix = solid.instanceMatrix;
    halo.onBeforeRender = () => {
      // 같은 구간의 트리가 멀어질 때 전구 빛무리도 같은 순서로 줄인다.
      const index = solid.geometry === far.solid ? far.halo.attributes.position.count : Infinity;
      halo.geometry.setDrawRange(0, index);
    };
  }
}
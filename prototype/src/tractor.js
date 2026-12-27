// 구리 증기 보일러를 얹은 청록 트랙터. 앞이 -z, 원점은 바퀴가 닿는 바닥
import { t as tr } from './lang.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BED } from './sim.js';
import { STAGE } from './track.js';
import { CARGO_R } from './stages.js';

// 골이 진 호박: 화물, 밭의 호박, 호박 집이 함께 쓴다
export function pumpkinGeometry(r, ribs = 10, seg = 60, rings = 28) {
  const g = new THREE.SphereGeometry(r, seg, rings), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = Math.hypot(x, z) / r, k = 1 - 0.13 * h * (1 - Math.abs(Math.cos(Math.atan2(z, x) * ribs / 2)) ** 0.6);
    p.setXYZ(i, x * k, (y * 0.78 - Math.sign(y) * 0.16 * r * Math.exp(-h * h * 9)), z * k);
  }
  g.computeVertexNormals(); return g;
}

function decal() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = '#f4e9cf'; g.textAlign = 'center';
  g.font = '800 92px "Malgun Gothic","Apple SD Gothic Neo",sans-serif'; g.fillText(tr('텃밭특급'), 256, 200, 500);
  g.beginPath(); g.ellipse(216, 66, 46, 22, -0.5, 0, 7); g.ellipse(296, 66, 46, 22, 0.5, 0, 7); g.fill(); g.fillRect(251, 70, 10, 44); // 떡잎 마크
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildTractor(scene) {
  const root = new THREE.Group(); root.rotation.order = 'YXZ'; scene.add(root);
  const uMud = { value: 0 }, uWet = { value: 0 }, uInv = { value: new THREE.Matrix4() };
  // 아래쪽부터 진흙이 튀고, 물에 젖으면 번들거리는 칠
  const paint = (color, o = {}, wheel = false) => {
    const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, metalness: 0.15, clearcoat: 0.5, clearcoatRoughness: 0.3, ...o });
    m.onBeforeCompile = sh => {
      sh.uniforms.uMud = uMud; sh.uniforms.uWet = uWet; sh.uniforms.uInv = uInv;
      sh.vertexShader = 'uniform mat4 uInv; varying vec3 vL;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vL = ${wheel ? 'position' : '(uInv*modelMatrix*vec4(position,1.)).xyz'};`);
      sh.fragmentShader = `uniform float uMud, uWet; varying vec3 vL;
        float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5); }
        float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
        ` + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float spl = n3(vL*7.)*.5 + n3(vL*19.)*.35 + n3(vL*47.)*.15;
          float mudK = smoothstep(.0,.12, spl - .62 + (.25+.75*uMud)*(.42 - vL.y*.55));
          diffuseColor.rgb = mix(diffuseColor.rgb*(.86+.2*spl), vec3(.13,.075,.04), mudK*.92) * (1.-.2*uWet);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(mix(roughnessFactor,.9,mudK), .15, uWet*.7);');
    };
    m.customProgramCacheKey = () => 'paint' + wheel;
    return m;
  };
  const teal = paint(0x1f8f8a), cream = paint(0xf0dfb8), dark = new THREE.MeshStandardMaterial({ color: 0x24211f, roughness: 0.85 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xc8693a, metalness: 0.95, roughness: 0.26 }), brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.95, roughness: 0.28 });
  const wood = new THREE.MeshStandardMaterial({ color: 0xa9774a, roughness: 0.75 });
  const tail = new THREE.MeshStandardMaterial({ color: 0x7a1408, emissive: 0xff2a10, emissiveIntensity: 0.6 }), head = new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0xffd890, emissiveIntensity: 1.6 });
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const box = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 4, r);

  // 뼈대와 보닛
  add(box(0.5, 0.26, 2.3, 0.06), dark, 0, 0.52, -0.15);
  add(box(0.66, 0.5, 1.12, 0.14), teal, 0, 0.88, -0.88);
  add(box(0.72, 0.07, 1.16, 0.03), cream, 0, 0.7, -0.88);
  add(box(0.5, 0.4, 0.06, 0.03), dark, 0, 0.87, -1.44);
  for (let i = 0; i < 5; i++) add(box(0.46, 0.025, 0.04, 0.01), brass, 0, 0.73 + i * 0.07, -1.475);
  add(box(0.7, 0.12, 0.12, 0.04), cream, 0, 0.5, -1.48);
  add(new THREE.CylinderGeometry(0.05, 0.05, 1, 12).rotateZ(Math.PI / 2), dark, 0, 0.3, -0.95);
  add(new THREE.CylinderGeometry(0.09, 0.09, 1.5, 14).rotateZ(Math.PI / 2), dark, 0, 0.56, 0.6);
  // 운전석: 바닥, 의자, 계기판, 핸들
  add(box(1.05, 0.07, 0.75, 0.03), dark, 0, 0.66, 0.02);
  add(box(0.46, 0.12, 0.38, 0.05), wood, 0, 0.94, 0.12); add(box(0.46, 0.36, 0.09, 0.04), wood, 0, 1.14, 0.31); add(box(0.2, 0.22, 0.2, 0.03), dark, 0, 0.78, 0.12);
  add(box(0.56, 0.3, 0.1, 0.05), teal, 0, 1.08, -0.32);
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), brass, 0, 1.24, -0.2).rotation.x = 0.7;
  const handle = new THREE.Group(); handle.position.set(0, 1.34, -0.1); handle.rotation.x = 0.7 - Math.PI / 2; root.add(handle);
  add(new THREE.TorusGeometry(0.17, 0.022, 8, 28), dark, 0, 0, 0, handle); add(new THREE.BoxGeometry(0.32, 0.025, 0.02), brass, 0, 0, 0, handle);
  // 지붕
  add(box(1.2, 0.09, 1.02, 0.04), cream, 0, 2.0, -0.02); add(box(1.0, 0.07, 0.82, 0.03), teal, 0, 2.06, -0.02);
  for (const sx of [-1, 1]) for (const sz of [-0.42, 0.34]) add(new THREE.CylinderGeometry(0.025, 0.025, 1.32, 10), dark, sx * 0.5, 1.32, sz);
  const guard = paint(0x1f8f8a, { side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const d = add(new THREE.PlaneGeometry(0.62, 0.31), new THREE.MeshStandardMaterial({ map: decal(), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), s * 0.336, 0.92, -0.86);
    d.rotation.y = s * Math.PI / 2; d.castShadow = false;
    const h = add(new THREE.SphereGeometry(0.11, 20, 14), head, s * 0.42, 1.0, -1.3); h.scale.z = 0.6;
    add(new THREE.TorusGeometry(0.115, 0.025, 8, 24), brass, s * 0.42, 1.0, -1.33);
    // 뒷바퀴 흙받이와 후미등
    add(new THREE.CylinderGeometry(0.67, 0.67, 0.36, 28, 1, true, Math.PI * 0.16, Math.PI * 0.76).rotateZ(Math.PI / 2), guard, s * 0.82, 0.56, 0.6);
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 18).rotateX(Math.PI / 2), tail, s * 0.86, 0.98, 1.19);
    add(box(0.16, 0.05, 0.3, 0.02), dark, s * 0.5, 0.45, -0.15); // 발판
  }
  // 적재함: BED 치수와 일치
  const { hw, hl, wall, y, z } = BED;
  add(box(hw * 2 + 0.16, 0.1, hl * 2 + 0.16, 0.03), wood, 0, y - 0.05, z);
  add(box(0.6, 0.14, 0.9, 0.04), dark, 0, y - 0.16, z - 0.05);
  for (const h of [0.12, 0.32]) {
    for (const s of [-1, 1]) { add(box(0.05, 0.13, hl * 2 + 0.16, 0.02), wood, s * (hw + 0.05), y + h, z); add(box(hw * 2 + 0.16, 0.13, 0.05, 0.02), wood, 0, y + h, z + s * (hl + 0.05)); }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(box(0.08, wall + 0.12, 0.08, 0.02), cream, sx * (hw + 0.05), y + 0.2, z + sz * (hl + 0.05));
  add(box(0.42, 0.14, 0.03, 0.02), cream, 0, y - 0.12, z + hl + 0.09);

  // 보닛 위 구리 보일러와 굴뚝
  const kettle = new THREE.Group(); kettle.position.set(0, 1.12, -0.72); root.add(kettle);
  add(new THREE.SphereGeometry(0.25, 32, 22), copper, 0, 0.02, 0, kettle).scale.set(1.05, 0.95, 1.15);
  add(new THREE.CylinderGeometry(0.1, 0.13, 0.06, 24), brass, 0, 0.25, 0, kettle);
  const cap = add(new THREE.SphereGeometry(0.045, 14, 10), brass, 0, 0.32, 0, kettle);
  add(new THREE.CylinderGeometry(0.06, 0.075, 0.72, 18), dark, 0, 1.44, -1.18);
  add(new THREE.CylinderGeometry(0.1, 0.07, 0.12, 18), copper, 0, 1.82, -1.18); add(new THREE.CylinderGeometry(0.09, 0.1, 0.05, 18), brass, 0, 1.13, -1.18);

  // 바퀴: 작은 앞바퀴 둘, 큰 뒷바퀴 둘 (V자 트랙터 무늬)
  const rubber = paint(0x2b2724, { roughness: 0.9, clearcoat: 0, metalness: 0 }, true);
  const wheel = (x, wz, r, w, lugs) => {
    const pivot = new THREE.Group(); pivot.position.set(x, r, wz); root.add(pivot);
    const g = new THREE.Group(); pivot.add(g); const t = r * 0.3, side = Math.sign(x);
    add(new THREE.TorusGeometry(r - t, t, 12, 36).rotateY(Math.PI / 2), rubber, 0, 0, 0, g).scale.x = w / (2 * t);
    add(new THREE.CylinderGeometry(r * 0.52, r * 0.52, w * 0.7, 28).rotateZ(Math.PI / 2), cream, 0, 0, 0, g);
    add(new THREE.CylinderGeometry(r * 0.2, r * 0.24, 0.08, 18).rotateZ(-side * Math.PI / 2), brass, side * w * 0.42, 0, 0, g);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(new THREE.SphereGeometry(r * 0.05, 8, 6), brass, side * w * 0.36, Math.cos(a) * r * 0.37, Math.sin(a) * r * 0.37, g); }
    const lugGeos = [];
    for (let i = 0; i < lugs * 2; i++) {
      const a = i / (lugs * 2) * Math.PI * 2, s = i % 2 ? 1 : -1;
      lugGeos.push(new THREE.BoxGeometry(w * 0.6, r * 0.2, r * 0.12).rotateZ(-s * 0.3).rotateY(s * 0.6).translate(s * w * 0.23, r * 0.92, 0).rotateX(a));
    }
    add(mergeGeometries(lugGeos), rubber, 0, 0, 0, g);
    return { pivot, g, r };
  };
  const front = [wheel(-0.5, -0.95, 0.31, 0.2, 9), wheel(0.5, -0.95, 0.31, 0.2, 9)], rear = [wheel(-0.82, 0.6, 0.56, 0.3, 11), wheel(0.82, 0.6, 0.56, 0.3, 11)];

  // 두더지 운전사: 밀짚모자와 노란 수건
  const mole = new THREE.Group(); mole.position.set(0, 1.0, 0.1); root.add(mole);
  const fur = new THREE.MeshStandardMaterial({ color: 0x8a6f5e, roughness: 0.95 }), pink = new THREE.MeshStandardMaterial({ color: 0xe39a92, roughness: 0.6 });
  const straw = new THREE.MeshStandardMaterial({ color: 0xe0b765, roughness: 0.85, side: THREE.DoubleSide }), towel = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.9 });
  add(new THREE.SphereGeometry(0.2, 24, 18), fur, 0, 0.16, 0, mole).scale.set(1, 1.15, 0.9);
  const face = new THREE.Group(); face.position.set(0, 0.44, -0.03); mole.add(face);
  add(new THREE.SphereGeometry(0.165, 24, 18), fur, 0, 0, 0, face);
  add(new THREE.ConeGeometry(0.085, 0.18, 16).rotateX(-Math.PI / 2), fur, 0, -0.03, -0.19, face); add(new THREE.SphereGeometry(0.04, 12, 10), pink, 0, -0.03, -0.28, face);
  for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(0.018, 8, 6), dark, s * 0.075, 0.03, -0.145, face);
    const arm = add(new THREE.CapsuleGeometry(0.045, 0.22, 4, 10), fur, s * 0.17, 0.27, -0.12, mole); arm.rotation.set(-1.1, 0, s * 0.25);
    add(new THREE.SphereGeometry(0.055, 12, 10), pink, s * 0.14, 0.33, -0.25, mole);
  }
  add(new THREE.TorusGeometry(0.125, 0.04, 8, 24).rotateX(Math.PI / 2), towel, 0, 0.32, -0.01, mole);
  const hat = new THREE.LatheGeometry([[0.3, 0], [0.29, 0.015], [0.17, 0.045], [0.155, 0.13], [0.1, 0.17], [0.001, 0.18]].map(q => new THREE.Vector2(...q)), 32);
  add(hat, straw, 0, 0.1, 0.01, face).rotation.x = 0.08; add(new THREE.CylinderGeometry(0.172, 0.18, 0.04, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0xb5382a, side: THREE.DoubleSide }), 0, 0.165, 0.01, face);

  // 화물
  const pumpkin = pumpkinGeometry(1, 10, 40, 24);
  const cargo = STAGE.cargo.map(([kind]) => {
    const g = new THREE.Group(), r = CARGO_R[kind]; scene.add(g);
    const skin = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    if (kind === 'squash') { add(pumpkin, skin(0x2f5a30), 0, 0, 0, g).scale.setScalar(r); add(new THREE.CylinderGeometry(0.03, 0.05, 0.1, 6), wood, 0, r * 0.78, 0, g); }
    else { add(new THREE.SphereGeometry(r, 24, 18), skin(kind === 'tomato' ? 0xd8301a : 0x79b83a), 0, 0, 0, g); add(new THREE.ConeGeometry(0.09, 0.05, 5), new THREE.MeshStandardMaterial({ color: kind === 'tomato' ? 0x3f7a2a : 0xcfe08a }), 0, r, 0, g); }
    return g;
  });

  const v = new THREE.Vector3(), prev = cargo.map(() => new THREE.Vector3()), axis = new THREE.Vector3(), q = new THREE.Quaternion();
  return {
    root, cargo,
    spout: () => root.localToWorld(v.set(0, 1.92, -1.18)).clone(),
    wheelAt: i => root.localToWorld(v.set(i ? 0.82 : -0.82, 0.05, 0.85)).clone(),
    update(m, time, braking) {
      const shake = (m.phase === 'drive' ? 0.006 : 0.002) * Math.sin(time * 42);
      root.position.set(m.x, m.y + shake, m.z); root.rotation.set(m.pitch, m.yaw, m.roll);
      for (const w of front) w.pivot.rotation.y = -m.steer * 0.5;
      handle.rotation.z = -m.steer * 1.4;
      for (const w of [...front, ...rear]) w.g.rotation.x = -m.spin / w.r;
      cap.position.y = 0.32 + Math.max(0, Math.sin(time * 17)) * 0.03 * m.steam / 100;
      kettle.rotation.z = Math.sin(time * 23) * 0.008;
      mole.rotation.z = -m.aR * 0.02; mole.rotation.x = m.aF * 0.012; mole.position.y = 1.0 + Math.min(0.05, m.bump * 0.03) * Math.abs(Math.sin(time * 13));
      face.rotation.y = -m.steer * 0.45; face.rotation.z = Math.sin(time * 1.3) * 0.05;
      tail.emissiveIntensity = braking ? 3.5 : 0.6; uMud.value = m.mud; uWet.value = m.wet;
      root.updateMatrixWorld(true); uInv.value.copy(root.matrixWorld).invert();
      m.cargo.forEach((c, i) => {
        if (c.state === 'delivered') return;
        const g = cargo[i], local = c.state === 'bed';
        v.set(c.x, c.y, c.z); if (local) { v.y += BED.y; v.z += BED.z; }
        // 이동 거리만큼 굴린다
        const dx = v.x - prev[i].x, dz = v.z - prev[i].z, d = Math.hypot(dx, dz);
        if (d > 1e-5 && d < 0.5) g.quaternion.premultiply(q.setFromAxisAngle(axis.set(dz / d, 0, -dx / d), d / c.r));
        prev[i].copy(v);
        g.position.copy(local ? root.localToWorld(v) : v);
      });
    },
  };
}

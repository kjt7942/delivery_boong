// 시작 차: 80년대 국산 픽업 분위기의 꼬마 픽업 (특정 상표는 쓰지 않는다). 좌표는 pickup.js와 같다
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export function buildCub({ add, box, body, roof, dark, chrome, glass, head, tail, wall, hl, y, z, toy }) {
  // 옆모습(z, y)을 그려 폭만큼 밀어낸다
  // toy: 주물 장난감처럼 모서리를 더 둥글리고 매끈하게 잇는다
  const prism = (pts, width, bevel = 0.035) => {
    if (toy && bevel > 0.01) bevel *= 1.5;
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: toy ? 6 : 3 }).translate(0, 0, -(width - bevel * 2) / 2).rotateY(-Math.PI / 2);
    return toy ? toCreasedNormals(g, 0.6) : g;
  };
  // 바퀴 위를 파낸 아랫변: z0에서 z1로(뒤에서 앞으로) 지나간다
  const arch = cz => Array.from({ length: 13 }, (_, i) => { const a = 0.297 + i / 12 * (Math.PI - 0.594); return [cz + Math.cos(a) * 0.41, 0.36 + Math.sin(a) * 0.41]; });
  const amber = new THREE.MeshStandardMaterial({ color: 0xff9a1f, emissive: 0x9a4a00, roughness: 0.3 }), white = new THREE.MeshStandardMaterial({ color: 0xf4f4ee, roughness: 0.3 });
  const top = y + wall;

  // 보닛과 캐빈 아래
  add(prism([[-0.4, 0.48], ...arch(-0.95), [-1.45, 0.48], [-1.5, 0.6], [-1.49, 0.9], [-1.42, 0.98], [-0.42, 1.09], [-0.4, 1.09]], 1.48), body);
  add(prism([[-0.42, 0.44], [-0.42, 1.09], [0.53, 1.09], [0.53, 0.44]], 1.48, 0.025), body);
  // 지붕, 기둥, 유리
  add(prism([[-0.17, 1.57], [-0.1, 1.645], [0.42, 1.655], [0.52, 1.6], [0.52, 1.56]], 1.36), roof);
  const bar = (x, z0, y0, z1, y1, w, d, mat) => { const m = add(box(w, Math.hypot(z1 - z0, y1 - y0), d, 0.012), mat, x, (y0 + y1) / 2, (z0 + z1) / 2); m.rotation.x = Math.atan2(z1 - z0, y1 - y0); return m; };
  const pane = (pts, width, x = 0) => { const m = add(prism(pts, width, 0.001), glass, x, 0, 0); m.castShadow = false; };
  pane([[-0.41, 1.09], [-0.15, 1.57], [-0.14, 1.57], [-0.4, 1.09]], 1.26);
  for (const s of [-1, 1]) {
    bar(s * 0.65, -0.42, 1.07, -0.14, 1.58, 0.055, 0.06, body);
    add(prism([[0.33, 1.07], [0.53, 1.07], [0.5, 1.58], [0.36, 1.58]], 0.07, 0.015), body, s * 0.645, 0, 0);
    pane([[-0.36, 1.1], [-0.12, 1.55], [0.34, 1.55], [0.32, 1.1]], 0.012, s * 0.655);
    bar(s * 0.665, -0.03, 1.09, -0.03, 1.56, 0.016, 0.02, dark);
  }
  pane([[0.485, 1.09], [0.475, 1.57], [0.485, 1.57], [0.495, 1.09]], 1.24);
  for (const x of [-0.42, -0.14, 0.14, 0.42]) bar(x, 0.56, 1.06, 0.52, 1.56, 0.022, 0.022, dark); // 뒷창 가드

  // 짐칸 옆판과 뒷문
  for (const s of [-1, 1]) {
    add(prism([[1.73, 0.5], ...arch(0.98), [0.53, 0.48], [0.53, top], [1.73, top]], 0.18, 0.025), body, s * 0.65, 0, 0);
    add(box(0.07, 0.04, 1.22, 0.015), dark, s * 0.7, top + 0.01, z + 0.03);
    add(box(0.02, 0.035, 0.11, 0.008), chrome, s * 0.745, 0.95, 0.24);
    // 흙받이 테
    for (const cz of [-0.95, 0.98]) add(new THREE.TorusGeometry(0.412, 0.016, 8, 28, Math.PI - 0.594).rotateZ(0.297).rotateY(Math.PI / 2), body, s * 0.73, 0.36, cz);
    // 보닛 위 거울
    bar(s * 0.62, -1.08, 1.0, -1.02, 1.14, 0.025, 0.025, dark); add(box(0.14, 0.1, 0.07, 0.03), dark, s * 0.66, 1.17, -1.02);
    // 사각 전조등과 모서리 깜빡이
    add(box(0.22, 0.15, 0.04, 0.02), chrome, s * 0.48, 0.75, -1.5); add(box(0.19, 0.12, 0.04, 0.018), head, s * 0.48, 0.75, -1.515);
    add(box(0.11, 0.17, 0.08, 0.025), amber, s * 0.675, 0.75, -1.48);
    // 세로 후미등
    add(box(0.12, 0.09, 0.05, 0.015), amber, s * 0.66, 0.96, 1.735); add(box(0.12, 0.07, 0.05, 0.012), white, s * 0.66, 0.875, 1.735); add(box(0.12, 0.13, 0.05, 0.015), tail, s * 0.66, 0.77, 1.735);
  }
  add(box(1.3, wall + 0.14, 0.07, 0.025), body, 0, y + wall / 2 - 0.07, z + hl + 0.07);
  add(box(1.32, 0.04, 0.09, 0.015), dark, 0, top + 0.01, z + hl + 0.07);
  add(box(0.14, 0.035, 0.02, 0.008), chrome, 0, top - 0.07, z + hl + 0.11);
  if (toy) { // 십자 나사: 뒷문 네 귀퉁이, 짐칸 옆판, 지붕, 보닛
    const cross = r => mergeGeometries([new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(r, r * 0.45, r)]), slot = r => mergeGeometries([0, 1].map(k => new THREE.BoxGeometry(r * 1.25, r * 0.2, r * 0.26).rotateY(k * Math.PI / 2 + 0.5)));
    const screw = (x, y, z, rx, rz, r = 0.03) => { for (const [g, m, h] of [[cross(r), chrome, 0], [slot(r), dark, r * 0.38]]) { const o = add(g, m, x, y, z); o.rotation.set(rx, 0, rz); o.translateY(h); } };
    for (const s of [-1, 1]) {
      for (const h of [top - 0.06, y - 0.02]) screw(s * 0.565, h, z + hl + 0.105, Math.PI / 2, 0);
      for (const q of [0.62, 1.64]) screw(s * 0.74, top - 0.07, q, 0, -s * Math.PI / 2);
      screw(s * 0.55, 1.652, 0.36, 0, 0, 0.026); screw(s * 0.62, 1.078, -0.52, 0, 0, 0.026);
    }
  }
  // 그릴과 두꺼운 범퍼
  add(box(0.7, 0.19, 0.05, 0.02), dark, 0, 0.75, -1.49);
  for (let i = 0; i < 4; i++) add(box(0.66, 0.012, 0.02, 0.004), chrome, 0, 0.69 + i * 0.04, -1.515);
  add(box(1.5, 0.08, 0.08, 0.035), dark, 0, 0.52, -1.53); add(box(1.48, 0.065, 0.07, 0.03), dark, 0, 0.5, 1.74);
}

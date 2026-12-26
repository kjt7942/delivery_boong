import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './mapdecor.js';

const tau = Math.PI * 2;

// 얇게 오린 색지를 겹쳐 옆면과 밝은 테두리를 남긴다.
export function weatherCutouts() {
  const cut = (shape, z, tint, scale = 1) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.13, bevelSegments: 2, bevelThickness: 0.035, bevelSize: 0.035, curveSegments: 8 });
    return paint(g.scale(scale, scale, 1).translate(0, 0, z), tint);
  };
  const star = new THREE.Shape(Array.from({ length: 24 }, (_, i) => {
    const a = i * tau / 24, r = i % 2 ? 1.08 : 1.81 + Math.sin(i * 2) * 0.12;
    return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r);
  }));
  const disk = new THREE.Shape();
  disk.absarc(0, 0, 1.04, 0, tau, false);
  const sun = mergeGeometries([cut(star, 0, 0xb86421), cut(star, 0.14, 0xf4a326, 0.93),
    cut(disk, 0.28, 0xffe6a0), cut(disk, 0.42, 0xffbd36, 0.89)]);

  const c = new THREE.Shape();
  c.moveTo(-2.12, -0.87);
  c.bezierCurveTo(-3.55, -0.8, -3.03, 1.05, -1.65, 0.74);
  c.bezierCurveTo(-1.35, 1.98, 0.56, 2.04, 0.98, 0.86);
  c.bezierCurveTo(1.68, 1.22, 2.13, 0.65, 2.12, 0.34);
  c.bezierCurveTo(3.34, 0.43, 3.27, -1.04, 2.11, -0.91);
  c.closePath();
  const cloud = mergeGeometries([cut(c, 0, 0x756856), cut(c, 0.15, 0xe7d9bd, 0.97), cut(c, 0.3, 0xffffff, 0.89)]);
  for (const g of [sun, cloud]) {
    const p = g.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      uv[i * 2] = 0.5 + p.getX(i) / 6.5; uv[i * 2 + 1] = 0.5 + p.getY(i) / 4.5;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.rotateX(-0.45);
  }
  return { sunIcon: sun, cloudIcon: cloud, miniCloud: cloud.clone().scale(0.45, 0.45, 0.45) };
}

// 얼음 아래 갇힌 공기와 갈라진 결, 논둑 쪽의 서리.
export function frost(paper) {
  let seed = 143;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  return paper(512, 384, (g, w, h) => {
    const cold = g.createLinearGradient(0, 0, w * 0.63, h);
    cold.addColorStop(0, '#97c5d4'); cold.addColorStop(0.58, '#457d96'); cold.addColorStop(1, '#99cbd6');
    g.fillStyle = cold; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 42; i++) {
      const x = rand() * w, y = rand() * h;
      for (let j = 0; j < 13; j++) {
        g.beginPath(); g.fillStyle = 'rgba(230,253,255,.48)';
        g.arc(x + 23 * rand(), y + 14 * rand(), 0.7 + rand() ** 4 * 4, 0, tau); g.fill();
      }
    }
    const crack = (x, y, a, n) => {
      g.beginPath(); g.moveTo(x, y);
      for (let j = 0; j < n; j++) {
        a += (rand() - 0.5) * 0.81; x += Math.cos(a) * 16; y += Math.sin(a) * 16;
        g.lineTo(x, y);
      }
      g.strokeStyle = '#deffffbf'; g.lineWidth = n > 8 ? 2.8 : 1.3; g.stroke();
      if (n > 5) for (const side of [-1, 1]) crack(x, y, a + side * 0.6, n >> 1);
    };
    for (let i = 0; i < 6; i++) crack(i % 2 * w, rand() * h, (i % 2) * Math.PI + rand() - 0.5, 11);
    for (let i = 0; i < 2500; i++) {
      const x = rand() * w, y = rand() * h, d = Math.min(x, w - x, y, h - y);
      g.fillStyle = d < 22 ? '#effaffca' : '#ebf8ff15';
      g.beginPath(); g.arc(x, y, 1 + 16 * rand(), 0, tau); g.fill();
    }
  });
}

// 수면에 비치는 수관과 다리의 위치를 작은 그림에 한 번 찍는다.
export function reflection(paper, trees, deck) {
  return paper(4096, 512, g => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 4096, 512);
    g.scale(4, 4); g.translate(48, 68);
    for (const m of trees) {
      const e = m.elements, r = e[5];
      g.fillStyle = '#253726'; g.beginPath(); g.ellipse(e[12], e[14] + r * 3.4, r * 1.55, r * 2.4, 0, 0, tau); g.fill();
    }
    for (const m of deck) {
      const e = m.elements;
      g.save(); g.transform(e[0], e[2], e[8], e[10], e[12] + 0.6, e[14] + 0.4);
      g.fillStyle = '#34281a'; g.fillRect(-0.63, -0.95, 1.26, 1.9); g.restore();
    }
  });
}

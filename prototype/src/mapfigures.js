import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './mapdecor.js';

const oval = (color, x, y, z, w, h, d, tilt = 0, seg = 10) =>
  paint(new THREE.SphereGeometry(1, seg, Math.max(5, seg / 2)).scale(w, h, d).rotateZ(tilt).translate(x, y, z), color);
const rod = (color, x, y, z, top, bottom, length, tilt = 0, seg = 8) =>
  paint(new THREE.CylinderGeometry(top, bottom, length, seg).rotateZ(tilt).translate(x, y, z), color);
const straw = [0xe4ad49, 0xf9d87f, 0xba772c];

// 밀짚을 묶은 소매와 해진 셔츠, 사선으로 눌러쓴 밀짚모자.
function scarecrow() {
  const pieces = [
    rod(0x704324, 0, 1.05, 0, 0.062, 0.087, 2.3),
    rod(0xa73223, 0, 1.35, 0, 0.27, 0.43, 0.91, 0, 14),
    rod(0x344962, 0, 1.02, 0, 0.41, 0.46, 0.26, 0, 14),
    rod(0xf2b336, 0, 1.76, 0, 0.29, 0.31, 0.14, 0.08, 14),
    oval(0xffb823, 0.32, 1.65, 0.27, 0.31, 0.083, 0.04, -0.44),
    oval(0xffdfaa, 0, 2.06, 0, 0.35, 0.34, 0.32, 0, 16),
    paint(new THREE.ConeGeometry(0.067, 0.17, 7).rotateX(Math.PI / 2).translate(0, 2.04, 0.373), 0xea751d),
  ];
  const hat = [
    rod(0xe2a745, -0.03, 0.15, 0, 0.33, 0.40, 0.32, 0.11, 20),
    rod(0x973120, -0.02, 0.07, 0, 0.40, 0.41, 0.09, 0.11, 20),
  ];
  for (let i = 0; i < 5; i++) {
    pieces.push(oval(0x412618, (i - 2) * 0.051, 1.956 + (i - 2) ** 2 * 0.011, 0.302, 0.019, 0.011, 0.016));
    hat.push(rod(straw[i % 3], 0, 0.02 - i * 0.012, 0, 0.42 + i * 0.053, 0.45 + i * 0.055, 0.024, 0.1, 24));
  }
  pieces.push(mergeGeometries(hat).rotateX(-0.42).translate(0, 2.26, -0.065));
  for (const side of [-1, 1]) {
    pieces.push(oval(0x281e18, side * 0.136, 2.101, 0.303, 0.051, 0.055, 0.032));
    pieces.push(oval(0xdf774e, side * 0.195, 2.008, 0.26, 0.061, 0.033, 0.018));
    pieces.push(rod(0xc94329, side * 0.55, 1.59, 0, 0.15, 0.21, 0.66, -side * 1.45));
    pieces.push(rod(0x2b4b65, side * 0.83, 1.62, 0, 0.165, 0.17, 0.115, -side * 1.45));
    pieces.push(rod(0x385b75, side * 0.17, 1.39, 0.31, 0.045, 0.056, 0.67, -side * 0.22));
    for (let i = 0; i < 9; i++) {
      pieces.push(rod(straw[i % 3], side * 0.99, 1.57 + i * 0.018, 0.076 * Math.sin(i * 4),
        0.012, 0.032, 0.29 + 0.11 * Math.cos(i * 2), -side * (1.96 - i * 0.11), 5));
      pieces.push(rod(straw[i % 3], side * (0.27 + i * 0.019), 2.085, 0.11 * Math.cos(i), 0.038, 0.012, 0.3, side * 0.45, 5));
    }
  }
  for (let i = 0; i < 3; i++) pieces.push(oval(0xffdd88, 0, 1.55 - i * 0.18, 0.33 + i * 0.031, 0.04, 0.04, 0.025));
  return mergeGeometries(pieces);
}

// +X가 부리 쪽. 겹깃 아래로 꼬리가 살짝 들리게 만든다.
function bird(chick) {
  const coat = chick ? 0xffd047 : 0xfff7e5, belly = chick ? 0xffe384 : 0xe1d4bb;
  const pieces = [
    oval(belly, -0.08, 0.24, 0, 0.57, 0.31, 0.35, -0.04, 16),
    oval(coat, -0.09, 0.34, 0, 0.53, 0.27, 0.34, -0.07, 16),
    oval(coat, -0.52, 0.39, 0, 0.28, 0.104, 0.18, -0.38),
    oval(coat, 0.25, 0.49, 0, 0.216, 0.29, 0.21, -0.32),
    oval(coat, 0.34, 0.72, 0, 0.28, 0.282, 0.27, 0, 16),
    oval(0xbd531b, 0.65, 0.632, 0, 0.206, 0.049, 0.155),
    oval(0xff9423, 0.64, 0.682, 0, 0.218, 0.069, 0.157, -0.11),
  ];
  for (const side of [-1, 1]) {
    pieces.push(oval(0x211711, 0.435, 0.766, side * 0.246, 0.053, 0.055, 0.036));
    pieces.push(oval(0xffffff, 0.451, 0.79, side * 0.271, 0.015, 0.015, 0.013));
    pieces.push(oval(0x8e411b, 0.673, 0.742, side * 0.053, 0.025, 0.01, 0.012));
    for (let j = 0; j < 4; j++) pieces.push(oval(j % 2 ? belly : coat,
      -0.25 + j * 0.075, 0.44 - 0.052 * j, side * (0.267 + 0.022 * j), 0.34 - j * 0.037, 0.10, 0.067, -0.26));
  }
  if (chick) pieces.push(oval(0xffdb58, 0.23, 0.97, 0, 0.13, 0.063, 0.075, -0.36));
  return mergeVertices(mergeGeometries(pieces));
}

export function fieldFigures() {
  const feet = [];
  for (const side of [-1, 1]) {
    feet.push(rod(0xd66d1e, 0, 0.16, side * 0.145, 0.045, 0.034, 0.25));
    feet.push(oval(0xf18a26, 0.085, 0.041, side * 0.145, 0.175, 0.045, 0.109));
  }
  const wake = mergeGeometries([0.62, 0.88].map(r =>
    new THREE.RingGeometry(r, r + 0.035, 22, 1, -1.24, 2.48).scale(1.25, 0.76, 1).translate(-r, 0, 0).rotateX(-Math.PI / 2)));
  return { scarecrow: scarecrow(), duck: bird(false), duckling: bird(true).scale(0.55, 0.55, 0.55), feet: mergeGeometries(feet), wake };
}

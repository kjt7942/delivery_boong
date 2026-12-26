// 찰흙 붙이듯 둥근 덩어리를 이어 한 몸으로 빚는다. 덩어리까지의 거리를 칸마다 재고 겉면만 떠낸다 (surface nets)
import * as THREE from 'three';

// 덩어리: { a:[x,y,z], b:[x,y,z], r, r2, k } 는 굵기가 변하는 막대, { a, e:[rx,ry,rz], tilt, k } 는 달걀꼴. k는 이웃과 녹아 붙는 폭
const gap = (q, x, y, z) => {
  let px = x - q.a[0], py = y - q.a[1], pz = z - q.a[2];
  if (q.e) {
    if (q.tilt) { const c = Math.cos(q.tilt), s = Math.sin(q.tilt), t = py * c - pz * s; pz = py * s + pz * c; py = t; }
    const [a, b, c] = q.e, ux = px / a, uy = py / b, uz = pz / c, k0 = Math.sqrt(ux * ux + uy * uy + uz * uz), k1 = Math.sqrt(ux * ux / a / a + uy * uy / b / b + uz * uz / c / c); return k1 ? k0 * (k0 - 1) / k1 : -Math.min(a, b, c);
  }
  const bx = q.b[0] - q.a[0], by = q.b[1] - q.a[1], bz = q.b[2] - q.a[2], t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  px -= bx * t; py -= by * t; pz -= bz * t; return Math.sqrt(px * px + py * py + pz * pz) - q.r - ((q.r2 ?? q.r) - q.r) * t;
};

export function sculpt(blobs, cell, paint) {
  const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9];
  for (const q of blobs) for (const [p, r] of q.e ? [[q.a, Math.max(...q.e)]] : [[q.a, q.r], [q.b, q.r2 ?? q.r]]) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - r - cell * 2); hi[i] = Math.max(hi[i], p[i] + r + cell * 2); }
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1), at = (i, j, k) => i + n[0] * (j + n[1] * k), d = new Float32Array(n[0] * n[1] * n[2]).fill(9);
  const field = (x, y, z) => { let v = 9; for (const q of blobs) { const w = gap(q, x, y, z), h = Math.max(q.k - Math.abs(v - w), 0) / q.k; v = Math.min(v, w) - h * h * q.k * 0.25; } return v; };
  const F = 5, reach = F * cell * 1.6; // 다섯 칸 묶음의 한가운데가 겉면에서 멀면 그 묶음은 하나하나 재지 않는다
  for (let K = 0; K < n[2]; K += F) for (let J = 0; J < n[1]; J += F) for (let I = 0; I < n[0]; I += F) {
    const mid = field(lo[0] + (I + 2) * cell, lo[1] + (J + 2) * cell, lo[2] + (K + 2) * cell), far = Math.abs(mid) > reach;
    for (let k = K; k < Math.min(K + F, n[2]); k++) for (let j = J; j < Math.min(J + F, n[1]); j++) for (let i = I; i < Math.min(I + F, n[0]); i++) d[at(i, j, k)] = far ? mid : field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  }
  const pos = [], col = [], idx = [], id = new Int32Array(d.length).fill(-1), step = [1, n[0], n[0] * n[1]];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const o = at(i, j, k); let s = [0, 0, 0], c = 0;
    for (let e = 0; e < 3; e++) for (let m = 0; m < 4; m++) { // 칸의 열두 모서리에서 겉면과 만나는 자리의 평균
      const u = (e + 1) % 3, v = (e + 2) % 3, p = [0, 0, 0]; p[u] = m & 1; p[v] = m >> 1; const a = o + p[0] * step[0] + p[1] * step[1] + p[2] * step[2], da = d[a], db = d[a + step[e]];
      if (da < 0 !== db < 0) { p[e] = da / (da - db); s = s.map((w, i) => w + p[i]); c++; }
    }
    if (c) { id[o] = pos.length / 3; pos.push(lo[0] + (i + s[0] / c) * cell, lo[1] + (j + s[1] / c) * cell, lo[2] + (k + s[2] / c) * cell); }
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const o = at(i, j, k); for (let e = 0; e < 3; e++) {
      const a = d[o] < 0, b = d[o + step[e]] < 0; if (a === b) continue; const u = step[(e + 1) % 3], v = step[(e + 2) % 3], q = [id[o], id[o - u], id[o - u - v], id[o - v]];
      idx.push(...(a ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]]));
    }
  }
  const g = new THREE.BufferGeometry(), nor = new Float32Array(pos.length), h = cell * 0.7, c = new THREE.Color();
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]], v = [field(x + h, y, z) - field(x - h, y, z), field(x, y + h, z) - field(x, y - h, z), field(x, y, z + h) - field(x, y, z - h)], l = Math.hypot(...v) || 1;
    nor.set([v[0] / l, v[1] / l, v[2] / l], i); paint(c, x, y, z, v[1] / l); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx); return g;
}

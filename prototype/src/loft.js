import * as THREE from 'three';

// 단면을 이어 만든 매끈한 차체. 단면 = [위치, 반폭, 시작, 끝, 모서리 각짐], alongZ면 앞뒤로, 아니면 위아래로 쌓는다
export function loft(sec, alongZ = false, sub = 8, seg = 96) {
  const pos = [], idx = [], n = (sec.length - 1) * sub, at = i => sec[Math.min(sec.length - 1, Math.max(0, i))];
  const pw = (v, e) => Math.sign(v) * Math.abs(v) ** (2 / e);
  for (let i = 0; i <= n; i++) {
    const k = Math.min(sec.length - 2, Math.floor(i / sub)), t = i / sub - k;
    const [p, w, a, b, e] = at(k).map((p1, c) => { const p0 = at(k - 1)[c], p2 = at(k + 1)[c], p3 = at(k + 2)[c]; return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0))); });
    for (let j = 0; j < seg; j++) {
      const q = j / seg * Math.PI * 2, x = Math.max(0.001, w) * pw(Math.cos(q), e), v = (a + b) / 2 + (b - a) / 2 * pw(Math.sin(q), e);
      pos.push(x, alongZ ? v : p, alongZ ? p : v);
      if (i < n) { const c = i * seg + j, d = i * seg + (j + 1) % seg; idx.push(c, c + seg, d, d, c + seg, d + seg); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

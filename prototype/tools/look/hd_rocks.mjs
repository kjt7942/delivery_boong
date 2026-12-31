// 1코스 PC의 스캔한 돌. Poly Haven rock_moss_set_01(CC0)의 돌 여섯 개를 가까운 모양과 먼 모양으로 줄여 public/mdl/hd_rocks.bin 하나로 묶는다
// 사용: node tools/look/hd_rocks.mjs <rock.gltf 경로>
// 파일: [돌 수, 돌마다 (가까운 꼭짓점 수, 순서표 수, 먼 꼭짓점 수, 순서표 수)] Uint32, 이어서 꼭짓점(위치 3, 방향 3, uv 2) Float32와 순서표 Uint32
import fs from 'node:fs'; import path from 'node:path';
import { MeshoptSimplifier as S } from 'three/addons/libs/meshopt_simplifier.module.js';
await S.ready;
const file = process.argv[2], g = JSON.parse(fs.readFileSync(file)), buf = fs.readFileSync(path.join(path.dirname(file), path.basename(g.buffers[0].uri)));
const view = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], T = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType], n = a.count * { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type], at = buf.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new T(buf.buffer.slice(at, at + n * T.BYTES_PER_ELEMENT)); };
const head = [g.meshes.length], body = [];
for (const m of g.meshes) {
  const p = m.primitives[0], pos = view(p.attributes.POSITION), nor = view(p.attributes.NORMAL), uv = view(p.attributes.TEXCOORD_0), idx = Uint32Array.from(view(p.indices));
  // 가장 긴 쪽이 2가 되게(게임 돌과 같은 크기) 맞추고 가운데로 옮긴다
  const lo = [0, 1, 2].map(k => Infinity), hi = lo.map(() => -Infinity); pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  const s = 2 / Math.max(...hi.map((h, k) => h - lo[k])); pos.forEach((v, i) => { pos[i] = (v - (lo[i % 3] + hi[i % 3]) / 2) * s; });
  const attr = new Float32Array(pos.length / 3 * 5); for (let i = 0; i < pos.length / 3; i++) attr.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], uv[i * 2], uv[i * 2 + 1]], i * 5);
  for (const tris of [900, 160]) {
    const [out, err] = S.simplifyWithAttributes(idx, pos, 3, attr, 5, [.3, .3, .3, .6, .6], null, tris * 3, 0.2), to = new Map(), v = [], ix = [];
    for (const i of out) { if (!to.has(i)) { to.set(i, to.size); v.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], uv[i * 2], 1 - uv[i * 2 + 1] * 1.5); } ix.push(to.get(i)); }
    head.push(to.size, ix.length); body.push(new Float32Array(v), new Uint32Array(ix)); console.log(m.name, tris, '->', ix.length / 3, '삼각형, 꼭짓점', to.size, '오차', err.toFixed(3), 'uv', Math.max(...uv.filter((_, i) => i % 2)).toFixed(2));
  }
}
const all = [new Uint32Array(head), ...body].map(a => Buffer.from(a.buffer)), dst = new URL('../../public/mdl/hd_rocks.bin', import.meta.url); fs.writeFileSync(dst, Buffer.concat(all)); console.log((fs.statSync(dst).size / 1024).toFixed(0), 'KB');

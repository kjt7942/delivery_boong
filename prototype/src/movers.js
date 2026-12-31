// 움직이는 장애물 모양: 달팽이, 알밤, 눈덩이와 길가의 표지판. 자리는 track.js의 moverAt이 정한다
import { t } from './lang.js';
import * as THREE from 'three';
import { chestnut, snowball } from './rollers.js';
import { snail } from './snail.js';
import { acorn, squirrel } from './squirrel.js';
import { buildPlots } from './plots.js';
import { mergeParts } from './merge.js';
import { planks } from './crafts.js';
import { cushion, DEPTH, pileMat } from './winter.js';
import { height, moverAt, MOVER_R, pathX, pathDx, pathYaw, STAGE } from './track.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };

export const buildMover = kind => ({ snail, acorn, squirrel, chestnut, snowball })[kind]();

// 나무 표지판. 그림은 무엇이 나오는지 알려 준다
let skin;
export function sign(kind, name) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), P = (d, fill, w = 0, stroke = '#4a2d14') => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (w) { g.lineWidth = w; g.strokeStyle = stroke; g.lineCap = g.lineJoin = 'round'; g.stroke(p); } };
  g.fillStyle = '#ffd24a'; g.fillRect(0, 0, 256, 256);
  if (kind === 'snail') { P('M44 190Q90 176 190 186Q214 178 212 130Q236 126 236 148Q234 206 190 208H56Q38 206 44 190Z', '#fff1d0', 9); P('M212 130L202 92M224 128L234 92', null, 9); P('M118 74a56 56 0 1 0 .1 0', '#e2703a', 9); P('M118 156q-30-6-24-32q12-26 40-12q18 20-2 34', null, 9); }
  else if (kind === 'chestnut') { P('M150 40Q226 84 224 142Q218 214 150 214Q82 214 76 142Q74 84 150 40Z', '#8a3f1b', 9); P('M84 172Q150 142 218 172Q200 214 150 214Q100 214 84 172Z', '#ecd2a2', 7); P('M24 92H64M14 136H58M24 180H70', null, 11); }
  else if (kind === 'avalanche') { P('M150 40a92 92 0 1 0 .1 0', '#ffffff', 10); P('M116 92q26-24 56-10M196 160q16-14 12-42', null, 9, '#9db6cc'); P('M22 84H54M10 132H48M22 182H58', null, 13, '#d8432a'); }
  else if (kind === 'drift') { g.fillStyle = '#7fa6c4'; g.fillRect(0, 0, 256, 256); P('M0 214Q30 150 78 158Q112 92 160 132Q214 116 256 190V256H0Z', '#ffffff', 9, '#4a6a86'); P('M128 26V84M103 40L153 70M153 40L103 70', null, 9, '#ffffff'); }
  else if (kind === 'snowball') { P('M150 58a78 78 0 1 0 .1 0', '#ffffff', 9); P('M122 104q20-20 44-10M184 172q16-10 14-34', null, 8, '#9db6cc'); P('M24 92H56M14 136H52M24 180H60', null, 11); }
  else if (kind === 'rock') { P('M34 92Q40 48 82 52Q124 54 122 94Q120 116 78 116Q36 116 34 92Z', '#a9a294', 9); P('M134 182Q138 138 180 142Q224 144 222 184Q220 206 178 206Q136 206 134 182Z', '#a9a294', 9); P('M84 222Q70 168 116 148Q176 122 168 66', null, 13, '#d8432a'); P('M146 84L169 56L190 86', null, 13, '#d8432a'); }
  else if (kind === 'acorn' || kind === 'squirrel') {
    if (kind === 'squirrel') { P('M66 206Q14 190 26 128Q30 84 60 88Q84 94 70 124Q64 150 84 168', '#c9782f', 8); P('M70 208Q62 152 98 134Q92 98 122 94Q124 78 134 92Q160 100 154 122Q138 134 130 144L158 150L156 162L130 162Q136 196 118 208Z', '#c9782f', 8); P('M134 110v.1', null, 11); P('M84 158Q92 140 104 136', null, 7); g.translate(118, 74); g.scale(0.62, 0.62); }
    P('M64 118Q64 206 128 226Q192 206 192 118Z', '#d98f3a', 10); P('M50 120Q50 60 128 56Q206 60 206 120Q128 138 50 120Z', '#8a5a2c', 10); P('M128 56V34', null, 13); P('M88 72L104 122M128 60V126M168 72L152 122', null, 6); g.setTransform(1, 0, 0, 1, 0, 0);
  } else if (kind === 'crop') { g.fillStyle = '#8a5a34'; g.fillRect(0, 170, 256, 86); for (const x of [62, 194]) { P(`M${x - 46} 176Q${x - 60} 104 ${x} 74Q${x + 60} 104 ${x + 46} 176Z`, '#7cbf4a', 9, '#2f5a1c'); P(`M${x} 88V172M${x - 26} 118L${x} 146L${x + 26} 118`, null, 7, '#e6f2b8'); } P('M128 236V112', null, 13, '#d8432a'); P('M106 134L128 106L150 134', null, 13, '#d8432a'); }
  else if (kind === 'persimmon') { P('M128 74Q214 70 212 134Q206 196 128 198Q50 196 44 134Q42 70 128 74Z', '#f0641c', 10); P('M128 84L88 62M128 84L168 62M128 84L108 104M128 84L148 104', null, 15, '#5f7a2c'); P('M66 222H190', null, 13); P('M70 24V50M128 14V46M186 24V50', null, 10); }
  else if (kind === 'left' || kind === 'right') { if (kind === 'left') { g.translate(256, 0); g.scale(-1, 1); } P('M84 236V60', null, 17, '#8a8276'); P('M58 86L84 52L110 86', null, 17, '#8a8276'); P('M50 176h.1M112 142h.1M54 122h.1', null, 26, '#6d675c'); P('M84 226Q214 206 204 134Q198 88 160 60', null, 17, '#2f8a3c'); P('M156 98L152 54L196 58', null, 17, '#2f8a3c'); g.setTransform(1, 0, 0, 1, 0, 0); }
  else if (kind === 'levee' || kind === 'high') { P('M0 176H256V256H0Z', '#5fa9c8'); for (const x of [26, 62, 198, 232]) P(`M${x} 214V168M${x} 194L${x - 13} 172M${x} 194L${x + 13} 172`, null, 8, '#3f8a2c'); if (kind === 'high') { P('M34 234Q92 226 104 118H152Q164 226 222 234Z', '#a9743f', 9); P('M128 92V34M104 58L128 32L152 58', null, 14, '#d8432a'); } else P('M96 246Q176 190 118 136T138 40', null, 40, '#a9743f'); }
  else if (kind === 'leap') { P('M10 196H92L108 158L30 176ZM246 196H176V214H246Z', '#a9743f', 8); P('M70 128Q138 26 206 146', null, 14, '#d8432a'); P('M176 134L208 150L222 116', null, 14, '#d8432a'); P('M108 226Q124 212 140 226T172 226', null, 9, '#3f8fc0'); }
  else if (kind === 'bees') { P('M128 84Q196 84 196 142Q196 204 128 206Q60 204 60 142Q60 84 128 84Z', '#f6b21c', 10); P('M98 92V198M128 86V204M158 92V198', null, 15); P('M112 84Q60 20 44 62Q40 96 108 90M144 84Q196 20 212 62Q216 96 148 90', '#ffffff', 8); P('M196 142L226 142', null, 9); }
  else if (kind === 'gate') { P('M40 228V44M216 228V44M24 52H232', null, 22, '#6d4526'); P('M52 176H204M52 206H204M90 168V214M166 168V214', null, 14, '#c23a26'); P('M128 150V88M100 114L128 84L156 114', null, 15, '#2f8a3c'); }
  else if (kind === 'duck') { P('M34 118Q58 128 74 146Q92 116 124 122Q112 78 148 66Q186 62 188 100Q188 122 172 134Q190 172 160 194Q132 210 92 200Q44 186 34 118Z', '#fff7e5', 9); P('M184 86L222 96Q220 112 186 110Z', '#f18a26', 8); P('M160 92v.1', null, 13); P('M80 154Q104 178 138 160', null, 8); P('M104 206V226M136 206V226', null, 9, '#d66d1e'); P('M202 190a24 20 0 1 0 .1 0M222 172a14 14 0 1 0 .1 0', '#ffd047', 7); }
  else if (kind === 'log') { P('M88 70L186 92Q214 132 190 186L92 206Z', '#8a5a34', 9); P('M90 68a40 69 0 1 0 .1 0', '#e6bd84', 9); P('M90 94a24 43 0 1 0 .1 0M90 120a9 17 0 1 0 .1 0', null, 7); P('M128 104L184 112M134 144H192M128 178L180 172', null, 6, '#5c3a1e'); P('M70 226H200M176 208L202 226L176 244', null, 11, '#d8432a'); }
  else if (kind === 'sway') { P('M14 214Q36 200 58 214T102 214T146 214T190 214T242 214', null, 10, '#3f8fc0'); P('M20 60V150M236 60V150', null, 17); P('M20 68Q128 132 236 68', null, 8); P('M20 134Q128 196 236 134', null, 20, '#a9743f'); P('M64 92V152M100 106V164M156 106V164M192 92V152', null, 6); P('M98 58Q128 34 158 58M98 42V60H116M158 42V60H140', null, 9, '#d8432a'); }
  else if (kind === 'fog') { g.fillStyle = '#8fa5b2'; g.fillRect(0, 0, 256, 256); P('M52 150Q26 150 28 124Q32 102 58 104Q64 66 104 66Q136 66 146 92Q186 80 198 112Q230 112 228 136Q224 152 204 150Z', '#ffffff', 9, '#5d7280'); P('M44 178H176M200 178H216M72 206H92M116 206H220', null, 14, '#ffffff'); }
  else if (kind === 'down' || kind === 'steep') { const y = kind === 'steep' ? 44 : 96; P(`M20 ${y}H76L236 226H20Z`, '#a9743f', 9); P(`M112 ${y + 2}L208 ${kind === 'steep' ? 158 : 176}M${kind === 'steep' ? '206 116L212 162L166 156' : '204 136L212 180L166 180'}`, null, 16, '#d8432a'); if (kind === 'steep') { P('M62 100V160M62 192v.1', null, 19, '#fff3d6'); } }
  else if (kind === 'water') { g.fillStyle = '#eaf7ff'; g.fillRect(0, 0, 256, 256); P('M128 30Q200 116 200 158Q196 224 128 226Q60 224 56 158Q56 116 128 30Z', '#3f9fd6', 10, '#1f5f8a'); P('M88 160Q92 192 122 198', null, 11, '#ffffff'); }
  else { P('M60 196Q110 172 92 138T120 78M150 200Q196 172 176 136T204 76', null, 15, '#3f8fc0'); P('M84 60h88l16 34H68z', '#e8502f', 9); }
  const worn = /^(clear|star|honey)/.test(STAGE.mood) && (skin ??= planks(3, 0x8a5f38, null, 12)); // 비바람에 바랜 널빤지
  if (worn) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.2; g.drawImage(worn.map.image, 0, 0, 256, 256); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; for (const x of [16, 240]) for (const y of [16, 240]) P(`M${x} ${y}h.1`, null, 9, '#3a3634'); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const lit = m => std(0xffffff, { map: m, emissive: 0xffffff, emissiveMap: m, emissiveIntensity: !worn ? 0 : /night|storm|rain/i.test(STAGE.mood) ? 0.05 : 0.16 }), up = name ? 0.5 : 0; // 해를 등져도 그림이 보이게 한다
  const o = new THREE.Group(), wood = std(worn ? 0xffffff : 0x9a6b3c, { roughness: 0.85, ...(worn ? { ...worn, bumpScale: 3 } : {}) }); add(o, new THREE.CylinderGeometry(0.07, 0.09, 2.5 + up, 10), wood, 0, 0.95 + up / 2, -0.08);
  add(o, new THREE.BoxGeometry(1.42, 1.42, 0.1), wood, 0, 2.2 + up, 0); add(o, new THREE.PlaneGeometry(1.26, 1.26), lit(map), 0, 2.2 + up, 0.056);
  if (name) { // 그림 밑의 이름표
    const l = document.createElement('canvas'); l.width = 512; l.height = 128; const q = l.getContext('2d'); if (worn) { q.rotate(-Math.PI / 2); q.drawImage(worn.map.image, 0, 0, 170, 512, -128, 0, 128, 512); q.setTransform(1, 0, 0, 1, 0, 0); q.fillStyle = 'rgba(255,236,200,.62)'; } else q.fillStyle = '#ecd2a2'; q.fillRect(0, 0, 512, 128);
    q.fillStyle = '#3a2210'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = 'bold 78px sans-serif'; q.fillText(t(name), 256, 68, 480); const text = new THREE.CanvasTexture(l); text.colorSpace = THREE.SRGBColorSpace; text.anisotropy = 8;
    add(o, new THREE.BoxGeometry(1.72, 0.46, 0.09), wood, 0, 1.24 + up, 0); add(o, new THREE.PlaneGeometry(1.64, 0.4), lit(text), 0, 1.24 + up, 0.05);
  }
  if (DEPTH.k) add(o, cushion(1.56, 0.26, 0.42, kind.length), pileMat, 0, 2.89 + up, 0.02);
  mergeParts(o); return o;
}

const FACE = new Set(['snail', 'squirrel']); // 가는 쪽을 보는 것
export function buildMovers(scene, crops, distant) {
  const put = (kind, s, side = 3.5) => { const n = Math.hypot(1, pathDx(s)), x = pathX(s) + side / n, z = -s + side * pathDx(s) / n, o = sign(kind); o.position.set(x, height(x, z), z); o.rotation.set(0, pathYaw(s) - 0.25 * Math.sign(side), 0.04); scene.add(o); };
  const plots = buildPlots(scene, crops);
  const list = (STAGE.movers ?? []).filter(o => MOVER_R[o.kind]).map(o => { const v = buildMover(o.kind); scene.add(v.g); distant(v.g, -o.s); return { o, v }; });
  // 같은 장애물이 이어지면 첫 앞에만 세운다
  let last = {}; for (const { o } of list) { if (!(o.s - last[o.kind] < 16)) put(o.kind, o.s - 9); last[o.kind] = o.s; }
  let row = -99; for (const o of STAGE.movers ?? []) if (o.kind === 'rock') { if (o.s - row > 16) put('rock', o.s - 4.2, -o.open * 3.6); // 피하는 쪽 시야를 가리지 않게 막힌 쪽에 세운다
    row = o.s; }
  for (const [a] of STAGE.fields ?? []) put('crop', a - 7);
  for (const o of STAGE.movers ?? []) if (o.kind === 'persimmon') { if (!(o.s - last.kaki < 24)) put('persimmon', o.s - 8); last.kaki = o.s; }
  for (const f of STAGE.bypass ?? []) put(f.dir > 0 ? 'right' : 'left', f.a - 1, f.dir * -3.6);
  for (const c of STAGE.canals) { if (c.levee) put(c.high ? 'high' : 'levee', c.a - 5); if (c.jump) put('leap', c.a - 25); }
  for (const [a] of STAGE.bees ?? []) put(STAGE.frozen ? 'avalanche' : 'bees', a - 4, -3.6);
  for (const [a] of STAGE.drifts ?? []) put('drift', a - 5);
  for (const q of STAGE.ice ?? []) put('ice', q[0] - 5);
  // 물을 보충할 수 있는 곳마다 물방울 표지판 (갈림길은 물 있는 쪽 입구)
  { if (!STAGE.frozen) put('water', STAGE.pond[0] - 5, -3.6); for (const p of STAGE.puddles ?? []) put('water', p - 6.5, -3.6); for (const f of STAGE.forks ?? []) put('water', f.a - 2, f.water * 3.8); }
  return (time, z, crushed, bumped) => { plots(time, z, crushed); for (const { o, v } of list) {
    const p = moverAt(o, time); v.g.visible = p.k > 0.01; v.g.position.set(p.x, height(p.x, p.z) - (o.kind === 'snail' ? 0.02 : 0.05), p.z); v.g.scale.setScalar(Math.max(0.01, p.k));
    v.g.rotation.y = pathYaw(o.s) + (FACE.has(o.kind) && p.dir < 0 ? Math.PI : 0); v.tick(time, p.side, p, Math.abs(p.z - z), bumped?.o === o ? time - bumped.t : 99);
  } };
}

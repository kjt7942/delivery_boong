// 10번 차: 짐칸이 달린 초록 트랙터. 좁은 보닛, 유리 운전실, 큰 뒷바퀴 사이에 짐칸을 얹었다
import * as THREE from 'three';
import { loft } from './loft.js';
import { trim, nickel, amber, honey, steelDark, tube, bulb, slab } from './newcars.js';
import { monsterWheel } from './monster.js';

export const TRACTOR_TAIL = .16; // 짐칸 뒤 뚜껑의 길이
export const TRACTOR = { front: { x: .66, z: -1.0, r: .42, wide: 1.7 }, rear: { x: .80, z: .66, r: .60, wide: 1.85 } };
const sides = [-1, 1], { front: F, rear: R } = TRACTOR;
const rimYellow = new THREE.MeshPhysicalMaterial({ color: 0xf7c412, roughness: .36, clearcoat: .8, side: THREE.DoubleSide });
const side = (points, depth, bevel) => slab(points, depth, bevel).rotateY(-Math.PI / 2); // [z, y] 옆모습을 x 방향 두께로 세운다
// 바퀴를 감싸는 띠: 축 기준 a0~a1 각도, 안팎 반지름
function arc(r0, r1, a0, a1, width) {
  const s = new THREE.Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true);
  return new THREE.ExtrudeGeometry(s, { depth: width, bevelSize: .012, bevelThickness: .012, bevelSegments: 2, curveSegments: 36 }).translate(0, 0, -width / 2).rotateY(-Math.PI / 2);
}

const hood = () => loft([[-.42,.365,.68,1.25,5],[-1.05,.345,.68,1.19,5],[-1.45,.31,.70,1.115,4.6],[-1.54,.22,.76,1.05,4],[-1.56,.001,.92,.921,2]], true, 6, 64);
// 보닛 윗면의 휜 곡면을 따라 붙는 둥근 로고. 앞에서 볼 때 바로 읽힌다
export function hoodBadge(r0 = 0, r = .205, z0 = -1.06) {
  const top = hood().attributes.position, ridge = []; // 가운데 선(x = 0)의 높이
  for (let i = 16; i < top.count; i += 64) ridge.push([top.getZ(i), top.getY(i)]);
  const at = z => { const k = Math.max(1, ridge.findIndex(q => q[0] <= z)), [a, b] = [ridge[k - 1], ridge[k]]; return a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0]); };
  const g = new THREE.RingGeometry(r0, r, 56, r0 ? 2 : 10), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = z0 + p.getY(i); p.setXYZ(i, -x, at(z) + .005 - .25 * (1 - (1 - Math.abs(x / .34) ** 5) ** .2), z); }
  g.computeVertexNormals(); return g;
}

export function tractorBody({ add, box, body, head, tail, glass, y, z, hw, hl, wall }, cabin) {
  add(hoodBadge(.203, .222), rimYellow);
  const plate = (w, h, d, r, mat, x, py, pz) => add(box(w, h, d, r), mat, x, py, pz);
  // 보닛: 앞으로 갈수록 낮아지고, 옆은 치켜 올라간 검은 판
  add(hood(), body);
  add(loft([[-1.40,.22,.66,1.0,5],[-1.52,.215,.66,1.02,5],[-1.585,.17,.70,.99,5],[-1.60,.001,.86,.861,2]], true, 4, 48), trim);
  for (const gy of [.76, .82, .88, .94]) plate(.30, .014, .02, .005, steelDark, 0, gy, -1.592);
  for (const s of sides) {
    add(side([[-1.40,.78],[-.50,.74],[-.50,1.12],[-.86,1.09],[-1.32,.99]], .03, .01), trim, s*.345, 0, 0);
    add(side([[-1.38,1.035],[-.86,1.125],[-.48,1.155],[-.48,1.185],[-.86,1.155],[-1.38,1.06]], .02, .005), rimYellow, s*.348, 0, 0);
    for (const vz of [-.74, -.68, -.62]) plate(.014, .16, .022, .005, steelDark, s*.368, .93, vz);
    const lamp = add(side([[-.10,-.04],[.10,-.01],[.06,.045],[-.06,.02]], .05, .01), head, s*.278, 1.0, -1.465); lamp.rotation.y = s * .42; // 보닛 모서리를 따라 붙인다
    // 앞쪽 들어올림 팔과 고리
    add(side([[-1.44,.44],[-1.72,.40],[-1.76,.46],[-1.70,.52],[-1.56,.52],[-1.44,.60]], .05, .01), body, s*.20, 0, 0);
    add(new THREE.TorusGeometry(.04, .014, 8, 18).rotateY(Math.PI / 2), honey, s*.20, .50, -1.75);
  }
  plate(.52, .20, .16, .03, body, 0, .53, -1.48); plate(.30, .10, .08, .02, trim, 0, .53, -1.58);
  // 몸통과 차축
  plate(.42, .34, 1.95, .05, trim, 0, .58, -.48); plate(.62, .10, 1.40, .02, steelDark, 0, .535, 1.12);
  for (const [w, rad] of [[F, .06], [R, .085]]) { add(new THREE.CylinderGeometry(rad, rad, w.x * 2 - .1, 18).rotateZ(Math.PI / 2), body, 0, w.r, w.z); bulb(add, body, 0, w.r, w.z, .15, .13, .15); }
  // 운전실: 검은 기둥과 유리, 그 위의 초록 지붕
  add(loft([[.60,.001,-.40,.44,4],[.61,.50,-.44,.48,6],[.80,.56,-.46,.49,7],[1.02,.585,-.46,.495,8],[1.04,.001,0,.01,2]], false, 5, 64), trim);
  cabin({ add, glass }, { kind: 'tractor', crown: 1.84, front: -.47, rake: .09, width: .60, sill: 1.01, squareness: 8 }, trim);
  add(loft([[1.765,.001,-.1,0,2],[1.77,.60,-.54,.55,6],[1.80,.645,-.60,.585,6],[1.865,.635,-.58,.575,6],[1.90,.54,-.48,.49,5],[1.91,.001,-.1,0,2]], false, 5, 64), body);
  for (const x of [-.50, -.36, .36, .50]) { plate(.10, .05, .035, .014, trim, x, 1.815, -.592); plate(.076, .034, .02, .009, head, x, 1.815, -.612); }
  for (const s of sides) {
    add(new THREE.CylinderGeometry(.045, .05, .085, 18), amber, s*.50, 1.945, -.34); add(new THREE.CylinderGeometry(.056, .056, .02, 18), trim, s*.50, 1.90, -.34);
    // 긴 거울
    tube(add, trim, [[s*.50,1.69,-.36],[s*.64,1.69,-.46],[s*.73,1.62,-.49]], .018); tube(add, trim, [[s*.52,1.38,-.39],[s*.64,1.38,-.47],[s*.73,1.43,-.49]], .018);
    plate(.13, .27, .05, .02, trim, s*.73, 1.525, -.50); plate(.10, .235, .012, .008, nickel, s*.73, 1.525, -.472);
    // 뒷바퀴 흙받이. 앞쪽은 운전실까지 내려온다
    add(arc(.665, .715, .12, Math.PI * .86, .42), body, s*.80, R.r, R.z); add(arc(.65, .70, .08, Math.PI * .88, .035), trim, s*1.025, R.r, R.z);
    // 발판 사다리와 연료통
    for (const [i, sy] of [.26, .40, .54, .68].entries()) plate(.17, .025, .24, .008, i % 2 ? steelDark : body, s*(.67 - i * .015), sy, -.28);
    for (const sz of [-.41, -.15]) tube(add, body, [[s*.73,.24,sz],[s*.72,.50,sz],[s*.64,.74,sz]], .016);
  }
  // 오른쪽 배기통: 검은 소음기 위로 은빛 관
  add(new THREE.CylinderGeometry(.075, .075, .46, 24), trim, .50, 1.16, -.62); add(new THREE.CylinderGeometry(.05, .075, .05, 24), nickel, .50, 1.415, -.62); add(new THREE.CylinderGeometry(.05, .06, .22, 18), steelDark, .50, .84, -.62);
  tube(add, nickel, [[.50,1.42,-.62],[.50,1.70,-.62],[.50,1.88,-.62],[.52,1.98,-.60],[.57,2.04,-.57]], .038);
  // 짐칸: 안쪽은 BED 치수와 일치. 볼록한 옆판, 노란 안벽, 운전실에서 내려오는 버팀
  const top = y + wall, low = y - .10, end = z + hl, gate = end + .07 + TRACTOR_TAIL;
  for (const s of sides) {
    add(loft([[gate+.03,.001,top-.16,top-.159,2],[gate+.015,.045,low+.06,top-.07,4],[gate-.06,.078,low,top-.012,5],[1.30,.086,low,top,5],[.70,.078,low,top,5],[.58,.06,low+.03,top-.03,5],[.55,.001,top-.16,top-.159,2]], true, 6, 48).translate(s * (hw + .075), 0, 0), body);
    plate(.02, wall - .05, hl * 2, .008, honey, s*(hw - .004), y + wall / 2 - .01, z);
    // 옆판의 검은 덧판, 노란 줄, 공기 구멍
    add(side([[1.34,low+.05],[gate-.05,low+.10],[gate-.05,low+.30],[1.44,low+.30]], .02, .008), trim, s*(hw + .158), 0, 0);
    for (const h of [.13, .18, .23]) plate(.014, .018, .26, .005, steelDark, s*(hw + .175), low + h, 1.62);
    add(side([[1.30,top-.135],[gate-.03,top-.165],[gate-.03,top-.14],[1.30,top-.105]], .012, .004), rimYellow, s*(hw + .160), 0, 0);
    // 난간: 은빛 관과 받침
    tube(add, nickel, [[s*(hw+.075),top+.005,.66],[s*(hw+.08),top+.065,.76],[s*(hw+.08),top+.065,1.2],[s*(hw+.08),top+.065,gate-.16],[s*(hw+.075),top+.005,gate-.06]], .017);
    for (const rz of [.98, 1.36]) plate(.03, .08, .04, .01, trim, s*(hw + .08), top + .025, rz);
    // 가운데를 뚫은 삼각 버팀
    const sail = new THREE.Shape([[.50,top-.02],[.47,1.70],[.60,1.71],[1.24,top+.02],[1.24,top-.02]].map(q => new THREE.Vector2(...q)));
    sail.holes.push(new THREE.Path([[.585,top+.055],[.57,1.60],[.625,1.585],[.80,top+.055]].map(q => new THREE.Vector2(...q))), new THREE.Path([[.87,top+.05],[.74,1.45],[1.09,top+.05]].map(q => new THREE.Vector2(...q))));
    add(new THREE.ExtrudeGeometry(sail, { depth: .045, bevelSize: .009, bevelThickness: .008, bevelSegments: 2 }).translate(0, 0, -.022).rotateY(-Math.PI / 2), trim, s*.565, 0, 0);
    // 세로 후미등과 노란 삼각 판
    plate(.105, .33, .06, .024, trim, s*.575, top - .22, gate + .03); plate(.064, .14, .04, .014, tail, s*.578, top - .15, gate + .056); plate(.064, .05, .04, .012, nickel, s*.578, top - .262, gate + .056); plate(.064, .05, .04, .012, amber, s*.578, top - .33, gate + .056);
    add(slab([[s*.505,top-.40],[s*.505,top-.13],[s*.39,top-.40]], .02, .004), honey, 0, 0, gate + .052);
    // 범퍼 모서리와 네모 배기구
    add(slab([[s*.36,.44],[s*.62,.47],[s*.66,.56],[s*.40,.56]], .12, .016), steelDark, 0, 0, gate + .05);
    plate(.13, .06, .05, .012, trim, s*.50, .505, gate + .115); plate(.09, .03, .02, .006, amber, s*.50, .505, gate + .142);
  }
  plate(hw * 2, wall - .05, .02, .008, honey, 0, y + wall / 2 - .01, end + .002); plate(hw * 2, wall - .02, .02, .008, honey, 0, y + wall / 2 - .01, z - hl - .004);
  plate(hw * 2 + .10, wall + .02, .05, .014, body, 0, y + wall / 2 - .02, z - hl - .04);
  // 뒷문, 위쪽 뚜껑과 살짝 들린 날개
  plate(hw * 2 + .16, wall + .07, .075, .034, body, 0, y + wall / 2 - .045, gate); plate(.17, .032, .03, .012, nickel, 0, top - .085, gate + .045);
  plate(hw * 2 + .10, .045, TRACTOR_TAIL + .06, .014, trim, 0, top - .03, gate - TRACTOR_TAIL / 2 - .02); for (const x of [-.34, 0, .34]) plate(.22, .012, TRACTOR_TAIL - .04, .005, steelDark, x, top - .004, gate - TRACTOR_TAIL / 2 - .02);
  plate(hw * 2 + .24, .032, .12, .012, steelDark, 0, top + .012, gate + .02).rotation.x = -.2;
  tube(add, trim, [[-.565,1.69,.54],[0,1.70,.54],[.565,1.69,.54]], .024);
  // 뒤 범퍼와 견인 고리
  plate(1.22, .11, .12, .03, trim, 0, .515, gate + .03); add(new THREE.TorusGeometry(.055, .018, 8, 20).rotateX(Math.PI / 2), honey, 0, .40, gate + .10); plate(.07, .10, .06, .01, steelDark, 0, .44, gate + .05);
}

// 노란 휠과 초록 허브. 앞바퀴의 검은 흙받이는 바퀴와 함께 방향을 튼다
export function tractorWheel(add, rubber, paint, s, front, g, pivot, grip) {
  monsterWheel(add, rubber, s, g, grip, { rim: rimYellow, dish: rimYellow, hub: paint });
  if (front) add(arc(.455, .485, .35, Math.PI * .80, .39), trim, 0, 0, 0, pivot);
}

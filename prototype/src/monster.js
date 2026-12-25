// 11번 차: 왕발통 황소 몬스터트럭. 차체는 LIFT만큼 떠 있고, 여기의 y는 차체 기준이다
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loft } from './loft.js';
import { trim, nickel, brass, amber, honey, steelDark, tube, bulb, slab } from './newcars.js';

export const LIFT = 0.42, MONSTER_R = 0.60, MONSTER_AXLES = [-1.08, 1.12], MONSTER_X = 0.85, MONSTER_WIDE = 2.5, MONSTER_TAIL = 0.2, MONSTER_SCALE = 0.92;
export const MONSTER_Y = MONSTER_R - LIFT; // 바퀴 축 높이
export const MONSTER_ARCH = 0.66; // 차체에서 바퀴 자리로 파낸 원의 반지름
const sides = [-1, 1];
const shock = new THREE.MeshPhysicalMaterial({ color: 0x2466c9, roughness: .3, clearcoat: .8 });
const orange = new THREE.MeshPhysicalMaterial({ color: 0xf0641e, roughness: .34, metalness: .2, clearcoat: .8 });
const mouth = new THREE.MeshStandardMaterial({ color: 0x2a0a0c, roughness: .8 });
const enamel = new THREE.MeshPhysicalMaterial({ color: 0xfffaf0, roughness: .25, clearcoat: 1 });

// 옆면과 보닛의 불꽃 무늬. vL은 바닥 기준 좌표
export const FLAMES = `float fy = vL.y - ${LIFT}, onSide = step(.6, abs(vL.x)) * step(fy, 1.1), onLid = step(1.06, fy) * step(vL.z, -.5) * step(fy, 1.2);
    float fc = mix(vL.x * 3.6 + .5, fy * 5.4 + .5 * sin(vL.z * 6.), onSide), ft = pow(abs(fract(fc) * 2. - 1.), 1.4) * (.75 + .5 * h3(vec3(floor(fc + .5), 3., onSide)));
    float f1 = (vL.z + (onSide > .5 ? .72 : 1.2)) - .62 * ft, f2 = onSide > .5 ? (vL.z - .82) - .62 * ft : 1.;
    bool rearFire = f2 < 0. && vL.z > .45; float fz = rearFire ? f2 : f1, fs = rearFire ? smoothstep(.5, .85, vL.z) : onSide > .5 ? smoothstep(-1.2, -.72, vL.z) : smoothstep(-1.5, -1.15, vL.z); // 앞쪽은 차 색으로 스며든다
    float fa = max(fwidth(vL.z) + fwidth(fy) * 3., .004), fire = max(onSide, onLid) * smoothstep(fa, -fa, fz) * fs * (1. - mudK);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.95,.16,.01), vec3(1.,.5,.02), smoothstep(.02, .26, -fz)), fire);`;

// 끝으로 갈수록 가늘어지는 뿔
function horn(points, radius) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), seg = 28, ring = 14, g = new THREE.TubeGeometry(curve, seg, radius, ring), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const c = curve.getPointAt(i / seg), k = 1 - .94 * (i / seg) ** 1.5;
    for (let j = 0; j <= ring; j++) { const n = i * (ring + 1) + j; v.fromBufferAttribute(p, n).sub(c).multiplyScalar(k).add(c); p.setXYZ(n, v.x, v.y, v.z); }
  }
  g.computeVertexNormals(); return g;
}
// 윗니는 앞바퀴 위에서 바퀴를 따라 둥글게 올라간다
const over = z => MONSTER_Y + Math.sqrt(Math.max(0, (MONSTER_ARCH + 0.07) ** 2 - (z - MONSTER_AXLES[0]) ** 2));
// 위에서 본 주둥이 둘레를 따라 이빨을 한 줄로 두른다
function teeth(width, front, back, square, from, to, count, y, tall, down) {
  const list = [], pw = v => Math.sign(v) * Math.abs(v) ** (2 / square), at = a => [width * pw(Math.cos(a)), (front + back) / 2 + (back - front) / 2 * pw(Math.sin(a))];
  const path = Array.from({ length: 400 }, (_, i) => at(-Math.PI + Math.PI * i / 399)).filter(([, z]) => z < from), len = [0];
  for (let i = 1; i < path.length; i++) len.push(len[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  for (let i = 0; i < count; i++) {
    const d = (i + .5) / count * len.at(-1), n = Math.max(1, len.findIndex(l => l >= d)), [x, z] = path[n], [px, pz] = path[n - 1], w = len.at(-1) / count * .47;
    const t = new THREE.SphereGeometry(1, 12, 10); const q = t.attributes.position;
    for (let k = 0; k < q.count; k++) q.setX(k, q.getX(k) * (1 + .35 * (down ? q.getY(k) : -q.getY(k)))); // 뿌리가 넓다
    list.push(t.scale(w, tall * (i % 3 === 1 ? 1.12 : 1), to).rotateY(-Math.atan2(z - pz, x - px)).translate(x, down ? Math.max(y, over(z)) : y, z));
  }
  const g = mergeGeometries(list); g.computeVertexNormals(); return g;
}

export function monsterFace(add, box, head, paint, shell) {
  // 코와 윗입술, 그 아래 벌어진 입, 앞으로 내민 아래턱
  add(loft([[.745,.001,-1.3,-1.29,2],[.75,.70,-1.80,-.72,5],[.80,.742,-1.86,-.70,5],[.93,.742,-1.88,-.70,4.6],[1.03,.71,-1.80,-.72,4.2],[1.085,.60,-1.66,-.76,3.6],[1.10,.001,-1.2,-1.19,2]], false, 6, 80), shell);
  add(loft([[.50,.001,-1.6,-1.59,2],[.51,.42,-1.72,-1.42,4],[.64,.50,-1.77,-1.38,4],[.76,.60,-1.77,-1.3,4]], false, 4, 48), mouth);
  add(loft([[.40,.001,-1.7,-1.69,2],[.41,.40,-1.80,-1.50,4],[.47,.47,-1.86,-1.48,4.4],[.55,.47,-1.86,-1.48,4.4],[.575,.44,-1.83,-1.50,4],[.58,.001,-1.7,-1.69,2]], false, 5, 56), paint);
  add(teeth(.715, -1.835, -.70, 5, -.98, .03, 27, .735, .062, true), enamel);
  add(teeth(.43, -1.825, -1.50, 4.4, -1.62, .026, 11, .585, .045, false), enamel);
  for (const s of sides) {
    // 콧구멍, 부릅뜬 눈(전조등)과 눈썹
    const nose = bulb(add, mouth, s*.19, .985, -1.842, .085, .05, .05); nose.rotation.z = s * .5;
    bulb(add, trim, s*.40, 1.105, -1.43, .15, .095, .12); bulb(add, head, s*.40, 1.118, -1.475, .112, .07, .10); bulb(add, mouth, s*.375, 1.116, -1.562, .034, .044, .02);
    const brow = add(box(.33, .06, .17, .026), paint, s*.40, 1.188, -1.44); brow.rotation.z = s * .24; brow.rotation.x = .15;
    add(box(.022, .05, .13, .009), amber, s*.748, .90, -1.3);
  }
  // 코뚜레와 턱 밑의 워낭
  const ring = add(new THREE.TorusGeometry(.105, .019, 12, 36), brass, 0, .875, -1.905); ring.rotation.x = -.16;
  add(box(.09, .07, .30, .02), trim, 0, .40, -1.70);
  add(loft([[.16,.001,-1.77,-1.769,2],[.165,.098,-1.845,-1.695,4],[.20,.09,-1.84,-1.70,4],[.33,.055,-1.81,-1.73,3.5],[.355,.001,-1.77,-1.769,2]], false, 5, 32), brass);
  bulb(add, steelDark, 0, .15, -1.77, .03, .035, .03); add(new THREE.TorusGeometry(.03, .009, 8, 18), steelDark, 0, .365, -1.77);
}

export function monsterRear(add, box, tail, top, gate) {
  add(box(1.30, .05, MONSTER_TAIL + .05, .016), trim, 0, top - .035, gate - MONSTER_TAIL / 2 - .01);
  for (const s of sides) {
    const lens = (mat, y, r) => { bulb(add, trim, s*.645, y, gate + .03, r + .016, r + .016, .03); bulb(add, mat, s*.645, y, gate + .05, r, r, .03); };
    lens(tail, top - .15, .055); lens(amber, top - .275, .042);
    tube(add, trim, [[s*.62,.46,gate-.1],[s*.60,.42,gate+.10],[s*.40,.40,gate+.14],[0,.40,gate+.14]], .034);
    tube(add, trim, [[s*.30,.14,1.76],[s*.40,.40,gate+.14]], .026); tube(add, trim, [[s*.33,.42,1.82],[s*.38,.40,gate+.14]], .026); // 뼈대 끝에 물린다
  }
}

export function monsterExtras({ add, box, body, y, wall }, crown) {
  const top = y + wall;
  // 지붕 양옆의 뿔과 귀
  for (const s of sides) {
    add(horn([[s*.38,crown-.05,-.02],[s*.60,crown+.03,-.03],[s*.80,crown+.12,-.09],[s*.87,crown+.34,-.22]], .098), honey);
    add(new THREE.TorusGeometry(.10, .022, 10, 24).rotateY(Math.PI / 2), brass, s*.52, crown + .005, -.025).rotation.z = s * .3;
    const ear = bulb(add, body, s*.72, crown - .10, .10, .16, .038, .085); ear.rotation.z = -s * .28; const inner = bulb(add, honey, s*.735, crown - .104, .075, .11, .03, .06); inner.rotation.z = -s * .28;
    // 짐칸을 감싸는 안전 파이프
    tube(add, trim, [[s*.56,top-.02,.58],[s*.55,crown-.12,.56],[s*.47,crown-.03,.56],[0,crown-.02,.56]], .03);
    tube(add, trim, [[s*.55,crown-.14,.57],[s*.645,top+.16,1.12],[s*.665,top-.01,1.6]], .026); tube(add, trim, [[s*.56,top-.01,.60],[s*.63,top+.17,1.06]], .02);
  }
  // 바퀴 자리 테두리
  for (const s of sides) for (const a of MONSTER_AXLES) {
    const pts = []; for (let i = 0; i <= 14; i++) { const q0 = Math.asin((.46 - MONSTER_Y) / MONSTER_ARCH), q = q0 + (Math.PI - 2 * q0) * i / 14; pts.push([s*.742, MONSTER_Y + Math.sin(q) * MONSTER_ARCH, a - Math.cos(q) * MONSTER_ARCH]); }
    tube(add, trim, pts, .022);
  }
  // 뼈대: 위아래 두 줄 파이프와 지그재그 버팀
  const F = [-1.40, -.74, -.28, .16, .62, 1.30, 1.86];
  for (const s of sides) {
    tube(add, steelDark, [[s*.33,.42,F[0]],[s*.33,.42,.3],[s*.33,.42,F[6]]], .032); tube(add, steelDark, [[s*.30,.14,F[1]],[s*.30,.12,.3],[s*.30,.14,F[6]-.1]], .032);
    for (let i = 0; i < 6; i++) tube(add, steelDark, [[s*(i % 2 ? .30 : .33), i % 2 ? .13 : .42, F[i]],[s*(i % 2 ? .33 : .30), i % 2 ? .42 : .13, F[i + 1]]], .02);
  }
  for (const z of F) add(new THREE.CylinderGeometry(.022, .022, .64, 10).rotateZ(Math.PI / 2), steelDark, 0, .42, z);
  add(box(.44, .24, .62, .05), trim, 0, .27, -.28); add(box(.36, .20, .52, .05), nickel, 0, .31, .36);
  // 차축, 감속기, 파란 완충기
  MONSTER_AXLES.forEach((a, n) => {
    add(new THREE.CylinderGeometry(.07, .07, 1.22, 18).rotateZ(Math.PI / 2), orange, 0, MONSTER_Y, a); bulb(add, orange, 0, MONSTER_Y, a, .17, .155, .16); bulb(add, steelDark, 0, MONSTER_Y, a + (n ? -.13 : .13), .085, .085, .07);
    tube(add, steelDark, [[0,MONSTER_Y,a],[0,.16,a + (n ? -.5 : .5)]], .032);
    for (const s of sides) {
      for (const d of sides) {
        const lo = new THREE.Vector3(s*.44, MONSTER_Y + .05, a + d*.09), hi = new THREE.Vector3(s*.40, .56, a + d*.24), dir = hi.clone().sub(lo), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
        const put = (r, len, k, mat) => { const m = add(new THREE.CylinderGeometry(r, r, len, 14), mat); m.position.copy(lo).addScaledVector(dir, k); m.quaternion.copy(turn); };
        put(.02, dir.length(), .5, nickel); put(.042, dir.length() * .56, .66, shock); put(.05, .025, .38, nickel);
      }
      tube(add, orange, [[s*.42,MONSTER_Y-.05,a],[s*.31,.12,a + (n ? -.46 : .46)]], .022);
    }
  });
}

// 큰 바퀴: 반지름 0.36 기준으로 만들고 부르는 쪽에서 키운다
export function monsterWheel(add, rubber, side, g, grip, { rim = orange, dish: plate = dishMat, hub = orange } = {}) {
  const profile = [[.205,-.085],[.235,-.112],[.29,-.122],[.332,-.108],[.348,-.07],[.35,0],[.348,.07],[.332,.108],[.29,.122],[.235,.112],[.205,.085]].map(p => new THREE.Vector2(...p));
  add(new THREE.LatheGeometry(profile, 56).rotateZ(Math.PI / 2), rubber, 0, 0, 0, g);
  const N = 22, lugs = [];
  for (let i = 0; i < N * 2; i++) { // 엇갈린 큰 빗살 돌기가 어깨까지 내려온다
    const s = i % 2 ? 1 : -1, turn = i / (N * 2) * Math.PI * 2, tall = grip ? .046 : .034;
    lugs.push(new THREE.BoxGeometry(.125, tall, .032).rotateY(s * .5).translate(s * .056, .353, 0).rotateX(turn), new THREE.BoxGeometry(.02, .07, .03).translate(s * .112, .318, s * .02).rotateX(turn + s * -.075));
  }
  add(mergeGeometries(lugs), rubber, 0, 0, 0, g);
  // 주황 테두리, 오목한 은빛 접시, 볼트
  add(mergeGeometries([new THREE.TorusGeometry(.207, .017, 10, 48).rotateY(Math.PI / 2).translate(side * .098, 0, 0), new THREE.TorusGeometry(.15, .008, 8, 40).rotateY(Math.PI / 2).translate(side * .062, 0, 0)]), rim, 0, 0, 0, g);
  add(new THREE.CylinderGeometry(.058, .07, .07, 24).rotateZ(-side * Math.PI / 2), hub, side * .055, 0, 0, g);
  const dish = [[.001,.02],[.07,.022],[.14,.05],[.165,.062],[.203,.10]].map(p => new THREE.Vector2(...p));
  add(new THREE.LatheGeometry(side > 0 ? dish : dish.map(p => new THREE.Vector2(p.x, -p.y)), 40).rotateZ(-Math.PI / 2), plate, 0, 0, 0, g);
  const bolts = []; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; bolts.push(new THREE.CylinderGeometry(.011, .011, .03, 6).rotateZ(Math.PI / 2).translate(side * .045, Math.cos(a) * .105, Math.sin(a) * .105)); }
  add(mergeGeometries(bolts), trim, 0, 0, 0, g);
}
const dishMat = new THREE.MeshPhysicalMaterial({ color: 0xb9c0c4, roughness: .3, metalness: .75, side: THREE.DoubleSide });

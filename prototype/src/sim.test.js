import { GEARS, coast, notch, stickInput, wheelInput } from './stick.js';
import { CARGO_R, CARGO_NAME, STAGES } from './stages.js';
import assert from 'node:assert';
import { downhillHint, waterSpotHint, lowWaterHint, stageHint, plotHint } from './hints.js';
import { createSim, autopilot, TUNE } from './sim.js';
import { createAdapt, PHONE, pickTier, stepDown, tierOf } from './adapt.js';
import { newSave, load, nextStage, pickCar, buyOption, specOf, reward, record, lockedBy, isOpen, starsOf, carFor, STAGE_RATE, CARS } from './garage.js';
import { height, moverAt, surfaceAt, pathX, pathYaw, setStage, inCanal, STAGE, WATER_Y, passGrade, downhillAt, partsAt, jumpAt, leveeOff, bridgeSway, fogAt, bypassX, bypassDist, dropAt, pools } from './track.js';
const DT = 1 / 120;
// 오래 걸리는 묶음만 나눠 돌릴 때: node src/sim.test.js rough | car0 ~ car10 | trail21 ~ trail35 | rest. 인자가 없으면 전부 검사한다
const part = process.argv[2], want = name => !part || part === name;
const run = (sim, input, sec, until = () => false) => { for (let t = 0; t < sec && !until(); t += DT) sim.step(input(sim), DT); };

// 웅덩이는 길 위에서 실제로 잠기고, 길 양옆은 물보다 높다
assert.equal(surfaceAt(pathX(68), -68), 'water');
for (let s = 54; s <= 84; s++) for (const o of [-12, 12]) assert(height(pathX(s) + o, -s) > WATER_Y, `물이 새는 곳 s=${s}`);

// 얌전하게 몰면 짐을 거의 지키며 완주한다
const calm = createSim();
run(calm, m => autopilot(m, 6), 90, () => calm.phase === 'arrive');
console.log(`보통 주행: ${calm.time.toFixed(1)}s, 화물 ${calm.kept()}/5, 증기 ${calm.steam.toFixed(0)}`);
assert.equal(calm.phase, 'arrive'); assert(calm.kept() >= 4);

// 거칠게 몰면 짐을 잃는다
const wild = createSim(); let t = 0;
run(wild, m => ({ ...autopilot(m, 99), steer: autopilot(m, 99).steer + Math.sin((t += DT) * 5) }), 90, () => wild.phase === 'arrive');
console.log(`거친 주행: ${wild.time.toFixed(1)}s, 화물 ${wild.kept()}/5, 증기 ${wild.steam.toFixed(0)}`);
assert.equal(wild.phase, 'arrive'); assert(wild.kept() < calm.kept());

// 증기 0에서도 진흙 오르막을 저속 기어로 넘는다
const empty = createSim(); empty.place(86); empty.steam = 0;
run(empty, m => ({ ...autopilot(m), throttle: 1, brake: false, low: true }), 90, () => -empty.z > 118);
assert(-empty.z > 118, `증기 0에서 막힘 s=${-empty.z}`);

// 진흙에서는 저속 기어가 고속 기어보다 힘이 좋다
const climb = low => { const m = createSim(); m.place(92); run(m, q => ({ ...autopilot(q), throttle: 1, brake: false, low }), 3); return -m.z; };
assert(climb(true) > climb(false));

// 물에서 채우는 것이 맨땅보다 빠르다
const fill = s => { const m = createSim(); m.place(s); m.steam = 10; run(m, () => ({ throttle: 0, steer: 0, brake: true }), 1); return m.steam; };
assert(fill(68) > fill(10) + 15);

// 증기가 떨어지면 최고 속도가 줄고, 언 웅덩이는 눈을 녹이는 것이라 맨땅과 같은 속도로 찬다
const dist = steam => { const m = createSim(); run(m, q => { q.steam = steam; return { ...autopilot(q, 99), throttle: 1, brake: false }; }, 10); return -m.z; };
assert(dist(0) < dist(100) * 0.6, `빈 증기 ${dist(0)} ${dist(100)}`);
setStage(8); assert.equal(surfaceAt(pathX(75), -75), 'frozen'); assert(Math.abs(fill(75) - fill(10)) < 0.01); setStage(0);

// 작은 웅덩이: 어디서든 물로 채워지고, 물과 물 사이가 너무 멀지 않다
for (let i = 0; i < 8; i++) { setStage(i); let last = (STAGE.pond[1] + STAGE.pond[2]) / 2;
  for (const p of STAGE.puddles) { assert.equal(surfaceAt(pathX(p), -p), 'water', `${i + 1}단계 웅덩이 ${p}`); assert(p - last <= 80, `${i + 1}단계 물 간격 ${p - last}`); last = p; }
  assert(STAGE.goal - last <= 90, `${i + 1}단계 마지막 구간 ${STAGE.goal - last}`); }
setStage(0);

// 2단계: 다리를 조심히 건너면 한 번도 빠지지 않고 완주한다
setStage(1);
for (const c of STAGE.canals) { const s = (c.a + c.b) / 2; assert.equal(surfaceAt(pathX(s), -s), 'wood'); assert(inCanal(pathX(s) + c.half + 0.6, -s)); }
const two = createSim();
run(two, m => autopilot(m, 5.5), 120, () => two.phase === 'arrive');
console.log(`2단계: ${two.time.toFixed(1)}s, 화물 ${two.kept()}/${two.cargo.length}, 빠짐 ${two.falls}, 증기 ${two.steam.toFixed(0)}`);
assert.equal(two.phase, 'arrive'); assert.equal(two.falls, 0); assert(two.kept() >= 3);

// 다리 밖으로 벗어나면 빠지고, 다리 앞 체크포인트에서 다시 시작한다
const off = createSim(); off.place(30);
run(off, m => ({ throttle: 1, steer: -m.z > 35 ? -0.5 : autopilot(m).steer }), 12, () => off.falls > 0);
assert.equal(off.falls, 1); assert(Math.abs(-off.z - 28) < 0.1);
// 3단계: 조심히 몰면 빠지지 않고 완주한다
setStage(2);
for (let s = 56; s <= 87; s++) for (const o of [-12, 12]) assert(height(pathX(s) + o, -s) > WATER_Y, `3단계 물이 새는 곳 s=${s}`);
const three = createSim();
run(three, m => autopilot(m, 5.5), 150, () => three.phase === 'arrive');
console.log(`3단계: ${three.time.toFixed(1)}s, 화물 ${three.kept()}/${three.cargo.length}, 빠짐 ${three.falls}, 증기 ${three.steam.toFixed(0)}`);
assert.equal(three.phase, 'arrive'); assert.equal(three.falls, 0); assert(three.kept() >= 3);
// 시작 차(꼬마 픽업)는 첫 네 코스를 완주한다
const save = newSave();
for (const i of [0, 1, 2, 3]) {
  setStage(i); const m = createSim(specOf(save));
  run(m, q => autopilot(q, 5.5), 180, () => m.phase === 'arrive');
  console.log(`꼬마 픽업 ${i + 1}단계: ${m.time.toFixed(1)}s, 화물 ${m.kept()}/${m.cargo.length}, 빠짐 ${m.falls}, 증기 ${m.steam.toFixed(0)}`);
  assert.equal(m.phase, 'arrive'); assert.equal(m.falls, 0); assert(m.kept() >= 3);
}
// 꼬마 픽업은 진흙 오르막에서 저속 기어가 아니면 뒤로 미끄러진다 (진흙 타이어를 달아도)
for (const i of [0, 1, 2, 3]) for (const opts of [[], ['tires']]) {
  setStage(i); const start = STAGE.climb[0] + 8;
  const go = low => { const m = createSim(specOf({ ...newSave(), opts: { cub: opts } })); m.place(start); run(m, q => ({ ...autopilot(q), throttle: 1, brake: false, low }), 4); return -m.z - start; };
  assert(go(false) < 0.5, `${i + 1}단계 고속 ${go(false)}`); assert(go(true) > 4, `${i + 1}단계 저속 ${go(true)}`);
  // 아래에서 탄력을 받아 와도 고속 기어로는 꼭대기에 못 간다
  const run_up = createSim(specOf({ ...newSave(), opts: { cub: opts } })); run_up.place(STAGE.climb[0] - 12); let far = 0;
  run(run_up, q => { far = Math.max(far, -q.z); return { ...autopilot(q), throttle: 1, brake: false, low: false }; }, 40);
  assert(far < STAGE.climb[1] - 5, `${i + 1}단계 고속으로 ${far}까지 올라감`);
}
// 기존 웅덩이는 길 양옆으로 새지 않고 장애물과 체크포인트는 떨어져 있다.
for (let i = 3; i < 9; i++) {
  setStage(i);
  for (const s of STAGE.checkpoints) assert((STAGE.movers ?? []).every(o => Math.abs(o.s - s) > 3), `체크포인트 ${s} 위에 장애물`);
  for (let s = STAGE.pond[0] - 4; s <= STAGE.pond[3] + 4; s++) for (const o of [-12, 12]) assert(height(pathX(s) + o, -s) > WATER_Y, `${i + 1}단계 물이 새는 곳 s=${s}`);
}
// 3단계 돌길: 가운데로 곧장 가면 줄마다 부딪히고, 빈 쪽으로 가면 안 부딪힌다. 막힌 쪽 가장자리로도 못 지나간다
for (const n of [2, 3]) { setStage(n);
for (const o of STAGE.movers) {
  const pass = side => { const m = createSim(); m.place(o.s - 3); m.x += Math.cos(m.yaw) * side; m.z -= Math.sin(m.yaw) * side; m.vx = -Math.sin(m.yaw) * 5; m.vz = -Math.cos(m.yaw) * 5; run(m, () => ({ throttle: 1, steer: 0 }), 0.8); return m.hits; };
  assert(pass(0) > 0 && pass(-o.open * 3) > 0 && pass(-o.open * 5) > 0, `돌 줄 ${o.s}을 그냥 지나감`); assert.equal(pass(o.open * 2.4), 0, `돌 줄 ${o.s} 빈 쪽이 막힘`);
  for (const s of STAGE.checkpoints) assert(Math.abs(o.s - s) > 3);
}
for (const car of ['cub', 'mini', 'classic']) { const m = createSim(specOf({ ...newSave(), car })); run(m, q => autopilot(q, 5.5), 150, () => m.phase !== 'drive'); console.log(`${car} ${n + 1}단계 돌길: ${m.time.toFixed(1)}s/${STAGE.limit}, 화물 ${m.kept()}/${m.cargo.length}, 빠짐 ${m.falls}, 부딪힘 ${m.hits}`); assert.equal(m.phase, 'arrive'); assert.equal(m.hits, 0); assert(m.time < STAGE.limit && m.kept() >= 4); } }
// 장애물에 부딪히면 밀려나고, 빙판은 맨땅보다 훨씬 늦게 멈춘다
setStage(5); { const o = STAGE.movers[0], m = createSim(); m.place(o.s - 4); m.time = (0.25 - o.p + 1) % 1 * o.t; run(m, () => ({ throttle: 1, steer: 0 }), 2); assert(m.hits >= 1, '달팽이를 뚫고 지나감'); }
// 다람쥐가 쉬는 동안에는 도토리와 몸 둘 다 막지만 빈 쪽으로는 지나갈 수 있다
setStage(7); { const o = STAGE.movers[0], pass = side => { const m = createSim(); m.place(o.s - 3); m.x = pathX(o.s - 3) + side; m.time = (0.43 - o.p) * o.t; run(m, () => ({ throttle: 1, steer: 0 }), 1.3); return m.hits; }; assert(pass(o.stop) > 0 && pass(o.stop - 1.25) > 0, '다람쥐를 뚫고 지나감'); assert.equal(pass(1.6), 0); }
setStage(8); { const stop = s => { const m = createSim(); m.place(s); m.vz = -5; run(m, () => ({ throttle: 0, steer: 0, brake: true }), 1.5); return -m.z - s; }; assert.equal(surfaceAt(pathX(45), -45), 'ice'); assert(stop(40) > stop(4) * 2.5);
  // 언 웅덩이: 물에 잠기지 않고, 맨 빙판보다도 더 미끄럽고, 증기가 없어도 빠져나온다
  assert.equal(surfaceAt(pathX(75), -75), 'frozen'); assert.equal(height(pathX(75), -75), WATER_Y); assert(stop(71) > stop(40));
  for (const s of [66, 75, 82]) { const m = createSim(specOf(newSave())); m.place(s); m.steam = 0; run(m, q => ({ ...autopilot(q), throttle: 1, brake: false, low: true }), 40, () => -m.z > 92); assert(-m.z > 92, `언 웅덩이에 갇힘 ${s}`); }
  const c = STAGE.canals[0], mid = (c.a + c.b) / 2; assert(inCanal(pathX(mid) + c.half + 0.6, -mid)); // 도랑은 얼어도 빠진 것으로 친다
  // 눈덩이: 양쪽 언덕을 오가고, 언덕 끝에서 느리고 길 가운데에서 빠르다
  for (const o of STAGE.movers) { const q = Array.from({ length: 401 }, (_, i) => moverAt(o, o.t * i / 400).side), v = q.slice(1).map((x, i) => [Math.abs(x - q[i]) / o.t * 400, Math.abs(x)]); assert(Math.min(...q) < -5.5 && Math.max(...q) > 5.5 && Math.abs(q[0] - q[400]) < 0.01); const mean = f => { const l = v.filter(([, x]) => f(x)); return l.reduce((a, [b]) => a + b, 0) / l.length; }; assert(mean(x => x < 2) > mean(x => x > 6) * 1.8); assert(Math.max(...v.map(([a]) => a)) < 7); } }
// 울퉁불퉁한 길: 4코스부터 있고, 천천히 가면 짐이 남고 막 달리면 튀어 떨어진다. 1~3코스는 막 달려도 예전처럼 안 떨어진다
if (want('rough')) { const NAMES = Object.keys(CARGO_R), used = new Set(); let slow = 0, fast = 0;
  for (let i = 0; i < 9; i++) { setStage(i); assert.equal(!!STAGE.rough, i > 2); STAGE.cargo.forEach(([k]) => { assert(NAMES.includes(k) && CARGO_NAME[k], k); used.add(k); });
    for (const [a, b] of STAGE.rough ?? []) { for (const o of STAGE.movers ?? []) assert(o.s < a - 0.5 || o.s > b + 0.5, `${i + 1}단계 요철과 장애물이 겹침 ${o.s}`); for (const c of STAGE.canals) assert(b <= c.a - 4 || a >= c.b + 1, `${i + 1}단계 요철과 다리가 겹침 ${a}`); }
    const limit = STAGE.limit; STAGE.limit = 900; // 여기서는 짐만 본다
    const lose = (v, careful) => { let n = 0; for (const dx of [-0.3, 0.3]) for (const w of [0, 0.7]) { const m = createSim(specOf({ ...newSave(), car: 'classic' })); m.x += dx; run(m, q => autopilot(q, v + w, careful), 175, () => m.phase !== 'drive'); n += (m.cargo.length - m.kept()) / 4; } return n; };
    const s = lose(4.8, true), f = lose(7.6, false); STAGE.limit = limit; console.log(`${i + 1}단계 흘린 짐: 천천히 ${s.toFixed(1)}, 막 달리면 ${f.toFixed(1)} / ${STAGE.cargo.length}`); if (i < 3) assert(s === 0 && f === 0); else { slow += s; fast += f; } }
  assert.equal(used.size, 12); assert(fast > slow + 2, `요철 효과 없음 ${slow} ${fast}`); }
// 제한 시간이 지나거나 짐을 모두 흘리면 실패하고, reset하면 처음부터 다시 한다
// 조이스틱: 가운데는 중립, 옆으로 끝까지 꺾어도 전진하고, 아래로 확실히 당겨야 후진한다
for (const [x, y, steer, go] of [[3, -5, 0, 0], [0, -40, 0, 1], [6, -40, 0, 1], [64, 0, 1, 1], [-68, 15, -1, 1], [0, 20, 0, 0], [5, 45, 0, -1]]) assert.deepEqual([stickInput(x, y).steer + 0, stickInput(x, y).go], [steer, go]);
// 기어 조작: 핸들은 살짝 밀면 조이스틱의 절반도 안 꺾이고 끝까지 밀면 다 꺾인다. 레버는 경계에서 떨지 않는다
assert.equal(wheelInput(3) + 0, 0); assert(wheelInput(20) > 0 && wheelInput(20) < 0.2); assert(stickInput(20, 0).steer > 0.05 && stickInput(20, 0).steer < 0.15 && stickInput(40, 0).steer < 0.5); // 조금 밀면 살짝만 꺾인다
// 레버에서 손을 떼면 동력도 제동도 없이 구르고, 멈춤은 남는다
assert.deepEqual([0, 1, 2, 3].map(i => [coast(i).go, coast(i).brake]), [[0, false], [0, false], [0, true], [0, false]]);
 assert.deepEqual([wheelInput(60), wheelInput(-90)], [1, -1]);
assert.deepEqual([0.1, 0.4, 0.6, 0.9, -1, 2].map(f => notch(f)), [0, 1, 2, 3, 0, 3]); assert.deepEqual([notch(0.27, 0), notch(0.3, 0)], [0, 1]); assert.deepEqual(GEARS.map(g => [g.go, g.low, g.brake]), [[1, false, false], [1, true, false], [0, false, true], [-1, false, false]]);
setStage(0); const late = createSim(); late.time = STAGE.limit; late.step({ throttle: 0, steer: 0 }, DT); assert.equal(late.phase, 'fail');
late.reset(); assert.equal(late.phase, 'drive'); late.cargo.forEach(c => { c.state = 'lost'; }); late.step({ throttle: 0, steer: 0 }, DT); assert.equal(late.phase, 'fail');
// 달팽이와 부딪히면 어느 달팽이인지 남아 그 달팽이만 움츠리고, 다시 시작하면 지워진다
{ setStage(5); const m = createSim(), o = STAGE.movers.find(q => q.kind === 'snail'); m.place(o.s); m.x = moverAt(o, m.time).x + 0.3; m.step({ throttle: 0, steer: 0 }, DT); assert(m.bumped?.o === o && m.hits === 1); m.reset(); assert.equal(m.bumped, null); setStage(0); }
// 지갑: 돈이 모자라면 못 사고, 사면 한 번만 빠진다
assert.equal(reward(2, 5, 5), 1050); assert.equal(reward(19, 5, 5), 7000);
assert(!pickCar(save, 'classic') && !buyOption(save, 'rails'));
save.money = CARS.classic.price + 1000;
assert(buyOption(save, 'rails') && !buyOption(save, 'rails') && specOf(save).wall > 0.45);
assert(!pickCar(save, 'classic') && lockedBy(save, 'classic') === 'mini'); // 앞 차부터
save.cars.push('mini');
assert(pickCar(save, 'classic') && save.money === 600 && specOf(save).wall === 0.4);
assert(pickCar(save, 'cub') && save.money === 600);
assert.deepEqual(load({ getItem: () => '{깨짐' }), newSave());
// 예전 저장(기록 칸 없음)도 돈과 차를 그대로 이어 쓴다
const old = load({ getItem: () => JSON.stringify({ money: 700, car: 'mini', cars: ['cub', 'mini'], opts: { cub: ['rails'], mini: [], classic: [] } }) });
assert(old.money === 700 && old.car === 'mini' && old.opts.cub[0] === 'rails'); assert.deepEqual(old.best, {});
assert(!buyOption(old, 'paint', 'classic') && buyOption(old, 'paint', 'cub') && old.opts.mini.length === 0);
// 8코스가 끼어들기 전 저장의 첫눈 기록은 9코스로 한 번만 옮긴다
const snow = { stars: 3, time: 90 }, up = load({ getItem: () => JSON.stringify({ ...newSave(), v: undefined, best: { 0: snow, 7: snow } }) });
assert.deepEqual(up.best, { 0: snow, 8: snow }); up.best[7] = snow; assert.deepEqual(load({ getItem: () => JSON.stringify(up) }).best, { 0: snow, 7: snow, 8: snow });
// 기록: 별이 먼저, 별이 같으면 빠른 쪽
assert(!record(old, 0, 0, 5, 9) && record(old, 0, 4, 5, 50) && !record(old, 0, 4, 5, 60) && record(old, 0, 5, 5, 70) && !record(old, 0, 4, 5, 20));
assert.deepEqual(old.best[0], { stars: 3, time: 70 });
// 해상도 자동 조절: 30fps 고정 기기는 원래 해상도로 돌아오고, 픽셀이 병목이면 낮춘 채 둔다
let ratio = 2; const capped = createAdapt(() => ratio, r => { ratio = r; });
for (let i = 0; i < 200; i++) capped(30, false);
assert.equal(ratio, 2);
ratio = 2; const hand = createAdapt(() => ratio, r => { ratio = r; }, PHONE); for (let i = 0; i < 6; i++) hand(30); assert.equal(ratio, 2, '휴대폰: 막 열었을 때는 기다린다'); hand(60); for (let i = 0; i < 3; i++) hand(52); assert.equal(ratio, 1.7, '휴대폰: 60프레임이 깨지면 바로 조금 낮춘다');
let light = 0; ratio = 1.1; const aged = createAdapt(() => ratio, r => { ratio = r; }, PHONE, () => { light++; }); for (let i = 0; i < 9; i++) aged(55); assert.equal(light, 0, '50을 넘으면 느린 폰으로 보지 않는다'); for (let i = 0; i < 9; i++) aged(35); assert(light > 0, '끝까지 낮춰도 느리면 느린 폰이다');
for (const [fps, down] of [[24, 1], [30, 0]]) { light = 0; ratio = 2; const flat = createAdapt(() => ratio, r => { ratio = r; }, undefined, () => { light++; }); for (let i = 0; i < 200; i++) flat(fps); assert.deepEqual([light, ratio], [down, 2], '해상도를 낮춰도 그대로면 되돌리고 화질을 낮춘다. 절전 30fps는 그대로 둔다'); }
const ANGLE = n => `ANGLE (${n} Direct3D11 vs_5_0 ps_5_0, D3D11)`;
for (const [name, tier, phone] of [['Mali-G76', 'low', 1], ['Mali-G57 MC2', 'low', 1], ['Mali-T880', 'low', 1], ['Adreno (TM) 540', 'low', 1], ['Adreno (TM) 830', 'mid', 1], ['Mali-G78', 'mid', 1], ['Mali-G715', 'mid', 1], ['Apple GPU', 'mid', 1], ['ANGLE (Samsung Xclipse 940)', 'mid', 1], ['', 'mid', 1],
  [ANGLE('NVIDIA, NVIDIA GeForce RTX 3070 Ti (0x00002482)'), 'high'], [ANGLE('Intel, Intel(R) UHD Graphics 630 (0x00003E92)'), 'low'], [ANGLE('Intel, Intel(R) HD Graphics 520 (0x00001916)'), 'low'], [ANGLE('Intel, Intel(R) Iris(R) Plus Graphics (0x00008A52)'), 'low'], [ANGLE('Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49)'), 'mid'], [ANGLE('Intel, Intel(R) Arc(TM) Graphics (0x00007D55)'), 'mid'], [ANGLE('Intel, Intel(R) Arc(TM) 140V GPU (16GB) (0x000064A0)'), 'mid'], [ANGLE('Intel, Intel(R) Arc(TM) A770 Graphics (0x000056A0)'), 'high'], [ANGLE('Intel, Intel(R) Arc(TM) B580 Graphics (0x0000E20B)'), 'high'],
  [ANGLE('AMD, AMD Radeon(TM) Graphics (0x00001638)'), 'mid'], [ANGLE('AMD, AMD Radeon 780M Graphics (0x000015BF)'), 'mid'], [ANGLE('AMD, AMD Radeon(TM) Vega 8 Graphics (0x000015D8)'), 'mid'], [ANGLE('AMD, AMD Radeon RX 7600 (0x00007480)'), 'high'], ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', 'mid'], ['ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Max, Unspecified Version)', 'high'], ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))', 'low'], ['', 'high']]) assert.equal(tierOf(name, !!phone), tier, name);
{ const box = {}, store = { getItem: k => box[k] ?? null, setItem: (k, v) => { box[k] = v; } }, pick = (q, phone, name, now) => pickTier(q, phone, () => name, store, now);
  assert.equal(pick(null, false, 'NVIDIA', 1), 'high'); stepDown('high', store, 1); assert.equal(pick(null, false, 'NVIDIA', 2), 'mid', '느렸던 PC는 한 단계 낮춘다'); assert.equal(pick('high', false, 'NVIDIA', 2), 'high', '직접 고르면 따른다'); assert.equal(pick('high', true, 'Mali-G76', 2), 'mid');
  assert.equal(pick(null, false, 'Intel UHD', 2), 'low', '기억이 더 높은 화질로 올리지는 않는다'); stepDown('mid', store, 1); assert.equal(pick(null, true, '', 2), 'low'); assert.equal(pick(null, false, 'NVIDIA', 7e8), 'high', '일주일 뒤에는 다시 살핀다'); box['kkulsong-light'] = '1'; assert.equal(pick(null, true, '', 2), 'mid'); }
ratio = 2; const bound = createAdapt(() => ratio, r => { ratio = r; });
for (let i = 0; i < 200; i++) bound(60 / (ratio * ratio), false);
assert(ratio < 1.3);
// 코스는 앞 코스에서 별을 받아야 열린다
{ const p = newSave(); assert(isOpen(p, 0) && !isOpen(p, 1)); record(p, 0, 1, 5, 80); assert(isOpen(p, 1) && !isOpen(p, 2));
  assert.equal(nextStage(newSave(), 20), 0); assert.equal(nextStage(p, 20), 1); assert.equal(nextStage(p, 1), 0); } // 처음 열리는 코스는 아직 못 깬 첫 코스
// 모든 차의 순정 및 풀튜닝 완주 범위와 도움닫기 한계를 실제 물리로 검사한다.
const ids = Object.keys(CARS), parts = ['rails', 'boiler', 'tires', 'springs'];
const tuning = (car, opts = []) => specOf({ ...newSave(), car, opts: { [car]: opts } });
for (const [k, car] of ids.entries()) if (want(`car${k}`)) for (const tuned of [false, true]) {
  const spec = tuning(car, tuned ? parts : []), last = k > 7 ? STAGES.length : 4 * (k + 1) + (tuned && k < 7 ? 2 : 0); // 33코스부터는 풀튜닝한 8번 차도 못 넘는다
  for (let i = 0; i < Math.min(last, STAGES.length); i++) {
    setStage(i);
    // 빠르게 달리면 제한 시간 안에 도착한다. 짐을 다 흘려 멈춘 경우에는 속도를 조금 바꿔 한 번 더 달린다
    const quick = [8, 8.5].some(v => { const q = createSim(spec); run(q, w => autopilot(w, v), STAGE.limit + 1, () => q.phase !== 'drive'); return q.phase === 'arrive'; });
    assert(quick, `${car} ${tuned ? '풀튜닝' : '순정'} ${i + 1}코스 제한 시간 ${STAGE.limit}`);
    // 천천히 달리면 시간은 넘겨도 짐을 지킨다
    const m = createSim(spec), limit = STAGE.limit; STAGE.limit = 900;
    run(m, q => autopilot(q, 5.5), 900, () => m.phase !== 'drive'); STAGE.limit = limit;
    assert.equal(m.phase, 'arrive', `${car} ${tuned ? '풀튜닝' : '순정'} ${i + 1}코스 ${(-m.z).toFixed(1)}`);
    if (i >= 14) assert(starsOf(m.kept(), m.cargo.length) >= 2, `${car} ${i + 1}코스 안전 주행 화물 ${m.kept()}`);
  }
  if (last >= STAGES.length) continue;
  setStage(last);
  const { a, b, grade } = STAGE.pass;
  assert.equal(passGrade((a + b) / 2), grade);
  const mid = (a + b) / 2;
  for (const offset of [-9, -4, 0, 4, 9]) {
    const actual = (height(pathX(mid) + offset, -mid - 1) - height(pathX(mid) + offset, -mid + 1)) / 2;
    assert(Math.abs(actual - grade) < 1e-8, `우회 가능한 경사 ${last + 1}코스`);
  }
  const standing = createSim(spec);
  run(standing, m => autopilot(m), 2);
  assert(-standing.z > 2, '출발을 막음');
  for (const gear of ['high', 'low', 'shift']) {
    const m = createSim(spec);
    const start = a - 2;
    m.place(start);
    m.vz = -(gear === 'low' ? TUNE.topLow : TUNE.topHigh) * spec.top;
    let far = start;
    run(m, q => {
      far = Math.max(far, -q.z);
      q.steam = 100;
      return { throttle: 1, steer: autopilot(q).steer, low: gear === 'low' || (gear === 'shift' && -q.z >= a), brake: false };
    }, 35);
    assert.equal(m.phase, 'drive', '고개 차단을 시간 제한이나 화물 낙하에 의존함');
    assert(far < b - 4, `${car} ${tuned ? '풀튜닝' : '순정'} ${last + 1}코스 ${gear} 도움닫기 ${far.toFixed(1)}`);
  }
}

// 첫 통과에서 별 세 개를 모으면 해당 시점의 다음 차량을 살 수 있다.
assert.equal(STAGE_RATE.length, STAGES.length);
const wallet = newSave();
for (let i = 0; i < STAGES.length; i++) {
  setStage(i); assert(STAGE.limit >= 60);
  const all = STAGE.cargo.length;
  assert(record(wallet, i, all, all, 90));
  wallet.money += reward(i, all, all);
  if ((i + 1) % 4 === 0 && ids[(i + 1) / 4]) assert(pickCar(wallet, ids[(i + 1) / 4]), `${i + 1}코스 보상으로 다음 차 구입 불가`);
}
for (let i = 9; i < 14; i++) {
  setStage(i);
  for (const f of STAGE.forks) {
    const s = (f.a + f.b) / 2;
    assert.equal(surfaceAt(pathX(s) + f.water * 3.1, -s), 'water');
    assert.equal(surfaceAt(pathX(s) - f.water * 3.1, -s), 'mud');
  }
}

const distances = [506, 557, 614, 676, 744, 819];
const hazards = [['gate'], ['duck'], ['log'], ['sway'], ['fog'], ['gate', 'duck', 'log', 'sway', 'fog']];
let prev = 460;
for (let i = 14; i < 20; i++) {
  setStage(i);
  assert(STAGE.goal >= distances[i - 14] && STAGE.goal * 10 >= prev * 11);
  prev = STAGE.goal;
  assert.equal(STAGE.minimap, true);
  // 뒤쪽에도 물웅덩이와 진창이 고르게 있고, 웅덩이는 실제로 물이다
  let water = 77; for (const p of STAGE.puddles) { assert.equal(surfaceAt(pathX(p), -p), 'water', `${i + 1}코스 웅덩이 ${p}`); assert(p - water <= 130, `${i + 1}코스 물 간격 ${p - water}`); water = p; }
  assert(STAGE.goal - water <= 130 && STAGE.bogs.length >= 2, `${i + 1}코스 마지막 물 ${water}`);
  for (const [a, b] of STAGE.bogs) assert.equal(surfaceAt(pathX((a + b) / 2), -(a + b) / 2), 'bog');
  assert(STAGE.hills.length >= 2);
  const found = STAGE.farmMovers.map(o => o.kind);
  if (STAGE.canals.some(c => c.sway)) found.push('sway');
  if (STAGE.fogZones.length) found.push('fog');
  assert.deepEqual(found, hazards[i - 14]);
  for (const s of STAGE.checkpoints) {
    assert(STAGE.farmMovers.every(o => Math.abs(s - o.s) > 7));
    assert(STAGE.canals.every(c => s < c.a || s > c.b));
    assert(STAGE.fogZones.every(([a, b]) => s < a || s > b));
  }
  for (const [a, b, c, d] of STAGE.hills) {
    assert(height(pathX(b), -b) > height(pathX(a), -a) + 4);
    assert(height(pathX(c), -c) > height(pathX(d), -d) + 4);
  }
  const [, , start, end] = STAGE.hills[0], car = ids[i >> 2];
  assert(downhillAt((start + end) / 2));
  const descend = low => {
    const m = createSim(tuning(car));
    m.place(start - 8);
    run(m, q => ({ throttle: 1, steer: autopilot(q).steer, low, brake: false }), 20, () => -m.z > end + 2 || m.phase !== 'drive');
    return m;
  };
  const rush = descend(false), slow = descend(true);
  assert(rush.cargo.length - rush.kept() >= 2, `${i + 1}코스 내리막 전력 질주 화물 ${rush.kept()}`);
  assert(-slow.z > end + 2 && starsOf(slow.kept(), slow.cargo.length) >= 2, `${i + 1}코스 내리막 저속 기어 화물 ${slow.kept()}`);
}
setStage(14);
{
  const gate = STAGE.farmMovers[0];
  assert(partsAt(gate, 0).every(p => p.k === 1));
  assert(partsAt(gate, gate.t / 2).some(p => p.side === 0 && p.k === 0));
}
setStage(15);
{
  const duck = STAGE.farmMovers[0], row = partsAt(duck, duck.t / 2);
  assert.equal(row.length, 4);
  assert(row.every((p, n) => !n || p.side < row[n - 1].side));
}
setStage(16);
{
  const log = STAGE.farmMovers[0];
  assert(partsAt(log, log.t / 4)[0].side < 0 && partsAt(log, 3 * log.t / 4)[0].side > 0);
}
setStage(17);
{
  const { a, b } = STAGE.canals[0], s = (a + b) / 2;
  assert(bridgeSway(s, 0.4) > 0 && bridgeSway(s, 1.3) < 0);
}
setStage(18);
{
  const [a, b] = STAGE.fogZones[0];
  assert.equal(fogAt((a + b) / 2), 1);
  assert.equal(fogAt(a - 6), 0);
}
// 물 안내: 첫 코스들은 미리 알려 주고, 웅덩이 안에서는 누르는 법, 부족하면 경고, 가득하면 조용하다
setStage(0);
{ const m = createSim(), at = (s, steam) => { m.place(s); m.steam = steam; m.surface = surfaceAt(m.x, m.z); return m; };
  assert.match(waterSpotHint(at(52, 80), true, true), /물웅덩이/); assert.equal(waterSpotHint(at(52, 80), true, false), '');
  assert.match(waterSpotHint(at(68, 40), true, false), /물방울 버튼/); assert.match(waterSpotHint(at(68, 40), false, false), /Space/); assert.match(waterSpotHint(at(68, 40), 'lever', false), /레버를 멈춤/);
  assert.equal(waterSpotHint(at(68, 100), true, true), ''); assert.match(lowWaterHint(at(100, 20), true), /부족/); assert.equal(lowWaterHint(at(100, 80), true), ''); }
setStage(8); { const m = createSim(); m.steam = 5; assert.match(lowWaterHint(m, true), /눈/); }
// 내리막: 코스마다 28 유닛 앞에서 미리 알리고, 빠르면 줄이라고 한다. 평지에서는 조용하다
for (let i = 14; i < 20; i++) { setStage(i); for (const [, , a, b] of STAGE.hills) { const m = createSim(), say = (s, v) => { m.place(s); m.speed = v; return downhillHint(m, true); };
  assert.match(say(a - 27, 7), /곧 급한 내리막/); assert.match(say(a + 5, 7), /너무 빨라요/); assert.doesNotMatch(say(a + 5, 3), /너무/); assert.equal(say(b + 2, 7), ''); } }
// 고개 안내: 튜닝으로 되면 부품을, 안 되면 넘을 수 있는 차를 추천한다
{ const say = i => { setStage(i); const m = createSim(); m.place(90); return stageHint(m, newSave()); };
  assert.match(say(4), /큰 물통/); assert.match(say(6), /귤색/); assert.match(say(19), /은빛/); }
// 21코스부터: 바위 지름길, 채소밭, 홍시
for (let i = 20; i < STAGES.length; i++) {
  setStage(i); const dry = i < 28 ? 165 : 180;
  for (const p of STAGE.puddles) assert.equal(surfaceAt(pathX(p), -p), 'water', `${i + 1}코스 웅덩이 ${p}`);
  let water = 77; for (const { s: p } of pools().sort((a, b) => a.s - b.s)) { assert(p - water <= dry, `${i + 1}코스 물 간격 ${p - water}`); water = p; }
  setStage(i - 1); const before = STAGE.goal; setStage(i); if (i < 28) assert(STAGE.goal * 100 >= before * 105, `${i + 1}코스가 앞 코스보다 5% 길지 않다`); else assert(Math.abs(STAGE.goal / before - 1) < 0.03, `${i + 1}코스 길이가 앞 코스와 다르다`); // 29코스부터는 길이 대신 장애물로 어렵게
  assert(STAGE.puddles.length >= 2 && STAGE.goal - water <= dry);
  for (const s of STAGE.checkpoints) assert([...STAGE.movers, ...STAGE.farmMovers].every(o => Math.abs(o.s - s) > 5) && STAGE.canals.every(c => s < c.a || s > c.b) && STAGE.bypass.every(f => s < f.a || s > f.b) && (STAGE.bees ?? []).every(([a, b]) => s < a || s > b), `${i + 1}코스 체크포인트 ${s}`);
  for (const f of STAGE.bypass) {
    const mid = (f.a + f.b) / 2, len = fn => { let sum = 0; for (let s = f.a; s < f.b; s += 0.25) sum += Math.hypot(0.25, fn(s + 0.25) - fn(s)); return sum; };
    assert(len(bypassX) > len(pathX) * 1.25, `${i + 1}코스 도는 길이 짧다`);
    assert.equal(surfaceAt(bypassX(mid), -mid), 'dry'); assert.equal(surfaceAt(pathX(mid), -mid), 'gravel');
    // 두 길 사이 언덕으로는 못 넘어간다
    const m = createSim(); m.place(mid); m.x += f.dir * 8; m.step({ throttle: 0, steer: 0 }, DT);
    assert(Math.abs(m.x - pathX(mid)) < 4 || Math.abs(bypassDist(m.x, mid)) < 3.5, '언덕 위에 멈춤');
  }
  if (!want(`trail${i + 1}`)) continue;
  // 두 길 모두 빠르게 달리면 제한 시간 안에 도착한다. 편한 길은 짐도 지킨다
  for (const shortcut of STAGE.bypass.length ? [false, true] : [false]) { const m = createSim(tuning(carFor(i))); run(m, q => autopilot(q, 8, true, shortcut), STAGE.limit + 1, () => m.phase !== 'drive');
    console.log(`${i + 1}코스 ${shortcut ? '바위길' : '편한 길'}: ${m.time.toFixed(1)}s/${STAGE.limit}, 화물 ${m.kept()}/${m.cargo.length}, 부딪힘 ${m.hits}`); assert.equal(m.phase, 'arrive'); if (!shortcut) assert(m.falls === 0 && m.hits <= (STAGE.bees?.length ? 1 : 0) && starsOf(m.kept(), m.cargo.length) >= 2); }
}
setStage(21); { const rows = STAGE.movers.filter(o => o.kind === 'crop'), o = rows[0]; assert.equal(rows.length, STAGE.fields.length * 5);
  const go = side => { const m = createSim(); m.place(o.s - 2); m.x += side; m.vz = -5; run(m, () => ({ throttle: 1, steer: 0 }), 0.8); return m; };
  assert.equal(go(o.gap).crushed.size, 0); const hit = go(o.gap - 2.2); assert(hit.crushed.size > 0 && hit.hits > 0 && -hit.z < -go(o.gap).z - 0.8, '채소를 밟아도 안 느려짐'); hit.reset(); assert.equal(hit.crushed.size, 0); }
setStage(22); { const o = STAGE.movers.find(q => q.kind === 'persimmon'), when = u => ((u - o.p + 1) % 1) * o.t;
  assert(dropAt(o, when(0.1)).splat === 0 && dropAt(o, when(0.47)).falling && dropAt(o, when(0.7)).splat === 1);
  const at = u => { const m = createSim(); m.place(o.s); m.x = dropAt(o, 0).x; m.z = dropAt(o, 0).z; m.time = when(u); run(m, () => ({ throttle: 0, steer: 0, brake: true }), 0.1); return m; };
  assert.equal(at(0.1).sticky, 0); const m = at(0.7); assert(m.sticky > 1); assert.match(plotHint(m), /홍시를 밟아/);
  m.place(STAGE.puddles[0]); run(m, () => ({ throttle: 0, steer: 0, brake: true }), 0.1); assert.equal(m.sticky, 0); assert.equal(at(0.51).hits, 1); }
// 29코스부터: 논둑길에서 벗어나면 빠지고, 끊어진 다리는 빨라야 넘고, 벌떼는 느리면 짐을 뺏는다
if (want('rest')) for (let i = 28; i < STAGES.length; i++) {
  setStage(i); const car = carFor(i);
  for (const c of STAGE.canals.filter(q => q.levee)) for (let s = c.a + 6; s < c.b - 6; s += 4) {
    const on = pathX(s) + leveeOff(s); assert(!inCanal(on, -s) && inCanal(on + 2.6, -s) && inCanal(on - 2.6, -s), `${i + 1}코스 논둑 ${s}`); }
  const wet = createSim(), levee = STAGE.canals.find(q => q.levee), mid = (levee.a + levee.b) / 2;
  wet.place(mid); wet.x = pathX(mid) + leveeOff(mid) + 3; run(wet, () => ({ throttle: 0, steer: 0 }), 1.5); assert.equal(wet.falls, 1); assert(-wet.z < levee.a, '논둑 앞에서 다시 출발');
  for (const c of STAGE.canals.filter(q => q.jump)) {
    assert.equal(jumpAt(c.a - 10, 24), c);
    const leap = v => { const m = createSim(tuning(car)); m.place(c.a - 0.3); m.vx = -Math.sin(m.yaw) * v; m.vz = -Math.cos(m.yaw) * v; run(m, q => ({ throttle: 0, steer: autopilot(q).steer }), 3, () => m.falls || -m.z > c.b + 2); return m; };
    const over = leap(c.need + 0.4); assert(over.falls === 0 && -over.z > c.b + 2 && over.kept() >= over.cargo.length - 1, `${i + 1}코스 다리 ${c.a} 넘기`);
    assert.equal(leap(c.need - 0.6).falls, 1, `${i + 1}코스 다리 ${c.a} 느리면 빠짐`);
  }
  for (const [a, b, v] of STAGE.bees ?? []) {
    const slow = createSim(tuning(car)); slow.place(a + 1); run(slow, () => ({ throttle: 0, steer: 0, brake: true }), 8); assert(slow.kept() <= slow.cargo.length - 2, `${i + 1}코스 벌떼가 짐을 안 뺏음`);
    const fast = createSim(tuning(car)); fast.place(a - 12); run(fast, q => autopilot(q, 8), 20, () => -fast.z > b + 1); assert(-fast.z > b && fast.hits <= 1, `${i + 1}코스 벌떼 ${a} 못 피함 ${fast.hits}`);
  }
}
// 겨울 코스: 온천은 얼지 않아 물이 빨리 차고, 눈더미는 느리고, 고개는 9번 차 순정부터 넘는다
if (want('rest')) for (let i = 32; i < 35; i++) {
  setStage(i); assert(STAGE.frozen && STAGE.theme === 'snow');
  assert(tuning(ids[8]).climb >= STAGE.pass.grade && tuning(ids[7], parts).climb < STAGE.pass.grade);
  assert(fill(STAGE.puddles[0]) > fill(10) + 15 && waterSpotHint(Object.assign(createSim(), { z: -STAGE.puddles[0] + 8, steam: 20 }), true, false).includes('온천'));
  for (const [a, b] of STAGE.drifts) assert.equal(surfaceAt(pathX((a + b) / 2), -(a + b) / 2), 'drift');
  for (const q of STAGE.ice) assert.equal(surfaceAt(pathX((q[1] + q[2]) / 2), -(q[1] + q[2]) / 2), 'ice');
}
// 힐링 코스: 막아서는 것이 없고, 천천히 달려도 시간 안에 짐을 모두 지켜 도착한다
if (want('rest')) { setStage(35); assert(STAGE.calm && STAGE.frozen && !['movers', 'farmMovers', 'bees', 'ice', 'drifts', 'bypass', 'fields', 'fogZones', 'bogs', 'forks'].some(k => STAGE[k]?.length) && STAGE.canals.every(c => !c.jump && !c.sway && !c.high));
  const m = createSim(tuning(carFor(35))); run(m, q => autopilot(q, 5.5), STAGE.limit + 1, () => m.phase !== 'drive'); assert(m.phase === 'arrive' && m.kept() === m.cargo.length && !m.hits && !m.falls, `힐링 코스 ${m.phase} ${m.kept()} ${m.hits} ${m.falls}`); }
console.log('sim 테스트 통과');

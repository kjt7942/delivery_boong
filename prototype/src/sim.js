// 게임 규칙과 물리. three.js에 의존하지 않아 node에서 그대로 테스트한다.
import { height, surfaceAt, SURFACES, pathX, pathYaw, pathDist, pathDx, passGrade, downhillAt, fogAt, gateOpen, bridgeSway, bypassAt, bypassX, bypassDx, bypassDist, fieldK, dropAt, CROP_EDGE, leveeAt, leveeOff, jumpAt, leapY, beesAt, inCanal, forkAt, forkK, LANE, roughAt, partsAt, clamp, ss, GOAL_S, STAGE, OBSTACLES } from './track.js';
import { CARGO_R } from './stages.js';

export const TUNE = {
  accel: 9.5, brake: 13, topHigh: 9.5, topLow: 4, reverse: 3, gravity: 11,
  steer: 0.55, wheelbase: 1.65, sideGrip: 7,
  steamUse: 3.2, steamSlope: 5, steamWater: 34, steamDry: 7, emptyTop: 0.35,
  spring: 190, damper: 15, bodyGravity: 20,
};
export const BED = { hw: 0.52, hl: 0.54, wall: 0.4, y: 0.68, z: 1.1 }; // 짐칸 (차 로컬 좌표)
export const SIZE = 0.72; // 길 위에서의 차 크기. 그림, 바퀴 자리, 부딪히는 범위에 함께 쓴다 (짐칸 안쪽 계산과 조종감은 그대로)
const CLIMB = 0.9;

const STOCK = { power: 1, climb: 0.45, top: 1, steamUse: 1, wall: BED.wall, mud: 0, soft: 1, slip: 1 };
export function createSim(spec) {
  const sim = { cargo: [], spec: { ...STOCK, ...spec } };
  sim.reset = () => {
    Object.assign(sim, { phase: 'drive', time: 0, steam: 100, cp: 0, wet: 0, mud: 0, filling: false, refill: false, falls: 0, hits: 0, hitT: 0, bumped: null, sticky: 0, crushed: new Set() });
    sim.cargo = STAGE.cargo.map(([kind, x, z], i) => ({ id: i, kind, r: CARGO_R[kind], state: 'bed', x, y: CARGO_R[kind], z, vx: 0, vy: 0, vz: 0 }));
    sim.place(0);
  };
  sim.tune = q => { sim.spec = { ...STOCK, ...q }; };
  sim.place = s => {
    const x = pathX(s), z = -s;
    Object.assign(sim, {
      x, z, yaw: pathYaw(s), vx: 0, vz: 0, y: height(x, z), vy: 0, pitch: 0, roll: 0, vPitch: 0, vRoll: 0,
      steer: 0, speed: 0, aF: 0, aR: 0, bump: 0, surface: 'dry', spin: 0, fall: 0, gust: 0, leap: null, bee: null, sting: 0,
    });
  };
  sim.recover = () => { if (sim.phase === 'drive') toCheckpoint(sim); };
  sim.kept = () => sim.cargo.filter(c => c.state !== 'lost').length;
  // input: { throttle -1..1, steer -1..1 (오른쪽 +), low, brake }
  sim.step = (input, dt) => step(sim, input, dt);
  sim.reset();
  return sim;
}

const toCheckpoint = m => m.place(STAGE.checkpoints[m.cp]);

function step(m, input, dt) {
  const T = TUNE;
  let { throttle, low, brake } = input;
  if (m.phase !== 'drive') { throttle = 0; brake = true; low = false; }
  else m.time += dt;
  if (m.fall > 0) { throttle = 0; m.vx *= Math.exp(-5 * dt); m.vz *= Math.exp(-5 * dt); }
  m.steer += (clamp(input.steer, -1, 1) - m.steer) * Math.min(1, dt * 7);

  const fx = -Math.sin(m.yaw), fz = -Math.cos(m.yaw), rx = Math.cos(m.yaw), rz = -Math.sin(m.yaw);
  let vF = m.vx * fx + m.vz * fz, vR = m.vx * rx + m.vz * rz;
  const oldVx = m.vx, oldVz = m.vz;
  const s0 = -m.z, grade = passGrade(s0), onPass = grade > 0;
  const sway = bridgeSway(s0, m.time);
  m.surface = surfaceAt(m.x, m.z);
  const surf = SURFACES[m.surface], sp = m.spec;
  let grip = low ? surf.lowGrip : surf.grip;
  if (m.surface === 'mud' || m.surface === 'bog') grip += (1 - grip) * sp.mud;

  // 증기가 떨어져도 최저 출력은 남긴다. 저속 기어는 진흙 오르막을 넘을 만큼 (막다른 상태 방지)
  const idle = low ? 0.85 : 0.3, fuel = Math.min(1, m.steam / 25), power = idle + (1 - idle) * fuel;
  const tired = T.emptyTop + (1 - T.emptyTop) * fuel; // 증기가 25 아래로 떨어지면 최고 속도도 줄어든다
  // 끊어진 다리: 발판 끝을 넘는 순간 빠르면 날아오르고, 느리면 그대로 떨어진다
  const gap = jumpAt(s0);
  if (m.leap && !gap) m.leap = null;
  else if (gap && !m.leap && !m.fall && s0 - gap.a < 0.1 && vF >= gap.need && Math.abs(pathDist(m.x, s0)) < gap.half + 0.2) m.leap = gap;
  const floor = m.leap ? (x, z) => leapY(m.leap, -z) : height;
  if (m.leap) { throttle = 0; brake = false; }
  const e = 0.6, slope = m.leap ? 0 : (height(m.x + fx * e, m.z + fz * e) - height(m.x - fx * e, m.z - fz * e)) / (2 * e);
  const top = (low ? T.topLow : T.topHigh) * sp.top;
  let a = -slope * T.gravity - (m.leap ? 0 : surf.drag + (m.sticky > 0 ? 1.7 : 0)) * vF; // sticky: 홍시를 밟아 바퀴가 끈적하다
  if (throttle > 0 && !onPass) a += T.accel * sp.power * throttle * power * grip * (m.surface === 'mud' && !low ? Math.min(sp.slip, STAGE.climbSlip ?? 1) : 1) * Math.max(0, Math.min(1 - vF / top, (top * tired - vF) * 2)); // 상한만 낮추고 저속에서 언덕 오르는 힘은 그대로
  else if (throttle < 0) a += vF > 0.3 ? T.brake * grip * throttle : T.accel * 0.6 * throttle * grip * Math.max(0, 1 + vF / T.reverse);
  if (low && downhillAt(s0) && slope < 0 && vF > top * 0.85) {
    a -= -slope * T.gravity * clamp((vF / top - 0.85) / 0.15, 0, 1) + (vF - top * 0.85) * 3;
  }
  vF += a * dt;
  const hold = brake ? T.brake * grip : throttle === 0 && !m.leap ? 1.6 : 0;       // 제동 또는 구름 저항
  vF -= clamp(vF, -hold * dt, hold * dt);
  vR *= Math.exp(-grip * T.sideGrip * dt);
  // 옆바람: 두 주기를 겹친 돌풍. 바람 방향(월드 x)을 차의 옆 방향으로 옮긴다
  m.gust = m.phase === 'drive' && STAGE.wind ? STAGE.wind * (0.6 * Math.sin(m.time * 0.7) + 0.4 * Math.sin(m.time * 1.9)) : 0;
  vR += m.gust * rx * dt;

  const delta = T.steer * m.steer / (1 + Math.abs(vF) * 0.13);
  m.yaw -= vF * Math.tan(delta) / T.wheelbase * dt;
  m.vx = fx * vF + rx * vR; m.vz = fz * vF + rz * vR;
  if (onPass) {
    // 긴 일정 경사에서 중력과 바퀴의 추진력을 진행축으로 계산한다.
    // 저속 기어의 최대 견인력은 속도가 올라가기 전까지 유지된다.
    const v = -oldVz, drive = Math.abs(throttle) * sp.climb * (low ? 1 : 0.86 * power);
    const taper = clamp((top - Math.abs(v)) / (top * 0.22), 0, 1);
    const forward = -fz * Math.sign(throttle);
    const next = v + ((drive * taper * forward - grade) * T.gravity * 2.5 - v * 0.07) * dt;
    const hold = brake ? T.brake * 2 : throttle === 0 ? 1.6 : 0;
    m.vz = -(next - clamp(next, -hold * dt, hold * dt));
    m.vx = Math.sin(m.yaw) * m.vz;
    vF = m.vx * fx + m.vz * fz;
  }
  m.vx += sway * Math.min(3, Math.abs(vF) * 0.65) * dt;
  m.x += m.vx * dt; m.z += m.vz * dt;
  hitMovers(m, { fx, fz, rx, rz }, dt);
  // 갈림길 가운데 둔덕은 넘어갈 수 없다
  const isle = 1.5 * forkK(-m.z) ** 2, off = isle && pathDist(m.x, -m.z);
  if (isle && Math.abs(off) < isle) { m.x += (off < 0 ? -1 : 1) * (isle - Math.abs(off)) * Math.hypot(1, pathDx(-m.z)); m.vx *= 0.96; }
  // 코스 경계
  const s = -m.z, side = pathDist(m.x, s), split = bypassAt(s);
  let edge = 9 - (9 - CROP_EDGE) * fieldK(s);
  if (split) {
    // 두 길 사이 언덕은 넘지 못하고, 도는 길 바깥쪽 경계는 그 길을 따라간다
    const d = split.dir, n = Math.hypot(1, pathDx(s)), h = Math.hypot(1, bypassDx(s)), a = pathX(s) + d * 2.6 * n, b = bypassX(s) - d * 2.6 * h, p = d * (m.x - a), q = d * (b - m.x);
    if (p > 0 && q > 0) { m.x = p < q ? a : b; m.vx *= 0.9; m.vz *= 0.97; }
    if (side * d > 0) edge = Math.max(9, (d * (bypassX(s) - pathX(s)) + 5 * h) / n);
  }
  if (Math.abs(side) > edge) { m.x -= Math.sign(side) * (Math.abs(side) - edge) * Math.hypot(1, pathDx(s)); m.vx *= 0.9; m.vz *= 0.9; }
  if (s < -5) { m.z = 5; m.vz = 0; }
  m.speed = vF; m.spin += vF * dt;
  const ax = (m.vx - oldVx) / dt, az = (m.vz - oldVz) / dt, k = Math.min(1, dt * 14);
  m.aF += (ax * fx + az * fz - m.aF) * k; m.aR += (ax * rx + az * rz - m.aR) * k;

  // 증기: 달리면 줄고, 멈춰서 Space로 채운다 (물 위에서 훨씬 빠름. 언 웅덩이는 눈을 녹이는 것이라 맨땅 속도)
  m.steam -= Math.abs(throttle) * (T.steamUse + Math.max(0, slope) * T.steamSlope) * sp.steamUse * dt;
  m.filling = m.phase === 'drive' && !!brake && Math.abs(vF) < 0.4 && m.steam < 100;
  if (m.filling) m.steam += (m.surface === 'water' ? T.steamWater : T.steamDry) * dt;
  m.steam = clamp(m.steam, 0, 100);

  // 차체: 네 바퀴 높이를 스프링으로 따라간다
  const at = (lx, lz) => floor(m.x + rx * lx - fx * lz, m.z + rz * lx - fz * lz);
  const K = SIZE, hF = (at(-0.64 * K, -0.95 * K) + at(0.64 * K, -0.95 * K)) / 2, hL = at(-0.7 * K, 0.98 * K), hR = at(0.7 * K, 0.98 * K);
  // 한쪽 바퀴가 다리 밖으로 나가면 그쪽으로 미끄러진다
  if (Math.abs(hR - hL) > 0.9 * K) { const q = Math.sign(hL - hR) * 16 * dt; m.vx += rx * q; m.vz += rz * q; }
  const spring = (pos, vel, target, stiff, damp) => (target - pos) * stiff - vel * damp;
  const ay = Math.max(-T.bodyGravity, spring(m.y, m.vy, (hF * 2 + hL + hR) / 4, T.spring, T.damper));
  m.vy += ay * dt; m.y += m.vy * dt;
  const wasP = m.vPitch, wasR = m.vRoll;
  m.vPitch += spring(m.pitch, m.vPitch, clamp(Math.atan((hF - (hL + hR) / 2) / (1.93 * K)), -0.5, 0.5) + m.aF * 0.008, 150, 13) * dt; m.pitch += m.vPitch * dt;
  m.vRoll += spring(m.roll, m.vRoll, clamp(Math.atan((hR - hL) / (1.4 * K)), -0.45, 0.45) + m.aR * 0.014 + sway * 0.12, 130, 11) * dt; m.roll += m.vRoll * dt;
  m.bump = Math.max(m.bump * Math.exp(-6 * dt), Math.abs(ay) / 40);

  const wash = m.surface === 'water', move = Math.min(1, Math.abs(vF) / 4);
  m.sticky = wash ? 0 : Math.max(0, m.sticky - dt); // 물에 들어가면 씻긴다
  m.wet = clamp(m.wet + (wash ? 1.2 : -0.06) * dt, 0, 1);
  m.mud = clamp(m.mud + (wash ? -0.5 : m.surface === 'mud' || m.surface === 'bog' ? 0.22 : m.surface === 'slush' ? 0.05 : 0.012) * move * dt, 0, 1);

  chase(m, dt);
  stepCargo(m, ay, dt, { fx, fz, rx, rz, aP: (m.vPitch - wasP) / dt, aQ: (m.vRoll - wasR) / dt });

  if (m.phase === 'drive') {
    if (m.fall > 0 || (!m.leap && inCanal(m.x, m.z))) m.fall += dt; // 한번 빠지면 복귀할 때까지 멈춘다
    if (m.fall > 1.1) { m.falls++; toCheckpoint(m); return; }
    while (m.cp + 1 < STAGE.checkpoints.length && s > STAGE.checkpoints[m.cp + 1]) m.cp++;
    if (s > GOAL_S - 2.5) m.phase = 'arrive';
    else if (m.time > STAGE.limit || !m.kept()) m.phase = 'fail'; // 시간 초과 또는 짐을 모두 흘림
  }
}

// 벌떼: 구간에 들어서면 뒤에서 일정한 빠르기로 쫓아온다. 따라잡히면 짐을 하나씩 들어 내던진다
function chase(m, dt) {
  const s = -m.z, zone = m.phase === 'drive' && !m.fall && beesAt(s);
  if (!zone) { m.bee = null; return; }
  m.bee = Math.min((m.bee ?? zone[0] - 9) + zone[2] * dt, s - 1);
  m.sting = Math.max(0, m.sting - dt);
  if (m.bee < s - 1.05 || m.sting) return;
  const c = m.cargo.find(q => q.state === 'bed'); if (!c) return;
  c.vy = 7; c.vx = c.x < 0 ? -2.4 : 2.4; m.hits++; m.sting = 1.4;
}

// 차를 앞, 가운데, 뒤 원 세 개로 보고 움직이는 장애물과 부딪히면 밀려난다
function hitMovers(m, { fx, fz }, dt) {
  m.hitT = Math.max(0, m.hitT - dt);
  if (m.phase !== 'drive' || m.fall > 0) return;
  for (const o of OBSTACLES) {
    if (Math.abs(-m.z - o.s) > 6) continue;
    if (o.kind === 'persimmon') {
      const p = dropAt(o, m.time), d = Math.hypot(m.x - p.x, m.z - p.z);
      if (p.splat > 0.4 && d < p.r + 0.3) m.sticky = 1.8;
      if (p.falling && p.y < 1.3 && d < 1 && !m.hitT) { m.hits++; m.hitT = 1; m.vy -= 1.2; m.sticky = 1.8; } // 머리 위로 떨어졌다
      continue;
    }
    if (o.kind === 'crop') {
      partsAt(o, 0).forEach((p, i) => {
        const id = `${o.s}:${i}`;
        if (m.crushed.has(id) || ![-0.95 * SIZE, 0, 0.95 * SIZE].some(lz => Math.hypot(m.x - fx * lz - p.x, m.z - fz * lz - p.z) < p.r + 0.42 * SIZE)) return;
        m.crushed.add(id);
        if (!m.hitT) { m.hits++; m.vx *= 0.6; m.vz *= 0.6; m.vy += 1.5; }
        m.hitT = 0.4;
      });
      continue;
    }
    const was = partsAt(o, m.time - 0.01);
    partsAt(o, m.time).forEach((p, i) => {
      if (p.k < 0.5) return;
      const q = was[i], wx = (p.x - q.x) / 0.01, wz = (p.z - q.z) / 0.01;
      for (const lz of [-0.95 * SIZE, 0, 0.95 * SIZE]) {
        const dx = m.x - fx * lz - p.x, dz = m.z - fz * lz - p.z, d = Math.hypot(dx, dz) || 1e-4, pen = p.r + 0.62 * SIZE - d;
        if (pen <= 0) continue;
        const nx = dx / d, nz = dz / d, rel = (m.vx - wx) * nx + (m.vz - wz) * nz;
        m.x += nx * pen; m.z += nz * pen;
        if (rel < 0) { m.vx -= nx * rel * 1.25; m.vz -= nz * rel * 1.25; m.vy += Math.min(1.6, -rel * 0.35); }
        if (!m.hitT) m.hits++;
        m.hitT = 0.6; m.bumped = { o, t: m.time }; // 부딪힌 달팽이가 움츠린다 (snail.js)
      }
    });
  }
}

function stepCargo(m, bodyAy, dt, { fx, fz, rx, rz, aP, aQ }) {
  const G = 14, { hw, hl } = BED, { wall, soft } = m.spec, damp = Math.exp(-1.4 * dt), jolt = STAGE.jolt ?? 0;
  const downhillSpeed = downhillAt(-m.z) ? Math.max(0, m.speed - 5.2) : 0;
  const inBed = m.cargo.filter(c => c.state === 'bed');
  for (const c of inBed) {
    const r = c.r;
    c.vx += (-m.aR * 0.75 - G * m.roll) * soft * dt;
    c.vz += (m.aF * 0.75 + G * m.pitch) * soft * dt;
    // jolt: 차가 앞뒤, 좌우로 덜컹거릴 때 짐칸 바닥이 들썩여 짐이 튀는 정도 (4코스부터)
    c.vy += downhillSpeed * (7 + c.id * 0.5) * dt;
    c.vy += (-G - (bodyAy * 0.8 + jolt * SIZE * (aQ * c.x - aP * (c.z + BED.z))) * soft) * dt;
    c.vx *= damp; c.vz *= damp;
    c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
    if (c.y < r && Math.abs(c.x) < hw && Math.abs(c.z) < hl) { c.y = r; c.vy = Math.abs(c.vy) > 0.6 ? -c.vy * 0.35 : 0; }
    // 난간보다 낮으면 벽에 튕기고, 높이 튀면 넘어간다. 앞쪽은 운전석이 막는다
    if (c.y < wall && Math.abs(c.x) > hw - r && Math.abs(c.x) < hw + 0.05) {
      c.x = Math.sign(c.x) * (hw - r);
      if (Math.abs(c.vx) > CLIMB) { c.vy = Math.max(c.vy, Math.abs(c.vx) * 2); c.vx *= 0.5; } else c.vx *= -0.35; // 세게 부딪히면 난간을 타고 오른다
    }
    if (c.y < wall && c.z > hl - r && c.z < hl + 0.05) { c.z = hl - r; c.vz *= -0.35; }
    if (c.z < -hl + r && (!STAGE.hills || c.y < wall)) { c.z = -hl + r; c.vz *= -0.35; }
    if (Math.abs(c.x) > hw + 0.05 || c.z > hl + 0.05 || (STAGE.hills && c.z < -hl - 0.05)) {
      const lz = c.z + BED.z;
      Object.assign(c, {
        state: 'lost', x: m.x + rx * c.x - fx * lz, z: m.z + rz * c.x - fz * lz, y: m.y + BED.y + c.y + (m.spec.lift ?? 0) * SIZE,
        vx: m.vx + rx * c.vx - fx * c.vz, vz: m.vz + rz * c.vx - fz * c.vz, vy: m.vy + c.vy,
      });
    }
  }
  for (let i = 0; i < inBed.length; i++) for (let j = i + 1; j < inBed.length; j++) {
    const a = inBed[i], b = inBed[j];
    if (a.state !== 'bed' || b.state !== 'bed') continue;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-4;
    if (d >= a.r + b.r) continue;
    const nx = dx / d, ny = dy / d, nz = dz / d, push = a.r + b.r - d, wa = b.r ** 3 / (a.r ** 3 + b.r ** 3), wb = 1 - wa; // 큰 짐은 덜 밀린다
    a.x -= nx * push * wa; a.y -= ny * push * wa; a.z -= nz * push * wa; b.x += nx * push * wb; b.y += ny * push * wb; b.z += nz * push * wb;
    const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
    if (rel < 0) { const q = rel * 1.2 * wa, p = rel * 1.2 * wb; a.vx += nx * q; a.vy += ny * q; a.vz += nz * q; b.vx -= nx * p; b.vy -= ny * p; b.vz -= nz * p; }
  }
  for (const c of m.cargo) if (c.state === 'lost') {
    const g = height(c.x, c.z) + c.r;
    c.vy -= G * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
    if (c.y < g) { c.y = g; c.vy = Math.abs(c.vy) > 0.8 ? Math.abs(c.vy) * 0.35 : 0; c.vx *= Math.exp(-2.5 * dt); c.vz *= Math.exp(-2.5 * dt); }
  }
}

const iceAhead = s => (STAGE.ice ?? []).concat(STAGE.frozen ? [STAGE.pond] : []).some(q => s > q[0] - 6 && s < q[3]);
// 돌 줄 사이를 지그재그로 빠지는 길. 가운데에서 떨어질 거리
function dodge(s) {
  const rows = (OBSTACLES).filter(o => o.kind === 'rock'), i = rows.findIndex(o => o.s > s), b = rows[i], a = i < 0 ? rows.at(-1) : rows[i - 1], W = 2.4;
  if (a && b && b.s - a.s < 16) return W * (a.open + (b.open - a.open) * ss(a.s + 2, b.s - 2, s));
  return W * ((b ? b.open * ss(b.s - 6, b.s - 1, s) : 0) + (a ? a.open * (1 - ss(a.s + 1, a.s + 6, s)) : 0));
}
// 밭에서는 줄마다 빈틈으로, 감나무 아래에서는 도착할 때 비어 있을 자리로
function weave(m, s) {
  const rows = OBSTACLES.filter(o => o.kind === 'crop' && Math.abs(o.s - s) < 11), b = rows.find(o => o.s > s), a = rows.findLast(o => o.s <= s);
  if (a || b) return a && b ? a.gap + (b.gap - a.gap) * ss(a.s + 1.2, b.s - 1.6, s) : b ? b.gap * ss(b.s - 8, b.s - 2, s) : a.gap * (1 - ss(a.s + 1.5, a.s + 7, s));
  const at = -m.z, fruit = OBSTACLES.filter(o => o.kind === 'persimmon' && o.s > at - 0.5 && o.s < at + 9);
  if (!fruit.length) return null;
  const now = pathDist(m.x, at), cost = c => Math.abs(c - now) * 0.12 + Math.abs(c) * 0.02 + fruit.reduce((sum, o) => { const eta = (o.s - at) / Math.max(2, m.speed); return sum + ([-0.4, 0, 0.4].some(d => { const p = dropAt(o, m.time + eta + d); return (p.splat > 0.3 || p.falling) && Math.abs(c - o.side) < 1.5; }) ? 1 : 0); }, 0);
  return [-3.4, -2.6, -1.8, -0.8, 0, 0.9, 1.8, 2.6, 3.4].reduce((best, c) => (cost(c) < cost(best) ? c : best));
}
const STILL = new Set(['rock', 'crop', 'persimmon']); // 기다릴 필요 없이 비켜 가는 것
// 자동 주행: 테스트와 ?auto 데모용
export function autopilot(m, cruise = 7, careful = true, shortcut = false) { // careful: 울퉁불퉁한 길에서 속도를 줄인다, shortcut: 도는 길 대신 바위길로 간다
  const s = -m.z, around = !shortcut && bypassAt(s + 3), inField = weave(m, s) !== null, zig = inField || !around && [0, 3, 6].some(d => dodge(s + d)), look = s + (zig ? 1.6 + Math.abs(m.speed) * 0.3 : 4 + Math.abs(m.speed) * 0.5), lane = forkAt(look + 3), off = around ? (bypassX(look) - pathX(look)) : (leveeOff(look) + dodge(look) + (weave(m, look) ?? 0) + (lane ? lane.water * LANE * Math.min(1, forkK(look + 3) * 1.5) : 0)) / Math.hypot(1, pathDx(look)), lift = around ? 0 : off * pathDx(look);
  const rush = Math.max(jumpAt(s, 24)?.need ?? 0, beesAt(s)?.[2] ?? 0), thin = leveeAt(s) || leveeAt(s + 4); // rush: 꼭 빨라야 하는 구간 // 갈림길에서는 물 있는 쪽
  const dx = pathX(look) + off - m.x, dz = -look + lift - m.z;
  let err = Math.atan2(-dx, -dz) - m.yaw; err = Math.atan2(Math.sin(err), Math.cos(err));
  const pass = STAGE.pass;
  const uphill = pass && s > pass.a - 2 && s < pass.b + 1;
  const descent = careful && (downhillAt(s) || downhillAt(s + 7) || downhillAt(s - 2));
  const narrow = careful && (fogAt(s + 4) > 0.2 || STAGE.canals.some(c => c.sway && s > c.a - 5 && s < c.b + 2));
  const roughApproach = careful && pass && (
    STAGE.bogs?.some(([a, b]) => s > a - 6 && s < b + 4) ||
    STAGE.forks?.some(({ a, b }) => s > a - 7 && s < b + 5) ||
    (s > pass.b - 2 && s < pass.b + 7)
  );
  const low = !rush && (uphill || descent || narrow || roughApproach || m.surface === 'mud' || m.surface === 'bog' || m.surface === 'ice' || m.surface === 'frozen' || m.surface === 'drift' || (STAGE.soggy && m.steam < 20 && m.speed < 2));
  const wet = m.surface === 'water';
  const busyLane = (OBSTACLES).some(o => !STILL.has(o.kind) && o.s - s > -2 && o.s - s < 9); // 건너다니는 것 앞에서는 멈춰 채우지 않는다
  if (!uphill && !busyLane && !rush && m.steam < (wet ? 60 : 3)) m.refill = true; else if (m.steam > (wet ? 95 : 60)) m.refill = false;
  if (!uphill && m.refill) return { throttle: 0, steer: clamp(-err * 2.2, -1, 1), low, brake: true }; // 웅덩이에서 채우고, 바닥나면 그 자리에서 채운다
  // 앞의 장애물이 지나갈 때쯤 길 가운데 있을 것 같으면 멈춰 기다린다
  for (const o of OBSTACLES) {
    if (STILL.has(o.kind)) continue;
    const gap = o.s - s; if (gap < 1.5 || gap > (m.surface === 'ice' ? 7 : 5.5)) continue;
    const reach = o.kind === 'snail' ? 1.8 : 2; let busy = false;
    for (let t = 0; t < (gap + 2) / 3; t += 0.15) if (partsAt(o, m.time + t).some(p => p.k > 0.3 && Math.abs(p.side - pathDist(m.x, s)) < reach)) busy = true;
    if (o.kind === 'gate') {
      // 문 전체가 열린 시간에만 진입한다.
      busy = [0, 0.45, 0.9, 1.35, 1.8].some(t => gateOpen(o, m.time + t) < 0.9);
    }
    if (busy) return { throttle: 0, steer: clamp(-err * 2.2, -1, 1), low, brake: true };
  }
  if (rush) return { throttle: m.speed < Math.max(rush + 1, Math.min(cruise, 10)) ? 1 : 0, steer: clamp(-err * 2.2, -1, 1), low: false, brake: false };
  if (thin && careful) cruise = Math.min(cruise, 5.5);
  return { throttle: m.speed < (low || iceAhead(s) ? 3.6 : zig || (careful && !around && Math.max(roughAt(s), roughAt(s + 3)) > 0.1) ? Math.min(cruise, STAGE.bypass && !inField ? 5 : 4) : cruise) ? 1 : 0, steer: clamp(-err * 2.2, -1, 1), low, brake: (descent || narrow || roughApproach) && m.speed > 3.9 };
}

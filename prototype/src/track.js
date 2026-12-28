// 코스 지형: 렌더러와 물리가 같은 함수를 쓴다. 차는 -z 방향으로 달린다. s = -z (진행 거리)
import { STAGES } from './stages.js';
export const CM_PER_UNIT = 3.5; // HUD 거리 환산에만 쓴다. 차 길이는 약 1.9 유닛(6.5cm)
export const WATER_Y = -0.42;   // 웅덩이 수면
const CANAL_DEPTH = 2.2, CANAL_WATER = 1.05;

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
// 격자 네 귀퉁이의 난수를 적어 둔다. 지형을 만들 때 같은 칸을 수십 번 다시 묻는다
const cells = 1 << 14, cellI = new Int32Array(cells).fill(1 << 30), cellJ = new Int32Array(cells), cellV = new Float64Array(cells * 4);
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), n = (i * 73 ^ j * 19349663) & cells - 1, o = n * 4;
  if (cellI[n] !== i || cellJ[n] !== j) { cellI[n] = i; cellJ[n] = j; cellV[o] = hash(i, j); cellV[o + 1] = hash(i + 1, j); cellV[o + 2] = hash(i, j + 1); cellV[o + 3] = hash(i + 1, j + 1); }
  let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return (cellV[o] * (1 - u) + cellV[o + 1] * u) * (1 - v) + (cellV[o + 2] * (1 - u) + cellV[o + 3] * u) * v;
}

export let STAGE, GOAL_S, HOUSE, OBSTACLES;
// 진행 거리 s만으로 정해지는 값은 마지막 답을 기억한다. 지형은 같은 s의 점을 옆으로 151개씩 묻는다
const row = f => { let at = NaN, of, v; return s => { if (s !== at || of !== STAGE) { v = f(s); at = s; of = STAGE; } return v; }; };
export function setStage(i) {
  STAGE = STAGES[i]; GOAL_S = STAGE.goal;
  OBSTACLES = [...(STAGE.movers ?? []), ...(STAGE.farmMovers ?? [])];
  const dx = pathDx(GOAL_S), n = Math.hypot(1, dx);
  HOUSE = { x: pathX(GOAL_S) + 9 * dx / n, z: -(GOAL_S + 9 / n), yaw: Math.atan2(-dx, 1) }; // 도착선 9 유닛 앞
}
const waveDistance = s => STAGE.pass ? s - 2 * (ramp((s - 74) / 2) - ramp((s - 118) / 2)) : s;
export const pathX = row(s => { const [A, a, B, b, p] = STAGE.wave, t = waveDistance(s); return A * Math.sin(t * a) + B * (Math.sin(t * b + p) - Math.sin(p)); });
export const pathDx = row(s => { const [A, a, B, b, p] = STAGE.wave, t = waveDistance(s); return (A * a * Math.cos(t * a) + B * b * Math.cos(t * b + p)) * (STAGE.pass ? 1 - zone([74, 82, 118, 126], s) : 1); });
export const pathYaw = s => -Math.atan(pathDx(s));
const slant = row(s => Math.hypot(1, pathDx(s))), detour = row(s => Math.hypot(1, bypassDx(s)));
export const pathDist = (x, s) => (x - pathX(s)) / slant(s); // 오른쪽 +

const zone = ([a, b, c, d], s) => ss(a, b, s) * (1 - ss(c, d, s));
export function passGrade(s) {
  const p = STAGE.pass;
  return p ? p.grade * ss(p.a, p.a + 4, s) * (1 - ss(p.b - 4, p.b, s)) : 0;
}
const ramp = d => { const t = clamp(d / 4, 0, 1); return 4 * (t ** 3 - t ** 4 / 2) + Math.max(0, d - 4); };
export const base = row(s => {
  const p = STAGE.pass, [a, b, h] = STAGE.climb;
  let y = p ? p.grade * (ramp(s - p.a) - ramp(s - p.b + 4)) : h * ss(a, b, s);
  for (const hill of STAGE.hills ?? []) y += hill[4] * zone(hill, s);
  return y;
});
export const downhillAt = s => STAGE.hills?.some(([, , a, b]) => s >= a && s <= b);
export const fogAt = s => Math.max(0, ...(STAGE.fogZones ?? []).map(([a, b]) => zone([a - 5, a + 5, b - 5, b + 5], s)));
export const bridgeSway = (s, t) => {
  const c = STAGE.canals.find(o => o.sway && s > o.a && s < o.b);
  return c ? Math.sin(Math.PI * (s - c.a) / (c.b - c.a)) * Math.sin(t * 3.4) : 0;
};
const canalK = (c, s) => ss(c.a, c.a + 1.6, s) * (1 - ss(c.b - 1.6, c.b, s));
// 논둑길(levee): 물 댄 논 사이의 좁은 흙길. bend: 좌우로 굽는 폭, arch: 가운데가 솟는 높이(고가 논둑길)
export const PADDY_WATER = 0.55, PADDY_DEPTH = 1.05;
export const canalWater = c => base((c.a + c.b) / 2) - (c.levee ? PADDY_WATER : CANAL_WATER);
export const leveeAt = s => STAGE.canals.find(c => c.levee && s > c.a - 0.4 && s < c.b + 0.4);
export const leveeOff = s => { const c = leveeAt(s), t = c && clamp((s - c.a) / (c.b - c.a), 0, 1); return c ? c.bend * Math.sin(2 * Math.PI * t) * Math.sin(Math.PI * t) : 0; };
// 도움닫기 점프: 끊어진 다리. RAMP 앞에서부터 발판이 오르고, need보다 빠르면 b까지 날아간다
export const RAMP = 5, RAMP_H = 0.8;
export const jumpAt = (s, ahead = 0) => STAGE.canals.find(c => c.jump && s > c.a - ahead && s < c.b + 1);
export const leapY = (c, s) => { const u = clamp((s - c.a) / (c.b + 1 - c.a), 0, 1); return base(s) + 0.05 + RAMP_H * (1 - u) + 2.6 * u * (1 - u); };
export const beesAt = s => STAGE.bees?.find(([a, b]) => s > a && s < b);
// 뒤쪽 구간의 작은 물웅덩이 (STAGE.puddles: 중심 거리들). 수면은 그 자리 길 높이를 따라간다
export const puddleY = p => base(p) - 0.1;
// 물웅덩이 자리: 길 가운데의 작은 것과, 갈림길 한쪽에 있는 것. off: 길 가운데에서 옆으로(오른쪽 +)
export const LANE = 3.1;
export const laneScale = s => 1 - 0.3 * forkK(s), laneX = (x, s) => (x - pathX(s)) * laneScale(s); // 바퀴 자국 그림의 옆 좌표. 갈림길에서는 두 갈래가 다 들어가게 좁혀 담는다
export const pools = () => [...(STAGE.puddles ?? []).map(s => ({ s, off: 0 })), ...(STAGE.forks ?? []).map(f => ({ s: (f.a + f.b) / 2, off: f.water * LANE }))];
export const forkAt = s => STAGE.forks?.find(f => s > f.a && s < f.b);
export const forkK = row(s => { const f = forkAt(s); return f ? ss(f.a, f.a + 8, s) * (1 - ss(f.b - 8, f.b, s)) : 0; }); // 갈라진 정도(0~1)
// 지나온 길 가운데에서 가까운 '길'까지의 거리. 갈림길에서는 두 갈래의 가운데가 길이다
const laneDist = (d, k) => d + (Math.abs(d - LANE) - d) * k;
// 바위 지름길 옆으로 크게 도는 길. x좌표로 따로 그려서 굽은 곳에서도 겹치지 않는다
export const bypassAt = s => STAGE.bypass?.find(f => s > f.a && s < f.b);
export const bypassX = row(s => { const f = bypassAt(s); return pathX(s) + (f ? f.dir * f.w * Math.sin(Math.PI * (s - f.a) / (f.b - f.a)) ** 2 : 0); });
export const bypassDx = row(s => { const f = bypassAt(s), L = f && f.b - f.a; return pathDx(s) + (f ? f.dir * f.w * Math.PI / L * Math.sin(2 * Math.PI * (s - f.a) / L) : 0); });
export const bypassDist = (x, s) => (bypassAt(s) ? (x - bypassX(s)) / detour(s) : Infinity);
// 눈더미(drifts): 길에 쌓인 깊은 눈. 바퀴가 푹푹 빠진다
export const driftK = row(s => Math.max(0, ...(STAGE.drifts ?? []).map(([a, b]) => zone([a - 1.5, a + 2, b - 2, b + 1.5], s))));
export const fieldK = row(s => Math.max(0, ...(STAGE.fields ?? []).map(([a, b]) => zone([a - 3, a, b, b + 3], s))));
const paddyK = row(s => Math.max(0, ...STAGE.canals.map(c => (c.levee ? zone([c.a - 13, c.a - 1.5, c.b + 1.5, c.b + 13], s) : 0)))); // 논에 가까울수록 길가 언덕이 낮아진다. 물가가 벽처럼 서지 않게
const bogK = row(s => Math.max(0, ...(STAGE.bogs ?? []).map(([a, b]) => zone([a - 2, a + 1, b - 1, b + 2], s))));
const houseDist = (x, z) => Math.hypot(x - HOUSE.x, z - HOUSE.z);

// 울퉁불퉁한 구간에 들어온 정도(0~1)
export const roughAt = row(s => { let k = 0; for (const [a, b] of STAGE.rough ?? []) k = Math.max(k, ss(a, a + 1.5, s) * (1 - ss(b - 1.5, b, s))); return k; });
const gravelK = row(s => zone(STAGE.gravel, s)), mudK = row(s => zone(STAGE.mud, s)), pondK = row(s => zone(STAGE.pond, s)), poolsNear = row(s => pools().filter(p => Math.abs(s - p.s) < 5));
// 다리를 뺀 땅 높이
export function ground(x, z) {
  const s = -z, side = pathDist(x, s), d = Math.abs(side), b = base(s);
  const pass = STAGE.pass;
  if (pass && s >= pass.a && s <= pass.b) return b;
  const plaza = ss(8, 17, houseDist(x, z));
  const k = forkK(s), by = Math.abs(bypassDist(x, s)), e = Math.min(laneDist(d, k), by);
  let y = b + ss(2.6, 9, Math.min(d - LANE * k, by)) * (2 + 1.8 * noise(x * 0.09, z * 0.09)) * plaza * (1 - 0.8 * fieldK(s) * (1 - ss(12, 20, d))) * (1 - 0.86 * paddyK(s));
  y += (noise(x * 0.4, z * 0.4) - 0.5) * 0.36 * (0.3 + 0.7 * plaza);
  y -= (STAGE.soggy ? 0.15 : 0.1) * Math.exp(-(((e - 0.8) / 0.26) ** 2)) * plaza;               // 바퀴 자국
  y += gravelK(s) * noise(x * 1.7, z * 1.7) * 0.17;            // 자갈 요철
  y += mudK(s) * noise(x * 0.8 + 9, z * 0.8) * 0.26;           // 진흙 덩어리
  if (STAGE.rough) y += STAGE.ridge * roughAt(s) * (1 - ss(3, 4.4, d)) * Math.sin(s * 2.15 + side * 0.9 + 2 * noise(x * 0.35, z * 0.35)); // 빨래판처럼 골이 진 길. 비스듬해서 좌우로도 흔들린다
  y += 2 * k * k * (1 - ss(0.7 * k, 1.8 * k + 0.01, d)); // 갈림길 가운데 둔덕
  y -= (0.22 + 0.3 * (noise(x * 1.1, z * 1.1) - 0.5)) * bogK(s) * (1 - ss(3, 6, d)); // 깊은 진창
  y += (0.16 + 0.3 * noise(x * 0.75, z * 0.75)) * driftK(s) * (1 - ss(4, 7, d));
  y -= 0.85 * pondK(s) * (1 - ss(3.5, 8, d));                  // 웅덩이
  for (const p of poolsNear(s)) y += (b - 0.3 - y) * zone([p.s - 4, p.s - 2, p.s + 2, p.s + 4], s) * (1 - (p.off ? ss(1.3, 2.1, Math.abs(side - p.off)) : ss(1.8, 3.2, d)));
  for (const c of STAGE.canals) {
    const near = ss(c.a - 4, c.a - 1, s) * (1 - ss(c.b + 1, c.b + 4, s)) * (1 - ss(2.5, 5, d));
    y += (b - y) * near;                                                  // 다리 앞뒤는 평평하게
    const k = canalK(c, s); y += (b - (c.levee ? PADDY_DEPTH : CANAL_DEPTH) + (c.levee ? 0.1 : 0.3) * noise(x * 0.5, z * 0.5) - y) * k;
    if (c.levee) y += 0.8 * k * Math.exp(-(((d - 14) / 0.7) ** 2)); // 논과 논 사이의 두렁
  }
  return y;
}
// 다리 상판 높이. 다리 위가 아니면 null
export function deck(x, z, pad = 0) {
  const s = -z;
  for (const c of STAGE.canals) if (s > c.a - (c.jump ? RAMP : 0.4) && s < (c.jump ? c.a + 0.3 : c.b + 0.4)) {
    const side = pathDist(x, s) - (c.levee ? leveeOff(s) : 0); if (Math.abs(side) > c.half + pad) return null;
    if (c.jump) return base(s) + 0.05 + RAMP_H * clamp((s - c.a + RAMP) / RAMP, 0, 1) ** 1.5;
    const t = clamp((s - c.a) / (c.b - c.a), 0, 1), k = Math.sin(Math.PI * t);
    return base(s) + 0.05 + c.arch * k * k + c.bank * side * k;
  }
  return null;
}
// 언 물의 윗면. 얼지 않은 코스나 물이 없는 곳은 -Infinity
const iceTop = s => { if (!STAGE.frozen) return -Infinity; const [p0, , , p1] = STAGE.pond, c = STAGE.canals.find(q => s > q.a && s < q.b); return c ? canalWater(c) : s > p0 - 4 && s < p1 + 4 ? WATER_Y : -Infinity; };
export const height = (x, z) => { const g = Math.max(ground(x, z), iceTop(-z)), d = STAGE.canals.length ? deck(x, z) : null; return d === null ? g : Math.max(g, d); };
// 다리에서 떨어져 도랑에 빠졌는가
export function inCanal(x, z) { const s = -z; return STAGE.canals.some(c => s > c.a && s < c.b && deck(x, z) === null && ground(x, z) < canalWater(c) - 0.2); }

export const iceAt = (x, s) => Math.max(0, ...(STAGE.ice ?? []).map(q => zone(q, s))) * (1 - ss(3.4, 4.6, Math.abs(pathDist(x, s)) + noise(x * 0.7, s * 0.7) - 0.5));
// 다람쥐 걸음: 도토리를 밀고 들어와 stop 자리에서 숨을 고르고(0.42~0.58) 다시 밀고 나간다
const shove = (u, w, stop) => (u < 0.42 ? -w + (stop + w) * (1 - (1 - u / 0.42) ** 1.5) : u < 0.58 ? stop : stop + (w - stop) * ((u - 0.58) / 0.42) ** 1.5);
// 눈덩이 길: 한쪽 언덕에서 놓으면 경사를 따라 빨라져 길을 가르고, 같은 높이까지 반대 언덕을 오른 뒤 되돌아온다.
// 실제 땅 모양으로 한 번 굴려 본 자리를 표로 남긴다. 시간만으로 정해지는 것은 다른 장애물과 같다
const swings = new WeakMap();
function swing(o) {
  if (swings.has(o)) return swings.get(o);
  const n = Math.hypot(1, pathDx(o.s)), STEP = 0.1, side = dir => { // 가운데에서 바깥으로 갈수록 낮아지지 않게 고른 언덕
    const h = [0]; for (let i = 1; i <= 85; i++) { let y = 0; for (const e of [-0.6, -0.2, 0.2, 0.6]) { const d = dir * i * STEP + e; y += ground(pathX(o.s) + d / n, -o.s + d * pathDx(o.s) / n) / 4; } h.push(y); }
    const y0 = h[1]; h[0] = y0; for (let i = 1; i <= 85; i++) h[i] = Math.max(h[i], h[i - 1] + 0.002); return h.map(y => y - y0);
  };
  const L = side(-1), R = side(1), top = Math.min(L[76], R[76]), at = x => { const h = x < 0 ? L : R, f = Math.min(84.99, Math.abs(x) / STEP), i = f | 0; return h[i] + (h[i + 1] - h[i]) * (f - i); };
  let x = -L.findIndex(y => y >= top) * STEP, v = 0; const xs = [x];
  for (let i = 0; i < 9000; i++) { v -= (at(x + 0.05) - at(x - 0.05)) / 0.1 * 0.01; if (v <= 0 && x > 0) break; x = clamp(x + v * 0.01, -8.4, 8.4); xs.push(x); }
  let fast = 0; for (let i = 1; i < xs.length; i++) fast = Math.max(fast, xs[i] - xs[i - 1]);
  const w = { xs, fast }; swings.set(o, w); return w;
}
function rollAt(o, u) {
  const { xs, fast } = swing(o), q = (u + (o.dir < 0 ? 0.5 : 0)) % 1, go = q < 0.5, f = (go ? q * 2 : 2 - q * 2) * (xs.length - 1), i = Math.min(xs.length - 2, f | 0), step = xs[i + 1] - xs[i];
  return { side: xs[i] + step * (f - i), dir: go ? 1 : -1, fast: step / fast };
}
// 움직이는 장애물의 지금 자리. 시간만으로 정해져서 물리와 그림이 어긋나지 않는다. k: 나타난 정도(0~1)
// 밭 한 줄: 빈틈(gap) 양옆으로 심긴 채소. 밟으면 뭉개지고 느려진다
export const CROP_EDGE = 5; // 밭에서 차가 갈 수 있는 폭
const cropsAt = o => [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6].map(i => { const side = o.gap + Math.sign(i) * (0.75 + Math.abs(i)), n = Math.hypot(1, pathDx(o.s)); return { x: pathX(o.s) + side / n, z: -o.s + side * pathDx(o.s) / n, side, r: 0.42, k: Math.abs(side) < 6.2 ? 1 : 0 }; }).filter(p => p.k);
// 홍시: 매달려 있다가(warn: 곧 떨어짐) 떨어져서(y: 높이) 바닥에 한동안 끈적하게 남는다(splat)
export const DROP_H = 4.6;
export function dropAt(o, time) {
  const u = ((time / o.t + o.p) % 1 + 1) % 1, n = Math.hypot(1, pathDx(o.s)), f = clamp((u - 0.42) / 0.1, 0, 1);
  return { x: pathX(o.s) + o.side / n, z: -o.s + o.side * pathDx(o.s) / n, side: o.side, r: 0.95, y: DROP_H * (1 - f * f), warn: ss(0.18, 0.42, u) * (u < 0.52 ? 1 : 0), falling: u > 0.42 && u < 0.52, splat: u >= 0.52 ? 1 - ss(0.88, 0.97, u) : 0 };
}
export const MOVER_R = { snail: 0.85, chestnut: 0.6, snowball: 0.72, acorn: 0.56, squirrel: 0.56 };
// 부딪히는 원들 [앞에서 떨어진 거리, 반지름]. 다람쥐는 앞의 도토리와 뒤의 몸, 두 개다
const PARTS = { squirrel: [[0, 0.56], [1.25, 0.42]] };
// 돌 줄은 언덕에서 길 가운데를 조금 넘는 곳까지 이어져, 곧장 가면 반드시 부딪힌다. [가운데에서 막힌 쪽으로 떨어진 거리, 반지름]
const ROW = [[0.75, 0.86], [2.3, 1], [3.9, 0.92], [5.7, 1.05], [7.5, 0.95]];
const rocksAt = o => ROW.map(([d, r], i) => { const side = -o.open * d, s = o.s + (noise(i * 3.7, o.s) - 0.5) * 0.7, n = Math.hypot(1, pathDx(s)); return { x: pathX(s) + side / n, z: -s + side * pathDx(s) / n, side, r, k: 1 }; });
export const gateOpen = (o, time) => {
  const u = ((time / o.t + o.p) % 1 + 1) % 1;
  return zone([0.25, 0.35, 0.72, 0.82], u);
};
export const NEW_MOVERS = new Set(['gate', 'duck', 'log']);
function farmParts(o, time) {
  const u = ((time / o.t + o.p) % 1 + 1) % 1;
  const point = (side, r, k = 1) => {
    const n = Math.hypot(1, pathDx(o.s));
    return { x: pathX(o.s) + side / n, z: -o.s + side * pathDx(o.s) / n, side, r, k };
  };
  if (o.kind === 'gate') {
    const closed = gateOpen(o, time) < 0.9;
    return Array.from({ length: 19 }, (_, i) => point(i - 9, 0.54, Math.abs(i - 9) >= 5 || closed ? 1 : 0));
  }
  if (o.kind === 'duck') return [0.55, 0.32, 0.32, 0.32].map((r, i) => point(20 * u - 8 - i * 1.25, r, zone([0, 0.08, 0.92, 1], u)));
  const p = point(17 * u - 8.5, 0.58, zone([0, 0.06, 0.94, 1], u)), yaw = pathYaw(o.s);
  return [0, -0.85, 0.85].map(d => ({ ...p, x: p.x + d * Math.sin(yaw), z: p.z + d * Math.cos(yaw) }));
}
export const partsAt = (o, time) => NEW_MOVERS.has(o.kind) ? farmParts(o, time) : o.kind === 'rock' ? rocksAt(o) : o.kind === 'crop' ? cropsAt(o) : o.kind === 'persimmon' ? [dropAt(o, time)].map(p => ({ ...p, k: p.splat })) : (PARTS[o.kind] ?? [[0, MOVER_R[o.kind]]]).map(([back, r]) => moverAt(o, time, back, r));
export function moverAt(o, time, back = 0, r = MOVER_R[o.kind]) {
  const u = (time / o.t + o.p) % 1, snail = o.kind === 'snail', walk = o.kind === 'squirrel', w = snail ? 4.3 : 7.5;
  const ball = o.kind === 'snowball' ? rollAt(o, u) : null;
  const side = ball ? ball.side : snail ? w * (u < 0.5 ? 4 * u - 1 : 3 - 4 * u) : o.dir * ((walk ? shove(u, w, o.stop ?? 0) : w * (2 * u - 1)) - back); // 달팽이는 오가고, 나머지는 한쪽으로 구른다
  const n = Math.hypot(1, pathDx(o.s)), x = pathX(o.s) + side / n, z = -o.s + side * pathDx(o.s) / n;
  return { x, z, side, dir: ball ? ball.dir : snail ? (u < 0.5 ? 1 : -1) : o.dir, fast: ball?.fast, r, push: walk ? 1 - ss(0.36, 0.42, u) * (1 - ss(0.58, 0.64, u)) : 1, k: snail || ball ? 1 : ss(0, 0.08, u) * (1 - ss(0.92, 1, u)) };
}
// grip/lowGrip: 고속/저속 기어 접지, drag: 속도 비례 저항
export const SURFACES = {
  dry:    { grip: 1.0,  lowGrip: 1.0,  drag: 0.12 },
  gravel: { grip: 0.85, lowGrip: 0.95, drag: 0.22 },
  mud:    { grip: 0.42, lowGrip: 0.85, drag: 0.5 },
  water:  { grip: 0.6,  lowGrip: 0.85, drag: 0.75 },
  slush:  { grip: 0.7, lowGrip: 0.92, drag: 0.22 }, // 비에 젖어 질퍽한 길
  grass:  { grip: 0.75, lowGrip: 0.9,  drag: 0.9 },
  ice:    { grip: 0.11, lowGrip: 0.26, drag: 0.03 },
  frozen: { grip: 0.07, lowGrip: 0.24, drag: 0.02 }, // 꽁꽁 언 웅덩이
  bog:    { grip: 0.45, lowGrip: 0.85, drag: 0.5 }, // 깊은 진창. 힘이 모자란 차는 못 지나간다
  drift:  { grip: 0.5, lowGrip: 0.9, drag: 0.8 },   // 깊은 눈
  wood:   { grip: 0.9,  lowGrip: 1.0,  drag: 0.1 },
};
export function surfaceAt(x, z) {
  const s = -z, [p0, , , p1] = STAGE.pond;
  if (STAGE.canals.length && deck(x, z) !== null) return !leveeAt(s) ? 'wood' : STAGE.soggy || STAGE.frozen ? 'slush' : 'dry';
  if ((s > p0 - 4 && s < p1 + 4 && ground(x, z) < WATER_Y - 0.03) || inCanal(x, z)) return STAGE.frozen ? 'frozen' : 'water';
  if (STAGE.bogs?.some(([a, b]) => s > a && s < b)) return 'bog';
  if (pools().some(p => Math.abs(s - p.s) < 4 && (!p.off || Math.abs(pathDist(x, s) - p.off) < 2.2) && ground(x, z) < puddleY(p.s) - 0.03)) return 'water';
  const fork = forkAt(s);
  if (fork && forkK(s) > 0.6 && Math.sign(pathDist(x, s)) !== fork.water) return 'mud'; // 물이 없는 갈래는 진흙길
  if (bypassAt(s) && Math.abs(bypassDist(x, s)) < Math.abs(pathDist(x, s))) return Math.abs(bypassDist(x, s)) > 4.2 ? 'grass' : 'dry';
  if (Math.abs(pathDist(x, s)) > 4.2 + LANE * forkK(s) && houseDist(x, z) > 13) return 'grass';
  if (STAGE.drifts && driftK(s) > 0.5) return 'drift';
  if (STAGE.ice && iceAt(x, s) > 0.5) return 'ice';
  if (mudK(s) > 0.4) return 'mud';
  if (gravelK(s) > 0.4 || (STAGE.bypass && roughAt(s) > 0.4) || fieldK(s) > 0.5) return 'gravel';
  return STAGE.soggy ? 'slush' : 'dry';
}
// 지형 셰이더용 혼합값 [진흙, 자갈, 이끼, 젖음]
export function blendAt(x, z, y = ground(x, z)) {
  const s = -z, d = Math.abs(pathDist(x, s)), [p0, , , p1] = STAGE.pond;
  let shore = s > p0 - 7 && s < p1 + 6 ? 1 - ss(WATER_Y, WATER_Y + 0.35, y) : 0;
  for (const c of STAGE.canals) if (s > c.a - 1 && s < c.b + 1) shore = Math.max(shore, 1 - ss(canalWater(c), canalWater(c) + 0.7, y));
  for (const p of poolsNear(s)) shore = Math.max(shore, 1 - ss(puddleY(p.s), puddleY(p.s) + 0.25, y));
  if (STAGE.frozen) shore *= 0.3; // 언 물가는 질척이지 않고 눈이 쌓인다
  // 질퍽한 길: 바퀴 자국과 움푹한 곳에 진흙과 빗물이 고인다
  const soak = STAGE.soggy ? (1 - ss(3.2, 5.5, d)) * Math.min(1, 0.45 + 0.5 * ss(0.3, 0.7, noise(x * 0.55 + 4, z * 0.4)) + 0.4 * Math.exp(-(((d - 0.8) / 0.4) ** 2))) : 0;
  const k = forkK(s), e = Math.min(laneDist(d, k), Math.abs(bypassDist(x, s))), f = forkAt(s), field = fieldK(s), stony = STAGE.bypass ? roughAt(s) : 0, branch = f && Math.sign(pathDist(x, s)) !== f.water ? k * (1 - ss(1.2, 2.2, e)) : 0;
  const mud = Math.max(mudK(s) * (1 - ss(3, 6, d)), shore, soak, branch, 0.7 * field * (1 - ss(11, 15, d)), bogK(s) * (1 - ss(3.5, 6, d)));
  const moss = ss(2.2, 5, e * (1 + k * 0.6) + noise(x * 0.6, z * 0.6) * 2 - 1) * ss(8, 15, houseDist(x, z)) * (1 - shore) * (1 - field * (1 - ss(11, 15, d)));
  return [mud, Math.max(gravelK(s), stony) * (1 - ss(3, 5, d)), Math.max(moss, driftK(s)), Math.max(shore, mud * (0.55 + 0.45 * noise(x * 0.7, z * 0.7)) * (1 - 0.75 * field))];
}
setStage(0);

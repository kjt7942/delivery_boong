// 주행 중 미니맵: 투명한 캔버스에 앞쪽 길, 갈림길, 진창, 물, 다리, 장애물, 도착점만 그린다 (전체 진행은 위쪽 막대가 맡는다)
import { STAGE, pathX, pathDx, forkK, LANE, partsAt, bypassX, bypassAt, leveeOff } from './track.js';

const LOOK_BACK = 16;
const LOOK_AHEAD = 72;
const VIEW_SPAN = LOOK_BACK + LOOK_AHEAD;

const MOVER_STYLE = {
  snail: { fill: '#eba034', stroke: '#fffaec', shape: 'dot' },
  chestnut: { fill: '#8a4620', stroke: '#fffaec', shape: 'dot' },
  acorn: { fill: '#a65d28', stroke: '#fffaec', shape: 'dot' },
  squirrel: { fill: '#d86924', stroke: '#fffaec', shape: 'dot' },
  snowball: { fill: '#f2fbff', stroke: '#3c96c4', shape: 'dot' },
};
const DEFAULT_MOVER = { fill: '#e8502f', stroke: '#fffaec', shape: 'diamond' };

function roadPt(s, side = 0) {
  const x0 = pathX(s);
  if (!side) return [x0, s];
  const dx = pathDx(s);
  const n = Math.hypot(1, dx);
  return [x0 + side / n, s - (side * dx) / n];
}

function safePartsAt(o, time) {
  try {
    const list = partsAt(o, time);
    if (!Array.isArray(list)) return null;
    const valid = list.filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.z));
    return valid.length ? valid : null;
  } catch {
    return null;
  }
}

export function createMinimap(canvas) {
  if (!canvas) return { update() {}, resize() {} };
  const ctx = canvas.getContext('2d');
  let pw = 0, ph = 0, w = 0, h = 0, dpr = 1, stale = true;
  new ResizeObserver(() => { stale = true; }).observe(canvas); // 크기를 매 프레임 물으면 화면 배치를 다시 계산하느라 느리다

  function syncSize() {
    if (!stale) return true;
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    if (!cw || !ch) return false;
    const nextDpr = Math.min(devicePixelRatio || 1, 2);
    const nextW = Math.round(cw * nextDpr);
    const nextH = Math.round(ch * nextDpr);
    if (nextW !== pw || nextH !== ph || cw !== w || ch !== h || nextDpr !== dpr) {
      pw = nextW; ph = nextH; w = cw; h = ch; dpr = nextDpr;
      canvas.width = pw;
      canvas.height = ph;
    }
    stale = false;
    return true;
  }

  function update(sim, drive) {
    const show = Boolean(drive);
    if (canvas.hidden === show) canvas.hidden = !show;
    if (!show || !syncSize()) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, w, h);
    const compact = w < 110, mx = 2, my = 2, mw = w - 4, mh = h - 4;

    const ps = -sim.z;
    const goal = STAGE.goal || 1;
    const sMin = ps - LOOK_BACK;
    const sMax = ps + LOOK_AHEAD;
    const forks = STAGE.forks ?? [];
    const bogs = STAGE.bogs ?? [];
    const canals = STAGE.canals ?? [];
    const movers = [...(STAGE.movers ?? []), ...(STAGE.farmMovers ?? [])];
    const iceList = STAGE.ice ?? [];
    const puddles = STAGE.puddles ?? [];

    // 2. 보이는 구간의 도로 중심과 좌우 폭 계산 (항상 화면 안에 들어오게)
    let sumX = 0, minX = sim.x, maxX = sim.x;
    const SAMPLES = 44;
    for (let i = 0; i <= SAMPLES; i++) {
      const s = sMin + (VIEW_SPAN * i) / SAMPLES;
      const x = pathX(s);
      const fk = forkK(s) * LANE;
      sumX += x;
      if (x - fk < minX) minX = x - fk;
      if (x + fk > maxX) maxX = x + fk;
      if (bypassAt(s)) { minX = Math.min(minX, bypassX(s)); maxX = Math.max(maxX, bypassX(s)); }
    }
    const centerX = sumX / (SAMPLES + 1);
    const maxOffset = Math.max(Math.abs(minX - centerX), Math.abs(maxX - centerX)) + 7;
    const baseScale = mh / VIEW_SPAN;
    const scaleX = maxOffset > 0 ? Math.min(baseScale, (mw * 0.48) / maxOffset) : baseScale;
    const scaleY = baseScale;

    const toX = wx => mx + mw * 0.5 + (wx - centerX) * scaleX;
    const toY = ws => my + mh - (ws - sMin) * scaleY;
    const roadW = Math.max(6.2, 4.3 * scaleX);
    const edgeW = roadW + 2.8;

    function traceSpan(a, b, sideFn, step = 1.5, xFn = null) {
      const lo = Math.max(a, sMin - 4);
      const hi = Math.min(b, sMax + 4);
      if (hi <= lo) return false;
      const steps = Math.max(2, Math.ceil((hi - lo) / step));
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const s = lo + ((hi - lo) * i) / steps;
        const [wx, ws] = xFn ? [xFn(s), s] : roadPt(s, sideFn ? sideFn(s) : 0);
        const cx = toX(wx), cy = toY(ws);
        if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
      }
      return true;
    }

    ctx.save();

    // 3a. 도랑(다리 아래 물줄기: 중간 기울기 기준으로 균일 폭, 다리 옆으로 조금만)
    const waterFill = STAGE.frozen ? '#c5ebff' : '#4aa3cf';
    const waterEdge = STAGE.frozen ? '#84bedb' : '#2d7ea6';
    for (const c of canals) {
      if (c.b < sMin - 4 || c.a > sMax + 4) continue;
      const sMid = (c.a + c.b) * 0.5;
      const dx = pathDx(sMid), n = Math.hypot(1, dx);
      const nx = 1 / n, ns = -dx / n, reach = 6;
      const xa = pathX(c.a), xb = pathX(c.b);
      ctx.beginPath();
      ctx.moveTo(toX(xa - nx * reach), toY(c.a - ns * reach));
      ctx.lineTo(toX(xa + nx * reach), toY(c.a + ns * reach));
      ctx.lineTo(toX(xb + nx * reach), toY(c.b + ns * reach));
      ctx.lineTo(toX(xb - nx * reach), toY(c.b - ns * reach));
      ctx.closePath();
      ctx.fillStyle = waterFill;
      ctx.fill();
      ctx.strokeStyle = waterEdge;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // 3b. 기본 길 + 갈림길 (갈림길 구간은 두 갈래로 분리해 가운데 둔덕이 보이게)
    const visForks = forks.filter(f => f.b >= sMin - 4 && f.a <= sMax + 4).sort((a, b) => a.a - b.a);
    const roadStart = Math.max(-4, sMin - 4);
    const roadEnd = Math.min(goal + 2.5, sMax + 4);
    const singleSegs = [];
    let cursor = roadStart;
    for (const f of visForks) {
      if (f.a > cursor) singleSegs.push([cursor, Math.min(f.a + 1, roadEnd)]);
      cursor = Math.max(cursor, f.b - 1);
    }
    if (cursor < roadEnd) singleSegs.push([cursor, roadEnd]);

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 길 테두리(흙길 가장자리)
    ctx.strokeStyle = '#9c855c';
    ctx.lineWidth = edgeW;
    for (const [a, b] of singleSegs) if (traceSpan(a, b, null)) ctx.stroke();
    for (const f of visForks) {
      for (const dir of [-1, 1]) {
        if (traceSpan(f.a, f.b, s => dir * LANE * forkK(s))) ctx.stroke();
      }
    }

    const loops = (STAGE.bypass ?? []).filter(f => f.b >= sMin - 4 && f.a <= sMax + 4);
    for (const f of loops) if (traceSpan(f.a + 0.1, f.b - 0.1, null, 1.5, bypassX)) ctx.stroke();

    // 길 안쪽(크림빛 흙길)
    ctx.strokeStyle = '#f6e8c8';
    ctx.lineWidth = roadW;
    for (const [a, b] of singleSegs) if (traceSpan(a, b, null)) ctx.stroke();
    for (const f of visForks) {
      for (const dir of [-1, 1]) {
        if (traceSpan(f.a, f.b, s => dir * LANE * forkK(s))) ctx.stroke();
      }
    }

    for (const f of loops) if (traceSpan(f.a + 0.1, f.b - 0.1, null, 1.5, bypassX)) ctx.stroke();
    // 바위 지름길은 회색 점선, 채소밭은 초록
    for (const f of loops) {
      ctx.save(); ctx.strokeStyle = '#7d766a'; ctx.lineWidth = roadW * 0.8; ctx.lineCap = 'butt'; ctx.setLineDash([3, 2.5]);
      if (traceSpan(f.a + 9, f.b - 9, null)) ctx.stroke(); ctx.restore();
    }
    ctx.strokeStyle = '#7fb84a';
    for (const [a, b] of STAGE.fields ?? []) if (b >= sMin - 4 && a <= sMax + 4 && traceSpan(a, b, null)) ctx.stroke();

    // 진흙 구간(STAGE.mud)과 울퉁불퉁한 구간(STAGE.rough, 바위 지름길 안쪽은 제외)
    if (STAGE.mud) {
      const [m0, m1, m2, m3] = STAGE.mud;
      const ma = (m0 + m1) * 0.5, mb = (m2 + m3) * 0.5;
      if (mb >= sMin - 4 && ma <= sMax + 4) {
        ctx.strokeStyle = '#8e5c32';
        ctx.lineWidth = roadW * 0.88;
        if (traceSpan(ma, mb, null)) ctx.stroke();
      }
    }
    for (const [a, b] of STAGE.rough ?? []) {
      if (b < sMin - 4 || a > sMax + 4 || loops.some(f => a >= f.a && b <= f.b)) continue;
      ctx.save();
      ctx.strokeStyle = '#7d766a';
      ctx.lineWidth = roadW * 0.8;
      ctx.lineCap = 'butt';
      ctx.setLineDash([3, 2.5]);
      if (traceSpan(a, b, null)) ctx.stroke();
      ctx.restore();
    }

    // 3c. 갈림길 세부 표시 (물 쪽에 파란 웅덩이 + 물방울, 반대쪽에 진흙길)
    for (const f of visForks) {
      const wDir = f.water >= 0 ? 1 : -1;
      const mDir = -wDir;
      // 진흙 갈래
      ctx.strokeStyle = '#8e5c32';
      ctx.lineWidth = roadW * 0.88;
      if (traceSpan(f.a + 4, f.b - 4, s => mDir * LANE * forkK(s))) ctx.stroke();

      // 물 갈래 강조 + 물웅덩이
      const sMid = (f.a + f.b) * 0.5;
      const [wx, ws] = roadPt(sMid, wDir * LANE);
      const cx = toX(wx), cy = toY(ws);
      const rx = Math.max(3.6, 2.1 * scaleX);
      const ry = Math.max(5.5, 3.6 * scaleY);
      ctx.fillStyle = STAGE.frozen ? '#c5ebff' : '#45a6d4';
      ctx.strokeStyle = '#fffaec';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 반짝임 점
      ctx.fillStyle = '#e5f8ff';
      ctx.beginPath();
      ctx.arc(cx - rx * 0.28, cy - ry * 0.25, Math.max(1.1, rx * 0.26), 0, Math.PI * 2);
      ctx.fill();
    }

    // 3d. 큰 웅덩이, 작은 물웅덩이, 빙판
    if (STAGE.pond) {
      const [, p1, p2] = STAGE.pond;
      if (p2 >= sMin - 4 && p1 <= sMax + 4) {
        if (STAGE.frozen) {
          ctx.strokeStyle = '#68aed0';
          ctx.lineWidth = roadW * 1.15 + 2.2;
          if (traceSpan(p1, p2, null)) ctx.stroke();
        }
        ctx.strokeStyle = STAGE.frozen ? '#c5ebff' : '#4ea9d6';
        ctx.lineWidth = roadW * 1.15;
        if (traceSpan(p1, p2, null)) ctx.stroke();
      }
    }
    for (const ps0 of puddles) {
      if (ps0 < sMin - 4 || ps0 > sMax + 4) continue;
      const [wx, ws] = roadPt(ps0, 0);
      ctx.fillStyle = '#4ea9d6';
      ctx.beginPath();
      ctx.ellipse(toX(wx), toY(ws), Math.max(2.6, 1.6 * scaleX), Math.max(3.8, 2.3 * scaleY), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const q of iceList) {
      if (q[3] < sMin - 4 || q[0] > sMax + 4) continue;
      ctx.strokeStyle = '#68aed0';
      ctx.lineWidth = roadW * 1.05;
      if (traceSpan(q[0], q[3], null)) ctx.stroke();
      ctx.strokeStyle = '#dcf5ff';
      ctx.lineWidth = roadW * 0.78;
      if (traceSpan(q[0], q[3], null)) ctx.stroke();
    }

    // 3e. 진창 (STAGE.bogs)
    for (const [a, b] of bogs) {
      if (b < sMin - 4 || a > sMax + 4) continue;
      ctx.strokeStyle = '#4f2b14';
      ctx.lineWidth = roadW * 1.25;
      if (traceSpan(a, b, null)) ctx.stroke();
      ctx.strokeStyle = '#7b4824';
      ctx.lineWidth = roadW * 0.9;
      if (traceSpan(a, b, null)) ctx.stroke();
      // 진창 얼룩 점
      ctx.fillStyle = '#4a2610';
      const lo = Math.max(a + 1.5, sMin - 2);
      const hi = Math.min(b - 1.5, sMax + 2);
      for (let s = lo, idx = 0; s <= hi; s += 3.6, idx++) {
        const [wx, ws] = roadPt(s, (idx % 2 ? 0.7 : -0.7));
        ctx.beginPath();
        ctx.arc(toX(wx), toY(ws), Math.max(1.2, 0.7 * scaleX), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 내리막 (STAGE.hills의 뒤쪽): 주황 길에 진행 방향 화살표
    for (const [, , a, b] of STAGE.hills ?? []) {
      if (b < sMin - 4 || a > sMax + 4) continue;
      ctx.lineCap = 'butt';
      ctx.strokeStyle = '#e8502f';
      ctx.lineWidth = roadW * 1.25;
      if (traceSpan(a, b, null)) ctx.stroke();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#fffaec';
      ctx.lineWidth = 1.6;
      for (let s = a + 3; s < b - 1; s += 5) {
        const x = toX(pathX(s)), y = toY(s), r = roadW * 0.32;
        ctx.beginPath();
        ctx.moveTo(x - r, y + r * 0.6);
        ctx.lineTo(x, y - r * 0.6);
        ctx.lineTo(x + r, y + r * 0.6);
        ctx.stroke();
      }
    }

    // 눈더미는 하얀 길
    for (const [a, b] of STAGE.drifts ?? []) if (b > sMin - 4 && a < sMax + 4) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = roadW * 1.15; if (traceSpan(a, b, null)) ctx.stroke(); }
    // 벌떼(겨울에는 큰 눈덩이) 구간은 노란 길, 쫓아오는 벌떼는 점으로
    for (const [a, b] of STAGE.bees ?? []) {
      if (b < sMin - 4 || a > sMax + 4) continue;
      ctx.strokeStyle = '#f6b21c'; ctx.lineWidth = roadW * 0.9;
      if (traceSpan(a, b, null)) ctx.stroke();
      if (sim.bee !== null && sim.bee > a - 10 && sim.bee < b) { ctx.fillStyle = '#2b1c10'; ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(toX(pathX(sim.bee)), toY(sim.bee), 3.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    }
    // 3f. 다리 상판 (도랑 물 위에 나무 널다리)
    for (const c of canals) {
      if (c.b < sMin - 4 || c.a > sMax + 4) continue;
      if (c.jump) continue; // 끊어진 다리는 물만 보인다
      if (c.levee) {
        ctx.strokeStyle = c.high ? '#d8742f' : '#a9743f'; ctx.lineWidth = Math.max(4, roadW * 0.62);
        if (traceSpan(c.a, c.b, leveeOff)) ctx.stroke();
        continue;
      }
      const bw = Math.max(5.4, (c.half ?? 1.55) * 2.2 * scaleX);
      ctx.lineCap = 'butt';
      ctx.strokeStyle = '#6c3e18';
      ctx.lineWidth = bw + 2.4;
      if (traceSpan(c.a, c.b, null)) ctx.stroke();
      ctx.strokeStyle = '#d69752';
      ctx.lineWidth = bw;
      if (traceSpan(c.a, c.b, null)) ctx.stroke();
      // 나무 판자 가로줄
      ctx.strokeStyle = '#8b5222';
      ctx.lineWidth = 1;
      const lo = Math.max(c.a + 1.2, sMin - 2);
      const hi = Math.min(c.b - 1.2, sMax + 2);
      for (let s = lo; s <= hi; s += 2.6) {
        const half = (c.half ?? 1.55) * 1.1;
        const pL = roadPt(s, -half), pR = roadPt(s, half);
        ctx.beginPath();
        ctx.moveTo(toX(pL[0]), toY(pL[1]));
        ctx.lineTo(toX(pR[0]), toY(pR[1]));
        ctx.stroke();
      }
      ctx.lineCap = 'round';
    }

    // 3g. 도착점 (STAGE.goal: 마당 + 체크무늬 결승선 + 작은 집 표식)
    if (goal >= sMin - 8 && goal <= sMax + 8) {
      const hx = toX(pathX(goal + 5));
      const hy = toY(goal + 5);
      // 집 앞 둥근 흙마당
      ctx.fillStyle = '#f6e8c8';
      ctx.strokeStyle = '#9c855c';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hx, hy, Math.max(7.5, roadW * 1.15), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const gx = toX(pathX(goal));
      const gy = toY(goal);
      const ang = Math.atan2(pathDx(goal) * scaleX, scaleY);
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(ang);
      const cols = 6, rows = 2;
      const cell = Math.max(2.6, (roadW * 1.4) / cols);
      const bw = cols * cell, bh = rows * cell;
      ctx.fillStyle = '#fffaec';
      ctx.fillRect(-bw * 0.5 - 1, -bh * 0.5 - 1, bw + 2, bh + 2);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#2a5626' : '#fffaec';
          ctx.fillRect(-bw * 0.5 + c * cell, -bh * 0.5 + r * cell, cell, cell);
        }
      }
      ctx.restore();

      // 도착 집 표식
      ctx.save();
      ctx.translate(hx, hy);
      ctx.fillStyle = '#fffaec';
      ctx.strokeStyle = '#2a5626';
      ctx.lineWidth = 1.4;
      ctx.fillRect(-4.5, -1, 9, 6.5);
      ctx.strokeRect(-4.5, -1, 9, 6.5);
      ctx.fillStyle = '#e8502f';
      ctx.beginPath();
      ctx.moveTo(-6, -0.5);
      ctx.lineTo(0, -6.5);
      ctx.lineTo(6, -0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 3h. 장애물 (STAGE.movers, 모르는 kind도 기본 표식)
    for (const o of movers) {
      if (o.s < sMin - 4 || o.s > sMax + 4) continue;
      if (o.kind === 'crop') { // 채소 줄: 빈틈만 비워 둔다
        ctx.strokeStyle = '#2f6a24'; ctx.lineWidth = 2;
        for (const [a, b] of [[-4.6, o.gap - 1.4], [o.gap + 1.4, 4.6]]) { const l = roadPt(o.s, a), r = roadPt(o.s, b); ctx.beginPath(); ctx.moveTo(toX(l[0]), toY(l[1])); ctx.lineTo(toX(r[0]), toY(r[1])); ctx.stroke(); }
        continue;
      }
      if (o.kind === 'persimmon') { for (const p of partsAt(o, sim.time)) if (p.k > 0.3) { ctx.fillStyle = '#f0641c'; ctx.strokeStyle = '#fffaec'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(toX(p.x), toY(-p.z), compact ? 2.4 : 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); } continue; }
      if (o.kind === 'rock') {
        const block = -(o.open || 1);
        for (const d of [0.8, 2.2, 3.6]) {
          const [wx, ws] = roadPt(o.s, block * d);
          ctx.fillStyle = '#686258';
          ctx.strokeStyle = '#fffaec';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(toX(wx), toY(ws), Math.max(2.3, 1.35 * scaleX), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        continue;
      }

      // 가로지르는 구간 표시선
      const pL = roadPt(o.s, -3.2), pR = roadPt(o.s, 3.2);
      ctx.save();
      ctx.strokeStyle = 'rgba(51, 64, 42, 0.34)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([2.5, 2.5]);
      ctx.beginPath();
      ctx.moveTo(toX(pL[0]), toY(pL[1]));
      ctx.lineTo(toX(pR[0]), toY(pR[1]));
      ctx.stroke();
      ctx.restore();

      const style = MOVER_STYLE[o.kind] ?? DEFAULT_MOVER;
      const parts = MOVER_STYLE[o.kind] ? safePartsAt(o, sim.time) : null;
      const visible = parts?.filter(p => (p.k ?? 1) >= 0.25);

      const drawMarker = (cx, cy, alpha = 1) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = style.fill;
        ctx.strokeStyle = style.stroke;
        ctx.lineWidth = 1.5;
        const r = compact ? 3.2 : 3.7;
        ctx.beginPath();
        if (style.shape === 'diamond') {
          ctx.moveTo(cx, cy - r * 1.15);
          ctx.lineTo(cx + r * 1.15, cy);
          ctx.lineTo(cx, cy + r * 1.15);
          ctx.lineTo(cx - r * 1.15, cy);
          ctx.closePath();
        } else {
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };

      if (visible && visible.length) {
        for (const p of visible) drawMarker(toX(p.x), toY(-p.z), 1);
      } else {
        const [wx, ws] = roadPt(o.s, 0);
        drawMarker(toX(wx), toY(ws), parts ? 0.45 : 1);
      }
    }

    // 3i. 내 차 위치와 방향 (앞이 위)
    const px = toX(sim.x);
    const py = toY(ps);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-sim.yaw);
    const pr = compact ? 6.5 : 7.4;
    // 부드러운 바닥 그림자
    ctx.fillStyle = 'rgba(29, 43, 23, 0.34)';
    ctx.beginPath();
    ctx.arc(0, 1.8, pr * 0.96, 0, Math.PI * 2);
    ctx.fill();
    // 화살표형 붕붕이 마커
    ctx.fillStyle = '#e8502f';
    ctx.strokeStyle = '#fffaec';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -pr * 1.15);
    ctx.lineTo(pr * 0.85, pr * 0.82);
    ctx.quadraticCurveTo(0, pr * 0.35, -pr * 0.85, pr * 0.82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 중앙 하이라이트
    ctx.fillStyle = '#ffc62e';
    ctx.beginPath();
    ctx.arc(0, pr * 0.05, pr * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  return {
    update,
    resize() { stale = true; syncSize(); },
  };
}

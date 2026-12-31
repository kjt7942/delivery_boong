// 느리면(want보다 낮은 0.5초 측정이 wait번 연속) 해상도를 단계적으로 낮춘다. 휴대폰은 화면이 끊기면 어지러워서 60프레임이 깨지는 즉시 조금씩 낮춘다. 두 번 낮춰도 빨라지지 않으면
// 픽셀 수가 원인이 아니므로(절전 30fps 제한 등) 원래 해상도로 되돌린다
// 화질은 세 단계다. high: 외장 그래픽카드, mid: 요즘 휴대폰과 요즘 내장그래픽, low: 느린 휴대폰과 오래된 내장그래픽
// 그래픽 이름으로 먼저 고르고, 이름보다 느리면 달려 보고 다음 코스부터 한 단계 낮춘다(stuck)
export function tierOf(name, phone) {
  const a = /Adreno\D*(\d+)/.exec(name), m = /Mali-(?:T|G)(\d+)/.exec(name);
  if (/SwiftShader|Basic Render|llvmpipe|PowerVR/i.test(name)) return 'low';
  if (a) return +a[1] < 650 ? 'low' : 'mid'; // 스냅드래곤 노트북(Adreno X1)도 mid
  if (m) return /Mali-T/.test(name) || +m[1] < 77 || +m[1] === 310 ? 'low' : 'mid'; // 갤럭시 S10이 Mali-G76
  if (phone) return 'mid';
  if (/Intel/.test(name)) return /Arc\D*[AB]\d{3}(?!V)/.test(name) ? 'high' : /Arc|Xe|or similar/.test(name) ? 'mid' : 'low'; // Arc A770, B580은 외장이다. 파이어폭스는 이름을 뭉뚱그려(or similar) 알려 준다
  if (/Radeon/.test(name)) return /Radeon(\(TM\))? (Graphics|Vega \d+ Graphics|\d{3}M)/.test(name) ? 'mid' : 'high'; // 외장은 RX, Pro
  return /Apple (M\d+|GPU)(?! (Pro|Max|Ultra))/.test(name) ? 'mid' : 'high';
}
const KEY = 'kkulsong-light', LOWER = { high: 'mid', mid: 'low' }, WEEK = 6048e5; // 우연히 느렸던 기기가 계속 낮은 화질로 남지 않게 일주일 뒤에는 다시 살핀다
export function pickTier(q, phone, name, store, now = Date.now()) {
  if (LOWER[q] || q === 'low') return phone && q === 'high' ? 'mid' : q; // 휴대폰의 보통 화질은 mid다
  const first = tierOf(name(), phone), [tier, at] = (store.getItem(KEY) ?? '').split(':'), rank = ['low', 'mid', 'high'];
  return now - at < WEEK && rank.indexOf(tier) >= 0 && rank.indexOf(tier) < rank.indexOf(first) ? tier : first;
}
export const stepDown = (tier, store, now = Date.now()) => { if (LOWER[tier]) store.setItem(KEY, `${LOWER[tier]}:${now}`); };
export function gpuName() {
  const gl = document.createElement('canvas').getContext('webgl', { powerPreference: 'high-performance' }); if (!gl) return '';
  const x = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); gl.getExtension('WEBGL_lose_context')?.loseContext(); return name;
}
export const LAPTOP = { want: 57, wait: 4, step: 0.85, min: 0.6, rest: 6 }; // 내장그래픽 PC
export const PHONE = { want: 57, wait: 3, step: 0.85, min: 1.1, rest: 6 }; // rest: 코스를 막 열었을 때 준비하느라 느린 3초는 세지 않는다
export function createAdapt(get, set, { want = 42, wait = 5, step = 0.8, min = 0.75, rest = 0 } = {}, stuck) { // stuck: 해상도를 낮춰도 50프레임이 안 될 때 부른다
  let slow = -rest, from = null, floor = want;
  return (fps, hidden) => {
    if (hidden || fps >= floor) { slow = 0; if (!hidden) from = null; return; }
    if (++slow < wait) return;
    slow = 0;
    if (from?.steps >= 2 && fps < from.fps * 1.1) { set(from.ratio); floor = from.fps * 0.75; from = null; if (fps < 50 && Math.abs(fps - 30) > 1) stuck?.(); return; } // 해상도 탓이 아니면 그릴 것이 많은 기기다. 딱 30은 절전 제한이라 뺀다
    const r = get(); if (r <= min) { if (fps < 50) stuck?.(); return; }
    from ??= { ratio: r, fps, steps: 0 }; from.steps++; set(Math.max(min, r * step));
  };
}

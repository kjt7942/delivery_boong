// 느리면(want보다 낮은 0.5초 측정이 wait번 연속) 해상도를 단계적으로 낮춘다. 휴대폰은 화면이 끊기면 어지러워서 60프레임이 깨지는 즉시 조금씩 낮춘다. 두 번 낮춰도 빨라지지 않으면
// 픽셀 수가 원인이 아니므로(절전 30fps 제한 등) 원래 해상도로 되돌린다
// 가벼운 화질로 시작할 휴대폰인가. 그래픽칩 이름으로 먼저 고르고(갤럭시 S10의 Mali-G76까지, Adreno는 600대 앞쪽까지), 이름으로 모르는 폰은 달려 보고 정한다(stuck)
export const weakGpu = name => { const a = /Adreno\D*(\d+)/.exec(name), m = /Mali-(?:T|G)(\d+)/.exec(name); return a ? +a[1] < 650 : m ? /Mali-T/.test(name) || +m[1] < 77 || +m[1] === 310 : /PowerVR/.test(name); };
export function gpuName() {
  const gl = document.createElement('canvas').getContext('webgl'); if (!gl) return '';
  const x = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); gl.getExtension('WEBGL_lose_context')?.loseContext(); return name;
}
export const PHONE = { want: 57, wait: 3, step: 0.85, min: 1.1, rest: 6 }; // rest: 코스를 막 열었을 때 준비하느라 느린 3초는 세지 않는다
export function createAdapt(get, set, { want = 42, wait = 5, step = 0.8, min = 0.75, rest = 0 } = {}, stuck) { // stuck: 끝까지 낮췄는데도 50프레임이 안 될 때 부른다
  let slow = -rest, from = null, floor = want;
  return (fps, hidden) => {
    if (hidden || fps >= floor) { slow = 0; if (!hidden) from = null; return; }
    if (++slow < wait) return;
    slow = 0;
    if (from?.steps >= 2 && fps < from.fps * 1.1) { set(from.ratio); floor = from.fps * 0.75; from = null; return; }
    const r = get(); if (r <= min) { if (fps < 50) stuck?.(); return; }
    from ??= { ratio: r, fps, steps: 0 }; from.steps++; set(Math.max(min, r * step));
  };
}

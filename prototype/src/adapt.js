// 느리면(0.5초 측정 5번 연속) 해상도를 단계적으로 낮춘다. 두 번 낮춰도 빨라지지 않으면
// 픽셀 수가 원인이 아니므로(절전 30fps 제한 등) 원래 해상도로 되돌린다
export function createAdapt(get, set) {
  let slow = 0, from = null, floor = 42;
  return (fps, hidden) => {
    if (hidden || fps >= floor) { slow = 0; if (!hidden) from = null; return; }
    if (++slow < 5) return;
    slow = 0;
    if (from?.steps >= 2 && fps < from.fps * 1.1) { set(from.ratio); floor = from.fps * 0.75; from = null; return; }
    const r = get(); if (r <= 0.75) return;
    from ??= { ratio: r, fps, steps: 0 }; from.steps++; set(Math.max(0.75, r * 0.8));
  };
}

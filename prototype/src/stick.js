// 조이스틱: 처음 댄 자리에서 밀어낸 거리(px)를 조향과 전진으로 바꾼다
export const REACH = 72; // 손잡이가 움직이는 반지름. 더 멀리 끌면 받침이 따라온다
const DEAD = 6, SLACK = 12, FULL = 64; // 조향을 무시하는 폭, 전진을 시작하는 거리, 끝까지 꺾는 거리
// 가운데 근처는 둔하게 꺾는다. 조금만 밀면 살짝 틀고, 끝까지 밀어야 크게 꺾인다
export function stickInput(dx, dy) {
  const steer = Math.sign(dx) * Math.min(1, Math.max(0, Math.abs(dx) - DEAD) / (FULL - DEAD)) ** 1.6;
  const down = dy > SLACK && dy > Math.abs(dx) * 1.2; // 옆으로 꺾다가 조금 처진 것은 후진이 아니다
  return { steer, go: Math.hypot(dx, dy) < SLACK ? 0 : down ? (dy > 30 ? -1 : 0) : 1 };
}

// 기어 조작의 핸들: 좌우로 민 거리(px)만 본다. 가운데 근처는 둔하게 꺾여 미세하게 맞추기 쉽다
export const WHEEL = 60; // 끝까지 꺾는 거리
export const wheelInput = dx => Math.sign(dx) * Math.min(1, Math.max(0, Math.abs(dx) - 4) / (WHEEL - 4)) ** 1.6;
// 기어 칸: 위에서부터 전진, 저속, 멈춤(물 보충), 후진. 손을 떼면 동력만 끊겨 미끄러지고(coast), 멈춤은 그대로 남아 물을 채운다
export const GEARS = [{ go: 1, low: false, brake: false }, { go: 1, low: true, brake: false }, { go: 0, low: false, brake: true }, { go: -1, low: false, brake: false }], STOP = 2;
export const coast = i => ({ ...GEARS[i], go: 0 });
// 레버 판의 위에서부터 잰 자리(0~1)가 몇 번째 칸인지. 지금 칸(cur)의 경계를 확실히 넘어야 바뀐다
export const notch = (f, cur) => (Math.abs(f * 4 - cur - 0.5) < 0.65 ? cur : Math.min(3, Math.max(0, Math.floor(f * 4))));

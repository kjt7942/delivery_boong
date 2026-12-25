// 조이스틱: 처음 댄 자리에서 밀어낸 거리(px)를 조향과 전진으로 바꾼다
export const REACH = 56; // 손잡이가 움직이는 반지름. 더 멀리 끌면 받침이 따라온다
const DEAD = 9, SLACK = 12, FULL = 46; // 조향을 무시하는 폭, 전진을 시작하는 거리, 끝까지 꺾는 거리
export function stickInput(dx, dy) {
  const steer = Math.sign(dx) * Math.min(1, Math.max(0, Math.abs(dx) - DEAD) / (FULL - DEAD));
  const down = dy > SLACK && dy > Math.abs(dx) * 1.2; // 옆으로 꺾다가 조금 처진 것은 후진이 아니다
  return { steer, go: Math.hypot(dx, dy) < SLACK ? 0 : down ? (dy > 30 ? -1 : 0) : 1 };
}

import { specOf } from './garage.js';
import { STAGE, downhillAt, fogAt, gateOpen } from './track.js';

export function stageHint(sim, save) {
  if (sim.phase !== 'drive') return '';
  const s = -sim.z, pass = STAGE.pass;
  if (pass && s > pass.a - 7 && s < pass.b) {
    return specOf(save).climb < pass.grade
      ? '이 고개는 튜닝이나 다음 차가 필요해요.'
      : '오르막이에요. 저속 기어로 올라가세요.';
  }
  if (downhillAt(s) || downhillAt(s + 7)) return '내리막이에요. 브레이크나 저속 기어로 짐을 지켜요.';
  const mover = STAGE.farmMovers?.find(o => s > o.s - 14 && s < o.s + 3);
  if (mover?.kind === 'gate') return gateOpen(mover, sim.time) >= 0.9 ? '농장 문이 열렸어요. 천천히 지나가세요.' : '농장 문이 열릴 때까지 기다리세요.';
  if (mover?.kind === 'duck') return '새끼 오리까지 모두 건넌 뒤 출발하세요.';
  if (mover?.kind === 'log') return '통나무가 지나간 뒤 출발하세요.';
  if (STAGE.canals.some(c => c.sway && s > c.a - 10 && s < c.b + 2)) return '흔들다리에서는 가운데로 천천히 가세요.';
  if (fogAt(s + 4) > 0.1) return '안개 속에서는 속도를 줄이고 길 가운데를 따라가세요.';
  return '';
}

import { specOf, CARS, OPTIONS } from './garage.js';
import { t } from './lang.js';
import { STAGE, LANE, fogAt, gateOpen, pathDist, pools, roughAt } from './track.js';

// 물을 보충하는 조작. touch: 터치 조작이 아니면 거짓, 기어 조작이면 'lever'
const fill = touch => (touch === 'lever' ? '레버를 멈춤에 두면' : t`멈춰서 ${touch ? '물방울 버튼을' : 'Space를'} 꾹 누르면`);

// 물웅덩이 앞이나 안에서의 안내. teach: 처음 코스들에서는 물이 넉넉해도 알려 준다
export function waterSpotHint(sim, touch, teach) {
  if (STAGE.frozen && !pools().length) return '';
  const s = -sim.z, need = teach ? 90 : 60;
  if (sim.surface === 'water') return sim.filling ? t`물 보충 중! 가득 찰 때까지 ${touch === 'lever' ? '기다리세요' : '계속 누르세요'}` : sim.steam < need ? t`여기서 ${fill(touch)} 물이 빨리 차요` : '';
  const side = pathDist(sim.x, s), near = a => a > s && a - s < 14;
  const ahead = !STAGE.frozen && near(STAGE.pond[1]) || pools().some(p => near(p.s - 2) && (!p.off || Math.abs(side - p.off) < LANE));
  return ahead && sim.steam < need ? STAGE.frozen ? '앞에 얼지 않은 온천이 있어요. 들어가서 멈추고 물을 보충하세요' : '앞에 물웅덩이가 있어요. 들어가서 멈추고 물을 보충하세요' : '';
}
// 물이 부족할 때의 경고. 증기 25 아래부터 실제로 느려진다
export function lowWaterHint(sim, touch) {
  if (sim.filling && sim.steam < 60) return STAGE.frozen ? '눈을 녹여 물을 보충하고 있어요' : '맨땅에서는 물이 천천히 차요. 물웅덩이에서는 5배 빨라요';
  if (sim.steam >= 25) return '';
  if (STAGE.frozen) return t`물이 부족해 느려졌어요. ${fill(touch)} 눈이 녹아 물이 차요`;
  const more = [STAGE.pond[1], ...pools().map(p => p.s)].some(p => p > -sim.z);
  return sim.steam < 8 || !more ? t`물이 부족해요! ${fill(touch)} 조금씩 차요` : '물이 부족해 느려졌어요. 다음 물웅덩이에서 꼭 보충하세요';
}

// 고개를 못 넘는 차에게: 부품으로 되면 부품을, 아니면 넘을 수 있는 가장 싼 차를 알려 준다
function passAdvice(save, grade) {
  const mine = save.opts[save.car], parts = ['boiler', 'tires'].filter(o => !mine.includes(o));
  if (specOf({ ...save, opts: { ...save.opts, [save.car]: [...mine, ...parts] } }).climb >= grade) return t`힘이 조금 모자라요. 차고에서 부품을 달아 보세요: ${parts.map(o => OPTIONS[o].name).join(', ')}`;
  const car = Object.values(CARS).find(c => c.spec.climb >= grade);
  return t`지금 차로는 이 오르막을 넘기 힘들어요. ${car.name}을 추천해요`;
}

function moverHint(sim) {
  const s = -sim.z, mover = STAGE.farmMovers?.find(o => s > o.s - 14 && s < o.s + 3);
  if (mover?.kind === 'gate') return gateOpen(mover, sim.time) >= 0.9 ? '농장 문이 열렸어요. 천천히 지나가세요' : '농장 문이 열릴 때까지 기다리세요';
  if (mover?.kind === 'duck') return '새끼 오리까지 모두 건넌 뒤 출발하세요';
  if (mover?.kind === 'log') return '통나무가 지나간 뒤 출발하세요';
  return '';
}
// 내리막 경고. 앞 언덕을 오르기 시작할 때(28 유닛 앞)부터 미리 알린다. 속도 5.2부터 짐이 튀기 시작한다
export function downhillHint(sim, touch) {
  const s = -sim.z, next = STAGE.hills?.find(([, , a, b]) => s >= a - 28 && s <= b);
  if (!next) return '';
  if (s < next[2]) return t`곧 급한 내리막이에요! 미리 ${touch === 'lever' ? '레버를 저속으로 내리세요' : touch ? '저속 버튼을 누르고 있으세요' : 'Shift를 눌러 저속 기어로 바꾸세요'}`;
  if (sim.speed > 5) return t`너무 빨라요! ${touch === 'lever' ? '레버를 멈춤으로 내려' : touch ? '멈춤 버튼으로' : 'Space로'} 속도를 줄이세요`;
  return moverHint(sim) || '내리막이에요. 저속 기어로 천천히 내려가세요';
}

// 꼭 빨리 달려야 하는 곳: 끊어진 다리와 벌떼
export function rushHint(sim) {
  const s = -sim.z, gap = STAGE.canals.find(c => c.jump && s > c.a - 28 && s < c.b + 1), zone = STAGE.bees?.find(([a, b]) => s > a - 16 && s < b);
  if (gap) return sim.leap || sim.speed >= gap.need ? '좋아요! 그대로 뛰어넘으세요' : '끊어진 다리예요! 더 빨리 달려 뛰어넘으세요';
  if (!zone) return '';
  if (STAGE.frozen) return s < zone[0] ? '곧 큰 눈덩이가 굴러와요! 멈추지 말고 달리세요' : sim.bee !== null && s - sim.bee < 4 ? '눈덩이가 바로 뒤에 있어요! 더 빨리 달리세요' : '큰 눈덩이가 쫓아와요! 계속 달리세요';
  if (s < zone[0]) return '곧 벌떼가 쫓아와요! 멈추지 말고 달리세요';
  return sim.bee !== null && s - sim.bee < 4 ? '벌떼가 바로 뒤에 있어요! 더 빨리 달리세요' : '벌떼가 쫓아와요! 계속 달리세요';
}
// 바위 지름길, 채소밭, 감나무
export function plotHint(sim) {
  const s = -sim.z, near = a => a - s < 15 && a > s - 5;
  if (sim.sticky > 0) return '끈적한 홍시를 밟아 느려졌어요. 물웅덩이에 들어가면 씻겨요';
  const split = STAGE.bypass?.find(f => near(f.a)), side = split?.dir > 0 ? '오른쪽' : '왼쪽';
  if (split) return t`갈림길! 곧장 가면 짧은 바위길, ${side}은 멀지만 편한 길이에요`;
  if (STAGE.bypass && Math.abs(pathDist(sim.x, s)) < 5 && roughAt(s + 3) > 0.1) return '울퉁불퉁한 바위길이에요. 천천히 가야 짐이 안 튀어요';
  if (STAGE.fields?.some(([a, b]) => s > a - 12 && s < b)) return '채소를 밟으면 느려지고 짐이 튀어요. 빈틈으로 지나가세요';
  if (STAGE.movers?.some(o => o.kind === 'persimmon' && o.s - s > -1 && o.s - s < 15)) return '홍시가 떨어져요! 바닥의 그림자를 피하세요';
  return '';
}

export function stageHint(sim, save) {
  if (sim.phase !== 'drive') return '';
  const s = -sim.z, pass = STAGE.pass;
  if (pass && s > pass.a - 7 && s < pass.b) return specOf(save).climb < pass.grade ? passAdvice(save, pass.grade) : '오르막이에요. 저속 기어로 올라가세요';
  const mover = moverHint(sim) || plotHint(sim); if (mover) return mover;
  const bank = STAGE.canals.find(c => c.levee && s > c.a - 12 && s < c.b); if (bank) return bank.high ? '높은 논둑길이에요. 떨어지지 않게 가운데로 가세요' : '좁은 논둑길이에요. 굽은 길을 따라 천천히 가세요';
  if (STAGE.canals.some(c => c.sway && s > c.a - 10 && s < c.b + 2)) return '흔들다리에서는 가운데로 천천히 가세요';
  if (STAGE.drifts?.some(([a, b]) => s > a - 10 && s < b)) return '깊은 눈더미예요. 저속 기어로 헤쳐 가세요';
  if (fogAt(s + 4) > 0.1) return STAGE.frozen ? '눈보라 때문에 앞이 안 보여요. 길 가운데를 따라 천천히 가세요' : '안개 속에서는 속도를 줄이고 길 가운데를 따라가세요';
  return '';
}

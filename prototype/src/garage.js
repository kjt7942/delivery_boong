// 차고: 차량, 옵션, 지갑. three.js와 DOM에 의존하지 않아 node에서 테스트한다.
// slip: 고속 기어로 진흙을 밟을 때 남는 힘, power: 가속, top: 최고 속도, steamUse: 증기 소모, wall: 난간 높이, mud: 진흙 접지 보정(0~1), soft: 짐칸에 전해지는 흔들림
import { t } from './lang.js';

export const CARS = {
  cub: { name: '크림 꼬마 픽업', desc: '힘이 약해요. 진흙 오르막에서는 저속 기어를 쓰세요', price: 0, color: 0xeedfb8, alt: 0xd9432f, spec: { climb: 0.300, power: 0.65, top: 0.72, steamUse: 1, wall: 0.4, slip: 0.2 } },
  mini: { name: '귤색 동글 픽업', desc: '힘이 조금 더 좋아요', price: 3000, color: 0xf29b26, alt: 0x8fcdb4, spec: { climb: 0.375, power: 0.82, top: 0.86, steamUse: 0.9, wall: 0.4 } },
  classic: { name: '하늘색 클래식 픽업', desc: '빠르고 물을 아껴 써요', price: 6700, color: 0x74b3c6, alt: 0xc9574a, spec: { climb: 0.450, power: 1.08, top: 1.08, steamUse: 0.8, wall: 0.4 } },
  // 여기부터 새 차. 뒤로 갈수록 세다
  trail: { name: '올리브 모험 픽업', desc: '새 차! 깊은 진창을 헤쳐 가요', price: 11000, color: 0x8a9a4b, alt: 0xd96a32, spec: { climb: 0.525, power: 1.15, top: 1.1, steamUse: 0.72, wall: 0.42 } },
  prism: { name: '은빛 각진 픽업', desc: '새 차! 더 깊은 진창도 문제없어요', price: 15300, color: 0xc4ccd2, alt: 0x6d5fa8, spec: { climb: 0.600, power: 1.22, top: 1.14, steamUse: 0.66, wall: 0.43 } },
  bigboy: { name: '파랑 왕발 픽업', desc: '새 차! 큰 덩치로 밀고 가요', price: 19500, color: 0x2f6fc4, alt: 0xc23b3b, spec: { climb: 0.675, power: 1.3, top: 1.18, steamUse: 0.6, wall: 0.45 } },
  hiker: { name: '주황 탐험 픽업', desc: '새 차! 험한 길에 강해요', price: 22000, color: 0xe8762c, alt: 0x2f8f7f, spec: { climb: 0.750, power: 1.4, top: 1.22, steamUse: 0.52, wall: 0.47 } },
  porter: { name: '하얀 일꾼 트럭', desc: '힘이 세고 물을 아껴 쓰는 일꾼이에요', price: 26000, color: 0xf4f6f4, alt: 0x3a7bd5, spec: { climb: 0.825, power: 1.5, top: 1.26, steamUse: 0.42, wall: 0.52 } },
  six: { name: '까만 육륜 대장', desc: '새 차! 바퀴가 여섯 개인 크고 긴 픽업이에요', price: 30000, color: 0x1b1d21, alt: 0xb3261e, spec: { climb: 0.900, power: 1.6, top: 1.3, steamUse: 0.36, wall: 0.56 } },
  tractor: { name: '초록 일등 트랙터', desc: '새 차! 큰 뒷바퀴로 어떤 비탈도 힘차게 올라요', price: 35000, color: 0x2f8f35, alt: 0x2369b8, spec: { climb: 0.975, power: 1.7, top: 1.32, steamUse: 0.31, wall: 0.6 } },
  monster: { name: '불꽃 황소 몬스터', desc: '새 차! 넓적한 왕발통 네 개로 달리는 몬스터트럭이에요', price: 40000, color: 0xd8261c, alt: 0x2b46b8, spec: { climb: 1.05, power: 1.8, top: 1.4, steamUse: 0.26, wall: 0.64, lift: 0.39 } },
};
export const OPTIONS = {
  rails: { name: '높은 난간', desc: '짐이 덜 떨어져요', price: 400 },
  boiler: { name: '큰 물통', desc: '물이 오래가고 오르막에서 힘이 세져요', price: 500 },
  tires: { name: '진흙 타이어', desc: '진흙에서 덜 미끄러지고 오르막을 더 잘 올라요', price: 500 },
  springs: { name: '튼튼한 서스펜션', desc: '짐이 덜 흔들려요', price: 600 },
  paint: { name: '새 색칠', desc: '색만 바꿔요', price: 200 },
};
export const STAGE_RATE = [1, 1.3, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14, 14.5, 15, 15.5, 16, 16.5, 17, 17.5, 17.5];
// 코스 네 개마다 다음 차가 필요하다. 33~35코스는 풀튜닝한 8번 차도 못 넘고 순정 9번 차부터 넘는다
export const carFor = i => Object.keys(CARS)[i >> 2];
export const reward = (stage, kept, all) => Math.round((kept * 100 + (kept === all ? 200 : 0)) * (STAGE_RATE[stage] ?? STAGE_RATE.at(-1))); // 새 코스는 마지막 배율

// v2: 8코스 자리에 도토리길이 들어와 첫눈 온 텃밭 기록을 한 칸 뒤로 옮긴다
const moved = ({ v, best = {} }) => { if (v === 2 || !best[7]) return best; const { 7: snow, ...rest } = best; return { ...rest, 8: snow }; };
export const newSave = () => ({ v: 2, money: 0, car: 'cub', cars: ['cub'], opts: Object.fromEntries(Object.keys(CARS).map(id => [id, []])), best: {} });
export function load(storage) {
  try {
    const s = JSON.parse(storage.getItem('kkulsong-garage'));
    if (Number.isFinite(s?.money) && CARS[s.car] && s.cars.includes(s.car) && s.opts) { const n = newSave(); return { ...s, opts: { ...n.opts, ...s.opts }, v: 2, best: moved(s) }; } // 새 차나 기록 칸이 없던 저장도 이어 쓴다
  } catch { /* 저장이 없거나 깨졌으면 새로 시작 */ }
  return newSave();
}
export const store = (storage, s) => { try { storage.setItem('kkulsong-garage', JSON.stringify(s)); } catch { /* 저장 불가(사생활 모드 등): 이번 판에서만 유지 */ } };

// 새로 사려면 바로 앞 차가 있어야 한다
export const lockedBy = (s, id) => { const ids = Object.keys(CARS), prev = ids[ids.indexOf(id) - 1]; return !s.cars.includes(id) && prev && !s.cars.includes(prev) ? prev : null; };
export const tierOf = id => Object.keys(CARS).indexOf(id);
// 첫 코스 말고는 앞 코스에서 별을 하나라도 받아야 열린다 (이미 깬 코스는 그대로 열려 있다)
Object.values(CARS).forEach((c, i) => { c.name = t`${i + 1}.${c.name}`; c.desc = t(c.desc); });
Object.values(OPTIONS).forEach(o => { o.name = t(o.name); o.desc = t(o.desc); }); // 화면에 보이는 이름 앞에 차 번호를 붙인다
export const carName = i => Object.values(CARS)[i].name;
export const isOpen = (s, i) => s.free || i === 0 || !!s.best[i] || s.best[i - 1]?.stars > 0;
// 새로 도전할 코스: 아직 못 깬 첫 코스. 모두 깼으면 마지막 코스
export const nextStage = (s, count) => { for (let i = 0; i < count; i++) if (!s.best[i]) return i; return count - 1; };
// 차를 사거나 갈아탄다. 잠겨 있거나 돈이 모자라면 false
export function pickCar(s, id) {
  if (!s.cars.includes(id)) { if (lockedBy(s, id) || s.money < CARS[id].price) return false; s.money -= CARS[id].price; s.cars.push(id); }
  s.car = id; return true;
}
export function buyOption(s, id, car = s.car) {
  const mine = s.opts[car];
  if (!s.cars.includes(car)) return false;
  if (mine.includes(id) || s.money < OPTIONS[id].price) return false;
  s.money -= OPTIONS[id].price; mine.push(id); return true;
}
export function specOf(s) {
  const has = id => s.opts[s.car].includes(id), c = CARS[s.car].spec;
  return { ...c, tier: tierOf(s.car), climb: c.climb + (has('boiler') ? 0.022 : 0) + (has('tires') ? 0.022 : 0), wall: c.wall + (has('rails') ? 0.1 : 0), steamUse: c.steamUse * (has('boiler') ? 0.85 : 1), mud: has('tires') ? 0.6 : 0, soft: has('springs') ? 0.75 : 1 };
}
export const lookOf = s => ({ car: s.car, color: s.opts[s.car].includes('paint') ? CARS[s.car].alt : CARS[s.car].color, opts: s.opts[s.car], wall: specOf(s).wall });

// 별: 도착 1개, 절반 넘게 지키면 2개, 하나도 안 흘리면 3개
export const starsOf = (kept, all) => (kept === 0 ? 0 : kept === all ? 3 : kept * 2 > all ? 2 : 1);
// 코스 기록: 별이 더 많거나, 별이 같고 더 빠르면 바꾼다. 새 기록이면 true
export function record(s, stage, kept, all, time) {
  const stars = starsOf(kept, all), old = s.best[stage];
  if (!stars || (old && (old.stars > stars || (old.stars === stars && old.time <= time)))) return false;
  s.best[stage] = { stars, time: Math.round(time * 10) / 10 }; return true;
}

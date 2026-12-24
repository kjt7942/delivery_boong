// 차고: 차량, 옵션, 지갑. three.js와 DOM에 의존하지 않아 node에서 테스트한다.
// slip: 고속 기어로 진흙을 밟을 때 남는 힘, power: 가속, top: 최고 속도, steamUse: 증기 소모, wall: 난간 높이, mud: 진흙 접지 보정(0~1), soft: 짐칸에 전해지는 흔들림
export const CARS = {
  cub: { name: '크림 꼬마 픽업', desc: '힘이 약해요. 진흙 오르막은 저속 기어', price: 0, color: 0xeedfb8, alt: 0xd9432f, spec: { power: 0.65, top: 0.72, steamUse: 1, wall: 0.4, slip: 0.2 } },
  mini: { name: '귤색 동글 픽업', desc: '힘이 조금 더 좋아요', price: 1000, color: 0xf29b26, alt: 0x8fcdb4, spec: { power: 0.82, top: 0.86, steamUse: 0.9, wall: 0.4 } },
  classic: { name: '하늘색 클래식 픽업', desc: '빠르고 증기를 아껴요', price: 2500, color: 0x74b3c6, alt: 0xc9574a, spec: { power: 1.08, top: 1.08, steamUse: 0.8, wall: 0.4 } },
};
export const OPTIONS = {
  rails: { name: '높은 난간', desc: '짐이 덜 떨어져요', price: 400 },
  boiler: { name: '큰 증기통', desc: '증기가 오래 가요', price: 500 },
  tires: { name: '진흙 타이어', desc: '진흙에서 덜 미끄러져요', price: 500 },
  springs: { name: '튼튼한 서스펜션', desc: '짐이 덜 출렁여요', price: 600 },
  paint: { name: '새 색칠', desc: '색만 바꿔요', price: 200 },
};
export const STAGE_RATE = [1, 1.2, 1.5, 2, 2.5, 3, 3.5, 4, 4.5];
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

// 차를 사거나 갈아탄다. 돈이 모자라면 false
export function pickCar(s, id) {
  if (!s.cars.includes(id)) { if (s.money < CARS[id].price) return false; s.money -= CARS[id].price; s.cars.push(id); }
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
  return { ...c, wall: c.wall + (has('rails') ? 0.1 : 0), steamUse: c.steamUse * (has('boiler') ? 0.7 : 1), mud: has('tires') ? 0.6 : 0, soft: has('springs') ? 0.75 : 1 };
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

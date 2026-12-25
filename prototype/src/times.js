// 자동 주행 시간표: node src/times.js [첫 코스] [끝 코스]. 코스마다 필요한 차의 순정 상태로 천천히(5.5)와 빠르게(8) 달리고,
// 풀튜닝한 앞 차로 넘을 수 있는 코스는 그 차로도 빠르게 달린다. 제한 시간을 정할 때 쓴다
import { createSim, autopilot } from './sim.js';
import { setStage, STAGE } from './track.js';
import { STAGES } from './stages.js';
import { CARS, carFor, newSave, specOf } from './garage.js';
const ids = Object.keys(CARS), [from = 1, to = STAGES.length] = process.argv.slice(2).map(Number);
for (let i = from; i <= to; i++) {
  setStage(i - 1);
  const limit = STAGE.limit, car = carFor(i - 1); STAGE.limit = 900;
  const drive = (cruise, shortcut, id = car, opts = []) => {
    const m = createSim(specOf({ ...newSave(), car: id, opts: { [id]: opts } }));
    while (m.phase === 'drive') m.step(autopilot(m, cruise, true, shortcut), 1 / 120);
    return `${m.time.toFixed(1)}초 ${m.phase === 'arrive' ? '' : `실패(${(-m.z).toFixed(0)}) `}짐 ${m.kept()}/${m.cargo.length} 부딪힘 ${m.hits} 빠짐 ${m.falls}`;
  };
  console.log([i, STAGE.title, STAGE.goal, `제한 ${limit}`, CARS[car].name, `천천히 ${drive(5.5)}`, `빠르게 ${drive(8)}`, ...(STAGE.bypass?.length ? [`빠르게 바위길 ${drive(8, true)}`] : []),
    ...(i > 4 && i < 33 && (i - 1) % 4 < 2 ? [`빠르게 앞 차 풀튜닝 ${drive(8, false, ids[((i - 1) >> 2) - 1], ['rails', 'boiler', 'tires', 'springs'])}`] : [])].join(' | '));
}

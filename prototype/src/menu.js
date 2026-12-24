// 차고와 농장 지도의 화면 글자·버튼. 3D 무대는 menuscene.js가 그린다
import { createMenuScene } from './menuscene.js';
import { STAGES, CARGO_NAME } from './stages.js';
import { CARS, OPTIONS, STAGE_RATE, store, pickCar, buyOption, specOf, lockedBy, isOpen, tierOf, carName } from './garage.js';

export const $ = id => document.getElementById(id);
export const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
export const icon = (name, cls = 'i') => { const t = document.createElement('template'); t.innerHTML = `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${name}"/></svg>`; return t.content.firstChild; };
export const won = n => `${n.toLocaleString('ko-KR')}원`;
export const stars = n => [1, 2, 3].map(i => icon('star', i <= n ? 'on' : ''));
const nameOf = s => s.name ?? s.title;

// start(코스 번호): 출발, home(): 첫 화면으로, bought(): 샀을 때 소리
export function createMenu({ save, stageNo, hdr, phone, start, home, bought }) {
  const ids = Object.keys(CARS), tops = { power: 0, top: 0, eco: 0 };
  const stat = s => ({ power: s.power, top: s.top, eco: 1 / s.steamUse });
  for (const c of Object.values(CARS)) { const v = stat({ ...c.spec, steamUse: c.spec.steamUse * 0.7 }); for (const k in tops) tops[k] = Math.max(tops[k], v[k]); }
  let stage3d, mode = '', car = ids.indexOf(save.car), course = stageNo;

  function drawGarage() {
    const id = ids[car], c = CARS[id], own = save.cars.includes(id), on = save.car === id, lack = c.price - save.money;
    $('car-name').textContent = c.name; $('car-desc').textContent = c.desc;
    const base = stat(c.spec), now = stat(specOf({ ...save, car: id })), ten = (v, k) => Math.max(1, Math.round(v / tops[k] * 10));
    $('specs').replaceChildren(...[['힘', 'power'], ['속도', 'top'], ['알뜰', 'eco']].map(([t, k]) => el('li', { ariaLabel: `${t} 10칸 중 ${ten(now[k], k)}칸` }, t, el('span', { className: 'gauge' }, ...Array.from({ length: 10 }, (_, i) => el('i', { className: i < ten(base[k], k) ? 'on' : i < ten(now[k], k) ? 'plus' : '' }))))));
    const prev = lockedBy(save, id);
    $('car-go').textContent = prev ? `${CARS[prev].name}부터 데려오세요` : on ? '이 차로 배달 가기' : own ? '이 차 타기' : lack > 0 ? `${won(lack)} 더 모으면 돼요` : `${won(c.price)}에 데려오기`;
    $('car-go').disabled = !!prev || (!own && lack > 0);
    $('car-go').onclick = () => { if (on) return open('map'); if (pickCar(save, id)) { store(localStorage, save); if (!own) bought(); draw(); } };
    $('parts').replaceChildren(el('h4', { textContent: own ? '차 꾸미기' : `가격 ${won(c.price)}` }), own
      ? el('ul', {}, ...Object.entries(OPTIONS).map(([o, v]) => {
        const has = save.opts[id].includes(o);
        return el('li', { className: has ? 'has' : '' }, el('span', { className: 'part' }, icon(document.getElementById(`i-${o}`) ? o : 'part')), el('div', {}, el('b', { textContent: v.name }), el('small', { textContent: v.desc })),
          el('button', { className: 'price', textContent: has ? '달았어요' : won(v.price), ariaLabel: `${v.name} ${has ? '달았어요' : won(v.price)}`, disabled: has || save.money < v.price, onclick: () => { if (buyOption(save, o, id)) { store(localStorage, save); stage3d.refresh(id); bought(); const at = $('parts').querySelector('ul').scrollLeft; draw(); $('parts').querySelector('ul').scrollLeft = at; } } }));
      }))
      : el('p', { textContent: '데려오면 난간, 타이어, 색깔을 마음대로 꾸밀 수 있어요' }));
  }
  function drawMap() {
    const s = STAGES[course], best = save.best[course], count = {};
    for (const [k] of s.cargo) count[k] = (count[k] ?? 0) + 1;
    $('course-name').replaceChildren(`${course + 1}. ${nameOf(s)}`, el('span', { className: 'stars', ariaLabel: `별 ${best?.stars ?? 0}개` }, ...stars(best?.stars ?? 0)));
    $('course-intro').innerHTML = s.intro;
    const fact = (i, t) => el('li', {}, ...(typeof i === 'string' ? [icon(i)] : i), t);
    $('facts').replaceChildren(
      fact(Object.entries(count).flatMap(([k, n]) => Array.from({ length: n }, () => el('i', { className: `veg ${k}`, title: CARGO_NAME[k], role: 'img', ariaLabel: CARGO_NAME[k] }))), ''),
      fact('time', best ? `${s.limit}초 (최고 ${best.time}초)` : `${s.limit}초`),
      fact(s.movers ? 'mover' : s.wind ? 'wind' : 'bridge', s.movers ? `${{ rock: '지그재그 돌길', snail: '느린 달팽이', chestnut: '굴러오는 알밤', snowball: '눈덩이', squirrel: '도토리 굴리는 다람쥐' }[s.movers[0].kind]}${s.soggy ? ', 질퍽한 길' : ''}${s.ice ? '와 빙판' : ''}` : s.wind ? `${s.wind > 3 ? '거센 바람' : '옆바람'}, 다리 ${s.canals.length}개` : s.canals.length ? `다리 ${s.canals.length}개` : '다리 없는 길'),
      ...(s.need ? [fact('mover', `${carName(s.need)} 이상`)] : []),
      fact('coin', `보상 ${STAGE_RATE[course] ?? STAGE_RATE.at(-1)}배`));
    [...$('pins').children].forEach((p, i) => { p.setAttribute('aria-pressed', i === course); p.querySelector('b span').textContent = isOpen(save, i) ? i + 1 : '🔒'; });
    const open_ = isOpen(save, course), weak = s.need > tierOf(save.car), go = $('start-course');
    go.textContent = !open_ ? '앞 코스를 먼저 깨세요' : weak ? '차고에서 차 바꾸기' : '출발'; go.disabled = !open_;
    $('prev-course').disabled = course === 0; $('next-course').disabled = course === STAGES.length - 1;
  }
  function draw() { for (const c of document.querySelectorAll('.coin')) c.textContent = won(save.money); drawGarage(); drawMap(); }
  function open(m) {
    stage3d ??= createMenuScene(hdr, save, phone);
    mode = m; car = ids.indexOf(save.car); document.body.classList.add('menu'); $('garage').hidden = m !== 'garage'; $('map').hidden = m !== 'map';
    $('pins').replaceChildren(...STAGES.map((s, i) => el('button', { className: 'pin', ariaLabel: `${i + 1}코스 ${nameOf(s)}`, onclick: () => choose(i) }, el('b', {}, el('span', { textContent: i + 1 })), el('span', { className: 'stars' }, ...stars(save.best[i]?.stars ?? 0)))));
    stage3d.set(m); draw();
  }
  function close() { mode = ''; document.body.classList.remove('menu'); $('garage').hidden = $('map').hidden = true; }
  const choose = i => { course = i; stage3d.center(); drawMap(); };
  const step = d => { if (mode === 'garage') { car = (car + d + ids.length) % ids.length; stage3d.face(); drawGarage(); } else choose(Math.min(STAGES.length - 1, Math.max(0, course + d))); };

  $('prev-car').onclick = $('prev-course').onclick = () => step(-1); $('next-car').onclick = $('next-course').onclick = () => step(1);
  $('to-map').onclick = () => open('map'); $('to-garage').onclick = () => open('garage');
  for (const b of document.querySelectorAll('.home')) b.onclick = () => { close(); home(); };
  $('start-course').onclick = () => (STAGES[course].need > tierOf(save.car) ? open('garage') : start(course));
  // 끌기: 차고에서는 차를 돌리고, 지도에서는 옆으로 둘러본다
  for (const d of document.querySelectorAll('.drag')) {
    let x = null, y = 0;
    d.addEventListener('pointerdown', e => { x = e.clientX; y = e.clientY; d.setPointerCapture(e.pointerId); });
    d.addEventListener('pointermove', e => { if (x === null) return; const dx = e.clientX - x, dy = e.clientY - y; x = e.clientX; y = e.clientY; if (mode === 'garage') stage3d.rotate(dx * 0.011); else stage3d.pan(innerWidth > innerHeight ? -dx * 0.06 : dy * 0.09 - dx * 0.05); });
    for (const t of ['pointerup', 'pointercancel']) d.addEventListener(t, () => { x = null; });
  }
  const key = e => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') step(-1); else if (e.code === 'ArrowRight' || e.code === 'KeyD') step(1);
    else if (e.code === 'Escape') { close(); home(); }
    else if (e.code === 'Enter' && document.activeElement?.tagName !== 'BUTTON') (mode === 'map' ? $('start-course') : $('car-go')).click();
  };
  // 패널이 가린 만큼 화면 중심을 옮긴다 [오른쪽, 아래]
  const pad = () => { const wide = innerWidth > innerHeight; if (mode === 'garage') return wide ? [($('parts').offsetWidth + 18 - $('car-info').offsetWidth * 0.55) / innerWidth, 0.02] : [0, 0.4]; return [0, ($('ticket').offsetHeight + 10) / innerHeight * (wide ? (innerHeight < 520 ? 0 : 0.75) : 0.2)]; };
  let v;
  return {
    open, close, key, get mode() { return mode; }, get scene() { return stage3d.scene; }, get sunDir() { return stage3d.sunDir; },
    tick(dt, time, camera) {
      stage3d.tick(dt, time, mode === 'garage' ? car : course, camera, pad());
      if (mode !== 'map') return;
      camera.updateMatrixWorld();
      [...$('pins').children].forEach((p, i) => { v = (v ?? stage3d.pins[0].clone()).copy(stage3d.pins[i]).project(camera); const x = (v.x * 0.5 + 0.5) * innerWidth, y = (0.5 - v.y * 0.5) * innerHeight; p.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; p.style.visibility = v.z < 1 && x > -60 && x < innerWidth + 60 && y > 40 ? '' : 'hidden'; });
    },
  };
}

// 차고와 농장 지도의 화면 글자·버튼. 3D 무대는 menuscene.js가 그린다
import { createMenuScene } from './menuscene.js';
import { t } from './lang.js';
import { STAGES, CARGO_NAME } from './stages.js';
import { CARS, OPTIONS, STAGE_RATE, store, pickCar, buyOption, specOf, lockedBy, isOpen } from './garage.js';

export const $ = id => document.getElementById(id);
export const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
export const icon = (name, cls = 'i') => { const t = document.createElement('template'); t.innerHTML = `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${name}"/></svg>`; return t.content.firstChild; };
export const won = n => t`${n.toLocaleString('ko-KR')}원`;
export const stars = n => [1, 2, 3].map(i => icon('star', i <= n ? 'on' : ''));
const nameOf = s => s.name ?? s.title;

// start(코스 번호): 출발, home(): 첫 화면으로, bought(): 샀을 때 소리
export function createMenu({ save, stageNo, hdr, phone, start, home, bought, prepare }) {
  const ids = Object.keys(CARS);
  const tops = { climb: 1.13, top: 1.8, eco: 4.6 };
  const stat = s => ({ climb: s.climb, top: s.top, eco: 1 / s.steamUse });
  const seen = new Set(); let stage3d, mode = '', car = ids.indexOf(save.car), course = stageNo;

  function drawGarage() {
    const id = ids[car], c = CARS[id], own = save.cars.includes(id), on = save.car === id, lack = c.price - save.money;
    $('car-name').textContent = c.name; $('car-desc').textContent = c.desc;
    const base = stat(c.spec), now = stat(specOf({ ...save, car: id }));
    const ten = (v, k) => Math.min(10, v / tops[k] * 10);
    $('specs').replaceChildren(...[['힘', 'climb'], ['속도', 'top'], ['알뜰', 'eco']].map(([label, k]) => {
      const stock = ten(base[k], k), tuned = ten(now[k], k);
      const cells = Array.from({ length: 10 }, (_, i) => {
        const fill = v => Math.max(0, Math.min(1, v - i)) * 100;
        const cell = el('i');
        if (tuned > i) cell.style.background = `linear-gradient(to right, var(--honey) 0 ${fill(stock)}%, #a6dc5a ${fill(stock)}% ${fill(tuned)}%, #ffffff2b ${fill(tuned)}%)`;
        return cell;
      });
      return el('li', { ariaLabel: t`${label} 10칸 중 ${tuned.toFixed(1)}칸` }, t(label), el('span', { className: 'gauge' }, ...cells));
    }));
    const prev = lockedBy(save, id);
    $('car-go').textContent = prev ? t`${CARS[prev].name}부터 데려오세요` : on ? t('이 차로 배달 가기') : own ? t('이 차 타기') : lack > 0 ? t`${won(lack)} 더 모으면 돼요` : t`${won(c.price)}에 데려오기`;
    $('car-go').disabled = !!prev || (!own && lack > 0);
    $('car-go').onclick = () => { if (on) return open('map'); if (pickCar(save, id)) { store(localStorage, save); if (!own) bought(); draw(); } };
    $('parts').replaceChildren(el('h4', { textContent: own ? t('차 꾸미기') : t`가격 ${won(c.price)}` }), own
      ? el('ul', {}, ...Object.entries(OPTIONS).map(([o, v]) => {
        const has = save.opts[id].includes(o);
        return el('li', { className: has ? 'has' : '' }, el('span', { className: 'part' }, icon(document.getElementById(`i-${o}`) ? o : 'part')), el('div', {}, el('b', { textContent: v.name }), el('small', { textContent: v.desc })),
          el('button', { className: 'price', textContent: has ? t('달았어요') : won(v.price), ariaLabel: `${v.name} ${has ? t('달았어요') : won(v.price)}`, disabled: has || save.money < v.price, onclick: () => { if (buyOption(save, o, id)) { store(localStorage, save); stage3d.refresh(id); bought(); const at = $('parts').querySelector('ul').scrollLeft; draw(); $('parts').querySelector('ul').scrollLeft = at; } } }));
      }))
      : el('p', { textContent: t('데려오면 난간, 타이어, 색깔을 마음대로 꾸밀 수 있어요') }));
  }
  function drawMap() {
    const s = STAGES[course], best = save.best[course], count = {};
    for (const [k] of s.cargo) count[k] = (count[k] ?? 0) + 1;
    $('course-name').replaceChildren(`${course + 1}. ${nameOf(s)}`, el('span', { className: 'stars', ariaLabel: t`별 ${best?.stars ?? 0}개` }, ...stars(best?.stars ?? 0)));
    $('course-intro').innerHTML = s.intro;
    const fact = (i, t) => el('li', {}, ...(typeof i === 'string' ? [icon(i)] : i), t);
    const kinds = { rock: '지그재그 돌길', snail: '느린 달팽이', chestnut: '굴러오는 알밤', snowball: '눈덩이', squirrel: '도토리 굴리는 다람쥐', acorn: '굴러오는 도토리', gate: '농장 문', duck: '오리 가족', log: '굴러오는 통나무', persimmon: '떨어지는 홍시' };
    // 나오는 것을 모두 모으고, 많으면 앞의 둘만 적고 줄인다. 자세한 것은 소개 글에 있다
    const list = [...new Set([...(s.bypass?.length ? ['바위 지름길'] : []), ...(s.canals.some(c => c.levee) ? ['논둑길'] : []), ...(s.bees?.length ? [s.frozen ? '쫓아오는 큰 눈덩이' : '벌떼'] : []), ...(s.canals.some(c => c.jump) ? ['끊어진 다리'] : []), ...(s.fields?.length ? ['채소밭'] : []), ...[...(s.farmMovers ?? []), ...(s.movers ?? [])].filter(o => kinds[o.kind] && !(s.bypass?.length && o.kind === 'rock')).map(o => kinds[o.kind]),
      ...(s.canals.some(c => c.sway) ? ['흔들다리'] : []), ...(s.fogZones?.length ? [s.frozen ? '눈보라' : '안개'] : []), ...(s.hills?.length ? ['내리막'] : []), ...(s.soggy ? ['질퍽한 길'] : []), ...(s.ice?.length ? ['빙판'] : []), ...(s.drifts?.length ? ['눈더미'] : [])])].map(k => t(k));
    const mover = list.length > 0;
    const hazard = s.calm ? t('장애물 없는 힐링 길') : list.length > 3 ? t`${list.slice(0, 2).join(', ')} 외 ${list.length - 2}가지` : mover ? list.join(', ')
      : s.wind ? t`옆바람, 다리 ${s.canals.length}개` : s.canals.length ? t`다리 ${s.canals.length}개` : t('진흙 오르막');
    $('facts').replaceChildren(
      fact(Object.entries(count).flatMap(([k, n]) => Array.from({ length: n }, () => el('i', { className: `veg ${k}`, title: CARGO_NAME[k], role: 'img', ariaLabel: CARGO_NAME[k] }))), ''),
      fact('time', best ? t`${s.limit}초 (최고 ${best.time}초)` : t`${s.limit}초`),
      fact(mover || !s.canals.length ? 'mover' : s.wind ? 'wind' : 'bridge', hazard),
      fact('coin', t`보상 ${STAGE_RATE[course] ?? STAGE_RATE.at(-1)}배`));
    [...$('pins').children].forEach((p, i) => { p.setAttribute('aria-pressed', i === course); p.querySelector('b span').textContent = isOpen(save, i) ? i + 1 : '🔒'; });
    const open_ = isOpen(save, course), go = $('start-course');
    go.textContent = t(!open_ ? '앞 코스를 먼저 깨세요' : '출발'); go.disabled = !open_;
    $('prev-course').disabled = course === 0; $('next-course').disabled = course === STAGES.length - 1;
  }
  function draw() { for (const c of document.querySelectorAll('.coin')) c.textContent = won(save.money); drawGarage(); drawMap(); }
  // 처음 여는 메뉴는 가림막 뒤에서 만들고 준비를 끝낸 뒤 보여 준다
  const open = m => { if (seen.has(m)) return show(m); seen.add(m); return prepare(() => show(m), () => stage3d); };
  function show(m) {
    stage3d ??= createMenuScene(hdr, save, phone);
    mode = m; car = ids.indexOf(save.car); document.body.classList.add('menu'); $('garage').hidden = m !== 'garage'; $('map').hidden = m !== 'map';
    $('pins').replaceChildren(...STAGES.map((s, i) => el('button', { className: 'pin', ariaLabel: t`${i + 1}코스 ${nameOf(s)}`, onclick: () => choose(i) }, el('b', {}, el('span', { textContent: i + 1 })), el('span', { className: 'stars' }, ...stars(save.best[i]?.stars ?? 0)))));
    if (m === 'map' && new URLSearchParams(location.search).get('q') !== 'low') {
      for (const pin of $('pins').querySelectorAll('b')) {
        pin.style.backgroundImage = 'linear-gradient(115deg, #fff5, transparent 47%, #5a210b26)';
        pin.style.outline = '2px solid #ffffff70'; pin.style.outlineOffset = '-4px';
      }
    }
    stage3d.set(m); draw();
  }
  function close() { mode = ''; document.body.classList.remove('menu'); $('garage').hidden = $('map').hidden = true; }
  const choose = i => { course = i; stage3d.center(); drawMap(); };
  const step = d => { if (mode === 'garage') { car = (car + d + ids.length) % ids.length; stage3d.face(); drawGarage(); } else choose(Math.min(STAGES.length - 1, Math.max(0, course + d))); };

  $('prev-car').onclick = () => step(-1); $('next-car').onclick = () => step(1);
  // 농장 지도: 좌우 키나 화살표 버튼을 누르고 있으면 0.35초 뒤부터 0.11초마다 한 코스씩 넘어간다
  let timer = 0, ran = false;
  const letGo = () => { clearTimeout(timer); timer = 0; };
  const hold = d => { letGo(); ran = false; const go = () => { if (mode !== 'map') return letGo(); ran = true; step(d); timer = setTimeout(go, 110); }; timer = setTimeout(go, 350); };
  for (const [id, d] of [['prev-course', -1], ['next-course', 1]]) {
    $(id).onpointerdown = e => { if (e.button === 0) hold(d); };
    $(id).onclick = e => { if (!ran || !e.detail) step(d); ran = false; }; // 누르고 있다 뗀 것은 한 번 더 넘기지 않는다
    $(id).oncontextmenu = e => e.preventDefault(); // 휴대폰에서 길게 눌러도 메뉴가 뜨지 않게
  }
  for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, letGo);
  addEventListener('keyup', e => { if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) letGo(); });
  const press = d => { step(d); if (mode === 'map') hold(d); };
  $('to-map').onclick = () => open('map'); $('to-garage').onclick = () => open('garage');
  for (const b of document.querySelectorAll('.home')) b.onclick = () => { close(); home(); };
  $('start-course').onclick = () => start(course);
  // 끌기: 차고에서는 차를 돌리고, 지도에서는 옆으로 둘러본다
  for (const d of document.querySelectorAll('.drag')) {
    let x = null, y = 0;
    d.addEventListener('pointerdown', e => { x = e.clientX; y = e.clientY; d.setPointerCapture(e.pointerId); });
    d.addEventListener('pointermove', e => { if (x === null) return; const dx = e.clientX - x, dy = e.clientY - y; x = e.clientX; y = e.clientY; if (mode === 'garage') stage3d.rotate(dx * 0.011); else stage3d.pan(innerWidth > innerHeight ? -dx * 0.06 : dy * 0.09 - dx * 0.05); });
    for (const t of ['pointerup', 'pointercancel']) d.addEventListener(t, () => { x = null; });
  }
  const key = e => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') press(-1); else if (e.code === 'ArrowRight' || e.code === 'KeyD') press(1);
    else if (e.code === 'Escape') { close(); home(); }
    else if (e.code === 'Enter' && document.activeElement?.tagName !== 'BUTTON') (mode === 'map' ? $('start-course') : $('car-go')).click();
  };
  // 패널이 가린 만큼 화면 중심을 옮긴다 [오른쪽, 아래]
  const pad = () => { const wide = innerWidth > innerHeight; if (mode === 'garage') return wide ? [($('parts').offsetWidth + 18 - $('car-info').offsetWidth * 0.55) / innerWidth, 0.02] : [0, 0.4]; return [0, ($('ticket').offsetHeight + 10) / innerHeight * (wide ? (innerHeight < 520 ? 0 : 0.75) : 0.2)]; };
  let v;
  return {
    open, close, key, get mode() { return mode; }, get scene() { return stage3d.scene; }, get root() { return stage3d.root; }, get sunDir() { return stage3d.sunDir; },
    tick(dt, time, camera) {
      stage3d.tick(dt, time, mode === 'garage' ? car : course, camera, pad());
      if (mode !== 'map') return;
      camera.updateMatrixWorld();
      [...$('pins').children].forEach((p, i) => { v = (v ?? stage3d.pins[0].clone()).copy(stage3d.pins[i]).project(camera); const x = (v.x * 0.5 + 0.5) * innerWidth, y = (0.5 - v.y * 0.5) * innerHeight; p.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; p.style.visibility = v.z < 1 && x > -60 && x < innerWidth + 60 && y > 40 ? '' : 'hidden'; });
    },
  };
}

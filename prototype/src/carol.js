// 오래된 공개 도메인 악보의 윗성부를 옮기고, 아래에 오르골용 반주를 붙였다.
// 박자 단위는 4분음표다. 각 줄의 | 가 마디를 구분하며 못갖춘마디 앞은 쉰다.
function song(name, bpm, meter, bars, score, line, chords) {
  const notes = line.replaceAll('|', ' ').trim().split(/\s+/).map(token => {
    const [pitch, beat = '1'] = token.split(':');
    return [pitch === '-' ? null : Number(pitch), Number(beat)];
  });
  const bass = chords.split(' ').map(token => token.split('/').map(Number));
  return { name, bpm, meter, bars, score, notes, bass };
}

export const SONGS = [
  song('고요한 밤', 96, 3, 12, 'https://www.stillenacht.at/en/text-and-music', `
    69:.75 71:.25 69:.5 66:1.5 | 69:.75 71:.25 69:.5 66:1.5 |
    76:1 76:.5 73:1.5 | 74:1 74:.5 69:1.5 |
    71:1 71:.5 74:.75 73:.25 71:.5 | 69:.75 71:.25 69:.5 66:1.5 |
    71:1 71:.5 74:.75 73:.25 71:.5 | 69:.75 71:.25 69:.5 66:1.5 |
    76:1 76:.5 79:.75 76:.25 73:.5 | 74:1.5 78:1.5 |
    74:.5 69:.5 66:.5 69:.75 67:.25 64:.5 | 62:3
  `, '38/57 38/57 45/55 38/54 43/59 38/57 43/59 38/57 45/55 38/57 45/55 38/54'),

  // 전통 선율. 이 편곡은 1824년 판과 비교해 익숙한 리듬으로 연주한다.
  song('오 전나무', 86, 3, 13, 'https://imslp.org/wiki/O_Tannenbaum_(Anonymous)', `
    -:2 60 |
    65:.75 65:.25 65 67 | 69:.75 69:.25 69:1.5 69:.5 | 67:.5 69:.5 70 64 | 67 65 -:.5 72:.5 |
    72:.5 69:.5 74:1.5 72:.5 | 72:.5 70:.5 70:1.5 70:.5 | 70:.5 67:.5 72:1.5 70:.5 | 70:.5 69:.5 69 60 |
    65:.75 65:.25 65 67 | 69:.75 69:.25 69:1.5 69:.5 | 67:.5 69:.5 70 64 | 67 65:2
  `, '41/57 41/60 41/57 48/58 41/57 46/62 46/65 48/55 41/57 41/60 41/57 48/58 41/57'),

  // 《Christmas Carols New and Old》, John Stainer, 1871, 제6곡.
  song('저 들 밖에', 87, 3, 25, 'https://www.hymnary.org/hymn/CCNO1871/6', `
    -:2 66:.5 64:.5 |
    62:1.5 64:.5 66:.5 67:.5 | 69:2 71:.5 73:.5 | 74 73 71 | 69:2 71:.5 73:.5 |
    74 73 71 | 69 71 73 | 74 69 67 | 66:2 66:.5 64:.5 |
    62:1.5 64:.5 66:.5 67:.5 | 69:2 71:.5 73:.5 | 74 73 71 | 69:2 71:.5 73:.5 |
    74 73 71 | 69 71 73 | 74 69 67 | 66:2 66:.5 64:.5 |
    62:1.5 64:.5 66:.5 67:.5 | 69:2 74:.5 73:.5 | 71:2 71 | 69:3 |
    74 73 71 | 69 71 73 | 74 69 67 | 66:3
  `, '38/54 38/57 38/54 43/59 45/55 43/59 45/57 38/54 38/57 38/57 38/54 43/59 45/55 43/59 45/57 38/54 38/57 38/57 38/54 43/62 45/57 43/59 45/57 38/54 38/57'),

  // Lowell Mason의 Antioch 선율을 익숙한 2/4 박자로 연주한다.
  song('기쁘다 구주 오셨네', 94, 2, 19, 'https://people.bethel.edu/~rhomar/TunePages/Antioch.html', `
    74 73:.75 71:.25 | 69:1.5 67:.5 | 66 64 | 62:1.5 69:.5 |
    71:1.5 71:.5 | 73:1.5 73:.5 | 74:1.5 74:.5 | 74:.5 73:.5 71:.5 69:.5 |
    69:.75 67:.25 66:.5 74:.5 | 74:.5 73:.5 71:.5 69:.5 | 69:.75 67:.25 66:.5 66:.5 |
    66:.5 66:.5 66:.5 66:.25 67:.25 | 69:1.5 67:.25 66:.25 |
    64:.5 64:.5 64:.5 64:.25 66:.25 | 67:1.5 66:.25 64:.25 | 62:.5 74 71:.5 |
    69:.75 67:.25 66:.5 67:.5 | 66 64 | 62:2
  `, '38/57 38/54 45/55 38/57 43/62 45/57 38/54 38/57 38/54 38/57 38/54 38/57 45/57 45/55 43/59 38/57 38/54 45/55 38/57')
];

const GAP = 3.6, LOOKAHEAD = 1.5, TICK = 500, FADE = .8;
const hz = note => 440 * 2 ** ((note - 69) / 12);

function arrange({ notes, bpm, bass, meter }) {
  const beat = 60 / bpm, events = [];
  let t = 0;
  for (const [pitch, length] of notes) {
    if (pitch !== null) events.push({ pitch, t, duration: length * beat, soft: false });
    t += length * beat;
  }
  bass.forEach(([root, upper], i) => {
    if (i === 0 && notes[0][0] === null) return;
    events.push({ pitch: root, t: i * meter * beat, duration: 1.4 * beat, soft: true });
    events.push({ pitch: upper, t: (i * meter + 1.13) * beat, duration: 1.04 * beat, soft: true });
  });
  const first = events[0]?.t ?? 0;
  return { events: events.sort((a, b) => a.t - b.t).map(e => ({ ...e, t: e.t - first })), span: t - first + GAP };
}

const tracks = SONGS.map(arrange);
const loop = tracks.reduce((sum, track) => sum + track.span, 0);

export function createCarol(ctx, out) {
  let active = null, resumeAt = 0;
  function start() {
    if (active) return;
    const bus = ctx.createGain(), delay = ctx.createDelay(.5), echo = ctx.createGain(), fade = ctx.createGain();
    const limit = ctx.createWaveShaper();
    limit.curve = Float32Array.from({ length: 4097 }, (_, i) => Math.max(-.24, Math.min(.24, i / 2048 - 1)));
    bus.connect(limit); bus.connect(delay); delay.connect(echo); echo.connect(limit); echo.connect(delay);
    limit.connect(fade); fade.connect(out);
    delay.delayTime.value = .194; echo.gain.value = .19;
    const run = { bus, delay, echo, limit, fade, voices: new Map(), interval: null };
    active = run;
    let songAt = Math.max(ctx.currentTime + .075, resumeAt), song = 0, index = 0;
    const play = ({ pitch, duration, soft }, when) => {
      const decay = soft ? 1.18 : Math.min(2.35, .77 + duration * .89);
      for (const [ratio, volume, tail] of (soft ? [[1,.022,1],[2,.002,.43]] : [[1,.071,1],[2.003,.014,.59],[3.98,.004,.24]])) {
        const osc = ctx.createOscillator(), env = ctx.createGain(), end = when + decay * tail;
        osc.frequency.value = hz(pitch) * ratio;
        env.gain.setValueAtTime(.00001, when);
        env.gain.exponentialRampToValueAtTime(volume, when + .016);
        env.gain.exponentialRampToValueAtTime(.00001, end);
        osc.connect(env); env.connect(bus);
        run.voices.set(osc, end + .015);
        osc.onended = () => { osc.disconnect(); env.disconnect(); run.voices.delete(osc); };
        osc.start(when); osc.stop(end + .015);
      }
    };
    const tick = () => {
      if (active !== run || ctx.state !== 'running') return;
      const now = ctx.currentTime, until = now + LOOKAHEAD;
      if (now > songAt + loop) songAt += Math.floor((now - songAt) / loop) * loop;
      while (songAt < until) {
        const track = tracks[song];
        while (index < track.events.length) {
          const e = track.events[index], when = songAt + e.t;
          if (when >= until) return;
          index++;
          if (when >= now) play(e, when);
        }
        songAt += track.span; song = (song + 1) % tracks.length; index = 0;
      }
    };
    run.interval = setInterval(tick, TICK);
    ctx.addEventListener?.('statechange', tick);
    run.tick = tick;
    tick();
  }

  function stop() {
    const run = active;
    if (!run) return;
    active = null;
    clearInterval(run.interval);
    ctx.removeEventListener?.('statechange', run.tick);
    const now = ctx.currentTime, end = now + FADE;
    resumeAt = end;
    run.fade.gain.setValueAtTime(1, now);
    run.fade.gain.linearRampToValueAtTime(0, end);
    for (const [osc, naturalEnd] of run.voices) {
      // stop()을 다시 예약하면 원래 시각이 바뀌므로, 이미 끝날 음은 그대로 둔다.
      if (naturalEnd > end) osc.stop(end);
    }
    // 벽시계 대신 오디오 시계로 정리한다. 컨텍스트가 멈춘 동안 페이드는 보존한다.
    const cleanup = ctx.createOscillator(), mute = ctx.createGain();
    mute.gain.value = 0; cleanup.connect(mute); mute.connect(run.fade);
    cleanup.onended = () => {
      for (const node of [cleanup, mute, run.bus, run.delay, run.echo, run.limit, run.fade]) node.disconnect();
    };
    cleanup.start(now); cleanup.stop(end);
  }
  return { start, stop };
}
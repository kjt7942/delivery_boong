// 환경음과 지형음은 smallSpace에서 합성한 음원, 증기 엔진과 신호음은 실시간 합성
import { STAGE } from './track.js';
import { createCarol } from './carol.js';
const BASE = import.meta.env.BASE_URL + 'snd/';
export function createAudio() {
  let ctx, master, chug, chugFilter, hiss, rill, carol, roll = 0, muted = false;
  const buf = {}, wet = [(STAGE.pond[0] + STAGE.pond[3]) / 2, ...STAGE.canals.map(c => (c.a + c.b) / 2)];
  const load = async n => { buf[n] = await ctx.decodeAudioData(await (await fetch(`${BASE}${n}.mp3`)).arrayBuffer()); };
  const gain = (v, to = master) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const play = (n, v, rate = 1, loop = false) => {
    if (!buf[n]) return null;
    const s = ctx.createBufferSource(), g = gain(v); s.buffer = buf[n]; s.playbackRate.value = rate; s.loop = loop; s.connect(g); s.start(); return g;
  };
  const tone = (f, at, len, v) => {
    const o = ctx.createOscillator(), g = gain(0), t = ctx.currentTime + at; o.frequency.value = f; o.type = 'triangle'; o.connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(1e-4, t + len); o.start(t); o.stop(t + len);
  };
  return {
    async start() {
      if (ctx) return ctx.resume();
      ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
      const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const noise = () => { const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true; s.start(); return s; };
      chug = gain(0); chugFilter = ctx.createBiquadFilter(); chugFilter.type = 'bandpass'; chugFilter.frequency.value = 180; chugFilter.Q.value = 1.2; noise().connect(chugFilter); chugFilter.connect(chug);
      hiss = gain(0); const hf = ctx.createBiquadFilter(); hf.type = 'highpass'; hf.frequency.value = 3500; noise().connect(hf); hf.connect(hiss);
      const names = ['rill', 'birds', 'wind']; for (const k of ['soil', 'gravel', 'water', 'wood']) for (let i = 0; i < 4; i++) names.push(k + i);
      await Promise.all(names.map(load));
      play('wind', STAGE.calm ? 0.12 : 0.25, 1, true); if (STAGE.calm) carol = createCarol(ctx, gain(0.9)); else play('birds', 0.3, 1, true); // 고요한 밤에는 새소리 대신 캐럴이 멀리서 들린다
      rill = play('rill', 0, 1, true);
    },
    quiet() { carol?.stop(); if (chug) { chug.gain.value = hiss.gain.value = 0; ctx.resume(); } }, // 메뉴에서는 엔진 소리만 끈다
    toggle() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.8; return muted; },
    pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume(); },
    update(m, throttle, time, dt, driving) {
      if (!chug) return; driving ? carol?.start() : carol?.stop(); // 타이틀과 지도에서는 캐럴을 멈춘다
      // 칙칙폭폭: 바퀴 회전에 맞춘 펄스
      const pulse = Math.max(0, Math.sin(m.spin * 3 + time * 5)) ** 3;
      chug.gain.value = (0.1 + 0.4 * Math.abs(throttle)) * pulse; chugFilter.frequency.value = 150 + Math.abs(m.speed) * 22;
      hiss.gain.value += ((m.filling ? 0.09 : 0.004) - hiss.gain.value) * 0.1;
      if (rill && !STAGE.frozen) rill.gain.value = 0.9 * Math.max(0, 1 - Math.min(...wet.map(s => Math.abs(-m.z - s))) / 40);
      roll += Math.abs(m.speed) * dt;
      if (roll > 0.8) { roll = 0; const k = { water: 'water', gravel: 'gravel', wood: 'wood' }[m.surface] || 'soil'; play(k + Math.floor(Math.random() * 4), k === 'water' ? 0.5 : 0.35, 0.8 + Math.random() * 0.4); }
    },
    ding(i) { if (ctx) tone([523, 587, 659, 784, 880][i % 5], 0, 0.7, 0.18); },
    arrive() { if (ctx) [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.13, 1.1, 0.16)); },
    splash() { play('water0', 1, 0.6); play('water2', 0.8, 0.8); },
    thunder(at, v) { // 천둥: 갈라지는 소리 뒤에 낮게 구르는 소리
      if (!ctx) return; const len = 3.6, b = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = b.getChannelData(0); let low = 0;
      for (let i = 0; i < d.length; i++) { const t = i / ctx.sampleRate; low += (Math.random() * 2 - 1 - low) * 0.02; d[i] = (low * 5 * (0.6 + 0.4 * Math.sin(t * 9 + Math.sin(t * 3.1) * 3)) + (Math.random() * 2 - 1) * 0.10 * Math.exp(-t * 9)) * Math.min(1, t * 40) * Math.exp(-t * 1.25); }
      const s = ctx.createBufferSource(); s.buffer = b; s.connect(gain(0.55 * v)); s.start(ctx.currentTime + at);
    },
    bump() { play('wood0', 1, 0.55); if (ctx) tone(95, 0, 0.3, 0.4); },
    drop() { if (ctx) tone(150, 0, 0.25, 0.3); },
  };
}

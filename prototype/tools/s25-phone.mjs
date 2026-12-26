// 실제 폰의 그래픽칩 작업량을 잰다. tools/s25.py의 기준값을 새로 맞출 때만 폰을 연결해서 쓴다. 사용: node tools/s25-phone.mjs [코스,코스...] > 기록.jsonl
// 준비: 폰에서 USB 디버깅 허용, 폰 크롬 열기, 개발 서버(5199) 켜기. 시험용 탭을 하나 새로 열고 끝나면 닫는다. 다른 탭은 건드리지 않는다
// 한 장의 작업량(M) = 그래픽칩 사용률 x 속도(MHz) / 프레임. 시간은 폰 온도에 따라 흔들리지만 작업량은 거의 그대로다
import { execFileSync, spawn } from 'child_process';
import { STAGES } from '../src/stages.js';
const PORT = process.env.PORT ?? 5199, ADB = process.env.ADB ?? `${process.env.LOCALAPPDATA}/Android/Sdk/platform-tools/adb.exe`, DEV = 'http://127.0.0.1:9334', wait = ms => new Promise(r => setTimeout(r, ms));
const picks = process.argv[2]?.split(',').map(Number) ?? STAGES.map((_, i) => i + 1), adb = (...a) => execFileSync(ADB, a, { encoding: 'utf8' });
adb('reverse', `tcp:${PORT}`, `tcp:${PORT}`); adb('forward', 'tcp:9334', 'localabstract:chrome_devtools_remote');
const tab = await (await fetch(`${DEV}/json/new?about:blank`, { method: 'PUT' })).json(), ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const back = {}; ws.onmessage = m => { m = JSON.parse(m.data); back[m.id]?.(m); };
const send = (method, params = {}) => new Promise(r => { back[++id] = r; ws.send(JSON.stringify({ id, method, params })); }), run = async e => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;
const sh = spawn(ADB, ['shell']); let buf = ''; sh.stdout.on('data', d => { buf += d; });
const sample = async () => {
  buf = ''; const a = await run('[__n,performance.now()]'); sh.stdin.write('cd /sys/class/kgsl/kgsl-3d0; i=0; while [ $i -lt 18 ]; do echo "$(cat gpubusy) $(cat clock_mhz)"; sleep 0.05; i=$((i+1)); done; echo DONE\n');
  while (!buf.includes('DONE')) await wait(30);
  const b = await run('[__n,performance.now()]'), rows = buf.split('\n').map(l => l.trim().split(/\s+/).map(Number)).filter(l => l.length === 3 && l[1] > 0), mean = f => rows.reduce((q, l) => q + f(l), 0) / rows.length, fps = (b[0] - a[0]) / (b[1] - a[1]) * 1000;
  return { M: +(mean(l => l[0] / l[1] * l[2]) / fps).toFixed(2), fps: Math.round(fps), mhz: Math.round(mean(l => l[2])) };
};
try {
  await send('Page.bringToFront');
  for (const st of picks) {
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/?stage=${st}&go&auto` }); await wait(500); for (let i = 0; i < 200 && !await run("!!(window.__game&&document.body.classList.contains('playing')&&__game.fps>0)"); i++) await wait(150);
    await run(`(()=>{const G=__game,R=G.renderer,set=R.setPixelRatio.bind(R);R.setPixelRatio=()=>{};set(2);dispatchEvent(new Event('resize'));window.__n=0;window.__at=20;const f=()=>{G.sim.place(__at);__n++;requestAnimationFrame(f)};requestAnimationFrame(f)})()`);
    const row = {}; for (const k of [0.12, 0.45, 0.8]) { const s = Math.round(k * STAGES[st - 1].goal); await run(`__at=${s};__game.sim.place(${s});__game.snap()`); await wait(700); row[`${st}:${s}`] = await sample(); }
    console.log(JSON.stringify(row));
  }
} finally { sh.kill(); await fetch(`${DEV}/json/close/${tab.id}`).catch(() => {}); adb('forward', '--remove', 'tcp:9334'); adb('reverse', '--remove', `tcp:${PORT}`); }
process.exit(0);

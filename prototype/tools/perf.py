"""성능·화질 비교. 개발 서버(5199) 필요. 사용: python tools/perf.py <출력폴더> [URL]
rAF를 멈추고 난수를 고정해 같은 프레임을 만든 뒤, 장면별 드로콜·삼각형·draw() 시간과 캡처를 남긴다.
데스크톱 GPU에서 휴대폰 화면 크기를 흉내 낸 값이라 상대 비교에만 쓴다."""
import sys, json, pathlib
from playwright.sync_api import sync_playwright
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
U = sys.argv[2] if len(sys.argv) > 2 else 'http://localhost:5199/'
SCENES = {1: {'start': 6, 'pond': 63, 'mud': 96, 'near': 138}, 2: {'bridge1': 38, 'pond': 63, 'bridge3': 154}}
FREEZE = """let s = 1; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; window.requestAnimationFrame = () => 0;"""
res, errs = {}, []
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'])
    c = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True, device_scale_factor=2)
    c.add_init_script(FREEZE); pg = c.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
    for stage, spots in SCENES.items():
        for name, at in spots.items():
            for q in ('', '&q=low'):
                if q and name != 'pond': continue
                pg.goto(f'{U}?stage={stage}&auto{q}'); pg.wait_for_selector('body.ready', timeout=60000); pg.wait_for_load_state('networkidle'); pg.wait_for_timeout(1600)
                pg.add_style_tag(content='body > :not(canvas) { display: none !important } canvas { transition: none !important }')
                key = f's{stage}_{name}{"_low" if q else ""}'
                res[key] = pg.evaluate("""at => { const g = __game, gl = g.renderer.getContext(), px = new Uint8Array(4);
                    let s = 5; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; // 객체 수가 달라도 같은 입자가 나오게 다시 고정
                    g.sim.place(at - 6); g.snap(); for (let i = 0; i < 90; i++) g.tick(1 / 60);
                    const flush = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
                    for (let i = 0; i < 10; i++) g.draw(); flush();
                    const ms = []; for (let k = 0; k < 7; k++) { const t = performance.now(); for (let i = 0; i < 20; i++) g.draw(); flush(); ms.push((performance.now() - t) / 20); }
                    g.draw(); return { calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles, ms: +ms.sort((a, b) => a - b)[3].toFixed(2) }; }""", at)
                pg.screenshot(path=out / f'{key}.png'); print(key, res[key], flush=True)
    b.close()
(out / 'perf.json').write_text(json.dumps(res, indent=1)); print('errors:', errs)

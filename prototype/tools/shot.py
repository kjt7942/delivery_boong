"""개발 서버(5199)가 떠 있을 때 대표 장면을 캡처하고 실제 키 입력으로 주행을 확인한다. 사용: python tools/shot.py [--stage=2] [장면...]"""
import sys, pathlib
from playwright.sync_api import sync_playwright
out = pathlib.Path(__file__).parent.parent / 'shots'
stage = 2 if '--stage=2' in sys.argv else 1
SPOTS = {'gravel': 22, 'bridge1': 38, 'pond': 63, 'bridge2': 97, 'mud': 122, 'bridge3': 154, 'near': 170} if stage == 2 else {'start': 6, 'gravel': 40, 'pond': 63, 'mud': 96, 'near': 138}
GOAL, PRE = (182, 's2_') if stage == 2 else (150, '')
want = [a for a in sys.argv[1:] if not a.startswith('--')] or ['title', *SPOTS, 'arrive', 'keys', 'mobile']
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'])
    pg = b.new_page(viewport={'width': 1280, 'height': 640})
    pg.on('console', lambda m: m.type in ('error', 'warning') and print('CONSOLE', m.text[:600])); pg.on('pageerror', lambda e: print('PAGEERROR', e))
    def ready(page, q=''):
        page.goto(f'http://localhost:5199/?stage={stage}' + q); page.wait_for_selector('body.ready', timeout=60000); page.wait_for_timeout(1500)
    ready(pg)
    print(pg.evaluate("(()=>{const g=__game.renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)})()"))
    if 'title' in want: pg.screenshot(path=out / f'{PRE}title.png')
    if 'keys' in want:
        pg.evaluate('__game.start()'); pg.keyboard.down('w'); pg.wait_for_timeout(1500); pg.keyboard.down('d'); pg.wait_for_timeout(400)
        print('키 입력:', pg.evaluate("({s:-__game.sim.z, v:__game.sim.speed, steer:__game.sim.steer})")); pg.keyboard.up('d'); pg.keyboard.up('w'); pg.keyboard.press('r')
    if set(want) & {*SPOTS, 'arrive'}:
        ready(pg, '&auto')
        for n, s in SPOTS.items():
            if n in want:
                pg.evaluate(f"__game.sim.place({s-6});__game.snap()"); pg.wait_for_function(f"-__game.sim.z>{s}", timeout=30000); pg.screenshot(path=out / f'{PRE}{n}.png')
                print(n, pg.evaluate("[Math.round(__game.fps), __game.renderer.info.render.calls, __game.renderer.info.render.triangles, __game.sim.kept()]"))
                pg.evaluate("__game.renderer.shadowMap.autoUpdate=false"); pg.wait_for_timeout(120); print('  그림자 제외 삼각형', pg.evaluate('__game.renderer.info.render.triangles')); pg.evaluate("__game.renderer.shadowMap.autoUpdate=true")
        if 'arrive' in want:
            pg.evaluate(f"__game.sim.place({GOAL-12});__game.snap()"); pg.wait_for_selector('#card:not([hidden])', timeout=30000); pg.wait_for_timeout(900); pg.screenshot(path=out / f'{PRE}arrive.png'); print(pg.inner_text('#card'))
    if 'mobile' in want:
        c = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True, device_scale_factor=2); m = c.new_page(); ready(m); m.evaluate('__game.start()'); m.wait_for_timeout(1800); m.screenshot(path=out / f'{PRE}mobile.png')
        m.mouse.move(600, 250); m.mouse.down(); m.wait_for_timeout(1200); print('터치 가속:', m.evaluate('__game.sim.speed')); m.mouse.up()
        m.set_viewport_size({'width': 390, 'height': 844}); m.wait_for_timeout(1500); m.screenshot(path=out / f'{PRE}portrait.png')
    b.close()

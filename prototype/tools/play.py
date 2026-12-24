"""키 입력으로 도랑 복귀, 다음 코스 이동, 저사양 모드를 확인한다. 개발 서버(5199) 필요"""
from playwright.sync_api import sync_playwright
U = 'http://localhost:5199/'
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio']); pg = b.new_page(viewport={'width': 1280, 'height': 640})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and 'FBXLoader' not in m.text and errs.append(m.text[:400]))
    go = lambda q: (pg.goto(U + q), pg.wait_for_selector('body.ready', timeout=40000))
    go('?stage=2'); pg.evaluate('__game.start()'); pg.evaluate('__game.sim.place(30);__game.sim.cp=1;__game.snap()')
    pg.keyboard.down('w'); pg.wait_for_function('-__game.sim.z>35.5'); pg.keyboard.down('d'); pg.wait_for_function('__game.sim.fall>0.5', timeout=8000); pg.screenshot(path='shots/s2_fall.png'); print('안내:', pg.inner_text('#hint'))
    pg.keyboard.up('d'); pg.keyboard.up('w'); pg.wait_for_function('__game.sim.falls==1'); print('복귀 위치:', pg.evaluate('-__game.sim.z'))
    go('?stage=1&auto'); pg.evaluate('__game.sim.place(142)'); pg.wait_for_selector('#next:visible', timeout=20000); pg.wait_for_timeout(600); pg.screenshot(path='shots/arrive.png'); pg.keyboard.press('Enter'); pg.wait_for_url('**stage=2'); pg.wait_for_selector('body.ready'); print('다음 코스:', pg.inner_text('#name'))
    go('?stage=2&auto&q=low'); pg.evaluate('__game.sim.place(26);__game.snap()'); pg.wait_for_function('-__game.sim.z>38'); pg.screenshot(path='shots/s2_low.png'); print('저사양:', pg.evaluate('[Math.round(__game.fps), __game.renderer.info.render.triangles]'))
    go('?stage=2&auto'); pg.wait_for_selector('#card:not([hidden])', timeout=75000); print('2단계 완주:', pg.inner_text('#card').replace('\n', ' '), '빠짐', pg.evaluate('__game.sim.falls'))
    print('오류:', errs); b.close()

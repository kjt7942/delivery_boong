"""차량을 네 방향에서 가까이 찍어 한 장으로 붙인다. 사용: python tools/turn.py (개발 서버 5199 필요)"""
import base64, io, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright
VIEWS = [(-2.6, 1.5, -3.4), (3.9, 1.1, -0.3), (2.4, 1.9, 3.6), (0, 2.6, 3.6)]
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'])
    pg = b.new_page(viewport={'width': 960, 'height': 600}); pg.on('console', lambda m: m.type == 'error' and print('CONSOLE', m.text[:900])); pg.on('pageerror', lambda e: print('PAGEERROR', e))
    pg.goto('http://localhost:5199/'); pg.wait_for_selector('body.ready', timeout=60000); pg.wait_for_timeout(1500)
    sheet = Image.new('RGB', (1920, 1200))
    for i, (x, y, z) in enumerate(VIEWS):
        u = pg.evaluate("""([x,y,z])=>{const g=__game,s=g.sim,c=Math.cos(s.yaw),n=Math.sin(s.yaw);
          g.camera.position.set(s.x+x*c+z*n, s.y+y, s.z-x*n+z*c); g.camera.lookAt(s.x, s.y+.75, s.z); g.camera.updateMatrixWorld(); g.draw(); return g.renderer.domElement.toDataURL('image/jpeg',.92)}""", [x, y, z])
        sheet.paste(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).resize((960, 600)), (i % 2 * 960, i // 2 * 600))
    sheet.save(pathlib.Path(__file__).parent.parent / 'shots' / 'turn.jpg', quality=90); b.close()

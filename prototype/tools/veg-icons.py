# 게임 속 채소 모형을 그대로 찍어 화면 표시용 그림(public/ui/veg-*.png)을 만든다. 모형을 고치면 다시 실행: python tools/veg-icons.py [개발 서버 주소]
import base64, pathlib, sys
from playwright.sync_api import sync_playwright
url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173/'
out = pathlib.Path(__file__).parent.parent / 'public/ui'
JS = """async () => {
  const mod = await (await fetch('/src/veggies.js')).text(), THREE = await import(mod.match(/from "([^"]*three\\.js[^"]*)"/)[1]);
  const { HDRLoader } = await import('/node_modules/three/examples/jsm/loaders/HDRLoader.js'), { buildVeg } = await import('/src/veggies.js'), KINDS = Object.keys((await import('/src/stages.js')).CARGO_R);
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), S = 512, res = {}; r.setSize(S, S, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
  const env = await new HDRLoader().loadAsync('/tex/env.hdr'); env.mapping = THREE.EquirectangularReflectionMapping;
  const LONG = { pea: [-0.2, 0.95], cucumber: [-0.3, 0.5], zucchini: [-0.3, 0.5], eggplant: [-0.3, 0.5], pepper: [-0.3, 0.5], radish: [-0.3, 0.5] };
  for (const kind of KINDS) { const [yaw, pitch] = LONG[kind] ?? [0.45, 0.5];
    const s = new THREE.Scene(); s.environment = env; s.environmentIntensity = 0.9; const l = new THREE.DirectionalLight(0xfff2dc, 3); l.position.set(-2, 4, 3); s.add(l);
    const g = buildVeg(kind, 1); g.rotation.set(pitch, yaw, LONG[kind] ? 0.75 : 0, 'ZXY'); s.add(g);
    // 보이는 테두리에 꽉 차게 맞춘다
    g.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(g, true), c = box.getCenter(new THREE.Vector3()), q = box.getSize(new THREE.Vector3()), h = Math.max(q.x, q.y) / 2 * 1.04;
    const cam = new THREE.OrthographicCamera(-h, h, h, -h, 0.1, 20); cam.position.set(c.x, c.y, 10); r.render(s, cam);
    const o = document.createElement('canvas'); o.width = o.height = 160; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(r.domElement, 0, 0, 160, 160); res[kind] = o.toDataURL('image/png');
  }
  r.dispose(); return res;
}"""
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--ignore-gpu-blocklist']); pg = b.new_page()
    pg.goto(url); pg.wait_for_selector('body.ready', timeout=60000)
    for k, d in pg.evaluate(JS).items(): (out / f'veg-{k}.png').write_bytes(base64.b64decode(d.split(',')[1])); print(k, (out / f'veg-{k}.png').stat().st_size)
    b.close()

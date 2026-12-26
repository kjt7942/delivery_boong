"""그래픽 비교용 고정 촬영. 같은 자리, 같은 시각, 같은 난수로 찍어 전후를 화소까지 비교할 수 있다. 개발 서버(5199) 필요.
사용: python tools/look/shot.py <출력 폴더> [--dump] [--pc] [장면...]   --dump: Blender 참고 렌더용으로 장면 형상도 저장한다"""
import base64, json, pathlib, sys
from playwright.sync_api import sync_playwright
args = [a for a in sys.argv[1:] if not a.startswith('--')]; out = pathlib.Path(args[0]); out.mkdir(parents=True, exist_ok=True)
SPOTS = {'start': 6, 'pond': 60, 'mud': 92, 'arrive': None}; want = args[1:] or list(SPOTS)
VIEWS = {'pc': dict(viewport={'width': 1600, 'height': 900}), 'phone': dict(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, device_scale_factor=2)}
INIT = """let s=7;Math.random=()=>(s=(s*16807)%2147483647)/2147483647;const f=requestAnimationFrame.bind(window);window.__seed=()=>{s=7};window.requestAnimationFrame=g=>document.body?.classList.contains('playing')?0:f(g);localStorage.setItem('kkulsong-install','1')"""
SET = """async at=>{const G=__game;__seed();G.renderer.setPixelRatio(Math.min(devicePixelRatio,2));dispatchEvent(new Event('resize'));
  G.sim.place(at??138);G.snap();for(let i=0;i<(at===null?4000:40);i++){G.tick(1/60);if(at===null&&G.sim.phase==='arrive'){for(let k=0;k<150;k++)G.tick(1/60);break}}
  if(at!==null){G.sim.place(at);G.snap();for(let i=0;i<30;i++){G.tick(1/60)}}G.draw();return [G.sim.phase,-G.sim.z]}"""
COST = """()=>{const G=__game,g=G.renderer.getContext(),b=new Uint8Array(4),T=[];const w=performance.now();for(let i=0;performance.now()-w<2500;i++){const t=performance.now();G.draw();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,b);if(t-w>1200)T.push(performance.now()-t)}  // 앞 1.2초는 GPU 예열
  G.renderer.info.reset();G.draw();T.sort((a,b)=>a-b);return {ms:+T[T.length>>1].toFixed(2),calls:G.renderer.info.render.calls,tris:G.renderer.info.render.triangles}}"""
# 보이는 물체의 형상, 인스턴스 행렬, 재질 값을 그대로 꺼낸다
DUMP = """()=>{const G=__game,cam=G.camera,out=[],bufs=[];let off=0;const put=a=>{if(!a)return null;const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength),r=[a.constructor.name,off,a.length];const p=new Uint8Array(Math.ceil(u.length/8)*8);p.set(u);bufs.push(p);off+=p.length;return r};const seen=new Map();
  const geo=g=>{if(seen.has(g.uuid))return seen.get(g.uuid);const o={};for(const [k,a] of Object.entries(g.attributes))if(['position','normal','uv','color','blend','gloss'].includes(k))o[k]=[put(a.array),a.itemSize];o.index=g.index?put(g.index.array):null;o.id=seen.size;seen.set(g.uuid,o);return o};
  G.scene.updateMatrixWorld(true);G.scene.traverse(o=>{if(!o.isMesh)return;let q=o;while(q){if(!q.visible)return;q=q.parent}const m=o.material;
   if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();const src=m.map?.image?.src||m.map?.source?.data?.src||'';
   out.push({name:o.name,type:m.type,inst:o.isInstancedMesh?put(o.instanceMatrix.array):null,count:o.count??1,icol:o.instanceColor?put(o.instanceColor.array):null,world:o.matrixWorld.toArray(),geo:geo(o.geometry),
    mat:{color:m.color?.toArray(),rough:m.roughness,metal:m.metalness,coat:m.clearcoat||0,emit:m.emissive?.toArray(),emitI:m.emissiveIntensity,opacity:m.opacity,transparent:m.transparent,alphaTest:m.alphaTest,vc:!!m.vertexColors,side:m.side,map:src.split('/').pop().slice(0,80),png:m.map?.image?.toDataURL?.('image/png'),key:m.customProgramCacheKey?.().slice(0,60)}})});
  const all=new Uint8Array(off);let p=0;for(const b of bufs){all.set(b,p);p+=b.length}window.__dump=all;
  const L=G.scene.children.find(o=>o.isDirectionalLight);return {bytes:off,objs:out,cam:{world:cam.matrixWorld.toArray(),fov:cam.fov,aspect:cam.aspect},sun:L.position.clone().sub(L.target.position).normalize().toArray(),truck:[G.sim.x,G.sim.y,G.sim.z]}}"""
CHUNK = "([a,b])=>{const s=__dump.subarray(a,b);let r='';for(let i=0;i<s.length;i+=32768)r+=String.fromCharCode(...s.subarray(i,i+32768));return btoa(r)}"
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--mute-audio'])
    for view, opt in VIEWS.items():
        if ('--dump' in sys.argv or '--pc' in sys.argv) and view != 'pc': continue
        for n in want:
            c = b.new_context(**opt); c.add_init_script(INIT); g = c.new_page(); g.on('pageerror', lambda e: print('ERR', e))
            g.goto('http://127.0.0.1:5199/?stage=1&go&auto'); g.wait_for_function("window.__game&&document.body.classList.contains('playing')", timeout=60000, polling=100); g.wait_for_load_state('networkidle'); g.wait_for_timeout(300)
            at = g.evaluate(SET, SPOTS[n]); g.add_style_tag(content='#hud,.pad,#card,#load{display:none!important}'); g.evaluate('__game.draw()'); g.wait_for_timeout(150)
            g.evaluate("()=>{__game.draw();window.__png=__game.renderer.domElement.toDataURL('image/png')}"); (out / f'{view}_{n}.png').write_bytes(base64.b64decode(g.evaluate('__png').split(',')[1]))
            print(view, n, at, g.evaluate(COST), flush=True)
            if '--dump' in sys.argv:
                d = g.evaluate(DUMP); raw = bytearray()
                for i in range(0, d['bytes'], 12_000_000): raw += base64.b64decode(g.evaluate(CHUNK, [i, min(d['bytes'], i + 12_000_000)]))
                
                for i, o in enumerate(d['objs']):  # 로고처럼 코드로 그린 그림
                    if o['mat'].get('png'): f = f'{n}_{i}.png'; (out / f).write_bytes(base64.b64decode(o['mat']['png'].split(',')[1])); o['mat']['png'] = f
                (out / f'{n}.bin').write_bytes(raw); (out / f'{n}.json').write_text(json.dumps(d)); print('  형상', len(d['objs']), f"{len(raw) / 1e6:.0f}MB")
            c.close()
    b.close()

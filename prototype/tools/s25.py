"""폰 없이 갤럭시 S25에서 60프레임이 나올지 어림한다. 개발 서버(5199) 필요.
사용: python tools/s25.py [코스...]            코스를 적지 않으면 전 코스(4분쯤). 주소를 바꾸려면 --url=http://127.0.0.1:5222/
      python tools/s25.py --fit=기록.jsonl     tools/s25-phone.mjs로 폰에서 새로 잰 기록으로 기준표(s25.json)를 다시 만든다

에뮬레이터가 아니다. PC 그래픽카드는 폰과 그리는 방식이 달라 시간으로는 어림할 수 없었다. 그래서 실제 S25에서 잰 값을 자리마다 기준표에 적어 두고,
PC에서는 그때보다 달라진 양(구멍 뚫린 잎과 얇은 잎을 칠한 화소, 구멍 뚫린 것보다 나중에 칠한 화소, 삼각형, 계단 제거)만 세어 더하고 뺀다.
단위 M은 한 장을 그리는 데 드는 그래픽칩의 백만 사이클. 폰이 뜨거워지면 525MHz로 묶이므로 8.75M 이하여야 60프레임이다.
맞는 정도: 어긋남 평균 0.6M, 열에 아홉은 1.2M 안. 재질 셈과 화면 후처리를 바꾼 것은 보지 못한다. 그때는 폰으로 확인하고 기준표를 새로 만든다."""
import json, pathlib, re, sys
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent; opt = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a); picks = [a for a in sys.argv[1:] if not a.startswith('--')]
URL = opt.get('url', 'http://127.0.0.1:5199/'); VIEW = dict(viewport={'width': 411, 'height': 692}, has_touch=True, is_mobile=True, device_scale_factor=2)
INIT = """let s=7;Math.random=()=>(s=(s*16807)%2147483647)/2147483647;const f=requestAnimationFrame.bind(window);window.requestAnimationFrame=g=>document.body?.classList.contains('playing')?0:f(g);localStorage.setItem('kkulsong-install','1')"""
# 갈래마다 칠한 화소 수를 그리는 순서 그대로 센다. late: 구멍 뚫린 잎을 그린 뒤에 칠한 화소(폰은 이때부터 가려진 곳을 건너뛰지 못한다)
MEASURE = r"""async at=>{const G=__game,R=G.renderer,gl=R.getContext(),W=822,H=1384,N=W*H;R.setPixelRatio(2);dispatchEvent(new Event('resize'));G.sim.place(at);G.snap();for(let i=0;i<30;i++){G.tick(1/60);if(i>26)G.draw()}
  R.info.reset();G.draw();const calls=R.info.render.calls,tris=R.info.render.triangles/1e6;
  const seq=[],undo=[],kind=o=>{const m=o.material;return m.alphaTest>0?3:m.side===2?2:o.geometry.attributes.blend?1:0},all=[];G.scene.traverseVisible(o=>{if(o.isMesh&&!Array.isArray(o.material))all.push(o)});
  const mats=window.__cnt??=new Map(),paint=m=>{let x=mats.get(m);if(!x){x=m.clone();x.defines=m.defines;Object.assign(x,{alphaToCoverage:false,blending:5,blendEquation:100,blendSrc:201,blendDst:201,blendSrcAlpha:201,blendDstAlpha:201,transparent:false});const was=m.onBeforeCompile,u={value:new (G.scene.position.constructor)()};x.userData={paint:u};
    x.onBeforeCompile=function(sh,r){was.call(m,sh,r);sh.uniforms.paint=u;const cut=m.alphaTest>0&&m.map;sh.fragmentShader='uniform vec3 paint;'+(cut?'uniform sampler2D map;varying vec2 vMapUv;':'')+'void main(){'+(cut?`if(texture2D(map,vMapUv).a<${m.alphaTest.toFixed(3)})discard;`:'')+'gl_FragColor=vec4(paint,1.);}'};x.customProgramCacheKey=()=>'cnt'+m.customProgramCacheKey()+m.uuid;mats.set(m,x)}return x};
  const RT=G.post.passes[0].target.clone();RT.samples=0;RT.depthTexture=null;RT.setSize(W,H);let holed=false;
  for(const o of all){const m=o.material,b=o.onBeforeRender;if(!m.isMeshStandardMaterial||m.transparent){o.visible=false;undo.push(()=>o.visible=true);continue}const k=kind(o),x=paint(m);x.id=m.id;o.material=x;undo.push(()=>{o.material=m;o.onBeforeRender=b});
    o.onBeforeRender=function(...a){b.apply(this,a);if(k===3)holed=true;x.userData.paint.value.set(k===0?1:k===1?1/64:0,k===2?1:k===3?1/64:0,holed&&k<3?1:0);x.uniformsNeedUpdate=true}}
  const others=[];G.scene.traverseVisible(o=>{if(o.isPoints||o.isLine||o.isSprite)others.push(o)});others.forEach(o=>o.visible=false);const bg=G.scene.background,Col=G.scene.fog.color.constructor,cc=R.getClearColor(new Col()),ca=R.getClearAlpha(),au=R.shadowMap.autoUpdate;R.shadowMap.autoUpdate=false;G.scene.background=null;R.setClearColor(0,0);R.setRenderTarget(RT);R.clear();R.render(G.scene,G.camera);
  const h=new Uint16Array(N*4);R.readRenderTargetPixels(RT,0,0,W,H,h);R.setRenderTarget(null);R.setClearColor(cc,ca);R.shadowMap.autoUpdate=au;G.scene.background=bg;others.forEach(o=>o.visible=true);undo.forEach(f=>f());RT.dispose();
  const half=v=>{const e=v>>10&31,f=v&1023;return e?2**(e-15)*(1+f/1024):f/1024*2**-14},s=[0,0,0,0,0];for(let i=0;i<h.length;i+=4){const r=half(h[i]),g=half(h[i+1]);s[0]+=Math.floor(r+1e-3);s[1]+=(r%1)*64;s[2]+=Math.floor(g+1e-3);s[3]+=(g%1)*64;s[4]+=half(h[i+2])}
  return {samples:G.post.passes[0].target.samples,calls,tris,solid:s[0]/N,land:s[1]/N,leaf:s[2]/N,hole:s[3]/N,late:s[4]/N}}"""
def collect(points):  # {코스: [지점...]}
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--mute-audio']); err = []
        for st, spots in points.items():
            c = b.new_context(**VIEW); c.add_init_script(INIT); g = c.new_page(); g.on('console', lambda m: m.type == 'error' and err.append(m.text[:200])); g.on('pageerror', lambda e: err.append(str(e)[:200]))
            g.goto(f'{URL}?stage={st}&go&auto'); g.wait_for_function("window.__game&&document.body.classList.contains('playing')", timeout=40000, polling=100); g.wait_for_timeout(600)
            for s in spots: out[f'{st}:{s}'] = g.evaluate(MEASURE, s)
            c.close(); yield st, {k: v for k, v in out.items() if k.split(':')[0] == str(st)}, err[:2]; err.clear()
        b.close()
REF = HERE / 's25.json'; WEIGHT = dict(hole=3.0, leaf=0.5, late=1.3, tris=0.4, samples=0.35); LIMIT = 8.75  # WEIGHT: 순서를 바꾸기 전과 후 두 판을 폰에서 잰 210곳에 맞춘 값
BORROW = {36: (35, [40, 160, 440, 700, 1000])}  # 폰에서 재지 않은 코스: 재질이 비슷한 코스의 평균을 기준으로 빌린다. 실측이 있는 겨울 코스끼리 빌려 보니 어긋남 평균 1.0M, 열에 아홉은 1.6M 안
# 기준을 잰 뒤에 없앤 헛계산(2026-12-27). 105곳을 견주면 빛 하나가 0.40±0.17M, 안개 띠가 0.74±0.22M이라 낮은 쪽으로 뺀다. 폰에서 기준표를 새로 재면(--fit) 이 줄을 0으로 되돌린다
SAVED = lambda st: 0 if st in BORROW else 0.2 + 0.2 * (st in (3, 5, 11, 20, 26, 32)) + 0.5 * (st in (19, 26, 32))  # 집 등불(모든 코스) + 전조등 + 안개 띠
guess = lambda f, ref: ref['M'] + sum(w * (f[k] - ref[k]) for k, w in WEIGHT.items())
def main():
    ref = json.loads(REF.read_text('utf8')) if REF.exists() else {}
    if 'fit' in opt:
        phone = {k: v for l in open(opt['fit'], encoding='utf8') if l.startswith('{') for k, v in json.loads(l).items()}; pts = {}
        for k in phone: pts.setdefault(int(k.split(':')[0]), []).append(int(k.split(':')[1]))
        for st, r, err in collect(pts):
            for k, f in r.items(): ref[k] = dict(M=round(phone[k]['M'] - (phone[k]['mhz'] - 525) * 0.0041, 2), **{q: round(f[q], 3) for q in WEIGHT})  # 칩이 빠를수록 기억 장치를 기다리는 사이클이 는다. 525MHz일 때로 맞춘다
            print(st, '기준을 적음', err or '', flush=True)
        REF.write_text('{\n' + ',\n'.join(f'{json.dumps(k)}: {json.dumps(ref[k])}' for k in sorted(ref, key=lambda k: [int(x) for x in k.split(':')])) + '\n}\n', 'utf8'); return
    for st, (src, spots) in BORROW.items():
        if not any(k.startswith(f'{st}:') for k in ref): near = [v for k, v in ref.items() if k.startswith(f'{src}:')]; ref.update({f'{st}:{s}': dict({q: sum(v[q] for v in near) / len(near) for q in ['M', *WEIGHT]}, src=src) for s in spots})
    pts = {}
    for k in ref: st, s = map(int, k.split(':')); (not picks or str(st) in picks) and pts.setdefault(st, []).append(s)
    for x in picks: int(x) in pts or print(x, '기준표에 없는 코스')
    bad = []
    for st, r, err in collect(pts):
        m = {k: guess(f, ref[k]) - SAVED(st) for k, f in r.items()}; k = max(m, key=m.get); src = ref[k].get('src'); gap = 1.6 if src else 0.6; word = '안전' if m[k] <= LIMIT - gap else '아슬아슬' if m[k] <= LIMIT + gap else '위험'; word != '안전' and bad.append(st)
        print(f"{st:>2}코스  {word:5} 가장 무거운 {k.split(':')[1]:>4} 지점 {m[k]:4.1f}M (기준 {ref[k]['M']:.1f}M)  뜨거운 폰 {min(60, 525 / m[k]):.0f}프레임", f'({src}코스 기준을 빌림)' if src else '', err or '', flush=True)
    print('살펴볼 코스:', bad or '없음')
if __name__ == '__main__': main()

"""게임 화면과 같은 구도의 Blender Cycles 참고 렌더. shot.py --dump로 뽑은 형상과 카메라에 물리 재질과 실제 하늘빛을 입힌다.
사용: blender -b --factory-startup -P tools/look/render.py -- <덤프 폴더> <출력 폴더> <장면> [샘플 수=192] [가로 비율%=100]
게임 형상은 그대로 쓴다. 그래서 차이는 빛, 공기, 재질에서만 나온다. 형상 자체의 부족함은 이 렌더에도 그대로 보인다."""
import bpy, json, math, pathlib, sys
import numpy as np
from mathutils import Matrix, Vector
src, out, name, *more = sys.argv[sys.argv.index('--') + 1:]
samples, pct = (int(more[0]) if more else 192), (int(more[1]) if len(more) > 1 else 100)
TEX = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'tex'
D = json.loads(pathlib.Path(src, name + '.json').read_text()); RAW = pathlib.Path(src, name + '.bin').read_bytes()
KIND = {'Float32Array': 'f4', 'Uint32Array': 'u4', 'Uint16Array': 'u2', 'Uint8Array': 'u1', 'Int16Array': 'i2', 'Int8Array': 'i1'}
def arr(r): return None if r is None else np.frombuffer(RAW, KIND[r[0]], r[2], r[1])
ZUP = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # three.js는 y가 위, Blender는 z가 위
def mat4(a): return Matrix(np.asarray(a, 'f8').reshape(4, 4).T.tolist())
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene

class Nodes:
    """노드를 짧게 잇는 도우미. 입력에 소켓을 주면 연결하고 값을 주면 넣는다"""
    def __init__(s, name): s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.out = s.t.nodes.new('ShaderNodeOutputMaterial')
    def set(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock)
        elif v is not None: sock.default_value = v
    def n(s, kind, out=0, props={}, **kw):
        x = s.t.nodes.new('ShaderNode' + kind)
        for k, v in props.items(): setattr(x, k, v)
        for k, v in kw.items(): s.set(x.inputs[int(k[1:]) if k[0] == 'i' and k[1:].isdigit() else k.replace('_', ' ')], v)
        return x.outputs[out]
    def math(s, op, a, b=0., c=None): return s.n('Math', props={'operation': op, 'use_clamp': False}, i0=a, i1=b, i2=c)
    def step(s, x, a, b, lo=0., hi=1.): return s.n('MapRange', props={'interpolation_type': 'SMOOTHSTEP'}, i0=x, i1=a, i2=b, i3=lo, i4=hi)
    def mix(s, f, a, b, how='MIX'):
        x = s.t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = how
        for i, v in ((0, f), (6, a), (7, b)): s.set(x.inputs[i], v)
        return x.outputs[2]
    def mul(s, a, b): return s.mix(1., a, b, 'MULTIPLY')
    def attr(s, name, out='Color'): x = s.t.nodes.new('ShaderNodeAttribute'); x.attribute_name = name; return x.outputs[out]
    def img(s, file, vec, data=False, box=False):
        im = bpy.data.images.load(str(TEX / file), check_existing=True); im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
        x = s.t.nodes.new('ShaderNodeTexImage'); x.image = im
        if box: x.projection = 'BOX'; x.projection_blend = .3
        s.set(x.inputs[0], vec); return x
    def scale(s, v, k): return s.n('VectorMath', props={'operation': 'SCALE'}, i0=v, i3=k)
    def lum(s, c): return s.n('RGBToBW', i0=c)
    def bump(s, h, strength, dist, normal=None): return s.n('Bump', Height=h, Strength=strength, Distance=dist, Normal=normal)
    def bsdf(s, **kw): return s.n('BsdfPrincipled', **kw)
    def done(s, surf, **kw):
        s.set(s.out.inputs[0], surf); return s.m

def rgb(c): return (*c[:3], 1.)
def leafy(s, col, rough, normal=None, thru=.42):
    """잎: 앞은 왁스층이 반들거리고, 뒤에서 온 빛은 노랗게 비쳐 나온다"""
    face = s.bsdf(Base_Color=col, Roughness=rough, Normal=normal, Specular_IOR_Level=.45)
    back = s.n('BsdfTranslucent', Color=s.mix(1., col, (1.5, 1.35, .55, 1), 'MULTIPLY'), Normal=normal)
    return s.n('MixShader', i0=thru, i1=face, i2=back)

def material(o):
    m, g = o['mat'], o['geo']; key, col = m['key'] or '', rgb(m['color'] or [1, 1, 1]); s = Nodes(key[:20] or o['type'])
    info = lambda: s.t.nodes.new('ShaderNodeObjectInfo'); P = lambda: s.n('NewGeometry')
    tint = info().outputs['Color'] if o['icol'] else (1, 1, 1, 1); rnd = lambda: info().outputs['Random']
    if o['type'] == 'ShaderMaterial':  # 연못: 흐린 물, 잔물결
        w = s.n('TexNoise', Vector=P(), Scale=2.2, Detail=5., Roughness=.55)
        glass = s.bsdf(Base_Color=(.55, .5, .36, 1), Roughness=.015, IOR=1.33, Transmission_Weight=1., Normal=s.bump(w, .12, .06))
        s.set(s.out.inputs[1], s.n('VolumePrincipled', Color=(.32, .25, .13, 1), Density=1.6)); return s.done(glass)
    if 'blend' in g:  # 땅
        uv, B = s.n('UVMap'), s.n('SeparateColor', i0=s.attr('blend')); sep = B.node; mud, grav, moss, wet = sep.outputs[0], sep.outputs[1], sep.outputs[2], s.attr('blend', 'Alpha')
        dry = s.img('forest_ground_04_Diffuse.webp', uv).outputs[0]; br = s.math('MULTIPLY', s.lum(dry), 1.8)
        mudc = s.mul(s.img('forest_ground_06_Diffuse.webp', s.scale(uv, 1.3)).outputs[0], (.95, .72, .52, 1))
        ms = s.mul(s.img('mossy_rock_Diffuse.webp', s.scale(uv, 1.9)).outputs[0], (.68, .84, .3, 1))
        c = s.mix(s.step(s.math('MULTIPLY_ADD', br, .3, s.math('SUBTRACT', mud, .15)), .1, .8), s.mul(dry, (1.5, 1.2, .95, 1)), mudc)
        c = s.mix(s.step(s.math('MULTIPLY_ADD', br, .35, s.math('SUBTRACT', moss, .2)), .25, .75), c, ms)
        c = s.mix(wet, c, s.mul(c, (.42, .4, .38, 1)))
        fine = s.n('TexNoise', Vector=P(), Scale=9., Detail=9., Roughness=.62); peb = s.n('TexVoronoi', Vector=P(), Scale=5.5, Randomness=1.)
        h = s.math('ADD', s.math('MULTIPLY', s.lum(s.img('forest_ground_04_Diffuse.webp', s.scale(uv, 2.3)).outputs[0]), .9), s.math('MULTIPLY', fine, .8))
        h = s.math('SUBTRACT', h, s.math('MULTIPLY', peb, s.math('MULTIPLY_ADD', grav, .5, .15)))
        nm = s.n('NormalMap', Color=s.img('forest_ground_04_nor_gl.webp', uv, True).outputs[0], Strength=1.3)
        low = s.step(s.math('MULTIPLY_ADD', fine, -.55, s.math('ADD', wet, .02)), .15, .55)  # 낮은 곳부터 물이 고인다
        return s.done(s.bsdf(Base_Color=c, Roughness=s.mix(low, (.9, .9, .9, 1), (.36, .36, .36, 1)), Normal=s.bump(h, s.step(low, 0., 1., .9, .12), .09, nm)))
    if key.startswith('leafy'):
        p = s.n('TexCoord', 3); mott = s.n('TexNoise', Vector=P(), Scale=3.2, Detail=6.); vary = s.n('HueSaturation', Hue=s.step(rnd(), 0., 1., .485, .515), Saturation=.88, Value=s.step(rnd(), 0., 1., .75, 1.1), Color=(1, 1, 1, 1)); vn = vary.node
        if m['map']:
            t = s.img(m['map'], s.n('UVMap')); s.set(vn.inputs['Color'], s.mul(t.outputs[0], col))
            leaf = leafy(s, vary, .42, s.bump(s.lum(t.outputs[0]), .5, .02), .38)
            return s.done(s.n('MixShader', i0=s.math('GREATER_THAN', t.outputs[1], m['alphaTest'] or .45), i1=s.n('BsdfTransparent'), i2=leaf))
        base = s.mul(s.attr('vcol') if 'color' in g else col, tint); base = s.mul(base, s.mix(mott, (.62, .66, .5, 1), (1.25, 1.2, 1.1, 1)))
        if 'leafy0falsefalse' in key: return s.done(leafy(s, base, .72, s.bump(mott, .5, .03), .22))  # 낙엽
        s.set(vn.inputs['Color'], base); u = s.n('SeparateXYZ', i0=s.n('UVMap')).node.outputs
        if '0.012true' in key:  # 배추: 잎맥 사이가 도톰하게 부푼다
            cell = s.n('TexVoronoi', props={'feature': 'DISTANCE_TO_EDGE'}, Vector=s.n('UVMap'), Scale=17.); rib = s.step(cell, 0., .16)
            return s.done(leafy(s, vary, .36, s.bump(s.math('ADD', rib, s.math('MULTIPLY', mott, .5)), .55, .06), .5))
        if '0.03false' in key: return s.done(leafy(s, vary, .38, s.bump(s.n('TexWave', Vector=s.n('UVMap'), Scale=9.), .12, .02), .3))
        return s.done(leafy(s, vary, .5, None, .45))
    if 'uSun' in key:  # 대파 줄기
        u = s.n('SeparateXYZ', i0=s.n('UVMap')).node.outputs; stretch = s.n('Mapping', Vector=s.n('UVMap'), Scale=(60., 1.3, 1.))
        f = s.n('TexNoise', Vector=stretch, Scale=1., Detail=6.); y = s.math('MULTIPLY_ADD', s.math('SUBTRACT', f, .5), .22, u[1])
        c = s.mix(s.step(y, .2, .55), (.80, .78, .62, 1), (.46, .60, .20, 1)); c = s.mix(s.step(y, .5, .95), c, (.10, .27, .07, 1)); c = s.mix(s.step(y, 0., .1), (.12, .075, .04, 1), c)
        return s.done(s.bsdf(Base_Color=s.mul(c, s.mix(f, (.65, .65, .6, 1), (1.15, 1.15, 1.1, 1))), Roughness=.36, Normal=s.bump(f, .35, .04), Subsurface_Weight=.25, Subsurface_Radius=(.5, .6, .2), Subsurface_Scale=.25))
    if m['map'] and 'mossy' in m['map']:  # 바위
        k = s.scale(P(), .62); t = s.img('mossy_rock_Diffuse.webp', k, box=True).outputs[0]; big = s.n('TexNoise', Vector=P(), Scale=2.6, Detail=10., Roughness=.6)
        up = s.n('SeparateXYZ', i0=s.n('NewGeometry', 1)).node.outputs[2]; mos = s.step(s.math('MULTIPLY_ADD', big, .7, up), .95, 1.5) if o['inst'] else 0.
        c = s.mix(mos, s.mul(s.mul(t, (1.7, 1.6, 1.5, 1)), tint), s.mix(big, (.05, .075, .015, 1), (.16, .2, .05, 1)))
        return s.done(s.bsdf(Base_Color=c, Roughness=s.mix(mos, (.62, .62, .62, 1), (.95, .95, .95, 1)), Normal=s.bump(s.math('ADD', s.lum(t), s.math('MULTIPLY', big, 1.2)), .8, .12)))
    logo = s.img(pathlib.Path(src, m['png']).resolve(), s.n('UVMap')).outputs[1] if m.get('png') and m['transparent'] else None
    if m.get('png'): col = s.mul(s.img(pathlib.Path(src, m['png']).resolve(), s.n('UVMap')).outputs[0], col)
    base = s.mul(s.mul(s.attr('vcol'), col) if 'color' in g else col, tint); rough, metal = m['rough'] if m['rough'] is not None else .8, m['metal'] or 0.
    if 'gloss' in g: q = s.n('SeparateXYZ', i0=s.attr('gloss', 'Vector')).node.outputs; rough, metal = q[0], q[1]
    if (m['opacity'] or 1) < .9:  # 유리와 이슬
        dew = o['inst'] is not None
        return s.done(s.bsdf(Base_Color=(1, 1, 1, 1), Roughness=0., IOR=1.33, Transmission_Weight=1.) if dew else s.n('MixShader', i0=s.n('Fresnel', IOR=1.45), i1=s.n('BsdfTransparent', Color=(.86, .92, .92, 1)), i2=s.n('BsdfGlossy', Roughness=.02)))
    grain = s.n('TexNoise', Vector=s.n('TexCoord', 3), Scale=14., Detail=6.); dust = s.step(grain, .45, .75, 0., .1)
    surf = s.bsdf(Base_Color=s.mix(dust, base, (.24, .17, .1, 1)), Roughness=rough, Metallic=metal, Coat_Weight=m['coat'] or 0., Coat_Roughness=.08, Normal=s.bump(grain, .03, .01),
        Emission_Color=rgb(m['emit'] or [0, 0, 0]), Emission_Strength=(m['emitI'] or 0.) if any(m['emit'] or []) else 0.)
    return s.done(surf if logo is None else s.n('MixShader', i0=logo, i1=s.n('BsdfTransparent'), i2=surf))

meshes, mats, used = {}, {}, 0
def mesh(o, mk):
    g = o['geo']; k = (g['id'], mk)
    if k in meshes: return meshes[k]
    v = arr(g['position'][0]).reshape(-1, g['position'][1])[:, :3]; f = arr(g['index']); f = np.arange(len(v)) if f is None else f; f = f[:len(f) // 3 * 3].astype('i4').reshape(-1, 3)
    f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; ids, f = np.unique(f, return_inverse=True); f = f.reshape(-1, 3)
    me = bpy.data.meshes.new('m'); me.vertices.add(len(ids)); me.vertices.foreach_set('co', v[ids].astype('f4').ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel().astype('i4'))
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, 3, 'i4')); me.update(calc_edges=True)
    def take(n):
        a = arr(g[n][0]).reshape(-1, g[n][1])[ids]; return a / 255 if a.dtype == 'u1' else a
    if 'uv' in g: me.uv_layers.new(name='UVMap').data.foreach_set('uv', take('uv')[f.ravel()].astype('f4').ravel())
    for n in ('color', 'blend'):
        if n in g: a = take(n); a = np.c_[a, np.ones(len(a))] if a.shape[1] == 3 else a; me.attributes.new('vcol' if n == 'color' else n, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', a.astype('f4').ravel())
    if 'gloss' in g: a = take('gloss'); me.attributes.new('gloss', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.c_[a[:, :2], np.zeros(len(a))].astype('f4').ravel())
    me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); 
    if 'normal' in g and 'blend' not in g: me.normals_split_custom_set_from_vertices(take('normal').astype('f4'))
    me.materials.append(mats[mk]); meshes[k] = me; return me

for o in D['objs']:
    m, g = o['mat'], o['geo']; P = arr(g['position'][0]).reshape(-1, g['position'][1])
    if o['type'] == 'ShaderMaterial' and (len(P) < 1000 or np.ptp(P[:, 2]) > .01): continue  # 하늘과 김
    if o['type'] == 'MeshBasicMaterial': continue
    mk = json.dumps([m, 'color' in g, 'gloss' in g, 'blend' in g, bool(o['inst']), bool(o['icol'])], sort_keys=True)
    if mk not in mats: mats[mk] = material(o)
    me = mesh(o, mk); W = ZUP @ mat4(o['world']); n = o['count']
    I = arr(o['inst']).reshape(-1, 16)[:n] if o['inst'] else [None]; C = arr(o['icol']).reshape(-1, 3)[:n] if o['icol'] else None
    for i, a in enumerate(I):
        ob = bpy.data.objects.new('o', me); ob.matrix_world = W if a is None else W @ mat4(a); used += 1
        if C is not None: ob.color = (*map(float, C[i]), 1)
        sc.collection.objects.link(ob)

# 해, 하늘, 안개, 먼 언덕. 해 방향은 게임과 같다
L = Vector((D['sun'][0], -D['sun'][2], D['sun'][1])).normalized(); sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 13; sun.color = (1, .74, .48); sun.angle = math.radians(1.2)
so = bpy.data.objects.new('sun', sun); so.rotation_euler = L.to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(so)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; sky = nt.nodes.new('ShaderNodeTexSky'); sky.sky_type = 'NISHITA'; sky.sun_disc = False; sky.sun_elevation = math.asin(L.z); sky.sun_rotation = math.atan2(L.x, L.y); sky.dust_density = 2.2; sky.air_density = 1.1
nt.links.new(sky.outputs[0], nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value = .12
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); co.matrix_world = ZUP @ mat4(D['cam']['world']); sc.collection.objects.link(co); sc.camera = co
cam.sensor_fit = 'VERTICAL'; cam.angle = math.radians(D['cam']['fov']); eye = co.matrix_world.translation; truck = Vector((D['truck'][0], -D['truck'][2], D['truck'][1]))
cam.dof.use_dof = True; cam.dof.focus_distance = max(1., (truck - eye).length); cam.dof.aperture_fstop = .75; cam.clip_end = 900  # 작은 세상이라 조리개를 열어 접사처럼 찍는다
rng = np.random.default_rng(3); hill = Nodes('hill'); hm = hill.done(hill.bsdf(Base_Color=(.05, .085, .03, 1), Roughness=1.)); vs, fs = [], []
for ring, (R, H) in enumerate(((95, 9), (150, 20), (240, 40))):
    ph = rng.uniform(0, 6.28, 6)
    for i in range(361):
        a = math.radians(i); h = H * (.5 + sum(math.sin(a * (k * 3 + 2) + ph[k]) / (k + 2) for k in range(6)) * .22) + rng.uniform(0, H * .06); x, y = eye.x + R * math.cos(a), eye.y + R * math.sin(a); vs += [(x, y, -12), (x, y, h)]
        if i: j = ring * 722 + i * 2; fs.append((j - 2, j, j + 1, j - 1))
hme = bpy.data.meshes.new('hill'); hme.from_pydata(vs, [], fs); hme.materials.append(hm); sc.collection.objects.link(bpy.data.objects.new('hill', hme))
fog = Nodes('fog'); hgt = fog.n('SeparateXYZ', i0=fog.n('NewGeometry')).node.outputs[2]
fog.set(fog.out.inputs[1], fog.n('VolumeScatter', Color=(.97, .95, .92, 1), Density=fog.step(hgt, -2., 14., .0016, .0004), Anisotropy=.62))
bpy.ops.mesh.primitive_cube_add(size=1, location=(eye.x, eye.y, 20)); box = bpy.context.object; box.scale = (560, 560, 80); box.data.materials.append(fog.m)

r = sc.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y, r.resolution_percentage = 1600, 900, pct; r.filepath = str(pathlib.Path(out, name + '.png').resolve()); r.use_persistent_data = False
pref = bpy.context.preferences.addons['cycles'].preferences; pref.compute_device_type = 'OPTIX'; pref.get_devices()
for d in pref.devices: d.use = d.type == 'OPTIX'
cy = sc.cycles; cy.device = 'GPU'; cy.samples = samples; cy.adaptive_threshold = .02; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 10; cy.transparent_max_bounces = 24; cy.volume_bounces = 1; cy.volume_step_rate = 4; cy.sample_clamp_indirect = 6; cy.caustics_refractive = False
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .35
print('물체', used, '재질', len(mats), '장치', [d.name for d in pref.devices if d.use], flush=True); bpy.ops.render.render(write_still=True)

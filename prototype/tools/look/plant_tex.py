"""식물 무늬 그림을 만든다: public/tex/plants.webp(색, 투명) 와 plants_n.webp(굴곡). 사용: python tools/look/plant_tex.py
사진이 아니라 식물의 갈라짐 규칙으로 그린다. 고사리는 잎조각 → 작은 잎 → 갈래로 두 번 더 갈라지고, 구절초 꽃잎은 끝에 얕은 톱니와 세로 골이 있다.
배치(1024 기준, y는 위에서): 고사리 잎조각 2장 0~300, 300~600 / 꽃잎 3장 x 0,150,300 / 구절초 잎 x 460~860"""
import pathlib
import numpy as np
from PIL import Image
from scipy import ndimage as nd
S, N = 2, 1024; W = S * N; OUT = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'tex'
col, hgt, alp = np.zeros((W, W, 3)), np.zeros((W, W)), np.zeros((W, W)); rng = np.random.default_rng(5)
def fbm(shape, size, seed):
    r = np.random.default_rng(seed); o = 0
    for k in range(4): n = nd.zoom(r.random((shape[0] * 2 ** k // size + 3, shape[1] * 2 ** k // size + 3)), size / 2 ** k, order=1)[:shape[0], :shape[1]]; o = o + n * .5 ** k
    return o / 1.875
def lobe(bx, by, ang, L, w, c, bend=0., tip=3.5, foot=1., H=1., veins=7, box=(0, W, 0, W)):
    """잎 갈래 하나. (bx,by)에서 ang 방향으로 L만큼, 반폭 w. foot: 밑동 너비 비율"""
    d, n = np.array([np.cos(ang), np.sin(ang)]), np.array([-np.sin(ang), np.cos(ang)]); R = L + w + abs(bend) + 2
    x0, x1, y0, y1 = int(max(box[0], bx - R)), int(min(box[1], bx + R)), int(max(box[2], by - R)), int(min(box[3], by + R))
    if x1 <= x0 or y1 <= y0: return
    yy, xx = np.mgrid[y0:y1, x0:x1]; px, py = xx - bx, yy - by; s = (px * d[0] + py * d[1]) / L; q = px * n[0] + py * n[1] - bend * np.clip(s, 0, 1) ** 2
    t = np.clip(s, 0, 1); prof = w * np.sqrt(np.clip(1 - t ** tip, 0, 1)) * (foot + (1 - foot) * np.clip(t * 3, 0, 1)) + 1e-6; u = q / prof
    m = (np.abs(u) < 1) & (s > -.02) & (s < 1); mid = np.exp(-(q / max(1.1, w * .09)) ** 2); lat = np.abs(((s * veins - np.abs(u) * 1.1) % 1) - .5); lat = np.exp(-(lat / .13) ** 2) * (1 - np.abs(u)) * (w > 7)
    h = H * w * (.35 * np.sqrt(np.clip(1 - u ** 4, 0, 1)) + .12 * np.clip(1 - u * u, 0, 1) - .22 * mid - .07 * lat); o = hgt[y0:y1, x0:x1]; k = m & (h + 1 > o)
    shade = (.86 + .2 * np.clip(1 - np.abs(u) ** 3, 0, 1))[..., None]; C = np.array(c) * shade; C = C + (np.array([.60, .66, .34]) - C) * (mid * .5 + lat * .16)[..., None]
    col[y0:y1, x0:x1][k] = C[k]; o[k] = h[k] + 1; alp[y0:y1, x0:x1][k] = 1
def pinna(y0, seed, age):
    """고사리 잎조각 한 장. 왼쪽이 밑동"""
    r = np.random.default_rng(seed); cy, L = (y0 + 150) * S, 985 * S; x0 = 14 * S; box = (0, W, y0 * S + 4, (y0 + 300) * S - 4); K = 25
    axis = lambda t: cy + np.sin(t * 2.6) * 7 * S
    for i in range(K, -1, -1):
        for side in (-1, 1):
            t = (i + .35 + (.22 if side > 0 else 0)) / (K + 1.2); ln = 138 * S * (1 - t) ** .82 * min(1, .72 + t * 3) * r.uniform(.94, 1.05) + 5 * S; ang = side * np.radians(76 - 34 * t + r.uniform(-3, 3)); bx, by = x0 + t * L, axis(t)
            g = np.array([.36, .485, .165]) * r.uniform(.86, 1.12) + np.array([.07, .045, -.01]) * t; n = max(1, int(ln / (10.5 * S)))
            if r.random() < age: g = g * .55 + np.array([.42, .27, .10]) * .5
            wing = ln * .06 + 3 * S; lobe(bx, by, ang, ln, wing, g, bend=side * -ln * .07, foot=.9, H=.6, veins=n * 2, box=box)
            for j in range(n):  # 작은 잎의 갈래: 밑동 쪽이 길고 끝으로 갈수록 붙는다
                f = (j + .6) / (n + .5); a = ang; px, py = bx + np.cos(a) * ln * f, by + np.sin(a) * ln * f; nx, ny = -np.sin(a), np.cos(a); b = side * -ln * .07 * f * f; px += nx * b; py += ny * b
                sl = (ln * .185 + 2.5 * S) * (1 - f) ** .55 * r.uniform(.93, 1.05)
                for q in (-1, 1): lobe(px, py, a + q * np.radians(66 - 16 * f), sl, min(ln / n * .45, sl * .5), g * r.uniform(.95, 1.06), bend=-q * sl * .1, foot=1.05, veins=5, box=box)
    lobe(x0 + L * .955, axis(.955), 0, L * .043, 5 * S, (.45, .55, .2), box=box)
    xs = np.arange(0, int(x0 + L * .97)); t = np.clip((xs - x0) / L, 0, 1)
    for off in range(-5 * S, 5 * S + 1):  # 잎줄기
        w = (4.2 - 3.4 * t) * S; k = np.abs(off) <= w; y = (axis(t) + off).astype(int); u = off / np.maximum(w, .1); c = np.array([.55, .56, .27])[None] * (1.05 - .3 * u[:, None] ** 2); col[y[k], xs[k]] = c[k]; hgt[y[k], xs[k]] = (1 + 6 * S * np.sqrt(np.clip(1 - u * u, 0, 1)))[k]; alp[y[k], xs[k]] = 1
def petal(x0, seed):
    """꽃잎 한 장. 아래가 밑동. 흰색으로 그려 두고 게임에서 꽃 색을 입힌다"""
    r = np.random.default_rng(seed); w, h = 140 * S, 410 * S; X, Y = (x0 + 5) * S, 607 * S; yy, xx = np.mgrid[0:h, 0:w]; v = 1 - yy / h; u = (xx / w - .5) * 2 + .05 * np.sin(v * 3 + seed)
    prof = np.interp(v, [0, .08, .3, .55, .75, .9, 1], [.26, .3, .56, .82, .95, .97, .97]); a = u / prof; teeth = .035 * np.cos(a * np.pi * 2.0 + r.uniform(-.4, .4)) + .012 * np.cos(a * 17 + seed); top = .955 - .15 * np.abs(a) ** 2.8 + teeth
    m = (np.abs(a) < 1) & (v < top) & (v > .004); groove = sum(np.exp(-((a - g) / .085) ** 2) for g in (-.36, .34)); fine = nd.gaussian_filter1d(r.normal(0, 1, w), 1.6 * S)[None] * np.ones((h, 1)); fine = nd.map_coordinates(fine, [yy, np.clip((a * .5 + .5) * w, 0, w - 1)], order=1)
    c = np.ones((h, w, 3)) * (.95 - .05 * groove - .035 * np.clip(fine * 3, -1, 1))[..., None]; base = np.clip(1 - v / .3, 0, 1)[..., None] ** 1.5; c = c * (1 - base * np.array([.10, .06, .38])); edge = np.clip((np.abs(a) - .82) / .18, 0, 1)[..., None]; c *= 1 - .05 * edge
    H = 1 + 9 * S * (.6 * np.sqrt(np.clip(1 - a ** 2, 0, 1)) - .32 * groove + .10 * fine)
    col[Y:Y + h, X:X + w][m] = c[m]; hgt[Y:Y + h, X:X + w][m] = H[m]; alp[Y:Y + h, X:X + w][m] = 1
def mumleaf(cx, by):
    """구절초 잎: 쑥처럼 깃꼴로 깊게 갈라지고 갈래마다 다시 무딘 톱니. 아래가 잎자루"""
    g = np.array([.27, .40, .17]); box = ((cx - 195) * S, (cx + 195) * S, 610 * S, 1018 * S); up = -np.pi / 2
    def spray(x, y, a, L, w, c):
        for f, q, k in ((.45, .75, .34), (.68, .62, .28)):
            for sd in (-1, 1): lobe(x + np.cos(a) * L * f, y + np.sin(a) * L * f, a + sd * q, L * k, w * .5, c * rng.uniform(.95, 1.05), foot=1.1, tip=4, veins=4, box=box)
        lobe(x, y, a, L, w * .8, c, foot=.45, tip=4, veins=8, box=box)
    lobe(cx * S, by * S, up, 330 * S, 13 * S, g * 1.1, foot=.8, H=.8, box=box)
    for f, L, q in ((.34, 118, 1.2), (.55, 146, .98), (.74, 112, .72)):
        for sd in (-1, 1): spray(cx * S, (by - 330 * f) * S, up + sd * q, L * S, L * .2 * S, g * rng.uniform(.93, 1.07))
    spray(cx * S, (by - 235) * S, up, 150 * S, 34 * S, g)
def fuzz(x0, x1, y0, y1):
    """강아지풀 털: 가운데 축에서 비스듬히 위로 뻗는 가는 털 수백 올. 겹칠수록 짙고 끝은 옅게 사라진다"""
    from PIL import ImageDraw
    r = np.random.default_rng(21); K = 4; w, h = (x1 - x0) * S, (y1 - y0) * S; acc = np.zeros((h, w)); tone = np.zeros((h, w)); lit = 0
    for layer in range(14):
        im = Image.new('L', (w * K // 2, h * K // 2)); d = ImageDraw.Draw(im); q = K / 2
        for _ in range(70):
            t = r.uniform(.02, .93); sd = r.choice((-1, 1)); fat = np.sqrt(np.sin(np.pi * min(1, .1 + t * .9))); L = w * .5 * r.uniform(.45, .97) * (.55 + .45 * fat); a = r.uniform(.45, .95); x, y = w / 2 + sd * w * .06 * r.random(), h * (1 - t); bow = r.uniform(-.25, .35); px, py = x, y; n = 9
            for i in range(n): b = a + bow * i / n; nx, ny = px + sd * np.sin(b) * L / n * 1.25, py - np.cos(b) * L / n * 1.25; d.line((px * q, py * q, nx * q, ny * q), fill=int(255 * (1 - (i / n) ** 2 * .75)), width=2 if i < 5 else 1); px, py = nx, ny
        a = np.asarray(im.resize((w, h), Image.BOX)).astype(float) / 255; acc = 1 - (1 - acc) * (1 - a * .85); k = r.uniform(.75, 1.15); tone = tone * (1 - a) + k * a
    acc[:3] = acc[-3:] = 0; acc[:, :3] = acc[:, -3:] = 0
    X, Y = x0 * S, y0 * S; xx = np.abs(np.mgrid[0:h, 0:w][1] / w - .5)[..., None] * 2; c = np.array([.60, .62, .34]) * (1 - xx) + np.array([.86, .76, .50]) * xx
    col[Y:Y + h, X:X + w] = c * np.clip(tone, .6, 1.2)[..., None]; hgt[Y:Y + h, X:X + w] = 1; alp[Y:Y + h, X:X + w] = acc
fuzz(868, 1022, 604, 1022)
pinna(0, 1, .0); pinna(300, 2, .06)
for i in range(3): petal(i * 150, i + 1)
mumleaf(660, 1014)
mott = fbm((W, W), 90, 8)[..., None]; green = np.zeros((W, W, 1)); green[:600 * S] = 1; green[600 * S:, 455 * S:864 * S] = 1
col *= 1 + (mott - .5) * .34 * green; col = np.clip(col, 0, 1); hs = nd.gaussian_filter(hgt, 1.1)
gy, gx = np.gradient(hs); k = .85; n = np.dstack([-gx * k, gy * k, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
idx = nd.distance_transform_edt(alp < .5, return_distances=False, return_indices=True); col = col[tuple(idx)]; n = n[tuple(idx)]  # 투명한 곳에 이웃 색을 번지게 해 멀리서 검은 테가 생기지 않게
down = lambda a: a.reshape(N, S, N, S, -1).mean((1, 3))
rgba = np.dstack([down(col), down(alp)]); Image.fromarray((rgba * 255 + .5).astype('u1'), 'RGBA').save(OUT / 'plants.webp', quality=90, exact=True, alpha_quality=100)
Image.fromarray(((down(n) * .5 + .5) * 255 + .5).astype('u1')).save(OUT / 'plants_n.webp', quality=88)
print([(f, (OUT / f).stat().st_size // 1024, 'KB') for f in ('plants.webp', 'plants_n.webp')], '덮인 비율', alp.mean().round(2))

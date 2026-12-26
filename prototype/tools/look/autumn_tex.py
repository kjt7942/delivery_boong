"""밤나무길 무늬 그림: public/tex/autumn.webp, autumn_n.webp(밤잎 셋과 단풍잎), bark.webp, bark_n.webp(밤나무 껍질, 사방으로 이어진다). 사용: python tools/look/autumn_tex.py
밤잎: 길쭉한 잎에 나란한 곁맥이 톱니 끝까지 곧게 뻗고, 맥마다 끝이 바늘처럼 나온다. 물들 때는 가장자리와 맥 사이부터 누렇게 바랜다
배치는 1024 기준: 밤잎 x 0, 240, 480(폭 240, 높이 680, 아래가 잎자루), 단풍잎 x 720~1024, y 0~304, 떡갈잎 x 0, 300, 600(폭 300, 높이 340, y 684부터)"""
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from veg_tex import S, N, OUT, smooth, fbm, cells, strokes, grow
def chestnut(kind):
    h, w = 680 * S, 240 * S; r = np.random.default_rng(140 + kind); yy, xx = np.mgrid[0:h, 0:w]; stalk = .09; v = (1 - yy / h - stalk) / (.985 - stalk); x = (xx / w - .5) * w / h / (.985 - stalk); t = np.clip(v, 0, 1)
    bow = .012 * np.sin(v * 3 + kind * 2) - .012 * np.sin(kind * 2); x = x - bow; m = 17; slant = .055 # 톱니는 곁맥 끝에 하나씩
    prof = .138 * np.sin(np.pi * t ** .86) ** .62 * (1 - .25 * t ** 5); saw = ((t - slant + (.5 / m) * (x > 0)) * m) % 1; tooth = .019 * (saw ** 1.5) - .009; prof = prof + tooth * smooth(.0, .06, prof); inside = prof * (1 + .05 * (fbm(h, w, 60 * S, kind) - .5)) - np.abs(x)
    X = lambda q: (q * (.985 - stalk) * h / w + .5) * w; Y = lambda q: (1 - (q * (.985 - stalk) + stalk)) * h; bw = lambda q: .012 * np.sin(q * 3 + kind * 2) - .012 * np.sin(kind * 2)
    mid = [([(X(bw(q)), Y(q)) for q in np.linspace(-.095, .985, 50)], 6.0 * S, 1.2 * S)]; side, fine = [], []
    for i in range(m):
        for sd in (-1, 1):
            f = (i + (.0 if sd < 0 else -.5)) / m + .012; e = f + .078
            if f < .01 or e > .99: continue
            half = float(.138 * np.sin(np.pi * e ** .86) ** .62 * (1 - .25 * e ** 5)) + .008; p0, p1 = np.array([X(bw(f)), Y(f)]), np.array([X(bw(e) + sd * half), Y(e)]); d = p1 - p0; q = [tuple(p0 + d * k + np.array([0, h * .010]) * np.sin(np.pi * k)) for k in np.linspace(0, 1, 14)]; side.append((q, 2.5 * S, 1.0 * S))
            for k in range(1, 13): fine.append((grow(q[k], np.pi * (0 if sd > 0 else 1) - sd * (1.2 if k % 2 else -1.9), h * .020, 0, 4), .9 * S, .6 * S))
    V1, V2, V3 = strokes(h, w, mid), strokes(h, w, side), strokes(h, w, fine); leaf = (inside > 0) & (v > 0) & (v < 1); V2 &= leaf | (np.abs(x) < prof + .006); V3 &= leaf
    dist = nd.distance_transform_edt(~(V1 | V2)) / S; net = cells(h, w, 7 * S, 160 + kind, fbm(h, w, 20 * S, 9)) / S; soft = lambda q, s: nd.gaussian_filter(q.astype(float), s * S); a, b, c3 = soft(V1, .7), soft(V2, .6), soft(V3, .5)
    gold, green, brown, dark = [np.array(q) for q in ([.80, .55, .11], [.36, .43, .09], [.50, .26, .09], [.27, .13, .06])]
    age = [.34, .02, .82][kind]; big = fbm(h, w, 120 * S, 170 + kind); spot = fbm(h, w, 34 * S, 180 + kind); near = np.exp(-dist / 6)
    c = gold * (.84 + .3 * big)[..., None]; g = np.clip((near * .9 + smooth(.62, .4, big) * .6) * [.35, 1.25, .0][kind], 0, 1); c = c + (green - c) * g[..., None] # 초록은 맥 둘레에 가장 늦게까지 남는다
    br = np.clip(smooth(.030, .0, inside + .03 * (spot - .5)) * .8 + smooth(.72 - .42 * age, .86 - .42 * age, spot * .6 + big * .4 + .12 * (1 - near)), 0, 1); c = c + (brown * (.8 + .5 * spot)[..., None] - c) * br[..., None]; c = c + (dark - c) * (smooth(.012, .0, inside) * .7 * (kind != 1))[..., None]
    for _ in range(34): qx, qy, R = r.uniform(-.15, .15), r.uniform(.05, .95), r.uniform(.002, .006); c = c * (1 - .7 * smooth(R, R * .4, np.hypot(x - qx, v - qy) + .005 * (spot - .5)))[..., None]
    c = c * (.88 + .15 * (1 - np.exp(-net / 1.4)))[..., None]; c = c + (np.array([.86, .70, .36]) - c) * np.clip(a * .75 + b * .5 + c3 * .16, 0, 1)[..., None]
    return c, 5.5 * (1 - np.exp(-dist / 5)) + .9 * (1 - np.exp(-net / 1.5)) + 6 * a + 2.4 * b + .8 * c3, leaf | V1 & (v < .99) | V2
def maple():
    h = w = 304 * S; yy, xx = np.mgrid[0:h, 0:w]; x, y = (xx / w - .5) * 2, (.66 - yy / h) * 2; R, A = np.hypot(x, y), np.arctan2(x, y); inside = np.full((h, w), -1.); lines = []
    for k, (ang, L) in enumerate([(0, 1.24), (.72, 1.12), (-.72, 1.12), (1.42, .88), (-1.42, .88), (2.15, .46), (-2.15, .46)]): # 일곱 갈래, 갈래마다 뾰족한 끝과 겹톱니
        u = (x * np.sin(ang) + y * np.cos(ang)) / L; q = np.abs(x * np.cos(ang) - y * np.sin(ang)); t = np.clip(u, 0, 1); wide = .175 * L * np.sin(np.pi * np.clip(t * .86 + .14, 0, 1)) ** 1.15 * (1 + .30 * (((t * 13) % 1) - .5)) + .10 * (1 - smooth(.0, .30, t))
        inside = np.maximum(inside, np.where((u > -.02) & (u < 1), wide - q, -1)); P = lambda s, o=0: ((.5 + (np.sin(ang) * s + np.cos(ang) * o) / 2) * w, (.66 - (np.cos(ang) * s - np.sin(ang) * o) / 2) * h)
        lines.append(([P(s * L * .95) for s in np.linspace(0, 1, 12)], 3.0 * S, .9 * S)); lines += [([P(s * L), P((s + .13) * L, sd * .11 * L * np.sin(np.pi * s))], 1.3 * S, .7 * S) for s in np.arange(.2, .85, .09) for sd in (-1, 1)]
    lines.append(([(w * (.5 + .02 * np.sin(q * 3)), h * (.66 + .33 * q)) for q in np.linspace(0, 1, 12)], 3.4 * S, 2.6 * S)); leaf = inside > 0; stem = strokes(h, w, lines[-1:]); V = strokes(h, w, lines[:-1]) & leaf
    dist = nd.distance_transform_edt(~V) / S; a = nd.gaussian_filter(V.astype(float), .6 * S); big = fbm(h, w, 80 * S, 200); net = cells(h, w, 7 * S, 201, fbm(h, w, 20 * S, 9)) / S; red, amber = np.array([.62, .075, .03]), np.array([.86, .34, .05])
    c = red + (amber - red) * np.clip(smooth(.45, .75, big) + .5 * np.exp(-R * 3), 0, 1)[..., None]; c = c * (.84 + .18 * (1 - np.exp(-net / 1.4)))[..., None]; c = c * (1 - .45 * smooth(.03, .0, inside + .03 * (big - .5)))[..., None]; c = c + (np.array([.85, .45, .20]) - c) * (a * .55)[..., None]; c[stem & ~leaf] = [.42, .12, .06]
    return c, 4 * (1 - np.exp(-dist / 5)) + 3 * a, leaf | stem
def oak(kind): # 떡갈잎: 끝이 넓고 가장자리가 둥글게 물결친다. 갈래마다 곁맥이 하나씩 들어간다
    h, w = 340 * S, 300 * S; r = np.random.default_rng(240 + kind); yy, xx = np.mgrid[0:h, 0:w]; stalk = .07; k = (.985 - stalk); v = (1 - yy / h - stalk) / k; x = (xx / w - .5) * w / h / k; bow = .03 * np.sin(v * 2.6 + kind * 2) - .03 * np.sin(kind * 2); x = x - bow; t = np.clip(v, 0, 1); m = 7
    body = lambda t: (.055 + .30 * smooth(0, .60, t)) * np.sqrt(np.clip(1 - np.clip((t - .60) / .40, 0, 1) ** 1.8, 0, 1)) * np.clip(t * 12, 0, 1); ph = lambda t, sd: (t * 1.04 - .02) * m + .5 * (sd > 0)
    prof = body(t) * (1 + .15 * np.where(x > 0, np.sin(2 * np.pi * ph(t + .05, 1) - 1.2), np.sin(2 * np.pi * ph(t + .05, -1) - 1.2)) * smooth(.04, .3, t)) + .016 * (fbm(h, w, 40 * S, kind) - .5); inside = prof - np.abs(x); bw = lambda q: .03 * np.sin(q * 2.6 + kind * 2) - .03 * np.sin(kind * 2)
    X = lambda q: (q * k * h / w + .5) * w; Y = lambda q: (1 - (q * k + stalk)) * h; mid = [([(X(bw(q)), Y(q)) for q in np.linspace(-.075, .97, 40)], 6.4 * S, 1.3 * S)]; side, fine = [], []
    for i in range(m + 1):
        for sd in (-1, 1):
            f = (i + .15 - .5 * (sd > 0)) / m / 1.04
            if f < .03 or f > .9: continue
            g = grow((X(bw(f)), Y(f)), -np.pi / 2 + sd * (1.02 - .35 * f), float(body(min(.97, f + .16))) * h * 1.35, -sd * .35, 16); side.append((g, 3.0 * S, 1.0 * S))
            for j in range(3, 16, 2): q = 1 if j % 4 == 1 else -1; b = np.arctan2(g[j][1] - g[j - 1][1], g[j][0] - g[j - 1][0]); fine.append((grow(g[j], b + q * 1.05, h * .06, -q * .3, 6), 1.3 * S, .7 * S))
    leaf = (inside > 0) & (v > 0) & (v < 1); V1, V2, V3 = strokes(h, w, mid), strokes(h, w, side) & leaf, strokes(h, w, fine) & leaf; dist = nd.distance_transform_edt(~(V1 | V2 | V3)) / S; net = cells(h, w, 6 * S, 260 + kind, fbm(h, w, 20 * S, 9)) / S; soft = lambda q, s: nd.gaussian_filter(q.astype(float), s * S); a, b, c3 = soft(V1, .7), soft(V2, .6), soft(V3, .5)
    A, B, C = [np.array(q) for q in (([.66, .30, .08], [.80, .50, .13], [.32, .14, .06]), ([.40, .42, .09], [.66, .52, .11], [.42, .22, .07]), ([.44, .24, .10], [.58, .36, .17], [.22, .12, .06]))[kind]]
    big = fbm(h, w, 100 * S, 270 + kind); spot = fbm(h, w, 34 * S, 280 + kind); c = A + (B - A) * smooth(.36, .66, big)[..., None]; br = np.clip(smooth(.05, .0, inside + .05 * (spot - .5)) * .85 + smooth(.62, .74, spot) * .7, 0, 1)[..., None]; c = c + (C - c) * br
    for _ in range(18): qx, qy, R = r.uniform(-.28, .28), r.uniform(.1, .92), r.uniform(.003, .009); c = c * (1 - .7 * smooth(R, R * .4, np.hypot(x - qx, v - qy) + .006 * (spot - .5)))[..., None]
    c = c * (.87 + .16 * (1 - np.exp(-net / 1.3)))[..., None]; c = c + (np.array([.84, .66, .36]) - c) * np.clip(a * .75 + b * .55 + c3 * .25, 0, 1)[..., None]
    return c, 5.5 * (1 - np.exp(-dist / 5)) + .9 * (1 - np.exp(-net / 1.4)) + 6 * a + 2.6 * b + 1.0 * c3, leaf | V1 & (v < .97)
def wrap(h, w, sh, sw, seed): # 이음매 없는 잡음
    r = np.random.default_rng(seed); o = 0
    for k in range(4): a, b = h // max(2, sh >> k), w // max(2, sw >> k); g = r.random((a, b)); y, x = np.mgrid[0:h, 0:w]; o = o + nd.map_coordinates(g, [y * a / h, x * b / w], order=1, mode='grid-wrap') * .5 ** k
    return o / 1.875
def bark():
    h = w = 1024; r = np.random.default_rng(7); yy, xx = np.mgrid[0:h, 0:w].astype(float); tall = 6.5 # 세로로 길게 갈라진 껍질판
    def plates(nx, ny, seed, bend):
        r = np.random.default_rng(seed); g = np.stack(np.meshgrid(np.arange(ny), np.arange(nx), indexing='ij'), -1).reshape(-1, 2) + r.random((nx * ny, 2)); p = g * [h / ny, w / nx]; p = np.concatenate([p + [i * h, j * w] for i in (-1, 0, 1) for j in (-1, 0, 1)]); q = np.stack([yy, xx + bend * (wrap(h, w, 256, 128, seed + 1) - .5) + bend * .35 * (wrap(h, w, 48, 32, seed + 2) - .5)], -1).reshape(-1, 2)
        d, i = cKDTree(p / [tall, 1]).query(q / [tall, 1], k=2, workers=-1); return ((d[:, 1] - d[:, 0]) / 2).reshape(h, w), (i[:, 0] % (nx * ny)).reshape(h, w)
    d1, i1 = plates(13, 3, 1, 90); d2, _ = plates(34, 7, 2, 50); strand = wrap(h, w, 128, 8, 5); grit = wrap(h, w, 12, 8, 6); big = wrap(h, w, 256, 256, 8); rise = r.random(39)[i1]
    ridge = 1 - np.exp(-(d1 / 9) ** 1.6); crack = 1 - np.exp(-d2 / 2.6); H = 26 * ridge * (.7 + .5 * rise) + 6 * crack * ridge + 9 * strand * ridge + 4 * grit
    tone = np.clip(ridge * (.45 + .35 * strand + .2 * rise) * (.55 + .45 * crack) + .12 * grit, 0, 1)[..., None]; c = np.array([.085, .06, .045]) + (np.array([.50, .425, .345]) - np.array([.085, .06, .045])) * tone; c = c * (.86 + .3 * big)[..., None]
    lichen = (smooth(.60, .70, wrap(h, w, 128, 128, 9) * .7 + grit * .3) * ridge)[..., None]; c = c + (np.array([.52, .55, .44]) - c) * lichen * .55
    return c, H
def normal(H, k, mode='nearest'):
    H = nd.gaussian_filter(H, 1.2, mode=mode); gy, gx = [(np.roll(H, -1, i) - np.roll(H, 1, i)) / 2 for i in (0, 1)]; n = np.dstack([-gx * k, gy * k, np.ones_like(H)]); return n / np.linalg.norm(n, axis=2, keepdims=True)
save = lambda a, f, **o: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1')).save(OUT / f, **o)
if __name__ == '__main__':
    W = N * S; col, hgt, alp = np.zeros((W, W, 3)), np.zeros((W, W)), np.zeros((W, W))
    def put(x, y, q): c, h, a = q; H, w = h.shape; col[y:y + H, x:x + w] = c; hgt[y:y + H, x:x + w] = h; alp[y:y + H, x:x + w] = a
    [put(240 * S * i, 0, chestnut(i)) for i in range(3)]; put(720 * S, 0, maple()); [put(300 * S * i, 684 * S, oak(i)) for i in range(3)]; n = normal(hgt, .8); idx = nd.distance_transform_edt(alp < .5, return_distances=False, return_indices=True); col, n = col[tuple(idx)], n[tuple(idx)]; alp = nd.gaussian_filter(alp, .8)
    save(np.dstack([col, alp]), 'autumn.webp', quality=90, exact=True, alpha_quality=95); save(n * .5 + .5, 'autumn_n.webp', quality=88)
    c, H = bark(); save(c, 'bark.webp', quality=88); save(normal(H, .55, 'wrap') * .5 + .5, 'bark_n.webp', quality=88)
    print([(f, (OUT / f).stat().st_size // 1024, 'KB') for f in ('autumn.webp', 'autumn_n.webp', 'bark.webp', 'bark_n.webp')])

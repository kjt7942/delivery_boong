"""밭작물과 감나무 무늬 그림: public/tex/crop.webp(색, 투명), crop_n.webp(굴곡), kaki.webp, kaki_n.webp(거북등처럼 네모지게 갈라진 감나무 껍질, 사방으로 이어진다). 사용: python tools/look/crop_tex.py
그림은 2048이고 배치는 1024 기준: 무청 x 0~380 전체 높이(아래가 밑동) / 무 껍질 x 384~640, y 512~1024 / 홍시 껍질 x 384~640, y 0~512 / 감잎 x 644~1024, 위는 푸른 잎, 아래는 단풍 든 잎"""
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from veg_tex import S, N, OUT, smooth, fbm, cells, strokes, grow
soft = lambda m, s: nd.gaussian_filter(m.astype(float), s * S)
col = np.zeros((N * S, N * S, 3)); alp = np.zeros((N * S, N * S)); H = np.zeros((N * S, N * S))
def put(x0, y0, c, a, h): hh, ww = a.shape; col[y0 * S:y0 * S + hh, x0 * S:x0 * S + ww] = c; alp[y0 * S:y0 * S + hh, x0 * S:x0 * S + ww] = a; H[y0 * S:y0 * S + hh, x0 * S:x0 * S + ww] = h

def radish_leaf(): # 깃꼴로 깊게 갈라지고 끝 조각이 가장 크다. 가장자리에는 무딘 톱니
    h, w = N * S, 380 * S; r = np.random.default_rng(3); yy, xx = np.mgrid[0:h, 0:w]; v = 1 - yy / h; x = (xx / w - .5) * .371
    X = lambda q: (q / .371 + .5) * w; Y = lambda q: (1 - q) * h; inside = np.full((h, w), -1.); side, fine = [], []
    lobes = [(0, .815, np.pi / 2, .175, .150)]
    for sd in (-1, 1):
        for i in range(7):
            f = .20 + i * .068 + (.022 if sd > 0 else 0) + r.uniform(-.008, .008); L = .036 + .118 * smooth(-.5, 5.5, i) + r.uniform(-.01, .01); a = .50 + .05 * i
            lobes.append((sd * L * .56 * np.cos(a), f + L * .56 * np.sin(a), np.pi / 2 - sd * (np.pi / 2 - a), L * .62, L * .30))
            m = grow((X(sd * .008), Y(f)), -np.pi / 2 + sd * (np.pi / 2 - a), L * 1.08 * h, sd * -.18, 18); side.append((m, (9 + i) * S, 1.4 * S))
            for k in range(3, 17, 3):
                q = 1 if (k // 3) % 2 else -1; b = np.arctan2(m[k][1] - m[k - 1][1], m[k][0] - m[k - 1][0]); fine.append((grow(m[k], b + q * .8, L * .36 * h, -q * .4, 9), 3 * S, .9 * S))
        for i in range(5): # 끝 조각의 곁맥
            f = .70 + i * .052 + (.02 if sd > 0 else 0); m = grow((X(0), Y(f)), -np.pi / 2 + sd * (1.05 - .09 * i), (.165 - .017 * i) * h, sd * -.35, 18); side.append((m, (9 - i) * S, 1.3 * S))
            for k in range(4, 17, 4):
                q = 1 if (k // 4) % 2 else -1; b = np.arctan2(m[k][1] - m[k - 1][1], m[k][0] - m[k - 1][0]); fine.append((grow(m[k], b + q * .8, .05 * h, -q * .4, 9), 3 * S, .9 * S))
    wob = .20 * (fbm(h, w, 60 * S, 5) - .5)
    for cx, cy, a, A, B in lobes:
        dx, dy = x - cx, v - cy; p, q = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a); th = np.arctan2(q / B, p / A); d = np.hypot(p / A, q / B * (1 + .25 * p / A)); n = max(7, round(A * 95)); saw = np.abs((th * n / np.pi) % 1 - .35)
        inside = np.maximum(inside, (1 - d + wob - .16 * saw) * B)
    rib = .015 * (1 - v) ** .8 + .0022; wing = .006 + .020 * smooth(.16, .5, v) * smooth(.95, .7, v); inside = np.maximum(inside, np.where(v < .97, np.maximum(rib, wing * (.8 + .4 * fbm(h, w, 26 * S, 8))) - np.abs(x), -1))
    mid = smooth(1.1, .8, np.abs(x) / rib) * smooth(.985, .95, v); S2, S3 = strokes(h, w, side), strokes(h, w, fine); dist = nd.distance_transform_edt(~((mid > .5) | S2 | S3)) / S; net = 1 - np.exp(-cells(h, w, 12 * S, 6, .5 * np.ones((h, w))) / S / 1.4)
    puff = 1 - np.exp(-dist / 7); v2, v3 = soft(S2, .9), soft(S3, .6); hh = 9 * puff + 2 * net * puff + 5 * (fbm(h, w, 34 * S, 12) - .5) + 3.5 * v2 + 1.3 * v3; hh = hh * (1 - mid) + mid * (10 + 9 * np.sqrt(np.clip(1 - (x / rib) ** 2, 0, 1)))
    g = np.array([.155, .31, .060]) * (.78 + .30 * puff + .10 * net + .30 * (fbm(h, w, 110 * S, 20) - .5))[..., None]; g += np.array([.10, .10, .02]) * smooth(.018, 0, inside)[..., None]; vc = np.array([.46, .62, .27]); c = g + (vc - g) * np.clip(v2 * .85 + v3 * .4 + .12 * (1 - net), 0, 1)[..., None]
    st = np.array([.70, .80, .50]) * (.92 + .08 * np.sin(x * 1500))[..., None]; c = c + (st - c) * mid[..., None]; put(0, 0, c, smooth(-.0009, .0009, inside), hh)

def radish_skin(): # 위는 푸른 어깨, 아래는 흰 살. 가로로 옅은 주름과 짧은 잔금
    h, w = 512 * S, 256 * S; yy, xx = np.mgrid[0:h, 0:w]; v = 1 - yy / h; n = fbm(h, w, 70 * S, 31); up = smooth(.42, .80, v + .16 * (n - .5)); c = np.array([.90, .89, .80]) + (np.array([.42, .60, .20]) - np.array([.90, .89, .80])) * up[..., None]
    streak = nd.gaussian_filter(np.random.default_rng(5).random((h, w)), (14 * S, .8 * S)); streak = (streak - streak.mean()) / streak.std(); c = c * (1 + .035 * streak)[..., None]; r = np.random.default_rng(6); lines = []
    for _ in range(90): y, x, L = r.uniform(.05, .98) * h, r.uniform(0, w), r.uniform(6, 30) * S; lines.append(([(x + L * t, y + 1.5 * S * np.sin(t * 5 + y)) for t in np.linspace(0, 1, 7)], 1.7 * S, .7 * S))
    k = soft(strokes(h, w, lines), .5); c = c + (np.array([.55, .44, .28]) - c) * (.55 * k)[..., None]; dirt = smooth(.60, .80, fbm(h, w, 40 * S, 33) + .34 * smooth(.45, .05, v)); c = c + (np.array([.27, .18, .11]) - c) * (.75 * dirt)[..., None]
    put(384, 512, c, np.ones((h, w)), 2.5 * np.sin(v * 70 + 3 * n) * .5 - 3 * k + 2.5 * dirt * fbm(h, w, 5 * S, 9) + 2 * n)

def kaki_skin(): # 홍시: 얇은 껍질 밑이 비치고, 잔점과 뽀얀 분, 꼭지 둘레의 검은 그을음 무늬
    h, w = 512 * S, 256 * S; yy, xx = np.mgrid[0:h, 0:w]; v = 1 - yy / h; n, m = fbm(h, w, 110 * S, 41), fbm(h, w, 30 * S, 42); t = np.clip(.95 - v + .5 * (n - .5), 0, 1)[..., None]; c = np.array([.96, .47, .07]) * (1 - t) + np.array([.87, .26, .03]) * t
    r = np.random.default_rng(7); dots = np.zeros((h, w)); dots[r.integers(0, h, 2600), r.integers(0, w, 2600)] = 1; dots = np.clip(nd.gaussian_filter(dots, .9 * S) * 9 * S, 0, 1); c = c + (np.array([.98, .62, .22]) - c) * (.45 * dots)[..., None]
    soot = smooth(.60, .74, fbm(h, w, 46 * S, 44) + .14 * smooth(.6, 1, v)) * smooth(.40, .62, fbm(h, w, 9 * S, 45)); c = c + (np.array([.16, .075, .04]) - c) * (.65 * soot)[..., None]; c = c + (np.array([.93, .74, .60]) - c) * (.17 * smooth(.45, .75, m))[..., None]
    put(384, 0, c, np.ones((h, w)), 2 * n + 1.2 * dots + .8 * soot)

def kaki_leaf(y0, red): # 넓은 달걀꼴. 곁맥이 가장자리를 따라 활처럼 굽는다
    h, w = 512 * S, 380 * S; r = np.random.default_rng(11 + red); yy, xx = np.mgrid[0:h, 0:w]; v = 1 - yy / h; x = (xx / w - .5) * .742; f = np.clip((v - .10) / .885, 0, 1); out = .345 * np.sin(np.pi * f ** .86) ** .74 * (1 - .10 * f); X = lambda q: (q / .742 + .5) * w; Y = lambda q: (1 - q) * h
    inside = np.where((v > .10) & (v < .985), out * (1 + .05 * (fbm(h, w, 70 * S, 3 + red) - .5)) - np.abs(x), -1.); stem = .011 + .006 * smooth(.08, 0, v); inside = np.maximum(inside, np.where((v < .2) & (v > .006), stem - np.abs(x), -1)); side, fine = [], []
    for sd in (-1, 1):
        for i in range(6):
            g = .16 + i * .115 + (.035 if sd > 0 else 0); m = grow((X(0), Y(g)), -np.pi / 2 + sd * (1.10 - .06 * i), (.40 - .032 * i - .10 * (i == 0)) * h, sd * -.95, 24); side.append((m, (7 - .5 * i) * S, 1.1 * S))
            for k in range(4, 23, 4): q = 1 if (k // 4) % 2 else -1; b = np.arctan2(m[k][1] - m[k - 1][1], m[k][0] - m[k - 1][0]); fine.append((grow(m[k], b + q * 1.05, .075 * h, -q * .5, 9), 2.2 * S, .7 * S))
    rib = .009 * (1 - v) + .0018; mid = smooth(1.15, .8, np.abs(x) / rib) * smooth(.98, .93, v); S2, S3 = strokes(h, w, side), strokes(h, w, fine); dist = nd.distance_transform_edt(~((mid > .5) | S2 | S3)) / S; net = 1 - np.exp(-cells(h, w, 9 * S, 6 + red, .5 * np.ones((h, w))) / S / 1.2); puff = 1 - np.exp(-dist / 9); v2, v3 = soft(S2, .8), soft(S3, .5); n = fbm(h, w, 120 * S, 51 + red)
    if red: k = np.clip(.15 + 1.1 * (n - .22) + .35 * smooth(0, .3, np.abs(x)) - .35 * np.exp(-dist / 10), 0, 1)[..., None]; g = np.array([.80, .47, .10]) * (1 - k) + np.array([.62, .105, .045]) * k; vc = np.array([.86, .60, .22])
    else: k = np.clip(1.5 * (n - .38) + .25 * smooth(.6, 1, v), 0, 1)[..., None]; g = np.array([.17, .29, .055]) * (1 - k) + np.array([.52, .50, .10]) * k; vc = np.array([.55, .63, .26])
    g = g * (.84 + .16 * puff + .08 * net)[..., None]; c = g + (vc - g) * np.clip(mid * .9 + v2 * .7 + v3 * .3 + .10 * (1 - net), 0, 1)[..., None]
    spot = smooth(.70, .76, fbm(h, w, 34 * S, 61 + red)); c = c + (np.array([.13, .07, .035]) - c) * (.7 * spot)[..., None]; rim = smooth(.012, 0, inside) * smooth(.45, .6, fbm(h, w, 50 * S, 71 + red)); c = c + (np.array([.30, .16, .07]) - c) * (.8 * rim)[..., None]
    put(644, y0, c, smooth(-.0012, .0012, inside), 6 * puff + 1.2 * net + 2 * v2 + .8 * v3 + 5 * mid + 3 * (n - .5))

def kaki_bark(): # 잘게 갈라진 두꺼운 조각. 세로로 조금 길고, 골은 검고, 마루에는 이끼와 지의류가 앉는다
    from scipy.spatial import cKDTree
    w = 1024; r = np.random.default_rng(23); yy, xx = np.mgrid[0:w, 0:w] / w; wave = lambda s, k: sum(np.sin(2 * np.pi * (a * xx + b * yy) + p) for a, b, p in zip(r.integers(-k, k + 1, 9), r.integers(-k, k + 1, 9), r.uniform(0, 6.3, 9))) / 9 * s
    px, py = xx + wave(.022, 7) + wave(.010, 22), yy + wave(.030, 6) + wave(.012, 20); nx, ny = 11, 7; g = np.stack(np.meshgrid(np.arange(nx), np.arange(ny), indexing='ij'), -1).reshape(-1, 2) + np.array([.5, .5]) + r.uniform(-.36, .36, (nx * ny, 2)); g[:, 1] += (g[:, 0].astype(int) % 2) * .5; g /= [nx, ny]
    tiles = np.concatenate([g + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); d, k = cKDTree(tiles * [nx, ny]).query(np.stack([px * nx, py * ny], -1).reshape(-1, 2), k=2, workers=-1); gap = ((d[:, 1] - d[:, 0]) / 2).reshape(w, w); own = (k[:, 0] % len(g)).reshape(w, w)
    tilef = lambda s, seed: (lambda q: (q - q.min()) / (q.max() - q.min()))(nd.gaussian_filter(np.random.default_rng(seed).random((w, w)), s, mode='wrap')); lift = r.random(len(g))[own]; plate = smooth(.02, .20, gap); n1, n2, n3 = tilef(26, 1), tilef(5, 2), tilef(1.2, 3); fib = nd.gaussian_filter(np.random.default_rng(4).random((w, w)), (16, 1.4), mode='wrap'); fib = (fib - fib.mean()) / fib.std()
    h = 26 * plate * (.75 + .45 * lift) + 7 * n2 + 1.6 * fib + 3 * n3; c = np.array([.33, .285, .235]) * (.72 + .30 * lift + .26 * (n2 - .5) + .07 * fib)[..., None]; c = c + (np.array([.075, .055, .042]) - c) * (1 - smooth(.0, .15, gap))[..., None] * .92
    lichen = smooth(.60, .74, n1 * .75 + n2 * .35) * plate; c = c + (np.array([.44, .46, .34]) - c) * (.6 * lichen)[..., None]; gy, gx = np.gradient(nd.gaussian_filter(h, 1, mode='wrap')); m = np.dstack([-gx * .55, gy * .55, np.ones_like(gx)]); m /= np.linalg.norm(m, axis=2, keepdims=True)
    Image.fromarray((np.clip(c, 0, 1) * 255 + .5).astype('u1')).save(OUT / 'kaki.webp', quality=86); Image.fromarray(((m * .5 + .5) * 255 + .5).astype('u1')).save(OUT / 'kaki_n.webp', quality=86)

if __name__ == '__main__':
    kaki_bark()
    radish_leaf(); radish_skin(); kaki_skin(); kaki_leaf(0, 0); kaki_leaf(512, 1); gy, gx = np.gradient(nd.gaussian_filter(H, .6 * S)); k = .8 / S * 1.6; n = np.dstack([-gx * k, gy * k, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    idx = nd.distance_transform_edt(alp < .5, return_distances=False, return_indices=True); c, n = np.clip(col, 0, 1)[tuple(idx)], n[tuple(idx)]; rgba = np.dstack([c, np.clip(nd.gaussian_filter(alp, .8), 0, 1)])
    Image.fromarray((rgba * 255 + .5).astype('u1'), 'RGBA').save(OUT / 'crop.webp', quality=88, exact=True, alpha_quality=95); Image.fromarray(((n * .5 + .5) * 255 + .5).astype('u1')).save(OUT / 'crop_n.webp', quality=86)
    print([(f, (OUT / f).stat().st_size // 1024, 'KB') for f in ('crop.webp', 'crop_n.webp', 'kaki.webp', 'kaki_n.webp')])

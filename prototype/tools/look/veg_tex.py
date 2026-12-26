"""배추잎과 낙엽 무늬 그림: public/tex/veg.webp(색, 투명), veg_n.webp(굴곡). 사용: python tools/look/veg_tex.py
잎맥을 먼저 긋고, 잎맥 사이 살이 볼록하게 부풀게 한다. 실제 배추잎의 오돌토돌한 면이 이렇게 생긴다.
그림은 2048이고 배치는 1024 기준: 배추잎 x 0~700 전체 높이, 아래가 밑동 / 낙엽 x 704~1024, 위에서부터 감잎, 떡갈잎, 벚잎"""
import pathlib
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
S, N = 2, 1024; OUT = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'tex'
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def fbm(h, w, size, seed):
    r = np.random.default_rng(seed); o = 0
    for k in range(4): s = max(2, size // 2 ** k); o = o + nd.zoom(r.random((h // s + 3, w // s + 3)), s, order=1)[:h, :w] * .5 ** k
    return o / 1.875
def cells(h, w, step, seed, warp):
    """잔맥 그물: 흩뿌린 점들의 경계까지의 거리"""
    r = np.random.default_rng(seed); g = np.stack(np.meshgrid(np.arange(-1, h // step + 2), np.arange(-1, w // step + 2), indexing='ij'), -1).reshape(-1, 2); p = (g + r.random(g.shape)) * step
    from scipy.spatial import cKDTree
    yy, xx = np.mgrid[0:h, 0:w]; q = np.stack([yy + (warp - .5) * step, xx + (warp.T[:h, :w] if warp.shape[0] == warp.shape[1] else warp[::-1] - .5) * step], -1).reshape(-1, 2)
    d, _ = cKDTree(p).query(q, k=2, workers=-1); return ((d[:, 1] - d[:, 0]) / 2).reshape(h, w)
def strokes(h, w, lines):
    im = Image.new('L', (w, h)); d = ImageDraw.Draw(im)
    for pts, w0, w1 in lines:
        n = len(pts) - 1
        for i in range(n):
            r = (w0 + (w1 - w0) * i / n) / 2; (x0, y0), (x1, y1) = pts[i], pts[i + 1]; d.line((x0, y0, x1, y1), fill=255, width=max(1, round(r * 2))); d.ellipse((x1 - r, y1 - r, x1 + r, y1 + r), fill=255)
    return np.asarray(im) > 127
def grow(p, a, L, bend, n=26):
    out = [p]; x, y = p
    for i in range(n): b = a + bend * (i / n); x += np.cos(b) * L / n; y += np.sin(b) * L / n; out.append((x, y))
    return out
def cabbage():
    h, w = N * S, 700 * S; r = np.random.default_rng(4); yy, xx = np.mgrid[0:h, 0:w]; v = 1 - yy / h; x = (xx / w - .5) * 1.12  # 폭 1.12, 높이 1
    out = np.where(v < .64, .15 + .37 * smooth(0, .64, v) ** .85, .52 * np.sqrt(np.clip(1 - ((v - .64) / .345) ** 2, 0, 1)))  # plants.js의 cabbage와 같은 윤곽
    ang = np.arctan2(v - .5, x); rag = .010 * np.sin(ang * 23) + .009 * np.sin(ang * 57 + 1) + .007 * np.abs(np.sin(ang * 74 + 2 * np.sin(ang * 9))) + .03 * (fbm(h, w, 90 * S, 3) - .5); inside = out * (1 + rag) - np.abs(x) - .004
    X = lambda q: (q / 1.12 + .5) * w; Y = lambda q: (1 - q) * h; side, fine = [], []
    for sd in (-1, 1):
        for i in range(9):
            f = .16 + i * .088 + (.03 if sd > 0 else 0) + r.uniform(-.01, .01); a = -np.pi / 2 + sd * (1.02 - .55 * f + r.uniform(-.05, .05)); L = h * (.52 - .30 * abs(f - .42)); w0 = (24 - 15 * f) * S
            m = grow((X(sd * .08 * (1 - f) ** 1.2), Y(f)), a, L, sd * -.55); side.append((m, w0, 1.6 * S))
            for k in range(4, 25, 3): # 갈라지는 셋째 맥
                q = 1 if (k // 3) % 2 else -1; b = np.arctan2(m[k][1] - m[k - 1][1], m[k][0] - m[k - 1][0]); fine.append((grow(m[k], b + q * r.uniform(.6, .95), L * r.uniform(.16, .3) * (1.1 - k / 34), -q * .4, 12), (4.6 - k * .1) * S, 1.0 * S))
    rib = .150 * (1 - np.clip(v, 0, 1)) ** 1.35 + .006 * smooth(1., .8, v); mid = smooth(1.08, .86, np.abs(x) / np.maximum(rib, 1e-4)); S2, S3 = strokes(h, w, side), strokes(h, w, fine)
    vein = np.maximum(mid > .5, S2 | S3); dist = nd.distance_transform_edt(~vein) / S; net = cells(h, w, 13 * S, 6, fbm(h, w, 30 * S, 9)) / S; lump = cells(h, w, 38 * S, 16, fbm(h, w, 50 * S, 19)) / S
    puff = 1 - np.exp(-dist / 9); small = 1 - np.exp(-net / 1.3); lump = 1 - np.exp(-lump / 5); soft = lambda m, s: nd.gaussian_filter(m.astype(float), s * S); v2, v3 = soft(S2, .9), soft(S3, .6)
    H = 9 * puff + 15 * lump * puff + 2.0 * small * puff + 5 * (fbm(h, w, 60 * S, 12) - .5) * puff + 4.5 * v2 + 1.6 * v3; H = H * (1 - mid) + mid * (13 + 16 * np.sqrt(np.clip(1 - (x / np.maximum(rib, 1e-4)) ** 2, 0, 1)) + .7 * np.sin(x * 420)) # 굵은 흰 줄기에는 세로 결
    pale = np.clip(smooth(.80, .0, v) * .75 + .35 * np.exp(-dist / 7), 0, 1)[..., None]; g = np.array([.255, .43, .105]) * (1 - pale) + np.array([.60, .72, .33]) * pale; g = g * (.80 + .22 * (puff * .3 + lump * .5 + small * .2) + .26 * (fbm(h, w, 130 * S, 20) - .5))[..., None]
    edge = smooth(.05, .0, inside)[..., None]; g = g * (1 - .18 * edge); white = np.array([.90, .93, .82]); vc = np.array([.80, .87, .62]); c = g + (vc - g) * np.clip(v2 * .92 + v3 * .55 + .20 * (1 - small), 0, 1)[..., None]
    c = c + (white * (.94 + .05 * np.sin(x * 420))[..., None] * (1 - .30 * smooth(.35, .95, v)[..., None] * np.array([.6, .3, 1])) - c) * mid[..., None]
    holes = np.zeros((h, w), bool)
    for (hx, hy, R) in ((-.31, .70, .012), (.36, .73, .015), (.315, .705, .007)): # 벌레 먹은 자리
        d = np.hypot(x - hx, (v - hy)) + .009 * (fbm(h, w, 18 * S, int(R * 1e4)) - .5); holes |= d < R; c = c + (np.array([.60, .56, .26]) - c) * smooth(R + .008, R, d)[..., None]
    return c, H, (inside > 0) & ~holes
def dead(kind):
    h, w = 341 * S, 320 * S; r = np.random.default_rng(40 + kind); yy, xx = np.mgrid[0:h, 0:w]; v = (1 - yy / h - .12) / .85; x = (xx / w - .5) * .94 / .85 * 1.0; t = np.clip(v, 0, 1) # 아래 12%는 잎자루
    prof = [lambda t: .37 * np.sin(np.pi * t ** .80) ** .72 * (1 - .15 * t ** 6), lambda t: (.07 + .26 * smooth(0, .62, t)) * np.sqrt(np.clip(1 - np.clip((t - .62) / .38, 0, 1) ** 2.4, 0, 1)) * (1 + .17 * np.sin(t * 36 - .8)) * np.clip(t * 14, 0, 1), lambda t: .27 * np.sin(np.pi * t ** .86) ** .85][kind](t)
    if kind == 2: prof = prof - .013 * ((t * 24) % 1) * (prof > .03) # 톱니
    prof = prof * (1 + .05 * (fbm(h, w, 40 * S, kind) - .5)); inside = prof - np.abs(x); X = lambda q: (q / (.94 / .85) + .5) * w; Y = lambda q: (1 - (q * .85 + .12)) * h; lines = [([(X(.004 * np.sin(q * 9)), Y(q)) for q in np.linspace(-.13, .97, 30)], 5.2 * S, 1.3 * S)]; fine = []; n = [7, 8, 10][kind]
    for i in range(n):
        for sd in (-1, 1):
            f = .06 + i * .86 / n + (.02 if sd > 0 else 0); m = grow((X(0), Y(f)), -np.pi / 2 + sd * [.95, .85, .98][kind], h * [.40, .36, .30][kind] * (1.05 - f * .75), sd * -[.65, .15, .55][kind], 16); lines.append((m, 2.4 * S, .9 * S))
            for k in range(4, 15, 3): q = 1 if k % 2 else -1; b = np.arctan2(m[k][1] - m[k - 1][1], m[k][0] - m[k - 1][0]); fine.append((grow(m[k], b + q * .95, h * .055, 0, 5), 1.1 * S, .7 * S))
    V2, V3 = strokes(h, w, lines), strokes(h, w, fine); leafy = (inside > 0) & (v > 0) & (v < 1); V2, V3 = V2 & (leafy | (np.abs(x) < .03) & (v < .5)), V3 & leafy; dist = nd.distance_transform_edt(~(V2 | V3)) / S; net = cells(h, w, 8 * S, 60 + kind, fbm(h, w, 20 * S, 9)) / S; a, b = nd.gaussian_filter(V2.astype(float), .7 * S), nd.gaussian_filter(V3.astype(float), .5 * S)
    A, B, C = ([.52, .21, .085], [.70, .42, .13], [.25, .12, .06]), ([.47, .27, .12], [.60, .38, .18], [.25, .14, .075]), ([.60, .34, .10], [.72, .53, .20], [.30, .16, .07]); A, B, C = [np.array(q) for q in (A, B, C)[kind]]
    big = fbm(h, w, 90 * S, 70 + kind); c = A + (B - A) * smooth(.36, .66, big)[..., None]; brown = np.clip(smooth(.07, .0, inside + .05 * (big - .5)) * .85 + smooth(.60, .72, fbm(h, w, 46 * S, 80 + kind)) * .75, 0, 1)[..., None]; c = c + (C - c) * brown; c = c * (.86 + .16 * (1 - np.exp(-net / 1.4)) + .14 * (fbm(h, w, 10 * S, 5) - .5))[..., None]
    for _ in range(26): # 검은 반점
        qx, qy, R = r.uniform(-.3, .3), r.uniform(.08, .92), r.uniform(.004, .016); d = np.hypot(x - qx, v - qy) + .012 * (fbm(h, w, 14 * S, 3) - .5); c = c * (1 - .72 * smooth(R, R * .5, d))[..., None]
    c = c + (np.array([.74, .55, .28]) - c) * np.clip(a * .6 + b * .28, 0, 1)[..., None]; H = 5 * (1 - np.exp(-dist / 6)) + 1.0 * (1 - np.exp(-net / 1.5)) + 5 * a + 1.3 * b
    return c, H, leafy | V2
if __name__ == '__main__':  # gourd_tex.py가 위의 도구만 가져다 쓴다
    W = N * S; col, hgt, alp = np.zeros((W, W, 3)), np.zeros((W, W)), np.zeros((W, W))
    def put(x, y, q): c, h, a = q; H, w = h.shape; H = min(H, W - y); col[y:y + H, x:x + w] = c[:H]; hgt[y:y + H, x:x + w] = h[:H]; alp[y:y + H, x:x + w] = a[:H]
    put(0, 0, cabbage()); [put(704 * S, 341 * S * i, dead(i)) for i in range(3)]
    col = np.clip(col, 0, 1); hs = nd.gaussian_filter(hgt, 1.2); gy, gx = np.gradient(hs); k = .8; n = np.dstack([-gx * k, gy * k, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    idx = nd.distance_transform_edt(alp < .5, return_distances=False, return_indices=True); col, n = col[tuple(idx)], n[tuple(idx)]
    down = lambda a: a; alp = nd.gaussian_filter(alp, .8); rgba = np.dstack([down(col), down(alp)])
    Image.fromarray((rgba * 255 + .5).astype('u1'), 'RGBA').save(OUT / 'veg.webp', quality=90, exact=True, alpha_quality=95); Image.fromarray(((down(n) * .5 + .5) * 255 + .5).astype('u1')).save(OUT / 'veg_n.webp', quality=88)
    print([(f, (OUT / f).stat().st_size // 1024, 'KB') for f in ('veg.webp', 'veg_n.webp')])

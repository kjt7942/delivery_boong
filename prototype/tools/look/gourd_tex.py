"""호박밭 무늬 그림: public/tex/gourd.webp, gourd_n.webp(잎과 꽃), rind.webp, rind_n.webp(호박 껍질). 사용: python tools/look/gourd_tex.py
gourd는 2048, 배치는 1024 기준: 호박잎 0~700 네모 / 옥수수 잎 x 704~800, 마른 잎 x 806~902 (세로 전체, 아래가 밑동) / 껍질잎(옥수수 겉껍질) x 908~1020, y 0~500 / 옥수수 수꽃 가지 x 908~1020, y 506~1020 / 호박 꽃잎 x 0~300, y 706~1020 / 마른 호박잎 x 306~620, y 706~1020
rind는 2048: 위 절반은 늙은 호박, 아래 절반은 풋호박. 가로로 이어진다"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from veg_tex import S, N, OUT, smooth, fbm, cells, strokes, grow
A = np.radians([0, 31, 62, 94, 125, 153, 170, 180]); R = [1.0, .85, .95, .80, .84, .66, .34, .08]  # 잎 윤곽: 끝에서 잰 각도와 길이. gourds.js와 같다
def outline(a): a = np.abs(a); k = np.clip(np.searchsorted(A, a, 'right') - 1, 0, len(A) - 2); t = (a - A[k]) / (A[k + 1] - A[k]); r = np.array(R); return r[k] + (r[k + 1] - r[k]) * (t * t * (3 - 2 * t))
soft = lambda m, s: nd.gaussian_filter(m.astype(float), s * S)
def leaf(size, seed, dry=False):
    """호박잎. 잎자루가 붙는 자리가 원점, 위가 끝. 가로 -.88~.88, 세로 -.68~1.08"""
    h = w = size * S; r = np.random.default_rng(seed); q = size / 700; yy, xx = np.mgrid[0:h, 0:w]; x = (xx / w - .5) * 1.76; y = 1.08 - yy / h * 1.76; a = np.arctan2(x, y); d = np.hypot(x, y); X = lambda v: (v / 1.76 + .5) * w; Y = lambda v: (1.08 - v) / 1.76 * h
    out = outline(a); tooth = .016 * np.abs(np.sin(a * 34 + np.sin(a * 5))) + .008 * np.sin(a * 83); inside = out * (.955 + .03 * (fbm(h, w, int(60 * S * q), seed) - .5)) + tooth - d
    L1, L2, L3 = [], [], []
    for sd, ang, ln in ((1, 0, .97), (1, 62, .91), (-1, 62, .91), (1, 124, .80), (-1, 124, .80)):
        b = -np.pi / 2 + sd * np.radians(ang); m = grow((X(0), Y(0)), b, h * ln / 1.76, sd * (.10 if ang else .03), 40); L1.append((m, 15 * S * q, 2.2 * S * q)); K = 7 if ang == 0 else 6
        for i in range(K):
            for s2 in (-1, 1):
                f = (.20 + .72 * i / K + (.05 if s2 > 0 else 0)); k = int(f * 40); p0 = m[k]; g = np.arctan2(m[k][1] - m[k - 1][1], m[k][0] - m[k - 1][0]) + s2 * r.uniform(.72, .88); Ls = h * ln / 1.76 * (.46 - .30 * f) * r.uniform(.9, 1.1); n2 = grow(p0, g, Ls, -s2 * .35, 20); L2.append((n2, (6.4 - 3 * f) * S * q, 1.4 * S * q))
                for t in range(4, 19, 3): s3 = 1 if (t // 3) % 2 else -1; g3 = np.arctan2(n2[t][1] - n2[t - 1][1], n2[t][0] - n2[t - 1][0]) + s3 * .9; L3.append((grow(n2[t], g3, Ls * .26, -s3 * .4, 8), 2.6 * S * q, 1.0 * S * q))
    V1, V2, V3 = [strokes(h, w, l) for l in (L1, L2, L3)]; dist = nd.distance_transform_edt(~(V1 | V2 | V3)) / S / q; big = nd.distance_transform_edt(~(V1 | V2)) / S / q; net = cells(h, w, max(4, int(10 * S * q)), seed + 2, fbm(h, w, int(26 * S * q), seed + 3)) / S / q; v1, v2, v3 = soft(V1, 1.0 * q), soft(V2, .8 * q), soft(V3, .6 * q)
    puff = 1 - np.exp(-dist / 7); small = 1 - np.exp(-net / 1.2); H = 11 * puff + 9 * (1 - np.exp(-big / 16)) + 2.6 * small * puff + 5 * (fbm(h, w, int(50 * S * q), seed + 4) - .5) + 8 * v1 + 4 * v2 + 1.4 * v3
    tone = fbm(h, w, int(150 * S * q), seed + 5); c = np.array([.155, .285, .062]) * (1 - tone[..., None]) + np.array([.27, .40, .095]) * tone[..., None]; c = c * (.74 + .20 * small + .20 * puff)[..., None]
    mottle = np.clip(smooth(.50, .68, fbm(h, w, int(34 * S * q), seed + 6)) * np.exp(-(big / 17) ** 2) * smooth(.95, .5, d), 0, 1)[..., None]; c = c + (np.array([.50, .58, .38]) - c) * mottle * .62  # 잎맥 갈림목의 은빛 얼룩
    c = c + (np.array([.56, .63, .30]) - c) * np.clip(v1 * .95 + v2 * .72 + v3 * .34, 0, 1)[..., None]
    scorch = np.clip(smooth(.06, .0, inside + .13 * (fbm(h, w, int(70 * S * q), seed + 7) - .5)) * .85, 0, 1)[..., None]; c = c + (np.array([.50, .38, .13]) - c) * scorch * .45; edge = smooth(.022, 0, inside)[..., None]; c = c + (np.array([.33, .20, .08]) - c) * edge * scorch
    if dry: g = c.mean(2, keepdims=True); m = smooth(.35, .62, fbm(h, w, int(120 * S * q), 77))[..., None]; c = (np.array([.60, .42, .18]) * (1 - m) + np.array([.38, .23, .10]) * m) * (.45 + 2.0 * g)
    mild = fbm(h, w, int(9 * S * q), seed + 8); c = c * (.93 + .14 * mild)[..., None]; holes = np.zeros((h, w), bool)
    for _ in range(5): # 벌레 먹은 자리
        t, f, rr = r.uniform(-2.2, 2.2), r.uniform(.45, .8), r.uniform(.010, .022); e = np.hypot(x - np.sin(t) * f, y - np.cos(t) * f) + .016 * (fbm(h, w, int(16 * S * q), int(rr * 1e5)) - .5); holes |= e < rr; c = c + (np.array([.50, .42, .18]) - c) * smooth(rr + .012, rr, e)[..., None]
    return c, H, (inside > 0) & ~holes
def corn(seed, dry):
    """옥수수 잎 띠. 나란한 잎맥과 희끗한 가운데 맥"""
    h, w = 1024 * S, 96 * S; r = np.random.default_rng(seed); yy, xx = np.mgrid[0:h, 0:w]; v = 1 - yy / h; u = (xx / w - .5) * 2; line = nd.gaussian_filter1d(r.normal(0, 1, w), 1.1 * S); line = line / line.std(); vein = .5 + .5 * np.cos(u * np.pi * 15); patch = fbm(h, w, 90 * S, seed); streak = nd.zoom(r.random((26, w // 6 + 2)), (h / 25, 6.2), order=1)[:h, :w]
    mid = smooth(1.15, .7, np.abs(u) / (.145 * (1 - v * .75) + .012)); H = 2.2 * vein + .7 * line[None] + 9 * mid * np.sqrt(np.clip(1 - (u / .16) ** 2, 0, 1)) + 5 * (patch - .5)
    c = np.array([.17, .30, .055]) * (1 - patch[..., None]) + np.array([.27, .41, .09]) * patch[..., None]
    if dry: c = np.array([.66, .52, .28]) * (1 - streak[..., None]) + np.array([.46, .31, .13]) * streak[..., None]
    c = c * (.88 + .16 * vein + .05 * line[None])[..., None]; c = c + ((np.array([.70, .58, .34]) if dry else np.array([.60, .68, .36])) - c) * (mid * .85)[..., None]
    burn = np.clip(smooth(.80, 1.0, v + .16 * (streak - .5)) + smooth(.80, 1.02, np.abs(u) + .22 * (streak - .5)) * .8 * smooth(.2, .6, v), 0, 1)[..., None] * (.25 if dry else .8); c = c + (np.array([.58, .43, .20]) - c) * burn
    spots = smooth(.70, .78, fbm(h, w, 14 * S, seed + 9)) * smooth(.45, .6, patch); c = c + (np.array([.36, .22, .09]) - c) * (spots * .55)[..., None]
    tear = np.abs(u) < 1.02 - (.30 if dry else .06) * smooth(.52, .75, nd.zoom(r.random((70, 3)), (h / 69, w / 2), order=1)[:h, :w]) * (np.abs(u) > .5); return c, H, tear
def husk():
    h, w = 500 * S, 112 * S; r = np.random.default_rng(3); yy, xx = np.mgrid[0:h, 0:w]; v = 1 - yy / h; u = (xx / w - .5) * 2; line = nd.gaussian_filter1d(r.normal(0, 1, w), .9 * S); line /= line.std(); vein = .5 + .5 * np.cos(u * np.pi * 13); n = fbm(h, w, 80 * S, 5); streak = nd.zoom(r.random((14, w // 5 + 2)), (h / 13, 5.2), order=1)[:h, :w]
    c = np.array([.50, .56, .25]) * (1 - n[..., None]) + np.array([.36, .46, .15]) * n[..., None]; tan = np.clip(smooth(.45, 1.05, v + .5 * (streak - .5)), 0, 1)[..., None]; c = c + (np.array([.72, .60, .36]) - c) * tan; c *= (.84 + .2 * vein + .05 * line[None])[..., None]; return c, 2.6 * vein + .8 * line[None] + 4 * (n - .5), np.ones((h, w), bool)
def tassel():
    """옥수수 수꽃 가지: 가는 축에 낟알 같은 작은 이삭이 두 줄로 겹쳐 달린다"""
    h, w = 514 * S, 112 * S; r = np.random.default_rng(6); yy, xx = np.mgrid[0:h, 0:w]; c = np.zeros((h, w, 3)); H = np.zeros((h, w)); al = np.zeros((h, w), bool); ax = np.abs(xx - w / 2) < 2.4 * S; al |= ax & (yy > 14 * S); c[ax] = (.50, .46, .20); H[ax] = 5
    for i in range(46):
        for sd in (-1, 1):
            t = i / 46; bx, by = w / 2 + sd * 2 * S, h * (.985 - t * .95); an = -np.pi / 2 + sd * r.uniform(.30, .62); L, W = r.uniform(24, 34) * S * (1 - .35 * t), r.uniform(5.0, 6.8) * S; px, py = xx - bx, yy - by; s = (px * np.cos(an) + py * np.sin(an)) / L; q = (-px * np.sin(an) + py * np.cos(an)) / (W * np.sqrt(np.clip(np.sin(np.pi * np.clip(s, .001, .999)), 0, 1)) + 1e-4); m = (np.abs(q) < 1) & (s > 0) & (s < 1)
            k = r.uniform(.8, 1.15); col = np.array([.60, .50, .24]) * k + np.array([.10, -.03, .0]) * r.random(); c[m] = (col[None] * (.62 + .45 * np.sqrt(np.clip(1 - q[m] ** 2, 0, 1)))[:, None]); H[m] = 4 + 7 * np.sqrt(np.clip(1 - q[m] ** 2, 0, 1)); al |= m
    return c, H, al
def petal():
    """호박 꽃잎: 노란 주황 바탕에 세 갈래 맥, 끝은 뾰족하고 가장자리는 주름진다"""
    h, w = 314 * S, 300 * S; yy, xx = np.mgrid[0:h, 0:w]; v = 1 - yy / h; x = (xx / w - .5) * 2; prof = np.interp(v, [0, .3, .6, .8, .92, .99], [.62, .80, .90, .66, .30, 0]) * (1 + .16 * (fbm(h, w, 34 * S, 3) - .5)); X = lambda q: (q / 2 + .5) * w; lines, fine = [], []; r = np.random.default_rng(8)
    for a, L in ((0, .97), (-.24, .82), (.24, .82), (-.46, .66), (.46, .66)):
        m = grow((X(a * .55), h * .998), -np.pi / 2 + a * .75, h * L, -a * .5, 24); lines.append((m, 6 * S, 1.2 * S))
        for t in range(5, 23, 3): s = 1 if t % 2 else -1; g = np.arctan2(m[t][1] - m[t - 1][1], m[t][0] - m[t - 1][0]) + s * .5; fine.append((grow(m[t], g, h * .16, -s * .3, 10), 1.8 * S, .7 * S))
    v1, v2 = soft(strokes(h, w, lines), 1.2), soft(strokes(h, w, fine), .8); n = fbm(h, w, 50 * S, 10); c = np.array([.97, .60, .05]) * (1 - v[..., None] * .55) + np.array([1.0, .74, .16]) * v[..., None] * .55; c = c * (.88 + .2 * n)[..., None]; c = c + (np.array([.80, .42, .03]) - c) * np.clip(v1 * .6 + v2 * .35, 0, 1)[..., None]; c = c + (np.array([.52, .56, .12]) - c) * (v1 * smooth(.6, 0, v) * .5)[..., None]
    return c, 6 * v1 + 2 * v2 + 6 * (n - .5) + 3 * np.sin(x * 9), np.abs(x) < prof
def bake(name, items, W, k, q=90, wrap=False):
    col, hgt, alp = np.zeros((W, W, 3)), np.zeros((W, W)), np.zeros((W, W))
    for x, y, (c, h, a) in items: H, w = h.shape; x, y = x * S, y * S; col[y:y + H, x:x + w] = c; hgt[y:y + H, x:x + w] = h; alp[y:y + H, x:x + w] = a
    m = 'wrap' if wrap else 'nearest'; hs = nd.gaussian_filter(hgt, 1.1, mode=m); gx = np.gradient(np.pad(hs, ((0, 0), (1, 1)), m if wrap else 'edge'), axis=1)[:, 1:-1]; gy = np.gradient(hs, axis=0); n = np.dstack([-gx * k, gy * k, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True); col = np.clip(col, 0, 1)
    if wrap: Image.fromarray((col * 255 + .5).astype('u1')).save(OUT / f'{name}.webp', quality=q)
    else:
        idx = nd.distance_transform_edt(alp < .5, return_distances=False, return_indices=True); col, n = col[tuple(idx)], n[tuple(idx)]
        Image.fromarray((np.dstack([col, nd.gaussian_filter(alp, .8)]) * 255 + .5).astype('u1'), 'RGBA').save(OUT / f'{name}.webp', quality=q, exact=True, alpha_quality=95)
    Image.fromarray(((n * .5 + .5) * 255 + .5).astype('u1')).save(OUT / f'{name}_n.webp', quality=86); print(name, [(OUT / f'{name}{e}.webp').stat().st_size // 1024 for e in ('', '_n')], 'KB')
def loop(h, w, size, seed):
    """가로로 이어지는 얼룩: 끝을 넘어간 자리를 처음과 겹쳐 녹인다"""
    m = size * 2; a = fbm(h, w + m, size, seed); o = a[:, :w].copy(); t = smooth(0, 1, np.arange(m) / m); o[:, :m] = a[:, :m] * t + a[:, w:w + m] * (1 - t); return o
def rind(green):
    """껍질. 아래가 밑, 위가 꼭지. 색의 바탕은 여기서, 골의 그늘은 모양(gourds.js)에서 낸다"""
    h, w = 512 * S, 1024 * S; r = np.random.default_rng(30 + green); yy, xx = np.mgrid[0:h, 0:w]; v = 1 - yy / h; F = lambda s, k: loop(h, w, s * S, k); big, mid, tiny = F(200, 1 + green), F(46, 3 + green), F(9, 5 + green)
    warp = (xx + (mid - .5) * 60 * S) / w; streak = nd.gaussian_filter1d(r.random(512), 1.2, mode='wrap'); streak = (streak - streak.min()) / np.ptp(streak); stripe = np.interp((warp % 1) * 512, np.arange(513), np.r_[streak, streak[0]])
    dots = np.zeros((h, w))
    for _ in range(5200 if green else 3600): x, y, q = r.integers(0, w), r.integers(6, h - 6), r.uniform(.7, 2.6); a = int(q * S) + 1; ys, xs = np.mgrid[-a:a + 1, -a:a + 1]; e = np.clip(1.3 - np.hypot(xs * 1.2, ys * .8) / (q * S * .7), 0, 1); Y = np.clip(y + ys, 0, h - 1); X = (x + xs) % w; dots[Y, X] = np.maximum(dots[Y, X], e * r.uniform(.4, 1))
    if green: c = np.array([.070, .125, .040]) * (1 - mid[..., None]) + np.array([.135, .205, .070]) * mid[..., None]; pale = np.clip(smooth(.52, .70, .55 * mid + .45 * F(24, 41)) * .8 + smooth(.70, .95, stripe) * .35, 0, 1)[..., None]; c = c + (np.array([.36, .43, .22]) - c) * pale * .75; c = c + (np.array([.50, .54, .30]) - c) * (dots * .55)[..., None]; gold = smooth(.62, .85, big)[..., None]; c = c + (np.array([.60, .36, .09]) - c) * gold * .6
    else: c = np.array([.70, .37, .115]) * (1 - big[..., None]) + np.array([.82, .54, .24]) * big[..., None]; c = c * (.74 + .34 * mid + .26 * (stripe - .5) + .16 * (tiny - .5))[..., None]; c = c + (np.array([.90, .66, .38]) - c) * (dots * .62)[..., None]; c = c + (np.array([.45, .38, .13]) - c) * (smooth(.60, .80, F(120, 44)) * smooth(.45, .95, v) * .55)[..., None]
    bloom = (smooth(.38, .62, F(70, 46)) * (.35 + .5 * smooth(.3, .85, v)))[..., None] * (.24 if green else .62); c = c + (np.array([.80, .74, .64]) - c) * bloom  # 분
    scar = np.zeros((h, w)); lines = []
    for _ in range(15): x, y = r.uniform(.03, .97) * w, r.uniform(.15, .85) * h; lines.append((grow((x, y), r.uniform(0, 6.28), r.uniform(20, 90) * S, r.uniform(-1.4, 1.4), 14), r.uniform(.9, 2.4) * S, .5 * S))
    scar = soft(strokes(h, w, lines), .7); wart = smooth(.80, .87, F(26, 48)); cork = np.clip(scar + wart * .8, 0, 1); c = c + (np.array([.62, .50, .34]) - c) * (cork * .75)[..., None]
    soil = np.clip(smooth(.30, .02, v + .20 * (mid - .5)) * .8 + smooth(.72, .80, F(60, 49)) * smooth(.55, .1, v) * .5, 0, 1)[..., None]; c = c + (np.array([.27, .17, .095]) * (.8 + .5 * tiny[..., None]) - c) * soil * .8
    H = 7 * (mid - .5) + 1.6 * (tiny - .5) - 1.3 * dots + 1.9 * cork + 1.6 * soil[..., 0] * tiny + 2.5 * (stripe - .5); return c, H, np.ones((h, w), bool)
if __name__ == '__main__': # 이름을 주면 그것만 만든다
    want = sys.argv[1:] or ['gourd', 'rind']
    if 'gourd' in want: bake('gourd', [(0, 0, leaf(700, 11)), (704, 0, corn(1, False)), (806, 0, corn(2, True)), (908, 0, husk()), (908, 506, tassel()), (0, 706, petal()), (306, 706, leaf(314, 12, True))], N * S, .8)
    if 'rind' in want: bake('rind', [(0, 0, rind(0)), (0, 512, rind(1))], N * S, .8, 86, True)

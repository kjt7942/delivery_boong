"""1코스 PC의 스캔한 땅 질감을 만든다. Poly Haven(CC0) 2K 원본을 웹용 WebP로 줄인다.
사용: python tools/look/hd_tex.py <원본 폴더>   (원본: <이름>/Diffuse, nor_gl, arm, Displacement .png 와 rock/textures)
*_p.webp는 데이터 그림이다: r 틈새 그늘, g 거칠기, b 높이"""
import pathlib, sys
import numpy as np
from PIL import Image
src = pathlib.Path(sys.argv[1]); out = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'tex'
def load(p, n): return np.asarray(Image.open(p).convert('RGB').resize((n, n), Image.LANCZOS)).astype(float) / 255
def height(p, n):
    a = np.asarray(Image.open(p)).astype(float); a = a if a.ndim == 2 else a[..., 0]
    lo, hi = np.percentile(a, [0.5, 99.5]); return np.asarray(Image.fromarray(np.clip((a - lo) / (hi - lo), 0, 1).astype('f4')).resize((n, n), Image.LANCZOS)).clip(0, 1)
def save(a, name, q): f = out / name; Image.fromarray((a.clip(0, 1) * 255 + 0.5).astype('u1')).save(f, quality=q, method=6); print(name, f.stat().st_size // 1024, 'KB')
# 평균색을 지금 쓰는 흙(forest_ground_04)에 맞춘다. 코스의 빛과 색 보정을 그대로 쓸 수 있다
def tone(a, mean): return (a ** 2.2 * (np.array(mean) / (a ** 2.2).mean((0, 1)))).clip(0, 1) ** (1 / 2.2)
for name, short, n, nn, mean in [('brown_mud_rocks_01', 'hd_grit', 1536, 1024, (.150, .106, .064)), ('dirt_floor', 'hd_dirt', 1024, 768, (.160, .106, .060)), ('brown_mud_leaves_01', 'hd_bank', 1024, 512, None)]: # n 색, nn 요철의 크기
    d = src / name; c = load(d / 'Diffuse.png', n); m = load(d / 'arm.png', nn if short == 'hd_grit' else 512); m[..., 2] = height(d / 'Displacement.png', len(m))
    save(tone(c, mean) if mean else c, short + '.webp', 62); save(load(d / 'nor_gl.png', nn), short + '_n.webp', 68); save(m, short + '_p.webp', 70)
t = src / 'rock' / 'textures'; keep = 2 / 3 # 아래 3분의 1은 빈 자리라 잘라 낸다(hd_rocks.mjs가 uv를 맞춘다)
for f, name, q in [('diff', 'hd_rock.webp', 80), ('nor_gl', 'hd_rock_n.webp', 84)]:
    im = Image.open(t / f'rock_moss_set_01_{f}_2k.jpg').convert('RGB'); im = im.crop((0, 0, im.width, round(im.height * keep))).resize((1024, 1024), Image.LANCZOS); save(np.asarray(im) / 255, name, q)

import { Builder, V, mix, grassTufts, wildflowers, ferns } from './plants.js';

// 원본 격자의 위치·법선·색을 보간해서 같은 줄기와 잎 끝을 쓴다.
function reader(g) {
  const { position, normal, uv, color, part } = g.attributes;
  let start = 0;
  const array = (a, i) => Array.from(a.array.subarray(i * a.itemSize, (i + 1) * a.itemSize));
  const vertex = i => [position, normal, uv, color, part].map(a => array(a, i));
  const grid = (rows, cols) => {
    const first = start;
    start += rows * cols;
    return (t, u) => {
      const y = t * (rows - 1), x = u * (cols - 1), j = Math.floor(y), k = Math.floor(x);
      const a = first + j * cols + k, b = first + Math.min(j + 1, rows - 1) * cols + k, d = Math.min(1, cols - 1 - k);
      const [p, q, r, s] = [a, a + d, b, b + d].map(vertex);
      return p.map((v, i) => mix(mix(v, q[i], x - k), mix(r[i], s[i], x - k), y - j));
    };
  };
  return { grid, skip: n => { start += n; }, bladeColumns: () => uv.getX(start + 2) === 1 ? 3 : 2, petal: () => part.getY(start) === 1 };
}

const emit = (b, [p, n, uv, c, part]) => b.vert(V(...p), V(...n).normalize(), ...uv, c, part);
const stages = fn => [0, 1, 2].map(fn);
const pick = (list, count) => Array.from({ length: count }, (_, i) => list[Math.floor(i * list.length / count)]);

// 무늬의 평균색을 쓰고, 투명 여백은 잎 윤곽에서 잘라낸다.
function ribbon(b, sample, profile, shade, width = 1) {
  b.grid(profile.map(([t, w]) => {
    const mid = sample(t, 0.5), normal = mid[1];
    const at = u => {
      const q = sample(t, u);
      q[0] = mix(mid[0], q[0], width);
      if (shade) {
        q[3] = q[3].map((v, i) => v * shade[i]);
        q[4][0] = 0;
      }
      q[1] = mix(normal, q[1], 0.55);
      return emit(b, q);
    };
    if (w === 0) { const i = at(0.5); return [i, i]; }
    return [at((1 - w) * 0.5), at((1 + w) * 0.5)];
  }));
}

const bladeProfiles = [
  [[0, 0.86], [0.31, 1], [0.68, 0.96], [1, 0]],
  [[0, 0.85], [0.49, 1], [1, 0]],
  [[0, 1], [1, 0]],
];
const grassWidths = [[1.23, 1.10, 1.20, 1.21, 1.22], [1.81, 1.37, 1.42, 2.05, 1.99], [3.3, 2.55, 2.95, 3.9, 4.55]];
const grassColors = [
  [[1, 1, 0.93], [1, 1, 0.95], [1, 1, 0.79], [1, 1, 1], [1, 1, 1]],
  [[0.66, 0.77, 0.69], [0.59, 0.65, 0.75], [0.87, 0.91, 0.70], [0.94, 0.97, 1.12], [1.04, 1.07, 1.23]],
  [[0.94, 1.15, 0.69], [0.73, 1.01, 0.70], [1.05, 1.27, 0.44], [1.02, 1.10, 1.28], [1.05, 1.12, 1.30]],
];

function colored(b, factors) {
  b.col = b.col.map((c, i) => c * factors[i % 3]);
  return b.build();
}

function tube(b, sample, times, sides, width, tint) {
  const rows = times.map(t => {
    const center = mix(sample(t, 0)[0], sample(t, 0.5)[0], 0.5);
    return Array.from({ length: sides + 1 }, (_, i) => {
      const q = sample(t, i / sides);
      q[0] = mix(center, q[0], width);
      if (tint) q[3] = tint;
      return emit(b, q);
    });
  });
  b.grid(rows);
}

// 가는 줄기와 먼 이삭은 원래 단면 중심을 따르는 띠로 남긴다.
function flatTube(b, sample, profile, width, tint, turn = 0) {
  const side = (t, u) => {
    const a = sample(t, turn), c = sample(t, turn + 0.5);
    const q = sample(t, turn + 0.25);
    q[0] = mix(c[0], a[0], u);
    if (tint) q[3] = tint;
    return q;
  };
  ribbon(b, side, profile, null, width);
}

const stemProfile = [[0, 1], [1, 0.72]];
const headProfile = [[0, 0.75], [0.48, 1], [1, 0]];

export function farGrass() {
  const source = grassTufts(true), hairs = {};
  const tufts = source.map((g, v) => {
    const r = reader(g), count = [10, 15, 8, 7, 9][v], heads = [0, 0, 0, 2, 5][v];
    const blades = Array.from({ length: count }, () => r.grid(7, r.bladeColumns()));
    const fox = Array.from({ length: heads }, () => [r.grid(9, 6), r.grid(10, 8)]);
    if (heads) hairs[v] = farHairs(source.hairs[v], heads);
    return stages(l => {
      const b = new Builder(), n = [count, Math.min(count, 8), heads ? (heads === 2 ? 6 : 4) : 8][l];
      pick(blades, n).forEach(s => ribbon(b, s, bladeProfiles[l], null, grassWidths[l][v] * count / n));
      fox.forEach(([stem, head], i) => {
        if (l === 0) {
          tube(b, stem, [0, 0.52, 1], 3, 1.17);
          tube(b, head, [0, 0.35, 0.72, 1], 3, 1.17);
        } else if (l === 1) {
          flatTube(b, stem, stemProfile, 1.65);
          flatTube(b, head, headProfile, 2.25, [0.32, 0.36, 0.135]);
        } else {
          const turn = i % 2 * 0.25;
          flatTube(b, stem, [[0, 1], [1, 0]], 5.1, null, turn);
          flatTube(b, head, [[0.22, 1], [1, 0]], 8.9, [0.38, 0.41, 0.16], turn);
        }
      });
      return colored(b, grassColors[l][v]);
    });
  });
  return { tufts, hairs };
}

function farHairs(g, count) {
  const r = reader(g);
  const heads = Array.from({ length: count }, () => {
    const cards = Array.from({ length: 5 }, () => r.grid(12, 3));
    r.skip(52 * 4 + 34 * 3);
    return cards;
  });
  return stages(l => {
    if (l === 2) return null;
    const b = new Builder();
    heads.forEach(cards => {
      if (l === 0) {
        const profile = [[0, 0], [0.27, 0.86], [0.62, 0.93], [0.87, 0.66], [1, 0]];
        cards.forEach(s => ribbon(b, s, profile));
      } else {
        pick(cards, 2).forEach(s => ribbon(b, s, [[0, 0], [0.52, 0.94], [1, 0]], null, 1.18));
      }
    });
    return b.build();
  });
}

const petalProfile = [[0, 0.25], [0.48, 0.76], [0.79, 0.92], [0.96, 0]];
const flowerColor = [0.88, 0.89, 0.855], leafColor = [0.073, 0.159, 0.026];
const flowerTint = [
  [[1.15, 1.18, 1.4], [1.07, 1.10, 1.31], [1.24, 1.28, 1.07], [1.07, 1.07, 1.03]],
  [[1.12, 1.13, 1.33], [0.91, 0.92, 1.09], [1.24, 1.24, 1.10], [1.03, 1.02, 1.14]],
  [[1.12, 1.15, 1.29], [0.90, 0.92, 1.09], [1.06, 1.09, 0.94], [0.99, 0.97, 1.04]],
];

export function farFlowers() {
  return wildflowers(true).map((g, v) => {
    const r = reader(g);
    const heads = Array.from({ length: 1 + v % 2 }, (_, i) => {
      const stem = r.grid(i ? 5 : 10, i ? 6 : 7), petals = [];
      while (r.petal()) petals.push(r.grid(6, 3));
      const core = r.grid(3, 11);
      r.skip(90 * 5 + 27);
      return { stem, petals, core };
    });
    const leaves = Array.from({ length: 7 }, () => r.grid(6, 3));
    return stages(l => {
      const b = new Builder();
      heads.forEach(({ stem, petals, core }, j) => {
        flatTube(b, stem, stemProfile, 1.5);
        if (l < 2) {
          const n = l === 0 ? petals.length : 8;
          pick(petals, n).forEach(s => ribbon(b, s, petalProfile, flowerColor, (l === 0 ? 1.14 : 2.15) * (v === 2 ? 0.97 : 1)));
        } else {
          // 꽃잎 끝을 잇고 안쪽은 꽃술까지 남긴다.
          const ring = pick(petals, j ? 6 : 8).map(s => {
            const q = s(0.83, 0.5);
            q[3] = q[3].map((c, i) => c * flowerColor[i]);
            q[4][0] = 0;
            return emit(b, q);
          });
          const q = petals[0](0.24, 0.5);
          q[0] = core(0, 0)[0];
          q[4][0] = 0;
          q[3] = [0.61, 0.61, 0.55];
          const center = emit(b, q);
          ring.forEach((a, i) => b.idx.push(center, a, ring[(i + 1) % ring.length]));
        }
        const n = [10, 7, 4][l], center = core(0, 0);
        center[3] = [0.56, 0.33, 0.019];
        const tip = emit(b, center);
        const ring = Array.from({ length: n }, (_, i) => {
          const q = core(1, i / n);
          q[3] = [0.46, 0.29, 0.018];
          return emit(b, q);
        });
        ring.forEach((a, i) => b.idx.push(a, ring[(i + 1) % n], tip));
      });
      pick(leaves, [7, 5, 4][l]).forEach(s => ribbon(b, s, l === 2 ? [[0.32, 0.6], [0.92, 0]] : [[0.12, 0], [0.55, 0.58], [0.94, 0]], leafColor, [1, 1.35, 1.4][l]));
      return colored(b, flowerTint[l][v]);
    });
  });
}

const fernColors = [[0.153, 0.244, 0.055], [0.158, 0.25, 0.063], [0.141, 0.218, 0.075]];
const fernFarWidths = [1.43, 1.61, 1.81, 1.8];
export function farFerns() {
  return ferns(true).map((g, v) => {
    const r = reader(g), fronds = Array.from({ length: [6, 5, 7][v] }, () => ({
      stem: r.grid(23, 7), leaves: Array.from({ length: 13 }, () => [r.grid(6, 3), r.grid(6, 3)]),
    }));
    const curls = Array.from({ length: 2 - v % 2 }, () => {
      const curl = r.grid(36, 8);
      r.skip(26 * 6);
      return curl;
    });
    return stages(l => {
      const b = new Builder();
      fronds.forEach(({ stem, leaves }) => {
        flatTube(b, stem, l === 0 ? [[0, 1], [0.33, 0.78], [0.66, 0.48], [1, 0]] : [[0, 1], [0.52, 0.7], [1, 0]], 1.1);
        const profile = [[[0, 0.6], [0.24, 0.62], [0.64, 0.33], [0.98, 0]], [[0, 0.54], [0.33, 0.65], [0.98, 0]], [[0, 0.7], [0.95, 0]]][l];
        const pairs = l === 2 ? [0, 2, 5, 10].map(i => leaves[i]) : pick(leaves, [13, 6][l]);
        pairs.forEach((pair, i) => pair.forEach(s => ribbon(b, s, profile, fernColors[l], l === 2 ? fernFarWidths[i] : [0.74, 1.12][l])));
      });
      if (l === 0) curls.forEach(s => flatTube(b, s, Array.from({ length: 13 }, (_, i) => [i / 12, 1]), 1.25));
      return b.build();
    });
  });
}

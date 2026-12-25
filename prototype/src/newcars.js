import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loft } from './loft.js';
import { tractorBody } from './bigtractor.js';
import { MONSTER_ARCH, MONSTER_AXLES, MONSTER_TAIL, MONSTER_Y, monsterFace, monsterRear, monsterExtras } from './monster.js';

const sides = [-1, 1];
export const trim = new THREE.MeshPhysicalMaterial({ color: 0x303840, roughness: 0.28, metalness: 0.28, clearcoat: 1 });
export const nickel = new THREE.MeshPhysicalMaterial({ color: 0xcdd9dc, roughness: 0.22, metalness: 0.62, clearcoat: 1 });
export const brass = new THREE.MeshPhysicalMaterial({ color: 0xf6be62, roughness: 0.23, metalness: 0.62, clearcoat: 1 });
const ice = new THREE.MeshStandardMaterial({ color: 0xf0ffff, emissive: 0xb6f3ff, emissiveIntensity: 1.1, roughness: 0.2 });
const glowLine = new THREE.MeshStandardMaterial({ color: 0x5fa9bd, emissive: 0x4fc8ea, emissiveIntensity: 0.32, roughness: 0.45 }); // 낮에도 번지지 않는 은은한 빛줄
export const amber = new THREE.MeshStandardMaterial({ color: 0xffbb55, emissive: 0xff880e, emissiveIntensity: 0.55 });
const ivory = new THREE.MeshPhysicalMaterial({ color: 0xf0dfbb, roughness: 0.29, clearcoat: 1 });
const silverPaint = new THREE.MeshPhysicalMaterial({ color: 0x8f9ba6, metalness: 0.2, roughness: 0.85, specularIntensity: 0.5 }); // 지붕. 낮 햇빛에 하얗게 번쩍이지 않게 무광으로 칠한다
const grilleInsert = new THREE.MeshStandardMaterial({ color: 0x53585a, roughness: .62 });
const tow = new THREE.MeshStandardMaterial({ color: 0xb73c28, roughness: .36 });

// 차체 재질의 진흙과 젖음 효과를 유지하면서 창과 휠하우스만 파낸다.
function cutPaint(paint, code) {
  const material = paint.clone();
  material.side = THREE.DoubleSide;
  material.onBeforeCompile = shader => {
    paint.onBeforeCompile(shader);
    shader.vertexShader = 'varying vec3 panelPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n panelPoint = position;'
    );
    shader.fragmentShader = `varying vec3 panelPoint;
      float panelRound(vec2 p, vec2 size, float radius) {
        vec2 q = abs(p) - size + radius;
        return length(max(q,0.)) + min(max(q.x,q.y),0.) - radius;
      }
    ` + shader.fragmentShader.replace(
      '#include <alphatest_fragment>', '#include <alphatest_fragment>\n' + code
    );
  };
  material.customProgramCacheKey = () => paint.customProgramCacheKey() + code;
  return material;
}

const wheelOpenings = (axles, y = .39, r = .441, x = .43) => `
  if (abs(panelPoint.x) > ${x}) {
    ${axles.map(a => `if (length(panelPoint.yz - vec2(${y.toFixed(3)}, ${a.toFixed(3)})) < ${r.toFixed(3)}) discard;`).join('\n')}
  }
`;
export const AXLES = [-.95, .98], SIX_AXLES = [-.95, .84, 1.66], SIX_TAIL = .46; // 육륜 픽업은 뒤가 SIX_TAIL만큼 길다

export function bulb(add, mat, x, y, z, rx, ry, rz) {
  const mesh = add(new THREE.SphereGeometry(1, 24, 14), mat, x, y, z);
  mesh.scale.set(rx, ry, rz);
  return mesh;
}

export function tube(add, mat, points, radius) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  return add(new THREE.TubeGeometry(curve, 24, radius, 10), mat);
}

export const CUT = .62; // 일꾼 트럭: 캐빈을 앞으로 몰고 그만큼 짐칸을 늘린 길이

function cabin(ctx, style, paint) {
  const { add, glass } = ctx;
  const { crown, front, rake, width, sill, squareness } = style;
  const roofFront = front + rake;
  const rows = [
    [sill - .07, width, front, .505, squareness],
    [sill + .05, width, front + .035, .502, squareness],
    [crown - .18, width - .052, roofFront - .032, .477, squareness],
    [crown - .079, width - .078, roofFront + .015, .449, squareness - .5],
    [crown - .024, width - .15, roofFront + .075, .39, squareness - 1],
    [crown, width * .40, roofFront + .19, .26, 2.3],
    [crown + .002, .001, roofFront * .34 + .09, roofFront * .34 + .091, 2],
  ];
  if (style.kind === 'porter') { for (const row of rows) row[3] -= CUT; rows.at(-1)[2] = rows.at(-1)[3] - .001; }
  if (style.kind === 'prism') {
    rows.splice(0, rows.length, [1.018,.685,-.89,.505,9], [1.12,.676,-.785,.505,9],
      [1.36,.63,-.55,.505,9], [1.59,.603,-.292,.505,9], [1.65,.588,-.23,.35,8], [1.78,.55,-.076,.04,5],
      [1.798,.46,-.017,.015,4]);
  }
  const porter = style.kind === 'porter';
  const windowTop = crown - (porter ? .19 : .139);
  const centerY = (sill + windowTop) / 2;
  const halfY = (windowTop - sill) / 2;
  const sideRear = porter ? .286 - CUT : .353;
  const lift = porter ? .075 : 0; // 옆 창문 아랫변을 올려 문짝을 넓힌다
  const shader = `
    vec3 p = panelPoint;
    float rise = clamp((p.y-${sill.toFixed(3)}) / ${(crown - sill).toFixed(3)}, 0., 1.);
    float sideFront = mix(${(front + .125).toFixed(3)}, ${(roofFront + .145).toFixed(3)}, rise);
    float height = p.y - ${centerY.toFixed(3)};
    float wind = panelRound(vec2(p.x, height), vec2(${(width - (porter ? .19 : .15)).toFixed(3)}-rise*.067,${halfY.toFixed(3)}), .077);
    float back = panelRound(vec2(p.x, height+.018), vec2(${(width - .225).toFixed(3)},${(halfY - .035).toFixed(3)}), .065);
    float side = panelRound(vec2(p.z-(sideFront+${sideRear})*.5, height+${(.005 - lift).toFixed(3)}),
      vec2((${sideRear}-sideFront)*.5,${(halfY - .016 - lift).toFixed(3)}), .065);
    float edge = mix(${(width - .104).toFixed(3)},${(width - .153).toFixed(3)},rise);
    float opening = p.z > ${(porter ? .41 - CUT : .41).toFixed(3)} ? back : abs(p.x) > edge ? side : p.z < sideFront ? wind : 1.;
    if (opening < 0.) discard;
    if (opening < .014) diffuseColor.rgb *= .28;
  `;
  add(loft(rows, false, 6, 72), cutPaint(paint, shader)).castShadow = false;
  const glazing = rows.map(([y, x, a, b, n]) => [y - .006, x - .012, a + .013, b - .013, n]);
  glazing[glazing.length - 1] = rows[rows.length - 1];
  add(loft(glazing, false, 6, 72), glass).castShadow = false;
}

// 둥근 휠하우스의 바깥쪽 모서리와 볼록한 어깨를 한 장의 곡면으로 잇는다.
function fender(side, axle, shape, innerX, slim = false) {
  // slim: 바퀴에 바짝 붙고 차체 밑선에서 끝나는 얇은 흙받이
  const small = slim && axle < 0; // 앞쪽은 더 작게
  const reach = small ? -.32 : slim ? -.16 : .12, lip = small ? .026 : slim ? .05 : .111, outer = small ? .772 : slim ? .80 : .846;
  const positions = [], indices = [], arcs = 32, rings = 12;
  for (let i = 0; i <= arcs; i++) {
    const angle = -reach + i / arcs * (Math.PI + reach * 2);
    const s = Math.sin(angle), c = Math.cos(angle);
    for (let j = 0; j <= rings; j++) {
      const phase = j / rings * Math.PI;
      const bulge = Math.sin(phase) ** .8;
      const x = THREE.MathUtils.lerp(outer, innerX, (1 - Math.cos(phase)) / 2);
      const round = v => Math.sign(v) * Math.min(1, Math.abs(v) ** shape * (shape < .5 ? 1.16 : 1));
      positions.push(side * x, .39 + .444 * s + lip * bulge * round(s),
        axle - .445 * c - lip * .71 * bulge * round(c));
    }
    if (i === arcs) continue;
    for (let j = 0; j < rings; j++) {
      const p = i * (rings + 1) + j, q = p + rings + 1;
      indices.push(...(side > 0 ? [p, p + 1, q, q, p + 1, q + 1] : [p, q, p + 1, q, q + 1, p + 1]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function cladding(axle, thick) {
  const outline = new THREE.Shape();
  outline.moveTo(axle-.493,.50);
  outline.lineTo(axle-.482,.775);
  outline.quadraticCurveTo(axle-.463,.886,axle-.326,.945);
  outline.lineTo(axle-.249,.978);
  outline.lineTo(axle+.248,.978);
  outline.lineTo(axle+.363,.92);
  outline.quadraticCurveTo(axle+.47,.868,axle+.486,.759);
  outline.lineTo(axle+.491,.50);
  const start = Math.asin((.50-.39)/.447);
  for (let i = 0; i <= 20; i++) {
    const angle = THREE.MathUtils.lerp(start, Math.PI-start, i/20);
    outline.lineTo(axle+.447*Math.cos(angle), .39+.447*Math.sin(angle));
  }
  outline.closePath();
  return new THREE.ExtrudeGeometry(outline,{
    depth: thick, bevelThickness:.014, bevelSize:.015, bevelSegments:3, curveSegments:5,
  }).translate(0,0,-thick/2).rotateY(-Math.PI/2);
}

function coach(ctx, style, paint, archPaint) {
  const { add, box, y, z, hl, wall } = ctx;
  const { hood, jaw, nose, breadth, front, shape } = style;
  const top = y + wall;
  const gate = z + hl + .07 + (style.tail ?? 0), axles = style.axles ?? AXLES;
  const big = style.kind === 'monster', shell = cutPaint(paint, big ? wheelOpenings(axles, MONSTER_Y, MONSTER_ARCH, .3) : wheelOpenings(axles));
  const hard = style.kind !== 'porter';
  const cut = style.kind === 'porter' ? CUT : 0; // 캐빈이 짧아진 만큼 짐칸을 앞으로 늘린다
  const lower = loft([
    ...hard ? [
      [nose + .09, .001, .72, .721, 2],
      [nose + .12, .49, .55, jaw - .04, 4.4],
      [nose + .17, breadth - .048, .47, jaw, 10],
      [nose + .39, breadth, .45, hood - .015, 10],
      [Math.max(nose + .46, front + .025), .726, .46, hood, 7.2],
      [.02, .741, .46, 1.115, 10],
    ] : [ // 일꾼 트럭: 앞판에서 문짝까지 폭과 높이가 같은 한 면으로 잇는다
      [nose - .025, .001, .78, .781, 2],
      [nose - .021, .64, .58, 1.030, 6],
      [nose - .010, .685, .56, 1.072, 7],
      [nose + .012, .715, .545, 1.097, 8],
      [nose + .045, .733, .54, 1.111, 9],
      [nose + .09, .738, .535, 1.115, 9.5],
      [nose + .41, .738, .46, 1.115, 9.5],
    ],
    [.29 - cut, .738, .46, 1.115, 9.5],
    [.485 - cut, .674, .5, 1.08, 5.6],
    [.52 - cut, .001, .77, .771, 2],
  ], true, 6, 72);
  add(lower, shell);
  // 평평한 문 배지 자리와 바깥의 좁은 문틈.
  for (const s of sides) {
    if (cut) { // 일꾼 트럭: 검은 홈 안에 은색 당김 막대와 열쇠 구멍
      add(box(.026,.068,.176,.012), trim, s * .720, 1.122, .26 - cut);
      add(box(.020,.024,.112,.009), nickel, s * .738, 1.128, .245 - cut); bulb(add, nickel, s * .733, 1.122, .327 - cut, .006, .012, .012);
    } else bulb(add, style.metal, s * .749, 1.013, .144, .014, .017, .064);
    const bed = loft([
      [.518 - cut, .001, top - .12, top - .119, 2],
      [.55 - cut, .085, y - .07, top - .025, 5],
      [.69 - cut, .104, y - .10, top, 6],
      [1.23, .111, y - .10, top, 6],
      [gate - .054, .104, y - .11, top - .004, 6],
      [gate + .031, .057, y - .05, top - .065, 4],
      [gate + .045, .001, top - .13, top - .129, 2],
    ], true, 5, 48).translate(s * .631, 0, 0);
    add(bed, shell);
    if (!big) for (const axle of axles) {
      if (style.kind === 'trail' || style.kind === 'hiker' || style.kind === 'prism' || style.kind === 'six') {
        const thick = style.kind === 'hiker' || style.kind === 'six' ? .213 : .161;
        add(cladding(axle,thick),archPaint,s*(.833-thick/2),0,0);
      } else {
        add(fender(s, axle, shape, axle < 0 ? style.inner : .574, !hard), archPaint);
      }
    }
    if (!cut) tube(add, style.metal, [[s*.698, top-.025, .61], [s*.726, top-.018, .76], [s*.735, top-.018, 1.38], [s*.708, top-.025, gate-.017]], .013);
    const mirrorZ = style.front + .085;
    const porter = style.kind === 'porter';
    tube(add, porter ? trim : style.metal, [[s*.655, porter ? .99 : 1.05, mirrorZ+.09], [s*.735, porter ? 1.12 : 1.13, mirrorZ+.03], [s*.782, porter ? 1.382 : 1.221, mirrorZ-.008]], .016);
    bulb(add, porter ? trim : paint, s*.779, porter ? 1.392 : 1.242, mirrorZ-.012, .067, porter ? .111 : .061, .043);
    bulb(add, nickel, s*.779, porter ? 1.392 : 1.242, mirrorZ+.017, .055, porter ? .087 : .044, .017);
  }
  add(box(1.37, wall + .115, .077, .036), paint, 0, y + wall / 2 - .0575, gate);
  bulb(add, style.metal, 0, top - .058, gate + .036, .092, .018, .014);
  return gate;
}

function face(ctx, style, paint) {
  const { add, box, head } = ctx;
  const { kind, nose, metal } = style;
  const plate = (w, h, d, r, mat, x, y, z) => add(box(w, h, d, r), mat, x, y, z);
  const z = nose;
  if (kind === 'trail') {
    plate(1.19,.42,.14,.048,paint,0,.817,z+.069);
    for (let i = -2; i <= 2; i++) plate(.065,.266,.026,.012,trim,i*.103,.824,z-.008);
    for (const s of sides) {
      const x = s*.435;
      bulb(add,nickel,x,.875,z-.005,.12,.12,.053);
      bulb(add,head,x,.875,z-.035,.095,.095,.034);
      plate(.042,.091,.058,.011,trim,s*.583,1.008,z+.296);
      add(new THREE.TorusGeometry(.044,.012,8,20), tow, s*.36,.539,z-.05);
    }
    plate(1.49,.135,.13,.035,trim,0,.513,z+.032);
  } else if (kind === 'prism') {
    plate(1.33,.19,.105,.025,trim,0,.811,z+.051);
    plate(1.35,.027,.044,.012,ice,0,.914,z+.004);
    plate(1.26,.09,.116,.02,silverPaint,0,.693,z+.09);
  } else if (kind === 'bigboy') {
    plate(1.38,.42,.138,.059,nickel,0,.903,z+.073);
    plate(1.27,.345,.057,.040,trim,0,.903,z+.016);
    for (const y of [.846,.952]) plate(.83,.060,.045,.018,nickel,0,y,z-.013);
    for (const s of sides) tube(add,ice,[[s*.441,1.053,z-.011],[s*.596,1.053,z-.011],
      [s*.635,1.009,z-.011],[s*.635,.805,z-.011],[s*.594,.763,z-.011],[s*.454,.763,z-.011]],.020);
    plate(1.57,.146,.137,.044,nickel,0,.550,z+.041);
  } else if (kind === 'monster') {
    monsterFace(add, box, head, paint, cutPaint(paint, wheelOpenings(style.axles, MONSTER_Y, MONSTER_ARCH, .3)));
  } else if (kind === 'six') {
    sixFace(add, box, head, paint, z);
  } else if (kind === 'hiker') {
    plate(1.43,.310,.135,.043,trim,0,.864,z+.071);
    for (const y of [.815,.879,.943]) plate(.88,.018,.028,.007,grilleInsert,0,y,z+.002);
    for (const s of sides) {
      plate(.152,.326,.102,.038,trim,s*.638,.905,z+.061);
      plate(.061,.184,.029,.015,ice,s*.641,.932,z+.004);
      plate(.061,.047,.029,.014,amber,s*.641,.800,z+.004);
    }
    plate(1.58,.16,.138,.029,trim,0,.574,z+.049);
    plate(.66,.058,.045,.015,nickel,0,.549,z-.032);
  } else {
    plate(1.34,.205,.116,.035,trim,0,.760,z+.020);
    for (const s of sides) {
      plate(.338,.137,.056,.037,head,s*.469,.772,z-.029);
      plate(.064,.114,.061,.022,amber,s*.600,.772,z-.032);
    }
    plate(.51,.027,.035,.009,grilleInsert,0,.766,z-.031);
    plate(1.45,.130,.16,.043,paint,0,.580,z+.025);
    plate(1.33,.043,.084,.018,trim,0,.564,z-.067);
  }
}

function rear(ctx, style, gate) {
  const { add, box, tail, y, wall } = ctx;
  const { kind, metal } = style;
  if (kind === 'prism') {
    add(box(1.43,.075,.07,.02),trim,0,y+wall-.095,gate+.023);
    add(box(1.39,.023,.026,.009),tail,0,y+wall-.095,gate+.060);
    add(box(1.47,.109,.154,.023),trim,0,.512,gate+.057);
    for (const s of sides) {
      // 줄 후미등을 모서리에서 아래로 꺾고, 범퍼 밑에 각진 보호판과 네모 등을 단다
      add(box(.058,.25,.05,.014),trim,s*.686,y+wall-.205,gate+.022); add(box(.022,.21,.03,.008),tail,s*.690,y+wall-.195,gate+.045);
      add(slab([[s*.26,.40],[s*.60,.43],[s*.70,.50],[s*.30,.50]],.12,.012),steelDark,0,0,gate+.07);
      add(box(.15,.032,.02,.006),ice,s*.50,.515,gate+.136);
    }
    add(box(1.10,.018,.02,.005),steelDark,0,.555,gate+.134);
    return;
  }
  if (kind === 'monster') return monsterRear(add, box, tail, y + wall, gate);
  if (kind === 'six') return sixRear(add, box, tail, y, wall, gate);
  if (kind === 'porter') {
    // 가로로 긴 주황 후미등: 바깥은 빨강, 가운데 주황, 안쪽 흰 후진등
    for (const s of sides) {
      add(box(.356,.13,.05,.03),trim,s*.52,.68,gate+.034);
      for (const [x,w,mat] of [[.645,.072,tail],[.53,.14,amber],[.405,.076,ivory]]) add(box(w,.092,.03,.012),mat,s*x,.68,gate+.062);
    }
  }
  const height = y + wall - .155;
  if (kind === 'hiker') for (const s of sides) {
    // 전조등과 짝을 이루는 후미등: 같은 검은 테에 세로 빨간 줄과 네모난 주황 등
    add(box(.152,.326,.09,.034),trim,s*.638,.905,gate+.022);
    add(box(.061,.184,.029,.014),tail,s*.641,.932,gate+.068);
    add(box(.061,.047,.029,.014),amber,s*.641,.800,gate+.068);
  }
  if (kind === 'bigboy') for (const s of sides) {
    // 전조등과 짝을 이루는 후미등: 은색 테와 검은 바탕에 안쪽으로 굽은 빨간 빛줄
    add(box(.232,.345,.09,.04),nickel,s*.600,.898,gate+.020);
    add(box(.180,.290,.04,.028),trim,s*.600,.898,gate+.052);
    tube(add,tail,[[s*.540,1.000,gate+.076],[s*.625,1.000,gate+.076],[s*.655,.968,gate+.076],
      [s*.655,.828,gate+.076],[s*.625,.796,gate+.076],[s*.540,.796,gate+.076]],.018);
  }
  for (const s of ['porter', 'hiker', 'bigboy'].includes(kind) ? [] : sides) {
    const wide = .07;
    const tall = .088;
    bulb(add, trim, s * .632, height, gate + .018, wide + .025, tall + .02, .058);
    bulb(add, tail, s * .63, height + .017, gate + .055, wide, tall * .73, .036);
    bulb(add, ice, s * .63, height - tall * .66, gate + .05, wide * .61, .018, .028);
  }
  tube(add, kind === 'hiker' ? trim : metal, [[-.757,.55,gate-.05],[-.61,.508,gate+.053],
    [0,.501,gate+.075],[.61,.508,gate+.053],[.757,.55,gate-.05]], .052);
}

// 여기부터 까만 육륜 픽업의 부품
export const honey = new THREE.MeshPhysicalMaterial({ color: 0xf4b51c, roughness: .34, clearcoat: .8, side: THREE.DoubleSide });
const lime = new THREE.MeshStandardMaterial({ color: 0xc8ffe0, emissive: 0x4dffa0, emissiveIntensity: .9 });
export const steelDark = new THREE.MeshPhysicalMaterial({ color: 0x565d63, roughness: .34, metalness: .7, clearcoat: .6 });
export const slab = (points, depth, bevel = .01) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(p => new THREE.Vector2(...p))), { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }).translate(0, 0, -depth / 2);

function sixFace(add, box, head, paint, z) {
  const plate = (w, h, d, r, mat, x, y, dz, tilt = 0) => { const m = add(box(w, h, d, r), mat, x, y, z + dz); m.rotation.z = tilt; return m; };
  // 위가 넓은 그릴 두 칸과 가운데 동그란 농장 표지 자리
  add(slab([[-.47,.745],[.47,.745],[.53,.985],[.44,1.035],[-.44,1.035],[-.53,.985]], .09, .018), steelDark, 0, 0, z + .03);
  add(slab([[-.44,.768],[.44,.768],[.495,.975],[.42,1.012],[-.42,1.012],[-.495,.975]], .06), trim, 0, 0, z - .018);
  for (const y of [.82, .87, .92, .97]) plate(.86, .011, .02, .004, grilleInsert, 0, y, -.058);
  plate(.92, .04, .035, .014, steelDark, 0, .893, -.068);
  const ring = add(new THREE.CylinderGeometry(.118, .118, .03, 32), steelDark, 0, .893, z - .084); ring.rotation.x = Math.PI / 2;
  for (const s of sides) {
    // 가늘고 치켜 올라간 전조등
    add(slab([[s*.47,.90],[s*.70,.93],[s*.715,1.035],[s*.55,1.015]], .09, .014), trim, 0, 0, z + .062);
    plate(.075, .062, .04, .018, head, s*.575, .957, -.002); plate(.05, .056, .04, .016, head, s*.655, .972, .004);
    tube(add, ice, [[s*.50,.915,z-.004],[s*.60,.916,z-.002],[s*.70,.94,z+.004]], .009);
    // 옆으로 벌어진 공기 흡입구와 아래 보호판
    add(slab([[s*.43,.575],[s*.68,.60],[s*.71,.80],[s*.50,.775]], .07, .016), trim, 0, 0, z + .035);
    for (const y of [.64,.69,.74]) plate(.19, .012, .02, .004, grilleInsert, s*.585, y, -.018, s*.06);
    tube(add, steelDark, [[s*.42,.565,z-.012],[s*.70,.585,z-.004],[s*.735,.81,z+.012],[s*.52,.79,z-.008]], .014);
    add(slab([[s*.30,.45],[s*.62,.50],[s*.70,.565],[s*.36,.545]], .11, .014), steelDark, 0, 0, z - .01);
    plate(.075, .02, .03, .007, amber, s*.705, .865, .19);
    // 앞 흙받이 위의 노란 옆등
    add(box(.02, .024, .11, .008), amber, s*.838, .93, -.95);
  }
  plate(1.44, .13, .15, .035, paint, 0, .60, .05); plate(.80, .14, .13, .03, trim, 0, .545, -.012);
  // 견인 윈치: 감긴 쇠줄과 노란 갈고리
  for (const s of sides) plate(.05, .15, .12, .014, steelDark, s*.18, .56, -.085);
  const drum = add(new THREE.CylinderGeometry(.045, .045, .33, 20), nickel, 0, .575, z - .09); drum.rotation.z = Math.PI / 2;
  const coils = Array.from({ length: 13 }, (_, i) => new THREE.TorusGeometry(.048, .007, 5, 14).rotateY(Math.PI / 2).translate(-.12 + i * .02, 0, 0)); add(mergeGeometries(coils), steelDark, 0, .575, z - .09);
  plate(.16, .045, .03, .01, trim, 0, .50, -.145);
  tube(add, honey, [[.012,.505,z-.165],[.012,.455,z-.17],[.045,.425,z-.17],[.02,.39,z-.17],[-.028,.405,z-.17],[-.026,.43,z-.17]], .012);
}

function sixRear(add, box, tail, y, wall, gate) {
  const top = y + wall;
  // 짐칸 끝과 뒷문 사이의 넓은 뚜껑, 뒤로 살짝 들린 날개
  add(box(1.30, .05, SIX_TAIL + .02, .016), trim, 0, top - .035, gate - SIX_TAIL / 2 - .01);
  for (const x of [-.4, 0, .4]) add(box(.24, .012, SIX_TAIL - .14, .005), steelDark, x, top - .006, gate - SIX_TAIL / 2 - .01);
  add(box(1.44, .034, .13, .013), steelDark, 0, top + .012, gate + .035).rotation.x = -.2;
  for (const s of sides) {
    // 세로 후미등과 그 안쪽의 노란 삼각 판
    add(box(.115, .30, .06, .024), trim, s*.655, top - .22, gate + .02); add(box(.07, .13, .04, .014), tail, s*.66, top - .155, gate + .046); add(box(.07, .06, .04, .012), ivory, s*.66, top - .262, gate + .046); add(box(.07, .035, .04, .01), amber, s*.66, top - .32, gate + .046);
    add(slab([[s*.575, top - .37],[s*.575, top - .10],[s*.45, top - .37]], .02, .004), honey, 0, 0, gate + .042);
    // 네모난 배기구 두 쌍
    for (const x of [.44, .60]) { add(box(.13, .085, .10, .014), steelDark, s*x, .505, gate + .085); add(box(.095, .052, .02, .008), trim, s*x, .505, gate + .137); }
  }
  add(box(1.50, .13, .13, .03), trim, 0, .58, gate + .035); add(box(.62, .05, .16, .014), steelDark, 0, .50, gate + .06);
}

function sixExtras(ctx, style, gate) {
  const { add, box, y, wall, hw, z, hl } = ctx, { crown } = style, top = y + wall;
  // 보닛의 공기 흡입구
  add(loft([[-.76,.001,1.12,1.121,2],[-.86,.21,1.09,1.18,5],[-1.12,.235,1.09,1.195,6],[-1.21,.20,1.09,1.155,5],[-1.24,.001,1.10,1.101,2]], true, 5, 40), trim);
  for (const s of sides) { add(box(.15, .05, .03, .012), grilleInsert, s*.105, 1.137, -1.212); add(box(.022, .02, .44, .007), steelDark, s*.36, hoodAt(style), -.99); }
  // 지붕 경광등: 주황, 연두, 주황
  add(box(1.0, .055, .20, .022), trim, 0, crown + .018, -.16);
  add(box(.98, .05, .10, .02), steelDark, 0, crown + .055, -.15);
  for (const s of sides) for (const x of [.255, .335, .415]) add(box(.066, .034, .025, .007), amber, s*x, crown + .054, -.208);
  for (const x of [-.15, -.05, .05, .15]) add(box(.086, .034, .025, .007), lime, x, crown + .054, -.208);
  // 지붕 뒤 날개와, 짐칸까지 흘러내리는 삼각 버팀 (가운데를 뚫었다)
  add(box(1.26, .035, .24, .014), steelDark, 0, crown - .03, .50).rotation.x = .07;
  const sail = new THREE.Shape([[.46, top - .02],[.40, crown - .06],[.60, crown - .05],[1.36, top + .015],[1.36, top - .02]].map(p => new THREE.Vector2(...p)));
  sail.holes.push(new THREE.Path([[.57, top + .06],[.56, crown - .17],[.70, crown - .20],[.80, top + .06]].map(p => new THREE.Vector2(...p))), new THREE.Path([[.87, top + .055],[.79, crown - .27],[1.10, top + .055]].map(p => new THREE.Vector2(...p))));
  for (const s of sides) {
    add(new THREE.ExtrudeGeometry(sail, { depth: .05, bevelSize: .009, bevelThickness: .008, bevelSegments: 2 }).translate(0, 0, -.025).rotateY(-Math.PI / 2), trim, s*.632, 0, 0);
    // 노란 짐칸 안쪽 벽과 위쪽 난간
    add(box(.022, wall - .07, hl * 2, .008), honey, s*(hw - .004), y + wall / 2 - .02, z);
    add(box(.075, .03, 1.38, .011), steelDark, s*.665, top + .012, 1.36);
    // 짐칸 옆 덧판, 옆 발판, 발판 아래 줄등
    add(slab([[1.02,.985],[1.52,.985],[1.45,1.055],[1.09,1.055]], .02, .006).rotateY(-Math.PI / 2), steelDark, s*.748, 0, 0);
    add(box(.13, .055, 1.0, .02), trim, s*.765, .40, -.055); add(box(.02, .018, .92, .006), steelDark, s*.832, .415, -.055);
  }
  add(box(hw * 2, wall - .07, .022, .008), honey, 0, y + wall / 2 - .02, z + hl + .002); add(box(hw * 2, wall - .03, .022, .008), honey, 0, y + wall / 2 - .02, z - hl - .004);
}
const hoodAt = style => style.hood + .004;

function flourishes(ctx, style, gate) {
  const { add, box, body, y, wall } = ctx;
  const { kind, crown, metal } = style;
  if (kind === 'monster') return monsterExtras(ctx, crown);
  if (kind === 'six') return sixExtras(ctx, style, gate);
  if (kind === 'trail') {
    tube(add, trim, [[-.674,y+wall-.02,.56],[-.669,1.592,.555],[-.55,1.679,.555],
      [.55,1.679,.555],[.669,1.592,.555],[.674,y+wall-.02,.56]], .026);
    for (const s of sides) tube(add, metal, [[s*.666,1.565,.555],[s*.679,1.38,.74],[s*.68,y+wall-.015,1.03]], .022);
  }
  if (kind === 'prism') {
    const sail = new THREE.Shape();
    sail.moveTo(.485,y+wall-.03);
    sail.lineTo(.485,1.583);
    sail.lineTo(gate-.013,y+wall+.012);
    sail.closePath();
    for (const s of sides) {
      const panel = new THREE.ExtrudeGeometry(sail,{ depth:.086, bevelEnabled:true, bevelSegments:2,
        bevelSize:.013, bevelThickness:.009 }).translate(0,0,-.043).rotateY(-Math.PI/2);
      add(panel,body,s*.668,0,0);
      // 삼각 날개 양면의 검은 판과 빗살, 위쪽 모서리를 따라 흐르는 빛줄
      const rise = z => 1.583 - .380 * (z - .485), low = y + wall + .055;
      add(slab([[.55,low],[.55,rise(.55)-.075],[1.42,rise(1.42)-.075],[1.44,low]],.106,.005).rotateY(-Math.PI/2),trim,s*.668,0,0);
      for (const z of [.68,.82,.96,1.10,1.24]) add(slab([[z,low+.012],[z+.028,low+.012],[z-.045,rise(z)-.10],[z-.073,rise(z)-.09]],.122,.003).rotateY(-Math.PI/2),steelDark,s*.668,0,0);
      add(slab([[.475,rise(.475)+.006],[1.70,rise(1.70)+.006],[1.70,rise(1.70)+.022],[.475,rise(.475)+.022]],.104,.004).rotateY(-Math.PI/2),trim,s*.668,0,0); // 햇빛에 윗면이 번쩍이지 않게 덮는 검은 띠
      tube(add,glowLine,[[s*.668,rise(.53)+.026,.53],[s*.668,rise(1.1)+.026,1.1],[s*.668,rise(1.64)+.026,1.64]],.0085);
      // 짐칸 안벽과 옆면 빗금 구멍
      add(box(.02,wall-.05,ctx.hl*2,.006),trim,s*(ctx.hw-.004),y+wall/2-.01,ctx.z);
      for (const z of [1.53,1.58,1.63]) add(slab([[z,.86],[z+.022,.86],[z-.013,.98],[z-.035,.98]],.02,.003).rotateY(-Math.PI/2),trim,s*.742,0,0);
    }
  }
  if (kind === 'prism') {
    add(box(ctx.hw*2,wall-.05,.02,.006),trim,0,y+wall/2-.01,ctx.z+ctx.hl+.002); add(box(ctx.hw*2,wall-.05,.02,.006),trim,0,y+wall/2-.01,ctx.z-ctx.hl-.004);
    // 뒷창 위를 가로지르는 바와 보조 제동등
    add(box(1.26,.062,.042,.014),trim,0,1.52,.535); add(box(.62,.018,.014,.005),ctx.tail,0,1.52,.558);
  }
  if (kind === 'bigboy') {
    for (const x of [-.22, 0, .22]) bulb(add, amber, x, crown-.034, -.198, .042, .029, .038);
    for (const s of sides) add(box(.153,.055,.72,.025),nickel,s*.756,.461,.01);
  }
  if (kind === 'hiker') {
    const rackY = crown + .055;
    const rail = [[-.51,rackY,-.24],[-.56,rackY,-.16],[-.56,rackY,.33],[-.47,rackY,.43],
      [.47,rackY,.43],[.56,rackY,.33],[.56,rackY,-.16],[.51,rackY,-.24],[-.51,rackY,-.24]];
    tube(add, trim, rail, .022);
    for (const rz of [-.12,.14,.35]) {
      tube(add, nickel, [[-.545,rackY,rz],[0,rackY,rz],[.545,rackY,rz]], .015);
      for (const s of sides) bulb(add, trim, s*.49, crown-.02, rz, .033, .08, .033);
    }
    for (const s of sides) {
      tube(add, trim, [[s*.700,.500,-.38],[s*.787,.443,-.24],
        [s*.788,.443,.28],[s*.700,.500,.42]], .022);
      bulb(add, nickel, s*.69, .542, gate + .073, .093, .025, .017);
    }
  }
  if (kind === 'porter') {
    add(box(1.36,wall+.07,.05,.015),body,0,y+wall/2-.035,.55-CUT); // 짐칸 앞벽
    const band = new THREE.MeshPhysicalMaterial({ color: body.color.getHSL({}).s < .3 ? 0x2f7a3a : 0xf4f6f4, roughness: .4, clearcoat: .6 }); // 흰 차에는 농장 초록, 색칠한 차에는 흰 띠
    // 뒷창 보호 창살: 세로 살 여섯 개와 위 가로대
    const guardZ = .575-CUT, guardTop = style.crown-.13;
    for (const x of [-.6,-.36,-.12,.12,.36,.6]) tube(add, trim, [[x,y+wall-.02,guardZ],[x,guardTop,guardZ]], .014);
    tube(add, trim, [[-.6,guardTop,guardZ],[0,guardTop,guardZ],[.6,guardTop,guardZ]], .022);
    add(box(1.3,.04,CUT+.04,.008),trim,0,y-.05,.55-CUT/2);
    for (const s of sides) {
      add(box(.103,.236,1.183+CUT,.027),body,s*.693,y+wall-.125,1.108-CUT/2);
      // 옆판: 굵고 가는 두 줄 띠, 양 끝 걸쇠, 아래 경첩
      add(box(.012,.050,1.60,.004),band,s*.746,y+wall-.105,.80); add(box(.012,.014,1.60,.004),band,s*.746,y+wall-.152,.80);
      for (const depth of [-.055,1.645]) add(box(.028,.13,.05,.010),trim,s*.750,y+wall-.125,depth);
      for (const depth of [.16,.58,1.00,1.42]) add(box(.028,.075,.065,.010),trim,s*.748,y+wall-.243,depth);
      add(box(.10,.06,.03,.010),trim,s*.655,y+wall-.115,gate+.045); // 뒷문 걸쇠
    }
    // 뒷문에도 같은 띠를 이어 두른다
    add(box(1.17,.050,.012,.004),band,0,y+wall-.115,gate+.040); add(box(1.17,.014,.012,.004),band,0,y+wall-.162,gate+.040);
  }
}

function build(ctx, style) {
  // 움직이지 않는 부품을 재질별로 합쳐 드로우 콜을 줄인다.
  const parts = [];
  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    part.castShadow = true;
    parts.push(part);
    return part;
  };
  const assembly = { ...ctx, add };
  const paint = ctx.body;
  if (style.kind === 'prism') {
    paint.metalness = .56;
    paint.roughness = .56;
    paint.clearcoat = .20;
  }
  if (style.kind === 'six') { paint.metalness = .35; paint.roughness = .3; }
  const darkArch = style.kind === 'six' || style.kind === 'hiker' || style.kind === 'prism';
  const archPaint = (darkArch ? trim : paint).clone();
  archPaint.side = THREE.DoubleSide;
  if (!darkArch) {
    archPaint.onBeforeCompile = paint.onBeforeCompile;
    archPaint.customProgramCacheKey = paint.customProgramCacheKey;
  }
  if (style.kind === 'tractor') tractorBody(assembly, cabin);
  else {
    const gate = coach(assembly, style, paint, archPaint);
    cabin(assembly, style, style.kind === 'trail' ? ivory : style.kind === 'prism' ? silverPaint : paint);
    face(assembly, style, paint);
    rear(assembly, style, gate);
    flourishes(assembly, style, gate);
  }
  const batches = new Map();
  for (const part of parts) {
    const key = part.material.id + ':' + part.castShadow;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(part);
  }
  for (const batch of batches.values()) {
    const [first] = batch;
    const geometries = batch.map(part => {
      part.updateMatrix();
      const geometry = part.geometry.applyMatrix4(part.matrix);
      geometry.deleteAttribute('uv');
      if (!geometry.index) geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i));
      return geometry;
    });
    const geometry = geometries.length === 1 ? geometries[0] : mergeGeometries(geometries);
    ctx.add(geometry, first.material).castShadow = first.castShadow;
  }
}

export const NEW_BODIES = {
  trail: ctx => build(ctx, { kind: 'trail', nose: -1.495, jaw: 1.052, hood: 1.076, breadth: .61, front: -.523, rake: .110,
    crown: 1.683, width: .655, sill: 1.055, squareness: 8.7, shape: .41, inner: .480, metal: nickel }),
  prism: ctx => build(ctx, { kind: 'prism', nose: -1.528, jaw: .957, hood: 1.101, breadth: .685, front: -.855, rake: .791,
    crown: 1.798, width: .695, sill: 1.086, squareness: 8, shape: .40, inner: .552, metal: nickel }),
  bigboy: ctx => build(ctx, { kind: 'bigboy', nose: -1.542, jaw: 1.221, hood: 1.244, breadth: .719, front: -.608, rake: .245,
    crown: 1.766, width: .685, sill: 1.130, squareness: 8.2, shape: .44, inner: .495, metal: nickel }),
  hiker: ctx => build(ctx, { kind: 'hiker', nose: -1.527, jaw: 1.134, hood: 1.174, breadth: .73, front: -.613, rake: .185,
    crown: 1.789, width: .695, sill: 1.104, squareness: 8.5, shape: .24, inner: .545, metal: nickel }),
  porter: ctx => build(ctx, { kind: 'porter', nose: -1.355, jaw: 1.066, hood: 1.111, breadth: .738, front: -1.338, rake: .37,
    crown: 1.888, width: .72, sill: 1.055, squareness: 8.2, shape: .69, inner: .524, metal: trim }),
  six: ctx => build(ctx, { kind: 'six', nose: -1.56, jaw: 1.075, hood: 1.135, breadth: .74, front: -.70, rake: .36,
    crown: 1.745, width: .70, sill: 1.098, squareness: 7.6, shape: .24, inner: .545, metal: steelDark, axles: SIX_AXLES, tail: SIX_TAIL }),
  tractor: ctx => build(ctx, { kind: 'tractor' }),
  monster: ctx => build(ctx, { kind: 'monster', nose: -1.52, jaw: 1.09, hood: 1.135, breadth: .735, front: -.66, rake: .34,
    crown: 1.66, width: .69, sill: 1.098, squareness: 6.4, metal: nickel, axles: MONSTER_AXLES, tail: MONSTER_TAIL }),
};

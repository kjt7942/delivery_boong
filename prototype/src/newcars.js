import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loft } from './loft.js';

const sides = [-1, 1];
const trim = new THREE.MeshPhysicalMaterial({ color: 0x303840, roughness: 0.28, metalness: 0.28, clearcoat: 1 });
const nickel = new THREE.MeshPhysicalMaterial({ color: 0xcdd9dc, roughness: 0.22, metalness: 0.62, clearcoat: 1 });
const brass = new THREE.MeshPhysicalMaterial({ color: 0xf6be62, roughness: 0.23, metalness: 0.62, clearcoat: 1 });
const ice = new THREE.MeshStandardMaterial({ color: 0xf0ffff, emissive: 0xb6f3ff, emissiveIntensity: 1.1, roughness: 0.2 });
const amber = new THREE.MeshStandardMaterial({ color: 0xffbb55, emissive: 0xff880e, emissiveIntensity: 0.55 });
const ivory = new THREE.MeshPhysicalMaterial({ color: 0xf0dfbb, roughness: 0.29, clearcoat: 1 });
const silverPaint = new THREE.MeshPhysicalMaterial({ color: 0xb6c6d4, metalness: 0.53, roughness: 0.53 });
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

const wheelOpenings = `
  if (abs(panelPoint.x) > .43) {
    vec2 p = panelPoint.yz - vec2(.39, -.95);
    vec2 q = panelPoint.yz - vec2(.39, .98);
    if (dot(p,p) < .441*.441 || dot(q,q) < .441*.441) discard;
  }
`;

function bulb(add, mat, x, y, z, rx, ry, rz) {
  const mesh = add(new THREE.SphereGeometry(1, 24, 14), mat, x, y, z);
  mesh.scale.set(rx, ry, rz);
  return mesh;
}

function tube(add, mat, points, radius) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  return add(new THREE.TubeGeometry(curve, 24, radius, 10), mat);
}

const CUT = .16;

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
  if (style.kind === 'porter') for (const row of rows.slice(0, -1)) row[3] -= CUT;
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
  const shader = `
    vec3 p = panelPoint;
    float rise = clamp((p.y-${sill.toFixed(3)}) / ${(crown - sill).toFixed(3)}, 0., 1.);
    float sideFront = mix(${(front + .125).toFixed(3)}, ${(roofFront + .145).toFixed(3)}, rise);
    float height = p.y - ${centerY.toFixed(3)};
    float wind = panelRound(vec2(p.x, height), vec2(${(width - (porter ? .19 : .15)).toFixed(3)}-rise*.067,${halfY.toFixed(3)}), .077);
    float back = panelRound(vec2(p.x, height+.018), vec2(${(width - .225).toFixed(3)},${(halfY - .035).toFixed(3)}), .065);
    float side = panelRound(vec2(p.z-(sideFront+${sideRear})*.5, height+.005),
      vec2((${sideRear}-sideFront)*.5,${(halfY - .016).toFixed(3)}), .065);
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
function fender(side, axle, shape, innerX) {
  const positions = [], indices = [], arcs = 32, rings = 12;
  for (let i = 0; i <= arcs; i++) {
    const angle = -.12 + i / arcs * (Math.PI + .24);
    const s = Math.sin(angle), c = Math.cos(angle);
    for (let j = 0; j <= rings; j++) {
      const phase = j / rings * Math.PI;
      const bulge = Math.sin(phase) ** .8;
      const x = THREE.MathUtils.lerp(.846, innerX, (1 - Math.cos(phase)) / 2);
      const round = v => Math.sign(v) * Math.min(1, Math.abs(v) ** shape * (shape < .5 ? 1.16 : 1));
      positions.push(side * x, .39 + .444 * s + .111 * bulge * round(s),
        axle - .445 * c - .079 * bulge * round(c));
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
  const gate = z + hl + .07;
  const shell = cutPaint(paint, wheelOpenings);
  const hard = style.kind !== 'porter';
  const cut = style.kind === 'porter' ? CUT : 0; // 캐빈이 짧아진 만큼 짐칸을 앞으로 늘린다
  const lower = loft([
    [nose + .09, .001, .72, .721, 2],
    [nose + .12, .49, .55, jaw - .04, 4.4],
    [nose + .17, breadth - .048, .47, jaw, hard ? 10 : 5.4],
    [nose + .39, breadth, .45, hood - .015, hard ? 10 : 5.8],
    [Math.max(nose + .46, front + .025), .726, .46, hood, 7.2],
    [.02, .741, .46, 1.115, 10],
    [.29 - cut, .738, .46, 1.115, 9.5],
    [.485 - cut, .674, .5, 1.08, 5.6],
    [.52 - cut, .001, .77, .771, 2],
  ], true, 6, 72);
  add(lower, shell);
  // 평평한 문 배지 자리와 바깥의 좁은 문틈.
  for (const s of sides) {
    const seal = box(.014, .389, .451, .044);
    add(seal, trim, s * .732, .88, -.045);
    add(box(.018, .377, .438, .043), paint, s * .734, .88, -.045);
    bulb(add, style.metal, s * .749, 1.013, .144, .014, .017, .064);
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
    for (const axle of [-.95,.98]) {
      if (style.kind === 'trail' || style.kind === 'hiker' || style.kind === 'prism') {
        const thick = style.kind === 'hiker' ? .213 : .161;
        add(cladding(axle,thick),archPaint,s*(.833-thick/2),0,0);
      } else {
        add(fender(s, axle, shape, axle < 0 ? style.inner : .574), archPaint);
      }
    }
    tube(add, style.metal, [[s*.698, top-.025, .61 - cut], [s*.726, top-.018, .76 - cut], [s*.735, top-.018, 1.38], [s*.708, top-.025, gate-.017]], .013);
    const mirrorZ = style.front + .085;
    const porter = style.kind === 'porter';
    tube(add, porter ? trim : style.metal, [[s*.619, 1.139, mirrorZ+.10], [s*.743, 1.187, mirrorZ+.018], [s*.782, porter ? 1.382 : 1.221, mirrorZ-.008]], .016);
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
    plate(1.39,.319,.175,.065,paint,0,.963,z+.068);
    plate(1.34,.205,.116,.035,trim,0,.760,z+.036);
    for (const s of sides) {
      plate(.338,.137,.056,.037,head,s*.469,.772,z-.029);
      plate(.064,.114,.061,.022,amber,s*.600,.772,z-.032);
    }
    plate(.51,.027,.035,.009,grilleInsert,0,.766,z-.031);
    plate(1.45,.130,.16,.043,paint,0,.580,z+.025);
    plate(1.33,.043,.084,.018,brass,0,.564,z-.067);
  }
}

function rear(ctx, style, gate) {
  const { add, box, tail, y, wall } = ctx;
  const { kind, metal } = style;
  if (kind === 'prism') {
    add(box(1.43,.075,.07,.02),trim,0,y+wall-.095,gate+.023);
    add(box(1.39,.023,.026,.009),tail,0,y+wall-.095,gate+.060);
    add(box(1.47,.109,.154,.023),trim,0,.512,gate+.057);
    return;
  }
  if (kind === 'porter') {
    // 가로로 긴 주황 후미등: 바깥은 빨강, 가운데 주황, 안쪽 흰 후진등
    for (const s of sides) {
      add(box(.356,.13,.05,.03),trim,s*.52,.68,gate+.034);
      for (const [x,w,mat] of [[.645,.072,tail],[.53,.14,amber],[.405,.076,ivory]]) add(box(w,.092,.03,.012),mat,s*x,.68,gate+.062);
    }
  }
  const height = y + wall - .155;
  for (const s of kind === 'porter' ? [] : sides) {
    const wide = .07;
    const tall = kind === 'bigboy' || kind === 'hiker' ? .14 : .088;
    bulb(add, trim, s * .632, height, gate + .018, wide + .025, tall + .02, .058);
    bulb(add, tail, s * .63, height + .017, gate + .055, wide, tall * .73, .036);
    bulb(add, ice, s * .63, height - tall * .66, gate + .05, wide * .61, .018, .028);
  }
  tube(add, kind === 'hiker' ? trim : metal, [[-.757,.55,gate-.05],[-.61,.508,gate+.053],
    [0,.501,gate+.075],[.61,.508,gate+.053],[.757,.55,gate-.05]], .052);
}

function flourishes(ctx, style, gate) {
  const { add, box, body, y, wall } = ctx;
  const { kind, crown, metal } = style;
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
    }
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
      tube(add, trim, [[s*.725,.462,-.38],[s*.787,.443,-.24],
        [s*.788,.443,.28],[s*.721,.462,.42]], .022);
      bulb(add, nickel, s*.69, .542, gate + .073, .093, .025, .017);
    }
  }
  if (kind === 'porter') {
    add(box(1.36,wall+.07,.05,.015),body,0,y+wall/2-.035,.55-CUT); // 짐칸 앞벽
    // 뒷창 보호 창살: 세로 살 여섯 개와 위 가로대
    const guardZ = .575-CUT, guardTop = style.crown-.13;
    for (const x of [-.6,-.36,-.12,.12,.36,.6]) tube(add, ivory, [[x,y+wall-.02,guardZ],[x,guardTop,guardZ]], .014);
    tube(add, ivory, [[-.6,guardTop,guardZ],[0,guardTop,guardZ],[.6,guardTop,guardZ]], .022);
    add(box(1.3,.04,CUT+.04,.008),trim,0,y-.05,.55-CUT/2);
    for (const s of sides) {
      add(box(.103,.236,1.183+CUT,.027),body,s*.693,y+wall-.125,1.108-CUT/2);
      for (const depth of [.68-CUT,.68,.865,1.05,1.235,1.42,1.605]) {
        add(box(.013,.158,.029,.006),ivory,s*.745,y+wall-.129,depth);
      }
      for (const depth of [.605-CUT,1.619]) add(box(.025,.095,.045,.009),brass,s*.751,y+wall-.144,depth);
      bulb(add, metal, s*.5, y+wall-.115, gate+.036, .029, .055, .014);
    }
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
  const darkArch = style.kind === 'hiker' || style.kind === 'prism';
  const archPaint = (darkArch ? trim : paint).clone();
  archPaint.side = THREE.DoubleSide;
  if (!darkArch) {
    archPaint.onBeforeCompile = paint.onBeforeCompile;
    archPaint.customProgramCacheKey = paint.customProgramCacheKey;
  }
  const gate = coach(assembly, style, paint, archPaint);
  cabin(assembly, style, style.kind === 'trail' ? ivory : style.kind === 'prism' ? silverPaint : paint);
  face(assembly, style, paint);
  rear(assembly, style, gate);
  flourishes(assembly, style, gate);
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
    crown: 1.888, width: .72, sill: 1.055, squareness: 8.2, shape: .69, inner: .524, metal: brass }),
};

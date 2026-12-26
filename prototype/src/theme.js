// 스테이지별 빛. cloud: 구름 양, hill: 먼 언덕 색, star: 별과 달
export const THEMES = {
  dawn: { fog: 0xe0cfa8, fogD: 0.0082, sun: 0xffc88e, sunI: 6.6, dir: [-0.55, 0.42, -1], skyTop: [0.24, 0.47, 0.82], hemi: [0xb4caec, 0x6b4a2c, 0.95], env: 0.5, exposure: 1.1, cloud: 0.55, hill: 0x7f9a62 },
  // 1코스 새벽: 참고 렌더(tools/look)에 맞춘 빛. 그늘은 깊게, 노란 막은 걷는다. STAGE.mood로 고른다
  // glow: 해무리, ray: 빛줄기, thru: 잎을 뚫고 나오는 햇빛(그늘에서는 꺼진다)
  // soft: 멀리(150cm 너머)를 흐리는 세기. 값은 화면 너비에 대한 번짐 반지름
  clearDawn: { fog: 0xd6cbbb, fogD: 0.006, sun: 0xffcb94, sunI: 9, dir: [-0.55, 0.42, -1], skyTop: [0.3, 0.46, 0.7], hemi: [0xbcc4cf, 0x6a4a32, 0.95], env: 0.36, exposure: 1.12, cloud: 0.5, hill: 0x6f7f5e, glow: 0.45, ray: 0.3, thru: 1, sat: 1.04, soft: 0.005 },
  dusk: { fog: 0xd99a72, fogD: 0.0078, sun: 0xffa45e, sunI: 6, dir: [0.5, 0.3, -1], skyTop: [0.24, 0.24, 0.46], hemi: [0x9a94d0, 0x74452c, 1.3], env: 0.42, exposure: 1.04, cloud: 0.6, hill: 0x8a5a48 },
  // 2코스 해 질 녘: 주황 막을 걷고 낮은 햇빛과 보랏빛 그늘을 나눈다
  clearDusk: { fog: 0xcaa48c, fogD: 0.0056, sun: 0xffa562, sunI: 8.8, dir: [0.5, 0.3, -1], skyTop: [0.26, 0.29, 0.5], hemi: [0xa8a6cc, 0x6a4634, 1.0], env: 0.34, exposure: 1.12, cloud: 0.6, hill: 0x7d5f56, glow: 0.5, ray: 0.34, thru: 1, sat: 1.04, soft: 0.005 },
  night: { fog: 0x2b3a5c, fogD: 0.0088, sun: 0xa9c4ff, sunI: 3.2, dir: [-0.35, 0.5, -1], skyTop: [0.015, 0.025, 0.08], hemi: [0x6c86c8, 0x24201c, 1.25], env: 0.22, exposure: 1.1, air: 0xd8ff6a, cloud: 0.3, hill: 0x16233c, star: true },
  // 3코스 달밤: 짙은 남빛 그늘에 찬 달빛, 전조등과 반딧불만 따뜻하다. beam: 전조등 세기
  clearNight: { fog: 0x1c2a40, fogD: 0.0072, sun: 0xa8c2f4, sunI: 3.5, dir: [-0.35, 0.5, -1], skyTop: [0.010, 0.021, 0.052], hemi: [0x6480b4, 0x1f1d20, 1.0], env: 0.15, exposure: 1.2, air: 0xc8ff5a, cloud: 0.4, hill: 0x121d33, star: true, glow: 0.35, ray: 0.14, thru: 0.7, sat: 0.9, soft: 0.005, beam: 24 },
  rain: { fog: 0x7f909b, fogD: 0.0115, sun: 0xc9d8e6, sunI: 2.4, dir: [-0.3, 0.6, -1], skyTop: [0.14, 0.18, 0.23], hemi: [0xa9bccd, 0x3a342c, 1.15], env: 0.4, exposure: 1.1, hill: 0x4c6158, cloud: 1, rain: true },
  // 4코스 빗속: 해를 구름에 가려 그늘을 풀고, 젖은 것들이 회색 하늘을 비춘다
  clearRain: { fog: 0x74838a, fogD: 0.0105, sun: 0xd3dde2, sunI: 1.7, dir: [-0.3, 0.75, -0.8], skyTop: [0.15, 0.185, 0.215], hemi: [0xb4c4cc, 0x4a4234, 1.6], env: 0.85, exposure: 1.12, hill: 0x47564f, cloud: 1, rain: true, glow: 0.25, thru: 0.8, sat: 0.98, soft: 0.005 },
  storm: { fog: 0x3f3d55, fogD: 0.011, sun: 0xb9a8d8, sunI: 2.6, dir: [0.4, 0.45, -1], skyTop: [0.03, 0.03, 0.07], hemi: [0x7f78a8, 0x2c221c, 1.4], env: 0.26, exposure: 1.16, hill: 0x25263a, cloud: 1, rain: true },
  // 5코스 폭풍우: 먹구름 아래 짙은 청회색, 전조등과 번개만 밝다. bolt: 번개, gale: 풀이 눕는 세기
  clearStorm: { fog: 0x414b54, fogD: 0.0105, sun: 0xb8c6da, sunI: 3.0, dir: [0.4, 0.6, -0.9], skyTop: [0.030, 0.038, 0.052], hemi: [0x8a9ab0, 0x40362a, 1.9], env: 1.15, exposure: 1.34, hill: 0x252d32, cloud: 1, rain: true, glow: 0.2, thru: 0.8, sat: 0.96, soft: 0.005, beam: 14, bolt: true, gale: 2.4 },
  // 11코스 별빛: 달은 가늘고 하늘이 더 맑아 은하수가 보인다
  starNight: { fog: 0x1a2944, fogD: 0.0062, sun: 0xa4bef2, sunI: 3.1, dir: [-0.62, 0.5, -0.8], skyTop: [0.006, 0.014, 0.042], hemi: [0x6a88c0, 0x201e24, 1.05], env: 0.17, exposure: 1.24, air: 0xc8ff5a, cloud: 0.12, hill: 0x0f1a30, star: true, galaxy: true, glow: 0.3, ray: 0.12, thru: 0.7, sat: 0.95, soft: 0.005, beam: 24 },
  meadow: { fog: 0xcfe3e6, fogD: 0.006, sun: 0xfff0c8, sunI: 6, dir: [-0.5, 0.85, -0.7], skyTop: [0.1, 0.36, 0.85], hemi: [0xbfe0ff, 0x6f6a34, 1.25], env: 0.55, exposure: 1.02, cloud: 0.62, hill: 0x5f9a52 },
  // 6코스 비 갠 뒤: 씻긴 하늘에 맑은 햇살, 잎마다 물방울이 맺히고 웅덩이가 파란 하늘을 비춘다. dew: 비는 그쳤지만 아직 젖어 있다
  clearMeadow: { fog: 0xbccdd2, fogD: 0.0054, sun: 0xffeccb, sunI: 8.4, dir: [-0.55, 0.62, -0.85], skyTop: [0.13, 0.33, 0.7], hemi: [0xbcd2ea, 0x5e5236, 1.0], env: 0.5, exposure: 1.06, cloud: 0.55, hill: 0x5c7c50, dew: true, glow: 0.4, ray: 0.34, thru: 1, sat: 1.03, soft: 0.005 },
  // 한여름 한낮: 짙푸른 하늘과 흰 구름, 높은 해. 마른 흙길과 짙은 풀빛 (10코스부터)
  clearHill: { fog: 0xc3d5dc, fogD: 0.0048, sun: 0xffe6b8, sunI: 9.2, dir: [0.68, 0.5, -0.72], skyTop: [0.09, 0.29, 0.68], hemi: [0xbad0ee, 0x665a34, 1.0], env: 0.46, exposure: 1.06, cloud: 0.42, hill: 0x6d8f4e, heap: true, glow: 0.42, ray: 0.34, thru: 1, sat: 1.05, soft: 0.005 }, // 농장 문 앞: 볕 좋은 봄날 오전
  clearRise: { fog: 0xe4c2b4, fogD: 0.0066, sun: 0xffbd90, sunI: 9.4, dir: [-0.42, 0.36, -1], skyTop: [0.2, 0.38, 0.76], hemi: [0xbcc6ea, 0x6a4a3c, 1.0], env: 0.4, exposure: 1.1, cloud: 0.42, hill: 0x7c8a72, glow: 0.46, ray: 0.42, thru: 1, sat: 1.05, soft: 0.005 }, // 오리 가족: 분홍빛 물안개 낀 아침
  clearHarvest: { fog: 0xcfcfc2, fogD: 0.0052, sun: 0xffdca4, sunI: 9.4, dir: [-0.6, 0.6, -0.72], skyTop: [0.06, 0.23, 0.6], hemi: [0xb4c8ec, 0x74542e, 1.0], env: 0.44, exposure: 1.07, cloud: 0.5, hill: 0xa08248, autumn: true, dry: 0.85, glow: 0.4, ray: 0.34, thru: 1, sat: 1.06, soft: 0.005 }, // 통나무 골: 하늘 높은 가을 한낮
  clearBreeze: { fog: 0xb7d2d8, fogD: 0.0056, sun: 0xfff0cc, sunI: 8.8, dir: [0.6, 0.56, -0.8], skyTop: [0.08, 0.34, 0.66], hemi: [0xb8d8ea, 0x56583a, 1.05], env: 0.5, exposure: 1.05, cloud: 0.6, hill: 0x4f8060, glow: 0.4, ray: 0.36, thru: 1, sat: 1.04, soft: 0.005 }, // 새끼줄 다리: 물바람 부는 맑은 날
  clearMist: { fog: 0xc6d0d2, fogD: 0.0078, sun: 0xfff0d4, sunI: 8.6, dir: [0.4, 0.44, -1], skyTop: [0.2, 0.36, 0.58], hemi: [0xc2d2de, 0x55543e, 1.1], env: 0.46, exposure: 1.08, cloud: 0.7, hill: 0x67857c, glow: 0.5, ray: 0.42, thru: 1, sat: 1.02, soft: 0.005 }, // 안개 너머 농장: 은빛 아침 안개
  clearGlow: { fog: 0xcf9484, fogD: 0.006, sun: 0xff9350, sunI: 9.2, dir: [0.42, 0.26, -1], skyTop: [0.15, 0.18, 0.42], hemi: [0xa4a0d2, 0x66403a, 1.05], env: 0.34, exposure: 1.14, cloud: 0.78, hill: 0x6e4c5e, glow: 0.62, ray: 0.42, thru: 1, sat: 1.07, soft: 0.005, beam: 9 }, // 먼 배달: 전조등을 켜는 붉은 해넘이
  clearCrag: { fog: 0xb9cad4, fogD: 0.005, sun: 0xffe9c4, sunI: 9.4, dir: [-0.7, 0.5, -0.72], skyTop: [0.05, 0.22, 0.6], hemi: [0xaecaee, 0x6e6048, 1.0], env: 0.46, exposure: 1.06, cloud: 0.48, hill: 0x74836e, dry: 0.25, glow: 0.4, ray: 0.34, thru: 1, sat: 1.04, soft: 0.005 }, // 갈림길 바위골: 공기 맑은 산골 한낮
  clearTilth: { fog: 0xdccbb0, fogD: 0.0056, sun: 0xffd296, sunI: 9.6, dir: [-0.6, 0.4, -0.95], skyTop: [0.17, 0.36, 0.7], hemi: [0xb9cae6, 0x70502f, 1.0], env: 0.4, exposure: 1.1, cloud: 0.5, hill: 0x7d8c5c, glow: 0.44, ray: 0.38, thru: 1, sat: 1.05, soft: 0.005 }, // 요리조리 채소밭: 밭에 해가 막 든 아침
  clearKaki: { fog: 0xd9c4a8, fogD: 0.0054, sun: 0xffc27e, sunI: 9.6, dir: [0.6, 0.44, -0.9], skyTop: [0.07, 0.23, 0.58], hemi: [0xb0c4e8, 0x785030, 1.0], env: 0.4, exposure: 1.1, cloud: 0.4, hill: 0x9c7a48, autumn: true, kaki: true, dry: 0.7, glow: 0.42, ray: 0.36, thru: 1, sat: 1.07, soft: 0.005 }, // 홍시 감나무길: 하늘 새파란 늦가을 오후
  clearBow: { fog: 0x84939d, fogD: 0.0052, sun: 0xffdfae, sunI: 6.3, dir: [0.5, 0.44, 0.76], skyTop: [0.05, 0.075, 0.115], hemi: [0x9fb4c8, 0x5e5236, 1.25], env: 0.62, exposure: 1.08, cloud: 0.8, hill: 0x3f5650, dew: true, bow: true, glow: 0.3, ray: 0.2, thru: 1, sat: 1.05, soft: 0.005 }, // 비 갠 바위 고개: 물러가는 먹구름에 무지개가 뜬다
  clearMoon: { fog: 0x1f2a40, fogD: 0.0064, sun: 0xffe2b8, sunI: 3.3, dir: [-0.24, 0.25, -0.95], skyTop: [0.008, 0.016, 0.044], hemi: [0x6a86bc, 0x2a2422, 1.35], env: 0.16, exposure: 1.24, air: 0xc8ff5a, cloud: 0.42, hill: 0x121c30, star: true, moon: true, lantern: true, autumn: true, kaki: true, dry: 0.7, glow: 0.13, ray: 0.16, thru: 0.8, sat: 0.98, soft: 0.005, beam: 22 }, // 달밤의 감나무골: 큰 보름달과 청사초롱
  clearReap: { fog: 0xd8a076, fogD: 0.0056, sun: 0xffa55c, sunI: 9.6, dir: [0.48, 0.3, -1], skyTop: [0.18, 0.26, 0.55], hemi: [0xb0aed8, 0x7a4a30, 1.05], env: 0.36, exposure: 1.12, cloud: 0.66, hill: 0x8f6a4a, autumn: true, kaki: true, reap: true, dry: 0.95, glow: 0.52, ray: 0.42, thru: 1, sat: 1.06, soft: 0.005 }, // 가을걷이 큰길: 볏단 위로 넘어가는 금빛 해
  clearSummer: { fog: 0xb4cbdc, fogD: 0.005, sun: 0xfff0d6, sunI: 9, dir: [0.5, 0.78, -0.72], skyTop: [0.07, 0.25, 0.64], hemi: [0xb4cef0, 0x66573a, 1.0], env: 0.5, exposure: 1.04, cloud: 0.3, hill: 0x4c7444, heap: true, glow: 0.36, ray: 0.26, thru: 1, sat: 1.05, soft: 0.005 },
  autumn: { fog: 0xe8bd86, fogD: 0.0074, sun: 0xffc070, sunI: 6.2, dir: [0.55, 0.5, -0.9], skyTop: [0.22, 0.42, 0.72], hemi: [0xd8c8b8, 0x80502a, 1.2], env: 0.45, exposure: 1.05, cloud: 0.5, hill: 0xb0683a, autumn: true },
  // 7코스 가을 한낮: 높고 파란 하늘, 비스듬한 금빛 햇살, 바랜 풀과 은빛 억새
  clearAutumn: { fog: 0xd3c8b2, fogD: 0.0054, sun: 0xffc684, sunI: 9, dir: [0.55, 0.5, -0.9], skyTop: [0.1, 0.27, 0.6], hemi: [0xb6c6e2, 0x7a5430, 1.0], env: 0.4, exposure: 1.1, cloud: 0.42, hill: 0xa2764a, autumn: true, glow: 0.42, ray: 0.34, thru: 1, sat: 1.05, soft: 0.005 },
  // 13코스 단풍 골짜기: 늦은 오후의 붉은 햇살과 푸른 그늘, 새빨간 단풍. maple: 밤나무 대신 단풍나무
  clearMaple: { fog: 0xd6bcae, fogD: 0.0056, sun: 0xffb67a, sunI: 9.4, dir: [-0.62, 0.42, -0.85], skyTop: [0.12, 0.27, 0.58], hemi: [0xacc0e8, 0x7a4a34, 1.0], env: 0.4, exposure: 1.1, cloud: 0.4, hill: 0xa0563c, autumn: true, maple: true, dry: 0.75, glow: 0.42, ray: 0.38, thru: 1, sat: 1.07, soft: 0.005 },
  oak: { fog: 0xdcd3a0, fogD: 0.0072, sun: 0xffdc98, sunI: 6.4, dir: [-0.6, 0.62, -0.85], skyTop: [0.2, 0.46, 0.7], hemi: [0xdfe0c0, 0x7a5a2c, 1.3], env: 0.5, exposure: 1.06, cloud: 0.45, hill: 0x9a8f3c, autumn: true, oak: true },
  // 8코스 참나무 숲의 늦은 아침: 엷은 안개 사이로 빛줄기가 들고, 이끼와 풀은 아직 푸르다. dry: 풀과 땅이 바랜 정도
  clearOak: { fog: 0xc4c6aa, fogD: 0.0068, sun: 0xffdca2, sunI: 9, dir: [-0.6, 0.56, -0.85], skyTop: [0.16, 0.36, 0.6], hemi: [0xbccfc8, 0x64502c, 1.0], env: 0.42, exposure: 1.1, cloud: 0.45, hill: 0x74783e, autumn: true, oak: true, dry: 0.4, glow: 0.45, ray: 0.42, thru: 1, sat: 1.04, soft: 0.005 },
  // 14코스 대장정: 같은 참나무 숲의 늦은 오후. 꿀빛 햇살이 낮게 들고 그늘은 푸르다
  honeyOak: { fog: 0xd9c08c, fogD: 0.0066, sun: 0xffc164, sunI: 10, dir: [0.62, 0.36, -0.85], skyTop: [0.17, 0.33, 0.58], hemi: [0xb2c0d4, 0x6c4e24, 0.95], env: 0.4, exposure: 1.1, cloud: 0.5, hill: 0x8a7a3c, autumn: true, oak: true, dry: 0.6, glow: 0.5, ray: 0.5, thru: 1, sat: 1.07, soft: 0.005 },
  snow: { fog: 0xd3dfec, fogD: 0.0088, sun: 0xffe6d0, sunI: 3.3, dir: [-0.5, 0.55, -1], skyTop: [0.34, 0.5, 0.72], hemi: [0xcfe0f8, 0x8a90a0, 1.1], env: 0.42, exposure: 0.92, cloud: 0.85, hill: 0xb4c4d6, snow: true },
  // 9코스 첫눈 갠 아침: 낮고 노르스름한 햇살과 푸른 눈 그늘
  clearSnow: { fog: 0xc3d0de, fogD: 0.0062, sun: 0xffdcb4, sunI: 5.4, dir: [-0.6, 0.42, -0.9], skyTop: [0.17, 0.35, 0.66], hemi: [0xa9c4ee, 0x8a93a4, 0.95], env: 0.5, exposure: 0.95, cloud: 0.5, hill: 0x9db0c6, snow: true, glow: 0.35, ray: 0.26, thru: 0.8, sat: 1.04, soft: 0.005 },
  // 겨울 코스의 다른 시간대. STAGE.mood로 고른다 (theme은 snow 그대로)
  snowdusk: { fog: 0xd9b9b4, fogD: 0.0086, sun: 0xffb27a, sunI: 4.4, dir: [0.5, 0.36, -1], skyTop: [0.3, 0.34, 0.6], hemi: [0xb9b4e0, 0x94808a, 1.15], env: 0.4, exposure: 0.94, cloud: 0.7, hill: 0xa99ab8, snow: true },
  snownight: { fog: 0x3a4a6e, fogD: 0.0088, sun: 0xb8ceff, sunI: 2.9, dir: [-0.35, 0.5, -1], skyTop: [0.02, 0.035, 0.1], hemi: [0x7f98d8, 0x3a4058, 1.25], env: 0.24, exposure: 1.0, cloud: 0.35, hill: 0x33466a, star: true, snow: true },
};

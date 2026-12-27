// 스테이지 데이터. 거리 s는 출발점부터 잰 월드 유닛. 구간 [a,b,c,d]는 a~b에서 시작해 c~d에서 끝난다
// puddles: 큰 웅덩이 뒤에 증기가 바닥날 즈음 나오는 작은 웅덩이. 언 코스는 눈을 녹여 채우므로 없다
import { t } from './lang.js';
export const STAGES = [
  {
    title: '꿀송이농장', name: '새벽 텃밭', intro: '새벽 텃밭을 지나, 장독대 항아리 집까지<br>콩깍지와 토마토, 오이를 흘리지 않고 배달하세요.', theme: 'dawn', mood: 'clearDawn',
    goal: 150, wave: [7, 0.045, 2.5, 0.11, 1], climb: [88, 114, 3], mud: [84, 90, 112, 120], gravel: [28, 34, 50, 56], pond: [57, 64, 73, 80], puddles: [133], canals: [],
    checkpoints: [0, 54, 86, 118],
    cargo: [['pea', -0.28, -0.25], ['tomato', 0.25, -0.24], ['cucumber', 0, 0.05], ['tomato', -0.28, 0.28], ['pea', 0.28, 0.27]],
  },
  {
    title: '호박밭 널다리', intro: '해가 지기 전에 도랑을 건너, 호박 집까지<br>호박은 무거우니 다리에서 천천히 가세요.', theme: 'dusk', mood: 'clearDusk',
    goal: 182, wave: [6, 0.038, 2.2, 0.09, 0], climb: [114, 138, 3], mud: [112, 117, 134, 141], gravel: [12, 17, 26, 31], pond: [55, 61, 70, 77], puddles: [144],
    // half: 다리 반폭, arch: 가운데 솟음, bank: 옆 기울기
    canals: [{ a: 34, b: 44, half: 1.75, arch: 0, bank: 0 }, { a: 91, b: 107, half: 1.6, arch: 1.1, bank: 0 }, { a: 151, b: 162, half: 1.65, arch: 0.3, bank: 0.09 }],
    checkpoints: [0, 28, 50, 84, 110, 144],
    cargo: [['squash', 0, -0.17], ['zucchini', -0.3, 0.29], ['tomato', 0.3, 0.29], ['pepper', 0, 0.3]],
  },
  {
    title: '달빛 배추밭', intro: '달이 뜬 배추밭을 지나, 불 꺼진 항아리 집까지<br>돌멩이가 길을 번갈아 막아요. 지그재그로 피해 가세요.', theme: 'night', mood: 'clearNight',
    goal: 202, wave: [7, 0.046, 2.4, 0.1, 0.5], climb: [94, 116, 3], mud: [90, 95, 113, 119], gravel: [14, 20, 30, 36], pond: [60, 66, 76, 83], puddles: [123, 163],
    canals: [{ a: 40, b: 52, half: 1.6, arch: 0.4, bank: 0 }, { a: 128, b: 144, half: 1.55, arch: 1.1, bank: 0.05 }, { a: 168, b: 181, half: 1.5, arch: 0.3, bank: -0.09 }],
    // rock: 길 한쪽을 막은 돌 줄. open은 비어 있는 쪽(1 오른쪽, -1 왼쪽)
    movers: [[12, 1], [26, -1], [154, 1], [191, -1]].map(([s, open]) => ({ kind: 'rock', s, open })),
    checkpoints: [0, 34, 56, 86, 121, 162],
    cargo: [['cabbage', 0, -0.17], ['radish', -0.3, 0.29], ['eggplant', 0.3, 0.29], ['tomato', 0, 0.3], ['pepper', -0.3, -0.35]],
  },
  {
    title: '비 오는 텃밭', intro: '비에 젖어 길이 질퍽하고 돌멩이도 굴러왔어요.<br>진흙 언덕은 어떤 차든 저속 기어로 올라가세요.', theme: 'rain', mood: 'clearRain',
    rough: [[20, 31], [51, 60], [115, 121.5]], ridge: 0.11, jolt: 1.4, // rough: 울퉁불퉁한 구간들 [시작, 끝], ridge: 요철 높이, jolt: 덜컹거릴 때 짐이 튀는 정도 (1~3코스에는 없다)
    goal: 228, wind: 2.6, soggy: true, climbSlip: 0.2, // soggy: 길 전체가 질퍽하다, climbSlip: 진흙에서 고속 기어에 남는 힘의 상한
    wave: [7, 0.048, 2.6, 0.11, 0.8], climb: [90, 114, 3], mud: [88, 93, 112, 118], gravel: [14, 20, 30, 36], pond: [60, 66, 76, 83], puddles: [121, 186],
    canals: [{ a: 36, b: 49, half: 1.55, arch: 0.6, bank: 0.05 }, { a: 126, b: 142, half: 1.5, arch: 0.7, bank: -0.08 }, { a: 160, b: 175, half: 1.45, arch: 0.2, bank: 0.11 }, { a: 192, b: 208, half: 1.45, arch: 0.7, bank: 0.06 }],
    movers: [[14, 1], [151, -1], [183.5, 1], [218, -1]].map(([s, open]) => ({ kind: 'rock', s, open })),
    checkpoints: [0, 30, 54, 84, 121, 155, 187],
    cargo: [['cabbage', 0, -0.17], ['cucumber', -0.3, 0.29], ['radish', 0.3, 0.29], ['pepper', 0, 0.3], ['eggplant', -0.3, -0.35]],
  },
  {
    title: '폭풍우 호박밭', intro: '폭풍우를 뚫고 호박 집까지 달려요.<br>바람이 세고, 다리 다섯 개는 좁고 기울었어요.', theme: 'storm', mood: 'clearStorm',
    rough: [[14, 28], [50, 57], [174, 182], [207, 216]], ridge: 0.12, jolt: 1.05,
    goal: 262, climbSlip: 0.2, wind: 3.2, wave: [7.5, 0.05, 2.6, 0.11, 0.3], climb: [88, 112, 3.2], mud: [86, 91, 110, 116], gravel: [12, 18, 28, 34], pond: [58, 64, 74, 81], puddles: [119, 181, 246],
    canals: [{ a: 34, b: 48, half: 1.45, arch: 0.8, bank: 0.08 }, { a: 124, b: 140, half: 1.5, arch: 1, bank: -0.08 }, { a: 154, b: 170, half: 1.4, arch: 0.3, bank: 0.12 }, { a: 186, b: 204, half: 1.35, arch: 1.2, bank: -0.06 }, { a: 220, b: 235, half: 1.35, arch: 0.4, bank: 0.1 }],
    checkpoints: [0, 29, 52, 82, 119, 149, 181, 215],
    cargo: [['squash', 0, -0.17], ['zucchini', -0.3, 0.29], ['tomato', 0.3, 0.29], ['eggplant', 0, 0.3], ['pea', -0.3, -0.35], ['pepper', 0.3, -0.35]],
  },
  // movers: 길을 가로지르는 것 { kind, s: 자리, t: 한 번 도는 시간(초), p: 시작 위상(0~1), dir: 굴러오는 쪽 }, ice: 빙판 구간들, frozen: 웅덩이와 도랑이 언다. 눈덩이의 t는 언덕 사이를 한 번 오가는 시간
  {
    title: '달팽이 마실길', intro: '비 갠 텃밭에 달팽이들이 마실을 나왔어요.<br>느릿느릿 건너는 달팽이를 비켜 가세요.', theme: 'meadow', mood: 'clearMeadow',
    rough: [[29, 40], [48, 57], [120, 128], [208, 216]], ridge: 0.12, jolt: 1.65,
    goal: 240, climbSlip: 0.2, wave: [7, 0.046, 2.5, 0.1, 0.6], climb: [92, 116, 3], mud: [90, 95, 114, 120], gravel: [12, 18, 28, 34], pond: [58, 64, 74, 81], puddles: [127, 185],
    canals: [{ a: 132, b: 146, half: 1.5, arch: 0.8, bank: 0.05 }, { a: 190, b: 205, half: 1.45, arch: 0.4, bank: -0.08 }],
    movers: [{ kind: 'snail', s: 24, t: 15, p: 0.1 }, { kind: 'snail', s: 44, t: 13, p: 0.6 }, { kind: 'snail', s: 158, t: 14, p: 0 }, { kind: 'snail', s: 167, t: 14, p: 0.5 }, { kind: 'snail', s: 176, t: 12, p: 0.25 }, { kind: 'snail', s: 220, t: 11, p: 0.4 }],
    checkpoints: [0, 52, 86, 126, 150, 184, 209],
    cargo: [['cabbage', 0, -0.17], ['apple', -0.3, 0.29], ['grape', 0.3, 0.29], ['cucumber', 0, 0.3], ['pea', -0.3, -0.35]],
  },
  {
    title: '데굴데굴 밤나무길', intro: '가을 밤나무길에서 알밤이 굴러 내려와요.<br>표지판이 보이면 속도를 줄이고 틈을 노리세요.', theme: 'autumn', mood: 'clearAutumn',
    rough: [[31, 43], [52, 61], [124, 132], [214, 222]], ridge: 0.125, jolt: 1.1,
    goal: 256, climbSlip: 0.2, wind: 1.6, wave: [7.5, 0.045, 2.4, 0.11, 0.2], climb: [96, 120, 3.2], mud: [94, 99, 118, 124], gravel: [14, 20, 32, 38], pond: [62, 68, 78, 85], puddles: [131, 191],
    canals: [{ a: 136, b: 152, half: 1.5, arch: 1.1, bank: -0.06 }, { a: 196, b: 212, half: 1.4, arch: 0.4, bank: 0.1 }],
    movers: [{ kind: 'chestnut', s: 26, t: 5.2, p: 0, dir: 1 }, { kind: 'chestnut', s: 48, t: 4.8, p: 0.4, dir: -1 }, { kind: 'chestnut', s: 164, t: 4.8, p: 0.1, dir: 1 }, { kind: 'chestnut', s: 174, t: 4.8, p: 0.6, dir: -1 }, { kind: 'chestnut', s: 184, t: 4.4, p: 0.3, dir: 1 }, { kind: 'chestnut', s: 226, t: 4.4, p: 0, dir: -1 }, { kind: 'chestnut', s: 236, t: 4.2, p: 0.5, dir: 1 }],
    checkpoints: [0, 56, 90, 130, 156, 190, 216],
    cargo: [['squash', 0, -0.17], ['pear', -0.3, 0.29], ['apple', 0.3, 0.29], ['radish', 0, 0.3], ['grape', -0.3, -0.35], ['apple', 0.3, -0.35]],
  },
  // stop: 다람쥐가 쉬는 자리(길 가운데에서 떨어진 거리, 들어온 쪽이 -)
  {
    title: '동글동글 도토리길', intro: '참나무 숲에서 다람쥐들이 도토리를 굴려요.<br>길 가운데서 잠깐 쉬니, 빈 쪽으로 비켜 가세요.', theme: 'oak', mood: 'clearOak',
    rough: [[31, 43], [52, 61], [125, 132], [215, 223]], ridge: 0.13, jolt: 1.45,
    goal: 264, climbSlip: 0.2, wind: 1.2, wave: [7.2, 0.044, 2.5, 0.1, 0.9], climb: [96, 122, 2.8], mud: [95, 100, 118, 124], gravel: [13, 19, 32, 38], pond: [63, 69, 79, 86], puddles: [131, 192],
    canals: [{ a: 136, b: 151, half: 1.5, arch: 0.9, bank: 0.06 }, { a: 197, b: 213, half: 1.42, arch: 0.6, bank: -0.08 }],
    movers: [{ kind: 'squirrel', s: 26, t: 8.5, p: 0.1, dir: 1, stop: -1.7 }, { kind: 'squirrel', s: 48, t: 8, p: 0.5, dir: -1, stop: -1.5 }, { kind: 'acorn', s: 163, t: 4.6, p: 0.2, dir: 1 }, { kind: 'squirrel', s: 173, t: 7.6, p: 0, dir: 1, stop: 0.6 }, { kind: 'squirrel', s: 184, t: 7.6, p: 0.45, dir: -1, stop: -1.6 }, { kind: 'squirrel', s: 227, t: 7.2, p: 0.3, dir: 1, stop: -1.4 }, { kind: 'acorn', s: 236, t: 4.4, p: 0.6, dir: -1 }, { kind: 'squirrel', s: 245, t: 7, p: 0.7, dir: -1, stop: 0.4 }],
    checkpoints: [0, 57, 91, 130, 155, 191, 217],
    cargo: [['pear', -0.27, -0.3], ['grape', 0.27, -0.3], ['apple', -0.27, 0.02], ['zucchini', 0.27, 0.02], ['eggplant', -0.27, 0.31], ['pear', 0.27, 0.31]],
  },
  {
    title: '첫눈 온 텃밭', intro: '밤새 첫눈이 내려 웅덩이까지 꽁꽁 얼었어요.<br>빙판에서는 미리 속도를 줄이고, 언덕을 오가는 눈덩이를 조심하세요.', theme: 'snow', mood: 'clearSnow', frozen: true,
    rough: [[12, 24], [56, 63], [125, 132], [214, 224]], ridge: 0.135, jolt: 1.1,
    goal: 272, climbSlip: 0.2, wind: 1.4, wave: [7, 0.042, 2.4, 0.1, 1.3], climb: [96, 122, 2.8], mud: [95, 100, 118, 124], gravel: [12, 17, 26, 31], pond: [64, 70, 80, 87],
    ice: [[36, 38, 52, 54], [156, 158, 176, 178], [226, 228, 246, 248]],
    canals: [{ a: 136, b: 150, half: 1.5, arch: 0.7, bank: 0.05 }, { a: 196, b: 212, half: 1.45, arch: 0.8, bank: -0.07 }],
    movers: [{ kind: 'snowball', s: 28, t: 8.4, p: 0.2, dir: 1 }, { kind: 'snowball', s: 167, t: 8.8, p: 0, dir: -1 }, { kind: 'snowball', s: 187, t: 8, p: 0.5, dir: 1 }, { kind: 'snowball', s: 237, t: 8.4, p: 0.3, dir: -1 }, { kind: 'snowball', s: 254, t: 7.8, p: 0.7, dir: 1 }],
    checkpoints: [0, 32, 58, 92, 130, 153, 191, 216],
    cargo: [['cabbage', 0, -0.17], ['pear', -0.3, 0.29], ['radish', 0.3, 0.29], ['apple', 0, 0.3], ['pepper', -0.3, -0.35], ['grape', 0.3, -0.35]],
  },
  // 여기부터 새 차 코스. forks: 가운데 둔덕으로 갈라지는 길 (water: 웅덩이가 있는 쪽 1 오른쪽, -1 왼쪽. 반대쪽은 진흙)
  long({ title: '진창 마을길', intro: '길이 둘로 갈라지고 깊은 진창이 가로막아요.<br>갈림길에서는 물이 있는 쪽을 고를 수 있어요.', theme: 'meadow', mood: 'clearSummer', goal: 300, 
    forks: [{ a: 126, b: 164, water: 1 }], bogs: [[176, 196]], canals: [[212, 224]], movers: [['chestnut', 250], ['chestnut', 264]], puddles: [278],
    cargo: ['grape', 'apple', 'pear', 'tomato', 'cucumber'] }),
  long({ title: '별빛 돌밭길', intro: '갈림길 두 번과 돌밭이 기다려요.<br>고개에 오르기 전에 물을 가득 보충하세요.', theme: 'night', mood: 'starNight', goal: 340, 
    forks: [{ a: 126, b: 164, water: -1 }, { a: 282, b: 318, water: 1 }], bogs: [[174, 196]], canals: [[252, 266]], rocks: [[210, 1], [224, -1], [238, 1]], puddles: [],
    cargo: ['squash', 'zucchini', 'pepper', 'grape', 'eggplant'] }),
  long({ title: '비바람 고갯길', intro: '비바람이 몰아치고 진창이 두 곳 있어요.<br>옆바람을 버티며 천천히 다리를 건너세요.', theme: 'storm', mood: 'clearStorm', goal: 380, wind: 2.4,
    forks: [{ a: 184, b: 222, water: 1 }, { a: 330, b: 366, water: -1 }], bogs: [[128, 150], [272, 294]], canals: [[160, 173], [308, 320]], movers: [['snail', 236], ['snail', 248]], puddles: [261],
    cargo: ['cabbage', 'radish', 'apple', 'pear', 'pepper', 'grape'] }),
  long({ title: '단풍 험한 골', intro: '긴 산길에 다람쥐, 다리, 진창이 번갈아 나와요.<br>물웅덩이를 만나면 꼭 물을 보충하세요.', theme: 'autumn', mood: 'clearMaple', goal: 420, 
    forks: [{ a: 126, b: 162, water: -1 }, { a: 272, b: 310, water: 1 }], bogs: [[172, 194], [350, 374]], canals: [[204, 217], [322, 336]], movers: [['squirrel', 232], ['squirrel', 246]], puddles: [260, 392],
    cargo: ['squash', 'apple', 'pear', 'grape', 'eggplant', 'zucchini'] }),
  long({ title: '꿀송이 대장정', intro: '갈림길을 세 번 지나는 길고 험한 배달이에요.<br>샤인머스캣을 끝까지 지켜 주세요.', theme: 'oak', mood: 'honeyOak', goal: 460, wind: 1.6,
    forks: [{ a: 126, b: 162, water: 1 }, { a: 272, b: 310, water: -1 }, { a: 408, b: 440, water: 1 }], bogs: [[172, 196], [322, 346]], canals: [[206, 220], [388, 400]], movers: [['acorn', 232], ['acorn', 246]], rocks: [[360, 1], [374, -1]], puddles: [260],
    cargo: ['grape', 'grape', 'squash', 'apple', 'pear', 'grape'] }),
  hillside('농장 문 앞 고개', 506, 'meadow', 'gate'),
  hillside('오리 가족 산책길', 557, 'dawn', 'duck'),
  hillside('데굴데굴 통나무 골', 614, 'autumn', 'log'),
  hillside('출렁이는 새끼줄 다리', 676, 'meadow', 'sway'),
  hillside('안개 너머 농장', 744, 'meadow', 'fog'),
  hillside('고개 너머 먼 배달', 819, 'dusk', 'gate', 'duck', 'log', 'sway', 'fog'),
  // 여기부터 바위 지름길, 채소밭, 홍시. 뒤의 목록은 나오는 차례다 (trail이 자리를 계산한다)
  trail('갈림길 바위골', 860, 'meadow', '곧장 가면 짧지만 울퉁불퉁한 바위길, 옆으로 돌면 멀지만 편한 길이에요.<br>짐과 시간을 보고 고르세요.',
    ['rocks:1', 'water', 'bog', 'rocks:-1', 'duck', 'water', 'hill', 'rocks:1', 'water', 'chestnut',
      'fork:1', 'rocks:-1', 'water', 'bridge', 'hill', 'water', 'rocks:-1', 'bog', 'log']),
  trail('요리조리 채소밭', 903, 'dawn', '배추, 파, 무가 줄지어 자라는 밭을 지나가요.<br>채소를 밟지 말고 빈틈으로 요리조리 빠져나가세요.',
    ['field:cabbage', 'water', 'snail', 'field:leek', 'water', 'hill', 'log', 'water', 'field:radish', 'bridge',
      'water', 'rocks:1', 'field:cabbage', 'duck', 'water', 'hill', 'field:leek', 'water', 'snail', 'field:radish']),
  trail('홍시 떨어지는 감나무길', 949, 'autumn', '감나무에서 끈적한 홍시가 떨어져요.<br>바닥의 그림자를 보고 피하고, 밟았다면 웅덩이에서 씻으세요.',
    ['persimmon', 'water', 'rocks:1', 'persimmon', 'bridge', 'water', 'chestnut', 'hill', 'water', 'persimmon',
      'field:radish', 'water', 'rocks:1', 'persimmon', 'squirrel', 'water', 'hill', 'fork:-1', 'persimmon', 'gate',
      'water', 'persimmon']),
  trail('가을걷이 큰길', 997, 'dusk', '바위길과 채소밭, 감나무가 번갈아 나와요.<br>갈림길이 네 번 있으니 표지판을 잘 보세요.',
    ['field:cabbage', 'persimmon', 'water', 'rocks:1', 'sway', 'water', 'hill', 'fork:-1', 'field:leek', 'water',
      'gate', 'rocks:-1', 'persimmon', 'water', 'log', 'field:radish', 'hill', 'water', 'rocks:1', 'bridge',
      'persimmon', 'water']),
  trail('비 갠 바위 고개', 1047, 'rain', '비에 젖은 바위 고개를 넘어 채소밭까지 가요.<br>진창과 통나무도 조심하세요.',
    ['rocks:-1', 'bog', 'water', 'field:radish', 'hill', 'water', 'log', 'rocks:-1', 'persimmon',
      'water', 'bridge', 'rocks:-1', 'water', 'duck', 'field:leek', 'water', 'hill', 'bog', 'water', 'rocks:1',
      'chestnut', 'persimmon', 'water', 'sway', 'field:cabbage']),
  trail('달밤의 감나무골', 1100, 'night', '달빛 아래 안개가 끼고 홍시가 떨어져요.<br>천천히 가며 바닥의 그림자를 살피세요.',
    ['persimmon', 'field:cabbage', 'water', 'fog', 'rocks:-1', 'persimmon', 'water', 'squirrel', 'hill', 'field:radish',
      'water', 'persimmon', 'rocks:1', 'gate', 'water', 'fog', 'bridge', 'field:leek', 'water',
      'hill', 'snail', 'water', 'log', 'persimmon', 'water', 'rocks:-1']),
  trail('도토리 숲 미로길', 1155, 'oak', '갈림길이 일곱 번이나 나오는 숲길이에요.<br>짧은 길과 편한 길을 골라 가며 시간을 아끼세요.',
    ['rocks:-1', 'acorn', 'water', 'rocks:-1', 'field:leek', 'water', 'hill', 'fork:1', 'bog', 'duck',
      'water', 'rocks:1', 'persimmon', 'water', 'sway', 'rocks:-1', 'water', 'squirrel', 'field:cabbage', 'water', 'hill',
      'water', 'rocks:1', 'log', 'persimmon', 'water', 'fork:-1']),
  trail('꿀송이 대풍년', 1213, 'meadow', '바위길, 채소밭, 감나무가 모두 나오는 가장 긴 배달이에요.<br>물은 웅덩이가 보일 때마다 보충하세요.',
    ['field:cabbage', 'water', 'rocks:1', 'persimmon', 'water', 'gate', 'hill', 'water', 'field:leek', 'bridge',
      'rocks:1', 'water', 'fog', 'log', 'hill', 'water', 'field:radish', 'water', 'persimmon', 'rocks:1',
      'water', 'duck', 'sway', 'field:cabbage', 'water', 'hill', 'rocks:1', 'water', 'persimmon']),
  // 여기부터는 길이를 1215로 두고 장애물만 어려워진다
  trail('모내기 논둑길', 1215, 'meadow', '물 댄 논 사이로 난 좁은 논둑길을 지나가요.<br>끊어진 다리는 속도를 높여 단숨에 뛰어넘으세요.',
    ['levee:1.6', 'water', 'field:cabbage', 'leap:8', 'water', 'duck', 'levee:2', 'hill', 'water', 'rocks:1',
      'high:4', 'water', 'persimmon', 'leap:8', 'levee:2.2', 'water', 'snail', 'field:radish', 'water', 'high:4.5',
      'log', 'water', 'hill', 'leap:8.5', 'persimmon']),
  trail('하늘 논둑길', 1215, 'dawn', '언덕처럼 솟은 고가 논둑길을 오르내려요.<br>벌통 옆에서는 벌떼가 쫓아오니 멈추지 말고 달리세요.',
    ['high:4.5', 'water', 'bees:6', 'levee:2.2', 'water', 'persimmon', 'leap:8.5', 'hill', 'water', 'high:5',
      'field:leek', 'water', 'bees:6.4', 'gate', 'water', 'levee:2.5', 'rocks:-1', 'water', 'high:5.2', 'leap:8.5',
      'water', 'field:cabbage', 'chestnut']),
  trail('벌떼 추격로', 1215, 'autumn', '벌떼에게 따라잡히면 짐을 하나씩 빼앗겨요.<br>쫓기기 전에 물부터 가득 채우세요.',
    ['bees:6.4', 'water', 'levee:2.6', 'persimmon', 'water', 'leap:9', 'field:radish', 'water', 'bees:6.8', 'high:5.2',
      'water', 'squirrel', 'persimmon', 'leap:9', 'water', 'levee:2.8', 'sway', 'water', 'bees:7', 'hill',
      'water', 'high:5.4', 'log', 'persimmon']),
  trail('꿀송이 명인의 길', 1215, 'storm', '바람 부는 논둑길에 모든 장애물이 다 나와요.<br>느려야 할 곳과 빨라야 할 곳을 잘 구분하세요.',
    ['levee:2.8', 'leap:9', 'water', 'bees:7', 'persimmon', 'water', 'high:5.4', 'field:cabbage', 'water', 'leap:9.3',
      'levee:3', 'fog', 'water', 'bees:7.2', 'rocks:1', 'water', 'high:5.6', 'gate', 'persimmon', 'water',
      'levee:3', 'leap:9.3', 'water', 'field:leek'], { wind: 1.4 }),
  // 겨울. 논과 큰 웅덩이는 얼고, 작은 웅덩이는 얼지 않는 온천이다. 고개는 8번 차(하얀 일꾼 트럭) 순정으로 넘는 경사로 둔다
  trail('눈 덮인 논둑길', 1215, 'snow', '논이 꽁꽁 얼고 길에는 눈더미가 쌓였어요.<br>김이 나는 온천에서만 물을 빨리 채울 수 있어요.',
    ['drift', 'water', 'levee:2.6', 'snowball', 'water', 'leap:9', 'high:5.2', 'water', 'field:cabbage', 'roll:7',
      'water', 'rocks:1', 'hill', 'water', 'levee:2.8', 'water', 'snowball', 'leap:9', 'water', 'gate',
      'ice', 'high:5.4', 'water', 'drift'], { frozen: true }),
  trail('눈덩이 추격 고개', 1215, 'snow', '해 질 녘 산길에서 집채만 한 눈덩이가 쫓아와요.<br>빙판에서는 살살, 눈덩이 앞에서는 힘껏 달리세요.',
    ['roll:7.2', 'water', 'ice', 'snowball', 'high:5.6', 'water', 'leap:9.2', 'drift', 'rocks:1', 'water',
      'roll:7.4', 'levee:3', 'water', 'field:radish', 'sway', 'ice', 'water', 'leap:9.4', 'hill', 'water',
      'roll:7.4', 'drift', 'snowball', 'water', 'log'], { frozen: true, mood: 'clearSnowdusk' }),
  trail('눈보라 속 마지막 배달', 1215, 'snow', '함박눈이 펑펑 쏟아져 두텁게 쌓인 겨울 아침이에요.<br>겨울의 모든 장애물을 넘어 따뜻한 집까지 배달하세요.',
    ['levee:3', 'snowball', 'water', 'leap:9.4', 'fog', 'drift', 'water', 'high:5.8', 'ice', 'water',
      'roll:7.5', 'field:leek', 'water', 'gate', 'leap:9.5', 'levee:3.1', 'water', 'rocks:1', 'drift', 'snowball',
      'water', 'high:5.8', 'water', 'roll:7.5', 'ice'], { frozen: true, mood: 'snowmorn', wind: 1.4 }),
  // 쉬어 가는 코스. 장애물 없이 눈 내리는 밤길을 즐긴다
  trail('고요한 밤 눈길', 1215, 'snow', '함박눈이 소복소복 내리는 크리스마스 밤이에요.<br>헤드라이트를 켜고 반짝이는 트리를 따라 천천히 달려 보세요.',
    ['water', 'rise', 'water', 'lane:1.4', 'water', 'bridge', 'water', 'rise', 'water', 'lane:1.8', 'water', 'rise', 'water', 'bridge', 'water', 'rise', 'water'], { frozen: true, mood: 'xmasNight', calm: true }),
];
// 제한 시간(초). 빠른 자동 주행(목표 속도 8) 시간을 5초 단위로 올린 값이다. 그 코스를 넘을 수 있는 차(순정, 또는 풀튜닝한 앞 차) 가운데 느린 쪽에 맞춘다.
// 코스를 바꾸면 node src/times.js로 다시 잰다
const LIMITS = [60, 65, 70, 90, 80, 95, 70, 85, 95, 90, 85, 105, 105, 120, 115, 125, 130, 150, 160, 175, 170, 205, 195, 215, 215, 235, 235, 250, 225, 215, 210, 215, 215, 215, 215, 300];
// 터치 조작은 키보드보다 더디다. 천천히 달린 자동 주행(목표 속도 5.5)도 들어오도록 1.3배를 5초 단위로 올려 준다
const TOUCH = globalThis.matchMedia?.('(pointer: coarse)').matches;
STAGES.forEach((s, i) => { s.limit = TOUCH ? Math.ceil(LIMITS[i] * 1.3 / 5) * 5 : LIMITS[i]; });
// 새 차 코스의 앞부분(자갈, 큰 웅덩이, 진흙 언덕)은 같고, 뒤쪽 구성만 코스마다 다르다
function long({ goal, canals, movers = [], rocks = [], cargo, ...o }) {
  const spots = [[-0.27, -0.3], [0.27, -0.3], [-0.27, 0.02], [0.27, 0.02], [-0.27, 0.31], [0.27, 0.31]];
  const checkpoints = [0, 54, 86, 118, ...o.bogs.map(([, b]) => b + 2), ...canals.map(([a]) => a - 7), ...o.forks.map(f => f.a - 4)].sort((a, b) => a - b);
  return {
    ...o, goal, climbSlip: 0.2, wave: [7, 0.042, 2.4, 0.1, goal / 100], climb: [88, 112, 3], mud: [84, 90, 112, 118], gravel: [22, 28, 44, 50], pond: [57, 64, 73, 80],
    canals: canals.map(([a, b], i) => ({ a, b, half: 1.55, arch: 0.6, bank: i % 2 ? -0.06 : 0.05 })),
    movers: [...movers.map(([kind, s], i) => ({ kind, s, t: kind === 'snail' ? 13 : kind === 'squirrel' ? 8 : 4.8, p: i * 0.45, dir: i % 2 ? -1 : 1, stop: i % 2 ? -1.5 : 0.6 })), ...rocks.map(([s, open]) => ({ kind: 'rock', s, open }))],
    checkpoints, cargo: cargo.map((k, i) => [k, ...spots[i]]),
  };
}
// 코스 첫 고개에는 코스 폭 전체에 같은 경사를 놓는다.
// 고개 코스의 화면 분위기(theme.js). 앞 번호부터 차례로
for (const [i, mood] of ['clearHill', 'clearRise', 'clearHarvest', 'clearBreeze', 'clearMist', 'clearGlow', 'clearCrag', 'clearTilth', 'clearKaki', 'clearReap', 'clearBow', 'clearMoon', 'clearGrove', 'clearVine', 'clearPaddy', 'clearCloud', 'clearHive', 'clearGale', 'clearFrost'].entries()) STAGES[14 + i].mood = mood;
for (const [i, stage] of STAGES.entries()) {
  if (i < 4) continue;
  const group = Math.floor(i / 4);
  const grade = stage.calm ? 0.26 : i > 31 ? [0.878, 0.885, 0.892][i - 32] : 0.30 + (group - 1) * 0.075 + [0.022, 0.038, 0.057, 0.068][i % 4];
  stage.pass = { a: 88, b: 118, grade };
  stage.climb = [88, 118, grade * 26];
}

function hillside(title, goal, theme, ...kinds) {
  const tips = {
    gate: '농장 문이 열릴 때까지 기다리세요.',
    duck: '새끼 오리까지 모두 건널 때까지 기다리세요.',
    log: '통나무가 길을 비운 뒤 지나가세요.',
    sway: '흔들다리에서는 길 가운데로 천천히 달리세요.',
    fog: '안개 속에서는 속도를 줄이세요.',
  };
  const spots = kinds.map((kind, i) => ({ kind, s: Math.round(goal * (kinds.length === 1 ? 0.49 : 0.26 + i * 0.14)) }));
  const bridge = spots.find(o => o.kind === 'sway'), mist = spots.find(o => o.kind === 'fog');
  const hills = [0.37, 0.62, 0.88].map(f => Math.round(goal * f));
  const stage = long({
    title, goal, theme, minimap: true,
    intro: t`오르막과 내리막이 이어져요. 내리막에서는 속도를 줄이세요.<br>${kinds.length === 1 ? tips[kinds[0]] : '농장 문, 오리, 통나무, 흔들다리와 안개를 차례로 만나요.'}`,
    forks: [], bogs: [], canals: bridge ? [[bridge.s - 9, bridge.s + 9]] : [],
    puddles: [], cargo: ['apple', 'pear', 'grape', 'tomato', 'pepper', 'radish'],
  });
  if (bridge) Object.assign(stage.canals[0], { sway: true, half: 1.5, arch: 0.15, bank: 0 });
  stage.farmMovers = spots.filter(o => o.kind !== 'sway' && o.kind !== 'fog')
    .map((o, i) => ({ ...o, t: o.kind === 'gate' || o.kind === 'duck' ? 12 : 7, p: i * 0.23, dir: 1 }));
  stage.fogZones = mist ? [[mist.s - 12, mist.s + 22]] : [];
  stage.hills = hills.map(s => [s - 28, s - 4, s, s + 22, 6]);
  // 언덕, 장애물, 다리, 안개를 피해 빈 곳에 물웅덩이와 진창을 번갈아 놓는다
  const busy = [[0, 124], [goal - 16, goal], ...stage.hills.map(([a, , , d]) => [a - 2, d + 2]), ...stage.farmMovers.map(o => [o.s - 14, o.s + 8]),
    ...stage.canals.map(c => [c.a - 11, c.b + 6]), ...stage.fogZones.map(([a, b]) => [a - 6, b + 6])];
  const free = (a, b) => busy.every(([x, y]) => b < x || a > y);
  let water = 77, bog = 60;
  for (let s = 125; s < goal; s++) {
    if (s - water >= 48 && free(s - 5, s + 5)) { stage.puddles.push(s); busy.push([s - 5, s + 5]); water = s; }
    else if (s - bog >= 90 && s - water < 40 && free(s, s + 12)) { stage.bogs.push([s, s + 12]); busy.push([s - 2, s + 14]); bog = s; }
  }
  stage.checkpoints = [...new Set([...stage.checkpoints, ...stage.bogs.map(([, b]) => b + 2), ...spots.map(o => o.s - (o.kind === 'fog' ? 20 : 13)), ...hills.map(s => s + 28)])]
    .filter(s => spots.every(o => o.kind === 'sway' ? Math.abs(o.s - s) > 10 : o.kind === 'fog' ? s < o.s - 12 || s > o.s + 22 : Math.abs(o.s - s) > 7)).sort((a, b) => a - b);
  return stage;
}
// 차례 목록을 받아 앞에서부터 자리를 잡고, 남는 길이는 구간 사이에 고르게 나눈다. 구간마다 [길이, 놓는 일]
function trail(title, goal, theme, intro, order, extra) {
  const st = { hills: [], farmMovers: [], fogZones: [], bypass: [], fields: [], rough: [], bees: [], ice: [], drifts: [] }, canals = [], movers = [], forks = [], bogs = [], puddles = [], starts = [];
  const farm = kind => s => st.farmMovers.push({ kind, s: s + 14, t: kind === 'log' ? 7 : 12, p: st.farmMovers.length * 0.23 % 1, dir: 1 });
  const pair = kind => s => movers.push([kind, s + 10], [kind, s + 24]);
  const KIT = {
    water: [14, s => puddles.push(s + 7)],
    bog: [16, s => bogs.push([s + 2, s + 14])],
    bridge: [26, s => canals.push([s + 9, s + 21])],
    sway: [32, s => canals.push([s + 9, s + 27, { sway: true, half: 1.5, arch: 0.15, bank: 0 }])],
    // 논둑길 levee:굽는 폭, 고가 논둑길 high:높이, 도움닫기 점프 leap:필요한 속도, 벌떼 bees:쫓아오는 속도
    levee: [58, (s, bend) => canals.push([s + 8, s + 50, { levee: true, half: 1.45, arch: 0.25, bank: 0, bend: +bend }])],
    high: [74, (s, arch) => canals.push([s + 8, s + 66, { levee: true, high: true, half: 1.5, arch: +arch, bank: 0, bend: 0.8 }])],
    leap: [46, (s, need) => canals.push([s + 32, s + 39, { jump: true, half: 1.9, arch: 0, bank: 0, need: +need }])],
    bees: [68, (s, v) => st.bees.push([s + 5, s + 63, +v])],
    // 겨울: 쫓아오는 큰 눈덩이 roll:속도(벌떼와 같은 규칙), 빙판, 눈더미
    roll: [68, (s, v) => st.bees.push([s + 5, s + 63, +v])],
    ice: [30, s => st.ice.push([s + 4, s + 6, s + 22, s + 24])],
    drift: [32, s => st.drifts.push([s + 7, s + 25])],
    snowball: [32, pair('snowball')],
    fog: [36, s => st.fogZones.push([s + 6, s + 30])],
    fork: [42, (s, side) => forks.push({ a: s + 2, b: s + 40, water: +side })],
    hill: [54, s => st.hills.push([s, s + 22, s + 26, s + 48, 6])],
    // 힐링 코스: 완만한 언덕 rise, 폭이 넉넉한 논둑길 lane:굽는 폭
    rise: [62, s => st.hills.push([s, s + 26, s + 32, s + 58, 3.4])], lane: [58, (s, bend) => canals.push([s + 8, s + 50, { levee: true, half: 2, arch: 0.2, bank: 0, bend: +bend }])],
    gate: [24, farm('gate')], duck: [24, farm('duck')], log: [24, farm('log')],
    snail: [32, pair('snail')], chestnut: [32, pair('chestnut')], squirrel: [32, pair('squirrel')], acorn: [32, pair('acorn')],
    // 바위 지름길: 가운데로 곧장 가면 바위길, dir 쪽으로 크게 도는 것이 편한 길. 바위길에는 막힌 돌 줄이 하나 있다
    rocks: [56, (s, dir) => { st.bypass.push({ a: s + 4, b: s + 54, dir: +dir, w: 23 }); st.rough.push([s + 16, s + 42]); movers.push(['rock', s + 29, -dir]); }],
    // 채소밭: 줄마다 빈틈(gap) 하나. 빈틈이 좌우로 옮겨 다닌다
    field: [54, (s, crop) => { st.fields.push([s + 3, s + 51, crop]); [1.5, -1.5, 0.6, -1.7, 1.4].forEach((gap, i) => movers.push(['crop', s + 9 + i * 9, gap])); }],
    // 감나무 두 그루. 그루마다 홍시 자리 셋이 번갈아 떨어진다
    persimmon: [40, s => { for (const t of [12, 27]) [-1.7, 0.1, 1.8].forEach((side, i) => movers.push(['persimmon', s + t + (i - 1) * 1.6, side, i * 0.36 + t * 0.03])); }],
  };
  let s = 128; const gap = (goal - 16 - s - order.reduce((sum, token) => sum + KIT[token.split(':')[0]][0], 0)) / order.length;
  if (gap < 1) throw new Error(`${title}: 코스 길이보다 구간이 길다`);
  for (const token of order) { const [kind, arg] = token.split(':'), [len, put] = KIT[kind], at = Math.round(s); starts.push(at); put(at, arg); s += len + gap; }
  const stage = long({ ...st, title, theme, intro, minimap: true, goal, forks, bogs, puddles, canals: canals.map(([a, b]) => [a, b]), cargo: ['cabbage', 'pear', 'radish', 'grape', 'pepper', 'apple'] });
  stage.movers = movers.map(([kind, at, arg, p], i) => kind === 'rock' ? { kind, s: at, open: arg } : kind === 'crop' ? { kind, s: at, gap: arg } : kind === 'persimmon' ? { kind, s: at, side: arg, t: 5.6, p: p % 1 }
    : { kind, s: at, t: kind === 'snail' ? 13 : kind === 'squirrel' ? 8 : kind === 'snowball' ? 8.4 : 4.8, p: i * 0.45 % 1, dir: i % 2 ? -1 : 1, stop: i % 2 ? -1.5 : 0.6 });
  stage.canals.forEach((c, i) => { Object.assign(c, canals[i][2]); });
  stage.checkpoints = [0, 54, 86, 119, ...starts.slice(1)];
  return Object.assign(stage, { ridge: 0.1, jolt: 1, ...extra });
}
// 짐의 반지름. 큰 것과 작은 것 두 가지뿐이라 종류를 바꿔도 난이도는 같다
export const CARGO_R = { squash: 0.31, cabbage: 0.31, tomato: 0.2, zucchini: 0.2, eggplant: 0.2, radish: 0.2, cucumber: 0.2, pea: 0.2, pepper: 0.2, grape: 0.2, apple: 0.2, pear: 0.2 };
export const CARGO_NAME = { squash: '호박', cabbage: '배추', tomato: '토마토', zucchini: '애호박', eggplant: '가지', radish: '무', cucumber: '오이', pea: '콩깍지', pepper: '고추', grape: '샤인머스캣', apple: '사과', pear: '배' };
for (const s of STAGES) for (const k of ['title', 'name', 'intro']) if (s[k]) s[k] = t(s[k]);
for (const k in CARGO_NAME) CARGO_NAME[k] = t(CARGO_NAME[k]);

// 화면 언어. 한국어 문장을 그대로 열쇠로 써서 영어를 찾는다. 언어는 index.html 맨 위에서 <html lang>에 정해 둔다. node에서는 한국어
export const EN = globalThis.document?.documentElement.lang === 'en';

// t('문장') 또는 t`값 ${v}개`. 끼워 넣는 글자도 함께 옮긴다. 사전의 {}는 차례대로, {0} {1}은 번호대로 들어간다. 사전에 없으면 그대로 둔다
export function t(s, ...v) {
  const key = typeof s === 'string' ? s : s.join('{}'), out = EN && DICT[key] || key;
  let i = 0;
  return typeof s === 'string' ? out : out.replace(/\{(\d?)\}/g, (_, n) => { const x = v[n === '' ? i++ : n]; return typeof x === 'string' ? t(x) : x; });
}

export const DICT = {
  // index.html (굵은 글자에서 토막 난 문장은 토막마다 옮긴다)
  '농장배달 붕붕 게임 화면': 'Farm Delivery Boong Boong game view', '농장배달 붕붕': 'Farm Delivery Boong Boong',
  '시작하기': 'Play', '앱 설치': 'Install app', '전체 화면': 'Fullscreen', '앱으로 설치하기': 'Install as an app', '설치하기': 'Install', '나중에': 'Not now',
  '끌면 차가 돌아요': 'Drag to spin the truck', '차고': 'Garage', '모은 돈': 'Money', '농장 지도': 'Farm Map', '이전 차': 'Previous truck', '다음 차': 'Next truck', '꾸미기': 'Upgrades',
  '이전 코스': 'Previous course', '다음 코스': 'Next course', '출발': 'Go!', '짐칸': 'Cargo', '물': 'Water', '멈춤': 'Stop', '코스 미니맵': 'Course minimap',
  '물 보충': 'Refill', '저속': 'Low', '누르는 동안': 'while held', '전진': 'Go', '후진': 'Back',
  '잠깐 쉬는 중': 'Taking a break', '계속 달리기': 'Keep driving', '길로 돌아가기': 'Back to road', '처음부터': 'Restart', '소리 끄기': 'Sound off', '소리 켜기': 'Sound on', '물 보충 방법': 'How to refill',
  '물을 꼭 보충하세요!': 'Keep your water topped up!',
  '붕붕이는 물을 끓여 달려요. 달릴수록 왼쪽 위 ': 'Your truck runs on steam. Driving drains the ', '물 게이지': 'water gauge', '가 줄어요.': ' at the top left.',
  '물이 부족하면 ': 'When water runs low, ', '차가 느려져': 'the truck slows down', ' 제한 시간 안에 도착하기 어려워요.': ' and you may run out of time.',
  '물방울 표지판': 'A water drop sign', '이 보이면 바로 앞 물웅덩이로 들어가 멈추세요.': ' means a puddle is just ahead. Drive in and stop.',
  '물방울 버튼(멈춤·물 보충)': 'Hold the drop button (Stop / Refill)', '을 가득 찰 때까지 꾹 누르세요.': ' until the tank is full.',
  '레버를 ': 'Set the lever to ', '멈춤(물 보충)': 'Stop (Refill)', '에 두고 가득 찰 때까지 기다리세요.': ' and wait until the tank is full.', '를 가득 찰 때까지 꾹 누르세요.': ': hold it until the tank is full.',
  '맨땅에서도 채울 수 있지만 훨씬 느려요.': 'You can refill on dry ground too, but it is much slower.', '알겠어요': 'Got it', '다시 하기': 'Try again',

  // 설치 안내
  'Chrome에서 열기': 'Open in Chrome', '홈 화면에 아이콘이 생기고, 주소창 없이 꽉 찬 화면으로 달려요.': 'Adds an icon to your home screen and plays full screen, with no address bar.',
  '지금 앱 안의 브라우저예요. 메뉴에서 "Safari로 열기"를 누른 뒤 설치하세요.': 'You are in an in-app browser. Choose "Open in Safari" from the menu, then install.',
  '지금 앱 안의 브라우저라 설치할 수 없어요. Chrome에서 열어 주세요.': 'This in-app browser cannot install apps. Please open the game in Chrome.',
  '아래쪽 공유 버튼을 누르고 "홈 화면에 추가"를 고르세요.': 'Tap the Share button below and choose "Add to Home Screen".',
  '브라우저 오른쪽 위 ⋮ 메뉴에서 "앱 설치" 또는 "홈 화면에 추가"를 고르세요. 메뉴에 없으면 "Chrome에서 열기"를 먼저 누르세요.': 'Open the ⋮ menu at the top right and choose "Install app" or "Add to Home screen". If you do not see it, tap "Open in Chrome" first.',

  // 차고
  '{}.{}': '{}. {}', '{}원': '₩{}',
  '크림 꼬마 픽업': 'Little Cream', '귤색 동글 픽업': 'Tangerine Bubble', '하늘색 클래식 픽업': 'Sky Blue Classic', '올리브 모험 픽업': 'Olive Trailhand', '은빛 각진 픽업': 'Silver Wedge',
  '파랑 왕발 픽업': 'Blue Bigfoot', '주황 탐험 픽업': 'Orange Explorer', '하얀 일꾼 트럭': 'White Workhorse', '까만 육륜 대장': 'Black Six-Wheeler', '초록 일등 트랙터': 'Green Champion Tractor', '불꽃 황소 몬스터': 'Blazing Bull Monster',
  '힘이 약해요. 진흙 오르막에서는 저속 기어를 쓰세요': 'Not very strong. Use low gear on muddy climbs', '힘이 조금 더 좋아요': 'A little stronger', '빠르고 물을 아껴 써요': 'Fast and easy on water',
  '새 차! 깊은 진창을 헤쳐 가요': 'New! Pushes through deep mud', '새 차! 더 깊은 진창도 문제없어요': 'New! Even deeper mud is no problem', '새 차! 큰 덩치로 밀고 가요': 'New! Big, heavy and hard to stop', '새 차! 험한 길에 강해요': 'New! Built for rough roads',
  '힘이 세고 물을 아껴 쓰는 일꾼이에요': 'A strong worker that sips water', '새 차! 바퀴가 여섯 개인 크고 긴 픽업이에요': 'New! A big, long pickup on six wheels', '새 차! 큰 뒷바퀴로 어떤 비탈도 힘차게 올라요': 'New! Huge rear wheels power up any slope', '새 차! 넓적한 왕발통 네 개로 달리는 몬스터트럭이에요': 'New! A monster truck on four giant tires',
  '높은 난간': 'High rails', '짐이 덜 떨어져요': 'Less cargo falls off', '큰 물통': 'Big water tank', '물이 오래가고 오르막에서 힘이 세져요': 'Water lasts longer, stronger on climbs', '진흙 타이어': 'Mud tires', '진흙에서 덜 미끄러지고 오르막을 더 잘 올라요': 'Less slip in mud, better on climbs', '튼튼한 서스펜션': 'Tough suspension', '짐이 덜 흔들려요': 'Cargo shakes less', '새 색칠': 'New paint', '색만 바꿔요': 'Just a new color',
  '힘': 'Power', '속도': 'Speed', '알뜰': 'Thrift', '{} 10칸 중 {}칸': '{}: {} out of 10',
  '{}부터 데려오세요': 'Get {} first', '이 차로 배달 가기': 'Deliver with this truck', '이 차 타기': 'Drive this truck', '{} 더 모으면 돼요': '{} more to go', '{}에 데려오기': 'Buy for {}',
  '차 꾸미기': 'Upgrades', '가격 {}': 'Price {}', '달았어요': 'Fitted', '데려오면 난간, 타이어, 색깔을 마음대로 꾸밀 수 있어요': 'Once it is yours, you can add rails, tires and a new color',

  // 농장 지도
  '별 {}개': '{} stars', '{}코스 {}': 'Course {}: {}', '{}초': '{}s', '{}초 (최고 {}초)': '{}s (best {}s)', '보상 {}배': 'Reward ×{}', '앞 코스를 먼저 깨세요': 'Locked',
  '지그재그 돌길': 'Zigzag rocks', '느린 달팽이': 'Slow snails', '굴러오는 알밤': 'Rolling chestnuts', '눈덩이': 'Snowballs', '도토리 굴리는 다람쥐': 'Acorn squirrels', '굴러오는 도토리': 'Rolling acorns', '농장 문': 'Farm Gate', '오리 가족': 'Duck Family', '굴러오는 통나무': 'Rolling logs', '떨어지는 홍시': 'Falling persimmons',
  '바위 지름길': 'Rocky shortcut', '논둑길': 'Paddy ridge', '쫓아오는 큰 눈덩이': 'Giant snowball chase', '벌떼': 'Bee swarm', '끊어진 다리': 'Broken bridge', '채소밭': 'Veggie field', '흔들다리': 'Rope Bridge', '눈보라': 'Blizzard', '안개': 'Fog', '내리막': 'Downhill', '질퍽한 길': 'Soggy road', '빙판': 'Ice', '눈더미': 'Snowdrifts',
  '장애물 없는 힐링 길': 'A calm drive, no obstacles', '{} 외 {}가지': '{} +{} more', '옆바람, 다리 {}개': 'Crosswind, bridges: {}', '다리 {}개': 'Bridges: {}', '진흙 오르막': 'Muddy climb',
  '호박': 'Pumpkin', '배추': 'Napa cabbage', '토마토': 'Tomato', '애호박': 'Zucchini', '가지': 'Eggplant', '무': 'Radish', '오이': 'Cucumber', '콩깍지': 'Pea pod', '고추': 'Chili pepper', '샤인머스캣': 'Shine Muscat grapes', '사과': 'Apple', '배': 'Pear',

  // 코스 이름과 소개
  '꿀송이농장': 'Honey Grape Farm', '새벽 텃밭': 'Garden at Dawn', '새벽 텃밭을 지나, 장독대 항아리 집까지<br>콩깍지와 토마토, 오이를 흘리지 않고 배달하세요.': 'Cross the garden at dawn to the clay jar house.<br>Deliver the peas, tomatoes and cucumbers without a spill.',
  '호박밭 널다리': 'Pumpkin Patch Planks', '해가 지기 전에 도랑을 건너, 호박 집까지<br>호박은 무거우니 다리에서 천천히 가세요.': 'Cross the ditches to the pumpkin house before sunset.<br>Pumpkins are heavy, so take the bridges slowly.',
  '달빛 배추밭': 'Moonlit Cabbages', '달이 뜬 배추밭을 지나, 불 꺼진 항아리 집까지<br>돌멩이가 길을 번갈아 막아요. 지그재그로 피해 가세요.': 'Pass the moonlit cabbages to the dark jar house.<br>Rocks block one side, then the other. Weave through.',
  '비 오는 텃밭': 'Rainy Garden', '비에 젖어 길이 질퍽하고 돌멩이도 굴러왔어요.<br>진흙 언덕은 어떤 차든 저속 기어로 올라가세요.': 'Rain has turned the road to mud and washed in some rocks.<br>Climb the muddy hill in low gear, whatever you drive.',
  '폭풍우 호박밭': 'Stormy Pumpkins', '폭풍우를 뚫고 호박 집까지 달려요.<br>바람이 세고, 다리 다섯 개는 좁고 기울었어요.': 'Push through the storm to the pumpkin house.<br>The wind is strong and the five bridges are narrow and tilted.',
  '달팽이 마실길': 'Snail Stroll', '비 갠 텃밭에 달팽이들이 마실을 나왔어요.<br>느릿느릿 건너는 달팽이를 비켜 가세요.': 'The rain has stopped and the snails are out for a stroll.<br>Steer around them as they cross, ever so slowly.',
  '데굴데굴 밤나무길': 'Tumbling Chestnut Lane', '가을 밤나무길에서 알밤이 굴러 내려와요.<br>표지판이 보이면 속도를 줄이고 틈을 노리세요.': 'Chestnuts come rolling down the autumn lane.<br>Slow down at the signs and wait for a gap.',
  '동글동글 도토리길': 'Roly-Poly Acorn Trail', '참나무 숲에서 다람쥐들이 도토리를 굴려요.<br>길 가운데서 잠깐 쉬니, 빈 쪽으로 비켜 가세요.': 'Squirrels are rolling acorns through the oak forest.<br>They rest mid-road, so pass on the open side.',
  '첫눈 온 텃밭': 'First Snow Garden', '밤새 첫눈이 내려 웅덩이까지 꽁꽁 얼었어요.<br>빙판에서는 미리 속도를 줄이고, 언덕을 오가는 눈덩이를 조심하세요.': 'First snow fell overnight and even the puddles froze.<br>Slow down before the ice and watch for snowballs on the hill.',
  '진창 마을길': 'Muddy Village Road', '길이 둘로 갈라지고 깊은 진창이 가로막아요.<br>갈림길에서는 물이 있는 쪽을 고를 수 있어요.': 'The road splits in two and deep mud blocks the way.<br>At the fork you can choose the side with water.',
  '별빛 돌밭길': 'Starlit Stones', '갈림길 두 번과 돌밭이 기다려요.<br>고개에 오르기 전에 물을 가득 보충하세요.': 'Two forks and a field of stones lie ahead.<br>Fill up with water before the climb.',
  '비바람 고갯길': 'Windswept Pass', '비바람이 몰아치고 진창이 두 곳 있어요.<br>옆바람을 버티며 천천히 다리를 건너세요.': 'Driving rain, with two stretches of deep mud.<br>Hold against the crosswind and take the bridges slowly.',
  '단풍 험한 골': 'Maple Ravine', '긴 산길에 다람쥐, 다리, 진창이 번갈아 나와요.<br>물웅덩이를 만나면 꼭 물을 보충하세요.': 'A long mountain road of squirrels, bridges and mud.<br>Refill whenever you find a puddle.',
  '꿀송이 대장정': 'The Honey Grape Trek', '갈림길을 세 번 지나는 길고 험한 배달이에요.<br>샤인머스캣을 끝까지 지켜 주세요.': 'A long, tough delivery with three forks.<br>Keep the Shine Muscat grapes safe to the end.',
  '농장 문 앞 고개': 'Farm Gate Hill', '오리 가족 산책길': 'Duck Family Walk', '데굴데굴 통나무 골': 'Rolling Log Valley', '출렁이는 새끼줄 다리': 'Swaying Rope Bridge', '안개 너머 농장': 'Farm Beyond the Fog', '고개 너머 먼 배달': 'Far Over the Hills',
  '오르막과 내리막이 이어져요. 내리막에서는 속도를 줄이세요.<br>{}': 'Hill after hill. Slow down on the way down.<br>{}',
  '농장 문이 열릴 때까지 기다리세요.': 'Wait for the farm gate to open.', '새끼 오리까지 모두 건널 때까지 기다리세요.': 'Wait until every last duckling has crossed.', '통나무가 길을 비운 뒤 지나가세요.': 'Let the log clear the road before you pass.', '흔들다리에서는 길 가운데로 천천히 달리세요.': 'Keep slow and centered on the rope bridge.', '안개 속에서는 속도를 줄이세요.': 'Slow down in the fog.', '농장 문, 오리, 통나무, 흔들다리와 안개를 차례로 만나요.': 'You will meet a gate, ducks, a log, a rope bridge and fog.',
  '갈림길 바위골': 'Rocky Fork Valley', '곧장 가면 짧지만 울퉁불퉁한 바위길, 옆으로 돌면 멀지만 편한 길이에요.<br>짐과 시간을 보고 고르세요.': 'Straight on is short but rocky. The way around is long but smooth.<br>Check your cargo and the clock, then choose.',
  '요리조리 채소밭': 'Veggie Weave', '배추, 파, 무가 줄지어 자라는 밭을 지나가요.<br>채소를 밟지 말고 빈틈으로 요리조리 빠져나가세요.': 'Drive through rows of cabbages, scallions and radishes.<br>Weave through the gaps without crushing the crops.',
  '홍시 떨어지는 감나무길': 'Persimmon Drop Lane', '감나무에서 끈적한 홍시가 떨어져요.<br>바닥의 그림자를 보고 피하고, 밟았다면 웅덩이에서 씻으세요.': 'Sticky ripe persimmons are falling from the trees.<br>Watch for their shadows. If you hit one, wash off in a puddle.',
  '가을걷이 큰길': 'Harvest Highway', '바위길과 채소밭, 감나무가 번갈아 나와요.<br>갈림길이 네 번 있으니 표지판을 잘 보세요.': 'Rocks, veggie fields and persimmon trees take turns.<br>There are four forks, so watch the signs.',
  '비 갠 바위 고개': 'Rocky Pass After Rain', '비에 젖은 바위 고개를 넘어 채소밭까지 가요.<br>진창과 통나무도 조심하세요.': 'Cross the wet, rocky pass to the veggie fields.<br>Watch out for deep mud and logs too.',
  '달밤의 감나무골': 'Persimmon Valley by Moonlight', '달빛 아래 안개가 끼고 홍시가 떨어져요.<br>천천히 가며 바닥의 그림자를 살피세요.': 'Persimmons fall through the moonlit fog.<br>Go slowly and watch for shadows on the ground.',
  '도토리 숲 미로길': 'Acorn Forest Maze', '갈림길이 일곱 번이나 나오는 숲길이에요.<br>짧은 길과 편한 길을 골라 가며 시간을 아끼세요.': 'A forest road with seven forks.<br>Pick between short and smooth to save time.',
  '꿀송이 대풍년': 'The Great Harvest', '바위길, 채소밭, 감나무가 모두 나오는 가장 긴 배달이에요.<br>물은 웅덩이가 보일 때마다 보충하세요.': 'The longest delivery yet: rocks, fields and persimmons.<br>Refill at every puddle you see.',
  '모내기 논둑길': 'Rice Paddy Ridge', '물 댄 논 사이로 난 좁은 논둑길을 지나가요.<br>끊어진 다리는 속도를 높여 단숨에 뛰어넘으세요.': 'Follow the narrow ridge between flooded rice paddies.<br>Speed up and jump the broken bridge in one go.',
  '하늘 논둑길': 'Sky-High Ridge', '언덕처럼 솟은 고가 논둑길을 오르내려요.<br>벌통 옆에서는 벌떼가 쫓아오니 멈추지 말고 달리세요.': 'Ride up and down paddy ridges as high as hills.<br>Bees give chase near the hives, so do not stop.',
  '벌떼 추격로': 'Bee Chase Road', '벌떼에게 따라잡히면 짐을 하나씩 빼앗겨요.<br>쫓기기 전에 물부터 가득 채우세요.': 'If the bees catch you, they steal your cargo bit by bit.<br>Fill up with water before the chase begins.',
  '꿀송이 명인의 길': "The Master's Road", '바람 부는 논둑길에 모든 장애물이 다 나와요.<br>느려야 할 곳과 빨라야 할 곳을 잘 구분하세요.': 'Windy ridges with every obstacle so far.<br>Know when to go slow and when to go fast.',
  '눈 덮인 논둑길': 'Snowy Paddy Ridge', '논이 꽁꽁 얼고 길에는 눈더미가 쌓였어요.<br>김이 나는 온천에서만 물을 빨리 채울 수 있어요.': 'The paddies are frozen and snow is piled on the road.<br>Only the steaming hot springs refill you quickly.',
  '눈덩이 추격 고개': 'Snowball Chase Pass', '해 질 녘 산길에서 집채만 한 눈덩이가 쫓아와요.<br>빙판에서는 살살, 눈덩이 앞에서는 힘껏 달리세요.': 'At dusk, a snowball as big as a house gives chase.<br>Go gently on ice and flat out ahead of the snowball.',
  '눈보라 속 마지막 배달': 'Last Delivery in the Blizzard', '함박눈이 펑펑 쏟아져 두텁게 쌓인 겨울 아침이에요.<br>겨울의 모든 장애물을 넘어 따뜻한 집까지 배달하세요.': 'Big flakes have piled up deep this winter morning.<br>Beat everything winter has and reach the warm house.',
  '고요한 밤 눈길': 'Silent Night Road', '함박눈이 소복소복 내리는 크리스마스 밤이에요.<br>헤드라이트를 켜고 반짝이는 트리를 따라 천천히 달려 보세요.': 'Snow falls softly on Christmas night.<br>Turn on the headlights and follow the twinkling trees.',

  // 3D 표지판과 트랙터 글자
  '통나무': 'Logs', '곧 내리막': 'Downhill', '급한 내리막': 'Steep Hill', '텃밭특급': 'EXPRESS',

  // 조작 이름과 결과
  '핸들: {}': 'Wheel: {}', '조이스틱: {}': 'Joystick: {}', '조작: {}': 'Controls: {}', '오른쪽': 'right', '왼쪽': 'left', '오른손': 'right', '왼손': 'left', '기어 레버': 'lever', '조이스틱': 'joystick',
  '시간이 다 됐어요': 'Out of time', '짐을 모두 흘렸어요': 'All the cargo is gone', '다시 도전해 보세요': 'Give it another try', '하나도 흘리지 않았어요': 'Not a single one spilled!', '{}개를 전했어요': 'Delivered: {}', '짐칸이 비어 있네요': 'The truck bed is empty',
  '새 기록! ': 'New record! ', '얼음판에 {}번 떨어짐': 'falls on ice: {}', '물에 {}번 빠짐': 'falls in water: {}',

  // 달리는 중의 안내
  '레버를 멈춤에 두면': 'Set the lever to Stop', '멈춰서 {} 꾹 누르면': 'Stop and hold {}', '물방울 버튼을': 'the drop button', 'Space를': 'Space',
  '물 보충 중! 가득 찰 때까지 {}': 'Refilling! {} until it is full', '기다리세요': 'Wait', '계속 누르세요': 'Keep holding', '여기서 {} 물이 빨리 차요': '{} here to refill fast',
  '앞에 얼지 않은 온천이 있어요. 들어가서 멈추고 물을 보충하세요': 'Hot spring ahead. Drive in, stop and refill', '앞에 물웅덩이가 있어요. 들어가서 멈추고 물을 보충하세요': 'Puddle ahead. Drive in, stop and refill',
  '눈을 녹여 물을 보충하고 있어요': 'Melting snow to refill', '맨땅에서는 물이 천천히 차요. 물웅덩이에서는 5배 빨라요': 'Refilling is slow on dry ground. It is 5× faster in a puddle',
  '물이 부족해 느려졌어요. {} 눈이 녹아 물이 차요': 'Low water, slowing down. {} to melt snow and refill', '물이 부족해요! {} 조금씩 차요': 'Low water! {} to refill slowly', '물이 부족해 느려졌어요. 다음 물웅덩이에서 꼭 보충하세요': 'Low water, slowing down. Refill at the next puddle',
  '힘이 조금 모자라요. 차고에서 부품을 달아 보세요: {}': 'Not quite enough power. Try these from the garage: {}', '지금 차로는 이 오르막을 넘기 힘들어요. {}을 추천해요': 'This truck cannot make the climb. Try {}',
  '농장 문이 열렸어요. 천천히 지나가세요': 'The gate is open. Go through slowly', '농장 문이 열릴 때까지 기다리세요': 'Wait for the farm gate to open', '새끼 오리까지 모두 건넌 뒤 출발하세요': 'Wait until every duckling has crossed', '통나무가 지나간 뒤 출발하세요': 'Wait for the log to roll past',
  '곧 급한 내리막이에요! 미리 {}': 'Steep hill ahead! {}', '레버를 저속으로 내리세요': 'Set the lever to Low', '저속 버튼을 누르고 있으세요': 'Hold the Low button', 'Shift를 눌러 저속 기어로 바꾸세요': 'Hold Shift for low gear',
  '너무 빨라요! {} 속도를 줄이세요': 'Too fast! {} to slow down', '레버를 멈춤으로 내려': 'Set the lever to Stop', '멈춤 버튼으로': 'Hold the Stop button', 'Space로': 'Hold Space', '내리막이에요. 저속 기어로 천천히 내려가세요': 'Downhill. Go down slowly in low gear',
  '좋아요! 그대로 뛰어넘으세요': 'Great! Keep going and jump!', '끊어진 다리예요! 더 빨리 달려 뛰어넘으세요': 'Broken bridge! Go faster to jump it',
  '곧 큰 눈덩이가 굴러와요! 멈추지 말고 달리세요': 'A giant snowball is coming! Do not stop', '눈덩이가 바로 뒤에 있어요! 더 빨리 달리세요': 'The snowball is right behind you! Faster!', '큰 눈덩이가 쫓아와요! 계속 달리세요': 'A giant snowball is chasing you! Keep going',
  '곧 벌떼가 쫓아와요! 멈추지 말고 달리세요': 'Bees ahead! Do not stop', '벌떼가 바로 뒤에 있어요! 더 빨리 달리세요': 'The bees are right behind you! Faster!', '벌떼가 쫓아와요! 계속 달리세요': 'The bees are chasing you! Keep going',
  '끈적한 홍시를 밟아 느려졌어요. 물웅덩이에 들어가면 씻겨요': 'Sticky persimmon! You are slower. Wash it off in a puddle', '갈림길! 곧장 가면 짧은 바위길, {}은 멀지만 편한 길이에요': 'Fork! Straight: short and rocky. To the {}: long and smooth',
  '울퉁불퉁한 바위길이에요. 천천히 가야 짐이 안 튀어요': 'Rocky road. Go slowly or the cargo will bounce out', '채소를 밟으면 느려지고 짐이 튀어요. 빈틈으로 지나가세요': 'Crops slow you down and shake the cargo. Use the gaps', '홍시가 떨어져요! 바닥의 그림자를 피하세요': 'Falling persimmons! Avoid the shadows on the ground',
  '오르막이에요. 저속 기어로 올라가세요': 'Uphill. Climb in low gear', '높은 논둑길이에요. 떨어지지 않게 가운데로 가세요': 'High ridge. Stay in the middle so you do not fall', '좁은 논둑길이에요. 굽은 길을 따라 천천히 가세요': 'Narrow ridge. Follow the bends slowly',
  '흔들다리에서는 가운데로 천천히 가세요': 'Rope bridge. Stay slow and centered', '깊은 눈더미예요. 저속 기어로 헤쳐 가세요': 'Deep snowdrift. Push through in low gear', '눈보라 때문에 앞이 안 보여요. 길 가운데를 따라 천천히 가세요': 'The blizzard hides the road. Stay slow and centered', '안개 속에서는 속도를 줄이고 길 가운데를 따라가세요': 'Fog. Slow down and stay in the middle of the road',
  '얼음판에 떨어졌어요. 앞에서 다시 출발해요': 'You fell onto the ice. Back on the road we go', '물에 빠졌어요. 앞에서 다시 출발해요': 'You fell in the water. Back on the road we go',
  '진흙 언덕이에요. 레버를 저속에서 잡고 오르세요': 'Muddy hill. Hold the lever on Low to climb', '진흙 언덕이에요. 저속 버튼을 누른 채 오르세요': 'Muddy hill. Hold the Low button to climb', '진흙 언덕이에요. Shift를 누른 채 저속 기어로 오르세요': 'Muddy hill. Hold Shift to climb in low gear',
  '돌멩이가 길을 막았어요. 빈 쪽으로 피해 가세요': 'Rocks on the road. Pass on the open side', '달팽이가 건너요. 비켜 가세요': 'Snail crossing. Steer around it', '알밤이 굴러와요. 틈을 노리세요': 'Rolling chestnuts. Wait for a gap', '눈덩이가 언덕을 오가요. 지나간 뒤에 가세요': 'Snowballs on the hill. Go after they pass', '다람쥐가 도토리를 굴려요. 빈 쪽으로 가세요': 'Squirrels rolling acorns. Take the open side', '도토리가 굴러와요. 틈을 노리세요': 'Rolling acorns. Wait for a gap',
  '빙판이에요. 살살 달리세요': 'Ice! Drive gently', '울퉁불퉁한 길이에요. 천천히 가야 짐이 안 튀어요': 'Bumpy road. Go slowly or the cargo will bounce out', '옆바람이 세요. 가운데를 지키세요': 'Strong crosswind. Hold the middle', '널다리예요. 속도를 줄이세요': 'Plank bridge. Slow down',
  '갈림길! 오른쪽은 물웅덩이, 왼쪽은 진흙길': 'Fork! Right: puddle. Left: mud', '갈림길! 왼쪽은 물웅덩이, 오른쪽은 진흙길': 'Fork! Left: puddle. Right: mud',
  '진흙길에서는 레버를 저속에서 잡고 있으세요': 'Mud. Hold the lever on Low', '진흙길에서는 저속 버튼을 누르고 있으세요': 'Mud. Hold the Low button', '진흙길에서는 Shift를 눌러 저속 기어로 가세요': 'Mud. Hold Shift for low gear',
  '레버를 전진에서 잡고 달리고, 핸들을 옆으로 밀어 방향을 바꾸세요': 'Hold the lever on Go and slide the wheel to steer', '조이스틱을 위로 밀어 달리고, 옆으로 기울여 방향을 바꾸세요': 'Push the joystick up to drive and tilt it to steer', 'W로 달리고, A와 D로 방향을 바꾸세요': 'W to drive, A and D to steer',
};

if (EN) { // index.html에 적힌 글자와 읽어 주는 이름표를 옮긴다
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const n = walk.currentNode; if (DICT[n.data]) n.data = DICT[n.data]; }
  for (const a of ['aria-label', 'title']) for (const n of document.querySelectorAll(`[${a}]`)) n.setAttribute(a, t(n.getAttribute(a)));
}

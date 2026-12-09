'use strict';
// =====================================================================
// config.js — 기획 데이터. 캐릭터 이름, 구역, 대사, 라디오, 범칙금 표를
// 여기서 고치면 게임에 바로 반영됩니다. (스토리 임무는 missions.js)
// =====================================================================

const CFG = {
  startClock: 17 * 60 + 30, // 시작 시각(분). 월요일 17:30
  minPerSec: 1,             // 현실 1초 = 게임 1분 → 하루 24분
  startMoney: 50000,
  debt: 3000000,            // 물려받은 빚
  rent: 60000,              // 매주 월요일 9시 정비소 운영비
  saveKey: 'cleancity.v1',
};

const DIFF = {
  easy:   { name: '쉬움',   fine: .5,  time: 1.3, rent: .5 },
  normal: { name: '보통',   fine: 1,   time: 1,   rent: 1 },
  hard:   { name: '어려움', fine: 1.5, time: .85, rent: 1.5 },
};

// 주인공 (자리표시 설정 — 이름·역할은 자유롭게 바꾸세요)
const CHARS = [
  { id: 'doyun', name: '도윤', role: '정비소를 물려받은 청년', shirt: 0x2e7bd6, skin: 0xf0c8a0, hair: 0x1d1a18, pants: 0x2b3a67,
    wt: 72, mu: 10, veh: 'compact', start: { x: 28.8, z: -94, h: 0 }, vpos: { x: 33.5, z: -96, h: 0 } },
];

// 탈것 성능 (차마다 개성과 약점)
const VEH = {
  compact: { name: '중고 경차 붕붕이', acc: 7.5, top: 26, brk: 20, turn: 1, len: 4.1, wid: 1.85, color: 0xe8602a, fuel: .016, grip: 1, seats: 2, note: '가속이 굼뜨지만 기름을 덜 먹어요' },
  scooter: { name: '배달 스쿠터', acc: 9, top: 16.5, brk: 15, turn: 1.4, len: 1.9, wid: .8, color: 0xf4f4f4, fuel: .007, grip: .8, seats: 1, note: '좁은 길은 최고, 빗길엔 미끄러워요' },
  sedan:   { name: '승용차', acc: 8.5, top: 30, brk: 20, turn: 1, len: 4.4, wid: 1.9, color: 0x9aa4b4, fuel: .015, grip: 1 },
  taxi:    { name: '택시', acc: 8.5, top: 30, brk: 20, turn: 1, len: 4.5, wid: 1.9, color: 0xf2b705, fuel: .015, grip: 1 },
  police:  { name: '순찰차', acc: 11, top: 33, brk: 24, turn: 1.1, len: 4.6, wid: 1.95, color: 0xf6f8fb, fuel: 0, grip: 1.15 },
  bus:     { name: '시내버스', acc: 3.6, top: 14, brk: 12, turn: .8, len: 11, wid: 2.6, color: 0x2f9e5b, fuel: 0, grip: 1 },
};

// 5개 구역 — 색감·건물·제한속도·음악 분위기가 다름
const DIST = {
  down: { name: '번화가',      lim: 50, slab: 0xb9b3a6, walls: ['#8fb0c9', '#6f8fab', '#a9bccd', '#5f7d96', '#b9c3cf'], style: 'glass', root: 62, cloth: [0x222831, 0xd6452d, 0x3aa6a6, 0xeeeeee] },
  home: { name: '주택가',      lim: 40, slab: 0xc4b8a2, walls: ['#d9b99b', '#c9a27e', '#e3cfb4', '#b88f74', '#d2c4a8'], style: 'apt',   root: 60, cloth: [0x4f9d69, 0xe0b040, 0xd66fa0, 0x8e5bd6] },
  rich: { name: '언덕 위 부촌', lim: 40, slab: 0xd8d4c8, walls: ['#f4f1ea', '#ece4d4', '#e8eef0', '#f6e9dc'],            style: 'villa', root: 65, cloth: [0xf4f1ea, 0x1d3557, 0xbfa36f, 0x2a2a2a] },
  ind:  { name: '공업단지',    lim: 60, slab: 0x9d9a93, walls: ['#8a8f96', '#7d8a82', '#9a8f7a', '#6e7780'],            style: 'ware',  root: 57, cloth: [0xf08a24, 0x2f5d8a, 0x55606b, 0xe0c040] },
  port: { name: '항구',        lim: 50, slab: 0xa9a59b, walls: ['#5d7a8c', '#8c5d4f', '#5d8c6e', '#a8925e'],            style: 'ware',  root: 55, cloth: [0x1f4e79, 0xffffff, 0xc0392b, 0x2e8b57] },
};
// 블록(i,j) → 구역. i·j는 -2..2
function distKey(i, j) {
  if (j === 2) return 'port';
  if (i === 2) return 'ind';
  if (i === -2) return 'rich';
  if (j <= -1) return 'home';
  return 'down';
}

const TRUST_NAMES = ['새내기', '동네 믿음직', '구역 스타', '시민 영웅', '시장 후보'];

// 위반 표: trust(신뢰도 변화), fine(범칙금), lv(단속 레벨, 0 = 도보 위반이라 추격 없음)
const VIOL = {
  red:   { name: '신호위반',        trust: -8,  fine: 30000, lv: 2 },
  speed: { name: '과속',            trust: -1.5, fine: 5000,  lv: 1 },
  wrong: { name: '역주행',          trust: -6,  fine: 20000, lv: 2 },
  crash: { name: '접촉 사고',       trust: -4,  fine: 10000, lv: 1 },
  hitcop:{ name: '순찰차 들이받기', trust: -10, fine: 50000, lv: 3 },
  jay:   { name: '무단횡단',        trust: -2,  fine: 20000, lv: 0 },
  pedred:{ name: '보행 신호 위반',  trust: -3,  fine: 10000, lv: 0 },
  uturn: { name: '불법 유턴',        trust: -5,  fine: 20000, lv: 1 },
  noleft:{ name: '좌회전 금지 위반', trust: -4,  fine: 20000, lv: 1 },
  yield: { name: '비보호 좌회전 양보 위반', trust: -3, fine: 20000, lv: 1 },
  sidewalk:{ name: '보도 주행',      trust: -4,  fine: 40000, lv: 1 },
  pedhit:{ name: '보행자 충격',      trust: -15, fine: 100000, lv: 2 },
  prop:  { name: '공공시설 파손',    trust: -3,  fine: 10000, lv: 1 },
};

// ===== 도로 종류 =====
// 도로 번호 k의 중심 좌표 = (k + 0.5) × 74, k = -3 ~ 2
// 'x:k' = x가 고정된 도로(지도에서 위아래로 뻗음), 'z:k' = z가 고정된 도로(지도에서 좌우로 뻗음)
// median: 중앙분리대 대로 — 가운데를 못 넘어가고, uturn에 적힌 구간(노드 n ↔ n+1 사이 한가운데)에만 유턴 구역
// oneway: 일방통행 — dir(+1/-1) 방향으로만. 반대로 가면 역주행
const ROADS = {
  'x:-1': { type: 'median', name: '시청대로', uturn: [-2, 0] },
  'z:-1': { type: 'median', name: '중앙대로', uturn: [-1, 1] },
  'x:1':  { type: 'oneway', dir: 1,  name: '항만로', to: '항구 방향' },
  'z:1':  { type: 'oneway', dir: -1, name: '공단로', to: '대관람차 방향' },
};
// 특별한 교차로 (노드 'i,j' = x 도로 번호 i, z 도로 번호 j)
// unprot: 비보호 좌회전 — 초록불에 좌회전 가능, 단 맞은편 직진 차가 먼저
// noleft: 좌회전 금지
// uturn:  유턴 허용 교차로
const IXR = {
  '0,-1': 'unprot', '-2,0': 'unprot', '1,-2': 'unprot', '-1,1': 'unprot',
  '-1,0': 'noleft', '1,0': 'noleft',
  '-1,-1': 'uturn', '0,-2': 'uturn',
};

// 랜드마크 (사진 도감 8칸)
const LANDMARKS = [
  { id: 'hall',  name: '클린 시청',        x: 0,    z: 0 },
  { id: 'wheel', name: '항구 대관람차',    x: -74,  z: 148 },
  { id: 'light', name: '방파제 등대',      x: 111,  z: 266 },
  { id: 'chim',  name: '쌍굴뚝 공장',      x: 148,  z: 0 },
  { id: 'tower', name: '언덕 전망대',      x: -148, z: -74 },
  { id: 'rival', name: '꼼수모터스',       x: 148,  z: -148 },
  { id: 'cops',  name: '클린시 경찰서',    x: 59.5, z: 59.5 },
  { id: 'chick', name: '대박치킨 본점',    x: 20,   z: -60 },
];

// 숨은 고양이 8마리
const CATS = [[-45.2, -122], [102.8, -25], [-102.8, 95], [45.2, 130], [150, 199], [111, 252], [-160, -102.8], [10, -102.8]];

// 라디오 3채널 (음악은 audio.js에서 실시간 합성)
const RADIO = [
  { name: '클린 FM 89.1', dj: '클린 FM', lines: [
    '좋은 저녁! 클린 FM입니다. 오늘도 빨간불 앞에서 멈춘 당신, 멋져요.',
    '[광고] 깜빡이 켜는 당신이 진짜 인플루언서. — 클린시 교통공단',
    '[사연] "남편이 신호 대기 중에 청혼했어요. 초록불 되자마자 출발해서 대답을 못 했대요."',
    '[광고] 대박치킨! 바삭함은 법규 위반이 아닙니다.',
    '오늘의 교통 정보, 시청 앞은… 막힙니다. 늘 막혀요. 마음을 비우세요.',
  ] },
  { name: '뽕짝고속도로 FM', dj: '뽕짝 DJ 차차', lines: [
    '자~ 뽕짝고속도로! 제한속도는 지키고 흥은 무제한!',
    '[광고] 언덕 청과 — 과속 대신 과일. 비타민은 안전운전의 기본!',
    '[사연] "택시 기사님이 신호 지키느라 늦었는데 별점 다섯 개 드렸어요. 마음이 편했거든요."',
    '[광고] 꼼수모터스 — 이건 합법이야? …(작은 목소리로) 아님.',
    '차차의 한마디! 인생은 브레이크 밟을 줄 아는 사람이 오래 간다~',
  ] },
  { name: '정비소 로-파이', dj: '로파이 탁', lines: [
    '…(엔진 소리)… 공부할 때, 정비할 때, 신호 기다릴 때 듣는 로-파이.',
    '[광고] 정비소 탁 — 고치는 건 차, 남는 건 정.',
    '[사연] "고양이가 보닛 위에서 자요. 출발을 못 하겠어요." — 그럼 쉬어 가세요.',
    '오늘 밤은 비 소식이 있어요. 빗길엔 차간거리 두 배.',
  ] },
];

// 시민톡 템플릿 — 플레이어 행동에 NPC들이 실시간 댓글
const TALK_USERS = ['동네주민_김씨', '치킨러버', '시청앞붕어빵', '부촌사모님', '공단반장', '항구갈매기', '오늘도출근', '신호등덕후', '고양이집사', '클린고딩'];
const FEED = {
  red:    ['방금 {who} 빨간불에 쌩~ 실화냐', '{who} 신호위반 목격… 실망입니다', '저 차 번호 외웠다 ㅋㅋ'],
  speed:  ['{who} 과속하는 거 봤음. 치킨 식을까 봐 그랬나', '여기 {lim}키로 구간인데요?'],
  wrong:  ['역주행 실화?? {who} 정신 차려요', '저 차 왜 거꾸로 감?'],
  crash:  ['{who} 접촉사고 냄… 다친 사람은 없대요', '쿵 소리 나서 봤더니 {who}였음'],
  jay:    ['{who} 무단횡단 목격. 횡단보도 20미터 앞인데;;', '어른이 무단횡단하면 애들이 따라 해요'],
  pedred: ['빨간불에 건넌 {who}… 다음엔 기다려요'],
  uturn:  ['{who} 중앙선 넘어서 유턴함;; 유턴 구역 저기 있는데', '방금 불법 유턴 봄. 깜빡이도 안 켬'],
  noleft: ['좌회전 금지 표지판 못 봤나요 {who}?', '{who} 좌회전 금지에서 휙~'],
  yield:  ['비보호 좌회전은 맞은편 차가 먼저예요 {who}…', '{who} 비보호에서 직진 차 앞으로 끼어듦 ㄷㄷ'],
  sidewalk:['인도로 차가 올라옴;; {who} 여기 사람 다니는 길이에요', '{who} 보도 주행 목격. 유모차 지나가던 중이었음'],
  pedhit: ['{who} 차에 사람이 치였대요… 다행히 크게 안 다쳤다고', '인도에서 사람 친 차 있음. {who}였다는 소문'],
  prop:   ['{who}가 신호등 들이받아서 쓰러뜨림 ㄷㄷ', '가로등 꺾인 거 봤어요? {who} 작품이래요'],
  good:   ['{who} 노란불에 멈추는 거 봤어요. 찐 모범시민', '오늘 {who} 덕분에 기분 좋네', '{who} 팬클럽 만들 사람?'],
  deliver:['{who}가 배달 온 치킨 아직 따뜻함 ㄷㄷ', '대박치킨 배달 기사님 친절하심'],
  help:   ['{who}가 할머니 짐 들어줌 ㅠㅠ 감동', '우리 동네에 {who} 있어서 든든'],
  flee:   ['경찰 따돌린 차 있음… 저러다 큰일 나요', '{who} 단속 피했다는 소문 돎. 진짜?'],
  sticker:['경찰한테 칭찬 스티커 받는 사람 처음 봄 ㅋㅋ {who}', '{who} 스티커 수집가 등극'],
  cat:    ['{who}가 길고양이 쓰다듬음. 고양이가 허락함. 대박', '고양이가 {who}를 간택했다'],
  rain:   ['비 온다! 택시 안 잡혀요ㅠ', '우산 없는 사람 손~'],
  rumor:  ['{who}가 꼼수모터스 심부름 했다는 소문… 진짜?', '시청 앞에 수상한 서류봉투 배달 목격ㅋ', '{who} 요즘 구만수랑 친하던데?'],
};

// 위기 대응 이벤트·승객 대사
const TAXI_LINES = {
  on:  ['시청 쪽으로 가 주세요. 천천히요, 멀미가 있어서.', '항구요! 갈매기한테 새우깡 줘야 해서.', '공업단지 부탁해요. 지각인데… 아뇨, 신호는 지키세요.', '부촌으로요. 우리 강아지 생일 파티라서.'],
  good:['운전 진짜 부드러우시네요. 팁 드릴게요!', '신호 다 지키시는 거 감동이에요.'],
  bad: ['…저 다음엔 걸어갈게요.', '급정거 때문에 커피 쏟았어요.'],
};

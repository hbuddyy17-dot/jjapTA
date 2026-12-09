'use strict';
// people.js — 사람 모델, 보도를 걷는 시민, 조력자·라이벌 NPC, 말풍선, 고양이
const LEG_G = new T.BoxGeometry(.2, .8, .22).translate(0, -.4, 0), ARM_G = new T.BoxGeometry(.14, .6, .14).translate(0, -.3, 0);
function person(o = {}) {
  const g = new T.Group(), m = M(o.shirt ?? 0x2e7bd6, { roughness: .8 }), k = M(o.skin ?? 0xf0c8a0, { roughness: .7 }), pm = M(o.pants ?? 0x2b3a67, { roughness: .9 });
  const L = (geo, mt, x, y) => { const p = new T.Group(); p.position.set(x, y, 0); add(geo, mt, 0, 0, 0, p); g.add(p); return p; };
  add(new T.BoxGeometry(.55, .65, .3), m, 0, 1.15, 0, g);
  add(new T.SphereGeometry(.17, 12, 10), k, 0, 1.62, 0, g);
  if (o.hair !== undefined) { add(new T.SphereGeometry(.18, 12, 8, 0, TAU, 0, Math.PI / 2), M(o.hair, { roughness: 1 }), 0, 1.65, -.01, g); if (o.long) add(new T.BoxGeometry(.3, .35, .1), M(o.hair), 0, 1.45, -.14, g); }
  if (o.cap) add(new T.CylinderGeometry(.2, .2, .1, 12), M(o.cap), 0, 1.78, 0, g);
  if (o.bag) add(new T.BoxGeometry(.35, .4, .18), M(o.bag), 0, 1.15, -.24, g);
  const s = o.scale || 1; g.scale.setScalar(s);
  return { g, ph: Math.random() * 6, legs: [L(LEG_G, pm, -.15, .82), L(LEG_G, pm, .15, .82)], arms: [L(ARM_G, k, -.36, 1.44), L(ARM_G, k, .36, 1.44)] };
}
function pose(p, sp, dt) {
  p.ph += sp * dt * 2.4; const a = Math.sin(p.ph) * Math.min(.8, sp * .25);
  p.legs[0].rotation.x = a; p.legs[1].rotation.x = -a; p.arms[0].rotation.x = -a; p.arms[1].rotation.x = a; p.arms[0].rotation.z = p.arms[1].rotation.z = 0;
}
// 블록(i,j) 둘레 보도 경로: s → [x, z, 진행방향]
function rp(i, j, s) {
  s = ((s % (8 * H)) + 8 * H) % (8 * H);
  const f = Math.floor(s / (2 * H)), u = s % (2 * H) - H, q = [[u, -H], [H, u], [-u, H], [-H, -u]][f];
  return [i * P + q[0], j * P + q[1], [[1, 0], [0, 1], [-1, 0], [0, -1]][f]];
}

// 말풍선 (머리 위)
const BUB = { o: null, t: 0 };
function bubble(o, text, dur = 2.6) { BUB.o = o; BUB.t = dur; $('#bubble').textContent = text; }
const _v = new T.Vector3();
function updateBubble(dt) {
  const b = $('#bubble');
  if (!BUB.o || (BUB.t -= dt) <= 0) { b.style.display = 'none'; BUB.o = null; return; }
  _v.set(BUB.o.x, (BUB.o.y || 0) + 2.2, BUB.o.z).project(cam);
  if (_v.z > 1) { b.style.display = 'none'; return; }
  b.style.display = 'block'; b.style.left = (_v.x * .5 + .5) * innerWidth + 'px'; b.style.top = (-_v.y * .5 + .5) * innerHeight + 'px';
}

const npcs = [];
function mk(o, look) {
  const p = person(look || {}); sc.add(p.g);
  const n = Object.assign(p, { x: 0, z: 0, h: 0, y: 0 }, o); npcs.push(n); n.g.position.set(n.x, 0, n.z); n.g.rotation.y = n.h; return n;
}
// 보도를 걷는 시민 — 구역별 옷 색
const CHATS = [
  n => say('길 묻는 시민', '혹시 시청이 어느 쪽인가요?', [['친절히 알려주기', once(n, 1, 0, '친절한 안내 +1')], ['모른다고 하기']]),
  n => say('짐 든 할머니', '장바구니가 너무 무거워서… 좀 도와주실래요?', [['들어드릴게요', once(n, 2, 1000, '할머니가 ₩1,000을 건넸어요 +2', 'help')], ['죄송해요, 바빠서요']]),
  n => say('수다쟁이', '신호 잘 지키는 사람 소문 들었어요. 혹시 그분 아니세요?', [['맞아요!', once(n, 1, 0, '소문난 모범 시민 +1')], ['그냥 지나가는 길이에요']]),
  n => say('동네 정보통', '팁 하나! ' + pick(TIPS), [['고마워요']]),
];
const TIPS = ['횡단보도는 초록불에만 건너면 신뢰도가 올라요.', '경찰 앞에서 빨간불에 멈추면 칭찬 스티커를 받을 수도 있어요.', '무인 단속 카메라는 교차로 모퉁이 빨간 점이 달린 기둥이에요.',
  '비 오는 날엔 택시 손님이 많아요.', '밤엔 대박치킨 야식 할증이 붙어요.', '숨은 고양이가 8마리래요. 항구 쪽도 찾아보세요.', '정비소에서 자면 아침이 되고 자동 저장돼요.', '폰 지도를 누르면 목적지를 찍을 수 있어요.'];
function once(n, t, m, f, kind) {
  return () => { if (n.done) return toast('아까 이야기했던 분이에요'); n.done = 1; addT(t); if (m) pay(m); toast(f, 'ok'); if (kind) { G.prof.help++; post(kind); } };
}
function initPeds() {
  for (let i = 0; i < 26; i++) {
    const bi = ri(-2, 2), bj = ri(-2, 2), dk = DIST[distKey(bi, bj)];
    mk({ i: bi, j: bj, s: rnd(0, 8 * H), d: Math.random() < .5 ? 1 : -1, sp: rnd(1, 1.5), talk: CHATS[i % CHATS.length], ped: 1 },
      { shirt: pick(dk.cloth), skin: Math.random() < .6 ? 0xf0c8a0 : 0xb98562, hair: pick([0x1d1a18, 0x3a2418, 0x777777]), pants: pick([0x2b3a67, 0x30343d, 0x6b5a48]), long: Math.random() < .4 });
  }
}
// 이름 있는 NPC (조력자·라이벌·가게)
const NPC = {};
function initNamed() {
  NPC.tak = mk({ st: 1, x: 28.8, z: -99, h: -Math.PI / 2, name: '탁 박사', lb: '탁 박사와 대화' }, { shirt: 0x5a6b7a, hair: 0xdddddd, cap: 0x8a1c1c, pants: 0x3a3a3a });
  NPC.owner = mk({ st: 1, x: 28.8, z: -60, h: Math.PI / 2, name: '대박치킨 사장님', lb: '사장님과 대화' }, { shirt: 0xc8321f, hair: 0x1d1a18, cap: 0xffffff });
  NPC.sera = mk({ st: 1, x: -119.2, z: -74, h: Math.PI / 2, name: '윤세라', lb: '윤세라와 대화' }, { shirt: 0x111111, hair: 0x8a1c1c, long: true, pants: 0x222222 });
  NPC.nat = mk({ st: 1, x: 28.8, z: 8, h: Math.PI / 2, name: '나특종', lb: '나특종 기자와 대화' }, { shirt: 0xe0b040, hair: 0x1d1a18, bag: 0x5a3a1a });
  NPC.gu = mk({ st: 1, x: 119.2, z: -140, h: -Math.PI / 2, name: '구만수', lb: '구만수와 대화' }, { shirt: 0x6b2fa0, hair: 0x111111, pants: 0x111111 });
  NPC.park = mk({ st: 1, x: 45.2, z: 59.5, h: -Math.PI / 2, name: '박 순경', lb: '박 순경과 대화', cop: 1 }, { shirt: 0x1d3d7a, hair: 0x1d1a18, cap: 0x14234a, pants: 0x14234a });
  NPC.parts = mk({ st: 1, x: 119.2, z: -72, h: -Math.PI / 2, name: '부품상 할아버지', lb: '부품상과 대화' }, { shirt: 0x7a5a2a, hair: 0xeeeeee });
  NPC.clerk = mk({ st: 1, x: 27.4, z: -82, h: Math.PI / 2, name: '편의점 점원' }, { shirt: 0x1f9d55, hair: 0x3a2418 });
  NPC.cust = mk({ st: 1, name: '손님', lb: '손님에게 전달' }, { shirt: 0xd66fa0, hair: 0x1d1a18, long: true }); NPC.cust.g.visible = false;
  // 도보 순찰 경찰 (번화가)
  NPC.beat = mk({ i: 0, j: 1, s: 30, d: 1, sp: 1.1, name: '도보 순찰', cop: 1, ped: 1 }, { shirt: 0x1d3d7a, cap: 0x14234a, pants: 0x14234a, hair: 0x1d1a18 });
}
function updatePeds(dt) {
  for (const n of npcs) {
    if (!n.g.visible) continue;
    setNear(n.g, Math.abs(n.x - cam.position.x) + Math.abs(n.z - cam.position.z) < 110);
    // 차에 받혀 넘어진 사람: 쓰러졌다가 일어나서 화냄
    if (n.down > 0) {
      n.down -= dt; const t = 3.2 - n.down, a = t < .35 ? (t / .35) ** 2 * 1.45 : n.down < .5 ? 1.45 * (n.down / .5) : 1.45;
      n.g.rotation.order = 'YXZ'; n.g.rotation.set(a, n.fallDir, 0); n.g.position.set(n.x, 0, n.z); pose(n, 0, dt);
      if (n.down <= 0) { n.g.rotation.x = 0; n.react = 2; bubble(n, pick(['아이고 허리야… 운전 똑바로 해요!', '보험 처리 하실 거죠?!', '인도는 사람 다니는 길이라고요!'])); }
      continue;
    }
    let sp = 0;
    if (n.ped) {
      const dp = Math.hypot(n.x - pl.x, n.z - pl.z);
      if (n.react > 0) n.react -= dt;
      else if (pl.mode === 'walk' && dp < 3.2) { n.react = 0; }
      else { n.s += n.d * n.sp * dt; sp = n.sp; }
      const q = rp(n.i, n.j, n.s); n.x = q[0]; n.z = q[1]; n.h = Math.atan2(q[2][0] * n.d, q[2][1] * n.d);
      // 신뢰도에 따라 반응하는 시민
      if (pl.mode === 'walk' && dp < 4 && !n.seen && !n.cop) {
        n.seen = 1; setTimeout(() => n.seen = 0, 40000);
        if (G.trust >= 60 && Math.random() < .5) { n.react = 2; n.wave = 2; bubble(n, pick(['어? 그 모범 시민이다!', '사인 좀 해 주세요!', '오늘도 신호 지키셨죠?'])); }
        else if (G.trust < 20 && Math.random() < .5) { n.react = 1.5; bubble(n, pick(['저 사람 범칙금 VIP래…', '(수군수군)', '저기요, 신호 좀…'])); }
      }
    }
    n.g.position.set(n.x, 0, n.z); n.g.rotation.y = n.react > 0 ? Math.atan2(pl.x - n.x, pl.z - n.z) : n.h; pose(n, sp, dt);
    if (n.wave > 0) { n.wave -= dt; n.arms[1].rotation.z = 2.7 + Math.sin(G.tt * 12) * .3; }
  }
}

// 숨은 고양이
const catObjs = [];
function initCats() {
  const fur = [0xf0a040, 0x333333, 0xeeeeee, 0x9a7a5a];
  CATS.forEach((c, i) => {
    const g = new T.Group(), m = M(fur[i % 4], { roughness: 1 }); g.position.set(c[0], c[1] > 195 && c[1] < 205 ? .02 : (c[1] > 205 ? .6 : .25), c[1]);
    add(new T.BoxGeometry(.28, .22, .5), m, 0, .2, 0, g); add(new T.SphereGeometry(.14, 8, 6), m, 0, .38, .28, g);
    add(new T.ConeGeometry(.05, .1, 4), m, -.07, .52, .28, g); add(new T.ConeGeometry(.05, .1, 4), m, .07, .52, .28, g);
    const tl = add(new T.BoxGeometry(.05, .05, .35), m, 0, .3, -.38, g); tl.rotation.x = .6; g.rotation.y = rnd(0, TAU); sc.add(g);
    catObjs.push({ i, x: c[0], z: c[1], g });
  });
}

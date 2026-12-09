'use strict';
// jobs.js — 반복 일감(배달·택시·주차 챌린지), 가게·정비소·벤치, 쓰레기·고양이·사진 도감, 위기 대응 이벤트

// ===== 배달 (대박치킨) =====
const JOB = { s: 0, b: null, tl: 0 };
function jobBonus() {
  const h = hour(), b = []; let m = 1;
  if (h >= 21 || h < 2) { m += .3; b.push('야식 할증 +30%'); }
  if (G.rain > .3) { m += .2; b.push('우천 할증 +20%'); }
  if (dow() >= 5) { m += .1; b.push('주말 +10%'); }
  return [m, b];
}
function deliveryTalk() {
  if (JOB.s) return say('대박치킨 사장님', '손님이 기다리잖아! 어서 가봐!', [['네!']]);
  const [m, b] = jobBonus();
  say('대박치킨 사장님', '배달 하나 있어! 제때 가져다주면 보너스 얹어줄게.' + (b.length ? ' (' + b.join(', ') + ')' : ''), [['수락할게요', () => acceptDelivery(m)], ['다음에요']]);
}
function sidewalkSpot(minD, maxD, from) {
  for (let t = 0; t < 80; t++) { const q = rp(ri(-2, 2), ri(-2, 2), rnd(0, 8 * H)); const d = Math.hypot(q[0] - from.x, q[1] - from.z); if (d > minD && d < maxD) return { x: q[0], z: q[1] }; }
  return { x: -74, z: -45.2 };
}
function acceptDelivery(m) {
  const b = sidewalkSpot(110, 260, NPC.owner);
  Object.assign(JOB, { s: 1, b, m, tl: (35 + Math.hypot(b.x - NPC.owner.x, b.z - NPC.owner.z) / 5.5) * DIFF[G.diff].time });
  Object.assign(NPC.cust, { x: b.x, z: b.z, h: 0 }); NPC.cust.g.visible = true;
  NPC.cust.talk = () => say('손님', '치킨 왔다~ 고마워요!', [['전달하기', deliver]]);
  toast('치킨을 받았어요! 손님께 전달하세요', 'ok');
}
function deliver() {
  const ok = JOB.tl > 0, pay0 = ok ? 8000 + Math.floor(JOB.tl) * 100 : 3000;
  pay(Math.round(pay0 * JOB.m)); addT(ok ? 4 : -2); G.prof.del++;
  toast(ok ? '배달 완료! ' + won(pay0 * JOB.m) : '지각 배달… ' + won(pay0 * JOB.m) + ' · 신뢰도 -2', ok ? 'ok' : 'bad'); if (ok) { post('deliver'); sfx('ok'); }
  JOB.s = 0; NPC.cust.g.visible = false; NPC.cust.talk = null;
}

// ===== 택시 (윤세라 시험 후) =====
const TAXI = { on: false, fare: null, pax: null, hard: 0, crash: 0, viol: 0, wait: 0 };
const paxMesh = mk({ st: 1, name: '승객' }, { shirt: 0x6b8e23, hair: 0x1d1a18, bag: 0x333333 }); paxMesh.g.visible = false;
function taxiToggle() {
  if (!G.flags.taxi) return toast('윤세라의 시험을 통과해야 해요');
  if (pl.cfg.id !== 'doyun') return toast('택시는 {A}의 붕붕이로만 할 수 있어요');
  TAXI.on = !TAXI.on; TAXI.fare = null; TAXI.wait = 2; paxMesh.g.visible = false;
  toast(TAXI.on ? '택시 근무 시작! 손을 흔드는 승객을 찾으세요' : '택시 근무 종료', TAXI.on ? 'ok' : '');
}
function updateTaxi(dt) {
  if (!TAXI.on) return;
  if (pl.cfg.id !== 'doyun') { TAXI.on = false; paxMesh.g.visible = false; return; }
  if (!TAXI.fare) {
    if (!TAXI.pax && (TAXI.wait -= dt * (G.rain > .3 ? 2.5 : 1)) <= 0) { const s = sidewalkSpot(50, 220, pl.veh); TAXI.pax = s; Object.assign(paxMesh, { x: s.x, z: s.z }); paxMesh.g.visible = true; toast('택시 호출! 지도에 초록 점'); }
    if (TAXI.pax) {
      paxMesh.wave = 1; paxMesh.h = Math.atan2(pl.veh.x - paxMesh.x, pl.veh.z - paxMesh.z);
      if (pl.mode === 'drive' && Math.hypot(pl.veh.x - paxMesh.x, pl.veh.z - paxMesh.z) < 9 && Math.abs(pl.veh.v) < 1) {
        const d = sidewalkSpot(120, 300, paxMesh); TAXI.fare = { d, x0: paxMesh.x, z0: paxMesh.z, line: pick(TAXI_LINES.on) }; TAXI.hard = TAXI.crash = TAXI.viol = 0;
        paxMesh.g.visible = false; TAXI.pax = null; subtitle('승객', TAXI.fare.line, 5);
      }
    }
  } else if (pl.mode !== 'drive') { toast('승객이 화내며 내렸어요…', 'bad'); addT(-1); TAXI.fare = null; TAXI.wait = 8; }
  else if (Math.hypot(pl.veh.x - TAXI.fare.d.x, pl.veh.z - TAXI.fare.d.z) < 9 && Math.abs(pl.veh.v) < 1) {
    const f = TAXI.fare, dist = Math.hypot(f.d.x - f.x0, f.d.z - f.z0), base = 3800 + dist * 22, smooth = TAXI.hard === 0 && TAXI.crash === 0 && TAXI.viol === 0;
    const tip = smooth ? Math.round(base * .25) : 0, tot = Math.round(base - TAXI.crash * 1000 + tip);
    pay(Math.max(1000, tot)); addT(smooth ? 2 : -1); G.prof.taxi++;
    subtitle('승객', pick(smooth ? TAXI_LINES.good : TAXI_LINES.bad), 4);
    toast('운행 완료 ' + won(Math.max(1000, tot)) + (tip ? ' (팁 ' + won(tip) + ')' : ' · 급정거 ' + TAXI.hard + '회'), smooth ? 'ok' : 'bad');
    TAXI.fare = null; TAXI.wait = rnd(4, 9);
  }
}

// ===== 주차 (시험·챌린지 공용) =====
const PARK = { x: 0, z: 0, h: 0, on: false, t: 0 };
const parkMesh = (() => {
  const g = new T.Group(), m = new T.MeshBasicMaterial({ color: 0xffd23f });
  [[0, 2.8, 2.6, .15], [0, -2.8, 2.6, .15], [1.3, 0, .15, 5.6], [-1.3, 0, .15, 5.6]].forEach(r => add(new T.PlaneGeometry(r[2], r[3]).rotateX(-Math.PI / 2), m, r[0], .06, r[1], g, false));
  g.visible = false; sc.add(g); return g;
})();
function showPark(x, z, h) { Object.assign(PARK, { x, z, h, on: true, t: 0 }); parkMesh.position.set(x, 0, z); parkMesh.rotation.y = h; parkMesh.visible = true; }
function hidePark() { PARK.on = false; parkMesh.visible = false; }
function parkCheck(dt) {
  if (pl.mode !== 'drive') return false;
  const vh = pl.veh, dx = vh.x - PARK.x, dz = vh.z - PARK.z, fx = Math.sin(PARK.h), fz = Math.cos(PARK.h);
  const lng = dx * fx + dz * fz, lat = dx * fz - dz * fx, ang = Math.abs(angDiff(vh.h, PARK.h));
  const ok = Math.abs(lng) < 1.1 && Math.abs(lat) < .7 && ang < .22 && Math.abs(vh.v) < .3;
  PARK.t = ok ? PARK.t + dt : 0; return PARK.t > 1;
}
const CH = { on: false, tl: 0 };
function parkChallenge() {
  if (!G.flags.park) return toast('윤세라의 시험을 통과해야 해요');
  if (pl.mode !== 'drive') return toast('탈것에 탄 상태에서 시작하세요');
  if (MS.cur) return toast('진행 중인 임무가 있어요');
  for (let t = 0; t < 40; t++) {
    const k = ri(-3, 2), along = rnd(-2, 2) * P + rnd(-14, 14), vert = Math.random() < .5, dir = Math.random() < .5 ? 1 : -1;
    const x = vert ? RC(k) - dir * LANE : along, z = vert ? along : RC(k) + dir * LANE;
    const ux = ((x + P / 2) % P + P) % P - P / 2, uz = ((z + P / 2) % P + P) % P - P / 2;
    if (Math.abs(vert ? uz : ux) > 18) continue; // 교차로 근처 금지
    const d = Math.hypot(x - pl.veh.x, z - pl.veh.z); if (d < 40 || d > 170) continue;
    showPark(x, z, vert ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2)); CH.on = true; CH.tl = 30 + d / 6;
    return toast('주차 챌린지! 노란 칸에 반듯하게 ' + Math.round(CH.tl) + '초 안에', 'ok');
  }
}
function updateChallenge(dt) {
  if (!CH.on) return;
  CH.tl -= dt;
  if (CH.tl <= 0) { CH.on = false; hidePark(); toast('주차 챌린지 시간 초과!', 'bad'); return; }
  if (parkCheck(dt)) { const r = 5000 + Math.round(CH.tl) * 200; pay(r); addT(1); CH.on = false; hidePark(); toast('주차 성공! ' + won(r), 'ok'); sfx('ok'); }
}

// ===== 가게·정비소·벤치 =====
function buy(c, e, full) {
  if (G.money < c) return toast('돈이 부족해요', 'bad');
  if (pl.full > 80) pl.wt += e * .015; else pl.wt += e * .004;
  pay(-c); pl.en = Math.min(100, pl.en + e); pl.full = Math.min(100, pl.full + full); toast('냠! 체력 +' + e + ' · 포만감 +' + full, 'ok');
}
function service(k, c, get, set, r = 14) {
  const vh = pl.veh;
  if (Math.hypot(vh.x - pl.x, vh.z - pl.z) > r) return toast(pl.veh.sp.name + '을(를) 가까이 가져오세요', 'bad');
  const p = Math.round((100 - get()) * c); if (G.money < p) return toast('돈이 부족해요', 'bad');
  pay(-p); set(); toast(k + ' 완료! ' + won(p), 'ok');
}
function sleep() {
  if (PUR.lv || MS.cur) return toast('지금은 잘 수 없어요', 'bad');
  $('#fade').className = 'on'; G.paused = true;
  setTimeout(() => {
    const h = hour(), add = ((7 - h) + 24) % 24 || 24; G.clock += add * 60;
    chars.forEach(c => { c.fat = 0; c.en = 100; c.full = Math.max(10, c.full - 25); });
    pl.x = 28.8; pl.z = -94; pl.mode = 'walk'; document.body.className = 'wlk'; pl.g.visible = true;
    G.paused = false; $('#fade').className = ''; banner('좋은 아침!', DOW[dow()] + '요일 07:00 · 자동 저장', '', 3); saveGame();
  }, 900);
}
IA.push(
  { x: 28.8, z: -82, l: '편의점 들어가기', f: () => say('편의점 점원', '어서 오세요! 뭐 드릴까요?', [['음료수 ₩1,500 (체력 +40)', () => buy(1500, 40, 10)], ['삼각김밥 ₩1,200 (포만감 +30)', () => buy(1200, 25, 30)], ['도시락 ₩5,500 (포만감 +60)', () => buy(5500, 30, 60)], ['나가기']]) },
  { x: 28.8, z: -71, l: '벤치에 앉기', f: () => { pl.sit = pl.lock = 3.5; pl.en = 100; pl.fat = Math.max(0, pl.fat - 8); toast('잠시 쉬었어요. 체력 회복', 'ok'); } },
  { x: 28.8, z: -50, l: '주유소 이용', f: () => say('주유소 직원', '어서 오세요! 탈것을 주유기 옆에 대고 말 걸어 주세요.', [['주유 (₩' + Math.round((100 - pl.veh.fuel) * 150).toLocaleString() + ')', () => service('주유', 150, () => pl.veh.fuel, () => pl.veh.fuel = 100)], ['엔진 수리 (₩' + Math.round((100 - pl.veh.eng) * 300).toLocaleString() + ')', () => service('수리', 300, () => pl.veh.eng, () => pl.veh.eng = 100)], ['나가기']]) },
  { x: 59.5, z: 45.2, r: 4, l: '경찰서 체육관에서 운동', f: () => { if (pl.en < 20) return toast('너무 지쳤어요', 'bad'); pl.an = 'workout'; pl.at = pl.lock = 5; workout(4); } },
);
function workout(m) { pl.mu = Math.min(100, pl.mu + m); pl.wt = Math.max(45, pl.wt - .3); pl.en = Math.max(0, pl.en - 25); pl.full = Math.max(0, pl.full - 8); toast('운동 완료! 근육 +' + m, 'ok'); }

// ===== 쓰레기·고양이·사진 =====
const trashM = M(0x3d3a36, { roughness: 1 }), trashG = new T.BoxGeometry(.4, .25, .4);
function initLitter() {
  for (let i = 0; i < 10; i++) {
    const q = rp(ri(-2, 2), ri(-2, 2), rnd(0, 8 * H)), m = add(trashG, trashM, q[0], .38, q[1]), it = { x: q[0], z: q[1], l: '쓰레기 줍기' };
    it.f = () => { m.visible = false; it.on = false; addT(1); pay(300); toast('거리가 깨끗해졌어요 +1', 'ok'); setTimeout(() => { const q2 = rp(ri(-2, 2), ri(-2, 2), rnd(0, 8 * H)); it.x = q2[0]; it.z = q2[1]; m.position.set(q2[0], .38, q2[1]); m.visible = true; it.on = true; }, 240000); };
    IA.push(it);
  }
  catObjs.forEach(c => IA.push({ x: c.x, z: c.z, r: 2.2, l: '고양이 쓰다듬기', cond: () => true, f: () => {
    sfx('meow'); if (G.cats[c.i]) return toast('냐옹 (이미 친구예요)');
    G.cats[c.i] = 1; const n = Object.keys(G.cats).length; addT(.5); toast('숨은 고양이 ' + n + '/8 · 냐옹!', 'ok'); post('cat');
    if (n === 8) { pay(20000); banner('고양이 대장', '숨은 고양이 8마리 전부 찾음! ₩20,000', '', 4); }
  } }));
}
function takePhoto() {
  const lm = LANDMARKS.filter(l => !G.photos[l.id] && Math.hypot(l.x - pl.x, l.z - pl.z) < 60).sort((a, b) => Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z))[0];
  if (!lm) return toast(Object.keys(G.photos).length >= 8 ? '도시 도감은 이미 완성!' : '찰칵! (근처에 랜드마크가 없어요 · 도감은 랜드마크만)');
  G.photos[lm.id] = 1; const n = Object.keys(G.photos).length; toast('찰칵! 도시 도감 「' + lm.name + '」 ' + n + '/8', 'ok');
  if (n === 8) { pay(30000); banner('도감 완성', '클린 시티 랜드마크 8곳 · ₩30,000', '', 4); }
}

// ===== 위기 대응 이벤트 (미아 찾기·소매치기) =====
const EV = { next: 240, cur: null };
const kid = mk({ st: 1, name: '미아' }, { shirt: 0xffd23f, hair: 0x1d1a18, scale: .62 }); kid.g.visible = false;
const parent = mk({ st: 1, name: '부모' }, { shirt: 0x8e5bd6, hair: 0x3a2418, long: true }); parent.g.visible = false;
const thief = mk({ st: 1, name: '소매치기' }, { shirt: 0x222222, hair: 0x111111, cap: 0x111111 }); thief.g.visible = false;
function updateEvents(dt) {
  if (!EV.cur) {
    if (MS.cur || PUR.lv || pl.mode !== 'walk') return;
    if ((EV.next -= dt) > 0) return;
    EV.next = rnd(220, 380);
    const s = sidewalkSpot(14, 40, pl); if (!s) return;
    if (Math.random() < .5) {
      Object.assign(kid, { x: s.x, z: s.z }); kid.g.visible = true; EV.cur = { k: 'lost', st: 0 };
      kid.talk = () => { if (EV.cur.st) return; EV.cur.st = 1; const p = sidewalkSpot(80, 170, kid); Object.assign(parent, p); parent.g.visible = true; EV.cur.p = p; say('미아', '엄마를 잃어버렸어요… 노란 우산 든 엄마예요. 같이 찾아 주세요!', [['같이 찾자!']]); };
      kid.lb = '미아 돕기'; bubble(kid, '흑흑… 엄마…', 4); banner('위기 대응', '길 잃은 아이가 울고 있어요', '', 3);
    } else {
      const bi = blockOf(s.x), bj = blockOf(s.z);
      Object.assign(thief, { i: bi, j: bj, s: rnd(0, 8 * H), x: s.x, z: s.z }); thief.g.visible = true; EV.cur = { k: 'thief', t: 45 };
      banner('위기 대응', '“소매치기야! 잡아 주세요!” — 검은 모자를 쫓아가세요', 'bad', 3.5); thief.talk = null;
    }
    return;
  }
  const e = EV.cur;
  if (e.k === 'lost') {
    if (e.st) { // 아이가 따라옴
      const o = cur(), d = Math.hypot(o.x - kid.x, o.z - kid.z);
      if (pl.mode !== 'walk') { kid.g.visible = false; kid.x = o.x; kid.z = o.z; }
      else { kid.g.visible = true; if (d > 1.6) { kid.x += (o.x - kid.x) / d * Math.min(d - 1.4, 5 * dt); kid.z += (o.z - kid.z) / d * Math.min(d - 1.4, 5 * dt); } kid.h = Math.atan2(o.x - kid.x, o.z - kid.z); pose(kid, d > 1.7 ? 3 : 0, dt); }
      kid.g.position.set(kid.x, 0, kid.z); kid.g.rotation.y = kid.h;
      if (Math.hypot(kid.x - parent.x, kid.z - parent.z) < 4) {
        bubble(parent, '우리 아기! 정말 고맙습니다!'); addT(3); pay(5000); G.prof.help++; post('help'); toast('미아를 찾아 줬어요! 신뢰도 +3', 'ok'); sfx('ok');
        e.done = 3;
      }
    }
    if (e.done && (e.done -= dt) <= 0) { kid.g.visible = parent.g.visible = false; kid.talk = null; EV.cur = null; }
  } else if (e.k === 'thief') {
    e.t -= dt; thief.s += 4.6 * dt; const q = rp(thief.i, thief.j, thief.s); thief.x = q[0]; thief.z = q[1]; thief.h = Math.atan2(q[2][0], q[2][1]);
    thief.g.position.set(thief.x, 0, thief.z); thief.g.rotation.y = thief.h; pose(thief, 4.6, dt);
    if (pl.mode === 'walk' && Math.hypot(pl.x - thief.x, pl.z - thief.z) < 1.5) {
      thief.g.visible = false; EV.cur = null; addT(4); G.stickers++; G.prof.help++; post('help');
      banner('붙잡았다!', '경찰이 칭찬 스티커를 줬어요 · 신뢰도 +4', 'cop', 3.5); sfx('ok');
    } else if (e.t <= 0) { thief.g.visible = false; EV.cur = null; toast('소매치기를 놓쳤어요…', 'bad'); }
  }
}
function eventTarget() { const e = EV.cur; if (!e) return null; if (e.k === 'lost') return e.st ? parent : kid; return thief; }

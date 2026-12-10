'use strict';
// people.js — 사람 모델, 보도를 걷는 시민, 조력자·라이벌 NPC, 말풍선, 고양이
// ===== 얼굴 =====
// 피규어 같은 그림 얼굴: 흰자 테두리가 있는 큰 눈, 굵은 눈썹, 작은 입(덧니), 안경, 이마의 머리선.
// 머리(반지름 .17, 머리 묶음째 키움) 앞쪽에 살짝 큰 구면 조각을 씌우고 투명 캔버스 그림을 입힘
const FACE_EYES = ['toy', 'toy', 'lid', 'glass', 'dot'], FACE_MOUTH = ['smile', 'fang', 'flat', 'cat', 'o'];
const FACE_GEO = new T.SphereGeometry(.1735, 24, 16, Math.PI / 2 - .85, 1.7, .7, 1.8);
const FACE_MAT = {};
function faceMat(v, ex) {
  const key = [v.e, v.m, v.b, v.br, v.hl, ex].join(); if (FACE_MAT[key]) return FACE_MAT[key];
  const cv = cvx(128, 136, 2, (g, W, H) => {
    const ink = '#1b1a26', iris = '#262b55', ey = 32, ex2 = 27, my = 71;
    g.lineCap = 'round'; g.lineJoin = 'round';
    const ell = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); };
    // 이마의 머리선 (머리카락·모자가 없는 사람)
    if (v.hl) { g.strokeStyle = ink; g.lineWidth = 2.6; g.beginPath(); g.moveTo(36, 30); for (let i = 0; i < 5; i++) { const x = 36 + i * 13; g.quadraticCurveTo(x + 6.5, 16 - (i % 2) * 4, x + 13, 30); } g.stroke(); }
    g.translate(0, 38);   // 아래는 눈·코·입 (머리 가운데 높이)
    if (v.b) for (const s of [-1, 1]) ell(64 + s * 40, 52, 9, 5.5, 'rgba(255,90,120,.4)');
    for (const s of [-1, 1]) {
      const x = 64 + s * ex2; g.strokeStyle = ink; g.lineWidth = 4.2;
      if (ex === 'b') { g.beginPath(); g.arc(x, ey - 4, 10, .2 * Math.PI, .8 * Math.PI); g.stroke(); }
      else if (ex === 'h') { g.beginPath(); g.arc(x, ey + 5, 10, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke(); }
      else if (ex === 's') { ell(x, ey, 13, 15, '#fff'); g.lineWidth = 2.6; g.beginPath(); g.ellipse(x, ey, 13, 15, 0, 0, TAU); g.stroke(); ell(x, ey + 1, 4.2, 5, ink); }
      else if (v.e === 'toy' || v.e === 'lid') {
        // 흰자 + 까만 테두리 + 남색 눈동자 + 반짝이. lid는 윗눈꺼풀이 반쯤 덮은 시큰둥한 눈
        g.save(); if (v.e === 'lid') { g.beginPath(); g.rect(x - 20, ey - 3, 40, 30); g.clip(); }
        ell(x, ey, 13, 14.5, '#fff'); ell(x - s * 1.5, ey + 2, 9, 10.5, iris);
        ell(x - s * 4, ey - 2.5, 3.6, 3.8, '#fff'); ell(x + s * 2.5, ey + 6.5, 1.7, 1.7, 'rgba(255,255,255,.85)');
        g.lineWidth = 2.8; g.beginPath(); g.ellipse(x, ey, 13, 14.5, 0, 0, TAU); g.stroke(); g.restore();
        if (v.e === 'lid') { g.lineWidth = 4.5; g.beginPath(); g.moveTo(x - 14, ey - 3); g.lineTo(x + 14, ey - 3); g.stroke(); }
      } else {
        // 작은 까만 눈 (+ 동그란 안경)
        ell(x, ey + 1, 6.5, 8.5, ink); ell(x - 2, ey - 2.5, 2.2, 2.4, '#fff');
        if (v.e === 'glass') { g.lineWidth = 3; g.beginPath(); g.arc(x, ey + 1, 17, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(x - s * 17, ey); g.lineTo(x - s * 23, ey - 1); g.stroke(); g.beginPath(); g.moveTo(x + s * 17, ey - 1); g.lineTo(x + s * 33, ey - 4); g.stroke(); }
      }
      // 눈썹: 굵은 막대 / 화나면 기울어짐
      if (ex === 'a') { g.lineWidth = 5.5; g.beginPath(); g.moveTo(x + s * 14, ey - 22); g.lineTo(x - s * 7, ey - 15); g.stroke(); }
      else if (v.br) { g.lineWidth = 6.5; g.beginPath(); g.moveTo(x - 9, ey - 21 + s * 1.5); g.lineTo(x + 9, ey - 21 - s * 1.5); g.stroke(); }
    }
    // 입
    const m = ex === 'h' ? 'grin' : ex === 'a' ? 'frown' : ex === 's' ? 'O' : v.m;
    g.strokeStyle = ink; g.lineWidth = 3.6;
    if (m === 'smile') { g.beginPath(); g.arc(64, my - 12, 9, .25 * Math.PI, .75 * Math.PI); g.stroke(); }
    else if (m === 'fang') { g.beginPath(); g.moveTo(57, my - 4); g.lineTo(71, my - 4); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(66, my - 4); g.lineTo(70, my - 4); g.lineTo(68, my + 2); g.closePath(); g.fill(); g.lineWidth = 1.6; g.stroke(); }
    else if (m === 'frown') { g.beginPath(); g.arc(64, my + 7, 9, 1.22 * Math.PI, 1.78 * Math.PI); g.stroke(); }
    else if (m === 'flat') { g.beginPath(); g.moveTo(58, my - 3); g.lineTo(70, my - 3); g.stroke(); }
    else if (m === 'cat') { g.lineWidth = 3; g.beginPath(); g.arc(59, my - 5, 5, .1 * Math.PI, .9 * Math.PI); g.arc(69, my - 5, 5, .1 * Math.PI, .9 * Math.PI); g.stroke(); }
    else if (m === 'o' || m === 'O') ell(64, my - 2, m === 'O' ? 7.5 : 4.5, m === 'O' ? 9 : 5.5, '#4a1622');
    else { g.fillStyle = '#4a1622'; g.beginPath(); g.moveTo(52, my - 8); g.lineTo(76, my - 8); g.arc(64, my - 8, 12, 0, Math.PI); g.closePath(); g.fill(); ell(64, my + 0.5, 5.5, 3.2, '#ff8a9a'); }
  });
  return FACE_MAT[key] = new T.MeshStandardMaterial({ map: crisp(new T.CanvasTexture(cv)), transparent: true, alphaTest: .35, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 });
}
const randFace = () => ({ e: pick(FACE_EYES), m: pick(FACE_MOUTH), b: Math.random() < .5 ? 1 : 0, br: Math.random() < .35 ? 1 : 0 });
const HERO_FACE = { e: 'toy', m: 'smile', b: 1 };
// 표정 바꾸기: 'h' 웃음, 'a' 화남, 's' 깜짝 (dur초 뒤 원래대로)
function setExpr(p, ex, dur = 2) { if (!p || !p.face) return; p.expr = ex; p.exprT = dur; }
function faceTick(p, dt) {
  if (!p.face) return;
  if (p.exprT > 0 && (p.exprT -= dt) <= 0) p.expr = '';
  let ex = p.expr || 'n';
  p.blinkT -= dt; if (p.blinkT < -.13) p.blinkT = 1.5 + Math.random() * 4;
  if (ex === 'n' && p.blinkT < 0) ex = 'b';
  if (ex !== p.curEx) { p.curEx = ex; p.face.material = faceMat(p.fv, ex); }
}
// ===== 몸 (비닐 피규어) =====
// 큰 동그란 머리 + 짧고 통통한 몸: 반팔 셔츠, 반바지, 흰 양말, 뭉툭한 부츠, 엄지 달린 벙어리장갑 손, 모자(마법사·탐험가·야구), 어깨띠.
// 부위별로 한 덩어리로 합치고 색은 정점에 칠해서 모든 사람이 재질 하나를 같이 씀 → 그리기 호출이 적음
const PERSON_M = new T.MeshStandardMaterial({ vertexColors: true, roughness: .62 });
// cuts: 색이 바뀌는 높이(로컬 y) — 그 자리에 고리를 두 겹 넣어 소매 경계가 번지지 않게 함
function capsule(r, len, cap = 6, rad = 14, cuts = []) {
  const pts = [];
  for (let i = 0; i <= cap; i++) { const a = -Math.PI / 2 + Math.PI / 2 * i / cap; pts.push(new T.Vector2(Math.max(1e-4, r * Math.cos(a)), -len / 2 + r * Math.sin(a))); }
  for (const y of cuts) pts.push(new T.Vector2(r, y - .003), new T.Vector2(r, y + .003));
  for (let i = 0; i <= cap; i++) { const a = Math.PI / 2 * i / cap; pts.push(new T.Vector2(Math.max(1e-4, r * Math.cos(a)), len / 2 + r * Math.sin(a))); }
  return new T.LatheGeometry(pts, rad);
}
// 여러 도형을 정점 색과 함께 하나로 합침. parts: [geometry, 색 또는 (y) => 색]
function vgeo(parts) {
  const P = [], N = [], C = [], c = new T.Color(); let n = 0;
  for (const [geo, col] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) { c.setHex(typeof col === 'function' ? col(p[i + 1]) : col).convertSRGBToLinear(); C.push(c.r, c.g, c.b); }
    P.push(p); N.push(g.attributes.normal.array); n += p.length / 3;
  }
  const cat = A => { const out = new Float32Array(n * 3); let o = 0; for (const a of A) { out.set(a, o); o += a.length; } return out; };
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(cat(P), 3)); out.setAttribute('normal', new T.BufferAttribute(cat(N), 3)); out.setAttribute('color', new T.BufferAttribute(new Float32Array(C), 3));
  out.computeBoundingSphere(); return out;
}
// 몸통 옆모습: [높이, 반지름] — 반바지 엉덩이부터 어깨까지 (목은 큰 머리 속에 묻힘)
const TORSO_PROFILE = [[.5, 0], [.51, .15], [.545, .2], [.6, .218], [.695, .218], [.7, .219], [.701, .216], [.8, .205], [.9, .204], [.97, .19], [1.02, .15], [1.05, .08], [1.06, 0]];
const WAIST = .7, HEAD_Y = 1.3, HEAD_S = 1.94;   // 머리 반지름 .17 × 1.94 ≈ .33
// 피규어처럼 쨍한 피부색 (연두·초록·분홍·노랑·하늘·주황·보라)
const SKINS = [0xa6e34a, 0x3fcf5e, 0xf27fd6, 0xf8c93a, 0x7cc8f2, 0xff9d52, 0xb894f0];
const SHOES = [0x7a4128, 0x5a3220, 0x262a48, 0x3a3a40, 0x8a2f24];
const SHIRTS = [0xffffff, 0xd8c08f, 0xf3d26a, 0xe9e2d0];
const SHORTS = [0x2f7d3a, 0x4d6f86, 0x76a04a, 0x2b3a67, 0x8a6a48];
// 모자: 머리 단위(.17)로 만듦
function hatParts(kind, col, band) {
  const P = [];
  if (kind === 'wiz') {
    // 고깔(살짝 뒤로 젖힘) + 넓은 챙 + 고깔 겉면에 박힌 노란 별 점
    const tilt = geo => geo.rotateX(-.22).translate(0, .245, -.02);
    P.push([new T.CylinderGeometry(.27, .27, .018, 28).translate(0, .105, 0), col], [tilt(new T.ConeGeometry(.125, .3, 20, 1, true)), col],
      [new T.CylinderGeometry(.128, .128, .02, 20).translate(0, .11, 0), col]);
    for (const [a, y] of [[.5, -.08], [-.7, -.02], [.1, .05]]) { const r = .125 * (.5 - y / .3) - .004; P.push([tilt(new T.SphereGeometry(.016, 8, 6).translate(Math.sin(a) * r, y, Math.cos(a) * r)), 0xffd23f]); }
  } else if (kind === 'ranger') {
    P.push([new T.CylinderGeometry(.25, .25, .018, 28).translate(0, .1, 0), col],
      [new T.CylinderGeometry(.12, .14, .12, 20).translate(0, .165, 0), col],
      [new T.CylinderGeometry(.141, .141, .025, 20).translate(0, .125, 0), band ?? 0x5a3a22]);
  } else {
    P.push([new T.CylinderGeometry(.18, .185, .1, 20).translate(0, .14, 0), col],
      [new T.CylinderGeometry(.13, .13, .02, 14, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.4).translate(0, .1, .15), col]);
  }
  return P;
}
function person(o = {}) {
  const g = new T.Group(), shirt = o.shirt ?? pick(SHIRTS), skin = o.skin ?? pick(SKINS), pants = o.pants ?? pick(SHORTS), shoe = o.shoe ?? pick(SHOES);
  const mesh = (geo, parent, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, PERSON_M); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  // 몸통: 셔츠 + 반바지 엉덩이 (+어깨띠·가방)
  const torso = new T.LatheGeometry(TORSO_PROFILE.map(([y, r]) => new T.Vector2(Math.max(1e-4, r), y)), 20); torso.scale(1, 1, .78);
  const tp = [[torso, y => y < WAIST ? pants : shirt]];
  if (o.sash) { const t = new T.TorusGeometry(.2, .03, 6, 32); t.rotateX(Math.PI / 2); t.scale(1.3, 1, .9); t.rotateZ(.62); t.translate(0, .88, 0); tp.push([t, o.sash]); }
  if (o.bag) tp.push([new T.BoxGeometry(.3, .32, .14).translate(0, .82, -.22), o.bag]);
  mesh(vgeo(tp), g);
  // 머리: 큰 공 (+머리카락 / 모자)
  const head = new T.Group(); head.position.set(0, HEAD_Y, 0); head.scale.setScalar(HEAD_S); g.add(head);
  const hp = [[new T.SphereGeometry(.17, 28, 20), skin]];
  const hat = o.hat || (o.cap !== undefined ? 'cap' : null), hatCol = o.hatCol ?? o.cap;
  if (o.hair !== undefined && hat !== 'wiz' && hat !== 'ranger') {
    hp.push([new T.SphereGeometry(.18, 24, 10, 0, TAU, 0, Math.PI * .42).translate(0, .035, -.01), o.hair]);
    if (o.long) hp.push([capsule(.1, .12, 5, 12).scale(1.35, 1, .7).translate(0, -.07, -.12), o.hair]);
  }
  if (hat) hp.push(...hatParts(hat, hatCol ?? 0x4b2a8a, o.band));
  mesh(vgeo(hp), head);
  let fv = o.face || randFace(); if (o.hair === undefined && !hat) fv = Object.assign({}, fv, { hl: 1 });
  const face = new T.Mesh(FACE_GEO, faceMat(fv, 'n')); head.add(face);
  // 팔: 반팔 소매 + 짧은 팔 + 엄지 달린 손 (좌우가 살짝 바깥으로 벌어짐)
  const arm = sd => {
    const G2 = vgeo([[new T.SphereGeometry(.098, 14, 10).scale(1, 1.05, 1).translate(0, -.04, 0), shirt], [new T.CylinderGeometry(.094, .088, .1, 14).translate(0, -.09, 0), shirt],
      [new T.CylinderGeometry(.058, .06, .17, 12).translate(0, -.2, 0), skin], [new T.SphereGeometry(.085, 14, 10).scale(.82, 1.05, 1).translate(0, -.33, 0), skin],
      [new T.SphereGeometry(.036, 8, 6).translate(sd * -.04, -.3, .05), skin]]);
    G2.rotateZ(sd * .12); return G2;
  };
  // 다리: 반바지 + 맨다리 + 흰 양말 + 부츠(앞으로 뭉툭)
  const legG = vgeo([[new T.CylinderGeometry(.1, .108, .2, 14).translate(0, -.09, 0), pants], [new T.CylinderGeometry(.06, .06, .16, 12).translate(0, -.26, 0), skin],
    [new T.CylinderGeometry(.075, .075, .1, 14).translate(0, -.37, 0), 0xf6f6f2], [new T.CylinderGeometry(.086, .092, .08, 14).translate(0, -.45, 0), shoe],
    [new T.SphereGeometry(.1, 16, 10).scale(1.05, .62, 1.45).translate(0, -.53, .035), shoe]]);
  const limb = (geo, x, y) => { const p = new T.Group(); p.position.set(x, y, 0); mesh(geo, p); g.add(p); return p; };
  const s = o.scale || 1; g.scale.setScalar(s);
  return { g, face, fv, expr: '', exprT: 0, blinkT: Math.random() * 4, curEx: 'n', ph: Math.random() * 6,
    legs: [limb(legG, -.1, .6), limb(legG, .1, .6)], arms: [limb(arm(-1), -.255, .95), limb(arm(1), .255, .95)] };
}
function pose(p, sp, dt) {
  faceTick(p, dt);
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
// 시민 차림: 구역 색 셔츠 또는 기본 셔츠, 모자는 마법사·탐험가·야구모자·없음(머리카락 또는 그려진 머리선)
function pedLook(dk) {
  const r = Math.random(), L = { shirt: Math.random() < .5 ? pick(dk.cloth) : pick(SHIRTS), sash: Math.random() < .55 ? pick([0x2f3570, 0x3a2a6a, 0x7a2a2a]) : undefined };
  if (r < .28) { L.hat = 'wiz'; L.hatCol = pick([0x4b2a8a, 0x2c2f6e, 0x2f6b3a]); }
  else if (r < .46) { L.hat = 'ranger'; L.hatCol = pick([0xc49a5c, 0xa77c48]); }
  else if (r < .6) L.cap = pick([0xd8402c, 0x2e7bd6, 0x222222]);
  else if (r < .8) { L.hair = pick([0x1d1a18, 0x3a2418, 0x6a4a2a]); L.long = Math.random() < .4; }
  return L;
}
function initPeds() {
  for (let i = 0; i < 26; i++) {
    const bi = ri(-2, 2), bj = ri(-2, 2), dk = DIST[distKey(bi, bj)];
    mk({ i: bi, j: bj, s: rnd(0, 8 * H), d: Math.random() < .5 ? 1 : -1, sp: rnd(1, 1.5), talk: CHATS[i % CHATS.length], ped: 1 },
      pedLook(dk));
  }
}
// 이름 있는 NPC (조력자·라이벌·가게)
const NPC = {};
function initNamed() {
  NPC.tak = mk({ st: 1, x: 28.8, z: -99, h: -Math.PI / 2, name: '탁 박사', lb: '탁 박사와 대화' }, { shirt: 0xe9e2d0, skin: 0x7cc8f2, hair: 0xdddddd, cap: 0x8a1c1c, pants: 0x3a3a3a, face: { e: 'glass', m: 'smile', b: 0, br: 1 } });
  NPC.owner = mk({ st: 1, x: 28.8, z: -60, h: Math.PI / 2, name: '대박치킨 사장님', lb: '사장님과 대화' }, { shirt: 0xc8321f, skin: 0xf8c93a, cap: 0xffffff, face: { e: 'toy', m: 'cat', b: 1 } });
  NPC.sera = mk({ st: 1, x: -119.2, z: -74, h: Math.PI / 2, name: '윤세라', lb: '윤세라와 대화' }, { shirt: 0x222228, skin: 0xf27fd6, hair: 0x8a1c1c, long: true, pants: 0x222222, shoe: 0x222222, face: { e: 'lid', m: 'flat', b: 0 } });
  NPC.nat = mk({ st: 1, x: 28.8, z: 8, h: Math.PI / 2, name: '나특종', lb: '나특종 기자와 대화' }, { shirt: 0xd8c08f, skin: 0xa6e34a, hat: 'ranger', hatCol: 0xc49a5c, bag: 0x5a3a1a, sash: 0x2f3570, face: { e: 'toy', m: 'o', b: 0, br: 1 } });
  NPC.gu = mk({ st: 1, x: 119.2, z: -140, h: -Math.PI / 2, name: '구만수', lb: '구만수와 대화' }, { shirt: 0xffffff, skin: 0x3fcf5e, hat: 'wiz', hatCol: 0x3a1f6e, pants: 0x1f5a2c, shoe: 0x262a48, sash: 0x2f3570, face: { e: 'lid', m: 'fang', b: 0 } });
  NPC.park = mk({ st: 1, x: 45.2, z: 59.5, h: -Math.PI / 2, name: '박 순경', lb: '박 순경과 대화', cop: 1 }, { shirt: 0x1d3d7a, skin: 0xff9d52, cap: 0x14234a, pants: 0x14234a, sash: 0xf3d26a, face: { e: 'toy', m: 'smile', b: 1, br: 1 } });
  NPC.parts = mk({ st: 1, x: 119.2, z: -72, h: -Math.PI / 2, name: '부품상 할아버지', lb: '부품상과 대화' }, { shirt: 0xd8c08f, skin: 0xb894f0, hair: 0xeeeeee, face: { e: 'glass', m: 'flat', b: 0 } });
  NPC.clerk = mk({ st: 1, x: 27.4, z: -82, h: Math.PI / 2, name: '편의점 점원' }, { shirt: 0x1f9d55, skin: 0xf8c93a, hair: 0x3a2418 });
  NPC.cust = mk({ st: 1, name: '손님', lb: '손님에게 전달' }, { shirt: 0xf3d26a, skin: 0x7cc8f2, hair: 0x1d1a18, long: true }); NPC.cust.g.visible = false;
  // 도보 순찰 경찰 (번화가)
  NPC.beat = mk({ i: 0, j: 1, s: 30, d: 1, sp: 1.1, name: '도보 순찰', cop: 1, ped: 1 }, { shirt: 0x1d3d7a, skin: 0xa6e34a, cap: 0x14234a, pants: 0x14234a, sash: 0xf3d26a });
}
function updatePeds(dt) {
  for (const n of npcs) {
    if (!n.g.visible) continue;
    setNear(n.g, Math.abs(n.x - cam.position.x) + Math.abs(n.z - cam.position.z) < 110);
    // 차에 받혀 넘어진 사람: 쓰러졌다가 일어나서 화냄
    if (n.down > 0) {
      n.down -= dt; const t = 3.2 - n.down, a = t < .35 ? (t / .35) ** 2 * 1.45 : n.down < .5 ? 1.45 * (n.down / .5) : 1.45;
      n.g.rotation.order = 'YXZ'; n.g.rotation.set(a, n.fallDir, 0); n.g.position.set(n.x, 0, n.z); pose(n, 0, dt);
      if (n.down <= 0) { n.g.rotation.x = 0; n.react = 2; setExpr(n, 'a', 3.5); bubble(n, pick(['아이고 허리야… 운전 똑바로 해요!', '보험 처리 하실 거죠?!', '인도는 사람 다니는 길이라고요!'])); }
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
        if (G.trust >= 60 && Math.random() < .5) { n.react = 2; n.wave = 2; setExpr(n, 'h', 2.5); bubble(n, pick(['어? 그 모범 시민이다!', '사인 좀 해 주세요!', '오늘도 신호 지키셨죠?'])); }
        else if (G.trust < 20 && Math.random() < .5) { n.react = 1.5; setExpr(n, 'a', 2); bubble(n, pick(['저 사람 범칙금 VIP래…', '(수군수군)', '저기요, 신호 좀…'])); }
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

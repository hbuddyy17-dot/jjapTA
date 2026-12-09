'use strict';
// police.js — 교통 법규 판정, 목격자 시스템, 단속(추격)·정차, 칭찬 스티커, 시민 프로필
// GTA식 '수배' 틀을 뒤집은 것: 목격자가 있어야 단속되고, 도망치면 기록이 남고, 착하면 칭찬받는다.

// 목격자 찾기: 경찰 > 무인 카메라 > 시민 > 아무도 없음
function witnesses(x, z, atIX) {
  let cop = null, cd = 1e9;
  for (const v of AIV) if (v.ai.cop) { const d = Math.hypot(v.x - x, v.z - z); if (d < 55 && d < cd) { cd = d; cop = v; } }
  for (const n of npcs) if (n.cop && n.g.visible) { const d = Math.hypot(n.x - x, n.z - z); if (d < 32 && d < cd) { cd = d; cop = n; } }
  const cctv = atIX && CCTV.some(c => Math.hypot(c.x - x, c.z - z) < 16);
  let cit = 0; for (const n of npcs) if (n.ped && Math.hypot(n.x - x, n.z - z) < 30) cit++;
  for (const v of AIV) if (!v.ai.cop && Math.hypot(v.x - x, v.z - z) < 30) cit++;
  return { cop, cctv, cit };
}
function violation(kind, x, z, atIX) {
  if (PUR.lv && (kind === 'speed' || kind === 'red' || kind === 'wrong')) return; // 추격 중엔 중복 판정 안 함
  const V = VIOL[kind], w = witnesses(x, z, atIX), flagged = pl.mode === 'drive' && G.flagged[pl.veh.owner + ':' + pl.veh.type] > G.clock;
  const fine = Math.round(V.fine * fineMul() * (flagged ? 2 : 1));
  if (MS.cur) MS.cur.ctx.viol = (MS.cur.ctx.viol || 0) + 1;
  if (TAXI.on) TAXI.viol++;
  if (w.cop) {
    G.prof.seen++;
    if (pl.mode === 'drive' && V.lv) return startPursuit(V.lv, w.cop, kind);
    addT(V.trust); pay(-fine); toast('삐빅! 경찰: ' + V.name + ' 범칙금 ' + won(fine), 'cop'); if (w.cop.g) bubble(w.cop, '거기 서세요! ' + V.name + '!');
    post(kind); return;
  }
  if (w.cctv) { G.prof.seen++; addT(V.trust * .6); pay(-fine); toast('찰칵! 무인 단속 카메라 · ' + V.name + ' 과태료 ' + won(fine), 'bad'); return; }
  if (w.cit) { G.prof.seen++; addT(V.trust * .4); toast(V.name + '… 시민 ' + w.cit + '명이 목격, 시민톡에 올라갔어요', 'bad'); post(kind, { lim: curLimit() }); return; }
  G.prof.unseen++; addT(V.trust * .1); toast('아무도 못 봤지만… 양심이 찔려요 (' + V.name + ')');
}

// ===== 단속(추격) =====
const PUR = { lv: 0, t: 0, lost: 0, pull: 0, esc: 0, reason: '', cops: [] };
function startPursuit(lv, cop, kind) {
  const first = !PUR.lv;
  PUR.lv = clamp(Math.max(PUR.lv, lv) + (first ? 0 : 1), 1, 5); PUR.reason = VIOL[kind].name; PUR.kind = kind; PUR.lost = 0; PUR.pull = 0;
  if (first) { PUR.t = 0; PUR.esc = 25; PUR.cops = []; }
  let car = cop.ai ? cop : AIV.filter(v => v.ai.cop).sort((a, b) => Math.hypot(a.x - pl.veh.x, a.z - pl.veh.z) - Math.hypot(b.x - pl.veh.x, b.z - pl.veh.z))[0];
  if (car && !PUR.cops.includes(car)) { car.ai.chase = true; car.ai.follow = false; car.siren = true; PUR.cops.push(car); }
  banner('단속 중', PUR.reason + ' · 갓길에 차를 세우세요', 'cop', 3);
  toast('경찰: 앞 차량, ' + PUR.reason + '입니다! 정차하세요!', 'cop');
  AU.siren(true);
}
function addCop() {
  const c = AIV.find(v => v.ai.cop && !v.ai.chase && !v.ai.follow); if (!c) return;
  placeAI(c, true); c.ai.chase = true; c.siren = true; PUR.cops.push(c);
}
function endPursuit() {
  PUR.cops.forEach(c => { c.ai.chase = false; c.siren = false; c.ai.ph = 'road'; placeAI(c, true); });
  PUR.lv = 0; PUR.cops = []; AU.siren(false);
}
// 경찰차 운전 (목표점을 향해)
function copDrive(vh, tx, tz, vt, dt) {
  curbStep(vh, dt);
  const A = vh.ai, want = Math.atan2(tx - vh.x, tz - vh.z), e = angDiff(vh.h, want);
  let th = 0, br = 0, si = clamp(-e * 2.2, -1, 1);
  if (A.rev > 0) { A.rev -= dt; th = 0; br = 1; si = -si; }
  else { const v2 = Math.abs(e) > 1.2 ? Math.min(vt, 7) : vt; th = vh.v < v2 ? 1 : 0; br = vh.v > v2 + 2 ? 1 : 0; }
  if (Math.abs(vh.v) < .8 && th) { A.stk = (A.stk || 0) + dt; if (A.stk > 1.2) { A.rev = 1.1; A.stk = 0; } } else A.stk = 0;
  vstep(vh, th, br, si, dt); medianCollide(vh);
  for (const o of AIV) if (o !== vh && !o.ai.chase) vvCollide(vh, o);
  chars.forEach(c => vvCollide(vh, c.veh));
  vdraw(vh, dt);
}
// 도로망을 따라 목표로 가는 다음 지점
function navTarget(x, z, tx, tz) {
  if (Math.hypot(tx - x, tz - z) < 34) return [tx, tz];
  const kx = KN(x), kz = KN(z), nx = RC(kx), nz = RC(kz), tkx = KN(tx), tkz = KN(tz);
  const onV = Math.abs(x - nx) < 8, onH = Math.abs(z - nz) < 8;
  if (onV && onH) {
    if (kx === tkx && kz === tkz) return [tx, tz];
    const a = tkx - kx, b = tkz - kz;
    return Math.abs(a) >= Math.abs(b) ? [RC(kx + Math.sign(a)), nz] : [nx, RC(kz + Math.sign(b))];
  }
  if (onV) { if (kx === tkx && Math.abs(tx - nx) < 8) return [tx, tz]; const dir = Math.sign(RC(tkz) - z) || 1, k2 = clamp(dir > 0 ? Math.ceil(z / P - .5) : Math.floor(z / P - .5), -3, 2); return [nx, RC(k2)]; }
  if (onH) { if (kz === tkz && Math.abs(tz - nz) < 8) return [tx, tz]; const dir = Math.sign(RC(tkx) - x) || 1, k2 = clamp(dir > 0 ? Math.ceil(x / P - .5) : Math.floor(x / P - .5), -3, 2); return [RC(k2), nz]; }
  return [nx, nz];
}
function updatePursuit(dt) {
  // 호위(임무용) 경찰차
  for (const c of AIV) if (c.ai.follow) { const o = cur(), d = Math.hypot(o.x - c.x, o.z - c.z), t = navTarget(c.x, c.z, o.x, o.z); copDrive(c, t[0], t[1], d > 16 ? Math.max(8, (o.v || 0) + 4) : Math.max(0, (o.v || 0) - 1), dt); }
  if (!PUR.lv) return;
  PUR.t += dt; const o = cur(); let dmin = 1e9;
  for (const c of PUR.cops) {
    const d = Math.hypot(o.x - c.x, o.z - c.z); dmin = Math.min(dmin, d);
    const t = navTarget(c.x, c.z, o.x, o.z); copDrive(c, t[0], t[1], d < 14 ? Math.max(0, Math.abs(o.v || 0) - 1) : 14 + PUR.lv * 3.5, dt);
    if (pl.mode === 'drive' && vvCollide(pl.veh, c) > 4 && G.tt - (PUR.bump || 0) > 3) { PUR.bump = G.tt; PUR.lv = Math.min(5, PUR.lv + 1); toast('순찰차와 접촉! 단속 레벨 상승', 'bad'); }
  }
  const still = pl.mode !== 'drive' || Math.abs(pl.veh.v) < .6;
  PUR.pull = dmin < 24 && still ? PUR.pull + dt : 0;
  if (PUR.pull > 1.6) return pullOver();
  PUR.lost = dmin > 115 ? PUR.lost + dt : 0;
  if (PUR.lost > 12) return evade();
  if (PUR.t > PUR.esc && dmin > 24) {
    PUR.esc = PUR.t + 25; PUR.lv = Math.min(5, PUR.lv + 1); toast('정차하지 않아 도주로 판정… 단속 레벨 ' + PUR.lv, 'bad');
    if (PUR.lv >= 3 && PUR.cops.length < 2) addCop();
  }
}
function pullOver() {
  const lv = PUR.lv, base = VIOL[PUR.kind], k = pl.mode === 'drive' ? pl.veh.owner + ':' + pl.veh.type : '';
  const mul = (G.flagged[k] > G.clock ? 2 : 1) * fineMul(), fine = Math.round((base.fine + (lv - 1) * 15000) * mul);
  PUR.lv = 0; G.prof.pulled++; if (pl.mode === 'drive') pl.veh.v = 0;
  talkSeq([['박 순경', '클린시 경찰입니다. ' + base.name + ' 하셨죠? 면허증 부탁드려요.'], ['@', '(…올 것이 왔다)']], () =>
    say('박 순경', '어떻게 하시겠어요?', [
      ['네, 제 잘못입니다', () => { pay(-fine); addT(base.trust * .5); G.prof.honest++; toast('범칙금 ' + won(fine) + ' · 솔직해서 신뢰도 감점 절반', 'cop'); endPursuit(); }],
      ['변명하기', () => {
        if (Math.random() < .3) { addT(-1); bubble(cur(), '치킨이 식을까 봐…'); toast('경찰: …그럴 수 있죠. 이번만 경고!', 'cop'); }
        else { pay(-fine * 2); addT(base.trust); toast('경찰: 변명하면 범칙금 두 배입니다. ' + won(fine * 2), 'bad'); }
        endPursuit();
      }]]));
}
function evade() {
  toast('단속을 피했어요… 하지만 경찰이 이 탈것을 기억해요 (하루 동안 범칙금 2배)', 'bad');
  addT(-6); G.prof.flee++; post('flee');
  if (pl.mode === 'drive') G.flagged[pl.veh.owner + ':' + pl.veh.type] = G.clock + 1440;
  endPursuit();
}

// ===== 매 프레임 법규 판정 =====
const RULE = { over: 0, wrong: 0, sticker: -99, lastIX: false };
function curLimit() { const o = cur(); return DIST[distKey(blockOf(o.x), blockOf(o.z))].lim; }
function rules(dt) {
  const o = cur(), ux = ((o.x + P / 2) % P + P) % P - P / 2, uz = ((o.z + P / 2) % P + P) % P - P / 2;
  const inI = Math.abs(ux) >= HB && Math.abs(uz) >= HB, onR = Math.abs(ux) >= HB || Math.abs(uz) >= HB;
  if (pl.mode === 'walk') {
    const nearCar = chars.some(c => Math.hypot(c.veh.x - o.x, c.veh.z - o.z) < 5.5); // 차에 타고 내릴 때는 무단횡단 아님
    if (onR && !pl.on && !pl.swim && o.z < 192 && !nearCar) {
      const dd = inI ? 0 : 37 - (Math.abs(ux) >= HB ? Math.abs(uz) : Math.abs(ux));
      if (dd > 11) { if (G.tt > pl.jw) { pl.jw = G.tt + 3; violation('jay', o.x, o.z); } }
      else { const s = ls(pl.ax, G.tt); if (s === 'r') violation('pedred', o.x, o.z, true); else if (s === 'g') addT(.3); }
    }
    pl.on = onR; RULE.over = 0; return;
  }
  if (pl.mode !== 'drive') return;
  const vh = pl.veh, fx = Math.sin(vh.h), fz = Math.cos(vh.h);
  // 신호
  if (inI && !vh.inI && Math.abs(vh.v) > 1) {
    const ax = Math.abs(fx) > Math.abs(fz) ? 'x' : 'z', s = ls(ax, G.tt);
    if (s === 'r') violation('red', vh.x, vh.z, true);
    else if (s === 'g') { addT(.5); G.prof.obey++; if (MS.cur) MS.cur.ctx.green = (MS.cur.ctx.green || 0) + 1; }
  }
  vh.inI = inI;
  roadRules(dt, vh, inI, onR); // 유턴·비보호 좌회전·좌회전 금지·일방통행 안내
  // 빨간불 정지선 앞에서 기다리기 → 경찰이 보면 칭찬 스티커
  if (Math.abs(vh.v) < .4 && !inI) {
    const cx = RC(KN(vh.x)), cz = RC(KN(vh.z)), rx = cx - vh.x, rz = cz - vh.z, f = rx * fx + rz * fz, lat = Math.abs(rx * fz - rz * fx);
    const ax = Math.abs(fx) > Math.abs(fz) ? 'x' : 'z';
    if (f > 9 && f < 24 && lat < 7 && ls(ax, G.tt) === 'r' && G.tt - RULE.sticker > 90) {
      const w = witnesses(vh.x, vh.z);
      if (w.cop && !PUR.lv) { RULE.sticker = G.tt; G.stickers++; addT(2); toast('경찰관이 엄지척! 칭찬 스티커 +1 (총 ' + G.stickers + '장)', 'cop'); post('sticker'); if (w.cop.g) bubble(w.cop, '모범 운전 최고!'); }
    }
  }
  // 과속
  const kmh = Math.abs(vh.v) * 3.6, lim = curLimit();
  RULE.over = kmh > lim + 6 ? RULE.over + dt : 0;
  if (RULE.over > 1.5) { RULE.over = -3; violation('speed', vh.x, vh.z); }
  // 역주행 (우측 통행)
  if (!inI && onR && vh.v > 3) {
    const vert = Math.abs(ux) >= HB, al = vert ? Math.abs(fz) : Math.abs(fx);
    if (al > .8) {
      const sgn = vert ? Math.sign(fz) : Math.sign(fx), off = vert ? (vh.x - RC(KN(vh.x))) : (vh.z - RC(KN(vh.z)));
      const ow = onewayDir(vert, vh.x, vh.z), right = ow ? (sgn === ow ? 9 : -9) : vert ? -sgn * off : sgn * off; // 오른쪽 차선이면 + (일방통행은 방향만 봄)
      RULE.wrong = right < -1.2 ? RULE.wrong + dt : 0;
      if (RULE.wrong > 2.2 && G.tt > (RULE.wcd || 0)) { RULE.wrong = 0; RULE.wcd = G.tt + 8; violation('wrong', vh.x, vh.z); }
    } else RULE.wrong = 0;
  } else RULE.wrong = 0;
}

// ===== 시민 프로필 (신뢰도와 별개로 플레이 성향을 기록) =====
function profileTitle() {
  const p = G.prof;
  if (p.flee >= 2) return ['도주 전문가 (이러면 안 돼요)', '경찰을 따돌린 기록이 있어요.'];
  if (p.seen >= 8) return ['범칙금 VIP', '경찰서에 지정석이 생길 기세.'];
  if (p.unseen > p.seen + 3) return ['아무도 안 볼 때만 위반형', '양심은 알고 있어요.'];
  if (G.stickers >= 3 && p.seen <= 1) return ['교과서 시민', '교통공단 홍보 영상 섭외 1순위.'];
  if (p.honest >= 2) return ['솔직 담백형', '잘못하면 바로 인정하는 타입.'];
  if (p.obey >= 20) return ['성실 근면형', '초록불을 사랑하는 사람.'];
  return ['평범한 새내기', '아직 도시가 당신을 지켜보는 중.'];
}

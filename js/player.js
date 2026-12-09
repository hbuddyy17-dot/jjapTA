'use strict';
// player.js — 두 주인공(전환), 걷기·달리기·점프·수영, 탑승, 대화창, 상호작용, 카메라
const chars = CHARS.map((c, i) => {
  const p = person({ shirt: c.shirt, skin: c.skin, hair: c.hair, pants: c.pants, long: c.long }); sc.add(p.g);
  const veh = makeVeh(c.veh, c.vpos.x, c.vpos.z, c.vpos.h); veh.owner = i;
  return Object.assign(p, { cfg: c, idx: i, x: c.start.x, z: c.start.z, y: 0, vy: 0, h: c.start.h, ch: c.start.h, v: 0, en: 100, fat: 15, full: 70, wt: c.wt, mu: c.mu,
    mode: 'walk', veh, ax: 'z', on: false, jw: 0, lock: 0, sit: 0, an: 0, at: 0, swim: false });
});
let pl = chars[0];
const K = {};
let sx = 0, sy = 0, gas = 0, brk = 0, auto = false, runB = 0, jumpB = 0;
const cur = () => pl.mode === 'drive' ? pl.veh : pl.mode === 'bus' ? BUS : pl;

// ===== 대화창: 여러 줄 대사 + 선택지 =====
let dlg = 0, dlgQ = null;
function say(who, txt, ch) {
  dlg = 1; $('#dn').textContent = fmt(who); $('#dt').textContent = fmt(txt); const b = $('#dc'); b.textContent = '';
  (ch && ch.length ? ch : [['계속']]).forEach(c => {
    const e = document.createElement('button'); e.textContent = fmt(c[0]); if (!ch) e.className = 'next';
    e.onclick = () => { dlg = 0; $('#dlg').style.display = 'none'; c[1] && c[1](); }; b.append(e);
  });
  $('#dlg').style.display = 'block'; b.firstChild.focus({ preventScroll: true });
}
// 대사 목록을 순서대로 → 끝나면 done
function talkSeq(lines, done) {
  let i = 0; const nx = () => { if (i >= lines.length) return done && done(); const [w, t] = lines[i++]; say(w === '@' ? pl.cfg.name : w, t, [[i < lines.length ? '계속 ▸' : '확인', nx]]); };
  nx();
}

// ===== 상호작용 목록 =====
const IA = []; // {x,z,r,l,f,on?}
function near() {
  let b = null, bd = 1e9;
  const t = (x, z, r, l, f) => { const d = Math.hypot(x - pl.x, z - pl.z); if (d < r && d < bd) { bd = d; b = { l, f }; } };
  t(pl.veh.x, pl.veh.z, pl.veh.type === 'scooter' ? 3 : 4.5, pl.veh.type === 'scooter' ? '스쿠터 타기' : '차 타기', enter);
  const other = chars[1 - pl.idx];
  if (other.mode === 'walk') t(other.x, other.z, 3, josa(other.cfg.name, '와과') + ' 시간 보내기', hangOut);
  t(other.veh.x, other.veh.z, 3.5, other.cfg.name + '의 탈것', () => toast(other.cfg.name + ': 내 거 타지 마! (남의 탈것은 안 타요)'));
  npcs.forEach(n => n.g.visible && n.talk && t(n.x, n.z, 3.3, n.lb || '대화하기', () => n.talk(n)));
  IA.forEach(i => i.on !== false && (!i.cond || i.cond()) && t(i.x, i.z, i.r || 3.2, typeof i.l === 'function' ? i.l() : i.l, i.f));
  for (const v of AIV) if (v.v < .5 && !v.ai.chase && v.type !== 'bus') t(v.x, v.z, 3.2, '차 빌려달라고 하기', () => { bubble(v, pick(['뭐요? 이건 제 차예요.', '…경찰 부를까요?', '렌터카는 항구 쪽에… 없어요.', '꿈 깨세요~'])); addT(-.2); });
  if (BUS && BUS.ai.wait > 0) t(BUS.x, BUS.z, 7, '버스 타기 (₩1,400)', boardBus);
  return b;
}
function enter() {
  pl.mode = 'drive'; document.body.className = 'drv'; pl.veh.ch = pl.veh.h; pl.g.visible = false;
  toast(pl.veh.sp.name + ' 출발! 신호와 제한속도를 지켜요');
  MS.onEnter && MS.onEnter();
}
function leave() {
  const vh = pl.veh; vh.v = 0; pl.mode = 'walk';
  pl.x = vh.x + Math.cos(vh.h) * (vh.wid / 2 + 1.2); pl.z = vh.z - Math.sin(vh.h) * (vh.wid / 2 + 1.2); pl.ch = vh.ch; pl.h = vh.h; pl.on = true;
  document.body.className = 'wlk'; gas = brk = 0; sx = sy = 0; $('#knob').style.transform = ''; pl.g.visible = true;
}
function boardBus() {
  if (G.money < 1400) return toast('버스비가 모자라요', 'bad');
  pay(-1400); pl.mode = 'bus'; pl.g.visible = false; document.body.className = 'bus'; toast('삑! 버스 탑승. 정류장에서 노란 버튼으로 내려요');
}
function leaveBus() {
  pl.mode = 'walk'; const r = rightOf(BUS.ai.d); pl.x = BUS.x + r[0] * 4; pl.z = BUS.z + r[1] * 4; pl.g.visible = true; document.body.className = 'wlk'; pl.on = false;
  toast('하차! 안녕히 가세요~');
}
// 남매 시간 보내기 (선택 관계 요소)
function hangOut() {
  const o = chars[1 - pl.idx];
  say(o.cfg.name, pick(['오빠/동생 노릇 좀 해 봐.', '뭐 해? 심심하면 같이 놀든가.', '정비소 빚은 언제 갚을 거야?']), [
    ['치킨 같이 먹기 (₩18,000)', () => { if (G.money < 18000) return toast('돈이 부족해요', 'bad'); pay(-18000); chars.forEach(c => { c.full = Math.min(100, c.full + 50); c.wt += .2; }); relUp('sib', 8, '남매 우애'); }],
    ['같이 산책하기', () => { chars.forEach(c => { c.wt = Math.max(45, c.wt - .1); c.fat = Math.max(0, c.fat - 5); }); relUp('sib', 5, '남매 우애'); }],
    ['수다 떨기', () => relUp('sib', 3, '남매 우애')], ['나중에']]);
}
function relUp(k, n, label) {
  const key = k + day(); if (G.relDay[key]) return toast('오늘은 이미 충분히 함께했어요');
  G.relDay[key] = 1; G.rel[k] = Math.min(100, G.rel[k] + n); toast(label + ' +' + n, 'ok');
}

// ===== 캐릭터 전환 (하늘로 올라갔다 내려오는 카메라) =====
const SW = { on: false, t: 0, a: null, b: null };
function canSwitch() { const inSw = MS.cur && MS.cur.st && MS.cur.st.sw; return (G.flags.sw || inSw) && !SW.on && pl.mode !== 'bus' && !PUR.lv && !dlg && (!MS.cur || inSw || MS.cur.m.free); }
function doSwitch() {
  if (!canSwitch()) { if (PUR.lv) toast('단속 중에는 전환할 수 없어요', 'bad'); else if (!G.flags.sw) toast('아직 전환할 수 없어요 (1막 진행 후 해금)'); return; }
  const from = cur(), to = chars[1 - pl.idx];
  if (pl.mode === 'drive') { pl.veh.v = 0; pl.veh.br = 1; }
  SW.on = true; SW.t = 0; SW.a = { x: from.x, z: from.z }; const tg = to.mode === 'drive' ? to.veh : to; SW.b = { x: tg.x, z: tg.z };
  gas = brk = 0; sx = sy = 0;
  pl = to; G.ci = pl.idx; document.body.className = pl.mode === 'drive' ? 'drv' : 'wlk';
  banner(pl.cfg.name, pl.cfg.role, '', 2);
}
function switchCam(dt) {
  SW.t += dt; const t = SW.t, A = SW.a, B = SW.b, top = 120;
  if (t < .7) { const k = t / .7; cam.position.set(A.x, lerp(cam.position.y, top, k * k), A.z - 2); cam.lookAt(A.x, 0, A.z); }
  else if (t < 1.5) { const k = (t - .7) / .8, e = k * k * (3 - 2 * k); cam.position.set(lerp(A.x, B.x, e), top, lerp(A.z, B.z, e) - 2); cam.lookAt(cam.position.x, 0, cam.position.z + 2); }
  else if (t < 2.2) { const k = (t - 1.5) / .7; cam.position.set(B.x, lerp(top, 6, k * (2 - k)), B.z - 2 - k * 4); cam.lookAt(B.x, 1, B.z); }
  else { SW.on = false; }
}

// ===== 걷기 =====
function onPier(x, z) { return x > PIER.x0 && x < PIER.x1 && z > 192 && z < 268; }
function walkStep(dt, c, active) {
  if (!active) { // 쉬는 캐릭터
    c.g.position.set(c.x, c.y, c.z); c.g.rotation.y = c.h; pose(c, 0, dt); c.g.visible = c.mode === 'walk'; return;
  }
  const k = (a, b) => K[a] || K[b] ? 1 : 0;
  let ix = sx + k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), iy = sy + k('ArrowUp', 'KeyW') - k('ArrowDown', 'KeyS');
  const q = Math.hypot(ix, iy); if (q > 1) { ix /= q; iy /= q; }
  if (dlg || c.lock > 0 || SW.on) { ix = iy = 0; if (c.lock > 0) c.lock -= dt; }
  const l = Math.hypot(ix, iy), swim = c.z > 206.5 && !onPier(c.x, c.z);
  const heavy = c.wt > 80 ? .85 : 1, mus = 1 + c.mu * .003, tired = c.fat > 85 ? .8 : 1;
  const run = (runB || K.ShiftLeft || K.ShiftRight) && c.en > 1 && l > .3;
  const sp = swim ? (run ? 2.6 : 1.6) : (run ? 5.6 : 2.8) * heavy * mus * tired;
  const fx = Math.sin(c.ch), fz = Math.cos(c.ch), mx = fx * iy - fz * ix, mz = fz * iy + fx * ix;
  c.x += mx * sp * dt; c.z += mz * sp * dt; c.v = l * sp;
  if (l > .05) { c.ax = Math.abs(mx) > Math.abs(mz) ? 'x' : 'z'; c.h += angDiff(c.h, Math.atan2(mx, mz)) * Math.min(1, dt * 10); }
  const drain = (run || (swim && l > .1) ? 9 : 0) * (c.wt > 78 ? 1.3 : 1) / mus;
  c.en = drain ? Math.max(0, c.en - drain * dt) : Math.min(100 - Math.max(0, c.fat - 70), c.en + (l < .1 ? 8 : 3) * (c.full < 15 ? .4 : 1) * dt);
  // 점프
  const gy = onPier(c.x, c.z) ? .6 : swim ? -1 : 0;
  if ((K.Space || jumpB) && c.y <= gy + .01 && !swim && !dlg) { c.vy = 5.4; jumpB = 0; }
  c.vy -= 16 * dt; c.y += c.vy * dt; if (c.y < gy) { c.y = swim ? lerp(c.y, gy, .2) : gy; c.vy = 0; }
  if (swim !== c.swim) { c.swim = swim; if (swim) toast('풍덩! 수영 중 (달리기 = 빠른 수영, 체력 소모)'); }
  // 건물 블록 충돌
  const bi = Math.round(c.x / P), bj = Math.round(c.z / P);
  if (Math.abs(bi) <= 2 && Math.abs(bj) <= 2) { const dx = c.x - bi * P, dz = c.z - bj * P, r = 27.4; if (Math.abs(dx) < r && Math.abs(dz) < r) { const px = r - Math.abs(dx), pz = r - Math.abs(dz); if (px < pz) c.x += Math.sign(dx || 1) * px; else c.z += Math.sign(dz || 1) * pz; } }
  for (const v of ALLV) { if (v.hidden) continue; const p = pushOut(c.x, c.z, v, .35); if (p) { c.x = p[0]; c.z = p[1]; } }
  c.x = clamp(c.x, -190, 190); c.z = clamp(c.z, -190, 300);
  // 그리기·몸짓
  c.g.position.set(c.x, c.y, c.z); c.g.rotation.y = c.h; c.g.visible = true; pose(c, c.y > gy + .05 ? 0 : c.v, dt);
  if (swim) { const a = G.tt * 5; c.arms[0].rotation.x = Math.sin(a) * 2.5; c.arms[1].rotation.x = Math.sin(a + Math.PI) * 2.5; }
  if (c.sit > 0) { c.sit -= dt; c.legs[0].rotation.x = c.legs[1].rotation.x = -1.5; c.g.position.y = -.28; }
  else if (c.at > 0) {
    c.at -= dt; const t = c.at, A = c.arms, a = c.an;
    if (a === 'wave') A[1].rotation.z = 2.7 + Math.sin(t * 12) * .3;
    else if (a === 'dance') { A[0].rotation.z = -2.6 + Math.sin(t * 9) * .5; A[1].rotation.z = 2.6 - Math.sin(t * 9) * .5; c.g.position.y += Math.abs(Math.sin(t * 9)) * .12; c.g.rotation.y += Math.sin(t * 6) * .6; }
    else if (a === 'stretch') { A[0].rotation.z = -3; A[1].rotation.z = 3; }
    else if (a === 'workout') { const s = Math.abs(Math.sin(t * 5)); A[0].rotation.x = A[1].rotation.x = -s * 2.8; c.g.position.y -= s * .25; }
    else A[0].rotation.x = A[1].rotation.x = -1.4;
  }
}
// 몸 상태: 배고픔·피로가 시간에 따라 변함
function bodyTick(dt) {
  for (const c of chars) {
    c.full = Math.max(0, c.full - dt * .06);
    c.fat = Math.min(100, c.fat + dt * .07);
  }
  if (pl.fat > 85 && !G.sleepyWarn) { G.sleepyWarn = 1; toast(pl.cfg.name + ': 졸려… 정비소에서 자고 싶다', 'bad'); }
  if (pl.full < 10 && !G.hungryWarn) { G.hungryWarn = 1; toast(pl.cfg.name + ': 배고파… 체력이 잘 안 차요', 'bad'); }
  if (pl.fat < 60) G.sleepyWarn = 0; if (pl.full > 30) G.hungryWarn = 0;
}

// ===== 운전 =====
let wrongT = 0;
function driveStep(dt) {
  const vh = pl.veh, ctl = !dlg && !SW.on && !G.paused;
  if (!ctl) { vh.v = vh.v > 0 ? Math.max(0, vh.v - 18 * dt) : Math.min(0, vh.v + 18 * dt); vstep(vh, 0, 0, 0, dt); vh.br = 1; return; }
  const th0 = ctl ? Math.max(gas, K.ArrowUp || K.KeyW ? 1 : 0) : 0, br = ctl ? Math.max(brk, K.ArrowDown || K.KeyS || K.Space ? 1 : 0) : 1;
  let th = th0; if (auto && !br && vh.v < 12.5) th = 1;
  const si = ctl ? clamp(sx + (K.ArrowRight || K.KeyD ? 1 : 0) - (K.ArrowLeft || K.KeyA ? 1 : 0), -1, 1) : 0;
  // 멈춘 뒤 브레이크를 0.6초 더 누르고 있어야 후진
  vh.revT = br && Math.abs(vh.v) < .5 ? (vh.revT || 0) + dt : 0; vh.noRev = vh.revT < .6;
  const v0 = vh.v, hitV = vstep(vh, th, br, si, dt);
  if (hitV > 3) crash(hitV, null);
  // 시민 차량·경찰차와 충돌
  for (const o of AIV) { const rel = vvCollide(vh, o); if (rel > 3) crash(rel, o); }
  const other = chars[1 - pl.idx].veh; vvCollide(vh, other);
  if ((v0 - vh.v) / dt > 11 && v0 > 6) TAXI.hard++;
  // 바다에 빠짐
  if (vh.z > 207 && !onPier(vh.x, vh.z)) sinkVeh(vh);
  vh.ch += angDiff(vh.ch, vh.h) * Math.min(1, dt * 3);
}
let lastCrash = -9;
function crash(s, o) {
  if (G.tt - lastCrash < 1.2) return; lastCrash = G.tt;
  const vh = pl.veh; vh.eng = Math.max(0, vh.eng - s * 1.5); const fee = Math.round(s * 800);
  pay(-fee); TAXI.crash++;
  if (o && o.ai) { o.ai.blk = 0; bubble(o, pick(['아니 이 양반이!', '보험 불러요!', '앞 좀 보고 다녀요!'])); }
  toast('쾅! 수리비 ' + won(fee) + ' · 엔진 ' + Math.round(vh.eng) + '%', 'bad');
  violation(o && o.ai && o.ai.cop ? 'hitcop' : 'crash', vh.x, vh.z);
}
function sinkVeh(vh) {
  const fee = 50000; pay(-fee); addT(-3);
  toast('붕붕이가 바다에 빠졌어요! 견인비 ' + won(fee), 'bad'); post('crash');
  if (pl.mode === 'drive' && pl.veh === vh) { leave(); pl.z = Math.max(pl.z, 210); }
  const c = chars[vh.owner].cfg.vpos; vh.x = c.x; vh.z = c.z; vh.h = c.h; vh.v = 0; vh.eng = Math.max(30, vh.eng - 30);
}

// ===== 카메라 =====
let camY = 0;
function camStep(dt) {
  if (SW.on) return switchCam(dt);
  const dr = pl.mode !== 'walk', o = cur();
  const cy = pl.mode === 'drive' ? pl.veh.ch : pl.mode === 'bus' ? BUS.h + camY : pl.ch;
  const big = pl.mode === 'bus' ? 2.4 : pl.veh.type === 'scooter' && dr ? .75 : 1;
  const dd = dr ? 9 * big : 5.5, tx = o.x - Math.sin(cy) * dd, tz = o.z - Math.cos(cy) * dd, f = Math.min(1, dt * 6);
  cam.position.x += (tx - cam.position.x) * f; cam.position.z += (tz - cam.position.z) * f;
  const ty = (dr ? 4.3 * Math.sqrt(big) : 2.8) + (pl.swim ? -1 : 0) + (pl.mode === 'walk' ? pl.y * .5 : 0);
  cam.position.y += (ty - cam.position.y) * f;
  cam.lookAt(o.x + Math.sin(cy) * (dr ? 5 : 0), (dr ? 1.6 : 1.3) + (pl.mode === 'walk' ? pl.y : 0), o.z + Math.cos(cy) * (dr ? 5 : 0));
  const fv = 62 + (pl.mode === 'drive' ? Math.abs(pl.veh.v) * .6 : 0);
  if (Math.abs(cam.fov - fv) > .1) { cam.fov += (fv - cam.fov) * .1; cam.updateProjectionMatrix(); }
}

'use strict';
// main.js — 입력, 시간·날씨, 저장/불러오기, 메인 루프

// ===== 입력 =====
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return; // 이름 입력 중엔 게임 조작 안 함
  K[e.code] = 1;
  if (!G.started || e.repeat) return;
  if (!$('#phone').hidden) { if (e.code === 'Escape' || e.code === 'KeyP') closePhone(); return; }
  if (e.code === 'KeyE' && !dlg) $('#act').click();
  if (e.code === 'KeyP' || e.code === 'KeyM') openPhone(e.code === 'KeyM' ? 'map' : null);
  if (e.code === 'KeyR' && pl.mode === 'drive') cycleRadio();
  if (e.code === 'KeyQ' && pl.mode === 'drive' && !dlg) toggleGear();
});
addEventListener('keyup', e => K[e.code] = 0);
addEventListener('blur', () => { for (const k in K) K[k] = 0; });
const st = $('#stick'), kn = $('#knob'); let sid = null;
function mv(e) {
  const r = st.getBoundingClientRect(), m = r.width / 2 - 32;
  let dx = (e.clientX - r.left - r.width / 2) / m, dy = pl.mode === 'walk' ? (e.clientY - r.top - r.height / 2) / m : 0;
  const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
  sx = dx; sy = -dy; kn.style.transform = 'translate(' + dx * m + 'px,' + dy * m + 'px)';
}
st.onpointerdown = e => { sid = e.pointerId; st.setPointerCapture(sid); mv(e); };
st.onpointermove = e => { if (e.pointerId === sid) mv(e); };
st.onpointerup = st.onpointercancel = () => { sid = null; sx = sy = 0; kn.style.transform = ''; };
const hold = (el, f) => { el.onpointerdown = e => { el.setPointerCapture(e.pointerId); f(1); }; el.onpointerup = el.onpointercancel = () => f(0); el.oncontextmenu = e => e.preventDefault(); };
hold($('#gas'), v => gas = v); hold($('#brk'), v => brk = v); hold($('#run'), v => runB = v);
$('#jump').onpointerdown = () => jumpB = 1;
$('#auto').onclick = e => { auto = !auto; e.target.setAttribute('aria-pressed', auto); e.target.textContent = '자동 ' + (auto ? '켬' : '끔'); };
$('#rad').onclick = cycleRadio;
$('#gear').onclick = toggleGear;
$('#ph').onclick = () => openPhone();
$('#acb').onclick = () => $('#acts').classList.toggle('on');
$('#act').onclick = () => {
  if (!G.started || dlg) return;
  if (pl.mode === 'drive') { if (Math.abs(pl.veh.v) < 2) leave(); }
  else if (pl.mode === 'bus') { if (BUS.ai.wait > 0) leaveBus(); }
  else { const b = near(); b && b.f(); }
};
const AN = { wave: 2.5, dance: 4, stretch: 2.5, photo: 1.5, workout: 5 };
$('#acts').onclick = e => {
  const a = e.target.dataset.a; if (!a || dlg || pl.mode !== 'walk' || !G.started) return;
  pl.an = a; pl.at = pl.lock = AN[a]; if (a === 'wave' || a === 'dance') setExpr(pl, 'h', AN[a]); $('#acts').classList.remove('on');
  if (a === 'wave' && npcs.some(n => n.g.visible && n.ped && !n.cop && Math.hypot(n.x - pl.x, n.z - pl.z) < 6)) { addT(.5); toast('주민이 반갑게 인사했어요 +0.5', 'ok'); }
  if (a === 'dance' && G.trust >= 40) { const n = npcs.find(n => n.ped && Math.hypot(n.x - pl.x, n.z - pl.z) < 8); if (n) bubble(n, '오~ 춤 잘 춘다!'); }
  if (a === 'workout') { if (pl.en < 20) { toast('너무 지쳤어요', 'bad'); pl.at = 0; } else workout(2); }
  if (a === 'photo') takePhoto();
};
// 화면 드래그로 시점 돌리기 (걷기·버스)
let dg = null;
cvs.addEventListener('pointerdown', e => dg = e);
cvs.addEventListener('pointermove', e => { if (dg && e.pointerId === dg.pointerId) { const d = (e.clientX - dg.clientX) * .007; if (pl.mode === 'bus') camY -= d; else pl.ch -= d; dg = e; } });
addEventListener('pointerup', () => dg = null);

// ===== 비 =====
const RAIN_N = 1400, rainGeo = new T.BufferGeometry(), rainPos = new Float32Array(RAIN_N * 6);
rainGeo.setAttribute('position', new T.BufferAttribute(rainPos, 3));
const rainL = new T.LineSegments(rainGeo, new T.LineBasicMaterial({ color: 0xaab8cc, transparent: true, opacity: .5 })); rainL.frustumCulled = false; sc.add(rainL);
for (let i = 0; i < RAIN_N; i++) { rainPos[i * 6] = rnd(-40, 40); rainPos[i * 6 + 1] = rnd(0, 30); rainPos[i * 6 + 2] = rnd(-40, 40); }
function updateRain(dt) {
  rainL.visible = G.rain > .05; if (!rainL.visible) return;
  rainL.material.opacity = G.rain * .5; const cx = cam.position.x, cz = cam.position.z;
  for (let i = 0; i < RAIN_N; i++) {
    const j = i * 6; let x = rainPos[j], y = rainPos[j + 1] - 34 * dt, z = rainPos[j + 2];
    if (y < 0 || Math.abs(x - cx) > 40 || Math.abs(z - cz) > 40) { x = cx + rnd(-40, 40); z = cz + rnd(-40, 40); y = rnd(18, 30); }
    rainPos[j] = rainPos[j + 3] = x; rainPos[j + 1] = y; rainPos[j + 4] = y + .7; rainPos[j + 2] = rainPos[j + 5] = z;
  }
  rainGeo.attributes.position.needsUpdate = true;
}
// ===== 시간·날씨·정산 =====
let lastDay = -1;
const SUN_L = new T.Vector3(), SUN_R = new T.Vector3(), SUN_U = new T.Vector3();
function updateTime(dt) {
  G.clock += dt * CFG.minPerSec;
  if ((G.wxNext -= dt) <= 0) {
    G.wxNext = rnd(150, 300); const was = G.wx; G.wx = Math.random() < .28 ? 'rain' : 'clear';
    if (G.wx === 'rain' && was !== 'rain') { toast('비가 오기 시작했어요. 빗길 조심! (택시 호출 폭증)'); post('rain'); }
  }
  G.rain += ((G.wx === 'rain' ? 1 : 0) - G.rain) * Math.min(1, dt * .15);
  // 월요일 09:00 운영비 정산
  const d = day();
  if (dow() === 0 && hour() >= 9 && G.lastRent !== d && d > 0) {
    G.lastRent = d; const r = Math.round(CFG.rent * DIFF[G.diff].rent); pay(-r);
    banner('정산일', '정비소 운영비 ' + won(r) + ' 빠져나갔어요', G.money < 0 ? 'bad' : '', 4);
    if (G.money < 0) toast('통장이 마이너스예요… 탁 박사가 한숨을 쉽니다', 'bad');
  }
  if (d !== lastDay) { if (lastDay >= 0) toast(DOW[dow()] + '요일 아침이 밝았어요' + (dow() >= 5 ? ' · 주말엔 번화가가 붐벼요' : '')); lastDay = d; }
  const h = hour(), { nf, el } = updateSky(h, G.rain);
  applyNight(nf); setWet(G.rain);
  // 그림자 떨림 방지: 해 방향은 게임 1분 단위로만 바꾸고, 그림자 중심은 그림자 텍셀 격자에 맞춤
  const o = cur(), az = (Math.round(h * 60) / 60 / 24) * TAU, L = SUN_L.set(Math.cos(az) * 70, 20 + Math.max(.12, Math.round(el * 200) / 200) * 70, Math.sin(az) * 50);
  const R = SUN_R.set(L.z, 0, -L.x).normalize(), U = SUN_U.crossVectors(L, R).normalize(), tx = 160 / sun.shadow.mapSize.x;
  const a = o.x * R.x + o.z * R.z, b = o.x * U.x + o.z * U.z, da = Math.round(a / tx) * tx - a, db = Math.round(b / tx) * tx - b;
  const cx = o.x + R.x * da + U.x * db, cy = R.y * da + U.y * db, cz = o.z + R.z * da + U.z * db;
  sun.target.position.set(cx, cy, cz); sun.position.set(cx + L.x, cy + L.y, cz + L.z);
  HEAD_M.emissiveIntensity = nf > .3 ? 3 : 1.2;
}

// ===== 그래픽 품질 =====
function applyQuality() {
  const q = G.set.q;
  ren.setPixelRatio(Math.min(devicePixelRatio, q ? 2 : 1)); ren.shadowMap.enabled = !!q; sun.castShadow = !!q; fxMaterials(q);
  sc.traverse(o => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.needsUpdate = true); } });
  resize();
}

// ===== 저장 / 불러오기 =====
function saveGame() {
  const data = {
    v: 1, G: { clock: G.clock, money: G.money, trust: G.trust, debt: G.debt, diff: G.diff, done: G.done, flags: G.flags, cats: G.cats, photos: G.photos, stickers: G.stickers,
      names: CHARS.map(c => c.name), lastRent: G.lastRent, prof: G.prof, rel: G.rel, relDay: G.relDay, feed: G.feed.slice(0, 20), flagged: G.flagged, set: G.set, wx: G.wx },
    chars: chars.map(c => ({ x: c.x, z: c.z, h: c.h, wt: c.wt, mu: c.mu, full: c.full, fat: c.fat, mode: c.mode === 'bus' ? 'walk' : c.mode,
      veh: { x: c.veh.x, z: c.veh.z, h: c.veh.h, fuel: c.veh.fuel, eng: c.veh.eng } })),
  };
  try { localStorage.setItem(CFG.saveKey, JSON.stringify(data)); } catch (e) {}
}
function loadGame() {
  let d; try { d = JSON.parse(localStorage.getItem(CFG.saveKey)); } catch (e) { return false; }
  if (!d || d.v !== 1) return false;
  Object.assign(G, d.G); if (d.G.names) applyNames(d.G.names[0]); delete G.names; G.set = Object.assign({ sb: 1, vol: .8, q: 2, radio: 0 }, d.G.set); if (!G.set.qv) { if (G.set.q === 1) G.set.q = 2; G.set.qv = 2; } // 고화질 생기기 전 저장 → 고화질로 G.prof = Object.assign({}, G.prof, d.G.prof);
  d.chars.forEach((s, i) => { const c = chars[i]; if (!c) return; Object.assign(c, { x: s.x, z: s.z, h: s.h, ch: s.h, wt: s.wt, mu: s.mu, full: s.full, fat: s.fat, mode: s.mode }); Object.assign(c.veh, s.veh); c.veh.ch = c.veh.h; });
  pl = chars[0]; delete G.ci;
  return true;
}
let hasSave = false; try { hasSave = !!localStorage.getItem(CFG.saveKey); } catch (e) {}
if (hasSave) $('#cont').hidden = false;

// ===== 시작 =====
function boot(cont) {
  if (!window.THREE) return;
  if (cont && !loadGame()) cont = false;
  $('#ov').remove(); G.started = true; auInit(); applySet('sb', G.set.sb);
  document.body.className = pl.mode === 'drive' ? 'drv' : 'wlk';
  pl.g.visible = pl.mode === 'walk';
  cam.position.set(cur().x, 4, cur().z - 8);
  if (!cont) { setTimeout(() => misStart(MISSIONS[0]), 600); }
  else banner('다시 오셨군요', DOW[dow()] + '요일 · ' + pl.cfg.name, '', 2.5);
  autosaveT = 60;
}
let autosaveT = 60;
// 새로 시작 → 이름 정하기
$('#go').onclick = () => {
  $('#ovb').hidden = true; $('#ovinfo').hidden = true; $('#names').hidden = false;
  $('#nl0').textContent = CHARS[0].role; $('#n0').value = CHARS[0].name;
  $('#n0').focus();
};
$('#names').onsubmit = e => { e.preventDefault(); applyNames($('#n0').value); boot(false); };
$('#nback').onclick = () => { $('#ovb').hidden = false; $('#ovinfo').hidden = false; $('#names').hidden = true; };
$('#cont').onclick = () => boot(true);

// 초기화
initTraffic(); initPeds(); initNamed(); initMissionNPCs(); initCats(); initLitter(); mergeStatic(); resize(); applyQuality();
G.clock = CFG.startClock; updateTime(0);
cam.position.set(20, 30, -140); cam.lookAt(28, 0, -80);

// ===== 메인 루프 =====
function step(dt) {
  if (!G.started || G.paused) return;
  G.tt += dt;
  updateTime(dt);
  bodyTick(dt);
  // 주인공들
  chars.forEach(c => { if (c !== pl && c.mode === 'walk') walkStep(dt, c, false); });
  if (pl.mode === 'walk') walkStep(dt, pl, true);
  else if (pl.mode === 'drive') driveStep(dt);
  chars.forEach(c => { if (!(pl.mode === 'drive' && c === pl)) { c.veh.v *= .9; if (Math.abs(c.veh.v) < .1) c.veh.v = 0; c.veh.br = 0; } vdraw(c.veh, dt); });
  updateTraffic(dt);
  updatePursuit(dt);
  if (pl.mode === 'bus') { $('#kmh').textContent = Math.round(BUS.v * 3.6); }
  updatePeds(dt);
  updateEvents(dt);
  rules(dt);
  misUpdate(dt);
  if (JOB.s) JOB.tl -= dt;
  updateTaxi(dt); updateChallenge(dt);
  animWorld(dt); updateRain(dt); updateProps(dt);
  camStep(dt);
  updateAudio(dt);
  if ((autosaveT -= dt) <= 0) { autosaveT = 60; if (!MS.cur && !PUR.lv) saveGame(); }
}
let last = performance.now();
(function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  step(dt);
  if (G.started) { if (typeof netUpdate === 'function') netUpdate(dt); updateHUD(dt); drawMini(); updateBubble(dt); tickNotices(dt); }
  else { cam.position.x = 20 + Math.sin(now / 6000) * 30; cam.lookAt(28, 0, -80); updateTime(dt * 0); animWorld(dt); }
  fxUpdate(dt); fxRender(dt);
})(last);

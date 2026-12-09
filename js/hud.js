'use strict';
// hud.js — 화면 정보, 미니맵(길 안내), 큰 지도, 목표 기둥
const beac = new T.Mesh(new T.CylinderGeometry(3, 3, 50, 24, 1, true), new T.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .28, depthWrite: false, side: T.DoubleSide }));
beac.position.y = 25; beac.userData.dyn = 1; sc.add(beac);
const giverBeacs = [0, 1, 2].map(() => { const m = new T.Mesh(new T.CylinderGeometry(.9, .9, 30, 12, 1, true), new T.MeshBasicMaterial({ color: 0xffa020, transparent: true, opacity: .35, depthWrite: false, side: T.DoubleSide })); m.position.y = 15; m.userData.dyn = 1; sc.add(m); return m; });

function objText() {
  const c = MS.cur;
  if (c && !c.wait) { const s = c.st; const o = typeof s.o === 'function' ? s.o(c.ctx) : s.o; return o && fmt(o); }
  return null;
}
// 지금 가야 할 곳 (우선순위: 임무 > 위기 이벤트 > 일감 > 주차 > 직접 찍은 목적지)
function curTarget() {
  const m = misTarget(); if (m) return { x: m.x, z: m.z, c: '#ffd23f' };
  const e = eventTarget(); if (e && e.g.visible !== false) return { x: e.x, z: e.z, c: '#ff8a7e' };
  if (JOB.s) return { x: JOB.b.x, z: JOB.b.z, c: '#ffd23f' };
  if (TAXI.fare) return { x: TAXI.fare.d.x, z: TAXI.fare.d.z, c: '#7ee081' };
  if (TAXI.pax) return { x: TAXI.pax.x, z: TAXI.pax.z, c: '#7ee081' };
  if (CH.on) return { x: PARK.x, z: PARK.z, c: '#ffd23f' };
  if (G.wp) return { x: G.wp.x, z: G.wp.z, c: '#c58cff' };
  return null;
}
function gpsPath(from, to) {
  const r = typeof gridRoute === 'function' && gridRoute(from, to, pl.mode === 'drive'); if (r) return r;
  const pts = [[from.x, from.z]]; let x = from.x, z = from.z;
  for (let i = 0; i < 16; i++) { const t = navTarget(x, z, to.x, to.z); pts.push(t); if (Math.hypot(t[0] - to.x, t[1] - to.z) < 1) break; x = t[0]; z = t[1]; }
  return pts;
}
const DCOL = { down: '#3a4558', home: '#4a4238', rich: '#3f4a3c', ind: '#41413f', port: '#35424a' };
function drawBase(g, scale) {
  g.fillStyle = '#2a6f97'; g.fillRect(-1000, 206, 2000, 800);
  g.fillStyle = '#b8a77a'; g.fillRect(-1000, 192, 2000, 14);
  g.fillStyle = '#8b6b4a'; g.fillRect(PIER.x0, 196, PIER.x1 - PIER.x0, 70);
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { g.fillStyle = DCOL[distKey(i, j)]; g.fillRect(i * P - 30, j * P - 30, 60, 60); }
  g.strokeStyle = '#7a8496'; g.lineWidth = 14; g.beginPath();
  for (let k = -3; k <= 2; k++) { const p = RC(k); g.moveTo(p, -200); g.lineTo(p, 192); g.moveTo(-200, p); g.lineTo(200, p); }
  g.stroke();
  if (typeof drawRoadMarks === 'function') drawRoadMarks(g);
}
function dot(g, x, z, r, col, ring) { g.fillStyle = col; g.beginPath(); g.arc(x, z, r, 0, TAU); g.fill(); if (ring) { g.strokeStyle = '#fff'; g.lineWidth = r * .35; g.stroke(); } }
function drawBlips(g, s) {
  // 임무 의뢰인
  if (!MS.cur) for (const m of MISSIONS) if (misAvail(m)) { const n = NPC[m.giver]; dot(g, n.x, n.z, 7 * s, '#ffa020', 1); }
  if (G.flags.delivery && !JOB.s) dot(g, NPC.owner.x, NPC.owner.z, 4 * s, '#c8321f');
  for (const v of AIV) if (v.ai.cop && (v.ai.chase || Math.hypot(v.x - pl.x, v.z - pl.z) < 120)) dot(g, v.x, v.z, (v.ai.chase ? 6 : 4) * s, v.ai.chase && Math.floor(G.tt * 4) % 2 ? '#ff3b30' : '#4aa3ff');
  if (BUS) dot(g, BUS.x, BUS.z, 4 * s, '#2f9e5b');
  if (typeof netBlips === 'function') netBlips(g, s);
  const t = curTarget(); if (t) dot(g, t.x, t.z, 8 * s, t.c, 1);
}
const mm = $('#mm').getContext('2d');
function drawMini() {
  const S = 240, k = S / 230, o = cur(), hh = pl.mode === 'drive' ? pl.veh.ch : pl.mode === 'bus' ? BUS.h : pl.ch, c = Math.cos(hh), s = Math.sin(hh);
  mm.setTransform(1, 0, 0, 1, 0, 0); mm.fillStyle = '#5d7a4a'; mm.fillRect(0, 0, S, S);
  const a = -k * c, b = -k * s, cc = k * s, d = -k * c; mm.setTransform(a, b, cc, d, S / 2 - (a * o.x + cc * o.z), S / 2 - (b * o.x + d * o.z));
  drawBase(mm, 1);
  const t = curTarget();
  if (t) { const pts = gpsPath(o, t); mm.strokeStyle = t.c; mm.lineWidth = 5; mm.globalAlpha = .9; mm.beginPath(); pts.forEach((p, i) => i ? mm.lineTo(p[0], p[1]) : mm.moveTo(p[0], p[1])); mm.stroke(); mm.globalAlpha = 1; }
  drawBlips(mm, 1.4);
  mm.setTransform(1, 0, 0, 1, 0, 0); mm.fillStyle = '#ff7a3d'; mm.strokeStyle = '#fff'; mm.lineWidth = 3; mm.beginPath(); mm.moveTo(S / 2, S / 2 - 16); mm.lineTo(S / 2 + 11, S / 2 + 12); mm.lineTo(S / 2 - 11, S / 2 + 12); mm.closePath(); mm.fill(); mm.stroke();
}
function drawBigMap(cv2) {
  const g = cv2.getContext('2d'), S = cv2.width, k = S / 420;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#5d7a4a'; g.fillRect(0, 0, S, S);
  g.setTransform(-k, 0, 0, -k, S / 2, S / 2); drawBase(g, 1);
  g.fillStyle = '#fff';
  drawBlips(g, 1.2);
  if (G.wp) dot(g, G.wp.x, G.wp.z, 7, '#c58cff', 1);
  const o = cur(); dot(g, o.x, o.z, 7, '#ff7a3d', 1);
  // 글자는 뒤집히지 않게 화면 좌표로
  g.setTransform(1, 0, 0, 1, 0, 0); g.font = '700 15px "Noto Sans KR",sans-serif'; g.textAlign = 'center';
  const sx2 = x => S / 2 - x * k, sz2 = z => S / 2 - z * k;
  [['down', 0, 37], ['home', 0, -111], ['rich', -148, 0], ['ind', 148, -37], ['port', 0, 148]].forEach(([d, x, z]) => { g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText(DIST[d].name, sx2(x), sz2(z)); });
  g.font = '700 12px "Noto Sans KR",sans-serif';
  LANDMARKS.forEach(l => { g.fillStyle = '#ffe9a6'; g.fillText((G.photos[l.id] ? '■ ' : '□ ') + l.name, sx2(l.x), sz2(l.z) + 16); });
}

// ===== 상단 정보 =====
let hudT = 0;
function updateHUD(dt) {
  const t = curTarget();
  beac.visible = !!t; if (t) { beac.position.x = t.x; beac.position.z = t.z; beac.material.color.set(t.c); }
  let gi = 0; if (!MS.cur) for (const m of MISSIONS) if (misAvail(m) && gi < 3) { const n = NPC[m.giver]; giverBeacs[gi].visible = true; giverBeacs[gi].position.x = n.x; giverBeacs[gi].position.z = n.z; gi++; }
  for (; gi < 3; gi++) giverBeacs[gi].visible = false;
  // 액션 버튼
  const ab = $('#act'); let tx = '-', off = 1;
  if (G.started && !dlg) {
    if (pl.mode === 'drive') { tx = '내리기'; off = Math.abs(pl.veh.v) > 2; }
    else if (pl.mode === 'bus') { tx = '버스 내리기'; off = !(BUS.ai.wait > 0); }
    else { const b = near(); tx = b ? b.l : '-'; off = !b; }
  }
  if (ab.textContent !== tx) ab.textContent = tx; ab.disabled = !!off;
  $('#ef').style.width = pl.en + '%';
  // 속도계
  const vh = pl.mode === 'bus' ? BUS : pl.veh, kmh = Math.abs(vh.v) * 3.6, lim = curLimit();
  $('#kmh').textContent = Math.round(kmh); $('#kmh').className = kmh > lim + 6 && pl.mode === 'drive' ? 'o' : ''; $('#lim').textContent = lim;
  $('#fe').textContent = pl.mode === 'bus' ? '버스 탑승 중' : '연료 ' + Math.round(vh.fuel) + '%\n엔진 ' + Math.round(vh.eng) + '%';
  if ((hudT -= dt) > 0) return; hudT = .2;
  const l = Math.min(4, Math.floor(G.trust / 20));
  $('#who').innerHTML = '<b>' + esc(pl.cfg.name) + '</b> · ' + esc(pl.mode === 'drive' ? pl.veh.sp.name : pl.swim ? '수영 중' : '도보');
  $('#ts').textContent = '★'.repeat(l + 1) + '☆'.repeat(4 - l);
  $('#tn').textContent = TRUST_NAMES[l] + ' · 신뢰도 ' + Math.round(G.trust);
  $('#tb').style.width = (l === 4 ? 100 : (G.trust % 20) * 5) + '%';
  $('#mo').textContent = won(G.money) + ' · 스티커 ' + G.stickers;
  const w = $('#want'); w.hidden = !PUR.lv; if (PUR.lv) w.textContent = '단속 ' + '■'.repeat(PUR.lv) + '□'.repeat(5 - PUR.lv) + ' · ' + PUR.reason;
  // 임무 문구
  const o = objText(), c = MS.cur;
  let m1 = '', m2 = '';
  if (o) { m1 = o; const tg = misTarget(); m2 = [c.timer > 0 ? fmtT(c.timer) : '', tg ? Math.round(Math.hypot(tg.x - cur().x, tg.z - cur().z)) + 'm' : ''].filter(Boolean).join(' · '); }
  else if (EV.cur) { m1 = EV.cur.k === 'lost' ? (EV.cur.st ? '아이를 부모에게 데려다주기' : '울고 있는 아이에게 말 걸기') : '소매치기 붙잡기 (걸어서 따라잡기)'; if (EV.cur.t) m2 = fmtT(EV.cur.t); }
  else if (JOB.s) { m1 = '치킨 배달 중'; m2 = fmtT(Math.max(0, JOB.tl)) + ' · ' + Math.round(Math.hypot(JOB.b.x - cur().x, JOB.b.z - cur().z)) + 'm · 손님에게 말 걸기'; }
  else if (TAXI.on) { m1 = TAXI.fare ? '승객을 목적지로' : TAXI.pax ? '손 흔드는 승객 태우기 (옆에 정차)' : '택시 근무 중 · 호출 대기'; }
  else if (CH.on) { m1 = '주차 챌린지'; m2 = fmtT(CH.tl); }
  $('#m1').textContent = m1; $('#m2').textContent = m2; $('#mis').style.display = m1 ? '' : 'none';
  // 위치·시간·날씨
  const d = DIST[distKey(blockOf(cur().x), blockOf(cur().z))];
  $('#loc').textContent = (cur().z > 192 ? '항구 해변' : d.name) + ' · ' + clockStr() + (G.rain > .3 ? ' · 비' : '');
  $('#ph').textContent = G.unread ? '폰 ' + G.unread : '폰';
}
const fmtT = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

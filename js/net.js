'use strict';
// net.js — 멀티플레이: 같은 링크를 연 사람끼리 같은 도시에서 서로 보이기
// 공유되는 것: 주인공 위치·자세·탈것·수배 단계·몸짓·한마디(채팅). 각자의 임무·돈·시간·교통은 각자 것.
// 플랫폼 room 기능이 없으면(파일로 열기 등) 조용히 혼자 플레이.
const NET = { room: null, on: false, peers: new Map(), seq: 0, sendT: 0, last: '', msg: null, names: new Map() };
const NET_COLORS = ['#ff7a3d', '#6ec1ff', '#c084fc', '#7ee081', '#ffd166', '#ff6b9a', '#4dd4c6', '#f4a261'];
const netCol = id => { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return NET_COLORS[h % NET_COLORS.length]; };
const netTxt = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩<>{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const netNum = (v, lo, hi, d = 0) => { v = Number(v); return Number.isFinite(v) ? clamp(v, lo, hi) : d; };

// 머리 위 글자판(이름표·말풍선) — 캔버스에 그려서 HTML로 끼어들 틈이 없음
function netLabel(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding;
  const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.renderOrder = 10; s.userData.dyn = 1; sc.add(s); return { s, c, t, key: '' };
}
function netDrawTag(L, name, col, star, hurt) {
  const key = name + col + star + hurt; if (L.key === key) return; L.key = key;
  const g = L.c.getContext('2d'), W = L.c.width, H = L.c.height; g.clearRect(0, 0, W, H);
  g.font = '900 34px "Noto Sans KR",sans-serif'; const txt = name + (star ? '  ★' + star : '');
  const tw = Math.min(W - 8, g.measureText(txt).width + 34);
  g.fillStyle = 'rgba(14,18,30,.78)'; g.beginPath(); g.roundRect ? g.roundRect((W - tw) / 2, 6, tw, H - 12, 22) : g.rect((W - tw) / 2, 6, tw, H - 12); g.fill();
  g.strokeStyle = col; g.lineWidth = 4; g.stroke();
  g.fillStyle = star ? '#ff6b6b' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, W / 2, H / 2 + 1, W - 30);
  L.t.needsUpdate = true;
}
function netDrawSay(L, text) {
  if (L.key === text) return; L.key = text;
  const g = L.c.getContext('2d'), W = L.c.width, H = L.c.height; g.clearRect(0, 0, W, H);
  g.font = '700 30px "Noto Sans KR",sans-serif';
  const tw = Math.min(W - 8, g.measureText(text).width + 36);
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect ? g.roundRect((W - tw) / 2, 4, tw, H - 22, 18) : g.rect((W - tw) / 2, 4, tw, H - 22); g.fill();
  g.beginPath(); g.moveTo(W / 2 - 12, H - 18); g.lineTo(W / 2, H - 2); g.lineTo(W / 2 + 12, H - 18); g.fill();
  g.fillStyle = '#161c30'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, (H - 18) / 2 + 4, W - 30);
  L.t.needsUpdate = true;
}

// 다른 플레이어 한 명의 화면 속 모습
function netGhost(peer) {
  const col = netCol(peer.peer);
  const o = { id: peer.peer, col, body: -1, p: null, vehs: {}, tag: netLabel(512, 72), say: netLabel(640, 96), sayT: 0, saySeq: -1, emSeq: -1, at: 0, an: '',
    x: 0, y: 0, z: 0, h: 0, tx: 0, ty: 0, tz: 0, th: 0, v: 0, m: 'walk', vt: '', fresh: true, st: {} };
  o.tag.s.scale.set(3.2, .45, 1); o.say.s.scale.set(4, .6, 1); o.say.s.visible = false;
  return o;
}
function netBody(o, c) {
  if (o.body === c && o.p) return;
  if (o.p) sc.remove(o.p.g);
  const L = CHARS[c] || CHARS[0];
  o.p = person({ shirt: parseInt(o.col.slice(1), 16), skin: L.skin, hair: L.hair, pants: L.pants, long: L.long }); o.p.g.userData.dyn = 1; sc.add(o.p.g); o.body = c;
}
function netVeh(o, type) {
  if (!VEH[type] || type === 'bus' || type === 'police') return null;
  if (!o.vehs[type]) { const m = vehMesh(type, VEH[type].color); m.g.userData.dyn = 1; sc.add(m.g); o.vehs[type] = m; }
  return o.vehs[type];
}
function netDrop(o) {
  if (o.p) sc.remove(o.p.g); for (const k in o.vehs) sc.remove(o.vehs[k].g);
  [o.tag, o.say].forEach(L => { sc.remove(L.s); L.t.dispose(); L.s.material.dispose(); });
}

// 상대가 보낸 상태(믿지 않는 입력) → 화면 속 목표값
function netApply(o, peer) {
  const p = peer.presence || {}; o.st = p;
  if (!Number.isFinite(Number(p.x))) { o.hide = true; return; }
  o.hide = false;
  o.name = netTxt(p.n, 8) || '시민'; o.m = ['walk', 'drive', 'bus', 'swim'].includes(p.m) ? p.m : 'walk';
  o.vt = typeof p.vt === 'string' ? p.vt : ''; o.star = netNum(p.w, 0, 5) | 0;
  o.tx = netNum(p.x, -400, 400); o.tz = netNum(p.z, -400, 400); o.ty = netNum(p.y, -2, 6); o.th = netNum(p.h, -1e4, 1e4); o.v = netNum(p.v, -10, 60);
  netBody(o, netNum(p.c, 0, CHARS.length - 1) | 0);
  if (o.fresh) { o.x = o.tx; o.z = o.tz; o.y = o.ty; o.h = o.th; o.fresh = false; }
  // 몸짓
  const em = p.em; if (em && typeof em === 'object' && em.s !== o.emSeq) { const first = o.emSeq === -1; o.emSeq = em.s; if (!first && AN[em.a] && Date.now() - netNum(em.t, 0, 9e15) < 8000) { o.an = em.a; o.at = AN[em.a]; } }
  // 한마디
  const sy = p.say; if (sy && typeof sy === 'object' && sy.s !== o.saySeq) {
    const first = o.saySeq === -1; o.saySeq = sy.s; const t = netTxt(sy.t, 40);
    if (t && Date.now() - netNum(sy.at, 0, 9e15) < 15000) { netDrawSay(o.say, t); o.sayT = 6; if (!first || Date.now() - netNum(sy.at, 0, 9e15) < 6000) netLog(o.name, t); }
  }
}

// 매 프레임: 부드럽게 따라가며 그리기
function netUpdate(dt) {
  if (!NET.on) return;
  const me = cur();
  let shown = 0;
  const list = [...NET.peers.values()].filter(o => !o.hide && o.p).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z));
  for (const o of NET.peers.values()) {
    if (o.hide || !o.p) { if (o.p) o.p.g.visible = false; for (const k in o.vehs) o.vehs[k].g.visible = false; o.tag.s.visible = o.say.s.visible = false; continue; }
    const k = Math.min(1, dt * 8), fx = Math.sin(o.th) * o.v * .1, fz = Math.cos(o.th) * o.v * .1;
    if (Math.hypot(o.tx - o.x, o.tz - o.z) > 40) { o.x = o.tx; o.z = o.tz; }
    o.x += (o.tx + fx - o.x) * k; o.z += (o.tz + fz - o.z) * k; o.y += (o.ty - o.y) * k; o.h += angDiff(o.th, o.h) * k;
    const d = Math.hypot(o.x - me.x, o.z - me.z), vis = list.indexOf(o) < 16 && d < 260;
    const veh = o.m === 'drive' ? netVeh(o, o.vt) : null;
    for (const t in o.vehs) o.vehs[t].g.visible = vis && o.vehs[t] === veh;
    o.p.g.visible = vis && (o.m === 'walk' || o.m === 'swim' || (o.m === 'drive' && !veh));
    if (veh && vis) {
      veh.g.position.set(o.x, 0, o.z); veh.g.rotation.y = o.h;
      veh.wheels.forEach(w => w.rotation.x += o.v * dt / veh.wr); veh.tail.emissiveIntensity = Math.abs(o.v) < 1 ? 2 : .5;
      if (o.vt === 'scooter') veh.g.rotation.z = 0;
    }
    if (o.p.g.visible) {
      o.p.g.position.set(o.x, o.m === 'swim' ? -1.1 : o.y, o.z); o.p.g.rotation.y = o.h; pose(o.p, o.y > .1 ? 0 : Math.abs(o.v), dt);
      if (o.m === 'swim') { const a = G.tt * 5; o.p.arms[0].rotation.x = Math.sin(a) * 2.5; o.p.arms[1].rotation.x = Math.sin(a + Math.PI) * 2.5; }
      else if (o.at > 0) {
        o.at -= dt; const t = o.at, A = o.p.arms, a = o.an;
        if (a === 'wave') A[1].rotation.z = 2.7 + Math.sin(t * 12) * .3;
        else if (a === 'dance') { A[0].rotation.z = -2.6 + Math.sin(t * 9) * .5; A[1].rotation.z = 2.6 - Math.sin(t * 9) * .5; o.p.g.position.y += Math.abs(Math.sin(t * 9)) * .12; o.p.g.rotation.y += Math.sin(t * 6) * .6; }
        else if (a === 'stretch') { A[0].rotation.z = -3; A[1].rotation.z = 3; }
        else if (a === 'workout') { const s = Math.abs(Math.sin(t * 5)); A[0].rotation.x = A[1].rotation.x = -s * 2.8; o.p.g.position.y -= s * .25; }
        else A[0].rotation.x = A[1].rotation.x = -1.4;
      }
    }
    const top = (veh ? (o.vt === 'scooter' ? 2.3 : 2.4) : o.m === 'swim' ? 1.1 : 2.25) + o.y;
    o.tag.s.visible = vis && o.m !== 'bus' && d < 150; o.tag.s.position.set(o.x, top, o.z);
    netDrawTag(o.tag, o.name, o.col, o.star, 0);
    if (o.sayT > 0) o.sayT -= dt;
    o.say.s.visible = vis && o.sayT > 0 && o.m !== 'bus' && d < 120; o.say.s.position.set(o.x, top + .65, o.z);
    if (o.m === 'bus') { o.tag.s.visible = false; }
    // 부딪히면 나만 살짝 밀려남 (서로의 화면에서 각자 처리)
    if (vis && o.m !== 'bus' && pl.mode !== 'bus' && d < 8 && d > .01) {
      const r = (veh ? (o.vt === 'scooter' ? 1 : 2.1) : .45) + (pl.mode === 'drive' ? (pl.veh.type === 'scooter' ? 1 : 2.1) : .45);
      if (d < r) { const k2 = (r - d) / d; me.x += (me.x - o.x) * k2; me.z += (me.z - o.z) * k2; if (pl.mode === 'drive' && Math.abs(me.v) > 3) me.v *= .5; }
    }
  }
  netSend(dt);
}

// 내 상태 보내기 (초당 약 8번, 바뀌었을 때만)
function netSend(dt) {
  if ((NET.sendT -= dt) > 0) return; NET.sendT = .12;
  const o = cur(), m = pl.mode === 'walk' && pl.swim ? 'swim' : pl.mode;
  const st = { n: pl.cfg.name, c: pl.idx, m, vt: pl.mode === 'drive' ? pl.veh.type : '', x: +o.x.toFixed(2), z: +o.z.toFixed(2), y: +(pl.mode === 'walk' ? pl.y : 0).toFixed(2),
    h: +(pl.mode === 'drive' ? pl.veh.h : pl.mode === 'bus' ? BUS.h : pl.h).toFixed(3), v: +(o.v || 0).toFixed(1), w: PUR.lv | 0 };
  if (pl.at > 0 && pl.an && (!NET.em || NET.em.a !== pl.an || NET.em.end < G.tt)) { NET.em = { s: ++NET.seq, a: pl.an, t: Date.now() }; NET.em.end = G.tt + pl.at; }
  if (NET.em) st.em = { s: NET.em.s, a: NET.em.a, t: NET.em.t };
  if (NET.msg) st.say = NET.msg;
  const key = JSON.stringify(st); if (key === NET.last) return; NET.last = key;
  NET.room.presence(st).catch(() => {});
}

// 접속자 수·채팅 기록
const NET_LOG = [];
function netLog(name, text) {
  NET_LOG.push({ n: name, t: text, at: clockStr() }); if (NET_LOG.length > 30) NET_LOG.shift();
  if (G.started) toast(name + ': ' + text);
}
function netBadge() {
  const e = $('#net'); if (!e) return;
  // NET.state: '' (플랫폼 밖) · 'wait' (연결 시도 중) · 'off' (이 화면은 방에 못 들어감) · 'room' (방 있음)
  if (!NET.state) { e.hidden = true; return; }
  e.hidden = false;
  const n = [...NET.peers.values()].filter(o => !o.hide).length + 1;
  e.textContent = NET.state === 'wait' ? '멀티 연결 중…' : NET.state === 'off' ? '혼자 플레이 · 멀티 연결 안 됨' : NET.on ? (n > 1 ? '접속 ' + n + '명 · 같은 도시' : '접속 1명 (나만)') : '멀티 재연결 중…';
  e.classList.toggle('live', NET.on && n > 1);
  $('#chatb').hidden = !NET.on;
}
// 미니맵 점
function netBlips(g, s) {
  if (!NET.on) return;
  for (const o of NET.peers.values()) if (!o.hide && o.m !== 'bus') dot(g, o.x, o.z, 6 * s, o.col, 1);
}
// 폰 「접속자」 앱
function appNet(b) {
  const why = '<div class="row"><h4>친구랑 같은 도시에 있으려면</h4><p>멀티플레이 방에는 <b>로그인한 상태로, 게임 주인에게 직접 초대받은 사람</b>만 들어올 수 있어요. 「링크가 있는 누구나」 공개 링크로 들어오면 게임은 되지만 혼자 플레이가 돼요.</p><p>주인: 공유 메뉴에서 친구를 이메일로 초대 → 친구: 그 이메일 계정으로 Claude에 로그인해서 링크 열기</p></div>';
  if (NET.state === 'wait') { b.innerHTML = '<p class="row">멀티플레이에 연결하는 중이에요…</p>' + why; return; }
  if (!NET.room) { b.innerHTML = '<p class="row"><b>이 화면은 멀티플레이 방에 들어가지 못했어요.</b> 지금은 혼자 플레이 중이에요.</p>' + why; return; }
  const me = cur();
  const rows = [`<div class="row"><b style="color:${esc(netCol(NET.me || 'me'))}">● ${esc(pl.cfg.name)}</b> (나) · ${esc($('#loc').textContent.split(' · ')[0])}</div>`];
  for (const o of NET.peers.values()) if (!o.hide) rows.push(`<div class="row"><b style="color:${esc(o.col)}">● ${esc(o.name)}</b> · ${Math.round(Math.hypot(o.x - me.x, o.z - me.z))}m · ${o.m === 'drive' ? '운전 중' : o.m === 'bus' ? '버스' : o.m === 'swim' ? '수영 중' : '걷는 중'}${o.star ? ' · <span style="color:#e0457b">수배 ★' + o.star + '</span>' : ''}</div>`);
  if (NET.peers.size === 0 || [...NET.peers.values()].every(o => o.hide)) rows.push(why);
  b.innerHTML = rows.join('') + '<h4 style="margin:14px 0 6px">한마디 기록</h4>'
    + (NET_LOG.length ? NET_LOG.slice().reverse().map(m => `<div class="post"><b>${esc(m.n)}</b> <small>${esc(m.at)}</small><br>${esc(m.t)}</div>`).join('') : '<p style="color:#6b7080">아직 없어요. 💬 버튼이나 T 키로 한마디!</p>')
    + '<p style="color:#6b7080;font-size:13px;margin-top:12px">다른 플레이어의 위치·탈것·몸짓·한마디가 공유돼요. 임무·돈·시간·교통은 각자 따로예요.</p>';
}

// 한마디 입력창
function netChatOpen() {
  if (!NET.on || !G.started) return;
  $('#chat').hidden = false; const i = $('#chatin'); i.value = ''; i.focus();
}
function netChatClose() { $('#chat').hidden = true; $('#chatin').blur(); }
$('#chatb').onclick = netChatOpen;
$('#chatx').onclick = netChatClose;
$('#chat').onsubmit = e => {
  e.preventDefault(); const t = netTxt($('#chatin').value, 40); netChatClose();
  if (!t || !NET.on) return;
  NET.msg = { s: ++NET.seq, t, at: Date.now() }; NET.sendT = 0;
  bubble(cur(), t, 4); NET_LOG.push({ n: pl.cfg.name + ' (나)', t, at: clockStr() });
};
$('#chatin').addEventListener('keydown', e => { if (e.key === 'Escape') netChatClose(); e.stopPropagation(); });
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  if (e.code === 'KeyT' && !e.repeat && NET.on && G.started && !dlg && $('#phone').hidden && $('#chat').hidden) { e.preventDefault(); netChatOpen(); }
});

// 접속
async function netInit() {
  if (!window.claude || typeof window.claude.use !== 'function') return;
  NET.state = 'wait'; netBadge();
  let room = null; try { room = await window.claude.use('room'); } catch (e) { room = null; }
  if (!room) { NET.state = 'off'; netBadge(); return; }
  NET.room = room; NET.state = 'room'; netBadge();
  const dead = () => { NET.on = false; NET.room = null; NET.state = 'off'; netBadge(); };
  room.onConnection(c => { NET.on = c; netBadge(); }, dead);
  room.onPeers(ch => {
    for (const p of ch.peers) if (p.sameTab) NET.me = p.peer;
    for (const p of ch.joined.concat(ch.updated)) {
      if (p.sameTab || p.kind !== 'viewer') continue;
      let o = NET.peers.get(p.peer); const was = o && !o.hide;
      if (!o) { o = netGhost(p); NET.peers.set(p.peer, o); }
      netApply(o, p);
      if (!was && !o.hide && G.started) toast(o.name + '님이 클린 시티에 들어왔어요', 'ok');
    }
    for (const p of ch.left) {
      if (p.sameTab) continue;
      const o = NET.peers.get(p.peer); if (!o) continue;
      if (!o.hide && G.started) toast(o.name + '님이 나갔어요');
      netDrop(o); NET.peers.delete(p.peer);
    }
    netBadge();
  }, dead);
}
netInit();

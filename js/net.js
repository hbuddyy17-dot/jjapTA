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
  const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; // 2배 해상도로 또렷하게
  const t = crisp(new T.CanvasTexture(c));
  const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.renderOrder = 10; s.userData.dyn = 1; sc.add(s); return { s, c, t, w, h, key: '' };
}
function netDrawTag(L, name, col, star, hurt) {
  const key = name + col + star + hurt; if (L.key === key) return; L.key = key;
  const g = L.c.getContext('2d'), W = L.w, H = L.h; g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, W, H);
  g.font = '900 34px "Noto Sans KR",sans-serif'; const txt = name + (star ? '  ★' + star : '');
  const tw = Math.min(W - 8, g.measureText(txt).width + 34);
  g.fillStyle = 'rgba(14,18,30,.78)'; g.beginPath(); g.roundRect ? g.roundRect((W - tw) / 2, 6, tw, H - 12, 22) : g.rect((W - tw) / 2, 6, tw, H - 12); g.fill();
  g.strokeStyle = col; g.lineWidth = 4; g.stroke();
  g.fillStyle = star ? '#ff6b6b' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, W / 2, H / 2 + 1, W - 30);
  L.t.needsUpdate = true;
}
function netDrawSay(L, text) {
  if (L.key === text) return; L.key = text;
  const g = L.c.getContext('2d'), W = L.w, H = L.h; g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, W, H);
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
  // 다른 플레이어는 색 이름표에 맞춰 피부색도 사람마다 다르게
  const sk = SKINS[[...o.col].reduce((a, ch) => a + ch.charCodeAt(0), 0) % SKINS.length];
  o.p = person({ shirt: parseInt(o.col.slice(1), 16), skin: sk, sash: 0x2f3570, hair: L.hair, pants: L.pants, long: L.long, face: HERO_FACE }); o.p.g.userData.dyn = 1; sc.add(o.p.g); o.body = c;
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
  // 보낸 쪽 시각(t)이 있으면 스냅샷 보간: 조금 과거를 두 스냅샷 사이로 매끄럽게 그림 (도착 간격이 들쭉날쭉해도 안 떨림)
  const st = Number(p.t), now = performance.now();
  if (Number.isFinite(st) && st > 0) {
    const B = o.buf || (o.buf = []), last = B[B.length - 1];
    if (!last || st > last.t) {
      const off = st - now; o.off = o.off === undefined || off > o.off ? off : o.off + (off - o.off) * .02;
      if (last) {
        const gap = st - last.t;
        if (gap < 1000) o.iv = o.iv ? o.iv + (gap - o.iv) * .2 : gap;
        // 오래 멈췄다 움직이기 시작: 직전 위치를 방금 시각으로 한 번 더 넣어 갑자기 미끄러지지 않게
        else B.push({ t: st - Math.min(o.iv || 150, 300), x: last.x, z: last.z, y: last.y, h: last.h, v: 0 });
        if (Math.hypot(o.tx - last.x, o.tz - last.z) > 40) B.length = 0;   // 순간이동(택시·리스폰 등)
      }
      B.push({ t: st, x: o.tx, z: o.tz, y: o.ty, h: o.th, v: o.v });
      if (B.length > 30) B.splice(0, B.length - 30);
    }
  }
  // 몸짓
  const em = p.em; if (em && typeof em === 'object' && em.s !== o.emSeq) { const first = o.emSeq === -1; o.emSeq = em.s; if (!first && AN[em.a] && Date.now() - netNum(em.t, 0, 9e15) < 8000) { o.an = em.a; o.at = AN[em.a]; if (em.a === 'wave' || em.a === 'dance') setExpr(o.p, 'h', o.at); } }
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
    let sp = Math.abs(o.v);
    if (o.buf && o.buf.length) {
      const B = o.buf, D = clamp((o.iv || 150) * 1.6 + 60, 140, 700), rt = performance.now() + o.off - D;
      while (B.length > 2 && B[1].t <= rt) B.shift();
      let x, z, y, h;
      if (rt <= B[0].t || B.length === 1) { const a = B[B.length === 1 ? 0 : 0]; ({ x, z, y, h } = a); sp = B.length === 1 ? 0 : Math.abs(a.v); if (B.length === 1 && o.m === 'drive' && rt > a.t) { const e = Math.min(rt - a.t, 250) / 1000; x += Math.sin(a.h) * a.v * e; z += Math.cos(a.h) * a.v * e; } }
      else if (rt <= B[1].t) { const a = B[0], b = B[1], f = (rt - a.t) / Math.max(1, b.t - a.t); x = lerp(a.x, b.x, f); z = lerp(a.z, b.z, f); y = lerp(a.y, b.y, f); h = a.h + angDiff(a.h, b.h) * f; sp = Math.hypot(b.x - a.x, b.z - a.z) / Math.max(.05, (b.t - a.t) / 1000); }
      else { const a = B[1]; ({ x, z, y, h } = a); sp = 0; if (o.m === 'drive') { const e = Math.min(rt - a.t, 250) / 1000; x += Math.sin(a.h) * a.v * e; z += Math.cos(a.h) * a.v * e; sp = Math.abs(a.v); } B.shift(); }
      if (Math.hypot(x - o.x, z - o.z) > 40) { o.x = x; o.z = z; }
      const k = Math.min(1, dt * 20); o.x += (x - o.x) * k; o.z += (z - o.z) * k; o.y += (y - o.y) * k; o.h += angDiff(o.h, h) * k;
    } else {
      const k = Math.min(1, dt * 8), fx = Math.sin(o.th) * o.v * .1, fz = Math.cos(o.th) * o.v * .1;
      if (Math.hypot(o.tx - o.x, o.tz - o.z) > 40) { o.x = o.tx; o.z = o.tz; }
      o.x += (o.tx + fx - o.x) * k; o.z += (o.tz + fz - o.z) * k; o.y += (o.ty - o.y) * k; o.h += angDiff(o.h, o.th) * k;
    }
    o.sp = o.sp === undefined ? sp : o.sp + (sp - o.sp) * Math.min(1, dt * 6);
    const d = Math.hypot(o.x - me.x, o.z - me.z), vis = list.indexOf(o) < 16 && d < 260;
    const veh = o.m === 'drive' ? netVeh(o, o.vt) : null;
    for (const t in o.vehs) o.vehs[t].g.visible = vis && o.vehs[t] === veh;
    o.p.g.visible = vis && (o.m === 'walk' || o.m === 'swim' || (o.m === 'drive' && !veh));
    if (veh && vis) {
      veh.g.position.set(o.x, 0, o.z); veh.g.rotation.y = o.h;
      veh.wheels.forEach(w => w.rotation.x += Math.sign(o.v || 1) * o.sp * dt / veh.wr); veh.tail.emissiveIntensity = o.sp < 1 ? 2 : .5;
      if (o.vt === 'scooter') veh.g.rotation.z = 0;
    }
    if (o.p.g.visible) {
      o.p.g.position.set(o.x, o.m === 'swim' ? -1.1 : o.y, o.z); o.p.g.rotation.y = o.h; pose(o.p, o.y > .1 ? 0 : (o.sp < .3 ? 0 : o.sp), dt);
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
      if (d < r) { const push = Math.min(r - d, dt * (pl.mode === 'drive' ? 8 : 2)) / d; me.x += (me.x - o.x) * push; me.z += (me.z - o.z) * push; if (pl.mode === 'drive' && Math.abs(me.v) > 3) me.v *= .5; }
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
  const key = JSON.stringify(st); if (key === NET.last) return; NET.last = key; st.t = Math.round(performance.now());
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
  const n = [...NET.peers.values()].filter(o => !o.hide).length + 1;
  // 혼자일 땐 아무것도 안 띄움. 같이 있거나 연결이 끊겼을 때만 표시
  const tx = NET.state === 'wait' ? '' : NET.state === 'off' ? '' : NET.on ? (n > 1 ? n + '명 접속' : '') : '다시 연결하는 중';
  e.textContent = tx; e.hidden = !tx;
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
  const why = NET.kind === 'p2p'
    ? `<div class="row"><h4>방: ${esc(NET.roomName || '')}</h4><p>이 주소로 들어온 사람은 모두 같은 도시예요. 가입 없이 공개 중계 서버(Nostr 릴레이)를 거쳐서, 되면 브라우저끼리 직접(P2P)도 연결돼요.</p><p>친구끼리만 놀려면 주소 끝에 <b>?room=우리방이름</b>을 붙여서 같이 들어오세요. 방 이름이 똑같아야 만나요.</p><p style="font-size:12px">중계 서버 연결: <b>${NET.web ? NET.web.relays() : 0}곳</b>${NET.web && !NET.web.relays() ? ' — 0곳이면 이 네트워크가 막고 있어요. 다른 와이파이나 휴대폰 데이터로 해 보세요.' : ''}</p></div>`
    : '<div class="row"><h4>친구랑 같은 도시에 있으려면</h4><p>Claude 안에서 연 화면은 <b>로그인한 상태로, 게임 주인에게 직접 초대받은 사람</b>끼리만 멀티가 돼요. 공개 링크 방문자는 혼자 플레이예요.</p><p>누구나 같이 하려면 Claude 밖에 올린 게임 주소로 들어오세요(가입 없는 P2P 멀티).</p></div>';
  if (NET.state === 'wait') { b.innerHTML = '<p class="row">멀티플레이에 연결하는 중이에요…</p>' + why; return; }
  if (!NET.room) { b.innerHTML = '<p class="row"><b>이 화면은 멀티플레이 방에 들어가지 못했어요.</b> 지금은 혼자 플레이 중이에요.</p>' + why; return; }
  const me = cur();
  const rows = [`<div class="row"><b style="color:${esc(netCol(NET.me || 'me'))}">● ${esc(pl.cfg.name)}</b> (나) · ${esc($('#loc').textContent.split(' · ')[0])}</div>`];
  for (const o of NET.peers.values()) if (!o.hide) rows.push(`<div class="row"><b style="color:${esc(o.col)}">● ${esc(o.name)}</b> · ${Math.round(Math.hypot(o.x - me.x, o.z - me.z))}m · ${o.m === 'drive' ? '운전 중' : o.m === 'bus' ? '버스' : o.m === 'swim' ? '수영 중' : '걷는 중'}${o.star ? ' · <span style="color:#e0457b">수배 ★' + o.star + '</span>' : ''}${NET.web ? ' · <small>' + (NET.web.via(o.id).includes('p2p') ? '직접 연결' : '서버 경유') + '</small>' : ''}</div>`);
  if (NET.kind === 'p2p' || NET.peers.size === 0 || [...NET.peers.values()].every(o => o.hide)) rows.push(why);
  b.innerHTML = rows.join('') + '<h4 style="margin:14px 0 6px">한마디 기록</h4>'
    + (NET_LOG.length ? NET_LOG.slice().reverse().map(m => `<div class="post"><b>${esc(m.n)}</b> <small>${esc(m.at)}</small><br>${esc(m.t)}</div>`).join('') : '<p style="color:#6b7080">아직 없어요. 채팅 버튼이나 T 키로 한마디 남겨 보세요.</p>')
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

// ===== 접속 =====
// ① Claude 아티팩트 안: 플랫폼 room 기능 (초대받은 로그인 사용자끼리)
// ② 그 밖(GitHub Pages 등 일반 웹): Trystero P2P — 무료·가입 없음. 공개 Nostr 릴레이로 서로를 찾고, 게임 데이터는 브라우저끼리 직접 주고받음
const NET_APP = 'jjapta.cleancity.v1';
function netRoomName() {
  const q = new URLSearchParams(location.search).get('room') || (location.hash.match(/room=([^&]+)/) || [])[1] || '';
  const r = decodeURIComponent(q).toLowerCase().replace(/[^a-z0-9가-힣_-]/g, '').slice(0, 24);
  return r || 'city-1';
}
function netLoad(src) {
  return new Promise((ok, no) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = no; document.head.append(e); });
}
// Trystero 방을 플랫폼 room과 같은 모양(presence·onPeers·onConnection)으로 감싸기
async function netP2P() {
  if (!window.Trystero) await netLoad('js/vendor/trystero.js');
  const base = netRoomName(); let n = 0, tr = null, st = null;
  const peers = new Map(), hs = [], cs = [], es = []; let mine = {}, on = false;
  const fire = (joined, updated, left) => { const arr = [...peers.values()]; hs.forEach(h => h({ peers: arr, joined, updated, left })); };
  const conn = c => { on = c; cs.forEach(h => h(c)); };
  const mk = (id, v) => Object.freeze({ peer: id, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: false, presence: v && typeof v === 'object' ? v : {}, updatedAt: Date.now() });
  const drop = id => { const p = peers.get(id); if (p) { peers.delete(id); fire([], [], [p]); } };
  const join = () => {
    const name = n ? base + '-' + (n + 1) : base; NET.roomName = name;
    tr = Trystero.joinRoom({ appId: NET_APP, identity: 'none', maxUsers: 16 }, name);
    st = tr.makeUserState('p', null, { maxBytes: 2048 });
    st.onChange((v, c) => {
      if (c.self) return;
      if (c.removed || !c.online || !v) return drop(c.userId);
      const had = peers.has(c.userId), p = mk(c.userId, v); peers.set(c.userId, p); fire(had ? [] : [p], had ? [p] : [], []);
    }, { replay: true });
    tr.onUserLeave(c => drop(c.userId));
    tr.onError(e => {
      // 방이 꽉 차면 다음 방(city-1-2, -3 …)으로
      if (e && e.code === 'room-full' && peers.size === 0 && n < 8) { n++; const old = tr; tr = null; old.leave().catch(() => {}); join(); if (Object.keys(mine).length) st.set(mine).catch(() => {}); }
    });
    tr.ready.then(() => conn(true), () => conn(true));
    setTimeout(() => { if (!on) conn(true); }, 4000);
  };
  join();
  addEventListener('pagehide', () => { try { tr && tr.leave(); } catch (e) {} });
  return {
    presence(patch) { mine = Object.assign({}, mine, patch); return st ? st.set(mine) : Promise.resolve(); },
    onPeers(h) { hs.push(h); setTimeout(() => fire([...peers.values()], [], []), 0); return () => {}; },
    onConnection(h, err) { cs.push(h); if (err) es.push(err); setTimeout(() => h(on), 0); return () => {}; },
  };
}
// ③ 서버 경유(Nostr 릴레이) — 브라우저끼리 직접 연결이 막혀도(카톡 안 브라우저·학교 와이파이·통신사 NAT) 됨.
//    게임 데이터를 공개 Nostr 릴레이(wss, 443 포트)에 "저장 안 되는 이벤트"로 흘려보내고, 같은 방 사람이 받아봄.
const NET_RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net', 'wss://relay.nostr.net', 'wss://nostr.mom', 'wss://relay.snort.social',
  'wss://offchain.pub', 'wss://nostr-pub.wellorder.net', 'wss://relay.nostr.com', 'wss://nostr.oxtr.dev', 'wss://yabu.me', 'wss://relay.ditto.pub'];
const NET_RELAY_N = 5;
const netHex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
async function netSha(str) { return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str))); }
async function netRelay(topic) {
  if (!window.NostrLite) await netLoad('js/vendor/nostr.js');
  if (!window.crypto || !crypto.subtle) throw new Error('no crypto');
  const { schnorr } = NostrLite, kp = schnorr.keygen(), sk = kp.secretKey, pub = netHex(kp.publicKey);
  const tag = netHex(await netSha(topic)).slice(0, 32);
  let h = 2166136261; for (let i = 0; i < tag.length; i++) h = Math.imul(h ^ tag.charCodeAt(i), 16777619);
  const kind = 20000 + (h >>> 0) % 10000;
  // 방마다 같은 릴레이 묶음을 고르도록 방 이름으로 섞기
  const order = NET_RELAYS.map((u, i) => [u, parseInt(tag.slice(i * 2, i * 2 + 4), 16)]).sort((a, b) => a[1] - b[1]).map(a => a[0]);
  const socks = new Map(), peers = new Map(), meta = new Map(), hs = [], cs = []; let on = false, mine = null, dirty = false, lastSend = 0, sub = 'cc' + tag.slice(0, 8);
  const fire = (j, u, l) => { const arr = [...peers.values()]; hs.forEach(f => f({ peers: arr, joined: j, updated: u, left: l })); };
  const live = () => [...socks.values()].filter(r => r.ws && r.ws.readyState === 1);
  const setOn = () => { const c = live().length > 0; if (c !== on) { on = c; cs.forEach(f => f(c)); } };
  const mk = (id, v) => Object.freeze({ peer: id, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: false, presence: v, updatedAt: Date.now() });
  const onMsg = (r, raw) => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!Array.isArray(m)) return;
    if (m[0] === 'OK' && m[2] === false && /rate|slow|limit/i.test(String(m[3] || ''))) { r.slowUntil = Date.now() + 8000; return; }
    if (m[0] !== 'EVENT' || m[1] !== sub || !m[2] || m[2].pubkey === pub || m[2].kind !== kind) return;
    let c; try { c = JSON.parse(m[2].content); } catch (e) { return; }
    if (!c || typeof c !== 'object' || typeof c.id !== 'string') return;
    const id = 'r:' + c.id.slice(0, 24), old = peers.get(id), q = Number(c.q) || 0, mt = meta.get(id);
    if (c.bye) { if (old) { peers.delete(id); meta.delete(id); fire([], [], [old]); } return; }
    if (!c.p || typeof c.p !== 'object') return;
    if (old && mt && q <= mt.q) { mt.t = Date.now(); return; }
    const p = mk(id, c.p); meta.set(id, { q, t: Date.now() }); peers.set(id, p);
    if (!old) { fire([p], [], []); dirty = true; setTimeout(flush, 300); } else fire([], [p], []);   // 새 사람 → 내 상태 바로 보여주기
  };
  const open = url => {
    const r = socks.get(url) || { url, tries: 0 }; socks.set(url, r);
    let ws; try { ws = new WebSocket(url); } catch (e) { return retry(r); }
    r.ws = ws;
    const kill = setTimeout(() => { if (ws.readyState !== 1) try { ws.close(); } catch (e) {} }, 7000);
    ws.onopen = () => { clearTimeout(kill); r.tries = 0; ws.send(JSON.stringify(['REQ', sub, { kinds: [kind], '#x': [tag], since: Math.floor(Date.now() / 1000) - 30 }])); setOn(); dirty = true; flush(); };
    ws.onmessage = e => onMsg(r, e.data);
    ws.onclose = () => { clearTimeout(kill); if (r.ws === ws) { r.ws = null; setOn(); retry(r); } };
    ws.onerror = () => {};
  };
  // 끊긴 릴레이는 잠시 뒤 다시, 계속 안 되면 다른 릴레이로 바꿔 끼움
  const retry = r => {
    r.tries++;
    if (r.tries >= 3) { socks.delete(r.url); const next = order.find(u => !socks.has(u) && !(socks.get(u) || {}).dead); if (next) { setTimeout(() => open(next), 500); } return; }
    setTimeout(() => open(r.url), 1500 * r.tries);
  };
  const pub_ = async content => {
    const ev = { kind, tags: [['x', tag]], created_at: Math.floor(Date.now() / 1000), content, pubkey: pub };
    const idb = await netSha(JSON.stringify([0, ev.pubkey, ev.created_at, ev.kind, ev.tags, ev.content]));
    ev.id = netHex(idb); ev.sig = netHex(await schnorr.signAsync(idb, sk));
    const msg = JSON.stringify(['EVENT', ev]), now = Date.now();
    for (const r of live()) if (!(r.slowUntil > now)) try { r.ws.send(msg); } catch (e) {}
  };
  let seq = 0, busy = false;
  // 바뀌면 최대 초당 4번, 안 바뀌어도 3초마다 한 번(새로 들어온 사람이 나를 볼 수 있게)
  const flush = async () => {
    if (!mine || busy || !live().length) return;
    const now = Date.now(); if (!dirty && now - lastSend < 3000) return; if (now - lastSend < 250) return;
    busy = true; dirty = false; lastSend = now;
    try { await pub_(JSON.stringify({ id: NET.cid, q: ++seq, p: mine })); } catch (e) {}
    busy = false;
  };
  setInterval(() => {
    flush();
    const now = Date.now(), gone = [];   // 12초 동안 소식 없으면 나간 걸로
    for (const [id, p] of peers) if (now - (meta.get(id) || { t: 0 }).t > 12000) { peers.delete(id); meta.delete(id); gone.push(p); }
    if (gone.length) fire([], [], gone);
  }, 250);
  order.slice(0, NET_RELAY_N).forEach(open);
  addEventListener('pagehide', () => { try { pub_(JSON.stringify({ id: NET.cid, bye: 1 })); } catch (e) {} });
  return {
    stat: () => live().length,
    presence(v) { mine = v; dirty = true; flush(); return Promise.resolve(); },
    onPeers(f) { hs.push(f); return () => {}; },
    onConnection(f) { cs.push(f); setTimeout(() => f(on), 0); return () => {}; },
  };
}
// 일반 웹: 서버 경유(릴레이) + 직접 연결(P2P)을 같이 돌리고, 같은 사람은 하나로 합치기
async function netWeb() {
  NET.cid = netHex(crypto.getRandomValues(new Uint8Array(8))); NET.me = 'u:' + NET.cid;
  const base = netRoomName(); NET.roomName = base;
  const chans = [];
  try { chans.push(['relay', await netRelay(NET_APP + ':' + base)]); } catch (e) {}
  try { chans.push(['p2p', await netP2P()]); } catch (e) {}
  if (!chans.length) return null;
  NET.roomName = base;
  const peers = new Map(), byKey = new Map(), hs = [], cs = []; let on = false, q = 0;
  const fire = (j, u, l) => { const arr = [...peers.values()]; hs.forEach(f => f({ peers: arr, joined: j, updated: u, left: l })); };
  const mk = (id, v) => Object.freeze({ peer: id, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: false, presence: v, updatedAt: Date.now() });
  const state = new Map();   // id → { q, via: Set(채널키) }
  const ons = new Map();
  for (const [name, c] of chans) {
    c.onPeers(ch => {
      const j = [], u = [], l = [];
      for (const p of ch.joined.concat(ch.updated)) {
        const v = p.presence || {}, key = name + ':' + p.peer;
        const id = typeof v.id === 'string' && v.id ? 'u:' + v.id.slice(0, 24) : key;
        if (id === 'u:' + NET.cid) continue;
        byKey.set(key, id);
        let s = state.get(id); if (!s) { s = { q: -1, via: new Set() }; state.set(id, s); }
        s.via.add(key); s.src = s.src || name;
        const vq = Number(v.q); if (Number.isFinite(vq) && vq <= s.q && peers.has(id)) continue;
        if (Number.isFinite(vq)) s.q = vq;
        s.src = name;
        const had = peers.has(id), np = mk(id, v); peers.set(id, np); (had ? u : j).push(np);
      }
      for (const p of ch.left) {
        const key = name + ':' + p.peer, id = byKey.get(key); byKey.delete(key);
        const s = id && state.get(id); if (!s) continue;
        s.via.delete(key);
        if (!s.via.size) { state.delete(id); const old = peers.get(id); if (old) { peers.delete(id); l.push(old); } }
      }
      if (j.length || u.length || l.length) fire(j, u, l);
    });
    c.onConnection(x => { ons.set(name, x); const n = [...ons.values()].some(Boolean); if (n !== on) { on = n; cs.forEach(f => f(n)); } });
  }
  NET.web = {
    relays: () => { const r = chans.find(c => c[0] === 'relay'); return r ? r[1].stat() : 0; },
    via: id => { const s = state.get(id); return s ? [...s.via].map(k => k.split(':')[0]) : []; },
  };
  return {
    presence(v) { const st = Object.assign({}, v, { id: NET.cid, q: ++q }); return Promise.all(chans.map(([n, c]) => c.presence(st).catch(() => {}))); },
    onPeers(f) { hs.push(f); setTimeout(() => fire([...peers.values()], [], []), 0); return () => {}; },
    onConnection(f) { cs.push(f); setTimeout(() => f(on), 0); return () => {}; },
  };
}
async function netInit() {
  let room = null;
  NET.state = 'wait'; netBadge();
  if (window.claude && typeof window.claude.use === 'function') {
    NET.kind = 'claude';
    try { room = await window.claude.use('room'); } catch (e) { room = null; }
  } else {
    NET.kind = 'p2p';
    try { room = await netWeb(); } catch (e) { room = null; }
  }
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

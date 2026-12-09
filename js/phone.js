'use strict';
// phone.js — 클린폰: 시민톡·지도(목적지 찍기)·임무·일감·연락처·프로필·설정. 폰을 여는 동안 게임은 멈춥니다.
const APPS = [
  ['talk', '시민톡', '톡', '#e0457b'], ['map', '지도', '◎', '#2e7d32'], ['mis', '임무', '!', '#c8321f'],
  ['jobs', '일감', '₩', '#b8860b'], ['ppl', '연락처', '☎', '#1f6fb2'], ['me', '프로필', '★', '#6b2fa0'], ['net', '접속자', '👥', '#0f8b8d'], ['set', '설정', '⚙', '#455a64'],
];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let papp = null;
function openPhone(app) {
  if (dlg || SW.on) return;
  $('#phone').hidden = false; G.paused = true; showApp(app || null);
}
function closePhone() { $('#phone').hidden = true; G.paused = false; papp = null; }
$('#pclose').onclick = closePhone; $('#pback').onclick = () => papp ? showApp(null) : closePhone();
$('#phone').addEventListener('pointerdown', e => { if (e.target.id === 'phone') closePhone(); });
function showApp(a) {
  papp = a; const b = $('#pbody');
  $('#ptitle').textContent = a ? APPS.find(x => x[0] === a)[1] : '클린폰 · ' + clockStr();
  if (!a) {
    b.innerHTML = '<div class="apps">' + APPS.map(x => `<button data-app="${x[0]}" style="background:${x[3]}"><i>${x[2]}</i>${x[1]}${x[0] === 'talk' && G.unread ? `<span class="badge">${G.unread}</span>` : ''}</button>`).join('') + '</div>'
      + `<p style="margin-top:16px;color:#6b7080;font-size:13px">${esc(DOW[dow()])}요일 · ${G.rain > .3 ? '비' : '맑음'} · 다음 운영비 정산: 월요일 09:00 (${won(CFG.rent * DIFF[G.diff].rent)})</p>`;
    b.querySelectorAll('[data-app]').forEach(e => e.onclick = () => showApp(e.dataset.app)); return;
  }
  ({ talk: appTalk, map: appMap, mis: appMis, jobs: appJobs, ppl: appPpl, me: appMe, set: appSet, net: (x => appNet(x)) })[a](b);
}
function appTalk(b) {
  G.unread = 0;
  b.innerHTML = G.feed.length ? '<div class="feed">' + G.feed.map(p => `<div class="post"><div class="h"><b>@${esc(p.u)}</b><span>${esc(p.d)}</span></div>${esc(p.t)}<div class="l">♥ ${p.l}</div></div>`).join('') + '</div>'
    : '<p>아직 조용하네요. 도시에서 뭔가 하면 시민들이 바로 떠들기 시작해요.</p>';
}
function appMap(b) {
  b.innerHTML = '<canvas id="bigmap" width="600" height="600"></canvas><p style="font-size:13px;color:#4b5060">지도를 눌러 목적지를 찍으면 미니맵에 길 안내가 떠요. 노랑 = 임무 · 초록 = 승객/일감 · 하늘 = ' + esc(chars[1 - pl.idx].cfg.name) + '</p><button class="pbtn" id="wpclr">목적지 지우기</button>';
  const c = $('#bigmap'); drawBigMap(c);
  c.onpointerdown = e => { const r = c.getBoundingClientRect(), x = -((e.clientX - r.left) / r.width - .5) * 420, z = -((e.clientY - r.top) / r.height - .5) * 420; G.wp = { x, z }; drawBigMap(c); toast('목적지 설정!'); };
  $('#wpclr').onclick = () => { G.wp = null; drawBigMap(c); };
}
function appMis(b) {
  const cur = MS.cur ? `<div class="row"><span class="tag2 go">진행 중</span><h4>${esc(fmt(MS.cur.m.title))}</h4><p>${esc(objText() || '')}</p></div>` : '';
  b.innerHTML = cur + MISSIONS.map(m => {
    const st = G.done[m.id] ? '<span class="tag2 ok">완료</span>' : misAvail(m) ? '<span class="tag2 go">가능</span>' : '<span class="tag2">잠김</span>';
    const who = NPC[m.giver].name, ch = m.char ? CHARS.find(c => c.id === m.char).name : '누구나';
    return `<div class="row">${st} <span class="tag2">${m.act}막</span><h4>${esc(fmt(m.title))}</h4><p>${esc(fmt(m.sub))} · 의뢰: ${esc(who)} · ${esc(ch)}</p>${misAvail(m) && !G.done[m.id] ? `<button data-wp="${m.giver}">의뢰인 위치 표시</button>` : ''}</div>`;
  }).join('') + MISSIONS_TBD.map(m => `<div class="row" style="opacity:.6"><span class="tag2">${m.act}막</span><h4>${esc(m.title)}</h4><p>준비 중 · ${esc(m.sub)}</p></div>`).join('');
  b.querySelectorAll('[data-wp]').forEach(e => e.onclick = () => { const n = NPC[e.dataset.wp]; G.wp = { x: n.x, z: n.z }; toast(n.name + ' 위치를 지도에 표시했어요'); closePhone(); });
}
function appJobs(b) {
  const [, bon] = jobBonus();
  const rows = [
    ['치킨 배달', G.flags.delivery ? '대박치킨 사장님께 말을 걸면 주문을 받아요.' + (bon.length ? ' 지금: ' + bon.join(', ') : '') : '1막 「첫 배달은 신호부터」 후 해금', G.flags.delivery ? ['사장님 위치 표시', () => { G.wp = { x: NPC.owner.x, z: NPC.owner.z }; closePhone(); }] : null],
    [fmt('택시 근무 ({A})'), G.flags.taxi ? (TAXI.on ? '근무 중 · ' : '') + '손 흔드는 승객을 태워 목적지까지. 급정거·사고·위반이 없으면 팁!' + (G.rain > .3 ? ' 비 오는 날 호출 폭증!' : '') : '1막 「전직 레이서의 시험」 후 해금', G.flags.taxi ? [TAXI.on ? '근무 끝내기' : '근무 시작', () => { taxiToggle(); closePhone(); }] : null],
    ['주차 챌린지', G.flags.park ? '근처 길가에 생기는 노란 칸에 제한시간 안에 주차.' : '1막 「전직 레이서의 시험」 후 해금', G.flags.park ? ['도전하기', () => { closePhone(); parkChallenge(); }] : null],
    ['시내버스', '정류장에서 버스가 서면 노란 버튼으로 탑승 (₩1,400).', null],
    ['부업 (준비 중)', '구급 이송 · 견인 · 이삿짐 · 신문 배달 — 기획서 4단계(베타)에서 추가', null],
  ];
  b.innerHTML = rows.map((r, i) => `<div class="row"><h4>${esc(r[0])}</h4><p>${esc(r[1])}</p>${r[2] ? `<button class="alt" data-j="${i}">${esc(r[2][0])}</button>` : ''}</div>`).join('');
  b.querySelectorAll('[data-j]').forEach(e => e.onclick = rows[+e.dataset.j][2][1]);
}
function appPpl(b) {
  const P2 = [['sib', chars[1 - pl.idx].cfg.name, '남매 · ' + chars[1 - pl.idx].cfg.role, null], ['tak', '탁 박사', '괴짜 정비사 · 정비소', 'tak'], ['sera', '윤세라', '전직 레이서 · 언덕 전망대', 'sera'], ['nat', '나특종', '열혈 기자 · 시청 앞', 'nat']];
  b.innerHTML = P2.map(p => `<div class="row"><h4>${esc(p[1])}</h4><p>${esc(p[2])}</p><div class="meter"><i style="width:${G.rel[p[0]]}%"></i></div><p style="font-size:12px">친밀도 ${Math.round(G.rel[p[0]])} · 함께 시간을 보내면 올라요 (선택 요소)</p>${p[3] ? `<button data-c="${p[3]}">만나러 가기</button>` : ''}</div>`).join('');
  b.querySelectorAll('[data-c]').forEach(e => e.onclick = () => { const n = NPC[e.dataset.c]; G.wp = { x: n.x, z: n.z }; closePhone(); toast(n.name + ' 위치 표시'); });
}
function appMe(b) {
  const [pt, pd] = profileTitle(), lv = Math.min(4, Math.floor(G.trust / 20));
  const ch = c => `<div class="row"><h4>${esc(c.cfg.name)} <span class="tag2">${esc(c.cfg.role)}</span></h4><div class="kv"><span>체중</span><b>${c.wt.toFixed(1)}kg</b><span>근육</span><b>${Math.round(c.mu)}</b><span>포만감</span><b>${Math.round(c.full)}</b><span>피로</span><b>${Math.round(c.fat)}</b><span>탈것</span><b>${esc(c.veh.sp.name)}</b><span>연료 · 엔진</span><b>${Math.round(c.veh.fuel)}% · ${Math.round(c.veh.eng)}%</b></div><p style="font-size:12px">${esc(c.veh.sp.note)}</p></div>`;
  b.innerHTML = `<div class="row"><h4>${'★'.repeat(lv + 1)} ${esc(TRUST_NAMES[lv])}</h4><p>신뢰도 ${Math.round(G.trust)} / 100</p><div class="meter"><i style="width:${G.trust}%"></i></div></div>
  <div class="row"><h4>시민 프로필: ${esc(pt)}</h4><p>${esc(pd)}</p><div class="kv"><span>초록불 통과</span><b>${G.prof.obey}</b><span>목격된 위반</span><b>${G.prof.seen}</b><span>아무도 못 본 위반</span><b>${G.prof.unseen}</b><span>단속 정차</span><b>${G.prof.pulled}</b><span>도주</span><b>${G.prof.flee}</b><span>선행</span><b>${G.prof.help}</b><span>배달 · 택시</span><b>${G.prof.del} · ${G.prof.taxi}</b></div></div>
  <div class="row"><h4>수집</h4><div class="kv"><span>칭찬 스티커</span><b>${G.stickers}장</b><span>숨은 고양이</span><b>${Object.keys(G.cats).length}/8</b><span>도시 도감</span><b>${Object.keys(G.photos).length}/8</b><span>정비소 빚</span><b>${won(G.debt)}</b></div>
  <p style="font-size:12px">도감: ${LANDMARKS.map(l => (G.photos[l.id] ? '■ ' : '□ ') + esc(l.name)).join(' · ')}</p></div>` + chars.map(ch).join('');
}
function appSet(b) {
  const seg = (key, opts) => `<div class="seg">${opts.map(o => `<button data-k="${key}" data-v="${o[0]}" aria-pressed="${String(curSet(key)) === String(o[0])}">${o[1]}</button>`).join('')}</div>`;
  b.innerHTML = `<div class="row"><h4>주인공 이름</h4><p>최대 8글자 · 대사 속 이름과 조사도 함께 바뀌어요</p>
  ${CHARS.map((c, i) => `<label class="nm">${esc(c.role)}<input id="pn${i}" maxlength="8" autocomplete="off" value="${esc(c.name)}"></label>`).join('')}<button id="nmsave">이름 저장</button></div>
  <div class="row"><h4>난이도</h4><p>범칙금·제한시간·운영비가 달라져요</p>${seg('diff', Object.keys(DIFF).map(k => [k, DIFF[k].name]))}</div>
  <div class="row"><h4>자막 크기</h4>${seg('sb', [[.9, '작게'], [1, '보통'], [1.25, '크게'], [1.5, '아주 크게']])}</div>
  <div class="row"><h4>소리</h4>${seg('vol', [[0, '끔'], [.4, '작게'], [.8, '보통'], [1, '크게']])}</div>
  <div class="row"><h4>그래픽</h4><p>저사양 기기라면 '가볍게'</p>${seg('q', [[0, '가볍게'], [1, '보통']])}</div>
  <div class="row"><h4>저장</h4><p>정비소에서 자거나 임무를 마치면 자동 저장돼요.</p><button id="svnow">지금 저장</button> <button id="rst" class="alt">처음부터 다시 (저장 삭제)</button></div>`;
  b.querySelectorAll('[data-k]').forEach(e => e.onclick = () => { applySet(e.dataset.k, e.dataset.v); appSet(b); });
  $('#svnow').onclick = () => { saveGame(); toast('저장했어요', 'ok'); };
  $('#nmsave').onclick = () => { applyNames($('#pn0').value, $('#pn1').value); saveGame(); toast('이름을 바꿨어요: {A} · {B}', 'ok'); appSet(b); };
  $('#rst').onclick = () => { $('#rst').textContent = '정말요? 한 번 더 누르면 삭제'; $('#rst').onclick = () => { try { localStorage.removeItem(CFG.saveKey); } catch (e) {} location.reload(); }; };
}
function curSet(k) { return k === 'diff' ? G.diff : G.set[k]; }
function applySet(k, v) {
  if (k === 'diff') G.diff = v; else G.set[k] = +v;
  applyQuality(); document.documentElement.style.setProperty('--sb', G.set.sb);
}

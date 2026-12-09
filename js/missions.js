'use strict';
// missions.js — 임무 진행 틀(단계·제한시간·실패/재시도) + 스토리 임무 데이터
// 단계 종류: say(대사) · ask(선택지) · go(목표 지점) · sw(캐릭터 전환) · upd(직접 판정)
// 공통 옵션: o(목표 문구) lim(제한시간 초) need('veh'|'foot') slow(멈춰야 완료) if(ctx→조건) init/done(ctx)

const SPOT = {
  garage: { x: 33, z: -94, r: 10 }, chicken: { x: 28.8, z: -62, r: 3.5 },
  cust1: { x: -74, z: -41, r: 8 }, parts: { x: 113, z: -72, r: 9 }, hall: { x: 34, z: 4, r: 10 },
};
const MISSIONS = [
  { id: 'm1', act: 1, giver: 'tak', char: 'doyun', title: '물려받은 건 빚뿐', sub: '파산 직전의 정비소를 상속받다', reward: { trust: 2 },
    steps: [
      { say: [['탁 박사', '왔구나, {A:아야}! 할아버지가 이 정비소를 너한테 물려주셨다.'], ['@', '정비소요? 와, 저 이제 사장님이에요?'], ['탁 박사', '그래. 빚도 같이 물려주셨지. 삼백만 원.'],
        ['@', '…상속 포기 기한이 언제였죠?'], ['탁 박사', '어제. 대신 좋은 소식! 길 위쪽 대박치킨이 배달 기사를 구한단다.'],
        ['탁 박사', '이 동네 규칙은 딱 하나야. 법규를 지킨다. 클린 시티는 착하게 굴면 돈이 되는 도시거든.']] },
      { o: '대박치킨까지 걸어가기', go: SPOT.chicken, need: 'foot', hint: '왼쪽 스틱으로 걷고, 화면을 드래그하면 둘러볼 수 있어요. 노란 기둥이 목적지예요.' },
    ] },
  { id: 'm2', act: 1, giver: 'owner', char: 'doyun', req: ['m1'], title: '첫 배달은 신호부터', sub: '튜토리얼 · 운전과 신호', reward: { money: 15000, trust: 4 },
    after: () => { G.flags.delivery = 1; toast('이제 대박치킨 사장님께 배달 일감을 받을 수 있어요', 'ok'); },
    cleanup: () => { NPC.cust.g.visible = false; },
    steps: [
      { say: [['대박치킨 사장님', '자네가 탁 박사가 말한 그 청년이구먼! 첫 배달은 가까운 데로 주지.'], ['대박치킨 사장님', '제한속도 지키고, 빨간불엔 서고. 치킨은 식어도 신뢰는 식으면 안 돼!']],
        done: c => { NPC.cust.x = -74; NPC.cust.z = -45.2; NPC.cust.h = Math.PI; NPC.cust.g.visible = true; } },
      { o: '정비소 앞 붕붕이에 타기', upd: () => pl.mode === 'drive', tgt: () => pl.veh, hint: '차 옆에서 노란 버튼(E). 운전: 스틱 = 핸들, 오른쪽 페달 = 가속/브레이크.' },
      { o: c => '손님에게 치킨 배달 (주택가)', go: SPOT.cust1, need: 'veh', slow: true, lim: 95, hint: '교차로는 초록불에! 주택가 제한속도는 40km/h예요. 목적지에선 속도를 줄여 멈추세요.' },
      { say: [['손님', '오, 따끈따끈하네요! 신호 지키면서 온 거죠? 맛이 다르네.'], ['@', '(치킨 맛이랑 무슨 상관이지…)']], done: () => { NPC.cust.g.visible = false; G.prof.del++; post('deliver'); } },
    ] },
  { id: 'm3', act: 1, giver: 'tak', char: 'doyun', req: ['m2'], title: '동생 {B}, 출동', sub: '캐릭터 전환 · 스쿠터 심부름', reward: { money: 8000, trust: 2 }, free: false,
    after: () => { G.flags.sw = 1; toast('이제 언제든 {A} ↔ {B} 전환 가능!', 'ok'); },
    steps: [
      { say: [['탁 박사', '손님 차 고치려면 부품이 필요한데… 공업단지 부품상까지 다녀올 사람?'], ['@', '{B:이}한테 부탁해 볼게요. 걔 스쿠터가 더 빨라요.'], ['탁 박사', '그럼 바통 터치! 전환 버튼을 눌러 봐.']], done: () => { G.flags.swOnce = 1; } },
      { o: '{B:으로} 전환하기 (전환 버튼 · Tab)', sw: 'harin' },
      { say: [['@', '오빠는 맨날 나만 시켜. 부품상은 공업단지였지? 출발!']] },
      { o: '스쿠터를 타고 공업단지 부품상으로', go: SPOT.parts, need: 'veh', slow: true, lim: 130, hint: '공업단지는 제한속도 60km/h. 스쿠터는 빗길에 미끄러워요.' },
      { say: [['부품상 할아버지', '탁 박사 심부름이지? 브레이크 패드 한 세트. 오는 길에 과속은 안 했겠지?'], ['@', '저 스쿠터로 60 넘으면 바퀴가 울어요.']] },
      { o: '부품을 정비소로 가져가기', go: SPOT.garage, need: 'veh', slow: true, lim: 150 },
      { say: [['탁 박사', '오, 빠르다! 이 부품으로 정비소 첫 손님 차를 고쳐 보마.'], ['@', '수고비는요?'], ['탁 박사', '…가족끼리 무슨. 팔천 원.']] },
    ] },
  { id: 'm4', act: 1, giver: 'park', char: 'doyun', req: ['m3'], title: '칭찬 스티커의 맛', sub: '순찰차가 지켜보는 모범운전 캠페인', reward: { trust: 5, sticker: 1 },
    cleanup: c => { if (c.cop) { c.cop.ai.follow = false; c.cop.siren = false; placeAI(c.cop, true); } },
    steps: [
      { say: [['박 순경', '클린시 경찰 박 순경입니다! 이번 주는 모범운전 캠페인 기간이에요.'], ['박 순경', '제 동료 순찰차가 뒤따라갈 테니, 교차로 세 곳을 초록불에 통과해 보세요.'], ['@', '경찰이 뒤따라오면… 괜히 긴장되는데요.'], ['박 순경', '위반만 안 하면 돼요. 성공하면 칭찬 스티커!']] },
      { o: '붕붕이에 타기', upd: () => pl.mode === 'drive', tgt: () => pl.veh },
      { o: c => '순찰차 호위 속에 초록불로 교차로 통과 ' + Math.min(3, c.green || 0) + '/3', lim: 200,
        init: c => {
          c.green = 0; c.viol = 0; const cop = AIV.find(v => v.ai.cop && !v.ai.chase); if (!cop) return; c.cop = cop;
          const vh = pl.veh; cop.x = vh.x - Math.sin(vh.h) * 16; cop.z = vh.z - Math.cos(vh.h) * 16; cop.h = vh.h; cop.v = 0; cop.ai.follow = true;
        },
        upd: (dt, c) => { if (c.viol) return '캠페인 중 위반 발생! 순찰차가 한숨을 쉽니다.'; if (pl.mode !== 'drive') return '차에서 내리면 캠페인 실패!'; return (c.green || 0) >= 3; } },
      { say: [['박 순경', '(무전) 완벽해요! 칭찬 스티커 드립니다. 열 장 모으면… 그냥 뿌듯합니다.']], done: c => MISSIONS[3].cleanup(c) },
    ] },
  { id: 'm5', act: 1, giver: 'sera', char: 'doyun', req: ['m4'], title: '전직 레이서의 시험', sub: '조력자 윤세라 · 택시 면허', reward: { money: 10000, trust: 3 },
    after: () => { G.flags.taxi = 1; G.flags.park = 1; G.rel.sera += 20; toast('택시 일감·주차 챌린지가 폰에 열렸어요', 'ok'); },
    cleanup: () => hidePark(),
    steps: [
      { say: [['윤세라', '네가 탁 영감 손자? 택시 면허 따고 싶다며.'], ['@', '네! 정비소 빚 갚으려면 일을 늘려야 해서요.'], ['윤세라', '나도 한때 서킷의 번개였지. 지금은 주차의 신이고.'], ['윤세라', '첫 시험은 주차야. 길가 노란 칸에 반듯하게. 위쪽을 향해서.']],
        done: () => showPark(-114.5, -60, 0) },
      { o: '붕붕이를 타고 시험장(노란 칸)으로', upd: () => pl.mode === 'drive' && Math.hypot(pl.veh.x + 114.5, pl.veh.z + 60) < 30, tgt: () => PARK },
      { o: c => '노란 칸에 반듯하게 주차 (멈춰서 1초)', lim: 60, upd: (dt, c) => parkCheck(dt, c) },
      { say: [['윤세라', '…한 번에 넣네? 좋아, 합격. 택시 면허증 줄게.'], ['윤세라', '명심해. 손님은 짐이 아니야. 급정거 한 번에 팁이 날아간다.']], done: () => hidePark() },
    ] },
  { id: 'm6', act: 2, giver: 'gu', char: 'doyun', req: ['m5'], title: '꼼수모터스의 제안', sub: '라이벌 등장 · 이건 합법이야?', reward: { trust: 0 },
    after: c => { G.flags.act2 = 1; if (c.honest) { addT(6); G.rel.nat += 20; post('good', { user: '나특종_기자' }); } },
    steps: [
      { say: [['구만수', '반가워, 신입 사장님. 꼼수모터스의 구만수야.'], ['구만수', '정비소 빚이 삼백이라며? 내 일 하나 해. 이 서류봉투를… 50초 안에 시청까지.'], ['@', '50초요? 신호 다 지키면 절대 못 가는데요.'], ['구만수', '그러니까 돈을 많이 주지. 빨간불? 그건 권장 사항이야.']] },
      { ask: { who: '구만수', text: '어때, 이건 합법이야?', opts: [
        ['(거절) 빨간불은 권장 사항이 아닙니다', c => { c.honest = 1; G.prof.honest++; }],
        ['(수락) …딱 한 번만이요', c => { c.honest = 0; G.prof.sly++; }]] } },
      { if: c => c.honest, say: [['구만수', '쳇, 재미없긴. 후회하게 될 거야.'], ['나특종', '(찰칵) 방금 그 거절, 특종 각이네요! 열혈 기자 나특종입니다.'], ['나특종', '꼼수모터스 뒤를 캐는 중이에요. 언젠가 도움이 필요하면 시청 앞으로 와요.']] },
      { if: c => !c.honest, o: '서류봉투를 시청 앞으로 (50초)', go: SPOT.hall, need: 'veh', slow: true, lim: 50, failMsg: '늦었어요! 구만수: "쓸모없긴."' },
      { if: c => !c.honest, say: [['구만수', '(전화) 오~ 빠른데? 돈은 보냈어. 우리 앞으로 자주 보자고.'], ['@', '(…뭔가 찜찜하다)']], done: () => { pay(60000); addT(-5); post('rumor'); } },
    ] },
];
// 아직 비어 있는 다음 장 (기획서 2·3막 자리)
const MISSIONS_TBD = [
  { act: 2, title: '택시 기사의 하루', sub: '정비소 운영 해금 예정' },
  { act: 2, title: '라이벌의 유혹 2', sub: '"이건 합법이야?" 선택 이벤트' },
  { act: 3, title: '정정당당한 최종 승부', sub: '정직 엔딩 분기' },
];

const MS = { cur: null };
const misAvail = m => !G.done[m.id] && (m.req || []).every(r => G.done[r]);
const giverMission = gid => MISSIONS.find(m => m.giver === gid && misAvail(m));
function misStart(m) {
  if (MS.cur) return;
  if (m.char && m.char !== pl.cfg.id) return toast(josa(CHARS.find(c => c.id === m.char).name, '으로') + ' 진행하는 임무예요', 'bad');
  if (PUR.lv) return toast('단속부터 해결하세요!', 'bad');
  MS.cur = { m, i: -1, ctx: {}, timer: 0, st: null }; banner(m.act + '막 · ' + m.title, m.sub, '', 3.2); nextStep();
}
function nextStep() {
  const c = MS.cur; if (!c) return;
  for (;;) { c.i++; if (c.i >= c.m.steps.length) return misDone(); const s = c.m.steps[c.i]; if (s.if && !s.if(c.ctx)) continue; c.st = s; break; }
  const s = c.st; c.t = 0; c.timer = s.lim ? s.lim * DIFF[G.diff].time : 0; c.wait = false;
  s.init && s.init(c.ctx);
  if (s.hint) subtitle('도움말', s.hint, 8);
  if (s.say) { c.wait = true; talkSeq(s.say, () => { c.wait = false; s.done && s.done(c.ctx); nextStep(); }); }
  else if (s.ask) { c.wait = true; say(s.ask.who, s.ask.text, s.ask.opts.map(o => [o[0], () => { o[1](c.ctx); c.wait = false; nextStep(); }])); }
}
function misUpdate(dt) {
  const c = MS.cur; if (!c || c.wait || dlg || SW.on) return; const s = c.st;
  c.t += dt;
  if (c.timer > 0 && (c.timer -= dt) <= 0) return misFail(s.failMsg || '시간 초과! 치킨이… 아니 임무가 식었어요.');
  let ok = false;
  if (s.go) {
    const o = cur(), g = s.go, d = Math.hypot(o.x - g.x, o.z - g.z);
    const needOk = !s.need || (s.need === 'veh' ? pl.mode === 'drive' : pl.mode === 'walk');
    ok = d < g.r && needOk && (!s.slow || pl.mode !== 'drive' || Math.abs(pl.veh.v) < 2.5);
    if (d < g.r && !needOk && !c.warned) { c.warned = 1; toast(s.need === 'veh' ? '탈것을 타고 와야 해요' : '걸어서 들어가세요'); }
  }
  if (s.sw) ok = pl.cfg.id === s.sw && !SW.on;
  if (s.upd) { const r = s.upd(dt, c.ctx, c); if (typeof r === 'string') return misFail(r); ok = r; }
  if (ok) { s.done && s.done(c.ctx); nextStep(); }
}
function misTarget() {
  const c = MS.cur; if (!c || c.wait) return null; const s = c.st;
  if (s.go) return s.go; if (s.tgt) return s.tgt(); if (s.sw) { const o = chars.find(ch => ch.cfg.id === s.sw); return o.mode === 'drive' ? o.veh : o; }
  return null;
}
function misDone() {
  const c = MS.cur, m = c.m, r = m.reward || {};
  G.done[m.id] = 1; MS.cur = null;
  if (r.money) pay(r.money); if (r.trust) addT(r.trust); if (r.sticker) G.stickers += r.sticker;
  const parts = []; if (r.money) parts.push(won(r.money)); if (r.trust) parts.push('신뢰도 +' + r.trust); if (r.sticker) parts.push('칭찬 스티커 +' + r.sticker);
  banner('임무 완료!', m.title + (parts.length ? ' · ' + parts.join(' · ') : ''), '', 4.5); sfx('done');
  m.after && m.after(c.ctx); saveGame();
}
function misFail(reason) {
  const c = MS.cur; c.m.cleanup && c.m.cleanup(c.ctx);
  G.paused = true; $('#failr').textContent = reason; $('#fail').hidden = false; sfx('bad');
}
$('#retry').onclick = () => { $('#fail').hidden = true; G.paused = false; const c = MS.cur; c.ctx.viol = 0; c.warned = 0; c.i--; while (c.i >= 0 && c.m.steps[c.i].if && !c.m.steps[c.i].if(c.ctx)) c.i--; nextStep(); };
$('#giveup').onclick = () => { $('#fail').hidden = true; G.paused = false; MS.cur = null; toast('임무를 포기했어요. 의뢰인을 다시 찾아가면 처음부터!'); };

// 이름 있는 NPC에게 말 걸기: 임무가 있으면 시작, 없으면 평소 대화
function talkNamed(id) {
  const m = giverMission(id);
  if (m && !MS.cur) {
    if (m.char && m.char !== pl.cfg.id) return say(NPC[id].name, CHARS.find(c => c.id === m.char).name + '한테 할 이야기가 있는데…', [['알겠어요']]);
    return say(NPC[id].name, '(' + m.act + '막) ' + m.title + ' — 시작할까요?', [['시작하기', () => misStart(m)], ['나중에']]);
  }
  (IDLE[id] || (() => say(NPC[id].name, '…', [['안녕히']])))();
}
const IDLE = {
  tak: () => say('탁 박사', '빚은 ' + won(G.debt) + ' 남았다. 정비소 일은 내가 볼 테니 넌 돈을 벌어 와!', [
    ['빚 갚기 ₩100,000', () => { if (G.money < 100000) return toast('돈이 부족해요', 'bad'); pay(-100000); G.debt = Math.max(0, G.debt - 100000); toast('빚 남은 돈 ' + won(G.debt), 'ok'); if (!G.debt) banner('빚 청산!', '정비소가 온전히 우리 것', '', 5); saveGame(); }],
    ['엔진 수리 (₩' + Math.round((100 - pl.veh.eng) * 200).toLocaleString() + ')', () => service('수리', 200, () => pl.veh.eng, () => pl.veh.eng = 100, 16)],
    ['2층에서 자기 (아침까지 · 저장)', sleep],
    ['수다 떨기', () => relUp('tak', 4, '탁 박사 친밀도')], ['나가기']]),
  owner: () => G.flags.delivery ? deliveryTalk() : say('대박치킨 사장님', '바쁘다 바빠! 탁 박사한테 먼저 인사하고 와.', [['네']]),
  sera: () => say('윤세라', pick(['코너는 느리게 들어가서 빠르게 나오는 거야.', '레이싱? 언젠가. 지금은 네 정비소부터.', '너 오늘 신호 몇 번 지켰어?']), [['드라이브 이야기 듣기', () => relUp('sera', 5, '윤세라 친밀도')], ['안녕히']]),
  nat: () => say('나특종', G.flags.act2 ? '꼼수모터스가 뭔가 꾸미고 있어요. 증거를 모으는 중!' : '특종 냄새가 나요… 아직은 모르겠지만.', [['취재 도와주기', () => relUp('nat', 5, '나특종 친밀도')], ['안녕히']]),
  gu: () => say('구만수', G.done.m6 ? '또 봤네? 마음 바뀌면 언제든 와. 꼼수는 늘 열려 있어.' : '꼬마 사장님, 뭘 봐?', [['…']]),
  park: () => say('박 순경', '모범운전 부탁드려요! 빨간불에 멈춰 있으면 저희가 보고 있답니다.', [['수고하세요']]),
  parts: () => say('부품상 할아버지', '좋은 부품은 정직한 손님한테만 팔아.', [['네']]),
};
function initMissionNPCs() { for (const id of ['tak', 'owner', 'sera', 'nat', 'gu', 'park', 'parts']) NPC[id].talk = () => talkNamed(id); }

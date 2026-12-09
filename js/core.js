'use strict';
// core.js — 공용 상수·도구·렌더러·게임 상태·알림
const T = THREE, P = 74, HB = 30, H = 28.8, TAU = Math.PI * 2, $ = s => document.querySelector(s);
const clamp = (a, b, c) => Math.max(b, Math.min(c, a)), rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1)), pick = a => a[Math.floor(Math.random() * a.length)];
const lerp = (a, b, t) => a + (b - a) * t, angDiff = (a, b) => ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
const won = n => (n < 0 ? '-₩' : '₩') + Math.abs(Math.round(n)).toLocaleString('ko-KR');
const RC = k => (k + .5) * P;                 // 도로 중심 좌표 (k = -3..2)
const KN = v => clamp(Math.round(v / P - .5), -3, 2); // 좌표 → 가장 가까운 도로 번호
const blockOf = v => clamp(Math.round(v / P), -2, 2);
const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
// 고해상도 캔버스: 논리 크기(w,h)로 그리되 실제 픽셀은 s배 → 글자·창문·차선이 또렷하게
const cvx = (w, h, s, f) => { const c = document.createElement('canvas'); c.width = w * s; c.height = h * s; const g = c.getContext('2d'); g.scale(s, s); f(g, w, h); return c; };
let ANISO = 0; // 비스듬히 볼 때 흐려지지 않게 (기기 최대 이방성 필터)
const crisp = t => { if (!ANISO) ANISO = Math.min(16, ren.capabilities.getMaxAnisotropy() || 1); t.anisotropy = ANISO; t.encoding = T.sRGBEncoding; return t; };
const tex = (c, rx, ry) => { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); return crisp(t); };
const M = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c }, o));
const MWC = new Map(); // 정적 월드용 재질 캐시 (같은 색은 같은 재질 → 합치기 쉬움)
const MW = (c, o) => { const k = c + JSON.stringify(o || {}); if (!MWC.has(k)) MWC.set(k, M(c, o)); return MWC.get(k); };
function add(geo, mat, x, y, z, parent, shadow = true) { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = shadow; (parent || sc).add(o); return o; }

// 렌더러
const ren = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.1; ren.outputEncoding = T.sRGBEncoding;
const cvs = ren.domElement; cvs.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; document.body.prepend(cvs);
const sc = new T.Scene(), cam = new T.PerspectiveCamera(62, 1, .5, 900);
function resize() { ren.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); if (typeof fxResize === 'function') fxResize(); }
addEventListener('resize', resize);

// 게임 상태 (저장되는 값)
const G = {
  started: false, paused: false, tt: 0, clock: CFG.startClock,
  money: CFG.startMoney, trust: 30, debt: CFG.debt, diff: 'normal', ci: 0,
  done: {}, flags: {}, cats: {}, photos: {}, stickers: 0, lastRent: 0,
  prof: { obey: 0, seen: 0, unseen: 0, flee: 0, help: 0, honest: 0, sly: 0, del: 0, taxi: 0, pulled: 0 },
  rel: { tak: 10, sera: 0, nat: 0 }, relDay: {},
  feed: [], unread: 0, wx: 'clear', wxNext: 180, rain: 0, flagged: {},
  set: { sb: 1, vol: .8, q: 2, qv: 2, radio: 0 },
};
const day = () => Math.floor(G.clock / 1440), hour = () => (G.clock / 60) % 24;
const DOW = ['월', '화', '수', '목', '금', '토', '일'], dow = () => day() % 7;
const fineMul = () => DIFF[G.diff].fine;

// 신호등: 20초 주기. x축 통행 0~8 초록, 8~10 노랑
const ls = (ax, t) => { const a = ax === 'x' ? t % 20 : (t + 10) % 20; return a < 8 ? 'g' : a < 10 ? 'y' : 'r'; };
const LC = { g: 0x35e06a, y: 0xffc21a, r: 0xff3b30 };

// ===== 주인공 이름 (커스텀) =====
// 대사 속 {A}는 주인공 이름으로 바뀜. {A:이가} {A:와과} {A:아야} {A:이} {A:으로} {A:은는} {A:을를} 처럼 조사도 받침에 맞게 붙음
const NAME_DEFAULT = [CHARS[0].name];
const cleanName = (s, i) => (String(s || '').replace(/[\u0000-\u001f<>{}&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8)) || NAME_DEFAULT[i];
function applyNames(a) { CHARS[0].name = cleanName(a, 0); }
function jong(n) { const c = n.charCodeAt(n.length - 1); return c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : 0; }
function josa(n, j) {
  const b = jong(n) > 0, rieul = jong(n) === 8;
  const T2 = { '이가': ['이', '가'], '은는': ['은', '는'], '을를': ['을', '를'], '와과': ['과', '와'], '아야': ['아', '야'], '이': ['이', ''], '으로': [rieul ? '로' : '으로', '로'] };
  return T2[j] ? n + T2[j][b ? 0 : 1] : n + j;
}
const fmt = t => String(t).replace(/\{A(?::([^}]+))?\}/g, (m, j) => { const n = CHARS[0].name; return j ? josa(n, j) : n; });

// 알림들
function toast(m, c) {
  const d = document.createElement('div'); d.className = 't ' + (c || ''); d.textContent = fmt(m); $('#toasts').append(d);
  while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
  setTimeout(() => d.remove(), 3000);
}
let subT = 0;
function subtitle(who, text, dur = 4.5) {
  const s = $('#sub'); s.textContent = '';
  if (who) { const b = document.createElement('b'); b.textContent = who + ': '; s.append(b); }
  s.append(fmt(text)); subT = dur;
}
let banT = 0;
function banner(big, small, cls = '', dur = 3) {
  $('#bn1').textContent = fmt(big); $('#bn2').textContent = fmt(small || '');
  $('#banner').className = 'on ' + cls; banT = dur;
}
function tickNotices(dt) {
  if (subT > 0 && (subT -= dt) <= 0) $('#sub').textContent = '';
  if (banT > 0 && (banT -= dt) <= 0) $('#banner').className = '';
}
// 시민톡 게시
function post(kind, extra = {}) {
  const arr = FEED[kind]; if (!arr) return;
  const who = (extra.who || pl.cfg.name) + (extra.who ? '' : ' 씨');
  const txt = pick(arr).replace('{who}', who).replace('{lim}', extra.lim || 50);
  G.feed.unshift({ u: extra.user || pick(TALK_USERS), t: txt, d: clockStr(), l: ri(0, 40), k: kind });
  if (G.feed.length > 40) G.feed.pop();
  G.unread++;
}
function clockStr() { const h = Math.floor(hour()), m = Math.floor(G.clock % 60); return DOW[dow()] + ' ' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); }

function addT(n) {
  G.trust = clamp(G.trust + n, 0, 100);
  if (G.trust <= 0) { G.trust = 10; toast('블랙리스트 위기! 동네 사람들이 수군거려요', 'bad'); }
}
function pay(n) { G.money += n; }

// 움직이지 않는 월드 메시를 재질별로 하나로 합쳐 그리기 호출을 줄임 (모바일 성능)
function mergeStatic() {
  const buckets = new Map(), kill = [];
  for (const o of sc.children) {
    if (!o.isMesh || o.isInstancedMesh || o.userData.dyn) continue;
    o.updateMatrixWorld(true);
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    const multi = Array.isArray(o.material), mats = multi ? o.material : [o.material];
    const groups = multi && g.groups.length ? g.groups : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
    for (const gr of groups) {
      const m = mats[gr.materialIndex]; let b = buckets.get(m);
      if (!b) buckets.set(m, b = { pos: [], nor: [], uv: [], n: 0, cast: false });
      b.cast = b.cast || o.castShadow; const a = gr.start, e = gr.start + gr.count;
      b.pos.push(g.attributes.position.array.slice(a * 3, e * 3)); b.nor.push(g.attributes.normal.array.slice(a * 3, e * 3));
      b.uv.push(g.attributes.uv ? g.attributes.uv.array.slice(a * 2, e * 2) : new Float32Array(gr.count * 2)); b.n += gr.count;
    }
    kill.push(o);
  }
  kill.forEach(o => { sc.remove(o); });
  const cat = (arr, n, k) => { const out = new Float32Array(n * k); let off = 0; for (const a of arr) { out.set(a, off); off += a.length; } return out; };
  for (const [m, b] of buckets) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(cat(b.pos, b.n, 3), 3)); g.setAttribute('normal', new T.BufferAttribute(cat(b.nor, b.n, 3), 3)); g.setAttribute('uv', new T.BufferAttribute(cat(b.uv, b.n, 2), 2));
    g.computeBoundingSphere(); const mesh = new T.Mesh(g, m); mesh.castShadow = b.cast; mesh.receiveShadow = true; mesh.userData.dyn = 1; sc.add(mesh);
  }
}
// 멀리 있는 사람·차는 그리지 않음 (g.visible은 '존재 여부'로 쓰므로 자식만 끔)
function setNear(g, on) { if (g.userData.near === on) return; g.userData.near = on; for (const c of g.children) c.visible = on; }

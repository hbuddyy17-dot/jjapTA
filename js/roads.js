'use strict';
// roads.js — 도로 다양화: 중앙분리대 대로(유턴 구역), 일방통행, 비보호 좌회전·좌회전 금지·유턴 허용 교차로
// 설정은 config.js 의 ROADS · IXR. 여기서는 모양(분리대·노면 표시·표지판), 규칙 판정, 길 안내를 담당.

const roadOf = (ax, k) => ROADS[ax + ':' + k] || null;
const ixRule = n => IXR[n[0] + ',' + n[1]] || null;
const leftOf = d => [d[1], -d[0]];
const sameD = (a, b) => a[0] === b[0] && a[1] === b[1];
const isLeftTurn = (d, d2) => sameD(leftOf(d), d2);
// 노드 n에서 d 방향으로 출발해도 되나 (일방통행 확인)
function canGo(n, d) {
  const r = d[0] ? roadOf('z', n[1]) : roadOf('x', n[0]);
  return !(r && r.type === 'oneway' && (d[0] || d[1]) !== r.dir);
}
// 방향각 → 동서남북 4방향 단위벡터
const cardOf = h => { const s = Math.sin(h), c = Math.cos(h); return Math.abs(s) > Math.abs(c) ? [Math.sign(s), 0] : [0, Math.sign(c)]; };

// ===== 모양 =====
const ROAD_M = { curb: MW(0xb9b4a8, { roughness: .9 }), green: MW(0x5f8f4a, { roughness: 1 }), pole: MW(0x8d939c, { roughness: .6 }) };
const MEDIANS = [], UTURN_SPOTS = [];
function decal(c, w, l, x, z, d, y = .03) { // 바닥 표시 (화살표 등): 위쪽이 d 방향
  const t = crisp(new T.CanvasTexture(c));
  const m = new T.Mesh(new T.PlaneGeometry(w, l).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .3, depthWrite: false }));
  m.position.set(x, y, z); m.rotation.y = Math.atan2(-d[0], -d[1]); sc.add(m); return m;
}
const ROAD_TEX = {};
function arrowCanvas(kind) {
  if (ROAD_TEX[kind]) return ROAD_TEX[kind];
  const c = cvx(64, 160, 4, (g, w, h) => {
    g.strokeStyle = g.fillStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 9; g.lineCap = 'butt';
    if (kind === 'up') { g.fillRect(w / 2 - 6, 50, 12, 106); g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w / 2 + 24, 56); g.lineTo(w / 2 - 24, 56); g.closePath(); g.fill(); }
    if (kind === 'uturn') { // 왼쪽으로 도는 U자 화살표
      g.beginPath(); g.moveTo(w - 16, 156); g.lineTo(w - 16, 48); g.arc(w / 2 - 6, 48, w / 2 - 10, 0, Math.PI, true); g.lineTo(16, 98); g.stroke();
      g.beginPath(); g.moveTo(16, 140); g.lineTo(-4 + 6, 96); g.lineTo(34, 96); g.closePath(); g.fill();
    }
  });
  return ROAD_TEX[kind] = c;
}
// 표지판 그림
function signCanvas(kind, arrowRight) {
  return cvx(128, 128, 4, (g, w, h) => {
    const arrowL = (x, y, s, col, lw = 9) => { // 위로 가다 왼쪽으로 꺾이는 화살표
      g.strokeStyle = g.fillStyle = col; g.lineWidth = lw; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(x + 14 * s, y + 34 * s); g.lineTo(x + 14 * s, y); g.lineTo(x - 10 * s, y); g.stroke();
      g.beginPath(); g.moveTo(x - 26 * s, y); g.lineTo(x - 8 * s, y - 14 * s); g.lineTo(x - 8 * s, y + 14 * s); g.closePath(); g.fill();
    };
    if (kind === 'unprot') {
      g.fillStyle = '#fff'; g.fillRect(4, 14, w - 8, h - 28); g.strokeStyle = '#161c30'; g.lineWidth = 4; g.strokeRect(4, 14, w - 8, h - 28);
      arrowL(w / 2 + 6, 50, 1, '#1f8a3a'); g.fillStyle = '#161c30'; g.font = '900 30px "Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.fillText('비보호', w / 2, h - 24);
    } else if (kind === 'noleft') {
      g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, h / 2, 60, 0, TAU); g.fill(); g.strokeStyle = '#d32f2f'; g.lineWidth = 12; g.beginPath(); g.arc(w / 2, h / 2, 54, 0, TAU); g.stroke();
      arrowL(w / 2 + 4, 56, 1, '#161c30'); g.strokeStyle = '#d32f2f'; g.lineWidth = 11; g.beginPath(); g.moveTo(w / 2 - 38, h / 2 - 38); g.lineTo(w / 2 + 38, h / 2 + 38); g.stroke();
    } else if (kind === 'uturn') {
      g.fillStyle = '#1e5fbf'; g.beginPath(); g.arc(w / 2, h / 2, 60, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(w / 2, h / 2, 55, 0, TAU); g.stroke();
      g.lineWidth = 10; g.beginPath(); g.moveTo(w / 2 + 18, 100); g.lineTo(w / 2 + 18, 54); g.arc(w / 2, 54, 18, 0, Math.PI, true); g.lineTo(w / 2 - 18, 80); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2 - 18, 100); g.lineTo(w / 2 - 34, 76); g.lineTo(w / 2 - 2, 76); g.closePath(); g.fill();
    } else if (kind === 'oneway') {
      g.fillStyle = '#1e5fbf'; g.fillRect(2, 30, w - 4, 68); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(6, 34, w - 12, 60);
      g.save(); if (!arrowRight) { g.translate(w, 0); g.scale(-1, 1); }
      g.fillStyle = '#fff'; g.fillRect(16, 72, 70, 12); g.beginPath(); g.moveTo(112, 78); g.lineTo(82, 60); g.lineTo(82, 96); g.closePath(); g.fill(); g.restore();
      g.fillStyle = '#fff'; g.font = '900 20px "Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.fillText('일방통행', w / 2, 60);
    } else if (kind === 'noentry') {
      g.fillStyle = '#d32f2f'; g.beginPath(); g.arc(w / 2, h / 2, 60, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.fillRect(22, h / 2 - 12, w - 44, 24);
      g.font = '900 18px "Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.fillText('진입금지', w / 2, h / 2 + 46);
    }
  });
}
const SIGN_MAT = {};
function signMat(kind, r) {
  const k = kind + (r ? 'R' : ''); if (SIGN_MAT[k]) return SIGN_MAT[k];
  return SIGN_MAT[k] = new T.MeshBasicMaterial({ map: crisp(new T.CanvasTexture(signCanvas(kind, r))), transparent: true, alphaTest: .4 });
}
// 차가 d 방향으로 다가올 때 보이도록 세운 표지판 (기둥 포함)
// 표지판·작은 기둥은 인스턴스로 모아 그림 → 차에 받히면 기둥과 함께 하나씩 쓰러뜨릴 수 있음 (props.js)
const SIGN_SPECS = [], POST_SPECS = [], ROAD_SIGNS = [], ROAD_POSTS = [];
function roadSign(kind, x, z, d, y = 3.9, r = false, s = 1.1) { SIGN_SPECS.push({ kind, x, z, d, y, r, s }); }
function signPole(x, z, h = 3.4) { POST_SPECS.push({ x, z, h }); }
function buildSignMeshes() {
  const D2 = new T.Object3D(), plane = new T.PlaneGeometry(1, 1), groups = new Map();
  for (const sp of SIGN_SPECS) { const m = signMat(sp.kind, sp.r); if (!groups.has(m)) groups.set(m, []); groups.get(m).push(sp); }
  const put = (im, i, x, y, z, ry, s) => { D2.position.set(x, y, z); D2.rotation.set(0, ry, 0); D2.scale.set(s, s, 1); D2.updateMatrix(); im.setMatrixAt(i, D2.matrix); };
  for (const [m, L] of groups) {
    const im = new T.InstancedMesh(plane, m, L.length); sc.add(im);
    L.forEach((sp, i) => { put(im, i, sp.x, sp.y, sp.z, Math.atan2(-sp.d[0], -sp.d[1]), sp.s); ROAD_SIGNS.push({ im, i, x: sp.x, z: sp.z }); });
  }
  const back = new T.InstancedMesh(plane, ROAD_M.pole, SIGN_SPECS.length); sc.add(back);
  SIGN_SPECS.forEach((sp, i) => { put(back, i, sp.x + sp.d[0] * .02, sp.y, sp.z + sp.d[1] * .02, Math.atan2(sp.d[0], sp.d[1]), sp.s * .9); ROAD_SIGNS.push({ im: back, i, x: sp.x, z: sp.z }); });
  const posts = new T.InstancedMesh(new T.CylinderGeometry(.06, .06, 1, 6), ROAD_M.pole, Math.max(1, POST_SPECS.length)); posts.castShadow = true; sc.add(posts);
  POST_SPECS.forEach((sp, i) => { D2.position.set(sp.x, sp.h / 2, sp.z); D2.rotation.set(0, 0, 0); D2.scale.set(1, sp.h, 1); D2.updateMatrix(); posts.setMatrixAt(i, D2.matrix); ROAD_POSTS.push({ im: posts, i, x: sp.x, z: sp.z, h: sp.h }); });
}

function buildRoads() {
  const AX = { x: k => [RC(k), null], z: k => [null, RC(k)] };
  for (const key in ROADS) {
    const r = ROADS[key], ax = key[0], k = +key.slice(2), c = RC(k);
    // 좌표 도우미: 도로를 따라 a(along), 가로 o(offset) → 월드 x,z
    const W = (a, o) => ax === 'x' ? [c + o, a] : [a, c + o];
    const dAlong = s => ax === 'x' ? [0, s] : [s, 0];
    if (r.type === 'median') {
      for (let j = -3; j < 2; j++) {
        const a0 = RC(j) + 10.5, a1 = RC(j + 1) - 10.5, mid = (j + 1) * P, gap = (r.uturn || []).includes(j);
        const parts = gap ? [[a0, mid - 6], [mid + 6, a1]] : [[a0, a1]];
        for (const [p0, p1] of parts) {
          const L = p1 - p0, [x, z] = W((p0 + p1) / 2, 0), gw = ax === 'x' ? [1.1, L] : [L, 1.1], tw = ax === 'x' ? [.8, L - .4] : [L - .4, .8];
          add(new T.BoxGeometry(gw[0], .24, gw[1]), ROAD_M.curb, x, .12, z); add(new T.BoxGeometry(tw[0], .06, tw[1]), ROAD_M.green, x, .27, z);
          MEDIANS.push({ ax, c, a0: p0, a1: p1 });
        }
        if (gap) { // 유턴 구역: 분리대 끝 표지판 + 노면 U자 화살표 (양쪽 방향)
          UTURN_SPOTS.push({ x: W(mid, 0)[0], z: W(mid, 0)[1] });
          for (const s of [1, -1]) {
            const d = dAlong(s), rt = rightOf(d), tip = W(mid - s * 6.6, 0);
            signPole(tip[0], tip[1], 2.6); roadSign('uturn', tip[0], tip[1], d, 2.9, false, .9);
            const at = W(mid - s * 11, 0); decal(arrowCanvas('uturn'), 2.2, 5.4, at[0] + rt[0] * 1.9, at[1] + rt[1] * 1.9, d);
          }
        }
      }
    }
    if (r.type === 'oneway') {
      // 가운데 노란 점선 덮고 흰 점선
      const len = 400, cov = add(new T.PlaneGeometry(ax === 'x' ? .5 : len, ax === 'x' ? len : .5).rotateX(-Math.PI / 2), MW(0x2f333c, { roughness: .95 }), ...(ax === 'x' ? [c, .03, 0] : [0, .03, c]), sc, false);
      cov.receiveShadow = true;
      for (let a = -196; a < 196; a += 8) {
        const near = Math.abs(((a % P) + P) % P - P / 2) < 12; if (near) continue;
        const [x, z] = W(a, 0); add(new T.PlaneGeometry(ax === 'x' ? .22 : 3.2, ax === 'x' ? 3.2 : .22).rotateX(-Math.PI / 2), MW(0xe6e6e6, { roughness: .8 }), x, .035, z, sc, false);
      }
      const d = dAlong(r.dir);
      for (let j = -3; j < 2; j++) for (const f of [.3, .7]) for (const o of [-3.5, 3.5]) {
        const [x, z] = W(RC(j) + P * f, o); decal(arrowCanvas('up'), 1.6, 4, x, z, d);
      }
      // 교차로마다: 옆길에서 들어오는 차에게 '일방통행' 표지, 거꾸로 들어오려는 차에게 '진입금지'
      for (let j = -3; j <= 2; j++) {
        const n = RC(j);
        for (const s of [1, -1]) { // 옆길에서 s 방향으로 다가오는 차
          const cd = ax === 'x' ? [s, 0] : [0, s], rt = rightOf(cd);
          const px = (ax === 'x' ? c : n) + cd[0] * 7.8 + rt[0] * 8, pz = (ax === 'x' ? n : c) + cd[1] * 7.8 + rt[1] * 8; // 신호등 기둥에 붙임
          roadSign('oneway', px, pz, cd, 3.3, sameD(rightOf(cd), d), 1.2);
        }
        const wd = [-d[0], -d[1]], rt = rightOf(wd), [ex, ez] = W(n + (r.dir > 0 ? -1 : 1) * 10.5, 0);
        if (j > -3 || r.dir < 0) if (j < 2 || r.dir > 0) { const px = ex + rt[0] * 7.6, pz = ez + rt[1] * 7.6; signPole(px, pz, 2.8); roadSign('noentry', px, pz, wd, 2.6, false, 1); }
      }
    }
  }
  // 특별 교차로 표지판: 각 방향에서 오는 차가 건너편 오른쪽 신호등 기둥에서 보도록
  for (const key in IXR) {
    const [i, j] = key.split(',').map(Number), kind = IXR[key], cx = RC(i), cz = RC(j);
    for (const d of DIRS) {
      const from = [i - d[0], j - d[1]]; if (!inG(from[0]) || !inG(from[1]) || !canGo(from, d)) continue;
      const rt = rightOf(d), px = cx + d[0] * 8 + rt[0] * 8 - d[0] * .2, pz = cz + d[1] * 8 + rt[1] * 8 - d[1] * .2;
      roadSign(kind, px, pz, d, 4.25, false, 1.05);
    }
  }
}
buildRoads(); buildSignMeshes();

// 중앙분리대 충돌 (플레이어·경찰차) → 부딪힌 속도
function medianCollide(vh) {
  const r = .55 + vh.wid / 2;
  for (const m of MEDIANS) {
    const off = m.ax === 'x' ? vh.x - m.c : vh.z - m.c, al = m.ax === 'x' ? vh.z : vh.x;
    if (Math.abs(off) >= r || al < m.a0 - vh.len / 2 || al > m.a1 + vh.len / 2) continue;
    const s = Math.sign(off) || 1; if (m.ax === 'x') vh.x = m.c + s * r; else vh.z = m.c + s * r;
    const hv = Math.abs(vh.v); if (hv > 2) vh.v *= .6; return hv;
  }
  return 0;
}
// 시민 차량이 이 구간에서 반대 차선으로 추월해도 되나 (분리대 대로는 안 됨)
function canPass(A) { const r = A.d[0] ? roadOf('z', A.a[1]) : roadOf('x', A.a[0]); return !(r && r.type === 'median'); }

// ===== 플레이어 판정 =====
const RR = { key: '', seen: {}, hd: null, cand: null, turn: null, lt: 0 };
function roadRules(dt, vh, inI, onR) {
  if (G.tt - RR.lt > 1) { RR.hd = null; RR.cand = null; RR.turn = null; } RR.lt = G.tt; // 방금 차에 탔으면 새로 시작
  const ux = ((vh.x + P / 2) % P + P) % P - P / 2, vert = Math.abs(ux) >= HB;
  // 특별한 도로에 들어서면 안내
  if (onR && !inI) {
    const key = vert ? 'x:' + KN(vh.x) : 'z:' + KN(vh.z), r = ROADS[key];
    if (key !== RR.key) {
      RR.key = key;
      if (r && G.tt - (RR.seen[key] || -99) > 90) {
        RR.seen[key] = G.tt;
        if (r.type === 'oneway') toast('일방통행 · ' + r.name + ' — ' + r.to + '으로만 가요');
        else toast('중앙분리대 대로 · ' + r.name + ' — 유턴은 유턴 구역에서만');
        if (!G.flags['tip_' + r.type]) { G.flags['tip_' + r.type] = 1; subtitle('도움말', r.type === 'oneway' ? '일방통행 도로예요. 바닥 화살표 방향으로만 달려요. 두 차선 모두 같은 방향이라 반대로 가면 역주행!' : '가운데 분리대는 넘을 수 없어요. 파란 「유턴」 표지판이 있는 틈에서만 돌아갈 수 있어요.', 8); }
      }
    }
  }
  // 교차로 회전 판정
  const n = [KN(vh.x), KN(vh.z)];
  if (inI && !RR.turn && Math.abs(vh.v) > 1) RR.turn = { d: cardOf(vh.h), h: vh.h, n, bad: false, t: G.tt };
  if (inI && RR.turn && ixRule(RR.turn.n) === 'unprot' && angDiff(RR.turn.h, vh.h) > .35) {
    // 비보호 좌회전 중: 맞은편에서 교차로로 다가오는 직진 차가 있으면 양보 위반
    const od = [-RR.turn.d[0], -RR.turn.d[1]];
    for (const o of AIV) { const A = o.ai; if (!A || A.ph !== 'road' || A.chase || !sameD(A.d, od)) continue; if (A.a[0] + od[0] === RR.turn.n[0] && A.a[1] + od[1] === RR.turn.n[1] && P - A.s < 34 && o.v > 3) RR.turn.bad = true; }
  }
  if (!inI && RR.turn) {
    const t = RR.turn, d2 = cardOf(vh.h), rule = ixRule(t.n); RR.turn = null;
    if (isLeftTurn(t.d, d2) && !PUR.lv) {
      if (rule === 'noleft') violation('noleft', vh.x, vh.z, true);
      else if (rule === 'unprot') { if (t.bad) violation('yield', vh.x, vh.z, true); else { addT(.5); toast('비보호 좌회전 깔끔! 맞은편 확인 굿', 'ok'); } }
    }
  }
  // 유턴 판정: 진행 방향이 정반대로 바뀌면 (중간에 12m 미만으로 옆을 본 건 회전 중으로 봄)
  const c = cardOf(vh.h), dist = Math.abs(vh.v) * dt;
  if (!RR.hd) RR.hd = { c };
  if (sameD(c, RR.hd.c)) RR.cand = null;
  else {
    if (!RR.cand || !sameD(RR.cand.c, c)) RR.cand = { c, acc: 0, x: RR.cand ? RR.cand.x : vh.x, z: RR.cand ? RR.cand.z : vh.z, road: RR.cand ? RR.cand.road : onR };
    RR.cand.acc += dist;
    if (RR.cand.acc > 12) {
      const U = RR.cand, opposite = U.c[0] === -RR.hd.c[0] && U.c[1] === -RR.hd.c[1];
      RR.hd = { c: U.c }; RR.cand = null;
      if (opposite && U.road && !PUR.lv && U.z < 192) {
        const okSpot = UTURN_SPOTS.some(s => Math.hypot(s.x - U.x, s.z - U.z) < 16) || Object.keys(IXR).some(k => { if (IXR[k] !== 'uturn') return false; const [i, j] = k.split(',').map(Number); return Math.hypot(RC(i) - U.x, RC(j) - U.z) < 18; });
        if (okSpot) { addT(.3); toast('유턴 구역에서 깔끔한 유턴!', 'ok'); } else violation('uturn', U.x, U.z, true);
      }
    }
  }
}
// 일방통행 역주행 판정용: 지금 달리는 도로가 일방통행이면 허용 방향(+1/-1)
function onewayDir(vert, x, z) { const r = vert ? roadOf('x', KN(x)) : roadOf('z', KN(z)); return r && r.type === 'oneway' ? r.dir : 0; }

// ===== 길 안내 (일방통행을 지키는 경로) =====
function gridRoute(from, to, drive) {
  if (Math.hypot(to.x - from.x, to.z - from.z) < 34) return [[from.x, from.z], [to.x, to.z]];
  const ends = (x, z, start) => {
    const kx = KN(x), kz = KN(z), onV = Math.abs(x - RC(kx)) < 10, onH = Math.abs(z - RC(kz)) < 10, out = [];
    if (onV && onH) return [{ n: [kx, kz], c: Math.hypot(x - RC(kx), z - RC(kz)) }];
    if (onV || onH) {
      const a = onV ? z : x, k0 = clamp(Math.floor(a / P - .5), -3, 2), k1 = clamp(k0 + 1, -3, 2);
      for (const kk of k0 === k1 ? [k0] : [k0, k1]) {
        const n = onV ? [kx, kk] : [kk, kz], dir = Math.sign(RC(kk) - a) || 1, d = onV ? [0, dir] : [dir, 0];
        // 출발: 지점 → 노드 방향으로 가도 되나 / 도착: 노드 → 지점 방향으로 가도 되나
        if (drive) { const pd = start ? d : [-d[0], -d[1]]; const r = onV ? roadOf('x', kx) : roadOf('z', kz); if (r && r.type === 'oneway' && (pd[0] || pd[1]) !== r.dir) continue; }
        let c = Math.abs(RC(kk) - a);
        // 뒤쪽 노드는 유턴이 필요하니 웬만하면 피함
        if (start && drive && from.h !== undefined) { const f = [Math.sin(from.h), Math.cos(from.h)]; if (f[0] * d[0] + f[1] * d[1] < -.5) c += 150; }
        out.push({ n, c });
      }
      return out;
    }
    return [{ n: [kx, kz], c: Math.hypot(x - RC(kx), z - RC(kz)) }];
  };
  const S = ends(from.x, from.z, true), E = ends(to.x, to.z, false); if (!S.length || !E.length) return null;
  let best = null;
  for (const s of S) {
    // BFS (노드 6×6, 일방통행 방향 지킴)
    const id = n => (n[0] + 3) * 6 + (n[1] + 3), prev = new Map([[id(s.n), null]]), q = [s.n], dist = new Map([[id(s.n), 0]]);
    while (q.length) { const n = q.shift(); for (const d of DIRS) { const m = [n[0] + d[0], n[1] + d[1]]; if (!inG(m[0]) || !inG(m[1]) || (drive && !canGo(n, d)) || dist.has(id(m))) continue; dist.set(id(m), dist.get(id(n)) + 1); prev.set(id(m), n); q.push(m); } }
    for (const e of E) {
      if (!dist.has(id(e.n))) continue;
      const cost = s.c + dist.get(id(e.n)) * P + e.c;
      if (!best || cost < best.cost) { const path = []; let n = e.n; while (n) { path.unshift(n); n = prev.get(id(n)); } best = { cost, path }; }
    }
  }
  if (!best) return null;
  return [[from.x, from.z], ...best.path.map(n => [RC(n[0]), RC(n[1])]), [to.x, to.z]];
}

// 미니맵: 분리대(밝은 선), 일방통행(화살표), 유턴 구역(파란 점)
function drawRoadMarks(g) {
  for (const m of MEDIANS) { g.fillStyle = '#c9c4b8'; if (m.ax === 'x') g.fillRect(m.c - 1.2, m.a0, 2.4, m.a1 - m.a0); else g.fillRect(m.a0, m.c - 1.2, m.a1 - m.a0, 2.4); }
  for (const s of UTURN_SPOTS) dot(g, s.x, s.z, 3.5, '#3d8bff');
  for (const key in ROADS) {
    const r = ROADS[key]; if (r.type !== 'oneway') continue;
    const ax = key[0], c = RC(+key.slice(2)); g.fillStyle = '#ffffff';
    for (let j = -3; j < 2; j++) {
      const a = RC(j) + P / 2, s = r.dir * 5, [x, z] = ax === 'x' ? [c, a] : [a, c], d = ax === 'x' ? [0, 1] : [1, 0];
      g.beginPath(); g.moveTo(x + d[0] * s, z + d[1] * s); g.lineTo(x - d[0] * s + d[1] * 4, z - d[1] * s + d[0] * 4); g.lineTo(x - d[0] * s - d[1] * 4, z - d[1] * s - d[0] * 4); g.closePath(); g.fill();
    }
  }
}

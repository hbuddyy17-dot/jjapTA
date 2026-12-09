'use strict';
// traffic.js — 차선을 따라 달리고 신호를 지키는 시민 차량·버스·순찰차
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const inG = k => k >= -3 && k <= 2;
const rightOf = d => [-d[1], d[0]];
const AIV = [];
const LANE = 3.5;

function aiPos(A) { const r = rightOf(A.d); return [RC(A.a[0]) + A.d[0] * A.s + r[0] * A.lane, RC(A.a[1]) + A.d[1] * A.s + r[1] * A.lane]; }
function placeAI(vh, far) {
  for (let t = 0; t < 60; t++) {
    const a = [ri(-3, 2), ri(-3, 2)], d = pick(DIRS);
    if (!inG(a[0] + d[0]) || !inG(a[1] + d[1]) || !canGo(a, d)) continue; // 일방통행 지키기
    const A = { a, d, s: rnd(14, P - 24), ph: 'road', lane: LANE, laneT: LANE, blk: 0, u: 0, vmax: vh.sp.top * .42 };
    const [x, z] = aiPos(A);
    if (far && Math.hypot(x - cam.position.x, z - cam.position.z) < 110) continue;
    if (ALLV.some(o => o !== vh && Math.hypot(o.x - x, o.z - z) < 12)) continue;
    Object.assign(vh.ai, A); vh.x = x; vh.z = z; vh.h = Math.atan2(d[0], d[1]); vh.v = 0; return;
  }
}
function spawnAI(type, color, extra) {
  const vh = makeVeh(type, 0, 0, 0, color); vh.ai = Object.assign({}, extra || {});
  if (vh.ai.route) { const A = vh.ai; A.a = A.route[0].slice(); A.ri = 1; A.d = [Math.sign(A.route[1][0] - A.a[0]), Math.sign(A.route[1][1] - A.a[1])]; A.s = 20; A.ph = 'road'; A.lane = A.laneT = LANE; A.blk = 0; A.vmax = vh.sp.top * .8; const p = aiPos(A); vh.x = p[0]; vh.z = p[1]; vh.h = Math.atan2(A.d[0], A.d[1]); }
  else placeAI(vh, false);
  AIV.push(vh); return vh;
}
// 앞쪽 장애물에 맞춘 최고 속도
function obstacleLimit(vh) {
  const fx = Math.sin(vh.h), fz = Math.cos(vh.h); let lim = 99, stat = null;
  const test = (x, z, len, o) => {
    const rx = x - vh.x, rz = z - vh.z, f = rx * fx + rz * fz; if (f <= 0 || f > 24) return;
    const lat = Math.abs(rx * fz - rz * fx); if (lat > 2.4) return;
    const l = Math.max(0, (f - vh.len / 2 - len / 2 - 2.2) * 1.2);
    if (l < lim) { lim = l; stat = o; }
  };
  for (const o of ALLV) if (o !== vh && !o.hidden) test(o.x, o.z, o.len, o);
  if (pl && pl.mode === 'walk') test(pl.x, pl.z, .6, pl);
  for (const c of chars) if (c !== pl && c.mode === 'walk') test(c.x, c.z, .6, c);
  return [lim, stat];
}
function startTurn(vh) {
  const A = vh.ai, b = [A.a[0] + A.d[0], A.a[1] + A.d[1]];
  let d2;
  if (A.route) { const nx = A.route[(A.ri + 1) % A.route.length]; d2 = [Math.sign(nx[0] - b[0]), Math.sign(nx[1] - b[1])]; A.ri = (A.ri + 1) % A.route.length; }
  else {
    const all = DIRS.filter(d => !(d[0] === -A.d[0] && d[1] === -A.d[1]) && inG(b[0] + d[0]) && inG(b[1] + d[1]));
    // 일방통행·좌회전 금지 지키기 (갈 곳이 없으면 어쩔 수 없이 아무 데나)
    const ok = all.filter(d => canGo(b, d) && !(ixRule(b) === 'noleft' && isLeftTurn(A.d, d))), opts = ok.length ? ok : all;
    const straight = opts.find(d => d[0] === A.d[0] && d[1] === A.d[1]);
    d2 = straight && Math.random() < .55 ? straight : pick(opts);
  }
  const B = [RC(b[0]), RC(b[1])], r1 = rightOf(A.d), r2 = rightOf(d2);
  const p0 = [vh.x, vh.z], p2 = [B[0] + d2[0] * 7 + r2[0] * LANE, B[1] + d2[1] * 7 + r2[1] * LANE];
  const p1 = d2[0] === A.d[0] && d2[1] === A.d[1] ? [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2] : [B[0] + (r1[0] + r2[0]) * LANE, B[1] + (r1[1] + r2[1]) * LANE];
  A.bz = [p0, p1, p2]; A.u = 0; A.len = (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + Math.hypot(p2[0] - p1[0], p2[1] - p1[1])) * .9;
  A.ph = 'turn'; A.b = b; A.d2 = d2; A.lane = A.laneT = LANE; A.stopped = false;
}
function aiStep(vh, dt) {
  const A = vh.ai; let vdes = A.vmax * (1 - G.rain * .2);
  if (A.ph === 'road') {
    const ax = A.d[0] ? 'x' : 'z', stopS = P - 11.5, rem = stopS - A.s;
    if (rem > -.5) { const L = ls(ax, G.tt); if (L === 'r' || (L === 'y' && rem > 7)) vdes = Math.min(vdes, Math.sqrt(2 * 6 * Math.max(0, rem - .3))); }
    if (A.stops && !A.stopped && A.stops.has(A.a + '>' + A.d)) { // 버스 정류장
      const r2 = P / 2 - A.s; if (r2 > -1) vdes = Math.min(vdes, Math.sqrt(2 * 3 * Math.max(0, r2))); if (r2 < .6 && vh.v < .3) { A.wait = 5; A.stopped = true; }
    }
    if (A.wait > 0) { A.wait -= dt; vdes = 0; }
  }
  const [ol, ob] = obstacleLimit(vh); vdes = Math.min(vdes, ol);
  vh.v += clamp(vdes - vh.v, -14 * dt, 4 * dt); if (vh.v < 0) vh.v = 0; vh.br = vdes < vh.v - .5 || vh.v < .1 ? 1 : 0;
  // 막힘 처리: 세워진 차는 추월, 오래 막히면 멀리서 다시 등장
  if (ol < .5 && vh.v < .3) A.blk += dt; else A.blk = Math.max(0, A.blk - dt);
  if (A.ph === 'road' && A.blk > 2.5 && ob && ob !== pl && !ob.ai && Math.abs(ob.v || 0) < .5 && A.s < P - 20 && canPass(A)) { A.laneT = -LANE; A.pass = ob; }
  if (A.pass && A.ph === 'road') { const rx = A.pass.x - vh.x, rz = A.pass.z - vh.z; if (rx * Math.sin(vh.h) + rz * Math.cos(vh.h) < -7) { A.laneT = LANE; A.pass = null; } }
  if (A.blk > 14 && !A.route) { placeAI(vh, true); A.blk = 0; A.pass = null; return; }
  if (A.ph === 'road') {
    A.s += vh.v * dt; A.lane += clamp(A.laneT - A.lane, -dt * 2.5, dt * 2.5);
    if (A.s >= P - 7) startTurn(vh);
    else { const p = aiPos(A); vh.x = p[0]; vh.z = p[1]; vh.h = Math.atan2(A.d[0], A.d[1]); }
  }
  if (A.ph === 'turn') {
    A.u = Math.min(1, A.u + vh.v * dt / A.len); const [p0, p1, p2] = A.bz, u = A.u, w = 1 - u;
    vh.x = w * w * p0[0] + 2 * w * u * p1[0] + u * u * p2[0]; vh.z = w * w * p0[1] + 2 * w * u * p1[1] + u * u * p2[1];
    const tx = 2 * w * (p1[0] - p0[0]) + 2 * u * (p2[0] - p1[0]), tz = 2 * w * (p1[1] - p0[1]) + 2 * u * (p2[1] - p1[1]);
    if (tx || tz) vh.h = Math.atan2(tx, tz);
    if (A.u >= 1) { A.a = A.b; A.d = A.d2; A.s = 7; A.ph = 'road'; }
  }
}

// 버스 노선 (도로 번호 기준 사각형 순환) + 정류장
const BUS_ROUTE = [[-2, -2], [1, -2], [1, 1], [-2, 1]];
function routeNodes(r) { const out = []; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; let c = a.slice(); out.push(c.slice()); while (c[0] !== b[0] || c[1] !== b[1]) { c = [c[0] + Math.sign(b[0] - c[0]), c[1] + Math.sign(b[1] - c[1])]; if (c[0] !== b[0] || c[1] !== b[1]) out.push(c.slice()); } } return out; }
const BUS_NODES = routeNodes(BUS_ROUTE);
const BUS_STOP_EDGES = new Set();
[[0, '주택가 입구'], [4, '쌍굴뚝 공장'], [5, '경찰서'], [8, '대관람차'], [11, '언덕 전망대']].forEach(([i, name]) => {
  const a = BUS_NODES[i], b = BUS_NODES[(i + 1) % BUS_NODES.length], d = [b[0] - a[0], b[1] - a[1]], r = rightOf(d);
  BUS_STOP_EDGES.add(a + '>' + d);
  busStop(RC(a[0]) + d[0] * P / 2 + r[0] * 8.6, RC(a[1]) + d[1] * P / 2 + r[1] * 8.6, Math.atan2(-r[0], -r[1]), name);
});

let BUS = null;
function initTraffic() {
  const cols = [0x9aa4b4, 0x2b2f38, 0xf4f4f4, 0x8a1c1c, 0x1f4e79, 0x6b8e23, 0xc0c4cc, 0x3c3c3c];
  for (let i = 0; i < 15; i++) spawnAI(i % 4 === 0 ? 'taxi' : 'sedan', i % 4 === 0 ? undefined : pick(cols));
  for (let i = 0; i < 2; i++) { const c = spawnAI('police'); c.ai.cop = true; }
  BUS = spawnAI('bus', undefined, { route: BUS_NODES, stops: BUS_STOP_EDGES });
}
function updateTraffic(dt) {
  for (const vh of AIV) {
    if (vh.ai.chase || vh.ai.follow) continue; // 경찰 추격/호위는 police.js
    aiStep(vh, dt);
    const near = Math.abs(vh.x - cam.position.x) + Math.abs(vh.z - cam.position.z) < 230; setNear(vh.m.g, near);
    if (near) vdraw(vh, dt); else { vh.m.g.position.set(vh.x, 0, vh.z); }
  }
}

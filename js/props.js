'use strict';
// props.js — 길가 물건 물리: 인도 턱, 쓰러지는 신호등·가로등·표지판 기둥, 단단한 나무, 사람과 부딪힘
// 신호등·가로등·표지판은 인스턴스 메시라서, 쓰러질 땐 그 인스턴스의 행렬만 "기둥 밑동을 축으로" 돌림.

const SLAB = .25;          // 인도 높이 (world.js 블록 판 높이)
const BLD = 27.4;          // 건물이 시작되는 선 (블록 중심에서) — 걷기 충돌과 같음
const PROPS = [];
{
  const M4 = new T.Matrix4(), grab = (im, i) => { im.getMatrixAt(i, M4); return M4.clone(); };
  // 신호등 (world.js와 같은 순서: 교차로마다 네 모퉁이)
  let n = 0;
  IX.forEach(p => [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(o => {
    const x = p[0] + o[0] * 8, z = p[1] + o[1] * 8;
    PROPS.push({ kind: 'sig', x, z, r: .22, h: 6.2, parts: [pole, head, lx, lz].map(im => [im, n, grab(im, n)]) }); n++;
  }));
  LAMPS.forEach((l, i) => PROPS.push({ kind: 'lamp', x: l[0], z: l[1], r: .16, h: 5.8, parts: [[LAMP_P, i, grab(LAMP_P, i)], [LAMP_B, i, grab(LAMP_B, i)]] }));
  ROAD_POSTS.forEach(s => PROPS.push({ kind: 'post', x: s.x, z: s.z, r: .12, h: s.h, parts: [[s.im, s.i, grab(s.im, s.i)]] }));
  TREES.forEach(t => PROPS.push({ kind: 'tree', x: t[0], z: t[1], r: .4 * t[2], solid: 1 }));
  // 표지판은 가장 가까운 기둥에 붙여서 같이 쓰러짐
  for (const s of ROAD_SIGNS) {
    let best = null, bd = 1.6;
    for (const p of PROPS) { if (p.solid) continue; const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < bd) { bd = d; best = p; } }
    if (best) best.parts.push([s.im, s.i, grab(s.im, s.i)]);
  }
}
const propNear = (x, z, R) => PROPS.filter(p => Math.abs(p.x - x) < R && Math.abs(p.z - z) < R);

// 쓰러뜨리기: dir 방향으로 넘어감
const _q = new T.Quaternion(), _ax = new T.Vector3(), _m = new T.Matrix4(), _t1 = new T.Matrix4(), _t2 = new T.Matrix4();
function propPose(p, ang) {
  _ax.set(p.dir[1], 0, -p.dir[0]).normalize(); _q.setFromAxisAngle(_ax, ang);
  _t1.makeTranslation(p.x, SLAB, p.z); _t2.makeTranslation(-p.x, -SLAB, -p.z);
  _m.makeRotationFromQuaternion(_q).premultiply(_t1).multiply(_t2);
  for (const [im, i, o] of p.parts) { im.setMatrixAt(i, _m.clone().multiply(o)); im.instanceMatrix.needsUpdate = true; }
}
function knockProp(p, dx, dz, speed) {
  const l = Math.hypot(dx, dz) || 1; p.dir = [dx / l, dz / l]; p.down = 1; p.ft = 0; p.at = G.tt;
  p.end = Math.PI / 2 - Math.atan2(.4, p.h);   // 땅에 닿는 각도
  sfxThud(Math.min(1, speed / 12));
  const what = p.kind === 'sig' ? '신호등' : p.kind === 'lamp' ? '가로등' : '표지판';
  const fee = p.kind === 'sig' ? 60000 : p.kind === 'lamp' ? 40000 : 20000;
  pay(-fee); toast('쾅! ' + what + '이 쓰러졌어요 · 공공시설 배상금 ' + won(fee), 'bad');
  violation('prop', p.x, p.z);
}
function updateProps(dt) {
  for (const p of PROPS) {
    if (!p.down) continue;
    if (p.ft < 1) {   // 넘어가는 중 (중력처럼 점점 빨라지다 살짝 튕김)
      p.ft = Math.min(1, p.ft + dt / .75); const f = p.ft, e = f < .85 ? (f / .85) ** 2 : 1 - Math.sin((f - .85) / .15 * Math.PI) * .06;
      propPose(p, p.end * e);
    } else if (G.tt - p.at > 120 && Math.hypot(p.x - cur().x, p.z - cur().z) > 70) {   // 2분 뒤, 안 볼 때 수리
      p.down = 0; for (const [im, i, o] of p.parts) { im.setMatrixAt(i, o); im.instanceMatrix.needsUpdate = true; }
    }
  }
}
function sfxThud(k) {
  if (!AU.on) return; const t = AU.ctx.currentTime;
  tone(70, t, .25, 'sine', .25 * k + .05, AU.master); tone(1400, t, .12, 'triangle', .04 * k, AU.master);
}

// ===== 차 =====
// 차 상자 안에 점(x,z)이 반경 r만큼 들어왔나 → 밀어낼 방향·깊이
function carHit(vh, x, z, r) {
  const fx = Math.sin(vh.h), fz = Math.cos(vh.h), dx = x - vh.x, dz = z - vh.z;
  const lz = dx * fx + dz * fz, lx = dx * fz - dz * fx, hl = vh.len / 2 + r, hw = vh.wid / 2 + r;
  if (Math.abs(lz) >= hl || Math.abs(lx) >= hw) return null;
  const ez = hl - Math.abs(lz), ex = hw - Math.abs(lx);
  // 차를 물건 반대쪽으로 밀 벡터 (월드 좌표)
  return ez < ex ? { px: -fx * Math.sign(lz || 1) * ez, pz: -fz * Math.sign(lz || 1) * ez, front: lz > 0 } : { px: -fz * Math.sign(lx || 1) * ex, pz: fx * Math.sign(lx || 1) * ex, front: false };
}
// 플레이어 차: 기둥·나무·사람과 부딪힘
function propCollide(vh) {
  const sp = Math.abs(vh.v);
  for (const p of propNear(vh.x, vh.z, 6)) {
    if (p.down) continue;
    const h = carHit(vh, p.x, p.z, p.r); if (!h) continue;
    if (!p.solid && sp > 2.5) { knockProp(p, Math.sin(vh.h) * Math.sign(vh.v), Math.cos(vh.h) * Math.sign(vh.v), sp); vh.v *= .6; continue; }
    vh.x += h.px; vh.z += h.pz;
    if (sp > 4) crash(sp * .7, null);
    vh.v *= sp > 1 ? -.2 : 0;
  }
  // 사람: 빠르면 넘어지고, 느리면 차가 막힘 (관통 안 함)
  for (const n of npcs) {
    if (!n.g.visible || n.down > 0 || Math.abs(n.x - vh.x) > 6 || Math.abs(n.z - vh.z) > 6) continue;
    const h = carHit(vh, n.x, n.z, .3); if (!h) continue;
    if (sp > 2.2) { knockPerson(n, Math.sin(vh.h) * Math.sign(vh.v), Math.cos(vh.h) * Math.sign(vh.v), sp); vh.v *= .5; }
    else { vh.x += h.px; vh.z += h.pz; vh.v = 0; if (!n.honk || G.tt - n.honk > 3) { n.honk = G.tt; setExpr(n, 's', 1.5); bubble(n, pick(['저기요! 사람 있어요!', '어어, 차 빼요!', '인도로 차가 왜 와요?!'])); } }
  }
}
function knockPerson(n, dx, dz, speed) {
  setExpr(n, 's', 3.2);
  const l = Math.hypot(dx, dz) || 1; n.down = 3.2; n.fallDir = Math.atan2(dx / l, dz / l); n.react = 0;
  sfxThud(Math.min(1, speed / 10));
  bubble(n, pick(['으악!', '아야야…', '사람 살려!']));
  violation('pedhit', n.x, n.z);
}
// 인도 위 판정·턱 넘기 (blockCollide에서 부름)
function onSlab(x, z) {
  const bi = Math.round(x / P), bj = Math.round(z / P);
  if (Math.abs(bi) > 2 || Math.abs(bj) > 2) return false;
  return Math.abs(x - bi * P) < HB && Math.abs(z - bj * P) < HB;
}
function curbStep(vh, dt) {
  const up = onSlab(vh.x, vh.z);
  if (vh.slab === undefined) { vh.slab = up; vh.ry = up ? SLAB : 0; }
  if (up !== vh.slab) {
    vh.slab = up; const sp = Math.abs(vh.v);
    if (sp > .5) { vh.bump = Math.min(.22, .08 + sp * .012); vh.bt = 0; if (sp > 7) vh.v *= .88; sfxThud(Math.min(.6, sp / 20)); }
  }
  vh.ry += ((up ? SLAB : 0) - vh.ry) * Math.min(1, dt * 14);
  if (vh.bump) { vh.bt += dt; if (vh.bt > .35) vh.bump = 0; }
}
const curbY = vh => (vh.ry || 0) + (vh.bump ? Math.sin(vh.bt / .35 * Math.PI) * vh.bump : 0);
// 보도 주행 단속: 인도 위를 1.5초 넘게 달리면
let slabT = 0;
function sidewalkRule(dt, vh) {
  if (vh.slab && Math.abs(vh.v) > 1.5) slabT += dt; else slabT = Math.max(0, slabT - dt * 2);
  if (slabT > 1.5) { slabT = -6; violation('sidewalk', vh.x, vh.z); }
}

// ===== 걷기: 사람·기둥을 뚫고 지나가지 않게 =====
function walkCollide(c) {
  for (const n of npcs) {
    if (!n.g.visible || Math.abs(n.x - c.x) > 2 || Math.abs(n.z - c.z) > 2) continue;
    const dx = c.x - n.x, dz = c.z - n.z, d = Math.hypot(dx, dz), r = n.down > 0 ? 0 : .62;
    if (d < r) { if (d < .001) { c.x += r; continue; } c.x = n.x + dx / d * r; c.z = n.z + dz / d * r; }
  }
  for (const p of propNear(c.x, c.z, 2)) {
    if (p.down) continue;
    const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz), r = p.r + .3;
    if (d < r) { if (d < .001) { c.x += r; continue; } c.x = p.x + dx / d * r; c.z = p.z + dz / d * r; }
  }
}

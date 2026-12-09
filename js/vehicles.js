'use strict';
// vehicles.js — 탈것 모델, 물리(연료·엔진 건강도·접지력), 충돌
const ALLV = []; // 모든 탈것

function textPlate(text, bg, fg = '#161c30') {
  const t = new T.CanvasTexture(cvx(128, 48, 3, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = '900 30px "Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 1); }));
  crisp(t); return new T.MeshBasicMaterial({ map: t });
}
const WHEEL_G = new T.CylinderGeometry(.36, .36, .26, 14).rotateZ(Math.PI / 2), WHEEL_M = M(0x15171b, { roughness: .8 });
const GLASS_M = M(0x151b26, { metalness: .85, roughness: .12 });
const HEAD_M = M(0xfff2cf, { emissive: 0xfff2cf, emissiveIntensity: 1.2 });

function vehMesh(type, color) {
  const g = new T.Group(), sp = VEH[type], L = sp.len, W = sp.wid, r = { g, wheels: [], piv: [] };
  const tail = M(0xff2a20, { emissive: 0xff2a20, emissiveIntensity: .5 }); r.tail = tail;
  if (type === 'scooter') {
    const body = M(color, { metalness: .3, roughness: .4 });
    add(new T.BoxGeometry(.5, .35, 1.3), body, 0, .55, -.1, g);
    add(new T.BoxGeometry(.45, .12, .7), M(0x222222), 0, .78, -.25, g);
    const fr = add(new T.BoxGeometry(.4, .9, .25), body, 0, .85, .62, g); fr.rotation.x = -.25;
    add(new T.BoxGeometry(.7, .06, .06), M(0x333333), 0, 1.3, .72, g);
    add(new T.BoxGeometry(.7, .6, .6), M(0xc8321f), 0, 1.15, -.75, g); // 배달통
    add(new T.BoxGeometry(.2, .1, .05), tail, 0, .7, -.78, g);
    add(new T.BoxGeometry(.22, .14, .05), HEAD_M, 0, 1.1, .8, g);
    [[0, .75], [0, -.65]].forEach(o => { const p = new T.Group(); p.position.set(0, .27, o[1]); g.add(p); const w = add(new T.CylinderGeometry(.27, .27, .16, 12).rotateZ(Math.PI / 2), WHEEL_M, 0, 0, 0, p); r.wheels.push(w); if (o[1] > 0) r.piv.push(p); });
    r.wr = .27; return r;
  }
  const bm = M(color, { metalness: .5, roughness: .35 });
  if (type === 'bus') {
    const bt = tex(cvx(64, 32, 4, (c, w, h) => { c.fillStyle = '#2f9e5b'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a2533'; c.fillRect(0, 4, w, 13); c.fillStyle = '#f4f4f4'; c.fillRect(0, 22, w, 3); }), 3, 1);
    const sm = new T.MeshStandardMaterial({ map: bt, roughness: .5 });
    add(new T.BoxGeometry(W, 2.5, L), [sm, sm, bm, bm, bm, bm], 0, 1.75, 0, g);
    add(new T.PlaneGeometry(2.2, .5), textPlate('클린버스 1', '#1a2533', '#7ee081'), 0, 2.7, L / 2 + .02, g, false);
    add(new T.BoxGeometry(.5, .2, .08), tail, -.9, .9, -L / 2 - .03, g); add(new T.BoxGeometry(.5, .2, .08), tail, .9, .9, -L / 2 - .03, g);
    [[-1, 3.6], [1, 3.6], [-1, -3.4], [1, -3.4]].forEach(o => { const p = new T.Group(); p.position.set(o[0] * 1.15, .48, o[1]); g.add(p); const w = add(new T.CylinderGeometry(.48, .48, .3, 14).rotateZ(Math.PI / 2), WHEEL_M, 0, 0, 0, p); r.wheels.push(w); if (o[1] > 0) r.piv.push(p); });
    r.wr = .48; return r;
  }
  const ks = L / 4.3;
  add(new T.BoxGeometry(W, .65, L), bm, 0, .7, 0, g);
  add(new T.BoxGeometry(W * .84, .55, L * .49), GLASS_M, 0, 1.25, -.2 * ks, g);
  add(new T.BoxGeometry(W * .79, .08, L * .44), bm, 0, 1.55, -.2 * ks, g);
  add(new T.BoxGeometry(.5, .2, .08), tail, -.6, .8, -L / 2 - .01, g); add(new T.BoxGeometry(.5, .2, .08), tail, .6, .8, -L / 2 - .01, g);
  add(new T.BoxGeometry(.45, .18, .08), HEAD_M, -.65, .78, L / 2 + .01, g); add(new T.BoxGeometry(.45, .18, .08), HEAD_M, .65, .78, L / 2 + .01, g);
  r.rev = M(0xf4f4f4, { emissive: 0xffffff, emissiveIntensity: 0 }); // 후진등
  add(new T.BoxGeometry(.18, .14, .08), r.rev, -.22, .8, -L / 2 - .01, g); add(new T.BoxGeometry(.18, .14, .08), r.rev, .22, .8, -L / 2 - .01, g);
  if (type === 'taxi') add(new T.BoxGeometry(.9, .3, .4), textPlate('택시', '#ffffff'), 0, 1.75, -.2, g);
  if (type === 'police') {
    add(new T.BoxGeometry(W + .02, .22, L * .7), M(0x1d3d7a), 0, .78, 0, g);
    r.lr = new T.MeshBasicMaterial({ color: 0xff2030 }); r.lb = new T.MeshBasicMaterial({ color: 0x2060ff });
    add(new T.BoxGeometry(.6, .18, .35), r.lr, -.35, 1.68, -.2, g); add(new T.BoxGeometry(.6, .18, .35), r.lb, .35, 1.68, -.2, g);
  }
  [[-1, 1.35], [1, 1.35], [-1, -1.35], [1, -1.35]].forEach(o => { const p = new T.Group(); p.position.set(o[0] * (W / 2), .36, o[1] * ks); g.add(p); r.wheels.push(add(WHEEL_G, WHEEL_M, 0, 0, 0, p)); if (o[1] > 0) r.piv.push(p); });
  r.wr = .36; return r;
}

function makeVeh(type, x, z, h, color) {
  const m = vehMesh(type, color ?? VEH[type].color); sc.add(m.g);
  const vh = { type, sp: VEH[type], x, z, h, v: 0, s: 0, ch: h, th: 0, br: 0, fuel: 100, eng: 100, inI: false, m, ai: null, owner: -1, len: VEH[type].len, wid: VEH[type].wid };
  ALLV.push(vh); vdraw(vh, 0); return vh;
}

// 물리 한 단계. th: 가속 0~1, br: 브레이크 0~1, si: 조향 -1~1(+ = 오른쪽)
function vstep(vh, th, br, si, dt) {
  const sp = vh.sp; let v = vh.v;
  if (vh.fuel <= 0) th *= .1; else if (vh.eng < 40) th *= .6;
  const grip = sp.grip * (1 - G.rain * .25);
  let a;
  if (vh.gear === 'R') { // 후진 기어: 가속 = 뒤로, 브레이크 = 어느 방향이든 멈춤
    a = v > .4 ? -sp.brk * th : -th * sp.acc * .7 * (1 - Math.max(0, -v) / 6);
    if (br) a += Math.abs(v) > .4 ? -Math.sign(v) * sp.brk * br * (.8 + grip * .2) : 0;
  } else {
    a = th * (v < 0 ? sp.acc * 1.6 : sp.acc) * (1 - Math.max(0, v) / sp.top);
    if (br) a -= v > .4 ? sp.brk * br * (.8 + grip * .2) : vh.noRev ? 0 : 5 * br;
  }
  a -= v * .05 + Math.sign(v) * .8;
  v = clamp(v + a * dt, vh.gear === 'R' ? -6 : -5, sp.top + 2);
  if ((!th && !br && Math.abs(v) < .3) || (br && !th && Math.abs(v) < .4 && (vh.noRev || vh.gear === 'R'))) v = 0;
  vh.v = v; vh.th = th; vh.br = br;
  if (sp.fuel) vh.fuel = Math.max(0, vh.fuel - Math.abs(v) * sp.fuel * dt);
  vh.s += (si - vh.s) * Math.min(1, dt * 7);
  const slip = grip < .9 && Math.abs(v) > 10 ? 1 + (Math.random() - .5) * .25 * (1 - grip) : 1;
  vh.h -= (v / 2.7) * Math.tan(vh.s * .5 * sp.turn / (1 + Math.abs(v) * .07)) * dt * slip;
  vh.x += Math.sin(vh.h) * v * dt; vh.z += Math.cos(vh.h) * v * dt;
  return blockCollide(vh);
}
// 건물 블록과 충돌 → 충돌 속도 반환
function blockCollide(vh) {
  const bi = Math.round(vh.x / P), bj = Math.round(vh.z / P); let hitV = 0;
  if (Math.abs(bi) <= 2 && Math.abs(bj) <= 2) {
    const dx = vh.x - bi * P, dz = vh.z - bj * P, r = BLD + vh.wid * .5;   // 건물 벽까지만 막음 (인도 턱은 넘어감: props.js curbStep)
    if (Math.abs(dx) < r && Math.abs(dz) < r) {
      const px = r - Math.abs(dx), pz = r - Math.abs(dz);
      if (px < pz) vh.x += Math.sign(dx || 1) * px; else vh.z += Math.sign(dz || 1) * pz;
      hitV = Math.abs(vh.v); vh.v *= -.25;
    }
  }
  const onPier = vh.x > PIER.x0 && vh.x < PIER.x1;
  vh.x = clamp(vh.x, -192, 192); vh.z = clamp(vh.z, -192, onPier ? 260 : 215);
  return hitV;
}
// 차량 원 근사 (충돌용)
function vcircles(vh) {
  const n = vh.len > 6 ? 4 : vh.len > 3 ? 2 : 1, out = [], fx = Math.sin(vh.h), fz = Math.cos(vh.h), r = vh.wid / 2 + .25;
  for (let i = 0; i < n; i++) { const o = n === 1 ? 0 : (i / (n - 1) - .5) * (vh.len - vh.wid); out.push([vh.x + fx * o, vh.z + fz * o, r]); }
  return out;
}
// 점이 차량 상자 안이면 밀어낸 좌표 반환
function pushOut(px, pz, vh, pad) {
  const fx = Math.sin(vh.h), fz = Math.cos(vh.h), dx = px - vh.x, dz = pz - vh.z;
  const lz = dx * fx + dz * fz, lx = dx * fz - dz * fx, hl = vh.len / 2 + pad, hw = vh.wid / 2 + pad;
  if (Math.abs(lz) >= hl || Math.abs(lx) >= hw) return null;
  const ez = hl - Math.abs(lz), ex = hw - Math.abs(lx);
  let nz = lz, nx = lx; if (ez < ex) nz = Math.sign(lz || 1) * hl; else nx = Math.sign(lx || 1) * hw;
  return [vh.x + fx * nz + fz * nx, vh.z + fz * nz - fx * nx];
}
// 두 차량 충돌 해결: a를 밀어냄. 겹쳤으면 상대 속도 반환
function vvCollide(a, b) {
  if (Math.abs(a.x - b.x) > 14 || Math.abs(a.z - b.z) > 14) return 0;
  let hit = 0;
  for (const p of vcircles(a)) for (const q of vcircles(b)) {
    const dx = p[0] - q[0], dz = p[1] - q[1], d = Math.hypot(dx, dz), r = p[2] + q[2];
    if (d < r && d > .001) { const k = (r - d); a.x += dx / d * k; a.z += dz / d * k; hit = 1; }
  }
  if (!hit) return 0;
  const rel = Math.hypot(Math.sin(a.h) * a.v - Math.sin(b.h) * b.v, Math.cos(a.h) * a.v - Math.cos(b.h) * b.v);
  a.v *= .4; return rel;
}
function vdraw(vh, dt) {
  const m = vh.m; m.g.position.set(vh.x, (vh.sink || 0) + curbY(vh), vh.z); m.g.rotation.y = vh.h;
  if (vh.type === 'scooter') m.g.rotation.z = -vh.s * clamp(vh.v / 12, 0, 1) * .35;
  m.wheels.forEach(w => w.rotation.x += vh.v * dt / m.wr); m.piv.forEach(p => p.rotation.y = -vh.s * .45);
  m.tail.emissiveIntensity = vh.br ? 2.6 : .5;
  if (m.rev) m.rev.emissiveIntensity = vh.v < -.2 || vh.gear === 'R' ? 2.2 : 0;
  if (m.lr) { const on = vh.siren && Math.floor(G.tt * 6) % 2; m.lr.color.setHex(vh.siren ? (on ? 0xff2030 : 0x300008) : 0x661018); m.lb.color.setHex(vh.siren ? (on ? 0x001040 : 0x2060ff) : 0x102866); }
}

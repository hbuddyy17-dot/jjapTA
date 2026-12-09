'use strict';
// world.js — 하늘, 조명, 도로, 5개 구역 건물, 랜드마크, 항구, 가로등, 신호등
// ===== 하늘과 조명 (낮/밤·날씨) =====
const skyC = cv(2, 256, () => {}), skyG = skyC.getContext('2d'), skyT = new T.CanvasTexture(skyC);
skyT.encoding = T.sRGBEncoding; sc.background = skyT; sc.fog = new T.Fog(0xe8c9a4, 70, 430);
const hemi = new T.HemisphereLight(0xbcd4ff, 0x6b5a48, .8); sc.add(hemi);
const sun = new T.DirectionalLight(0xffd3a0, 1.9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 320 }); sun.shadow.bias = -.0006; sc.add(sun, sun.target);
const SKY = [[0, '#060a1a', '#141b36'], [4.5, '#0e1430', '#2a2c50'], [6, '#2a3a78', '#e9967a'], [7.5, '#5b8fd0', '#f4d3a8'], [12, '#3a7bd5', '#cfe6ff'],
  [16.5, '#4a82c8', '#f2d2a2'], [18.3, '#3a3f86', '#ff9a5c'], [19.6, '#1b1f4a', '#7a4a6a'], [21, '#070b1c', '#1a2142'], [24, '#060a1a', '#141b36']];
const hexMix = (a, b, t) => { const A = new T.Color(a), B = new T.Color(b); return '#' + A.lerp(B, t).getHexString(); };
let skyKey = '';
function updateSky(h, rain) {
  let i = 0; while (SKY[i + 1][0] < h) i++;
  const [h0, t0, b0] = SKY[i], [h1, t1, b1] = SKY[i + 1], f = (h - h0) / (h1 - h0);
  let top = hexMix(t0, t1, f), bot = hexMix(b0, b1, f);
  if (rain > 0) { top = hexMix(top, '#4a5260', rain * .7); bot = hexMix(bot, '#7d8590', rain * .7); }
  const key = top + bot;
  if (key !== skyKey) {
    skyKey = key; const q = skyG.createLinearGradient(0, 0, 0, 256);
    q.addColorStop(0, top); q.addColorStop(.6, hexMix(top, bot, .5)); q.addColorStop(1, bot);
    skyG.fillStyle = q; skyG.fillRect(0, 0, 2, 256); skyT.needsUpdate = true; sc.fog.color.set(bot);
    if (typeof SKY_NOW !== 'undefined') { SKY_NOW.top = top; SKY_NOW.bot = bot; SKY_NOW.v++; }
  }
  const el = Math.sin((h - 6) / 12 * Math.PI);              // 태양 고도
  const nf = clamp((-el + .08) * 3.2, 0, 1);                // 밤 정도 0~1
  sun.intensity = Math.max(0, el) * 2 * (1 - rain * .65) + .05;
  sun.color.setHSL(.08, .9, lerp(.62, .85, clamp(el * 2, 0, 1)));
  hemi.intensity = lerp(.85, .32, nf) - rain * .15;
  if (typeof SKY_NOW !== 'undefined') { SKY_NOW.nf = nf; SKY_NOW.el = el; SKY_NOW.hemi = hemi.intensity; }
  hemi.color.set(nf > .5 ? 0x6f82c0 : 0xbcd4ff);
  sc.fog.near = lerp(70, 30, rain); sc.fog.far = lerp(430, 220, rain);
  ren.toneMappingExposure = lerp(1.1, 1.35, nf); if (typeof SKY_NOW !== 'undefined') SKY_NOW.exp = ren.toneMappingExposure;
  return { nf, el };
}

// ===== 땅·도로 =====
const asph = '#2f333c';
const grass = add(new T.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), MW(0x6f8f5a, { roughness: 1 }), 0, -.06, 0, sc, false); grass.receiveShadow = true;
const base = add(new T.PlaneGeometry(400, 392).rotateX(-Math.PI / 2), MW(asph, { roughness: .95 }), 0, 0, -4, sc, false); base.receiveShadow = true;
const laneT = tex(cvx(64, 64, 4, (g, w, h) => {
  g.fillStyle = asph; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i++) { g.fillStyle = 'rgba(255,255,255,' + rnd(.03, .08) + ')'; g.fillRect(rnd(0, w), rnd(0, h), 1.5, 1.5); }
  g.fillStyle = '#e6e6e6'; g.fillRect(3, 0, 2, h); g.fillRect(w - 5, 0, 2, h); g.fillStyle = '#f2c230'; g.fillRect(w / 2 - 1, 0, 2, h / 2);
}), 1, 50);
const laneM = new T.MeshStandardMaterial({ map: laneT, roughness: .9 });
for (let k = -3; k <= 2; k++) {
  add(new T.PlaneGeometry(14, 400).rotateX(-Math.PI / 2), laneM, RC(k), .02, 0, sc, false).receiveShadow = true;
  add(new T.PlaneGeometry(14, 400).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), laneM, 0, .021, RC(k), sc, false).receiveShadow = true;
}
const D = new T.Object3D(), IX = [];
for (let i = -3; i <= 2; i++) for (let j = -3; j <= 2; j++) IX.push([RC(i), RC(j)]);
const plateM = MW(asph, { roughness: .95 });
const plates = new T.InstancedMesh(new T.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), plateM, 36);
IX.forEach((p, i) => { D.position.set(p[0], .04, p[1]); D.rotation.set(0, 0, 0); D.updateMatrix(); plates.setMatrixAt(i, D.matrix); });
plates.receiveShadow = true; sc.add(plates);
const zebra = tex(cvx(64, 16, 4, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = '#ececec'; g.fillRect(i * 8 + 1, 0, 5, h); } }), 1, 1);
const cw = new T.InstancedMesh(new T.PlaneGeometry(14, 3).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: zebra, transparent: true, opacity: .92 }), 144);
let n = 0;
IX.forEach(p => [[0, 9], [0, -9], [9, 0], [-9, 0]].forEach(o => {
  D.position.set(p[0] + o[0], .05, p[1] + o[1]); D.rotation.set(0, o[0] ? Math.PI / 2 : 0, 0); D.updateMatrix(); cw.setMatrixAt(n++, D.matrix);
}));
sc.add(cw);
function setWet(w) { laneM.roughness = lerp(.9, .32, w); plateM.roughness = lerp(.95, .35, w); laneM.metalness = plateM.metalness = w * .25; }

// ===== 건물 =====
const WALLS = [];
function wallMat(base, style, lit = .22) {
  const L = []; for (let i = 0; i < 32; i++) L.push(Math.random() < lit);
  const draw = em => (g, w, h) => {
    g.fillStyle = em ? '#000' : base; g.fillRect(0, 0, w, h);
    if (style === 'ware') {
      if (!em) for (let x = 0; x < w; x += 4) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x, 0, 2, h); }
      for (let i = 0; i < 4; i++) { g.fillStyle = em ? (L[i] ? '#ffcf7a' : '#000') : (L[i] ? '#ffd98a' : '#3b4a5c'); g.fillRect(i * 16 + 3, 6, 10, 6); }
      return;
    }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) {
      const on = L[i * 8 + j];
      if (style === 'villa' && j % 2) continue;
      g.fillStyle = em ? (on ? '#ffcf7a' : '#000') : on ? '#ffd98a' : style === 'glass' ? '#24384f' : '#3b4a5c';
      if (style === 'glass') g.fillRect(i * 16 + 1, j * 16 + 2, 14, 12); else g.fillRect(i * 16 + 3, j * 16 + 3, 10, 9);
      if (style === 'apt' && !em) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(i * 16 + 1, j * 16 + 13, 14, 2); }
    }
  };
  const m = new T.MeshStandardMaterial({ map: tex(cvx(64, 128, 4, draw(0)), 1, 1), emissiveMap: tex(cvx(64, 128, 4, draw(1)), 1, 1), emissive: 0xffffff, emissiveIntensity: 0, roughness: style === 'glass' ? .4 : .85, metalness: style === 'glass' ? .25 : 0 });
  WALLS.push(m); return m;
}
const roofM = MW(0x555a63, { roughness: .9 });
const DMAT = {}; for (const k in DIST) DMAT[k] = DIST[k].walls.map(c => wallMat(c, DIST[k].style, k === 'down' ? .3 : .2));
function bld(x, z, w, h, d, m, rm = roofM, y0 = .25) {
  const g = new T.BoxGeometry(w, h, d), u = g.attributes.uv;
  for (let f = 0; f < 6; f++) { const sw = f < 2 ? d : w; for (let k = 0; k < 4; k++) { const i = f * 4 + k; u.setXY(i, u.getX(i) * sw / 12, u.getY(i) * h / 26); } }
  const b = new T.Mesh(g, [m, m, rm, rm, m, m]); b.position.set(x, y0 + h / 2, z); b.castShadow = b.receiveShadow = true; sc.add(b); return b;
}
// 간판 (도로 쪽을 보게 rot 지정)
function sign(text, bg, x, y, z, rot, w = 4.2, fg = '#fff') {
  const tx = new T.CanvasTexture(cvx(256, 96, 2, (g, W, Hh) => { g.fillStyle = bg; g.fillRect(0, 0, W, Hh); g.fillStyle = fg; g.font = '700 44px "Noto Sans KR",system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, Hh / 2, W - 16); }));
  crisp(tx); const m = new T.Mesh(new T.PlaneGeometry(w, w * .38), new T.MeshBasicMaterial({ map: tx, toneMapped: false }));
  m.position.set(x, y, z); m.rotation.y = rot; sc.add(m); return m;
}
// 옥상 광고판 (능청 광고)
const ADS = [['신호 지키면 피부가 좋아져요', '클린시 보건소', '#1f7a8c'], ['과속 대신 과일', '언덕 청과', '#c0392b'], ['바삭함은 법규 위반이 아닙니다', '대박치킨', '#c8321f'],
  ['이건 합법이야? (아님)', '꼼수모터스', '#6b2fa0'], ['양보는 사랑입니다', '클린시 교통공단', '#2e7d32'], ['고치는 건 차, 남는 건 정', '정비소 탁', '#455a64']];
let adI = 0;
function billboard(x, y, z, rot) {
  const a = ADS[adI++ % ADS.length];
  const tx = new T.CanvasTexture(cvx(512, 192, 2, (g, W, Hh) => {
    g.fillStyle = a[2]; g.fillRect(0, 0, W, Hh); g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = '900 52px "Noto Sans KR",sans-serif'; g.fillText(a[0], W / 2, 92, W - 30); g.font = '700 32px "Noto Sans KR",sans-serif'; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText('— ' + a[1], W / 2, 150);
  }));
  crisp(tx);
  const m = new T.Mesh(new T.PlaneGeometry(16, 6), new T.MeshBasicMaterial({ map: tx, toneMapped: false, side: T.DoubleSide }));
  m.position.set(x, y, z); m.rotation.y = rot; sc.add(m);
}
const TREES = [], LAMPS = [];
const slabMats = {}; for (const k in DIST) slabMats[k] = MW(DIST[k].slab, { roughness: .95 });
const parkM = MW(0x7fa864, { roughness: 1 });
// 구역별 블록 채우기
const QUAD = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
function fillQuad(k, x, z, i) {
  const m = pick(DMAT[k]);
  if (k === 'down') { const h = rnd(28, Math.random() < .3 ? 92 : 58); bld(x, z, 23, h, 23, m); if (Math.random() < .35 && h < 70) billboard(x, h + 4.5, z, Math.random() < .5 ? 0 : Math.PI / 2); }
  else if (k === 'home') { bld(x, z, 21, rnd(9, 22), 21, m, MW(pick([0x8a3b2e, 0x3d6b4f, 0x5a5f6a]), { roughness: .9 })); if (Math.random() < .5) TREES.push([x + 11.5, z + 11.5, .8]); }
  else if (k === 'rich') { bld(x, z, 17, rnd(7, 11), 15, m, MW(0x3b3f45, { roughness: .7 })); TREES.push([x - 9, z + 9, 1.2], [x + 9, z - 9, 1], [x + 9, z + 9, 1.1]); }
  else { bld(x, z, 23, rnd(9, 15), 23, m, MW(0x6c727a, { roughness: .8 })); }
}
// 컨테이너·크레인 (항구)
function containers(cx, cz) {
  const cols = [0xc0392b, 0x2e86c1, 0x27ae60, 0xf39c12, 0x8e44ad];
  for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < ri(1, 3); c++)
    add(new T.BoxGeometry(6, 2.6, 2.4), MW(pick(cols), { roughness: .7 }), cx - 8 + a * 7, 1.55 + c * 2.6, cz - 9 + b * 6);
}
// ===== 랜드마크 =====
let wheel, beamL; const smoke = [];
function cityHall(cx, cz) {
  const st = MW(0xeae3d2, { roughness: .8 });
  bld(cx, cz, 44, 14, 26, wallMat('#eae3d2', 'villa', .4), MW(0x9a8f7a));
  add(new T.CylinderGeometry(7, 7, 6, 24), st, cx, 17, cz);
  add(new T.SphereGeometry(7, 24, 12, 0, TAU, 0, Math.PI / 2), MW(0x4f8a8b, { metalness: .5, roughness: .4 }), cx, 20, cz);
  for (let c = -3; c <= 3; c++) add(new T.CylinderGeometry(.7, .7, 12, 10), st, cx + 22.6, 6.2, cz + c * 3.4);
  add(new T.CylinderGeometry(.12, .12, 12), MW(0xcccccc), cx, 33, cz);
  add(new T.PlaneGeometry(3, 2), MW(0x2a6fdb, { side: T.DoubleSide }), cx + 1.5, 37.5, cz);
  sign('클린 시청', '#2f4f6f', cx + 22.7 + .3, 13, cz, Math.PI / 2, 9);
  TREES.push([cx + 26, cz - 18, 1], [cx + 26, cz + 18, 1]);
}
function ferris(cx, cz) {
  wheel = new T.Group(); wheel.position.set(cx, 21, cz); sc.add(wheel);
  const fm = MW(0xf2f2f2, { metalness: .4, roughness: .4 });
  for (const s of [-1.3, 1.3]) { const r = add(new T.TorusGeometry(17, .35, 8, 48), fm, 0, 0, s, wheel); }
  for (let a = 0; a < 12; a++) { const sp = add(new T.BoxGeometry(.25, 34, .25), fm, 0, 0, 0, wheel); sp.rotation.z = a / 12 * Math.PI; }
  wheel.cabins = [];
  const cc = [0xe74c3c, 0xf1c40f, 0x3498db, 0x2ecc71];
  for (let a = 0; a < 12; a++) { const g = new T.Group(); wheel.add(g); g.position.set(Math.cos(a / 12 * TAU) * 17, Math.sin(a / 12 * TAU) * 17, 0); add(new T.BoxGeometry(2.2, 2, 2.2), MW(cc[a % 4]), 0, -1.4, 0, g); wheel.cabins.push(g); }
  for (const s of [-1, 1]) for (const z of [-3, 3]) { const l = add(new T.BoxGeometry(.6, 25, .6), MW(0x9aa4b4), cx + s * 6, 11, cz + z); l.rotation.z = -s * .25; }
  TREES.push([cx - 20, cz - 20, 1.2], [cx + 20, cz - 20, 1], [cx - 20, cz + 18, 1.1], [cx + 20, cz + 20, 1.2]);
  sign('대관람차', '#e74c3c', cx, 3, cz - 27.5, Math.PI, 6);
}
function factory(cx, cz) {
  bld(cx, cz + 6, 50, 13, 36, wallMat('#8a8f96', 'ware'), MW(0x6c727a));
  for (const s of [-1, 1]) {
    const x = cx + s * 9, z = cz - 18;
    for (let b = 0; b < 6; b++) add(new T.CylinderGeometry(2.2 - b * .1, 2.3 - b * .1, 7.5, 16), MW(b % 2 ? 0xc0392b : 0xeeeeee, { roughness: .8 }), x, 3.9 + b * 7.5, z);
    for (let p = 0; p < 4; p++) { const s2 = new T.Mesh(new T.SphereGeometry(2.2, 10, 8), new T.MeshBasicMaterial({ color: 0xdddddd, transparent: true, opacity: .4, depthWrite: false })); s2.position.set(x, 48, z); s2.userData.dyn = 1; sc.add(s2); smoke.push({ m: s2, x, z, p: p / 4 }); }
  }
  sign('쌍굴뚝 공장', '#455a64', cx - 25.3, 9, cz + 6, -Math.PI / 2, 8);
}
function tower(cx, cz) {
  const tm = MW(0xdfe6ea, { roughness: .5, metalness: .2 });
  add(new T.CylinderGeometry(1.6, 3, 58, 16), tm, cx, 29, cz);
  add(new T.CylinderGeometry(7, 5, 4, 24), MW(0x2b4c6f, { metalness: .4, roughness: .3 }), cx, 56, cz);
  add(new T.CylinderGeometry(.2, .2, 14), tm, cx, 65, cz);
  for (let a = 0; a < 10; a++) TREES.push([cx + Math.cos(a) * rnd(12, 24), cz + Math.sin(a) * rnd(12, 24), rnd(.9, 1.4)]);
  sign('언덕 전망대', '#2b4c6f', cx + 27.5, 3, cz, Math.PI / 2, 6);
}
function rival(cx, cz) {
  bld(cx, cz, 48, 12, 48, wallMat('#4b3b63', 'ware'), MW(0x2d2238));
  const s = sign('꼼수모터스', '#6b2fa0', cx - 24.4, 9, cz + 12, -Math.PI / 2, 12, '#ffe14d');
  sign('이건 합법이야?', '#1b1028', cx - 24.4, 5.5, cz + 12, -Math.PI / 2, 8, '#ff6bd5');
}
function policeHQ(x, z) {
  bld(x, z, 23, 16, 23, wallMat('#dfe7f0', 'glass', .4), MW(0x2a3f66));
  sign('클린시 경찰서', '#1d3d7a', x - 11.7, 10, z, -Math.PI / 2, 9);
}
function garage(x, z) {
  bld(x, z, 23, 8, 23, wallMat('#b6a58c', 'ware', .1), MW(0x5a4a3a));
  add(new T.BoxGeometry(.3, 5, 7), MW(0x8d939b, { metalness: .5, roughness: .5 }), x + 11.6, 2.8, -94);
  sign('정비소 탁', '#455a64', x + 11.9, 6.6, -94, Math.PI / 2, 6);
}
function chickenBlock(x, z) { bld(x, z, 23, 13, 23, pick(DMAT.home)); }
const LANDMARK_BLOCK = { '0,0': cityHall, '-1,2': ferris, '2,0': factory, '-2,-1': tower, '2,-2': rival };
const LANDMARK_QUAD = { '1,1:0': policeHQ, '0,-1:1': garage };
function buildCity() {
for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
  const k = distKey(i, j), cx = i * P, cz = j * P, key = i + ',' + j;
  const park = key === '-1,2' || key === '-2,-1';
  add(new T.BoxGeometry(60, .25, 60), park ? parkM : slabMats[k], cx, .125, cz, sc, false).receiveShadow = true;
  if (park) { add(new T.BoxGeometry(60, .26, 3.6), slabMats[k], cx, .13, cz - 28.2, sc, false); add(new T.BoxGeometry(60, .26, 3.6), slabMats[k], cx, .13, cz + 28.2, sc, false); add(new T.BoxGeometry(3.6, .26, 60), slabMats[k], cx - 28.2, .13, cz, sc, false); add(new T.BoxGeometry(3.6, .26, 60), slabMats[k], cx + 28.2, .13, cz, sc, false); }
  // 가로등
  for (const s of [-15, 15]) LAMPS.push([cx + s, cz - 29.6], [cx + s, cz + 29.6], [cx - 29.6, cz + s], [cx + 29.6, cz + s]);
  if (LANDMARK_BLOCK[key]) { LANDMARK_BLOCK[key](cx, cz, k); continue; }
  if (k === 'ind' || (k === 'port' && (i + j) % 2 === 0)) {
    // 넓은 창고 2동
    bld(cx, cz - 13, 50, rnd(10, 14), 22, pick(DMAT[k]), MW(0x6c727a)); if (k === 'port') containers(cx, cz + 14); else bld(cx, cz + 13, 50, rnd(8, 12), 22, pick(DMAT[k]), MW(0x6c727a));
    continue;
  }
  QUAD.forEach((q, qi) => {
    const qk = key + ':' + qi;
    if (LANDMARK_QUAD[qk]) LANDMARK_QUAD[qk](cx + q[0] * 14.5, cz + q[1] * 14.5);
    else fillQuad(k, cx + q[0] * 14.5, cz + q[1] * 14.5, i);
  });
}
}
buildCity();


// 동네 간판들 (원래 프로토타입 위치 유지)
sign('대박치킨', '#c8321f', 26.65, 3.4, -60, Math.PI / 2);
sign('편의점 24', '#1f9d55', 26.65, 3.4, -82, Math.PI / 2);
sign('주유소', '#b8860b', 26.65, 3.4, -50, Math.PI / 2);
sign('부품상', '#7a5a2a', 121.35, 3.4, -74, -Math.PI / 2);
const bench = add(new T.BoxGeometry(.6, .5, 1.8), MW(0x7a5230, { roughness: .9 }), 29.6, .5, -71);

// ===== 항구: 모래·바다·방파제·등대 =====
add(new T.PlaneGeometry(800, 16).rotateX(-Math.PI / 2), MW(0xe3cf9a, { roughness: 1 }), 0, .01, 199, sc, false).receiveShadow = true;
const sea = add(new T.PlaneGeometry(1600, 700).rotateX(-Math.PI / 2), MW(0x2a6f97, { roughness: .25, metalness: .3, transparent: true, opacity: .92 }), 0, -.5, 556, sc, false);
sea.userData.dyn = 1;
const PIER = { x0: 104, x1: 118, z0: 196, z1: 262 };
add(new T.BoxGeometry(14, .5, 66), MW(0x8b6b4a, { roughness: .9 }), 111, .35, 229).receiveShadow = true;
for (let z = 200; z < 262; z += 8) for (const x of [105, 117]) add(new T.CylinderGeometry(.3, .3, 3), MW(0x5a4632), x, -1, z);
const lh = new T.Group(); lh.position.set(111, .6, 266); sc.add(lh);
for (let b = 0; b < 5; b++) add(new T.CylinderGeometry(2.6 - b * .25, 2.8 - b * .25, 4, 16), MW(b % 2 ? 0xc0392b : 0xf4f4f4), 0, 2 + b * 4, 0, lh);
add(new T.CylinderGeometry(1.6, 1.6, 2.4, 12), new T.MeshBasicMaterial({ color: 0xfff2b0 }), 0, 21.2, 0, lh);
beamL = new T.Mesh(new T.ConeGeometry(4, 50, 16, 1, true).rotateZ(Math.PI / 2).translate(25, 0, 0), new T.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: .12, depthWrite: false, side: T.DoubleSide }));
beamL.position.set(0, 21.2, 0); lh.add(beamL);
add(new T.BoxGeometry(14, .5, 6), MW(0x8b6b4a), 111, .35, 264);

// ===== 나무·가로등 (인스턴스) =====
function buildTrees() {
  const tr = new T.InstancedMesh(new T.CylinderGeometry(.25, .35, 3, 6).translate(0, 1.5, 0), MW(0x6b4a32), TREES.length);
  const cr = new T.InstancedMesh(new T.IcosahedronGeometry(2.2, 0).translate(0, 4.4, 0), MW(0x4f8a3c, { roughness: 1, flatShading: true }), TREES.length);
  TREES.forEach((t, i) => { D.position.set(t[0], .25, t[1]); D.rotation.set(0, rnd(0, 3), 0); D.scale.setScalar(t[2]); D.updateMatrix(); tr.setMatrixAt(i, D.matrix); cr.setMatrixAt(i, D.matrix); });
  D.scale.setScalar(1); tr.castShadow = cr.castShadow = true; sc.add(tr, cr);
}
buildTrees();
const bulbM = new T.MeshBasicMaterial({ color: 0x555555 });
let LAMP_P, LAMP_B;
{
  const lp = LAMP_P = new T.InstancedMesh(new T.CylinderGeometry(.08, .1, 5.2, 6), MW(0x3a3d44), LAMPS.length), lb = LAMP_B = new T.InstancedMesh(new T.SphereGeometry(.28, 8, 6), bulbM, LAMPS.length);
  LAMPS.forEach((l, i) => { D.rotation.set(0, 0, 0); D.position.set(l[0], 2.85, l[1]); D.updateMatrix(); lp.setMatrixAt(i, D.matrix); D.position.y = 5.5; D.updateMatrix(); lb.setMatrixAt(i, D.matrix); });
  sc.add(lp, lb);
}

// ===== 신호등·CCTV =====
const pole = new T.InstancedMesh(new T.CylinderGeometry(.12, .14, 5.5), MW(0x2a2d33), 144), head = new T.InstancedMesh(new T.BoxGeometry(.6, 1.3, .6), MW(0x14161a), 144);
const lm = { x: new T.MeshBasicMaterial({ color: 0x35e06a }), z: new T.MeshBasicMaterial({ color: 0xff3b30 }) };
const lx = new T.InstancedMesh(new T.SphereGeometry(.26, 12, 8), lm.x, 144), lz = new T.InstancedMesh(new T.SphereGeometry(.26, 12, 8), lm.z, 144);
n = 0;
IX.forEach(p => [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(o => {
  const x = p[0] + o[0] * 8, z = p[1] + o[1] * 8;
  D.rotation.set(0, 0, 0); D.position.set(x, 3, z); D.updateMatrix(); pole.setMatrixAt(n, D.matrix); D.position.set(x, 5.6, z); D.updateMatrix(); head.setMatrixAt(n, D.matrix);
  D.position.set(x - o[0] * .34, 5.6, z); D.updateMatrix(); lx.setMatrixAt(n, D.matrix); D.position.set(x, 5.6, z - o[1] * .34); D.updateMatrix(); lz.setMatrixAt(n, D.matrix); n++;
}));
sc.add(pole, head, lx, lz);
// 무인 단속 카메라가 있는 교차로 (도로 번호)
const CCTV = [[-1, -1], [0, 0], [1, -2], [-2, 1], [1, 1], [0, -3]].map(([a, b]) => ({ x: RC(a), z: RC(b) }));
CCTV.forEach(c => {
  add(new T.CylinderGeometry(.1, .12, 7), MW(0x2a2d33), c.x - 9.5, 3.5, c.z - 9.5);
  add(new T.BoxGeometry(.5, .4, 1), MW(0xf0f0f0), c.x - 9.5, 7, c.z - 9);
  add(new T.SphereGeometry(.1, 6, 4), new T.MeshBasicMaterial({ color: 0xff2020 }), c.x - 9.5, 7.1, c.z - 8.45, sc, false);
});

// ===== 버스 정류장 =====
const BUS_STOPS = [];
function busStop(x, z, rot, name) {
  const g = new T.Group(); g.position.set(x, .25, z); g.rotation.y = rot; sc.add(g);
  add(new T.BoxGeometry(3.2, .12, 1.4), MW(0x2f9e5b), 0, 2.6, 0, g); add(new T.BoxGeometry(3.2, 2.4, .08), MW(0x9fd3e6, { transparent: true, opacity: .5 }), 0, 1.3, -.65, g);
  add(new T.BoxGeometry(2.4, .4, .5), MW(0x7a5230), 0, .5, -.35, g);
  BUS_STOPS.push({ x, z, name });
}

// ===== 시간대 반영 =====
function applyNight(nf) {
  const e = nf > .35 ? 1 : nf / .35 * .4;
  WALLS.forEach(m => m.emissiveIntensity = e * .9);
  bulbM.color.setHex(nf > .3 ? 0xffe2a0 : 0x555555);
  beamL.visible = nf > .3;
}
function animWorld(dt) {
  if (wheel) { wheel.rotation.z += dt * .05; wheel.cabins.forEach(c => c.rotation.z = -wheel.rotation.z); }
  smoke.forEach(s => { s.p = (s.p + dt * .08) % 1; s.m.position.set(s.x + s.p * 6, 46 + s.p * 22, s.z + s.p * 3); s.m.scale.setScalar(1 + s.p * 2.5); s.m.material.opacity = .45 * (1 - s.p); });
  if (beamL.visible) beamL.rotation.y += dt * .9;
  sea.position.y = -.5 + Math.sin(G.tt * .8) * .06;
  // 신호등 불빛: 규칙 판정(ls)과 같은 시계로 초록→노랑→빨강
  lm.x.color.setHex(LC[ls('x', G.tt)]); lm.z.color.setHex(LC[ls('z', G.tt)]);
}

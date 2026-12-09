'use strict';
// audio.js — 엔진음, 사이렌, 라디오 3채널(실시간 합성), 상황에 따라 변하는 배경 음악
const AU = { ctx: null, on: false, station: 0, step: 0, next: 0, djT: 20, scoreLv: 0 };
const STATIONS = [
  // 클린 FM: 밝은 팝
  { bpm: 116, root: 60, prog: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], scale: [0, 2, 4, 7, 9, 12], k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', b: 'x..x..x.x..x..x.', wave: 'sawtooth', lead: .5 },
  // 뽕짝고속도로: 쿵짝 쿵짝 두 박자
  { bpm: 134, root: 57, prog: [[0, 3, 7], [5, 8, 12], [7, 10, 14], [0, 3, 7]], scale: [0, 2, 3, 7, 8, 12], k: 'x...x...x...x...', s: '..x...x...x...x.', h: '................', b: 'x...x...x...x...', wave: 'square', lead: .7 },
  // 로-파이: 느긋한 칠드 비트
  { bpm: 78, root: 62, prog: [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 17]], scale: [0, 2, 4, 7, 9], k: 'x......x..x.....', s: '....x.......x...', h: 'x.xxx.x.x.xxx.x.', b: 'x.......x.......', wave: 'triangle', lead: .3 },
];
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function auInit() {
  if (AU.ctx) return;
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)(); AU.ctx = ac;
    AU.master = ac.createGain(); AU.master.gain.value = G.set.vol; AU.master.connect(ac.destination);
    AU.music = ac.createGain(); AU.music.gain.value = .5; AU.music.connect(AU.master);
    AU.score = ac.createGain(); AU.score.gain.value = 0; AU.score.connect(AU.master);
    // 엔진
    const f = ac.createBiquadFilter(), g = ac.createGain(); AU.eng = ac.createOscillator(); AU.eng.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 380; g.gain.value = .03; AU.engG = g;
    AU.eng.connect(f); f.connect(g); g.connect(AU.master); AU.eng.start();
    // 사이렌
    AU.sir = ac.createOscillator(); AU.sir.type = 'square'; AU.sirG = ac.createGain(); AU.sirG.gain.value = 0; const sf = ac.createBiquadFilter(); sf.type = 'lowpass'; sf.frequency.value = 1500;
    AU.sir.connect(sf); sf.connect(AU.sirG); AU.sirG.connect(AU.master); AU.sir.start();
    // 노이즈 버퍼
    const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; AU.noise = nb;
    AU.on = true; AU.next = ac.currentTime + .1;
  } catch (e) { AU.on = false; }
}
AU.siren = on => { AU.sirOn = on; };
function tone(f, t, dur, type, vol, dest, cut) {
  const ac = AU.ctx, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  if (cut) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cut; o.connect(fl); fl.connect(g); } else o.connect(g);
  g.connect(dest); o.start(t); o.stop(t + dur + .05);
}
function noise(t, dur, vol, dest, type, freq) {
  const ac = AU.ctx, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = AU.noise; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur + .02);
}
function kick(t, dest, v = .5) { const ac = AU.ctx, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + .14); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .25); o.connect(g); g.connect(dest); o.start(t); o.stop(t + .3); }
function sfx(kind) {
  if (!AU.on) return; const t = AU.ctx.currentTime;
  if (kind === 'ok') { tone(880, t, .12, 'square', .05, AU.master, 3000); tone(1320, t + .08, .18, 'square', .05, AU.master, 3000); }
  if (kind === 'bad') { tone(220, t, .25, 'sawtooth', .05, AU.master, 900); }
  if (kind === 'meow') { const o = AU.ctx.createOscillator(), g = AU.ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(700, t); o.frequency.linearRampToValueAtTime(1000, t + .15); o.frequency.linearRampToValueAtTime(600, t + .4); g.gain.setValueAtTime(.06, t); g.gain.exponentialRampToValueAtTime(.001, t + .45); o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + .5); }
  if (kind === 'done') [0, 4, 7, 12].forEach((n, i) => tone(mtof(72 + n), t + i * .1, .4, 'triangle', .07, AU.master));
}
// 한 마디 안의 16분음표 하나를 예약
function schedStep(st, i, t, dest, vol) {
  const bar = Math.floor(i / 16), s = i % 16, ch = st.prog[bar % st.prog.length], spb = 60 / st.bpm / 4;
  if (st.k[s] === 'x') kick(t, dest, .45 * vol);
  if (st.s[s] === 'x') noise(t, .12, .25 * vol, dest, 'bandpass', 1800);
  if (st.h[s] === 'x') noise(t, .04, .08 * vol, dest, 'highpass', 7000);
  if (st.b[s] === 'x') tone(mtof(st.root - 24 + ch[0]), t, spb * 3, 'triangle', .22 * vol, dest);
  if (s === 0 || (s === 8 && st.bpm > 100)) ch.forEach(n => tone(mtof(st.root + n), t, spb * 7, st.wave, .035 * vol, dest, 1600));
  // 마디마다 정해지는 짧은 멜로디
  const seed = (bar * 7 + s * 13) % 17;
  if (seed < 16 * st.lead / 2 && s % 2 === 0) tone(mtof(st.root + 12 + st.scale[(seed + bar) % st.scale.length]), t, spb * 1.6, 'square', .03 * vol, dest, 2400);
}
// 추격 긴장 음악 (적응형)
const TENSION = { bpm: 140, root: 45, prog: [[0, 3, 7], [1, 4, 8]], scale: [0, 1, 3, 7], k: 'x..x..x.x..x..x.', s: '....x.......x..x', h: 'xxxxxxxxxxxxxxxx', b: 'x.x.x.x.x.x.x.x.', wave: 'sawtooth', lead: .2 };
function updateAudio(dt) {
  if (!AU.on) return;
  const ac = AU.ctx, t = ac.currentTime;
  AU.master.gain.value = G.set.vol;
  const dr = pl.mode === 'drive', vh = pl.veh;
  AU.eng.frequency.value = dr ? (vh.type === 'scooter' ? 70 : 48) + Math.abs(vh.v) * 4.5 + vh.th * 8 : 40;
  AU.engG.gain.value = dr ? .03 : 0;
  // 사이렌: 두 음 교대
  AU.sirG.gain.value = AU.sirOn ? .02 : 0; if (AU.sirOn) AU.sir.frequency.value = Math.floor(G.tt * 1.6) % 2 ? 960 : 720;
  // 라디오는 차 안에서만, 단속 중엔 긴장 음악이 덮음
  const radioOn = dr && G.set.radio > 0 && !PUR.lv, st = STATIONS[G.set.radio - 1];
  AU.music.gain.value += ((radioOn ? .55 : 0) - AU.music.gain.value) * Math.min(1, dt * 3);
  const want = PUR.lv ? .55 : (MS.cur && MS.cur.timer > 0) || TAXI.fare ? .18 : 0;
  AU.score.gain.value += (want - AU.score.gain.value) * Math.min(1, dt * 2);
  const tempo = PUR.lv ? TENSION : st || STATIONS[0];
  while (AU.next < t + .12) {
    const spb = 60 / tempo.bpm / 4;
    if (radioOn) schedStep(st, AU.step, AU.next, AU.music, 1);
    if (want > 0) { if (PUR.lv) schedStep(TENSION, AU.step, AU.next, AU.score, .9); else if (AU.step % 2 === 0) noise(AU.next, .03, .06, AU.score, 'highpass', 8000); }
    AU.step++; AU.next += spb;
  }
  if (AU.next < t) AU.next = t + .05;
  // DJ 멘트·가짜 광고 자막
  if (radioOn && (AU.djT -= dt) <= 0) { AU.djT = rnd(35, 55); subtitle(RADIO[G.set.radio - 1].dj, pick(RADIO[G.set.radio - 1].lines), 6); }
}
function cycleRadio() {
  G.set.radio = (G.set.radio + 1) % (RADIO.length + 1);
  const name = G.set.radio ? RADIO[G.set.radio - 1].name : '라디오 끔';
  toast(name); $('#rad').textContent = G.set.radio ? '채널 ' + G.set.radio : '라디오'; AU.djT = 4;
}

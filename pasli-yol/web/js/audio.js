'use strict';
/* Paslı Yol - ses: motor, rüzgar, yağmur, efektler ve üretilen radyo müziği (hepsi WebAudio ile sentezlenir) */
const AU = { ctx: null, master: null, music: null, sfx: null, noiseBuf: null, vol: 0.7, musicOn: true, station: 1, eng: null, wind: null, rain: null, skid: null, hornOsc: null, timer: null, nextT: 0, step: 0, ok: false };
const STATIONS = [
  { tr: 'Radyo kapalı', en: 'Radio off' },
  { tr: 'Çöl Radyosu', en: 'Desert Radio', tempo: 86, prog: [45, 41, 48, 43], wave: 'triangle', kick: false },
  { tr: 'Gece Sentezi', en: 'Night Synth', tempo: 104, prog: [48, 44, 41, 46], wave: 'sawtooth', kick: true },
  { tr: 'Toz ve Gitar', en: 'Dust & Guitar', tempo: 96, prog: [43, 40, 45, 38], wave: 'square', kick: true }
];
function midiHz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function audioInit() {
  if (AU.ctx) return;
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const ctx = AU.ctx = new C();
    AU.master = ctx.createGain(); AU.master.gain.value = AU.vol; AU.master.connect(ctx.destination);
    AU.music = ctx.createGain(); AU.music.gain.value = 0.55; AU.music.connect(AU.master);
    AU.sfx = ctx.createGain(); AU.sfx.gain.value = 1; AU.sfx.connect(AU.master);
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    AU.noiseBuf = buf;
    // motor
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 400; g.gain.value = 0;
    const g2 = ctx.createGain(); g2.gain.value = 0.5;
    o1.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(AU.sfx);
    o1.start(); o2.start();
    AU.eng = { o1, o2, f, g };
    AU.wind = loopNoise(ctx, 'bandpass', 500, 0.6);
    AU.rain = loopNoise(ctx, 'highpass', 2500, 0.5);
    AU.skid = loopNoise(ctx, 'bandpass', 1500, 4);
    AU.ok = true;
    if (AU.musicOn && AU.station > 0) musicStart();
  } catch (e) { AU.ok = false; }
}
function loopNoise(ctx, type, freq, q) {
  const s = ctx.createBufferSource(); s.buffer = AU.noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = 0;
  s.connect(f); f.connect(g); g.connect(AU.sfx); s.start();
  return { s, f, g };
}
function audioResume() { try { audioInit(); if (AU.ctx && AU.ctx.state === 'suspended') AU.ctx.resume(); } catch (e) { } }
function audioSetVol(v) { AU.vol = v; if (AU.master) AU.master.gain.setTargetAtTime(v, AU.ctx.currentTime, 0.05); }
function audioMute(m) { if (AU.master) AU.master.gain.setTargetAtTime(m ? 0 : AU.vol, AU.ctx.currentTime, 0.05); }
function audioEngine(rpm, thr, on, speedN, rainN, skidN, underwater) {
  if (!AU.ok) return;
  const t = AU.ctx.currentTime, e = AU.eng;
  e.o1.frequency.setTargetAtTime(32 + rpm * 110, t, 0.05);
  e.o2.frequency.setTargetAtTime(16 + rpm * 55, t, 0.05);
  e.f.frequency.setTargetAtTime(260 + thr * 900 + rpm * 700, t, 0.08);
  e.g.gain.setTargetAtTime(on ? 0.05 + 0.08 * thr + 0.03 * rpm : 0, t, 0.1);
  AU.wind.g.gain.setTargetAtTime(clamp(speedN, 0, 1) * 0.12 + 0.012, t, 0.2);
  AU.wind.f.frequency.setTargetAtTime(350 + speedN * 900, t, 0.2);
  AU.rain.g.gain.setTargetAtTime(rainN * 0.1, t, 0.4);
  AU.skid.g.gain.setTargetAtTime(skidN * 0.07, t, 0.05);
}
function tone(freq, dur, type, vol, slideTo, delay) {
  if (!AU.ok) return;
  const ctx = AU.ctx, t = ctx.currentTime + (delay || 0), o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(AU.sfx); o.start(t); o.stop(t + dur + 0.02);
}
function noiseHit(dur, freq, vol, type) {
  if (!AU.ok) return;
  const ctx = AU.ctx, t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = AU.noiseBuf; f.type = type || 'lowpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(AU.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
const SFX = {
  shot() { noiseHit(0.18, 3000, 0.5, 'highpass'); tone(160, 0.14, 'square', 0.25, 40); },
  click() { tone(900, 0.04, 'square', 0.08); },
  pick() { tone(660, 0.08, 'triangle', 0.2); tone(990, 0.12, 'triangle', 0.2, 0, 0.07); },
  money() { tone(1200, 0.07, 'square', 0.1); tone(1600, 0.1, 'square', 0.1, 0, 0.06); },
  fix() { noiseHit(0.1, 2000, 0.4, 'bandpass'); tone(220, 0.1, 'square', 0.15, 0, 0.12); noiseHit(0.1, 1800, 0.4, 'bandpass'); },
  crash(n) { noiseHit(0.3 + n * 0.25, 900, clamp(0.25 + n * 0.5, 0.2, 0.9)); tone(90, 0.25, 'sawtooth', 0.3 * n + 0.1, 35); },
  zhit() { noiseHit(0.12, 600, 0.45); tone(120, 0.12, 'sine', 0.3, 50); },
  zomb() { tone(95 + Math.random() * 40, 0.7, 'sawtooth', 0.09, 55 + Math.random() * 20); },
  hurt() { tone(220, 0.2, 'sawtooth', 0.25, 90); },
  eat() { noiseHit(0.08, 1200, 0.25, 'bandpass'); noiseHit(0.08, 1000, 0.25, 'bandpass'); },
  drink() { tone(500, 0.1, 'sine', 0.15, 900); tone(600, 0.1, 'sine', 0.15, 1000, 0.12); },
  ach() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.2, 0, i * 0.1)); },
  door() { tone(140, 0.2, 'square', 0.12, 80); },
  land(n) { noiseHit(0.2, 500, 0.3 * n); tone(70, 0.2, 'sine', 0.3 * n, 40); },
  empty() { tone(300, 0.05, 'square', 0.1); }
};
function hornOn(on) {
  if (!AU.ok) return;
  if (on && !AU.hornOsc) {
    const ctx = AU.ctx, a = ctx.createOscillator(), b = ctx.createOscillator(), g = ctx.createGain();
    a.type = 'square'; b.type = 'square'; a.frequency.value = 392; b.frequency.value = 494; g.gain.value = 0.1;
    a.connect(g); b.connect(g); g.connect(AU.sfx); a.start(); b.start();
    AU.hornOsc = { a, b, g };
  } else if (!on && AU.hornOsc) {
    const h = AU.hornOsc; AU.hornOsc = null;
    try { h.a.stop(); h.b.stop(); } catch (e) { }
  }
}
/* Radyo */
function musicStart() {
  if (!AU.ok || AU.timer || AU.station === 0 || !AU.musicOn) return;
  AU.nextT = AU.ctx.currentTime + 0.15; AU.step = 0;
  AU.timer = setInterval(musicTick, 100);
}
function musicStop() { if (AU.timer) { clearInterval(AU.timer); AU.timer = null; } }
function setStation(i) {
  AU.station = ((i % STATIONS.length) + STATIONS.length) % STATIONS.length;
  musicStop();
  if (AU.station > 0 && AU.musicOn) musicStart();
  return STATIONS[AU.station];
}
function musicTick() {
  if (!AU.ok || AU.station === 0) return;
  const st = STATIONS[AU.station], dt = 60 / st.tempo / 2;
  if (AU.ctx.state !== 'running') { AU.nextT = AU.ctx.currentTime + 0.1; return; }
  while (AU.nextT < AU.ctx.currentTime + 0.35) { playStep(st, AU.step, AU.nextT); AU.nextT += dt; AU.step++; }
}
function mnote(freq, t, dur, type, vol, cut) {
  const ctx = AU.ctx, o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = type; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.value = cut || 1800;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f); f.connect(g); g.connect(AU.music); o.start(t); o.stop(t + dur + 0.05);
}
const PENTA = [0, 3, 5, 7, 10, 12, 15, 17];
function playStep(st, step, t) {
  const bar = Math.floor(step / 8) % 4, s = step % 8, root = st.prog[bar], dt = 60 / st.tempo / 2;
  if (s === 0) { for (const iv of [0, 7, 12, 15]) mnote(midiHz(root + 12 + iv), t, dt * 7.5, 'triangle', 0.07, 900); }
  if (s === 0 || s === 3 || s === 4 || s === 6) mnote(midiHz(root), t, dt * 1.6, st.wave === 'square' ? 'sawtooth' : st.wave, 0.16, 500);
  if (st.kick && s % 2 === 0) {
    const ctx = AU.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); g.connect(AU.music); o.start(t); o.stop(t + 0.2);
  }
  if (st.kick && s % 2 === 1) {
    const ctx = AU.ctx, sr = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    sr.buffer = AU.noiseBuf; f.type = 'highpass'; f.frequency.value = 6000; g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    sr.connect(f); f.connect(g); g.connect(AU.music); sr.start(t, Math.random()); sr.stop(t + 0.08);
  }
  const r = hash2(step, bar, 3);
  if (r < 0.62) {
    const n = PENTA[Math.floor(hash2(step, 11, 5) * PENTA.length)];
    mnote(midiHz(root + 24 + n), t, dt * (1 + Math.floor(r * 3)), st.wave === 'triangle' ? 'triangle' : 'square', 0.05, 2600);
  }
}

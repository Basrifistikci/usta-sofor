'use strict';
/* Paslı Yol - açılış ve ana döngü */
let lastTs = 0, bootDone = false, totalChunks = 1;
function setLoad(p, txt) { $('loadFill').style.width = Math.round(p * 100) + '%'; if (txt) $('loadTxt').textContent = txt; }

function boot() {
  if (typeof THREE === 'undefined') { $('loadTxt').textContent = 'Three.js yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile.'; return; }
  try {
    const save = loadSave();
    if (save && save.settings) Object.assign(G.settings, save.settings);
    LANG = G.settings.lang || 'tr';
    AU.vol = G.settings.vol; AU.musicOn = G.settings.music; AU.station = G.settings.station;
    initRenderer();
    initTpl();
    initOutposts(); initMissionWrecks(); initAbandoned();
    G.looted = new Set();
    initNewGame();
    applyLang(); applyControlMode(); bindInput();
    totalChunks = (2 * VIEW_R + 1) * (2 * VIEW_R + 1) * 0.78;
    G.state = 'loading';
    setLoad(0.05, L('Dünya kuruluyor…', 'Building the world…'));
    requestAnimationFrame(loop);
  } catch (e) {
    $('loadTxt').textContent = 'Hata: ' + e.message; console.error(e);
  }
}

function startGame(newGame) {
  audioResume();
  try { const el = document.documentElement; if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => { }); } catch (e) { }
  try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => { }); } catch (e) { }
  if (newGame) { wipeSave(); G.looted = new Set(); initNewGame(); }
  else { const s = loadSave(); if (s) applySave(s); else { G.looted = new Set(); initNewGame(); } }
  clearChunks();
  G.started = true; G.saveT = 0; G.zombieInit = false; G.cam.mode = G.settings.camMode || 0; G.cam.fp = false;
  G.lightsUser = null; G.dmgFlash = 0;
  $('modal').classList.add('hidden');
  $('loading').style.display = 'flex'; setLoad(0.1, L('Yol hazırlanıyor…', 'Preparing the road…'));
  G.state = 'starting'; G.firstRun = !!newGame;
  applyControlMode();
  AU.musicOn = G.settings.music; if (AU.station > 0) musicStart();
}
function goMenu() {
  G.started = false; hornOn(false); audioEngine(0, 0, false, 0, 0, 0);
  closeModal(); G.state = 'menu';
  G.looted = new Set(); initNewGame(); clearChunks();
  $('hint').classList.add('hidden');
  showMenu();
}
function showIntro() {
  const h = '<h2>PASLI YOL</h2><div class="kv" style="max-width:62vmin">' +
    L('Şehirler sustu, yollar paslandı. Elinde bozuk bir pikap, birkaç mermi ve ufkun ötesinde bir yerde yaşayan insanlar hakkında bir söylenti var.<br><br>' +
      '<b>İlk iş:</b> Kamp çevresindeki ışıklı mavi sütunları bul, enkazlardan <b>motor, akü, yakıt pompası ve 4 lastiği</b> topla. Sonra arabanın yanındayken <b>🔧</b> düğmesiyle parçaları tak.<br><br>' +
      'Araba tamamen parçalardan oluşur: her parçayı yerden, enkazdan ya da sandıktan bulursun, satın almazsın. <b>📷</b> ile kabin içine geç. Gece zombiler hızlanır, sığınak bul.',
      'The cities went quiet and the roads rusted over. You have a broken pickup, a few bullets and a rumor about people living somewhere beyond the horizon.<br><br>' +
      '<b>First job:</b> follow the glowing blue beams around camp and collect the <b>engine, battery, fuel pump and 4 tires</b> from the wrecks. Then stand next to the car and fit them with the <b>🔧</b> button.<br><br>' +
      'The car is built entirely from parts: you find every one on the ground, in wrecks or crates, nothing is bought. Press <b>📷</b> to sit inside. Zombies get faster at night, find shelter.') + '</div>' +
    secBtn('close', '', '▶ ' + L('Yola çık', 'Hit the road'), ' pri');
  showModal(h);
}

let perfAcc = 0, perfN = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000)); lastTs = ts;
  try {
    if (G.state === 'play') {
      stepGame(dt); updateHUD(dt);
      perfAcc += dt; perfN++;
      if (perfN >= 120) {
        if (perfAcc / perfN > 0.045 && VIEW_R > 2) { VIEW_R--; toast(L('Performans için görüş mesafesi düşürüldü', 'View distance reduced for performance'), 'bad'); }
        perfAcc = 0; perfN = 0;
      }
    } else if (G.state === 'loading' || G.state === 'menu') {
      G.t += dt;
      const pend = ensureChunks(-34, 30, 2);
      updateEnv(dt, -34, 30); updateParticles(dt); updateWorldAnim(dt); updateCamera(dt, true);
      if (G.state === 'loading') {
        const prog = clamp(1 - pend / totalChunks, 0.05, 1); setLoad(prog);
        if (pend === 0) { bootDone = true; $('loading').style.display = 'none'; showMenu(); }
      }
    } else if (G.state === 'starting') {
      G.t += dt;
      const pos = posNow(), pend = ensureChunks(pos.x, pos.z, 3);
      updateCar(dt * 0); updatePlayer(dt * 0);
      updateEnv(0.0001, pos.x, pos.z); updateCamera(dt, false);
      setLoad(clamp(1 - pend / totalChunks, 0.1, 1));
      if (pend === 0) { G.state = 'play'; $('loading').style.display = 'none'; lastMode = ''; if (G.firstRun) showIntro(); else toast(L('Yola devam!', 'Back on the road!'), 'good'); }
    } else if (G.state === 'paused' || G.state === 'dead') {
      updateParticles(0); updateCamera(0, false);
    }
    if (renderer) renderer.render(SCENE, camera);
  } catch (e) { console.error(e); if (!G.errShown) { G.errShown = true; toast('Hata: ' + e.message, 'bad'); } }
}
window.addEventListener('load', boot);
/* Android (APK) köprüsü: uygulama arka plana gidince duraklat, geri tuşu menüyü açar */
window.appPause = function () { try { if (G.state === 'play') { saveGame(); openPause(); } } catch (e) { } };
window.appResume = function () { try { audioResume(); } catch (e) { } };
window.appBack = function () {
  try {
    if (G.state === 'play') { openPause(); return true; }
    if (!$('modal').classList.contains('hidden')) { if (G.state === 'paused') { closeModal(); return true; } return false; }
  } catch (e) { }
  return false;
};

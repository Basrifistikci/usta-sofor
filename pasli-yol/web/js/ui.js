'use strict';
/* Paslı Yol - arayüz: HUD, mini harita, menüler, garaj, girdi bağlama */
function toast(msg, cls) {
  const box = $('toasts'), d = document.createElement('div');
  d.className = 'toast ' + (cls || ''); d.textContent = msg; box.appendChild(d);
  while (box.children.length > 4) box.removeChild(box.firstChild);
  setTimeout(() => { d.style.transition = 'opacity .4s'; d.style.opacity = 0; setTimeout(() => d.remove(), 450); }, 3000);
}
let hintMsg = '', hintT = 0;
function hintFlash(t) { hintMsg = t; hintT = 1.8; }

/* ---------- HUD ---------- */
let hudT = 0, lastMode = '';
const PR_SHORT = { loot: ['AÇ', 'OPEN'], repair: ['TAMİR', 'FIX'], car: ['BİN', 'ENTER'], outpost: ['GARAJ', 'GARAGE'] };
function updateHUD(dt) {
  const p = G.p, c = G.car;
  const mode = G.foot ? 'mode-foot' : 'mode-drive';
  if (mode !== lastMode) { lastMode = mode; $('game').classList.remove('mode-foot', 'mode-drive'); $('game').classList.add(mode); $('speedo').style.display = G.foot ? 'none' : ''; $('dot').style.display = G.foot ? '' : 'none'; }
  hintT -= dt;
  $('vHp').style.width = p.hp + '%'; $('vFood').style.width = p.hunger + '%'; $('vWater').style.width = p.thirst + '%'; $('vSta').style.width = p.stam + '%';
  $('dmg').style.opacity = clamp((G.dmgFlash || 0) + (p.hp < 30 ? 0.2 + 0.15 * Math.sin(G.t * 6) : 0), 0, 1);
  hudT -= dt;
  const pr = G.prompt;
  $('dot').classList.toggle('on', !!pr);
  if (hudT > 0) return;
  hudT = 0.1;
  const kmh = carSpeedKmh();
  $('spd').textContent = G.settings.units === 'mph' ? Math.round(kmh * 0.621) : Math.round(kmh);
  $('spdU').textContent = G.settings.units === 'mph' ? 'mph' : 'km/h';
  $('gFuel').style.width = clamp(c.fuel / c.st.tank * 100, 0, 100) + '%';
  $('gCar').style.width = clamp(c.hp / c.st.maxHp * 100, 0, 100) + '%';
  $('lblFuel').textContent = '⛽ ' + Math.round(c.fuel) + '/' + Math.round(c.st.tank) + ' L';
  $('lblCar').textContent = '🔧 ' + Math.round(c.hp / c.st.maxHp * 100) + '%';
  $('gFuel').parentNode.style.outline = c.fuel < 6 ? '1px solid #ff5a4a' : '';
  $('scrapTxt').textContent = '⚙ ' + G.inv.scrap + ' ' + L('hurda', 'scrap');
  $('ammoTxt').textContent = G.foot ? (p.ammo > 0 ? '🔫 ' + p.ammo : '🏏 ' + L('sopa', 'bat')) : '';
  $('clock').textContent = '🕒 ' + clockText() + ' · ' + weatherText();
  const t = toStageText(), pos = posNow();
  $('objT').textContent = t.text; $('objT').style.whiteSpace = 'pre-line';
  const od = $('objD');
  if (t.x != null) {
    const dx = t.x - pos.x, dz = t.z - pos.z, d = Math.hypot(dx, dz);
    const yaw = G.foot ? G.cam.yaw : G.cam.hLag + G.cam.off, rel = angDiff(yaw, Math.atan2(dx, dz));
    $('wp').style.transform = 'rotate(' + (-90 - rel * 180 / Math.PI).toFixed(0) + 'deg)';
    $('objDist').textContent = d > 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'; od.style.display = '';
  } else od.style.display = 'none';
  // etkileşim
  const act = $('bAct'), ex = $('bExit');
  if (pr) { act.classList.remove('hidden'); act.textContent = PR_SHORT[pr.type] ? L(PR_SHORT[pr.type][0], PR_SHORT[pr.type][1]) : 'E'; } else act.classList.add('hidden');
  if (!G.foot && G.canExit) ex.classList.remove('hidden'); else ex.classList.add('hidden');
  const hn = $('hint');
  let txt = '';
  if (hintT > 0) txt = hintMsg;
  else if (pr) txt = (matchMedia('(pointer:fine)').matches ? '[E] ' : '') + pr.label;
  else if (!G.foot && c.fuel <= 0 && !carNeedsParts()) txt = L('Yakıt bitti. Bidon kullan (🎒) ya da karakole git.', 'Out of fuel. Use a can (🎒) or reach an outpost.');
  else if (!G.foot && c.hp <= 0) txt = L('Araç bozuk. Tamir kiti (🎒) ya da garaj gerek.', 'Car is broken. Use a repair kit (🎒) or a garage.');
  if (txt) { hn.textContent = txt; hn.classList.remove('hidden'); } else hn.classList.add('hidden');
  drawMini();
}

/* ---------- Harita çizimi ---------- */
const MAPCOL = { road: '#3a3a40', water: '#2a5a78', grass: '#4d6a34', forest: '#35502a', sand: '#b89d68', snow: '#e8eef2', mud: '#6a5a40' };
function mapColorAt(x, z) {
  if (lowH(x, z) < WATER_Y + 0.5) return MAPCOL.water;
  const a = roadDist(x, z); if (a < 7) return MAPCOL.road;
  const h = lowH(x, z), bk = biomeKind(x, z, h);
  if (bk === 2) return MAPCOL.snow; if (bk === 1) return MAPCOL.sand;
  return forestD(x, z) > 0.02 ? MAPCOL.forest : MAPCOL.grass;
}
function drawMap(cv, cx, cz, yaw, range, cells, big) {
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, cs = W / cells;
  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -Math.cos(yaw), rz = Math.sin(yaw);
  ctx.save();
  if (!big) { ctx.beginPath(); ctx.arc(W / 2, H / 2, W / 2, 0, TAU); ctx.clip(); }
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    const sx = ((i + 0.5) / cells - 0.5) * 2 * range, sy = ((j + 0.5) / cells - 0.5) * 2 * range;
    const wx = cx + rx * sx + fx * (-sy), wz = cz + rz * sx + fz * (-sy);
    ctx.fillStyle = mapColorAt(wx, wz); ctx.fillRect(i * cs, j * cs, cs + 0.6, cs + 0.6);
  }
  const toS = (wx, wz) => { const dx = wx - cx, dz = wz - cz; const sx = dx * rx + dz * rz, sy = -(dx * fx + dz * fz); return [W / 2 + sx / range * W / 2, H / 2 + sy / range * H / 2]; };
  const dot = (wx, wz, col, r, sq) => { const s = toS(wx, wz); if (s[0] < -4 || s[0] > W + 4 || s[1] < -4 || s[1] > H + 4) return; ctx.fillStyle = col; if (sq) ctx.fillRect(s[0] - r, s[1] - r, r * 2, r * 2); else { ctx.beginPath(); ctx.arc(s[0], s[1], r, 0, TAU); ctx.fill(); } };
  for (const o of OUTPOSTS) dot(o.x, o.z, G.stats.visited[o.id] || o.camp ? '#ffb347' : '#a86a2a', big ? 5 : 4, true);
  if (!big) { for (const lo of ACTIVE_LOOT) if (!lo.taken) dot(lo.x, lo.z, lo.kind === 'mission' ? '#5ff0ff' : lo.kind === 'part' ? TIERS[lo.item.q].col : lo.kind === 'carwreck' ? '#ff6bd6' : '#ffe14d', lo.kind === 'carwreck' ? 4 : 2); for (const z of G.zombies) if (!z.dead) dot(z.x, z.z, '#ff3b2b', 2); }
  else { for (const lo of ACTIVE_LOOT) if (!lo.taken && lo.kind === 'mission') dot(lo.x, lo.z, '#5ff0ff', 4); for (const ab of ABANDONED) if (!(G.carData[ab.car] && G.carData[ab.car].own)) dot(ab.x, ab.z, '#ff6bd6', 5); }
  const t = toStageText();
  if (t.x != null) {
    let s = toS(t.x, t.z), mx = W / 2, my = H / 2;
    if (!big) { const dx = s[0] - mx, dy = s[1] - my, d = Math.hypot(dx, dy), lim = W / 2 - 8; if (d > lim) { s = [mx + dx / d * lim, my + dy / d * lim]; } }
    ctx.fillStyle = '#5ff0ff'; ctx.strokeStyle = '#000'; ctx.beginPath(); ctx.moveTo(s[0], s[1] - 7); ctx.lineTo(s[0] + 6, s[1]); ctx.lineTo(s[0], s[1] + 7); ctx.lineTo(s[0] - 6, s[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // oyuncu
  const pp = G.foot ? G.p : G.car, ps = toS(pp.x, pp.z), heading = (G.foot ? G.p.yaw : G.car.h);
  ctx.translate(ps[0], ps[1]); ctx.rotate(-(angDiff(yaw, heading)));
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, big ? -9 : -8); ctx.lineTo(6, 7); ctx.lineTo(0, 4); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function drawMini() {
  const pos = posNow(), yaw = G.foot ? G.cam.yaw : G.cam.hLag + G.cam.off;
  drawMap($('mini'), pos.x, pos.z, yaw, G.foot ? 150 : 260, 32, false);
}

/* ---------- Modal ---------- */
function showModal(html, cls) {
  const m = $('modal'), keep = $('panel').scrollTop;
  $('panel').innerHTML = html; m.className = cls || ''; m.classList.remove('hidden');
  $('panel').scrollTop = keep;
  if (G.state === 'play') { G.state = 'paused'; hornOn(false); audioEngine(0, 0, false, 0, 0, 0); for (const k in T) if (typeof T[k] === 'number') T[k] = 0; else T[k] = false; }
}
function closeModal() {
  $('modal').classList.add('hidden'); if (G.state === 'paused') G.state = 'play';
  G.garage = null; G.garageOpen = false; G.invOpen = false; clearInterval(G.mapTimer); G.mapTimer = null;
}
const secBtn = (act, data, label, extra) => '<button class="mbtn' + (extra || '') + '" data-act="' + act + '" ' + (data || '') + '>' + label + '</button>';
function statsHtml() {
  const s = G.stats;
  return '<div class="kv">' + L('Mesafe', 'Distance') + ': <b>' + (s.dist / 1000).toFixed(1) + ' km</b> · ' + L('Zombi', 'Zombies') + ': <b>' + s.kills + '</b> · ' + L('Görev', 'Contracts') + ': <b>' + s.contracts + '</b> · ' + L('Hız rekoru', 'Top speed') + ': <b>' + Math.round(s.topSpeed) + ' km/h</b></div>';
}

/* Ana menü */
function showMenu() {
  G.state = 'menu';
  const has = !!loadSave();
  let h = '<div class="menuCol"><div class="title">PASLI YOL</div><div class="sub">' + L('Dünyanın sonunda, ufkun ötesine bir yolculuk', 'A road trip beyond the horizon at the end of the world') + '</div>';
  if (has) h += secBtn('continue', '', '▶ ' + L('Devam Et', 'Continue'), ' pri');
  h += secBtn('newgame', '', (has ? '✚ ' : '▶ ') + L('Yeni Oyun', 'New Game'), has ? '' : ' pri');
  h += secBtn('settings', 'data-back="menu"', '⚙ ' + L('Ayarlar', 'Settings'));
  h += secBtn('help', 'data-back="menu"', '❓ ' + L('Nasıl Oynanır', 'How to Play'));
  h += secBtn('achs', 'data-back="menu"', '🏆 ' + L('Başarımlar', 'Achievements'));
  h += '</div>';
  showModal(h, 'menu');
}
function showPause() {
  let h = '<h2>' + L('Duraklatıldı', 'Paused') + '</h2>' + statsHtml();
  h += secBtn('resume', '', '▶ ' + L('Devam', 'Resume'), ' pri') + secBtn('inv', '', '🎒 ' + L('Envanter', 'Inventory')) + secBtn('settings', 'data-back="pause"', '⚙ ' + L('Ayarlar', 'Settings')) +
    secBtn('help', 'data-back="pause"', '❓ ' + L('Nasıl Oynanır', 'How to Play')) + secBtn('achs', 'data-back="pause"', '🏆 ' + L('Başarımlar', 'Achievements')) + secBtn('tomenu', '', '⌂ ' + L('Kaydet ve ana menü', 'Save and main menu'));
  showModal(h);
}
function openPause() { if (G.state !== 'play') return; showPause(); }
function backTo(b) { if (b === 'menu') showMenu(); else showPause(); }
function showSettings(back) {
  const s = G.settings;
  const seg = (k, opts) => '<div class="seg">' + opts.map(o => '<button class="' + (String(s[k]) === String(o[0]) ? 'sel' : '') + '" data-act="set" data-k="' + k + '" data-v="' + o[0] + '" data-back="' + back + '">' + o[1] + '</button>').join('') + '</div>';
  let h = '<h2>' + L('Ayarlar', 'Settings') + '</h2>';
  h += '<div class="row"><label>' + L('Dil', 'Language') + '</label>' + seg('lang', [['tr', 'Türkçe'], ['en', 'English']]) + '</div>';
  h += '<div class="row"><label>' + L('Grafik', 'Graphics') + '</label>' + seg('quality', [[0, L('Düşük', 'Low')], [1, L('Orta', 'Medium')], [2, L('Yüksek', 'High')]]) + '</div>';
  h += '<div class="row"><label>' + L('Direksiyon', 'Steering') + '</label>' + seg('steerMode', [['wheel', L('Direksiyon', 'Wheel')], ['arrows', L('Oklar', 'Arrows')], ['tilt', L('Eğim (deneysel)', 'Tilt (beta)')]]) + '</div>';
  h += '<div class="row"><label>' + L('Ses', 'Volume') + '</label>' + seg('vol', [[0, L('Kapalı', 'Off')], [0.35, '35%'], [0.7, '70%'], [1, '100%']]) + '</div>';
  h += '<div class="row"><label>' + L('Radyo', 'Radio') + '</label><div class="seg">' + STATIONS.map((st, i) => '<button class="' + (AU.station === i ? 'sel' : '') + '" data-act="station" data-v="' + i + '" data-back="' + back + '">' + L(st.tr, st.en) + '</button>').join('') + '</div></div>';
  h += '<div class="row"><label>' + L('Birim', 'Units') + '</label>' + seg('units', [['kmh', 'km/h'], ['mph', 'mph']]) + '</div>';
  h += '<div class="row"><label>' + L('Kamera sarsıntısı', 'Camera shake') + '</label>' + seg('shake', [[true, L('Açık', 'On')], [false, L('Kapalı', 'Off')]]) + '</div>';
  h += '<div class="kv" style="opacity:.75;margin-top:1vmin">' + L('Grafik değişikliği için sayfayı yenilemek gerekebilir.', 'Reload the page to fully apply graphics changes.') + '</div>';
  h += secBtn('wipe', '', '🗑 ' + L('Kaydı sil', 'Delete save'));
  h += secBtn('back', 'data-back="' + back + '"', '◀ ' + L('Geri', 'Back'));
  showModal(h, back === 'menu' ? 'menu' : '');
}
function showHelp(back) {
  let h = '<h2>' + L('Nasıl Oynanır', 'How to Play') + '</h2><div class="kv">';
  h += '<b>' + L('Amaç', 'Goal') + ':</b> ' + L('Hurda arabanı çalıştırıp ufkun ötesine yolculuk et. Araba parça parça gelir: motor, akü, lastik, kaput, kapı, far… Hepsini yerden, enkazlardan ve sandıklardan bulup 🔧 ile arabana takarsın. Yolun kenarında terk edilmiş başka araçlar da var (haritada mor).', 'Get your junk car running and travel beyond the horizon. The car is made of separate parts: engine, battery, tires, hood, doors, lights… Find them on the ground, in wrecks and crates and fit them with 🔧. Other abandoned cars sit by the road (purple on the map).') + '<br><br>';
  h += '<b>📱 ' + L('Telefon', 'Phone') + ':</b><br>• ' + L('Arabada: sol direksiyonu sağa-sola sürükle, sağda GAZ / FREN. EL FRENİ ile drift.', 'Driving: drag the wheel on the left, GAS / BRAKE on the right. HAND BRAKE to drift.') +
    '<br>• ' + L('Yaya: sol çubukla yürü, ekrana sürükleyerek bak, ATEŞ ile vur.', 'On foot: left stick to walk, drag the screen to look, FIRE to shoot.') +
    '<br>• ' + L('Turuncu düğme: sandık aç, arabaya bin, garaj. İN: arabadan çık.', 'Orange button: open crate, enter car, garage. İN: leave the car.') + '<br><br>';
  h += '<b>⌨ PC:</b><br>• <span class="kbd">W A S D</span> / ' + L('oklar sür/yürü', 'arrows drive/walk') + ' · <span class="kbd">Space</span> ' + L('el freni / zıpla', 'handbrake / jump') + ' · <span class="kbd">Shift</span> ' + L('koş', 'run') +
    '<br>• <span class="kbd">E</span> ' + L('etkileşim', 'interact') + ' · <span class="kbd">Q</span> ' + L('arabadan çık', 'exit car') + ' · <span class="kbd">F</span> ' + L('ateş', 'fire') + ' · <span class="kbd">C</span> ' + L('kamera (kabin içi)', 'camera (interior)') + ' · <span class="kbd">V</span> ' + L('araba parçaları', 'car parts') + ' · <span class="kbd">L</span> ' + L('far', 'lights') + ' · <span class="kbd">H</span> ' + L('korna', 'horn') +
    '<br>• <span class="kbd">R</span> ' + L('radyo', 'radio') + ' · <span class="kbd">M</span> ' + L('harita', 'map') + ' · <span class="kbd">I</span> ' + L('envanter', 'inventory') + ' · <span class="kbd">1-5</span> ' + L('hızlı kullan', 'quick use') + ' · ' + L('Sağ fare tuşu sürükle: kamera', 'Right-drag: camera') + '<br><br>';
  h += '<b>💡 ' + L('İpuçları', 'Tips') + ':</b><br>• ' + L('Karakollar zombisizdir; gece zombiler daha çok ve hızlı.', 'Outposts are zombie-free; zombies are more numerous and faster at night.') + '<br>• ' + L('Zombilere araçla çarpabilirsin ama arabaya zarar verir.', 'You can run zombies over, but it damages your car.') + '<br>• ' + L('Parlayan elmaslar yerdeki parçalardır; rengi kalitesini gösterir (kahverengi eski, yeşil sağlam, mavi üstün, altın efsane). Uzaklaştıkça iyi parça çıkar. Sert çarpınca gövde parçaları kopabilir.', 'Glowing diamonds are parts lying around; the color shows quality (brown worn, green solid, blue superior, gold legend). Better parts the further you go. Hard crashes can knock body parts off.') + '</div>';
  h += secBtn('back', 'data-back="' + back + '"', '◀ ' + L('Geri', 'Back'));
  showModal(h, back === 'menu' ? 'menu' : '');
}
function showAchs(back) {
  const n = ACHS.filter(a => G.ach[a.id]).length;
  let h = '<h2>' + L('Başarımlar', 'Achievements') + ' (' + n + '/' + ACHS.length + ')</h2>';
  for (const a of ACHS) h += '<div class="card"><div>' + (G.ach[a.id] ? '🏆 ' : '🔒 ') + L(a.tr, a.en) + '</div></div>';
  h += secBtn('back', 'data-back="' + back + '"', '◀ ' + L('Geri', 'Back'));
  showModal(h, back === 'menu' ? 'menu' : '');
}
function showInventory() {
  G.invOpen = true;
  const it = [['food', '🍖', L('Yemek', 'Food'), L('Açlığı giderir', 'Restores hunger'), L('Ye', 'Eat')], ['water', '💧', L('Su', 'Water'), L('Susuzluğu giderir', 'Restores thirst'), L('İç', 'Drink')],
    ['med', '🩹', L('İlk yardım', 'Medkit'), L('+45 sağlık', '+45 health'), L('Kullan', 'Use')], ['can', '⛽', L('Yakıt bidonu', 'Fuel can'), L('Araca +20 L (yanında olmalı)', '+20 L to car (stay close)'), L('Doldur', 'Fill')],
    ['kit', '🔧', L('Tamir kiti', 'Repair kit'), L('Araca +%40 sağlık', '+40% car health'), L('Onar', 'Repair')]];
  let h = '<h2>🎒 ' + L('Envanter', 'Inventory') + '</h2><div class="kv">⚙ ' + L('Hurda', 'Scrap') + ': <b>' + G.inv.scrap + '</b> · 🔫 ' + L('Mermi', 'Ammo') + ': <b>' + G.p.ammo + '</b></div>';
  it.forEach((e, i) => { h += '<div class="card"><div>' + e[1] + ' ' + e[2] + ' × <b>' + (G.inv[e[0]] || 0) + '</b><small>' + e[3] + ' · [' + (i + 1) + ']</small></div><button data-act="use" data-k="' + e[0] + '" ' + (G.inv[e[0]] > 0 ? '' : 'disabled') + '>' + e[4] + '</button></div>'; });
  h += '<div class="card"><div>🔧 ' + L('Yedek parçalar', 'Spare parts') + ' × <b>' + G.parts.length + '</b><small>' + bagText() + '</small></div><button data-act="carparts">' + L('Parçaları tak', 'Fit parts') + '</button></div>';
  h += statsHtml() + secBtn('close', '', '✕ ' + L('Kapat', 'Close'), ' pri');
  showModal(h);
}
function showDead() {
  showModal('<h2>' + L('Öldün', 'You died') + '</h2><div class="kv">' + L('Zombiler seni yakaladı. Kül Kampı\'nda uyanacaksın ve hurdanın %20\'sini kaybedeceksin.', 'The zombies got you. You will wake up at Ash Camp and lose 20% of your scrap.') + '</div>' + secBtn('respawn', '', '↻ ' + L('Kampta uyan', 'Wake at camp'), ' pri'));
}
function showBigMap() {
  G.mapOpen = true;
  showModal('<h2>🗺 ' + L('Harita', 'Map') + '</h2><div id="bigmapBox"><canvas id="bigmap" width="520" height="520"></canvas></div><div class="kv">🟧 ' + L('Karakol', 'Outpost') + ' · 🔷 ' + L('Hedef', 'Target') + ' · 🟣 ' + L('Terk edilmiş araç', 'Abandoned car') + '</div>' + secBtn('close', '', '✕ ' + L('Kapat', 'Close'), ' pri'));
  const draw = () => { const cv = $('bigmap'); if (!cv) { clearInterval(G.mapTimer); return; } const pos = posNow(); drawMap(cv, pos.x, pos.z, 0, 1800, 64, true); };
  draw(); G.mapTimer = setInterval(draw, 1200);
}

/* ---------- Araç parçaları paneli ---------- */
function bagText() {
  if (!G.parts.length) return L('Çantan boş. Yerdeki, enkazlardaki ve sandıklardaki parçaları topla.', 'Your bag is empty. Collect parts from the ground, wrecks and crates.');
  const cnt = {}; for (const p of G.parts) { const k = p.t + '|' + p.q; cnt[k] = (cnt[k] || 0) + 1; }
  return Object.keys(cnt).map(k => { const [t, q] = k.split('|'); return (cnt[k] > 1 ? cnt[k] + '× ' : '') + L(PART_TYPES[t].tr, PART_TYPES[t].en) + ' ' + L(TIERS[q].tr, TIERS[q].en); }).join(' · ');
}
function partsAccess() {
  const c = G.car; if (!c) return false;
  if (G.garage && G.garageOpen && Math.hypot(c.x - G.garage.o.x, c.z - G.garage.o.z) < 48) return true;
  return G.foot && Math.hypot(c.x - G.p.x, c.z - G.p.z) < 9;
}
function partsRerender() { if (G.garageOpen && G.garage) renderGarage(); else showCarParts(); }
function partsHTML(ok) {
  const c = G.car, P = G.carData[c.id].parts, miss = missingEssential(P);
  let h = '<div class="kv">' + (miss.length ? '<span style="color:#ff9d90">⚠ ' + L('Araç çalışmıyor: ', 'Car will not run: ') + miss.length + ' ' + L('gerekli parça eksik', 'required parts missing') + '</span>' : '<span style="color:#9be28a">✔ ' + L('Araç çalışır durumda', 'Car is ready to drive') + '</span>') + '</div>';
  h += '<div class="kv"><small>★ ' + L('gerekli: motor, akü, pompa, depo, 4 lastik, koltuk, direksiyon. Gövde ve diğer parçalar dayanıklılığı, gücü ve yol tutuşu artırır.', 'required: engine, battery, pump, tank, 4 tires, seat, steering wheel. Body and other parts add durability, power and grip.') + '</small></div>';
  if (!ok) h += '<div class="kv" style="color:#ff9d90">' + L('Parça takmak için arabanın yanında dur.', 'Stand next to the car to fit parts.') + '</div>';
  if (G.parts.length && ok) h += '<div class="card"><div>⚡ ' + L('Çantadaki en iyi parçaları otomatik tak', 'Auto-fit the best parts from your bag') + '</div><button data-act="ptall">' + L('Tak', 'Fit') + '</button></div>';
  h += '<div class="kv"><small>🎒 ' + bagText() + '</small></div>';
  PART_GROUPS.forEach((gn, gi) => {
    h += '<h3>' + L(gn[0], gn[1]) + '</h3>';
    for (const s of SLOTS) {
      if (s.g !== gi) continue;
      const T = PART_TYPES[s.t], bi = bestPartIdx(s.t), best = bi >= 0 ? G.parts[bi].q : 0, can = ok && best && (!P[s.k] || best > P[s.k]);
      h += '<div class="card"><div>' + T.ic + ' ' + L(s.tr, s.en) + (s.req ? ' ★ ' : ' ') + tierBadge(P[s.k]) + '<small>' + L(T.itr, T.ien) + (can ? ' · ' + L('çantada: ', 'in bag: ') + L(TIERS[best].tr, TIERS[best].en) : '') + '</small></div>';
      if (can) h += '<button data-act="ptinst" data-s="' + s.k + '">' + (P[s.k] ? L('Yükselt', 'Upgrade') : L('Tak', 'Fit')) + '</button>';
      if (P[s.k] && ok) h += '<button data-act="ptrem" data-s="' + s.k + '" style="background:#3a2a22;border-color:#8a6a5a">✕</button>';
      h += '</div>';
    }
  });
  return h;
}
function showCarParts() {
  if (G.state !== 'play' && G.state !== 'paused') return;
  if (!G.foot && !(G.garageOpen)) { toast(L('Önce arabadan in', 'Get out of the car first'), 'bad'); return; }
  G.garageOpen = false;
  showModal('<h2>🔧 ' + L('Araba parçaları', 'Car parts') + '</h2>' + partsHTML(partsAccess()) + secBtn('close', '', '✕ ' + L('Kapat', 'Close'), ' pri'));
}

/* ---------- Garaj ---------- */
function openGarage(o, tab) {
  G.garage = { o, tab: tab || (G.garage && G.garage.tab) || 'parts' }; G.garageOpen = true;
  SFX.door(); renderGarage();
}
function renderGarage() {
  const g = G.garage; if (!g) return;
  const o = g.o, c = G.car, here = Math.hypot(c.x - o.x, c.z - o.z) < 48;
  const tabs = [['parts', L('Parçalar', 'Parts')], ['svc', L('Servis', 'Service')], ['cars', L('Araçlar', 'Cars')], ['paint', L('Boya', 'Paint')], ['shop', L('Pazar', 'Market')], ['jobs', L('Görevler', 'Jobs')]];
  let h = '<h2>' + o.name + '</h2><div class="kv">⚙ <b>' + G.inv.scrap + '</b> ' + L('hurda', 'scrap') + ' · ' + L(c.def.tr, c.def.en) + '</div>';
  h += '<div class="tabs">' + tabs.map(t => '<button class="' + (g.tab === t[0] ? 'sel' : '') + '" data-act="gtab" data-v="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>';
  if (!here && (g.tab === 'parts' || g.tab === 'svc' || g.tab === 'paint')) h += '<div class="kv" style="color:#ff9d90">' + L('Araban garaj alanında değil. Arabayı buraya getir.', 'Your car is not at the garage. Bring it here.') + '</div>';
  if (g.tab === 'parts') {
    h += partsHTML(here);
  } else if (g.tab === 'svc') {
    const missHp = c.st.maxHp - c.hp, hpCost = Math.ceil(missHp / c.st.maxHp * 70), missF = c.st.tank - c.fuel, fCost = Math.ceil(missF * 1.2);
    h += '<div class="card"><div>🔧 ' + L('Tam tamir', 'Full repair') + '<small>' + Math.round(c.hp / c.st.maxHp * 100) + '% → 100%</small></div><button data-act="repair" ' + (missHp < 1 || !here || G.inv.scrap < hpCost ? 'disabled' : '') + '>' + hpCost + ' ⚙</button></div>';
    h += '<div class="card"><div>⛽ ' + L('Depoyu doldur', 'Fill the tank') + '<small>' + Math.round(c.fuel) + ' / ' + Math.round(c.st.tank) + ' L · 1.2 ⚙/L</small></div><button data-act="fuel" data-v="full" ' + (missF < 1 || !here || G.inv.scrap < fCost ? 'disabled' : '') + '>' + fCost + ' ⚙</button></div>';
    h += '<div class="card"><div>⛽ +10 L</div><button data-act="fuel" data-v="10" ' + (missF < 1 || !here || G.inv.scrap < 12 ? 'disabled' : '') + '>12 ⚙</button></div>';
  } else if (g.tab === 'cars') {
    const pos = posNow();
    for (const id of CAR_ORDER) {
      const d = CAR_DEFS[id], cd = G.carData[id], act = c.id === id, np = missingEssential(cd.parts).length;
      h += '<div class="card"><div>🚗 ' + L(d.tr, d.en) + '<small>' + L(d.trTxt, d.enTxt) + '</small>';
      if (cd.own) h += '<small>' + (np ? '<span style="color:#ff9d90">' + np + ' ' + L('gerekli parça eksik', 'required parts missing') + '</span>' : '<span style="color:#9be28a">' + L('Çalışır durumda', 'Ready to drive') + '</span>') + '</small></div>';
      else { const ab = ABANDONED.find(a => a.car === id), dd = ab ? Math.hypot(ab.x - pos.x, ab.z - pos.z) : 0, ang = ab ? Math.atan2(ab.x - pos.x, ab.z - pos.z) : 0;
        const dirs = [['kuzey', 'north'], ['kuzeydoğu', 'north-east'], ['doğu', 'east'], ['güneydoğu', 'south-east'], ['güney', 'south'], ['güneybatı', 'south-west'], ['batı', 'west'], ['kuzeybatı', 'north-west']]; const di = dirs[((Math.round(-ang / (Math.PI / 4)) % 8) + 8 + 2) % 8];
        h += '<small>' + L('Henüz bulunmadı. Söylentiye göre yaklaşık ', 'Not found yet. Rumor says about ') + (dd / 1000).toFixed(1) + ' km ' + L(di[0], di[1]) + L(' yönünde, yol kenarında terk edilmiş.', ', abandoned by the road.') + '</small></div>'; }
      if (act) h += '<button disabled>' + L('Aktif', 'Active') + '</button>';
      else if (cd.own) h += '<button data-act="selcar" data-v="' + id + '">' + L('Seç', 'Select') + '</button>';
      else h += '<button disabled>🔒</button>';
      h += '</div>';
    }
  } else if (g.tab === 'paint') {
    h += '<div class="kv">' + L('Araç rengi', 'Car color') + '</div><div class="sw">' + c.def.paints.map(p => '<i style="background:' + p + '" class="' + (G.carData[c.id].paint === p ? 'sel' : '') + '" data-act="paint" data-v="' + p + '"></i>').join('') + '</div>';
  } else if (g.tab === 'shop') {
    const items = [['food', '🍖', L('Yemek', 'Food'), 6, 1], ['water', '💧', L('Su', 'Water'), 5, 1], ['med', '🩹', L('İlk yardım', 'Medkit'), 22, 1], ['ammo', '🔫', L('Mermi paketi (12)', 'Ammo pack (12)'), 18, 12], ['can', '⛽', L('Yakıt bidonu', 'Fuel can'), 28, 1], ['kit', '🔧', L('Tamir kiti', 'Repair kit'), 35, 1]];
    for (const it of items) h += '<div class="card"><div>' + it[1] + ' ' + it[2] + '</div><button data-act="buy" data-k="' + it[0] + '" data-p="' + it[3] + '" data-n="' + it[4] + '" ' + (G.inv.scrap < it[3] ? 'disabled' : '') + '>' + it[3] + ' ⚙</button></div>';
  } else if (g.tab === 'jobs') {
    if (G.contract) {
      const t = toStageText();
      h += '<div class="card"><div>📋 ' + t.text.replace('\n', ' ') + '</div><button data-act="cancelc">' + L('İptal', 'Cancel') + '</button></div>';
    }
    const offers = offersFor(o), names = { del: L('Paket teslimatı', 'Package delivery'), hunt: L('Zombi avı', 'Zombie hunt'), tower: L('Işık kulesini bul', 'Find the beacon tower') };
    offers.forEach((of, i) => {
      let desc = of.type === 'del' ? OUTPOSTS[of.to].name + ' · ' + (of.dist / 1000).toFixed(1) + ' km' : of.type === 'hunt' ? of.need + ' ' + L('zombi öldür', 'zombies to kill') : (of.dist / 1000).toFixed(1) + ' km';
      h += '<div class="card"><div>' + names[of.type] + '<small>' + desc + '</small></div><button data-act="accept" data-v="' + i + '" ' + (G.contract ? 'disabled' : '') + '>+' + of.reward + ' ⚙</button></div>';
    });
  }
  h += secBtn('close', '', '✕ ' + L('Kapat', 'Close'), ' pri');
  showModal(h);
}

/* ---------- Eylemler ---------- */
const ACTS = {
  continue() { startGame(false); }, newgame() { startGame(true); },
  settings(d) { showSettings(d.back); }, help(d) { showHelp(d.back); }, achs(d) { showAchs(d.back); }, back(d) { backTo(d.back); },
  resume() { closeModal(); }, close() { closeModal(); }, inv() { showInventory(); },
  tomenu() { saveGame(); goMenu(); },
  set(d) {
    let v = d.v; if (v === 'true') v = true; else if (v === 'false') v = false; else if (!isNaN(+v) && d.k !== 'lang' && d.k !== 'steerMode' && d.k !== 'units') v = +v;
    G.settings[d.k] = v;
    if (d.k === 'lang') { LANG = v; applyLang(); }
    if (d.k === 'vol') { audioSetVol(v); }
    if (d.k === 'quality') { VIEW_R = v === 0 ? 2 : v === 1 ? 3 : 4; if (renderer) onResize(); }
    if (d.k === 'steerMode') applyControlMode();
    writeSettings(); showSettings(d.back);
  },
  station(d) { setStation(+d.v); G.settings.station = AU.station; writeSettings(); showSettings(d.back); },
  wipe() { wipeSave(); toast(L('Kayıt silindi', 'Save deleted'), 'bad'); goMenu(); },
  respawn() { respawnPlayer(); },
  use(d) { if (useItem(d.k)) showInventory(); else showInventory(); },
  gtab(d) { G.garage.tab = d.v; renderGarage(); },
  ptinst(d) { const P = G.carData[G.car.id].parts, i = bestPartIdx(SLOT_BY[d.s].t); if (i >= 0 && partsAccess()) installPart(d.s, i); partsRerender(); },
  ptrem(d) { if (partsAccess()) removePart(d.s); partsRerender(); },
  ptall() { if (partsAccess()) { const n = installAll(); if (!n) toast(L('Takılacak uygun parça yok', 'No suitable parts to fit'), 'bad'); } partsRerender(); },
  carparts() { showCarParts(); },
  repair() {
    const c = G.car, cost = Math.ceil((c.st.maxHp - c.hp) / c.st.maxHp * 70);
    if (G.inv.scrap < cost) return; G.inv.scrap -= cost; c.hp = c.st.maxHp; SFX.fix(); renderGarage();
  },
  fuel(d) {
    const c = G.car, miss = c.st.tank - c.fuel, add = d.v === 'full' ? miss : Math.min(10, miss), cost = Math.ceil(add * 1.2);
    if (G.inv.scrap < cost) return; G.inv.scrap -= cost; c.fuel += add; SFX.fix(); renderGarage();
  },
  selcar(d) {
    const o = G.garage.o, c = G.car; G.carData[c.id].fuel = c.fuel; G.carData[c.id].hp = c.hp;
    if (carNeedsParts() === false || true) { /* araç değişimi */ }
    spawnCar(d.v, o.x + 13, o.z + 14, 0.5);
    if (!G.foot) { G.cam.hLag = G.car.h; }
    SFX.door(); renderGarage();
  },
  paint(d) { G.carData[G.car.id].paint = d.v; applyPaint(); renderGarage(); },
  buy(d) {
    const p = +d.p, n = +d.n; if (G.inv.scrap < p) return;
    G.inv.scrap -= p; if (d.k === 'ammo') G.p.ammo += n; else addInv(d.k, n); SFX.money(); renderGarage();
  },
  accept(d) { acceptOffer(G.garage.o, +d.v); renderGarage(); },
  cancelc() { cancelContract(); renderGarage(); }
};
function writeSettings() { const s = loadSave() || {}; s.settings = G.settings; if (G.started && G.car) { writeSave(collectSave()); } else writeSave(s); }
function applyLang() {
  $('bGas').textContent = L('GAZ', 'GAS'); $('bBrake').innerHTML = L('FREN<br>GERİ', 'BRAKE<br>REV'); $('bHand').innerHTML = L('EL<br>FRENİ', 'HAND<br>BRAKE');
  $('bFire').textContent = L('ATEŞ', 'FIRE'); $('bRun').textContent = L('KOŞ', 'RUN'); $('bExit').textContent = L('İN', 'EXIT');
  document.documentElement.lang = LANG;
}
function applyControlMode() {
  const m = G.settings.steerMode;
  $('wheelBox').classList.toggle('hidden', m !== 'wheel'); $('arrows').classList.toggle('hidden', m !== 'arrows');
  if (m === 'tilt') {
    try { if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') DeviceOrientationEvent.requestPermission().catch(() => { }); } catch (e) { }
  }
}
function toggleCam() { if (G.foot) { G.cam.fp = !G.cam.fp; } else { G.cam.mode = (G.cam.mode + 1) % 2; G.settings.camMode = G.cam.mode; hintFlash(G.cam.mode ? L('Kabin içi kamera', 'Interior camera') : L('Dış kamera', 'Chase camera')); try { writeSettings(); } catch (e) { } } SFX.click(); }
function toggleLights() { const on = G.car.lightsOn; G.lightsUser = !on; SFX.click(); hintFlash(!on ? L('Farlar açık', 'Lights on') : L('Farlar kapalı', 'Lights off')); }
function cycleRadio() { const st = setStation(AU.station + 1); G.settings.station = AU.station; hintFlash('📻 ' + L(st.tr, st.en)); writeSettings(); }
function quickUse(i) { const k = ['food', 'water', 'med', 'can', 'kit'][i]; if (k) { if (useItem(k) && G.invOpen) showInventory(); } }

/* ---------- Girdi bağlama ---------- */
function bindHold(el, down, up) {
  el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) { } el.classList.add('on'); audioResume(); down(e); });
  const end = e => { el.classList.remove('on'); up(e); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);
}
function bindTap(el, fn) { el.addEventListener('pointerdown', e => { e.preventDefault(); audioResume(); fn(e); }); }
function bindInput() {
  $('panel').addEventListener('click', e => {
    const t = e.target.closest('[data-act]'); if (!t || t.disabled) return;
    audioResume(); SFX.click(); const f = ACTS[t.dataset.act]; if (f) f(t.dataset, t);
  });
  window.addEventListener('keydown', e => {
    if (e.repeat && ['KeyE', 'KeyQ', 'KeyC', 'KeyL', 'KeyR', 'KeyM', 'KeyI', 'Escape'].includes(e.code)) return;
    K[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
    audioResume();
    if (e.code === 'Escape') { if (G.state === 'play') openPause(); else if (G.state === 'paused') closeModal(); return; }
    if (G.state !== 'play') { if (G.state === 'paused' && (e.code === 'KeyI' || e.code === 'KeyM' || e.code === 'Tab')) closeModal(); return; }
    switch (e.code) {
      case 'KeyE': doInteract(); break;
      case 'KeyQ': exitCar(); break;
      case 'KeyC': toggleCam(); break;
      case 'KeyV': if (G.foot) showCarParts(); break;
      case 'KeyL': if (!G.foot) toggleLights(); break;
      case 'KeyR': cycleRadio(); break;
      case 'KeyM': showBigMap(); break;
      case 'KeyI': case 'Tab': showInventory(); break;
      case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': case 'Digit5': quickUse(+e.code.slice(5) - 1); break;
    }
  });
  window.addEventListener('keyup', e => { K[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in K) K[k] = false; if (G.state === 'play') openPause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') openPause(); });
  window.addEventListener('resize', onResize);
  window.addEventListener('contextmenu', e => e.preventDefault());
  // bakış bölgesi
  const look = $('look'); let lp = null, lx = 0, ly = 0;
  look.addEventListener('pointerdown', e => {
    audioResume();
    if (G.state !== 'play') return;
    if (e.pointerType === 'mouse' && e.button === 0) { K.mouseFire = G.foot; return; }
    if (lp !== null) return;
    lp = e.pointerId; lx = e.clientX; ly = e.clientY; G.cam.dragging = true; G.cam.idle = 0;
    try { look.setPointerCapture(e.pointerId); } catch (x) { }
  });
  look.addEventListener('pointermove', e => {
    if (e.pointerId !== lp) return;
    const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
    const s = 0.0058 * (G.settings.sens || 1);
    if (G.foot) { G.cam.yaw -= dx * s; G.cam.pitch = clamp(G.cam.pitch + dy * s * 0.7, -0.5, 1.2); }
    else { G.cam.off = clamp(G.cam.off - dx * s, -3.2, 3.2); G.cam.pitch = clamp(G.cam.pitch + dy * s * 0.5, -0.3, 0.9); }
    G.cam.idle = 0;
  });
  const lend = e => { if (e.pointerType === 'mouse' && e.button === 0) K.mouseFire = false; if (e.pointerId === lp) { lp = null; G.cam.dragging = false; } };
  look.addEventListener('pointerup', lend); look.addEventListener('pointercancel', lend);
  // direksiyon
  const wb = $('wheelBox'); let wp = null;
  const setWheel = e => { const r = wb.getBoundingClientRect(), cx = r.left + r.width / 2, v = clamp((e.clientX - cx) / (r.width * 0.42), -1, 1); T.steer = v; $('wheel').style.transform = 'rotate(' + (-v * 110).toFixed(0) + 'deg)'; };
  wb.addEventListener('pointerdown', e => { e.preventDefault(); audioResume(); wp = e.pointerId; try { wb.setPointerCapture(e.pointerId); } catch (x) { } setWheel(e); });
  wb.addEventListener('pointermove', e => { if (e.pointerId === wp) setWheel(e); });
  const wend = e => { if (e.pointerId === wp) { wp = null; T.steer = 0; $('wheel').style.transform = 'rotate(0deg)'; } };
  wb.addEventListener('pointerup', wend); wb.addEventListener('pointercancel', wend);
  bindHold($('bL'), () => { T.steer = -1; }, () => { if (T.steer < 0) T.steer = 0; });
  bindHold($('bR'), () => { T.steer = 1; }, () => { if (T.steer > 0) T.steer = 0; });
  bindHold($('bGas'), () => { T.gas = 1; }, () => { T.gas = 0; });
  bindHold($('bBrake'), () => { T.brake = 1; }, () => { T.brake = 0; });
  bindHold($('bHand'), () => { T.hand = 1; }, () => { T.hand = 0; });
  bindHold($('bFire'), () => { T.fire = true; }, () => { T.fire = false; });
  bindHold($('bJump'), () => { T.jump = true; }, () => { T.jump = false; });
  bindHold($('bRun'), () => { T.run = true; }, () => { T.run = false; });
  bindHold($('bHorn'), () => { T.horn = true; }, () => { T.horn = false; });
  bindTap($('bAct'), () => doInteract()); bindTap($('bExit'), () => exitCar());
  bindTap($('bCam'), toggleCam); bindTap($('bLight'), toggleLights); bindTap($('bRadio'), cycleRadio);
  bindTap($('bInv'), () => { if (G.state === 'play') showInventory(); });
  bindTap($('bCar'), () => { if (G.state === 'play') showCarParts(); });
  bindTap($('bMap'), () => { if (G.state === 'play') showBigMap(); });
  bindTap($('bPause'), () => openPause());
  // joystick
  const st = $('stick'), kn = $('stickKnob'); let sp = null;
  const setStick = e => {
    const r = st.getBoundingClientRect(), rad = r.width / 2, cx = r.left + rad, cy = r.top + rad;
    let dx = (e.clientX - cx) / rad, dy = (e.clientY - cy) / rad; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    T.mx = Math.abs(dx) < 0.1 ? 0 : -dx * -1 * 1; T.my = Math.abs(dy) < 0.1 ? 0 : -dy;
    kn.style.transform = 'translate(' + (dx * rad * 0.6).toFixed(0) + 'px,' + (dy * rad * 0.6).toFixed(0) + 'px)';
  };
  st.addEventListener('pointerdown', e => { e.preventDefault(); audioResume(); sp = e.pointerId; try { st.setPointerCapture(e.pointerId); } catch (x) { } setStick(e); });
  st.addEventListener('pointermove', e => { if (e.pointerId === sp) setStick(e); });
  const send = e => { if (e.pointerId === sp) { sp = null; T.mx = 0; T.my = 0; kn.style.transform = ''; } };
  st.addEventListener('pointerup', send); st.addEventListener('pointercancel', send);
  // eğim
  window.addEventListener('deviceorientation', e => {
    if (G.settings.steerMode !== 'tilt' || G.foot) return;
    const ang = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    let tilt = ang === 90 ? -e.beta : (ang === 270 || ang === -90) ? e.beta : e.gamma;
    if (tilt == null) return; T.steer = clamp(tilt / 28, -1, 1); if (Math.abs(T.steer) < 0.06) T.steer = 0;
  });
  if (!('ontouchstart' in window) && !(navigator.maxTouchPoints > 0)) $('game').classList.add('nopad');
  else window.addEventListener('touchstart', () => $('game').classList.remove('nopad'), { once: true });
  window.addEventListener('touchstart', () => { $('game').classList.remove('nopad'); }, { once: true });
}

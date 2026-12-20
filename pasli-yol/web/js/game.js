'use strict';
/* Paslı Yol - çekirdek: durum, ortam (gün/gece/hava), kamera, araç fiziği, kayıt */
const DAY_LEN = 720;
const IN = { steer: 0, thr: 0, brk: 0, hand: 0, mx: 0, my: 0, run: false, jump: false, fire: false, horn: false };
const K = {};
const T = { steer: 0, gas: 0, brake: 0, hand: 0, mx: 0, my: 0, run: false, fire: false, jump: false, horn: false, tilt: 0 };
let renderer = null, camera = null, sun = null, moon = null, hemi = null, sunMesh = null, moonMesh = null, stars = null, waterMesh = null, rainLines = null, snowPts = null;

const DEFAULT_SETTINGS = { lang: 'tr', quality: 1, steerMode: 'wheel', vol: 0.7, music: true, station: 1, units: 'kmh', shake: true, sens: 1 };
const G = {
  state: 'loading', foot: true, t: 0, dayT: 0.33, weather: 'clear', wTimer: 90, wInt: 0, wTarget: 0, wKind: 'rain',
  looted: new Set(), inv: { scrap: 0, food: 1, water: 1, med: 0, can: 0, kit: 0 },
  p: null, car: null, carData: null, activeCar: 'pikap',
  quest: { stage: 0 }, parts: [], drops: [],
  contract: null, offers: {}, tower: null, seed: 1,
  stats: { dist: 0, kills: 0, scrapTotal: 0, topSpeed: 0, contracts: 0, air: 0, visited: {}, night: 0, ups: 0, cars: 1 },
  ach: {}, settings: Object.assign({}, DEFAULT_SETTINGS), zombies: [], shake: 0, lightsUser: null, lastNight: false,
  cam: { yaw: 0, pitch: 0.28, off: 0, hLag: 0, mode: 0, idle: 0, dragging: false, fp: false },
  prompt: null, nearOutpost: null, saveT: 0, perf: { acc: 0, n: 0 }, started: false, loadedFromSave: false
};
let SKY = { d: 1, s: 1, nightF: 0 };

/* ---------- Renderer / Sahne ---------- */
function qualityPR(q) { const dpr = window.devicePixelRatio || 1; return q === 0 ? Math.min(dpr, 0.75) : q === 1 ? Math.min(dpr, 1.25) : Math.min(dpr, 2); }
function initRenderer() {
  const canvas = $('gl'), q = G.settings.quality;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: q >= 2, powerPreference: 'high-performance' });
  renderer.setPixelRatio(qualityPR(q));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.shadowMap.enabled = q >= 2;
  SCENE = new THREE.Scene();
  SCENE.fog = new THREE.Fog(0x8cc8f0, 30, 200);
  SCENE.background = new THREE.Color(0x8cc8f0);
  camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.15, 2200);
  hemi = new THREE.HemisphereLight(0xbcd8ff, 0x6a5a40, 0.6); SCENE.add(hemi);
  sun = new THREE.DirectionalLight(0xfff2dd, 1); sun.castShadow = q >= 2;
  sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera; sc.left = -46; sc.right = 46; sc.top = 46; sc.bottom = -46; sc.near = 1; sc.far = 300;
  sun.shadow.bias = -0.0008;
  SCENE.add(sun); SCENE.add(sun.target);
  moon = new THREE.DirectionalLight(0x7a96d8, 0); moon.position.set(-30, 80, 20); SCENE.add(moon);
  sunMesh = new THREE.Mesh(new THREE.SphereGeometry(22, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff2c0, fog: false }));
  moonMesh = new THREE.Mesh(new THREE.SphereGeometry(14, 12, 8), new THREE.MeshBasicMaterial({ color: 0xdfe6f5, fog: false }));
  SCENE.add(sunMesh, moonMesh);
  const sp = new Float32Array(600 * 3);
  for (let i = 0; i < 600; i++) {
    const u = Math.random() * TAU, v = Math.acos(Math.random() * 0.95 + 0.05), r = 1200;
    sp[i * 3] = Math.sin(v) * Math.cos(u) * r; sp[i * 3 + 1] = Math.cos(v) * r; sp[i * 3 + 2] = Math.sin(v) * Math.sin(u) * r;
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  stars.frustumCulled = false; SCENE.add(stars);
  waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), new THREE.MeshPhongMaterial({ color: 0x2c6e8e, transparent: true, opacity: 0.78, shininess: 90, specular: 0x99bbcc }));
  waterMesh.rotation.x = -Math.PI / 2; waterMesh.position.y = WATER_Y; SCENE.add(waterMesh);
  // yağış
  const RN = 500, rp = new Float32Array(RN * 6);
  for (let i = 0; i < RN; i++) { const x = (Math.random() - 0.5) * 70, y = Math.random() * 28, z = (Math.random() - 0.5) * 70; rp.set([x, y, z, x, y + 0.9, z], i * 6); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  rainLines = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xbfd2e8, transparent: true, opacity: 0.45 }));
  rainLines.frustumCulled = false; rainLines.visible = false; SCENE.add(rainLines);
  const SN = 600, snp = new Float32Array(SN * 3);
  for (let i = 0; i < SN; i++) snp.set([(Math.random() - 0.5) * 70, Math.random() * 28, (Math.random() - 0.5) * 70], i * 3);
  const sng = new THREE.BufferGeometry(); sng.setAttribute('position', new THREE.BufferAttribute(snp, 3));
  snowPts = new THREE.Points(sng, new THREE.PointsMaterial({ color: 0xffffff, size: 0.28, transparent: true, opacity: 0.9, depthWrite: false }));
  snowPts.frustumCulled = false; snowPts.visible = false; SCENE.add(snowPts);
  VIEW_R = q === 0 ? 2 : q === 1 ? 3 : 4;
  initParticles();
}
function onResize() {
  if (!renderer) return;
  renderer.setPixelRatio(qualityPR(G.settings.quality));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}

/* ---------- parçacıklar ---------- */
const PART = [];
function initParticles() {
  const geo = new THREE.IcosahedronGeometry(0.5, 0);
  for (let i = 0; i < 56; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xaaaaaa, transparent: true, opacity: 0, depthWrite: false }));
    m.visible = false; SCENE.add(m);
    PART.push({ m, life: 0, max: 1, vx: 0, vy: 0, vz: 0, s0: 1, s1: 2, op: 0.5, grav: 0 });
  }
}
let _pi = 0;
function puff(x, y, z, vx, vy, vz, life, s0, s1, hex, op, grav) {
  const p = PART[_pi]; _pi = (_pi + 1) % PART.length;
  p.m.position.set(x, y, z); p.vx = vx; p.vy = vy; p.vz = vz; p.life = life; p.max = life; p.s0 = s0; p.s1 = s1; p.op = op; p.grav = grav || 0;
  p.m.material.color.setHex(hex); p.m.visible = true; p.m.scale.setScalar(s0);
}
function updateParticles(dt) {
  for (const p of PART) {
    if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) { p.m.visible = false; continue; }
    const k = 1 - p.life / p.max;
    p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; p.vy -= p.grav * dt;
    p.m.scale.setScalar(lerp(p.s0, p.s1, k)); p.m.material.opacity = p.op * (1 - k);
  }
}

/* ---------- Gün / gece / hava ---------- */
const SKY_DAY = 0x8cc8f0, SKY_NIGHT = 0x070b16, SKY_DUSK = 0xe0884a;
function updateEnv(dt, fx, fz) {
  G.dayT = (G.dayT + dt / DAY_LEN) % 1;
  const a = G.dayT * TAU, s = -Math.cos(a);
  const d = smooth(-0.15, 0.22, s), nightF = 1 - d;
  SKY.d = d; SKY.s = s; SKY.nightF = nightF;
  // hava
  G.wTimer -= dt;
  if (G.wTimer <= 0) {
    const r = Math.random();
    G.weather = r < 0.5 ? 'clear' : r < 0.72 ? 'cloudy' : 'storm';
    G.wTimer = 70 + Math.random() * 110;
    G.wTarget = G.weather === 'clear' ? 0 : G.weather === 'cloudy' ? 0.35 : 1;
  }
  G.wInt += (G.wTarget - G.wInt) * Math.min(1, dt * 0.15);
  const bk = biomeKind(fx, fz, 0);
  G.wKind = bk === 1 ? 'dust' : bk === 2 ? 'snow' : 'rain';
  const storm = G.weather === 'storm' ? G.wInt : G.wInt * 0.3;
  // gökyüzü rengi
  let col = mixHex(SKY_NIGHT, SKY_DAY, d);
  const warm = (1 - smooth(0.05, 0.45, Math.abs(s))) * smooth(-0.3, 0.1, s + 0.15) * 0.65;
  col = mixHex(col, SKY_DUSK, clamp(warm, 0, 0.65));
  const gray = G.wKind === 'dust' ? 0xb8996a : 0x6a7078;
  col = mixHex(col, mixHex(gray, 0x101216, nightF * 0.8), clamp(storm * (G.wKind === 'dust' ? 0.85 : 0.65), 0, 0.85));
  SCENE.background.setHex(col); SCENE.fog.color.setHex(col);
  const vr = VIEW_R * CHUNK - 26;
  let fnear = lerp(40, 8, storm * (G.wKind === 'dust' ? 1 : 0.5)), ffar = lerp(vr, G.wKind === 'dust' ? 75 : 130, storm);
  fnear = lerp(fnear, 10, nightF * 0.5); ffar = lerp(ffar, Math.min(ffar, 190), nightF * 0.5);
  SCENE.fog.near = fnear; SCENE.fog.far = Math.max(ffar, 50);
  // ışıklar
  hemi.intensity = lerp(0.2, 0.68, d) * (1 - 0.3 * storm);
  hemi.color.setHex(mixHex(0x4a5a90, 0xbcd8ff, d)); hemi.groundColor.setHex(mixHex(0x1a1a22, 0x6a5a40, d));
  const sd = { x: Math.sin(a) * 0.9, y: Math.max(s, 0.1), z: 0.4 };
  const sl = Math.hypot(sd.x, sd.y, sd.z);
  sun.position.set(fx + sd.x / sl * 120, sd.y / sl * 120, fz + sd.z / sl * 120); sun.target.position.set(fx, 0, fz);
  sun.intensity = d * 1.0 * (1 - 0.5 * storm);
  sun.color.setHex(mixHex(0xfff2dd, 0xff9a5a, clamp(warm * 1.4, 0, 1)));
  moon.intensity = (1 - d) * 0.32; moon.position.set(fx - 40, 90, fz + 30); moon.target.position.set(fx, 0, fz);
  sunMesh.position.set(camera.position.x + sd.x / sl * 1000, s * 1000 * 0.95, camera.position.z + sd.z / sl * 1000);
  sunMesh.visible = s > -0.1 && storm < 0.7;
  moonMesh.position.set(camera.position.x - sd.x / sl * 1000, -s * 1000 * 0.95, camera.position.z - sd.z / sl * 1000);
  moonMesh.visible = s < 0.1 && storm < 0.6;
  stars.material.opacity = clamp(nightF * 1.4 - 0.2 - storm * 0.8, 0, 1); stars.position.set(camera.position.x, 0, camera.position.z);
  waterMesh.position.x = camera.position.x; waterMesh.position.z = camera.position.z;
  waterMesh.material.color.setHex(mixHex(0x10283a, 0x2c6e8e, d));
  // gece / gündüz farları
  const nightNow = nightF > 0.55;
  if (nightNow !== G.lastNight) { G.lastNight = nightNow; G.lightsUser = null; }
  // yağış
  const showRain = G.wKind === 'rain' && G.wInt > 0.25 && G.weather !== 'clear', showSnow = (G.wKind === 'snow' || G.wKind === 'dust') && G.wInt > 0.25 && G.weather !== 'clear';
  rainLines.visible = showRain; snowPts.visible = showSnow;
  rainLines.position.set(camera.position.x, camera.position.y - 8, camera.position.z);
  snowPts.position.copy(rainLines.position);
  if (showRain) {
    rainLines.material.opacity = 0.2 + 0.35 * G.wInt;
    const arr = rainLines.geometry.attributes.position.array;
    for (let i = 0; i < arr.length; i += 6) {
      let y = arr[i + 1] - 30 * dt;
      if (y < -2) { y += 30; arr[i] = (Math.random() - 0.5) * 70; arr[i + 2] = (Math.random() - 0.5) * 70; }
      arr[i + 1] = y; arr[i + 4] = y + 0.9; arr[i + 3] = arr[i]; arr[i + 5] = arr[i + 2];
    }
    rainLines.geometry.attributes.position.needsUpdate = true;
  }
  if (showSnow) {
    const dust = G.wKind === 'dust';
    snowPts.material.color.setHex(dust ? 0xcaa878 : 0xffffff); snowPts.material.size = dust ? 0.5 : 0.28;
    const arr = snowPts.geometry.attributes.position.array;
    for (let i = 0; i < arr.length; i += 3) {
      if (dust) { arr[i] += 22 * dt; arr[i + 1] -= 0.6 * dt; } else { arr[i] += Math.sin(G.t + i) * 0.4 * dt; arr[i + 1] -= 3 * dt; arr[i + 2] += Math.cos(G.t * 0.7 + i) * 0.4 * dt; }
      if (arr[i + 1] < -2) arr[i + 1] += 30;
      if (arr[i] > 35) arr[i] -= 70;
      if (arr[i] < -35) arr[i] += 70;
    }
    snowPts.geometry.attributes.position.needsUpdate = true;
  }
  $('night').style.opacity = (nightF * 0.18).toFixed(3);
}
function clockText() { const h = (G.dayT * 24) % 24, hh = Math.floor(h), mm = Math.floor((h - hh) * 60); return pad2(hh) + ':' + pad2(mm); }
function weatherText() {
  if (G.weather === 'clear' || G.wInt < 0.2) return G.weather === 'cloudy' ? L('Bulutlu', 'Cloudy') : L('Açık', 'Clear');
  return G.wKind === 'dust' ? L('Toz fırtınası', 'Dust storm') : G.wKind === 'snow' ? L('Kar', 'Snow') : L('Yağmur', 'Rain');
}

/* ---------- Araç ---------- */
function spawnCar(id, x, z, h) {
  if (G.car && G.car.model) { SCENE.remove(G.car.model.group); }
  const d = CAR_DEFS[id], cd = G.carData[id], st = carStats(id);
  const model = buildCarModel(d, cd.paint);
  SCENE.add(model.group);
  const y = terrainH(x, z);
  G.car = { id, def: d, st, x, y, z, h, pitch: 0, roll: 0, bodyP: 0, bodyR: 0, vx: 0, vz: 0, vy: 0, vf: 0, steer: 0, fuel: Math.min(cd.fuel, st.tank), hp: Math.min(cd.hp, st.maxHp),
    lastG: y, air: false, airT: 0, rpm: 0, model, engine: false, smokeT: 0, dustT: 0, lightsOn: false, impactCd: 0, brakeOn: false, slip: 0, surf: 'grass', maxAir: 0 };
  G.activeCar = id;
  applyPaint(); applyPartsVisual(model, cd.parts);
}
function applyPaint() { const c = G.car; if (c) c.model.paintMat.color.set(G.carData[c.id].paint); }
function carCanRun() { const c = G.car; return c && c.fuel > 0 && c.hp > 0 && !carNeedsParts(); }
function carSpeedKmh() { return Math.abs(G.car.vf) * 3.6; }

function updateCar(dt) {
  const c = G.car, st = c.st, d = c.def, drv = !G.foot && G.state === 'play';
  const canRun = carCanRun();
  let thr = drv && canRun ? IN.thr : 0, brk = drv ? IN.brk : 0, hand = drv ? IN.hand : 1;
  // hız bileşenleri
  let fx = Math.sin(c.h), fz = Math.cos(c.h), lx = Math.cos(c.h), lz = -Math.sin(c.h);
  c.vf = c.vx * fx + c.vz * fz;
  let vl = c.vx * lx + c.vz * lz;
  const sf = surfaceAt(c.x, c.z);
  const wet = G.weather === 'storm' && G.wKind === 'rain' ? G.wInt : 0;
  const gripK = sf.grip * (1 - 0.22 * wet) * (1 + st.offroad * (sf.kind === 'road' ? 0 : 0.5));
  c.surf = sf.kind;
  const maxSp = st.top * (sf.kind === 'sand' ? 0.94 : sf.kind === 'mud' || sf.kind === 'water' ? 0.7 : 1);
  const hpr = c.hp / st.maxHp, pf = hpr > 0.4 ? 1 : 0.55 + 0.45 * (hpr / 0.4);
  c.engine = drv && canRun;
  c.steer += (IN.steer - c.steer) * Math.min(1, dt * (Math.abs(IN.steer) < 0.02 ? 9 : 7));
  if (!drv) c.steer *= 0.9;
  // tekerlek yüksekliği örnekleri
  const hwb = d.wb / 2, hwid = d.hw;
  const pts = [[hwid, hwb], [-hwid, hwb], [hwid, -hwb], [-hwid, -hwb]], gs = [];
  for (const q of pts) gs.push(terrainH(c.x + lx * q[0] + fx * q[1], c.z + lz * q[0] + fz * q[1]));
  const avgG = (gs[0] + gs[1] + gs[2] + gs[3]) / 4, gF = (gs[0] + gs[1]) / 2, gR = (gs[2] + gs[3]) / 2, gLt = (gs[0] + gs[2]) / 2, gRt = (gs[1] + gs[3]) / 2;
  // ivme
  let a = 0;
  if (!c.air) {
    if (thr > 0) a += thr * st.power * pf * (1 - Math.pow(clamp(c.vf, 0, 999) / maxSp, 2));
    if (brk > 0) {
      if (c.vf > 0.8) a -= brk * d.brake;
      else if (canRun) a -= brk * st.power * 0.5 * pf * (1 - Math.pow(clamp(-c.vf, 0, 99) / (maxSp * 0.3), 2));
    }
    if (hand > 0 && Math.abs(c.vf) > 0.4) a -= Math.sign(c.vf) * hand * 10;
    a -= c.vf * (0.12 + sf.rr * 0.5 * (1 - st.offroad));
    a -= 9.8 * clamp((gF - gR) / d.wb, -0.6, 0.6) * 0.85;
    if (c.vf > maxSp * 1.2) a -= (c.vf - maxSp * 1.2) * 3;
  }
  a -= c.vf * Math.abs(c.vf) * 0.0022;
  let nvf = c.vf + a * dt;
  if (hand > 0 && Math.abs(nvf) < 0.5 && thr === 0) nvf = 0;
  if (!drv && Math.abs(nvf) < 0.4) nvf = 0;
  // yanal tutuş
  const g = st.grip * gripK * (hand > 0 && drv ? 0.22 : 1) * (c.air ? 0.02 : 1);
  c.slip = Math.abs(vl);
  vl *= Math.exp(-g * dt);
  // yön
  const spN = clamp(Math.abs(nvf) / maxSp, 0, 1);
  const ang = c.steer * (0.62 - 0.38 * spN);
  let yaw = nvf * Math.tan(ang) / d.wb;
  if (hand > 0 && drv) yaw *= 1.5;
  yaw = clamp(yaw, -2.4, 2.4);
  if (c.air) yaw *= 0.15;
  c.h -= yaw * dt;
  fx = Math.sin(c.h); fz = Math.cos(c.h); lx = Math.cos(c.h); lz = -Math.sin(c.h);
  c.vx = fx * nvf + lx * vl; c.vz = fz * nvf + lz * vl;
  c.vf = nvf;
  c.x += c.vx * dt; c.z += c.vz * dt;
  // çarpışmalar
  c.impactCd -= dt;
  let impact = 0;
  const cr = d.hw + 0.2, offs = [d.hl - 0.7, 0, -(d.hl - 0.7)];
  for (const off of offs) {
    let px = c.x + fx * off, pz = c.z + fz * off;
    eachCollider(px, pz, 3, col => {
      const dx = px - col.x, dz = pz - col.z, dist = Math.sqrt(dx * dx + dz * dz), min = col.r + cr;
      if (dist < min && dist > 0.001) {
        const nx = dx / dist, nz = dz / dist, pen = min - dist;
        c.x += nx * pen; c.z += nz * pen; px += nx * pen; pz += nz * pen;
        const vn = c.vx * nx + c.vz * nz;
        if (vn < 0) { const e = col.k === 0 ? 0.1 : 0.25; c.vx -= (1 + e) * vn * nx; c.vz -= (1 + e) * vn * nz; impact = Math.max(impact, -vn); }
      }
    });
  }
  if (impact > 0) {
    c.vf = c.vx * fx + c.vz * fz;
    if (impact > 2.5 && c.impactCd <= 0) {
      c.impactCd = 0.35;
      const dmg = (impact - 2.5) * 1.6 / (0.55 + 0.45 * d.mass) * st.dmgMul;
      damageCar(dmg);
      SFX.crash(clamp(impact / 14, 0.1, 1));
      G.shake = Math.max(G.shake, clamp(impact / 12, 0.1, 0.9));
      for (let i = 0; i < 4; i++) puff(c.x + fx * d.hl * Math.sign(c.vf || 1), c.y + 0.8, c.z + fz * d.hl * Math.sign(c.vf || 1), (Math.random() - 0.5) * 5, 2 + Math.random() * 3, (Math.random() - 0.5) * 5, 0.5, 0.15, 0.3, 0xffd36a, 0.9, 9);
      if (impact > 13 && !G.foot) { hurtPlayer((impact - 13) * 1.4); }
      if (impact > 7 && Math.random() < 0.3) shedPart();
    }
  }
  // dikey
  const gv = clamp((avgG - c.lastG) / Math.max(dt, 0.001), -30, 30); c.lastG = avgG;
  c.vy -= 24 * dt; c.y += c.vy * dt;
  if (c.y <= avgG) {
    const rel = c.vy - gv;
    if (c.air && c.airT > 0.3 && rel < -7) {
      const n = clamp((-rel - 7) / 14, 0.05, 1);
      damageCar((-rel - 7) * 1.0 * st.dmgMul / (0.6 + 0.4 * d.mass));
      SFX.land(n); G.shake = Math.max(G.shake, n * 0.8);
      for (let i = 0; i < 5; i++) puff(c.x + (Math.random() - 0.5) * 3, c.y + 0.2, c.z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 4, 1 + Math.random() * 2, (Math.random() - 0.5) * 4, 0.7, 0.4, 1.4, 0xb9a98a, 0.6, 0);
    }
    if (c.air && c.airT > 0.6) { G.stats.air = Math.max(G.stats.air, c.airT); }
    c.y = avgG; c.vy = Math.max(gv, -8); c.air = false; c.airT = 0;
  } else if (c.y > avgG + 0.18) { c.air = true; c.airT += dt; } else { c.air = false; c.airT = 0; }
  // eğim
  if (!c.air) {
    const pT = -Math.atan2(gF - gR, d.wb), rT = Math.atan2(gLt - gRt, 2 * d.hw), k = Math.min(1, dt * 8);
    c.pitch += (pT - c.pitch) * k; c.roll += (rT - c.roll) * k;
  }
  c.bodyP += ((-a * 0.012) - c.bodyP) * Math.min(1, dt * 6);
  c.bodyR += ((-yaw * Math.abs(c.vf) * 0.011) - c.bodyR) * Math.min(1, dt * 6);
  // yakıt
  if (c.engine) {
    c.fuel -= (0.004 + thr * 0.024 * (0.5 + Math.abs(c.vf) / maxSp)) * st.fuelK * dt;
    if (c.fuel <= 0) { c.fuel = 0; toast(L('Yakıt bitti!', 'Out of fuel!'), 'bad'); }
  }
  // su
  if (sf.kind === 'water' && Math.abs(c.vf) > 1) damageCar(dt * 2.5);
  // dönme
  c.rpm += ((canRun && drv ? clamp(0.18 + Math.abs(c.vf) / maxSp * 0.75 + thr * 0.12, 0, 1) : 0) - c.rpm) * Math.min(1, dt * 5);
  // istatistik
  if (drv) {
    G.stats.dist += Math.abs(c.vf) * dt;
    G.stats.topSpeed = Math.max(G.stats.topSpeed, Math.abs(c.vf) * 3.6);
    if (SKY.nightF > 0.55 && Math.abs(c.vf) > 3) G.stats.night += dt;
  }
  c.brakeOn = brk > 0 && c.vf > 0.5;
  // görsel
  const m = c.model, hb = c.air ? 0 : Math.sin(G.t * 40) * 0.0 * Math.abs(c.vf);
  m.group.position.set(c.x, c.y + hb, c.z);
  m.group.rotation.set(c.pitch + c.bodyP, c.h, c.roll + c.bodyR);
  for (const w of m.wheels) { w.spin.rotation.x += c.vf * dt / d.wr; if (w.front) w.pivot.rotation.y = -ang; }
  // farlar
  const nightF = SKY.nightF;
  const wantL = G.lightsUser !== null ? G.lightsUser : nightF > 0.35 || (G.weather === 'storm' && G.wInt > 0.6);
  c.lightsOn = wantL && (c.hp > 0) && (!carNeedsParts());
  for (let i = 0; i < m.spots.length; i++) {
    const s = m.spots[i], tier = i === 0 ? st.lightL : st.lightR, li = c.lightsOn && tier ? (0.9 + 0.3 * tier) * (0.8 + 0.2 * st.batM) : 0;
    s.intensity += (li - s.intensity) * Math.min(1, dt * 10); s.distance = 38 + 9 * tier;
  }
  // direksiyon ve göstergeler
  if (m.wheelRot) {
    m.wheelRot.rotation.z = -c.steer * 2.2;
    m.needles.speed.rotation.z = 2.356 - clamp(Math.abs(c.vf) / d.top, 0, 1.05) * 4.712;
    m.needles.fuel.rotation.z = 0.9 - clamp(c.fuel / st.tank, 0, 1) * 1.8 + (Math.random() - 0.5) * 0.01;
  }
  m.headMat.color.setHex(c.lightsOn && (st.lightL || st.lightR) ? 0xfff4c8 : 0xcfc6a8);
  m.tailMat.color.setHex(c.brakeOn || (c.vf < -0.5 && drv) ? 0xff3a2a : c.lightsOn ? 0xb02020 : 0x701010);
  // hasar tonu
  const dm = 1 - hpr;
  m.paintMat.emissive.setHex(0x000000);
  // duman ve toz
  c.smokeT -= dt;
  if (hpr < 0.35 && c.smokeT <= 0) { c.smokeT = hpr < 0.15 ? 0.07 : 0.15; puff(c.x + fx * (d.hl - 0.6), c.y + 1.2, c.z + fz * (d.hl - 0.6), (Math.random() - 0.5), 1.8 + Math.random(), (Math.random() - 0.5), 1.1, 0.3, 1.5, hpr < 0.15 ? 0x222222 : 0x777777, 0.55, 0); }
  c.dustT -= dt;
  if (!c.air && Math.abs(c.vf) > 5 && c.dustT <= 0 && (sf.kind !== 'road' || c.slip > 3)) {
    c.dustT = 0.06;
    const hex = sf.kind === 'sand' ? 0xc8b088 : sf.kind === 'snow' ? 0xf0f4f8 : sf.kind === 'mud' ? 0x6a5a40 : sf.kind === 'road' ? 0x999999 : 0x8a8a6a;
    puff(c.x - fx * (d.hl - 0.4) + lx * (Math.random() - 0.5) * 2, c.y + 0.3, c.z - fz * (d.hl - 0.4) + lz * (Math.random() - 0.5) * 2, -c.vx * 0.1, 0.8, -c.vz * 0.1, 0.9, 0.5, 1.8, hex, 0.45, 0);
  }
  // park halinde zombi hasarı vs. entities.js içinde
  if (c.fuel <= 0 && !c.engine) { /* boş */ }
}
function damageCar(dmg) {
  const c = G.car; if (!c || dmg <= 0) return;
  const was = c.hp;
  c.hp = Math.max(0, c.hp - dmg);
  if (was > 0 && c.hp <= 0) { toast(L('Araç bozuldu! Tamir kiti ya da garaj gerek.', 'Car broke down! Needs a repair kit or garage.'), 'bad'); SFX.crash(1); }
  else if (was / c.st.maxHp > 0.25 && c.hp / c.st.maxHp <= 0.25) toast(L('Araç ağır hasarlı!', 'Car heavily damaged!'), 'bad');
}

/* ---------- Kamera ---------- */
function updateCamera(dt, menu) {
  const cam = G.cam;
  if (menu) {
    const a = G.t * 0.12, cxp = -34, czp = 30;
    camera.position.set(cxp + Math.cos(a) * 36, terrainH(cxp, czp) + 11, czp + Math.sin(a) * 36);
    camera.lookAt(cxp, terrainH(cxp, czp) + 3, czp);
    camera.fov = 60; camera.updateProjectionMatrix();
    return;
  }
  let tx, ty, tz, fov = 62;
  if (!G.foot) {
    const c = G.car, d = c.def, spN = clamp(Math.abs(c.vf) / c.st.top, 0, 1);
    cam.hLag += angDiff(cam.hLag, c.h) * Math.min(1, dt * 4.5);
    if (!cam.dragging) { cam.idle += dt; if (cam.idle > 1.2) cam.off += (0 - cam.off) * Math.min(1, dt * 2.5); }
    const yaw = cam.hLag + cam.off;
    if (cam.mode === 1) {
      const g = c.model.group, e = c.model.eye;
      g.updateMatrixWorld(true);
      if (!cam.dragging && cam.idle > 1.2) cam.pitch += (0.28 - cam.pitch) * Math.min(1, dt * 2.5);
      const yo = clamp(cam.off, -2.0, 2.0), up = clamp((cam.pitch - 0.28) * 0.9, -0.5, 0.6);
      const eye = g.localToWorld(new THREE.Vector3(e[0], e[1], e[2]));
      const tgt = g.localToWorld(new THREE.Vector3(e[0] + Math.sin(yo) * Math.cos(up) * 10, e[1] + Math.sin(up) * 10, e[2] + Math.cos(yo) * Math.cos(up) * 10));
      camera.position.copy(eye); camera.lookAt(tgt); c.model.glassMat.opacity = 0.07;
      fov = 76 + spN * 8;
    } else {
      c.model.glassMat.opacity = 0.4;
      const dist = (6.8 + spN * 1.6) * d.cam, hgt = (2.5 + spN * 0.4) * (0.85 + 0.15 * d.cam) + cam.pitch * 2.5;
      let cx = c.x - Math.sin(yaw) * dist, cz = c.z - Math.cos(yaw) * dist, cy = c.y + hgt;
      cy = Math.max(cy, terrainH(cx, cz) + 1.0);
      camera.position.set(cx, cy, cz);
      camera.lookAt(c.x + Math.sin(c.h) * 3.2, c.y + 1.3 * d.cam, c.z + Math.cos(c.h) * 3.2);
      fov = 62 + spN * 15;
    }
  } else {
    const p = G.p;
    if (!cam.dragging) cam.idle += dt;
    if (cam.fp) {
      camera.position.set(p.x, p.y + 1.62, p.z);
      camera.lookAt(p.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * 10, p.y + 1.62 - Math.sin(cam.pitch) * 10 + 0, p.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * 10);
      fov = 72;
    } else {
      const dist = 4.4, cp = clamp(cam.pitch, -0.35, 1.15);
      let cx = p.x - Math.sin(cam.yaw) * Math.cos(cp) * dist, cz = p.z - Math.cos(cam.yaw) * Math.cos(cp) * dist, cy = p.y + 1.55 + Math.sin(cp) * dist;
      cy = Math.max(cy, terrainH(cx, cz) + 0.6);
      camera.position.set(cx, cy, cz);
      camera.lookAt(p.x, p.y + 1.45, p.z);
    }
  }
  if (G.settings.shake && G.shake > 0.01) {
    const s = G.shake * 0.35;
    camera.position.x += (Math.random() - 0.5) * s; camera.position.y += (Math.random() - 0.5) * s; camera.position.z += (Math.random() - 0.5) * s;
  }
  G.shake *= Math.exp(-dt * 6);
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); }
}

/* ---------- Kayıt ---------- */
function collectSave() {
  const c = G.car, p = G.p;
  G.carData[c.id].fuel = c.fuel; G.carData[c.id].hp = c.hp;
  return {
    v: 2, settings: G.settings, inv: G.inv, parts: G.parts, drops: G.drops, carData: G.carData, activeCar: c.id, quest: G.quest, contract: G.contract ? Object.assign({}, G.contract) : null,
    stats: G.stats, ach: G.ach, looted: Array.from(G.looted), dayT: G.dayT,
    p: { x: p.x, z: p.z, yaw: p.yaw, hp: p.hp, hunger: p.hunger, thirst: p.thirst, ammo: p.ammo },
    car: { x: c.x, z: c.z, h: c.h }, foot: G.foot, offers: G.offers
  };
}
function saveGame() { if (!G.started || !G.car) return false; return writeSave(collectSave()); }

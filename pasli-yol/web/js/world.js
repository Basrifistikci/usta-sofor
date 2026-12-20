'use strict';
/* Paslı Yol - dünya: yollar, arazi, biyomlar, parçalı yükleme, karakollar, ganimet */
const CHUNK = 64, SEG = 32, WATER_Y = -7;
let SCENE = null;
let VIEW_R = 3;

/* ---------- Yollar ---------- */
function roadF(z) { return 140 * Math.sin(z / 520) + 55 * Math.sin(z / 190); }
function roadFd(z) { return 140 / 520 * Math.cos(z / 520) + 55 / 190 * Math.cos(z / 190); }
function roadG(x) { return 120 * Math.sin(x / 480) + 50 * Math.sin(x / 170); }
function roadGd(x) { return 120 / 480 * Math.cos(x / 480) + 50 / 170 * Math.cos(x / 170); }
function d1(x, z) { const f = roadFd(z); return Math.abs(x - roadF(z)) / Math.sqrt(1 + f * f); }
function d2(x, z) { const g = roadGd(x); return Math.abs(z - roadG(x)) / Math.sqrt(1 + g * g); }
function roadDist(x, z) { return Math.min(d1(x, z), d2(x, z)); }

/* ---------- Arazi yüksekliği ---------- */
function lowH(x, z) {
  const c = fbm(x / 900, z / 900, 3, 11) * 30;
  const m = Math.max(0, fbm(x / 2200 + 5, z / 2200 - 3, 2, 31) - 0.12);
  return c + m * m * 130;
}
function baseH(x, z) { return lowH(x, z) + fbm(x / 160, z / 160, 3, 23) * 5 + fbm(x / 40, z / 40, 2, 57) * 0.8; }
const OUTPOSTS = [];
function terrainH0(x, z) {
  let h = baseH(x, z);
  const a = d1(x, z), b = d2(x, z);
  const w1 = 1 - smooth(5.5, 26, a), w2 = 1 - smooth(5.5, 26, b);
  const w = Math.max(w1, w2);
  if (w > 0.001) {
    const h1 = Math.max(lowH(roadF(z), z), -2), h2 = Math.max(lowH(x, roadG(x)), -2);
    const rh = (w1 * h1 + w2 * h2) / (w1 + w2);
    h = lerp(h, rh, w);
  }
  return h;
}
function terrainH(x, z) {
  let h = terrainH0(x, z);
  for (let i = 0; i < OUTPOSTS.length; i++) {
    const o = OUTPOSTS[i];
    const dx = x - o.x, dz = z - o.z;
    if (dx * dx + dz * dz < 5600) h = lerp(h, o.y, 1 - smooth(26, 72, Math.sqrt(dx * dx + dz * dz)));
  }
  return h;
}
function forestD(x, z) { return fbm(x / 260 + 3, z / 260 - 7, 2, 77); }
function biomeB(x, z, h) {
  const r = Math.hypot(x, z);
  let b = fbm(x / 1300 + 9, z / 1300 + 4, 2, 41) * 1.6;
  b *= clamp(r / 700, 0.1, 1);
  b += clamp((h - 30) / 140, 0, 0.6);
  return b;
}
/* 0 çim, 1 çöl, 2 kar */
function biomeKind(x, z, h) { const b = biomeB(x, z, h); return b > 0.46 ? 2 : b < -0.3 ? 1 : 0; }

const SURF = {
  road: { grip: 1.0, rr: 0.0 }, grass: { grip: 0.86, rr: 0.35 }, sand: { grip: 0.72, rr: 0.8 },
  snow: { grip: 0.42, rr: 0.5 }, mud: { grip: 0.55, rr: 1.0 }, water: { grip: 0.35, rr: 2.4 }
};
const _surf = { kind: 'grass', grip: 0.86, rr: 0.35, h: 0, rw: 0 };
function surfaceAt(x, z) {
  const h = terrainH(x, z);
  const a = roadDist(x, z);
  const rw = 1 - smooth(4.6, 5.8, a);
  let k = 'grass';
  if (h < WATER_Y) k = 'water';
  else if (h < WATER_Y + 1.2) k = 'mud';
  else { const bk = biomeKind(x, z, h); k = bk === 1 ? 'sand' : bk === 2 ? 'snow' : 'grass'; }
  const s = SURF[k], r = SURF.road;
  _surf.kind = rw > 0.6 ? 'road' : k;
  _surf.grip = lerp(s.grip, r.grip, rw);
  _surf.rr = lerp(s.rr, r.rr, rw);
  _surf.h = h; _surf.rw = rw;
  return _surf;
}

function terrainColor(x, z, h, slope, o) {
  const b = biomeB(x, z, h), fd = forestD(x, z);
  const nv = fbm(x / 7, z / 7, 2, 5) * 0.07 + fbm(x / 45, z / 45, 2, 6) * 0.06;
  const forest = smooth(-0.05, 0.15, fd);
  let r = lerp(0.36, 0.2, forest), g = lerp(0.45, 0.33, forest), bl = lerp(0.2, 0.13, forest);
  const dry = smooth(-0.2, 0.3, fbm(x / 120, z / 120, 2, 88)) * 0.5;
  r = lerp(r, 0.5, dry); g = lerp(g, 0.46, dry); bl = lerp(bl, 0.24, dry);
  const dw = smooth(-0.2, -0.38, b);
  r = lerp(r, 0.82, dw); g = lerp(g, 0.66, dw); bl = lerp(bl, 0.4, dw);
  const sw = smooth(0.36, 0.52, b);
  r = lerp(r, 0.92, sw); g = lerp(g, 0.94, sw); bl = lerp(bl, 0.98, sw);
  const rk = smooth(0.55, 0.95, slope);
  const rc = sw > 0.5 ? 0.6 : dw > 0.5 ? 0.62 : 0.42;
  r = lerp(r, rc, rk); g = lerp(g, rc * 0.94, rk); bl = lerp(bl, rc * 0.88, rk);
  const sh = smooth(WATER_Y + 2.2, WATER_Y + 0.3, h);
  r = lerp(r, 0.5, sh); g = lerp(g, 0.45, sh); bl = lerp(bl, 0.34, sh);
  const a = roadDist(x, z);
  const rw = 1 - smooth(4.6, 5.8, a);
  const shoulder = (1 - smooth(5.5, 11, a)) * (1 - rw);
  r = lerp(r, 0.52, shoulder * 0.55); g = lerp(g, 0.45, shoulder * 0.55); bl = lerp(bl, 0.35, shoulder * 0.55);
  const edge = smooth(3.7, 4.4, a) * rw;
  const ar = lerp(0.19, 0.46, edge);
  r = lerp(r, ar, rw); g = lerp(g, ar, rw); bl = lerp(bl, ar + 0.015, rw);
  const k = 1 - rw * 0.75;
  o[0] = clamp(r + nv * k, 0, 1); o[1] = clamp(g + nv * k, 0, 1); o[2] = clamp(bl + nv * k, 0, 1);
}

/* ---------- Karakollar ---------- */
const OUTPOST_NAMES = ['Kül Kampı', 'Kuru Kuyu', 'Rüzgar Durağı', 'Pas Limanı', 'Tozlu Kavşak', 'Son Yakıt', 'Kızıl Mesa', 'Kurt Geçidi',
  'Soğuk Nokta', 'Demir Köprü', 'Çakıl Durağı', 'Yalnız Çınar', 'Kemik Tepe', 'Kara Vadi', 'Bakır Kasaba', 'Sessiz İstasyon', 'Yıldız Kampı',
  'Boz Tepe', 'Bozkır Postası', 'Kül Pazarı', 'Gri Liman', 'Sis Karakolu', 'Ay Kapısı', 'Kuzgun Tüneli', 'Altın Yol'];
function initOutposts() {
  OUTPOSTS.length = 0;
  let ni = 0;
  const okSpot = (x, z) => {
    const h = terrainH0(x, z); if (h < WATER_Y + 4) return false;
    for (let a = 0; a < 8; a++) { const px = x + Math.cos(a * 0.785) * 40, pz = z + Math.sin(a * 0.785) * 40; if (Math.abs(terrainH0(px, pz) - h) > 12) return false; }
    return true;
  };
  const add = (x, z, camp) => OUTPOSTS.push({ id: OUTPOSTS.length, x, z, y: 0, name: OUTPOST_NAMES[ni++ % OUTPOST_NAMES.length], camp: !!camp, r: 19 });
  add(-34, 30, true);
  const ks = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6];
  for (const k of ks) {
    let z0 = k * 1050 + (hash2(k, 1, 7) - 0.5) * 300, side = hash2(k, 2, 7) < 0.5 ? -1 : 1, px = 0, pz = 0;
    for (let t = 0; t < 40; t++) {
      const z = z0 + (t % 2 ? 1 : -1) * Math.ceil(t / 2) * 45, fd = roadFd(z), nx = 1 / Math.sqrt(1 + fd * fd), nz = -fd * nx;
      px = roadF(z) + nx * side * 26; pz = z + nz * side * 26;
      if (okSpot(px, pz)) break;
    }
    add(px, pz);
  }
  for (const k of ks) {
    let x0 = k * 1200 + (hash2(k, 3, 9) - 0.5) * 300, side = hash2(k, 4, 9) < 0.5 ? -1 : 1, px = 0, pz = 0;
    for (let t = 0; t < 40; t++) {
      const x = x0 + (t % 2 ? 1 : -1) * Math.ceil(t / 2) * 45, gd = roadGd(x), n = 1 / Math.sqrt(1 + gd * gd);
      px = x - gd * n * side * 26; pz = roadG(x) + n * side * 26;
      if (okSpot(px, pz)) break;
    }
    add(px, pz);
  }
  for (const o of OUTPOSTS) o.y = terrainH0(o.x, o.z);
}
function nearOutpost(x, z, r) {
  for (const o of OUTPOSTS) { if (Math.abs(o.x - x) < r && Math.abs(o.z - z) < r && Math.hypot(o.x - x, o.z - z) < r) return o; }
  return null;
}

/* ---------- Görev enkazları (başlangıç parçaları) ---------- */
const MISSION_WRECKS = [], ABANDONED = [];
function initMissionWrecks() {
  MISSION_WRECKS.length = 0;
  const items = [[{ t: 'eng', q: 1 }], [{ t: 'bat', q: 1 }], [{ t: 'pump', q: 1 }], [{ t: 'tire', q: 1 }, { t: 'tire', q: 1 }, { t: 'tire', q: 1 }, { t: 'tire', q: 1 }]];
  const angs = [0.35, 1.95, 3.55, 5.0], rads = [88, 112, 96, 124];
  for (let i = 0; i < 4; i++) {
    let r = rads[i], x = 0, z = 0;
    for (let t = 0; t < 12; t++) {
      x = Math.cos(angs[i]) * r; z = Math.sin(angs[i]) * r;
      if (terrainH(x, z) > WATER_Y + 2 && roadDist(x, z) > 11 && !nearOutpost(x, z, 40)) break;
      r += 9;
    }
    MISSION_WRECKS.push({ id: 'mw' + i, items: items[i], x, z });
  }
}
/* Terk edilmiş araçlar: yolun kenarında, uzaklaştıkça daha nadir */
function initAbandoned() {
  ABANDONED.length = 0;
  const spec = [['cip', 1300, 2.1], ['kupe', 2500, 4.4], ['zirh', 3700, 0.9]];
  for (const [car, R, a0] of spec) {
    let best = null;
    for (let t = 0; t < 400 && !best; t++) {
      const a = a0 + (t % 40 - 20) * 0.03 + Math.floor(t / 40) * 0.2, r = R + Math.floor(t / 40) * 60 * (t % 2 ? 1 : -1);
      const x = Math.cos(a) * r, z = Math.sin(a) * r, h = terrainH(x, z), rd = roadDist(x, z);
      if (h > WATER_Y + 2 && h < 40 && rd > 14 && rd < 45 && !nearOutpost(x, z, 60)) best = { x, z };
    }
    if (!best) { best = { x: Math.cos(a0) * R, z: Math.sin(a0) * R }; }
    ABANDONED.push({ id: 'ab_' + car, car, x: best.x, z: best.z, ang: a0 * 1.7 });
  }
}

/* ---------- Birleştirilmiş geometri üretici ---------- */
let TPL = null, DECOR_MAT = null, GLOW_MAT = null, CRATE_GEO = null, CRATE_MAT = null, MARK_GEO = null, MARK_MAT = null, BEACON_GEO = null, BEACON_MAT = null;
function initTpl() {
  if (TPL) return;
  const ni = g => { const n = g.index ? g.toNonIndexed() : g; return n.attributes.position.array; };
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 8, 1); cyl.translate(0, 0.5, 0);
  const cone = new THREE.ConeGeometry(1, 1, 7, 1); cone.translate(0, 0.5, 0);
  TPL = { box: ni(new THREE.BoxGeometry(1, 1, 1)), cyl: ni(cyl), cone: ni(cone), ico: ni(new THREE.IcosahedronGeometry(1, 0)) };
  DECOR_MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
  GLOW_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });
  CRATE_GEO = new THREE.BoxGeometry(1, 0.75, 1);
  CRATE_MAT = new THREE.MeshLambertMaterial({ color: 0x8a6a3a });
  MARK_GEO = new THREE.OctahedronGeometry(0.3);
  MARK_MAT = new THREE.MeshBasicMaterial({ color: 0xffc04d });
  BEACON_GEO = new THREE.CylinderGeometry(0.5, 0.5, 70, 8, 1, true);
  BEACON_MAT = new THREE.MeshBasicMaterial({ color: 0x5ff0ff, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, fog: false });
}
class GB {
  constructor() { this.pos = []; this.col = []; }
  addTpl(t, x, y, z, sx, sy, sz, ry, c) {
    const cs = Math.cos(ry), sn = Math.sin(ry), r = c[0], g = c[1], b = c[2];
    for (let i = 0; i < t.length; i += 3) {
      const vx = t[i] * sx, vy = t[i + 1] * sy, vz = t[i + 2] * sz;
      this.pos.push(vx * cs + vz * sn + x, vy + y, -vx * sn + vz * cs + z);
      this.col.push(r, g, b);
    }
  }
  box(x, y, z, w, h, d, hex, ry) { this.addTpl(TPL.box, x, y, z, w, h, d, ry || 0, hexRGB(hex)); }
  cyl(x, y, z, rad, h, hex) { this.addTpl(TPL.cyl, x, y, z, rad, h, rad, 0, hexRGB(hex)); }
  cone(x, y, z, rad, h, hex) { this.addTpl(TPL.cone, x, y, z, rad, h, rad, 0, hexRGB(hex)); }
  ico(x, y, z, rx, ry, rz, hex, rot) { this.addTpl(TPL.ico, x, y, z, rx, ry, rz, rot || 0, hexRGB(hex)); }
  empty() { return this.pos.length === 0; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3));
    g.computeVertexNormals();
    return g;
  }
}
function shadeHex(hex, f) { const c = hexRGB(hex); return (Math.round(clamp(c[0] * f, 0, 1) * 255) << 16) | (Math.round(clamp(c[1] * f, 0, 1) * 255) << 8) | Math.round(clamp(c[2] * f, 0, 1) * 255); }

/* ---------- Çarpışma daireleri ---------- */
function wallColl(list, x1, z1, x2, z2, r) {
  const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.ceil(len / (r * 1.5)));
  for (let i = 0; i <= n; i++) list.push({ x: lerp(x1, x2, i / n), z: lerp(z1, z2, i / n), r: r, k: 2 });
}
function eachCollider(x, z, rad, fn) {
  const x0 = Math.floor((x - rad) / CHUNK), x1 = Math.floor((x + rad) / CHUNK), z0 = Math.floor((z - rad) / CHUNK), z1 = Math.floor((z + rad) / CHUNK);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const ch = CHUNKS.get(cx + ',' + cz);
    if (!ch) continue;
    const cs = ch.colliders;
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      if (Math.abs(c.x - x) < rad + c.r && Math.abs(c.z - z) < rad + c.r) fn(c);
    }
  }
}

/* ---------- Dekor yardımcıları ---------- */
function addTree(gb, cols, x, y, z, s, kind, rng) {
  const tr = 0x5a3d24;
  if (kind === 'pine' || kind === 'snowpine') {
    const leaf = kind === 'snowpine' ? 0xdfe9ee : 0x2c5a34;
    gb.cyl(x, y - 0.2, z, 0.28 * s, 2.4 * s, tr);
    gb.cone(x, y + 1.2 * s, z, 1.9 * s, 3.2 * s, shadeHex(leaf, 0.9 + rng() * 0.2));
    gb.cone(x, y + 2.8 * s, z, 1.45 * s, 2.8 * s, shadeHex(leaf, 1.0 + rng() * 0.15));
    gb.cone(x, y + 4.2 * s, z, 0.95 * s, 2.2 * s, shadeHex(leaf, 1.1));
    cols.push({ x, z, r: 0.5 * s, k: 0 });
  } else if (kind === 'dead') {
    gb.cyl(x, y - 0.2, z, 0.3 * s, 4.2 * s, 0x4a3a2c);
    gb.box(x + 0.7 * s, y + 3.0 * s, z, 1.6 * s, 0.18 * s, 0.18 * s, 0x4a3a2c, 0.3);
    gb.box(x - 0.6 * s, y + 2.3 * s, z + 0.2 * s, 1.3 * s, 0.16 * s, 0.16 * s, 0x4a3a2c, -0.5);
    cols.push({ x, z, r: 0.5 * s, k: 0 });
  } else if (kind === 'cactus') {
    gb.cyl(x, y - 0.1, z, 0.35 * s, 2.8 * s, 0x4f7a3e);
    gb.cyl(x + 0.6 * s, y + 1.0 * s, z, 0.2 * s, 1.1 * s, 0x4f7a3e);
    gb.box(x + 0.3 * s, y + 1.0 * s, z, 0.7 * s, 0.22 * s, 0.22 * s, 0x4f7a3e);
    gb.cyl(x - 0.55 * s, y + 1.4 * s, z, 0.18 * s, 0.9 * s, 0x4f7a3e);
    gb.box(x - 0.28 * s, y + 1.4 * s, z, 0.6 * s, 0.2 * s, 0.2 * s, 0x4f7a3e);
    cols.push({ x, z, r: 0.55 * s, k: 0 });
  } else {
    const leafs = [0x3f7a35, 0x4a8a3a, 0x5d8a2e, 0x7a8a2e, 0x8a6a2a];
    const lc = leafs[Math.floor(rng() * leafs.length)];
    gb.cyl(x, y - 0.2, z, 0.3 * s, 2.6 * s, tr);
    gb.ico(x, y + 3.2 * s, z, 1.9 * s, 1.6 * s, 1.9 * s, lc, rng() * 3);
    gb.ico(x + 0.8 * s, y + 2.6 * s, z + 0.4 * s, 1.2 * s, 1.0 * s, 1.2 * s, shadeHex(lc, 1.12), rng() * 3);
    cols.push({ x, z, r: 0.5 * s, k: 0 });
  }
}
function addRock(gb, cols, x, y, z, s, snowy, desert, rng) {
  const base = snowy ? 0x8b929a : desert ? 0xa88a64 : 0x77736c;
  gb.ico(x, y + 0.5 * s, z, 1.2 * s, 0.85 * s, 1.0 * s, shadeHex(base, 0.85 + rng() * 0.3), rng() * 6);
  if (snowy) gb.ico(x, y + 0.95 * s, z, 0.85 * s, 0.3 * s, 0.7 * s, 0xf2f6fa, 0);
  cols.push({ x, z, r: 1.0 * s, k: 1 });
}
function addWreck(gb, cols, x, y, z, ry, rng) {
  const cs = [0x7b4a2d, 0x5d6b73, 0x8a7a3a, 0x6a2f2a, 0x4a5a48, 0x8a8a84];
  const c = cs[Math.floor(rng() * cs.length)];
  const rust = shadeHex(c, 0.72);
  const sn = Math.sin(ry), co = Math.cos(ry);
  const P = (lx, lz) => [x + lx * co + lz * sn, z - lx * sn + lz * co];
  gb.box(x, y + 0.55, z, 1.9, 0.6, 4.2, rust, ry);
  let p = P(0, -0.4);
  gb.box(p[0], y + 1.1, p[1], 1.65, 0.7, 1.9, c, ry + (rng() - 0.5) * 0.08);
  p = P(0, 1.45); gb.box(p[0], y + 0.95, p[1], 1.8, 0.3, 1.3, shadeHex(c, 0.9), ry);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    if (rng() < 0.15) continue;
    const w = P(sx * 0.95, sz * 1.35);
    gb.box(w[0], y + 0.22, w[1], 0.28, 0.44, 0.44, 0x222222, ry);
  }
  gb.box(x, y + 0.2, z, 1.7, 0.1, 3.8, 0x2a2018, ry);
  wallColl(cols, P(0, -1.5)[0], P(0, -1.5)[1], P(0, 1.5)[0], P(0, 1.5)[1], 1.2);
}
function addRuin(gb, cols, x, y, z, rng) {
  const wc = [0x8a8378, 0x7a7468, 0x948c80][Math.floor(rng() * 3)];
  const W = 9, D = 7, hh = 3.2;
  gb.box(x, y + 0.08, z, W, 0.2, D, 0x555048);
  const walls = [[x, z - D / 2, W, 0.35, 0], [x, z + D / 2, W, 0.35, 0], [x - W / 2, z, 0.35, D, 0], [x + W / 2, z, 0.35, D, 0]];
  walls.forEach((w, i) => {
    const broken = rng() < 0.5, h = broken ? hh * (0.4 + rng() * 0.4) : hh;
    if (i === 1) {
      gb.box(w[0] - W * 0.3, y + hh / 2, w[1], W * 0.4, hh, 0.35, wc);
      gb.box(w[0] + W * 0.3, y + hh / 2, w[1], W * 0.4, hh, 0.35, wc);
      gb.box(w[0], y + hh - 0.4, w[1], W * 0.2, 0.8, 0.35, wc);
    } else gb.box(w[0], y + h / 2, w[1], w[2], h, w[3], wc);
  });
  gb.box(x + 1.5, y + hh + 0.2, z - 1.2, 5, 0.25, 3.5, 0x5a4a3a, 0.05);
  wallColl(cols, x - W / 2, z - D / 2, x + W / 2, z - D / 2, 0.8);
  wallColl(cols, x - W / 2, z - D / 2, x - W / 2, z + D / 2, 0.8);
  wallColl(cols, x + W / 2, z - D / 2, x + W / 2, z + D / 2, 0.8);
  wallColl(cols, x - W / 2, z + D / 2, x - 1.5, z + D / 2, 0.8);
  wallColl(cols, x + 1.5, z + D / 2, x + W / 2, z + D / 2, 0.8);
}

/* Karakol yapısı */
function addOutpostGeo(gb, gl, cols, anim, o) {
  const x = o.x, z = o.z, y = o.y;
  const wood = 0x6b4a2b, metal = 0x6c6c70, rust = 0x8a4a2a, red = 0xb02a22, dark = 0x2d2d30;
  // garaj
  const gx = x, gz = z - 9;
  gb.box(gx, y + 0.1, gz, 13, 0.2, 10, 0x4a4a4c);
  gb.box(gx, y + 2.2, gz - 5, 13, 4.4, 0.4, metal);
  gb.box(gx - 6.5, y + 2.2, gz, 0.4, 4.4, 10, metal);
  gb.box(gx + 6.5, y + 2.2, gz, 0.4, 4.4, 10, metal);
  gb.box(gx, y + 4.6, gz, 14, 0.4, 11, rust);
  gb.box(gx, y + 5.1, gz + 5.6, 8, 1.1, 0.3, 0x2f6a8a);
  gb.box(gx - 3, y + 0.55, gz - 3.8, 3, 1.1, 1, wood);
  gb.box(gx + 3.5, y + 0.9, gz - 4.2, 1.2, 1.8, 0.8, red);
  gb.cyl(gx - 5, y, gz + 3, 0.6, 0.5, dark); gb.cyl(gx - 5, y + 0.5, gz + 3, 0.6, 0.5, dark);
  wallColl(cols, gx - 6.5, gz - 5, gx + 6.5, gz - 5, 1.0);
  wallColl(cols, gx - 6.5, gz - 5, gx - 6.5, gz + 5, 1.0);
  wallColl(cols, gx + 6.5, gz - 5, gx + 6.5, gz + 5, 1.0);
  gl.box(gx - 5.5, y + 4.0, gz - 4.6, 0.5, 0.35, 0.3, 0xffe9a0);
  gl.box(gx + 5.5, y + 4.0, gz - 4.6, 0.5, 0.35, 0.3, 0xffe9a0);
  gl.box(gx, y + 5.12, gz + 5.78, 7.2, 0.7, 0.05, 0xffc060);
  // yakıt pompaları
  const px = x + 13, pz = z + 5;
  for (const dz of [-1.5, 1.5]) { gb.box(px, y + 0.95, pz + dz, 0.9, 1.9, 0.7, red); gb.box(px, y + 1.7, pz + dz, 0.95, 0.4, 0.75, 0x222222); }
  for (const sx of [-3.8, 3.8]) for (const sz of [-3, 3]) gb.cyl(px + sx, y, pz + sz, 0.14, 3.6, metal);
  gb.box(px, y + 3.7, pz, 8.4, 0.3, 6.6, 0xc9c0a8);
  gl.box(px, y + 3.5, pz, 6, 0.1, 0.4, 0xfff2c0);
  cols.push({ x: px, z: pz - 1.5, r: 0.9, k: 2 }, { x: px, z: pz + 1.5, r: 0.9, k: 2 });
  // tüccar tezgahı
  const tx = x - 12, tz = z + 5;
  gb.box(tx, y + 0.55, tz, 4, 1.1, 1.3, wood);
  for (const sx of [-1.9, 1.9]) gb.cyl(tx + sx, y, tz - 1.4, 0.1, 3, wood);
  for (let i = 0; i < 6; i++) gb.box(tx - 2.2 + i * 0.88, y + 3.05, tz - 0.4, 0.88, 0.14, 2.6, i % 2 ? 0xe8e0d0 : 0xc0392b, 0);
  gb.box(tx + 3, y + 0.4, tz + 1, 0.9, 0.8, 0.9, 0x8a6a3a, 0.3); gb.box(tx + 3.1, y + 1.1, tz + 1, 0.7, 0.6, 0.7, 0x7a5a2a, 0.1);
  gb.cyl(tx - 3, y, tz + 1, 0.45, 1.0, 0x3a4a6a);
  cols.push({ x: tx, z: tz, r: 2.2, k: 2 }, { x: tx + 3, z: tz + 1, r: 0.8, k: 2 });
  // gözlem kulesi
  const wx = x - 15, wz = z - 13;
  for (const sx of [-1.4, 1.4]) for (const sz of [-1.4, 1.4]) gb.cyl(wx + sx, y, wz + sz, 0.16, 7.5, wood);
  gb.box(wx, y + 7.5, wz, 3.8, 0.3, 3.8, wood);
  gb.box(wx, y + 8.2, wz - 1.8, 3.8, 1.1, 0.15, wood); gb.box(wx, y + 8.2, wz + 1.8, 3.8, 1.1, 0.15, wood);
  gb.box(wx - 1.8, y + 8.2, wz, 0.15, 1.1, 3.8, wood); gb.box(wx + 1.8, y + 8.2, wz, 0.15, 1.1, 3.8, wood);
  gb.cone(wx, y + 9.3, wz, 3.2, 1.6, rust);
  gl.box(wx, y + 8.5, wz + 1.7, 0.4, 0.4, 0.2, 0xfff2c0);
  cols.push({ x: wx, z: wz, r: 2.4, k: 2 });
  // kamp ateşi
  const fx = x + 3, fz = z + 9;
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; gb.ico(fx + Math.cos(a) * 1.1, y + 0.2, fz + Math.sin(a) * 1.1, 0.3, 0.22, 0.3, 0x6a6a66, i); }
  gb.box(fx, y + 0.2, fz, 1.2, 0.2, 0.2, 0x3a2410, 0.6); gb.box(fx, y + 0.2, fz, 1.2, 0.2, 0.2, 0x3a2410, -0.6);
  cols.push({ x: fx, z: fz, r: 1.0, k: 1 });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.5, 6), new THREE.MeshBasicMaterial({ color: 0xff8a1a, transparent: true, opacity: 0.9 }));
  flame.position.set(fx, y + 0.95, fz); anim.push({ type: 'flame', mesh: flame });
  // çit
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * TAU;
    const gap = Math.abs(Math.sin(a - 0.3)) < 0.18 || Math.abs(Math.cos(a - 0.3)) < 0.14;
    if (gap) continue;
    const ex = x + Math.cos(a) * 23, ez = z + Math.sin(a) * 23, ey = terrainH0(ex, ez);
    gb.cyl(ex, ey - 0.2, ez, 0.15, 2.2, wood);
    const a2 = (i + 1) / 22 * TAU, nx = x + Math.cos(a2) * 23, nz = z + Math.sin(a2) * 23;
    const ang = Math.atan2(nx - ex, nz - ez), len = Math.hypot(nx - ex, nz - ez);
    gb.box((ex + nx) / 2, ey + 1.3, (ez + nz) / 2, 0.1, 0.12, len, 0x6a5a40, ang);
    gb.box((ex + nx) / 2, ey + 0.8, (ez + nz) / 2, 0.1, 0.12, len, 0x6a5a40, ang);
    cols.push({ x: ex, z: ez, r: 0.35, k: 0 });
    if (i % 3 === 0) gl.box(ex, ey + 2.3, ez, 0.2, 0.2, 0.2, 0xffd890);
  }
  // bayrak
  gb.cyl(x + 6, y, z + 12, 0.1, 7, 0xaaaaaa);
  gb.box(x + 7.2, y + 6.3, z + 12, 2.2, 1.3, 0.05, o.camp ? 0x3a7a3a : 0xa83232, 0);
  // etiket
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const cx = cv.getContext('2d'); cx.fillStyle = 'rgba(15,12,10,.72)'; cx.fillRect(0, 20, 512, 88);
  cx.strokeStyle = '#ff9a2e'; cx.lineWidth = 4; cx.strokeRect(2, 22, 508, 84);
  cx.fillStyle = '#ffd9a8'; cx.font = 'bold 56px Rajdhani, Impact, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.fillText(o.name.toUpperCase(), 256, 66);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  sp.scale.set(16, 4, 1); sp.position.set(x, y + 12, z);
  return sp;
}

/* ---------- Parça (chunk) oluşturma ---------- */
const CHUNKS = new Map();
const ACTIVE_LOOT = [];
const ACTIVE_ANIM = [];
let _noiseTex = null;
function noiseTexture() {
  if (_noiseTex) return _noiseTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d'), im = c.createImageData(128, 128);
  for (let i = 0; i < 128 * 128; i++) { const v = 205 + Math.floor(Math.random() * 50); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
  c.putImageData(im, 0, 0);
  _noiseTex = new THREE.CanvasTexture(cv); _noiseTex.wrapS = _noiseTex.wrapT = THREE.RepeatWrapping;
  return _noiseTex;
}
let TERRAIN_MAT = null;
const TIER_MARK = [], PMAT = {}, PGEO = {};
function tierMark(q) { if (!TIER_MARK[q]) TIER_MARK[q] = new THREE.MeshBasicMaterial({ color: tierColHex(q) }); return TIER_MARK[q]; }
function pm(c) { return PMAT[c] || (PMAT[c] = new THREE.MeshLambertMaterial({ color: c })); }
function pg(k, f) { return PGEO[k] || (PGEO[k] = f()); }
/* yerdeki parçanın küçük modeli */
function partMesh(t, q) {
  const g = new THREE.Group(), add = (geo, col, x, y, z, rx, ry, rz) => { const m = new THREE.Mesh(geo, pm(col)); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); m.castShadow = false; g.add(m); return m; };
  const B = (w, h, d) => pg('b' + w + h + d, () => new THREE.BoxGeometry(w, h, d)), C = (r, h, n) => pg('c' + r + h, () => new THREE.CylinderGeometry(r, r, h, n || 10));
  const rust = 0x7a5a3a, gray = 0x6a6e72, dark = 0x2a2a2c;
  if (t === 'eng') { add(B(0.7, 0.45, 0.6), gray, 0, 0.25, 0); add(B(0.5, 0.08, 0.4), 0x999999, 0, 0.52, 0); add(C(0.08, 0.3), dark, 0.2, 0.55, 0.15); add(C(0.08, 0.3), dark, -0.2, 0.55, -0.15); }
  else if (t === 'bat') { add(B(0.36, 0.24, 0.22), 0x2a4a8a, 0, 0.12, 0); add(B(0.05, 0.05, 0.05), 0xcc3333, -0.1, 0.27, 0); add(B(0.05, 0.05, 0.05), dark, 0.1, 0.27, 0); }
  else if (t === 'pump') { add(C(0.1, 0.32), 0xb8b8b8, 0, 0.1, 0, 0, 0, Math.PI / 2); add(B(0.14, 0.14, 0.14), dark, 0.2, 0.12, 0); }
  else if (t === 'tank') add(C(0.28, 0.95, 12), 0x5a5e62, 0, 0.3, 0, 0, 0, Math.PI / 2);
  else if (t === 'exh') { add(C(0.06, 1.3), 0x6a6a6a, 0, 0.08, 0, 0, 0, Math.PI / 2); add(C(0.1, 0.3), dark, 0.5, 0.1, 0, 0, 0, Math.PI / 2); }
  else if (t === 'sus') { add(C(0.09, 0.5), 0xc86a1e, 0, 0.3, 0); add(B(0.3, 0.06, 0.3), dark, 0, 0.03, 0); }
  else if (t === 'tire') { add(C(0.42, 0.3, 14), 0x1a1a1a, 0, 0.42, 0, 0, 0, Math.PI / 2); add(C(0.23, 0.32, 8), 0x9a9a98, 0, 0.42, 0, 0, 0, Math.PI / 2); }
  else if (t === 'hood') add(B(1.5, 0.06, 1.1), rust, 0, 0.45, 0, 0.7, 0, 0);
  else if (t === 'door') add(B(0.07, 0.8, 1.1), rust, 0, 0.4, 0, 0, 0, 0.9);
  else if (t === 'bump') add(B(1.7, 0.2, 0.22), 0x8a8a8a, 0, 0.15, 0);
  else if (t === 'wsh') add(B(1.3, 0.04, 0.7), 0x6a9ab0, 0, 0.3, 0, 0.6, 0, 0);
  else if (t === 'hl') { add(B(0.4, 0.2, 0.25), 0x555555, 0, 0.12, 0); add(B(0.3, 0.14, 0.05), 0xfff0c0, 0, 0.12, 0.14); }
  else if (t === 'seat') { add(B(0.5, 0.15, 0.5), 0x6a5030, 0, 0.2, 0); add(B(0.5, 0.5, 0.1), 0x6a5030, 0, 0.5, -0.25, -0.2, 0, 0); }
  else if (t === 'strw') add(pg('torus', () => new THREE.TorusGeometry(0.2, 0.025, 6, 16)), 0x161616, 0, 0.1, 0, Math.PI / 2, 0, 0);
  return g;
}
function makeLootObject(ch, id, kind, x, y, z, extra) {
  const grp = new THREE.Group(); grp.position.set(x, y, z);
  let markMat = MARK_MAT;
  if (kind === 'part') { markMat = tierMark(extra.item.q); const pmesh = partMesh(extra.item.t, extra.item.q); pmesh.rotation.y = hash2(Math.floor(x), Math.floor(z), 7) * 6; grp.add(pmesh); }
  const mark = new THREE.Mesh(MARK_GEO, markMat); mark.position.y = kind === 'crate' ? 1.7 : kind === 'part' ? 1.4 : 3.1; grp.add(mark);
  if (kind === 'crate') {
    const m = new THREE.Mesh(CRATE_GEO, CRATE_MAT); m.position.y = 0.38; m.rotation.y = (hash2(Math.floor(x), Math.floor(z), 5) * 6);
    m.scale.set(0.95, 1, 0.95); grp.add(m);
  }
  if (kind === 'mission') {
    const b = new THREE.Mesh(BEACON_GEO, BEACON_MAT); b.position.y = 30; grp.add(b);
    mark.scale.set(1.6, 1.6, 1.6);
  }
  if (kind === 'carwreck') mark.scale.set(2.2, 2.2, 2.2);
  const lo = { id, kind, x, y, z, taken: false, mesh: grp, mark, chunk: ch, item: extra && extra.item, items: extra && extra.items, carId: extra && extra.car };
  return lo;
}
function buildChunk(cx, cz) {
  initTpl();
  const ox = cx * CHUNK, oz = cz * CHUNK, n = SEG + 1, m = n + 2, step = CHUNK / SEG;
  const H = new Float32Array(m * m);
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) H[j * m + i] = terrainH(ox + (i - 1) * step, oz + (j - 1) * step);
  const pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2);
  const cc = [0, 0, 0];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const idx = j * n + i, hh = H[(j + 1) * m + (i + 1)], x = ox + i * step, z = oz + j * step;
    const dx = (H[(j + 1) * m + (i + 2)] - H[(j + 1) * m + i]) / (2 * step), dz = (H[(j + 2) * m + (i + 1)] - H[j * m + (i + 1)]) / (2 * step);
    const nl = Math.sqrt(dx * dx + 1 + dz * dz);
    pos[idx * 3] = x; pos[idx * 3 + 1] = hh; pos[idx * 3 + 2] = z;
    nor[idx * 3] = -dx / nl; nor[idx * 3 + 1] = 1 / nl; nor[idx * 3 + 2] = -dz / nl;
    terrainColor(x, z, hh, Math.sqrt(dx * dx + dz * dz), cc);
    col[idx * 3] = cc[0]; col[idx * 3 + 1] = cc[1]; col[idx * 3 + 2] = cc[2];
    uv[idx * 2] = x / 9; uv[idx * 2 + 1] = z / 9;
  }
  const ind = new Uint16Array(SEG * SEG * 6); let k = 0;
  for (let j = 0; j < SEG; j++) for (let i = 0; i < SEG; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    ind[k++] = a; ind[k++] = c; ind[k++] = b; ind[k++] = b; ind[k++] = c; ind[k++] = d;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(ind, 1));
  if (!TERRAIN_MAT) TERRAIN_MAT = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 2, specular: 0x050505, map: noiseTexture() });
  const terr = new THREE.Mesh(geo, TERRAIN_MAT);
  terr.receiveShadow = true;
  const group = new THREE.Group();
  group.add(terr);

  const ch = { cx, cz, group, colliders: [], loot: [], anim: [], geos: [geo] };
  const rng = mulberry32((hash2(cx, cz, 999) * 4294967296) | 0);
  const gb = new GB(), gl = new GB(), cols = ch.colliders;

  // karakollar
  for (const o of OUTPOSTS) {
    if (Math.floor(o.x / CHUNK) === cx && Math.floor(o.z / CHUNK) === cz) {
      const sp = addOutpostGeo(gb, gl, cols, ch.anim, o);
      group.add(sp);
      for (const a of ch.anim) group.add(a.mesh);
    }
  }
  // görev enkazları
  for (const mw of MISSION_WRECKS) {
    if (Math.floor(mw.x / CHUNK) === cx && Math.floor(mw.z / CHUNK) === cz) {
      const y = terrainH(mw.x, mw.z), r2 = mulberry32(mw.x | 0);
      addWreck(gb, cols, mw.x, y, mw.z, r2() * TAU, r2);
      if (!G.looted.has(mw.id)) {
        const lo = makeLootObject(ch, mw.id, 'mission', mw.x, y, mw.z, { items: mw.items });
        group.add(lo.mesh); ch.loot.push(lo);
      }
    }
  }
  // doğa
  for (let t = 0; t < 70; t++) {
    const x = ox + rng() * CHUNK, z = oz + rng() * CHUNK, h = terrainH(x, z);
    const r = rng();
    if (h < WATER_Y + 0.7) continue;
    if (roadDist(x, z) < 9) continue;
    if (nearOutpost(x, z, 46)) continue;
    let near = false;
    for (let q = 0; q < cols.length; q += 3) { const c = cols[q]; if (Math.abs(c.x - x) < 3 && Math.abs(c.z - z) < 3) { near = true; break; } }
    if (near) continue;
    const b = biomeB(x, z, h), fd = forestD(x, z), s = 0.8 + rng() * 0.8;
    if (b > 0.46) {
      if (r < 0.5 && fd > -0.1) addTree(gb, cols, x, h, z, s, 'snowpine', rng);
      else if (r < 0.58) addRock(gb, cols, x, h, z, s, true, false, rng);
    } else if (b < -0.3) {
      if (r < 0.2) addTree(gb, cols, x, h, z, s, 'cactus', rng);
      else if (r < 0.27) addRock(gb, cols, x, h, z, s * 1.1, false, true, rng);
      else if (r < 0.3) addTree(gb, cols, x, h, z, s, 'dead', rng);
    } else {
      const forest = fd > 0.02;
      if (forest && r < 0.75) addTree(gb, cols, x, h, z, s, r < 0.28 ? 'pine' : 'leaf', rng);
      else if (!forest && r < 0.06) addTree(gb, cols, x, h, z, s, 'leaf', rng);
      else if (r < 0.88 && r > 0.8) addRock(gb, cols, x, h, z, s, false, false, rng);
    }
  }
  // ganimet: enkaz, sandık, harabe
  let li = 0;
  const tryPlace = (minD, maxD) => {
    for (let t = 0; t < 40; t++) {
      const x = ox + 6 + rng() * (CHUNK - 12), z = oz + 6 + rng() * (CHUNK - 12), h = terrainH(x, z), d = roadDist(x, z);
      if (h > WATER_Y + 1.5 && d > minD && d < maxD && !nearOutpost(x, z, 40)) return [x, z, h];
    }
    return null;
  };
  if (rng() < 0.3) {
    const p = tryPlace(8, 30);
    if (p) {
      addWreck(gb, cols, p[0], p[2], p[1], rng() * TAU, rng);
      const id = cx + '_' + cz + '_w' + (li++);
      if (!G.looted.has(id)) { const lo = makeLootObject(ch, id, 'wreck', p[0], p[2], p[1]); group.add(lo.mesh); ch.loot.push(lo); }
    }
  }
  if (rng() < 0.11) {
    const p = tryPlace(30, 400);
    if (p) {
      addRuin(gb, cols, p[0], p[2], p[1], rng);
      for (let q = 0; q < 2; q++) {
        const id = cx + '_' + cz + '_r' + (li++);
        if (!G.looted.has(id)) { const lo = makeLootObject(ch, id, 'crate', p[0] - 2 + q * 3.2, p[2] + 0.2, p[1] - 0.5 + rng(), null); group.add(lo.mesh); ch.loot.push(lo); }
      }
    }
  }
  const nc = rng() < 0.32 ? 1 + (rng() < 0.4 ? 1 : 0) : 0;
  for (let q = 0; q < nc; q++) {
    const p = tryPlace(7, 120);
    if (p) {
      const id = cx + '_' + cz + '_c' + (li++);
      if (!G.looted.has(id)) { const lo = makeLootObject(ch, id, 'crate', p[0], p[2], p[1], null); group.add(lo.mesh); ch.loot.push(lo); }
    }
  }
  // yerdeki parçalar
  { const np = rng() < 0.3 ? 1 + (rng() < 0.2 ? 1 : 0) : 0;
    for (let q = 0; q < np; q++) {
      const p = tryPlace(4, 160);
      if (p) {
        const id = cx + '_' + cz + '_p' + q, item = rollPart(rng, Math.hypot(p[0], p[1]));
        if (!G.looted.has(id)) { const lo = makeLootObject(ch, id, 'part', p[0], p[2], p[1], { item }); group.add(lo.mesh); ch.loot.push(lo); }
      }
    } }
  // karakol çevresindeki parça yığınları (güvenli kaynak)
  for (const o of OUTPOSTS) {
    if (Math.floor(o.x / CHUNK) !== cx || Math.floor(o.z / CHUNK) !== cz) continue;
    const r2 = mulberry32((hash2(o.id, 5, 31) * 4294967296) | 0);
    for (let q = 0; q < 2; q++) {
      const a = r2() * TAU, px = o.x + Math.cos(a) * (o.r + 8), pz = o.z + Math.sin(a) * (o.r + 8), py = terrainH(px, pz), id = 'op' + o.id + '_' + q, item = rollPart(r2, Math.hypot(o.x, o.z), 500);
      if (py > WATER_Y + 1 && !G.looted.has(id)) { const lo = makeLootObject(ch, id, 'part', px, py, pz, { item }); group.add(lo.mesh); ch.loot.push(lo); }
    }
  }
  // terk edilmiş araçlar
  for (const ab of ABANDONED) {
    if (Math.floor(ab.x / CHUNK) !== cx || Math.floor(ab.z / CHUNK) !== cz) continue;
    if (G.carData && G.carData[ab.car] && G.carData[ab.car].own) continue;
    const y = terrainH(ab.x, ab.z), lo = makeLootObject(ch, ab.id, 'carwreck', ab.x, y, ab.z, { car: ab.car });
    const mdl = buildCarModel(CAR_DEFS[ab.car], '#6a4a38', { noLights: true });
    applyPartsVisual(mdl, shellParts());
    mdl.group.position.y = -(CAR_LAYOUT[ab.car].slabY0 - 0.18); mdl.group.rotation.set(0.03, ab.ang, 0.05);
    mdl.group.traverse(o => { if (o.geometry) ch.geos.push(o.geometry); });
    lo.mesh.add(mdl.group); lo.col = { x: ab.x, z: ab.z, r: 2.4, k: 2 }; cols.push(lo.col);
    group.add(lo.mesh); ch.loot.push(lo);
  }
  // birleştir
  if (!gb.empty()) { const g = gb.build(); ch.geos.push(g); const dm = new THREE.Mesh(g, DECOR_MAT); dm.castShadow = true; group.add(dm); }
  if (!gl.empty()) { const g = gl.build(); ch.geos.push(g); group.add(new THREE.Mesh(g, GLOW_MAT)); }
  SCENE.add(group);
  for (const lo of ch.loot) ACTIVE_LOOT.push(lo);
  for (const a of ch.anim) ACTIVE_ANIM.push(a);
  return ch;
}
function removeChunk(ch) {
  SCENE.remove(ch.group);
  for (const g of ch.geos) g.dispose();
  for (const lo of ch.loot) { const i = ACTIVE_LOOT.indexOf(lo); if (i >= 0) ACTIVE_LOOT.splice(i, 1); }
  for (const a of ch.anim) { const i = ACTIVE_ANIM.indexOf(a); if (i >= 0) ACTIVE_ANIM.splice(i, 1); }
}
/* Çevredeki parçaları yükle; geri dönen: bekleyen parça sayısı */
function ensureChunks(px, pz, budget) {
  const pcx = Math.floor(px / CHUNK), pcz = Math.floor(pz / CHUNK);
  for (const [key, ch] of CHUNKS) {
    if (Math.abs(ch.cx - pcx) > VIEW_R + 1 || Math.abs(ch.cz - pcz) > VIEW_R + 1) { removeChunk(ch); CHUNKS.delete(key); }
  }
  const need = [];
  for (let dx = -VIEW_R; dx <= VIEW_R; dx++) for (let dz = -VIEW_R; dz <= VIEW_R; dz++) {
    const d = Math.hypot(dx, dz);
    if (d > VIEW_R + 0.5) continue;
    const key = (pcx + dx) + ',' + (pcz + dz);
    if (!CHUNKS.has(key)) need.push([d, pcx + dx, pcz + dz]);
  }
  need.sort((a, b) => a[0] - b[0]);
  let built = 0;
  for (const nd of need) {
    if (built >= budget) break;
    CHUNKS.set(nd[1] + ',' + nd[2], buildChunk(nd[1], nd[2]));
    built++;
  }
  return need.length - built;
}
function clearChunks() { for (const [k, ch] of CHUNKS) removeChunk(ch); CHUNKS.clear(); }
function takeLoot(lo) {
  lo.taken = true;
  if (lo.kind === 'crate' || lo.kind === 'part') lo.mesh.parent && lo.mesh.parent.remove(lo.mesh);
  else { const m = lo.mesh.children; for (let i = m.length - 1; i >= 0; i--) lo.mesh.remove(m[i]); }
  if (lo.col && lo.chunk) { const i = lo.chunk.colliders.indexOf(lo.col); if (i >= 0) lo.chunk.colliders.splice(i, 1); }
  const i = ACTIVE_LOOT.indexOf(lo); if (i >= 0) ACTIVE_LOOT.splice(i, 1);
  if (lo.drop) { const j = G.drops.findIndex(d => d.id === lo.id); if (j >= 0) G.drops.splice(j, 1); }
  else G.looted.add(lo.id);
}
/* dinamik düşen parçalar (çarpışmada kopan vb.) */
function spawnDrop(x, z, t, q, id) {
  const y = terrainH(x, z); id = id || 'drop' + (G.dropSeq = (G.dropSeq || 0) + 1);
  const lo = makeLootObject(null, id, 'part', x, y, z, { item: { t, q } }); lo.drop = true;
  SCENE.add(lo.mesh); ACTIVE_LOOT.push(lo);
  if (!G.drops.some(d => d.id === id)) G.drops.push({ x, z, t, q, id });
  return lo;
}
function clearDrops() {
  for (let i = ACTIVE_LOOT.length - 1; i >= 0; i--) { const lo = ACTIVE_LOOT[i]; if (lo.drop) { SCENE.remove(lo.mesh); ACTIVE_LOOT.splice(i, 1); } }
  G.drops = [];
}

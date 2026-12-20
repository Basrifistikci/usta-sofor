'use strict';
/* Paslı Yol - araç, zombi ve oyuncu modelleri (hepsi kodla çizilir, orijinal tasarım) */
const CAR_DEFS = {
  pikap: { id: 'pikap', tr: 'Paslı Pikap', en: 'Rusty Pickup', top: 33, power: 8.0, grip: 6.0, hp: 100, tank: 45, wb: 2.8, hw: 0.95, hl: 2.2, wr: 0.42, brake: 20, cam: 1.0, mass: 1.0,
    trTxt: 'Dengeli, güvenilir iş atı', enTxt: 'Balanced, reliable workhorse', paints: ['#b4532a', '#6b7a3a', '#c9b07a', '#4a6a8a', '#7a2a2a', '#d8d0c0', '#2f3338', '#d6a21e'] },
  cip: { id: 'cip', tr: 'Çöl Cipi', en: 'Desert Jeep', top: 30, power: 9.4, grip: 5.8, hp: 130, tank: 55, wb: 2.7, hw: 1.0, hl: 2.0, wr: 0.52, brake: 20, cam: 1.1, mass: 1.1, offroad: 0.55,
    trTxt: 'Arazide çok güçlü, yüksek şasi', enTxt: 'Great off-road, high clearance', paints: ['#8a7a4a', '#4a5a3a', '#a85a2a', '#c8c0a8', '#3a4a5a', '#7a3a2a', '#2a2a2a', '#d8a020'] },
  kupe: { id: 'kupe', tr: 'Kıvılcım Kupe', en: 'Spark Coupe', top: 46, power: 12.0, grip: 7.4, hp: 80, tank: 40, wb: 2.8, hw: 0.97, hl: 2.2, wr: 0.38, brake: 26, cam: 0.95, mass: 0.85,
    trTxt: 'Çok hızlı ama kırılgan', enTxt: 'Very fast but fragile', paints: ['#c0392b', '#e8c020', '#2b6cb0', '#222222', '#e8e8e8', '#2e8b57', '#8e44ad', '#e67e22'] },
  zirh: { id: 'zirh', tr: 'Demir Kamyon', en: 'Iron Truck', top: 25, power: 7.2, grip: 5.0, hp: 260, tank: 90, wb: 3.6, hw: 1.15, hl: 2.7, wr: 0.65, brake: 16, cam: 1.4, mass: 1.8, offroad: 0.3,
    trTxt: 'Zırhlı, dev depo, yavaş', enTxt: 'Armored, huge tank, slow', paints: ['#5a6048', '#4a4f52', '#7a5a3a', '#6a2a22', '#3a3a3a', '#8a8a78', '#2a3a4a', '#a8842a'] }
};
const CAR_ORDER = ['pikap', 'cip', 'kupe', 'zirh'];

/* Her araç: gövde (sabit parçalar), kaput, kabin, göz noktası, tamponlar */
const W_ = 0x1c1c1e;
const CAR_LAYOUT = {
  pikap: {
    ys: 1.055, slabY0: 0.505, hood: { z0: 0.775, z1: 2.125, y1: 1.30, w: 1.82 }, cab: { hw: 0.85, z0: -0.6, z1: 0.9, yb: 1.055, yt: 1.825 }, eye: [0.4, 1.56, 0.0], hy: 0.98, exh: [0.5, 0.45], seat: 0x6a5030, rear: null,
    fixed(P, T) {
      P.box(0, 0.78, 0, 1.9, 0.55, 4.4, 0xffffff);
      P.box(-0.9, 1.22, -1.45, 0.1, 0.5, 1.8, 0xdcdcdc); P.box(0.9, 1.22, -1.45, 0.1, 0.5, 1.8, 0xdcdcdc);
      P.box(0, 1.22, -2.28, 1.8, 0.5, 0.1, 0xd0d0d0); P.box(0, 1.22, -0.58, 1.8, 0.5, 0.1, 0xdcdcdc);
      T.box(0, 1.0, -1.45, 1.7, 0.08, 1.8, 0x2a2622); T.box(0, 0.95, 2.15, 1.2, 0.25, 0.06, W_);
    },
    bF(T) { T.box(0, 0.55, 2.3, 1.95, 0.22, 0.25, 0x2a2a2c); }, bR(T) { T.box(0, 0.55, -2.32, 1.95, 0.22, 0.25, 0x2a2a2c); }
  },
  cip: {
    ys: 1.275, slabY0: 0.625, hood: { z0: 0.75, z1: 2.0, y1: 1.52, w: 1.8 }, cab: { hw: 0.9, z0: -1.5, z1: 0.8, yb: 1.275, yt: 2.3 }, eye: [0.42, 1.98, -0.15], hy: 1.2, exh: [0.55, 0.55], seat: 0x5a5a40, rear: -1.0,
    fixed(P, T, GL, LM) {
      P.box(0, 0.95, 0, 1.9, 0.65, 3.9, 0xffffff);
      T.box(0, 2.35, -0.35, 1.6, 0.08, 1.9, 0x2a2a2c);
      for (const z of [-1.1, -0.35, 0.4]) T.box(0, 2.42, z, 1.6, 0.06, 0.06, 0x333333);
      T.box(0, 1.55, -2.15, 0.95, 0.95, 0.3, 0x222222); T.cyl(0.98, 1.2, 0.8, 0.09, 1.2, 0x333333);
      T.box(0, 1.1, 2.0, 1.1, 0.3, 0.06, W_);
      LM.box(-0.5, 2.5, 0.4, 0.35, 0.2, 0.2, 0xfff0c0); LM.box(0.5, 2.5, 0.4, 0.35, 0.2, 0.2, 0xfff0c0);
    },
    bF(T) { T.box(0, 0.7, 2.1, 2.0, 0.3, 0.3, 0x2a2a2c); T.box(0, 1.05, 2.12, 1.7, 0.08, 0.08, 0x2a2a2c); }, bR(T) { T.box(0, 0.7, -2.05, 2.0, 0.3, 0.3, 0x2a2a2c); }
  },
  kupe: {
    ys: 0.83, slabY0: 0.33, hood: { z0: 0.75, z1: 2.15, y1: 0.98, w: 1.9 }, cab: { hw: 0.78, z0: -1.2, z1: 0.6, yb: 0.83, yt: 1.33 }, eye: [0.36, 1.2, -0.1], hy: 0.7, exh: [0.5, 0.4], seat: 0x8a2020, rear: null,
    fixed(P, T) {
      P.box(0, 0.58, 0, 1.95, 0.5, 4.4, 0xffffff); P.box(0, 0.86, -1.75, 1.9, 0.22, 0.9, 0xf0f0f0);
      T.box(0, 1.3, -2.15, 1.8, 0.07, 0.45, 0x1c1c1e); T.box(-0.7, 1.12, -2.15, 0.07, 0.3, 0.12, 0x1c1c1e); T.box(0.7, 1.12, -2.15, 0.07, 0.3, 0.12, 0x1c1c1e);
      T.box(0, 0.7, 2.18, 1.1, 0.2, 0.06, W_);
    },
    bF(T) { T.box(0, 0.35, 2.28, 1.95, 0.18, 0.2, 0x1c1c1e); }, bR(T) { T.box(0, 0.35, -2.3, 1.95, 0.18, 0.2, 0x1c1c1e); }
  },
  zirh: {
    ys: 1.75, slabY0: 0.75, hood: { z0: 1.5, z1: 2.7, y1: 2.05, w: 2.1 }, cab: { hw: 1.0, z0: -0.5, z1: 1.5, yb: 1.75, yt: 2.85 }, eye: [0.5, 2.38, 0.55], hy: 1.5, exh: [0.8, 0.9], seat: 0x4a4a4a, rear: null,
    fixed(P, T, GL, LM) {
      P.box(0, 1.25, 0, 2.3, 1.0, 5.4, 0xffffff); P.box(0, 2.2, -1.6, 2.2, 1.5, 2.2, 0xdcdcdc);
      P.box(-1.2, 1.3, 0, 0.12, 0.9, 4.6, 0xcfcfcf); P.box(1.2, 1.3, 0, 0.12, 0.9, 4.6, 0xcfcfcf);
      T.box(0, 3.1, -1.6, 1.2, 0.3, 1.2, 0x2a2a2c); T.cyl(0, 3.4, -1.6, 0.35, 0.45, 0x333333); T.box(0, 3.75, -1.05, 0.14, 0.14, 1.5, 0x222222);
      T.box(0, 1.55, 2.73, 1.3, 0.5, 0.06, W_);
      LM.box(-0.6, 2.95, 1.2, 0.4, 0.2, 0.2, 0xfff0c0); LM.box(0.6, 2.95, 1.2, 0.4, 0.2, 0.2, 0xfff0c0);
    },
    bF(T) { T.box(0, 0.85, 2.9, 2.5, 0.6, 0.35, 0x2a2a2c); T.box(0, 1.3, 2.95, 2.3, 0.14, 0.14, 0x444444); }, bR(T) { T.box(0, 0.7, -2.85, 2.4, 0.4, 0.3, 0x2a2a2c); }
  }
};
for (const id of CAR_ORDER) CAR_DEFS[id].eye = CAR_LAYOUT[id].eye;

let _gaugeTex = {};
function gaugeTex(topKmh) {
  const key = Math.round(topKmh); if (_gaugeTex[key]) return _gaugeTex[key];
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#0b0d10'; g.fillRect(0, 0, 256, 128);
  const pt = (cx, cy, R, r) => [cx - R * Math.sin(r), cy - R * Math.cos(r)];
  const dial = (cx, cy, R, r0, r1, n, every, lab, red) => {
    g.strokeStyle = '#8a9096'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R + 3, 0, 6.3); g.stroke();
    for (let i = 0; i <= n; i++) {
      const f = i / n, r = r0 + (r1 - r0) * f, a = pt(cx, cy, R, r), b = pt(cx, cy, R - (i % every === 0 ? 9 : 5), r);
      g.strokeStyle = red && f < 0.12 ? '#ff4a3a' : '#e8e4d8'; g.lineWidth = i % every === 0 ? 2.5 : 1.3; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      if (lab && i % every === 0) { const t = pt(cx, cy, R - 19, r); g.fillStyle = '#e8e4d8'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lab(i / n), t[0], t[1]); }
    }
  };
  const step = Math.max(1, Math.round(topKmh / 6 / 10) * 10), nTicks = Math.max(2, Math.round(topKmh / step));
  dial(88, 66, 52, 2.356, -2.356, nTicks * 2, 2, f => Math.round(f * nTicks * step), false);
  g.fillStyle = '#9aa0a6'; g.font = '11px sans-serif'; g.textAlign = 'center'; g.fillText('km/h', 88, 96);
  dial(206, 66, 34, 0.9, -0.9, 4, 2, f => (f < 0.1 ? 'E' : f > 0.9 ? 'F' : ''), true);
  g.fillStyle = '#9aa0a6'; g.fillText('⛽', 206, 96);
  const t = new THREE.CanvasTexture(cv); _gaugeTex[key] = t; return t;
}
let _crackTex = null;
function crackTex() {
  if (_crackTex) return _crackTex;
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
  const g = cv.getContext('2d'); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.5;
  const cx = 86, cy = 22;
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + 0.3, l = 20 + (i * 37 % 30); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l * 0.7); g.stroke(); }
  g.beginPath(); g.arc(cx, cy, 9, 0, 6.3); g.stroke(); g.beginPath(); g.arc(cx, cy, 18, 0.5, 4.5); g.stroke();
  _crackTex = new THREE.CanvasTexture(cv); return _crackTex;
}

function buildCarModel(def, paintHex, opts) {
  opts = opts || {};
  initTpl();
  const id = def.id, lay = CAR_LAYOUT[id], grp = new THREE.Group(), cab = lay.cab, parts = {};
  const paintMat = new THREE.MeshPhongMaterial({ vertexColors: true, color: paintHex, shininess: 40, specular: 0x333333 });
  const trimMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 20 });
  const glassMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 100, specular: 0xaaaaaa, transparent: true, opacity: 0.4, depthWrite: false });
  const intMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x16161a });
  const mk = (gb, mat, cast, into) => { const m = new THREE.Mesh(gb.build(), mat); m.castShadow = !!cast; (into || grp).add(m); return m; };
  const part = (k) => { const g = new THREE.Group(); grp.add(g); parts[k] = g; return g; };
  const GLASS = 0x223a4a;
  const [ex, ey, ez] = lay.eye, belt = Math.max(cab.yb + 0.12, ey - 0.27), hi = cab.hw - 0.07, zc = (cab.z0 + cab.z1) / 2;

  // sabit gövde + kabin kabuğu
  const P = new GB(), T = new GB(), GL = new GB(), LM = new GB(), IN = new GB();
  lay.fixed(P, T, GL, LM);
  P.box(0, cab.yt - 0.035, zc, 2 * cab.hw + 0.06, 0.07, cab.z1 - cab.z0 + 0.04, 0xe8e8e8);
  for (const s of [-1, 1]) {
    P.box(s * cab.hw, (cab.yb + cab.yt) / 2, cab.z1 - 0.06, 0.1, cab.yt - cab.yb, 0.12, 0xe0e0e0);
    P.box(s * cab.hw, (cab.yb + cab.yt) / 2, cab.z0 + 0.09, 0.1, cab.yt - cab.yb, 0.18, 0xe0e0e0);
  }
  P.box(0, (cab.yb + belt) / 2, cab.z1 - 0.04, 2 * cab.hw, belt - cab.yb, 0.08, 0xdcdcdc);
  P.box(0, (cab.yb + belt) / 2, cab.z0 + 0.04, 2 * cab.hw, belt - cab.yb, 0.08, 0xdcdcdc);
  GL.box(0, (belt + cab.yt) / 2, cab.z0 + 0.02, 2 * cab.hw - 0.2, cab.yt - belt - 0.08, 0.04, GLASS);
  // kuyruk lambaları ve ızgara aksesuarı için kuyruk lambaları
  // iç mekan (sabit)
  const dz0 = ez + 0.46, dz1 = cab.z1 - 0.02;
  IN.box(0, belt - 0.15, (dz0 + dz1) / 2, 2 * hi, 0.3, dz1 - dz0, 0x303034);
  IN.box(0, belt + 0.012, (dz0 + dz1) / 2, 2 * hi, 0.025, dz1 - dz0, 0x1c1c1f);
  IN.box(0, cab.yb + 0.012, zc, 2 * hi, 0.024, cab.z1 - cab.z0 - 0.2, 0x242426);
  IN.box(0, cab.yt - 0.09, zc, 2 * hi, 0.04, cab.z1 - cab.z0 - 0.12, 0x6b6558);
  IN.box(0, cab.yt - 0.25, cab.z1 - 0.22, 0.26, 0.08, 0.03, 0x8a9aa4); IN.box(0, cab.yt - 0.15, cab.z1 - 0.2, 0.03, 0.12, 0.03, 0x1a1a1c);
  IN.box(ex, belt + 0.09, dz0 + 0.06, 0.46, 0.2, 0.12, 0x1c1c20);
  IN.box(-ex, belt - 0.02, dz0 + 0.12, 0.3, 0.08, 0.2, 0x26262a);
  const mP = mk(P, paintMat, true), mT = mk(T, trimMat, true); mk(GL, glassMat); mk(IN, intMat);
  if (!LM.empty()) grp.add(new THREE.Mesh(LM.build(), GLOW_MAT));

  // kaput + motor bölmesi
  { const h = lay.hood, y0 = lay.ys - 0.08, bz = (h.z0 + h.z1) / 2, hh = h.y1 - lay.ys;
    const H = new GB(); H.box(0, (y0 + h.y1) / 2, bz, h.w, h.y1 - y0, h.z1 - h.z0, 0xf2f2f2);
    mk(H, paintMat, true, part('hood'));
    const E = new GB(), eh = Math.max(0.1, hh * 0.9);
    E.box(0, lay.ys + eh / 2, bz, 0.8, eh, 0.85, 0xffffff); E.box(0, lay.ys + eh + 0.03, bz, 0.5, 0.06, 0.6, 0xbbbbbb);
    E.cyl(0.55, lay.ys, bz - 0.35, 0.09, eh * 0.9, 0x777777); E.cyl(-0.55, lay.ys, bz + 0.35, 0.09, eh * 0.9, 0x777777);
    const engMat = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0x888888 });
    mk(E, engMat, false, part('eng')); grp.userData.engMat = engMat;
    const B = new GB(); B.box(0, lay.ys + 0.1, 0, 0.32, 0.2, 0.2, 0x2a4a8a); B.box(-0.08, lay.ys + 0.22, 0, 0.05, 0.05, 0.05, 0xcc3333); B.box(0.08, lay.ys + 0.22, 0, 0.05, 0.05, 0.05, 0x222222);
    const bm = mk(B, trimMat, false, part('bat')); bm.position.set(-0.55, 0, bz + 0.1);
    const PU = new GB(); PU.cyl(0, lay.ys, 0, 0.09, 0.2, 0xb8b8b8); PU.box(0.12, lay.ys + 0.1, 0, 0.12, 0.05, 0.05, 0x444444);
    const pm = mk(PU, trimMat, false, part('pump')); pm.position.set(0.52, 0, bz - 0.3);
  }
  // tampon, egzoz, süspansiyon, depo
  { const A = new GB(); lay.bF(A); mk(A, trimMat, true, part('bF')); const R = new GB(); lay.bR(R); mk(R, trimMat, true, part('bR')); }
  { const X = new GB(), zb = -def.hl + 0.45; X.cyl(0, 0, 0, 0.055, 0.1, 0x555555);
    const xg = new GB(); xg.box(lay.exh[0], lay.exh[1], zb, 0.11, 0.11, 0.95, 0x6a6a6a); xg.box(lay.exh[0], lay.exh[1], zb - 0.5, 0.15, 0.15, 0.1, 0x3a3a3a);
    mk(xg, trimMat, false, part('exh')); }
  { const S = new GB(), wz = def.wb / 2, hw = def.hw;
    for (const sz of [-1, 1]) { S.box(0, def.wr, sz * wz, 2 * hw - 0.5, 0.09, 0.12, 0x3a3a3c); for (const sx of [-1, 1]) S.cyl(sx * (hw - 0.55), def.wr, sz * wz, 0.065, lay.slabY0 - def.wr + 0.02, 0xc86a1e); }
    mk(S, trimMat, false, part('sus')); }
  { const tg = new THREE.CylinderGeometry(0.22, 0.22, 1.0, 10); tg.rotateX(Math.PI / 2);
    const tm = new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ color: 0x4a4a4a })); tm.position.set(0, lay.slabY0 - 0.04, -def.hl * 0.25); part('tank').add(tm); }

  // kapılar (kapı + cam + iç panel + ayna)
  for (const s of [1, -1]) {
    const k = s > 0 ? 'dL' : 'dR', dg = part(k), a = cab.z0 + 0.18, b = cab.z1 - 0.14, len = b - a, dzc = (a + b) / 2;
    const D = new GB(); D.box(s * cab.hw, (cab.yb + belt) / 2, dzc, 0.07, belt - cab.yb, len, 0xf2f2f2);
    D.box(s * (cab.hw + 0.1), belt + 0.12, b - 0.05, 0.12, 0.1, 0.06, 0xdddddd); D.box(s * (cab.hw + 0.04), belt + 0.08, b - 0.05, 0.08, 0.03, 0.03, 0xdddddd);
    mk(D, paintMat, true, dg);
    const G2 = new GB(); G2.box(s * (cab.hw - 0.01), (belt + cab.yt - 0.07) / 2, dzc, 0.04, cab.yt - 0.07 - belt, len, GLASS); mk(G2, glassMat, false, dg);
    const I2 = new GB(); I2.box(s * (cab.hw - 0.06), (cab.yb + belt) / 2, dzc, 0.035, belt - cab.yb - 0.04, len - 0.04, 0x3a3a3e);
    I2.box(s * (hi - 0.03), belt - 0.1, dzc, 0.09, 0.06, len * 0.5, 0x2a2a2d); mk(I2, intMat, false, dg);
  }
  // ön cam + çatlak
  { const wg = part('wsh'), W2 = new GB(); W2.box(0, (belt + cab.yt) / 2, cab.z1, 2 * cab.hw - 0.2, cab.yt - belt - 0.08, 0.04, GLASS); mk(W2, glassMat, false, wg);
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(2 * cab.hw - 0.3, cab.yt - belt - 0.12), new THREE.MeshBasicMaterial({ map: crackTex(), transparent: true, depthWrite: false }));
    cp.position.set(0, (belt + cab.yt) / 2, cab.z1 - 0.025); cp.rotation.y = Math.PI; wg.add(cp); grp.userData.crack = cp; }
  // koltuklar
  { const SG = new GB(), top = Math.max(cab.yb + 0.14, ey - 0.45), sc = lay.seat;
    const seat = (x, z) => { SG.box(x, top - 0.07, z, 0.46, 0.14, 0.5, sc); SG.box(x, (top + ey + 0.1) / 2, z - 0.28, 0.46, ey + 0.1 - top, 0.1, sc); SG.box(x, ey + 0.05, z - 0.3, 0.2, 0.2, 0.08, shadeHex(sc, 0.8)); };
    seat(ex, ez - 0.2); seat(-ex, ez - 0.2);
    if (lay.rear != null) { for (const x of [-0.45, 0, 0.45]) { SG.box(x, cab.yb + 0.19, lay.rear - 0.1, 0.42, 0.14, 0.5, sc); } SG.box(0, cab.yb + 0.5, lay.rear - 0.38, 1.4, 0.55, 0.1, sc); }
    mk(SG, intMat, false, part('seat')); }
  // direksiyon + göstergeler
  const sw = part('strw'), cz = ez + 0.34, cy = belt - 0.04;
  const tilt = new THREE.Group(); tilt.position.set(ex, cy, cz); tilt.rotation.set(Math.PI + 0.47, 0, 0); sw.add(tilt);
  const rot = new THREE.Group(); tilt.add(rot);
  const dk = new THREE.MeshLambertMaterial({ color: 0x161616 }), skin = new THREE.MeshLambertMaterial({ color: 0xd9a77e });
  rot.add(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.024, 6, 22), dk));
  rot.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.035, 0.018), dk));
  { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.2, 0.018), dk); sp.position.y = 0.1; rot.add(sp);
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.05), dk); rot.add(hub);
    for (const a of [-Math.PI / 4, -3 * Math.PI / 4]) { const hd = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), skin); hd.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.01); rot.add(hd); } }
  { const cg = new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6); cg.rotateX(Math.PI / 2); const col = new THREE.Mesh(cg, dk); col.position.set(ex, cy - 0.06, cz + 0.16); sw.add(col); }
  const cl = new THREE.Group(); cl.position.set(ex, belt + 0.09, dz0 - 0.003); cl.rotation.y = Math.PI; sw.add(cl);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.2), new THREE.MeshBasicMaterial({ map: gaugeTex(def.top * 3.6) })); cl.add(face);
  const ndl = new THREE.MeshBasicMaterial({ color: 0xff7a2a });
  const mkNeedle = (u, v, len) => { const pv = new THREE.Group(); pv.position.set(u, v, 0.004); const bx = new THREE.Mesh(new THREE.BoxGeometry(0.008, len, 0.003), ndl); bx.position.y = len / 2; pv.add(bx); cl.add(pv); return pv; };
  const nSpeed = mkNeedle((88 / 256 - 0.5) * 0.46, (0.5 - 66 / 128) * 0.2, 0.075), nFuel = mkNeedle((206 / 256 - 0.5) * 0.46, (0.5 - 66 / 128) * 0.2, 0.05);

  // farlar
  const hw = def.hw, hl = def.hl, hy = lay.hy;
  const headMat = new THREE.MeshBasicMaterial({ color: 0xcfc6a8 }), tailMat = new THREE.MeshBasicMaterial({ color: 0x701010 });
  const hbox = new THREE.BoxGeometry(0.4, 0.2, 0.08), spots = [];
  for (const s of [1, -1]) {
    const hg = part(s > 0 ? 'hlL' : 'hlR'); const h = new THREE.Mesh(hbox, headMat); h.position.set(s * (hw - 0.3), hy, hl - 0.03); hg.add(h);
    const t = new THREE.Mesh(hbox, tailMat); t.position.set(s * (hw - 0.25), hy, -hl + 0.03); grp.add(t);
    if (!opts.noLights) {
      const sp = new THREE.SpotLight(0xfff0d0, 0, 60, 0.5, 0.55, 1.1);
      sp.position.set(s * (hw - 0.3), hy + 0.1, hl - 0.2); sp.target.position.set(s * (hw - 0.5), 0.1, hl + 16);
      grp.add(sp); grp.add(sp.target); spots.push(sp);
    }
  }
  // tekerlekler
  const wr = def.wr, tw = wr * 0.75, wz = def.wb / 2;
  const tireGeo = new THREE.CylinderGeometry(wr, wr, tw, 14); tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(wr * 0.55, wr * 0.55, tw + 0.05, 10); hubGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
  const wheels = [], hubMats = [], wslots = ['tFL', 'tRL', 'tFR', 'tRR'];
  let wi = 0;
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const pivot = new THREE.Group(), spin = new THREE.Group(), hubMat = new THREE.MeshLambertMaterial({ color: 0x9a9a98 });
    pivot.position.set(sx * hw, wr, sz * wz);
    spin.add(new THREE.Mesh(tireGeo, tireMat), new THREE.Mesh(hubGeo, hubMat));
    pivot.add(spin); grp.add(pivot); parts[wslots[wi]] = pivot; hubMats.push(hubMat); wi++;
    wheels.push({ pivot, spin, front: sz > 0 });
  }
  grp.rotation.order = 'YXZ';
  return { group: grp, glassMat, wheels, paintMat, headMat, tailMat, spots, bodyMeshes: [mP], parts, hubMats, wslots, engMat: grp.userData.engMat, crack: grp.userData.crack,
    needles: { speed: nSpeed, fuel: nFuel }, wheelRot: rot, eye: lay.eye, interior: true };
}
function tierColHex(q) { return q ? parseInt(TIERS[q].col.slice(1), 16) : 0x888888; }
function applyPartsVisual(m, P) {
  for (const k in m.parts) m.parts[k].visible = !!P[k];
  if (m.engMat) m.engMat.color.setHex(P.eng === 1 ? 0x8a5a3a : P.eng === 2 ? 0x8a8a8a : P.eng === 3 ? 0x5a8ab0 : 0xc0a050);
  m.wslots.forEach((k, i) => m.hubMats[i].color.setHex(P[k] ? tierColHex(P[k]) : 0x888888));
  if (m.crack) m.crack.visible = P.wsh === 1;
}
/* ---------- insansı modeller ---------- */
const ZTYPES = {
  walker: { tr: 'Gezgin', speed: 1.5, run: 2.6, hp: 45, dmg: 9, scale: 1.0, shirt: 0x5a6a52, pants: 0x3a3f46, skin: 0x8fa583, drop: [1, 4], detect: 32 },
  runner: { tr: 'Koşucu', speed: 3.2, run: 5.4, hp: 32, dmg: 7, scale: 0.95, shirt: 0x8a4a2a, pants: 0x2a2a30, skin: 0x9fb58c, drop: [2, 5], detect: 48 },
  tank: { tr: 'Kalın', speed: 1.2, run: 2.2, hp: 190, dmg: 22, scale: 1.4, shirt: 0x3a2a2a, pants: 0x2a2a2a, skin: 0x7a8a6e, drop: [10, 22], detect: 30 }
};
function buildHumanoid(o) {
  initTpl();
  const B = new GB(), A = new GB();
  B.box(0, 1.1, 0, 0.58, 0.72, 0.32, o.shirt);
  B.ico(0, 1.68, 0, 0.21, 0.23, 0.21, o.skin, 0);
  if (o.hat) B.box(0, 1.88, 0.03, 0.46, 0.11, 0.5, o.hat);
  if (o.pack) B.box(0, 1.15, -0.28, 0.45, 0.55, 0.24, o.pack);
  if (o.eyes) { B.box(-0.08, 1.7, 0.18, 0.06, 0.04, 0.03, 0xff2a1a); B.box(0.08, 1.7, 0.18, 0.06, 0.04, 0.03, 0xff2a1a); }
  const ar = o.armsFwd;
  A.box(-0.36, 1.32, ar ? 0.32 : 0.02, 0.15, 0.16, ar ? 0.7 : 0.15, o.shirt);
  A.box(0.36, 1.32, ar ? 0.32 : 0.02, 0.15, 0.16, ar ? 0.7 : 0.15, o.shirt);
  if (!ar) { A.box(-0.36, 1.05, 0.02, 0.14, 0.55, 0.15, o.shirt); A.box(0.36, 1.05, 0.02, 0.14, 0.55, 0.15, o.shirt); }
  if (o.gun) A.box(0.3, 1.25, 0.5, 0.08, 0.14, 0.32, 0x222222);
  const grp = new THREE.Group();
  const mb = new THREE.Mesh(B.build(), DECOR_MAT), ma = new THREE.Mesh(A.build(), DECOR_MAT);
  mb.castShadow = true; ma.castShadow = true;
  const legG = new THREE.BoxGeometry(0.22, 0.76, 0.24); legG.translate(0, -0.38, 0);
  const legM = new THREE.MeshLambertMaterial({ color: o.pants });
  const lL = new THREE.Mesh(legG, legM), lR = new THREE.Mesh(legG, legM);
  lL.position.set(-0.15, 0.78, 0); lR.position.set(0.15, 0.78, 0);
  const armsPivot = new THREE.Group(); armsPivot.position.set(0, 1.32, 0); ma.position.set(0, -1.32, 0); armsPivot.add(ma);
  grp.add(mb, armsPivot, lL, lR);
  grp.scale.setScalar(o.scale || 1);
  return { group: grp, legL: lL, legR: lR, arms: armsPivot, body: mb };
}
function buildZombie(type) {
  const t = ZTYPES[type];
  return buildHumanoid({ shirt: t.shirt, pants: t.pants, skin: t.skin, scale: t.scale, armsFwd: true, eyes: true });
}
function buildPlayerModel() {
  return buildHumanoid({ shirt: 0x3d5a73, pants: 0x4a4036, skin: 0xd9a77e, hat: 0x7a2a1a, pack: 0x5a4a2a, scale: 1, armsFwd: false, gun: true });
}

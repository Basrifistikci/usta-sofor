'use strict';
/* Paslı Yol - araç parçaları: tanımlar, kademeler, ganimet tabloları, takma/sökme */
const TIERS = [null,
  { tr: 'Eski', en: 'Worn', col: '#c08a5a', m: 0.88 },
  { tr: 'Sağlam', en: 'Solid', col: '#8fd16a', m: 1.0 },
  { tr: 'Üstün', en: 'Superior', col: '#58b4ff', m: 1.16 },
  { tr: 'Efsane', en: 'Legend', col: '#ffc23d', m: 1.34 }
];
const PART_TYPES = {
  eng: { tr: 'Motor', en: 'Engine', ic: '⚙️', w: 6, itr: 'Güç ve hız', ien: 'Power and top speed' },
  bat: { tr: 'Akü', en: 'Battery', ic: '🔋', w: 7, itr: 'Gerekli. Farları parlatır', ien: 'Required. Brighter lights' },
  pump: { tr: 'Yakıt pompası', en: 'Fuel pump', ic: '⛽', w: 6, itr: 'Gerekli. Yakıt verimi', ien: 'Required. Fuel economy' },
  tank: { tr: 'Yakıt deposu', en: 'Fuel tank', ic: '🛢️', w: 6, itr: 'Gerekli. Depo hacmi', ien: 'Required. Tank size' },
  exh: { tr: 'Egzoz', en: 'Exhaust', ic: '💨', w: 7, itr: 'Biraz güç ve hız', ien: 'A bit of power and speed' },
  sus: { tr: 'Süspansiyon', en: 'Suspension', ic: '🔩', w: 6, itr: 'Yol tutuş, arazi, iniş hasarı', ien: 'Grip, off-road, landing damage' },
  tire: { tr: 'Lastik', en: 'Tire', ic: '🛞', w: 14, itr: 'Yol tutuş. Dördü de gerekli', ien: 'Grip. All four required' },
  hood: { tr: 'Kaput', en: 'Hood', ic: '🚗', w: 7, itr: 'Dayanıklılık', ien: 'Durability' },
  door: { tr: 'Kapı', en: 'Door', ic: '🚪', w: 9, itr: 'Dayanıklılık', ien: 'Durability' },
  bump: { tr: 'Tampon', en: 'Bumper', ic: '🛡️', w: 9, itr: 'Dayanıklılık, çarpma hasarı', ien: 'Durability, crash damage' },
  wsh: { tr: 'Ön cam', en: 'Windshield', ic: '🪟', w: 6, itr: 'Dayanıklılık', ien: 'Durability' },
  hl: { tr: 'Far', en: 'Headlight', ic: '💡', w: 9, itr: 'Far menzili', ien: 'Light range' },
  seat: { tr: 'Koltuk', en: 'Seat', ic: '💺', w: 5, itr: 'Gerekli: sürücü koltuğu', ien: 'Required: driver seat' },
  strw: { tr: 'Direksiyon', en: 'Steering wheel', ic: '🎡', w: 5, itr: 'Gerekli: direksiyon', ien: 'Required: steering wheel' }
};
/* yuva: k anahtar, t parça türü, g grup, req gerekli mi */
const SLOTS = [
  { k: 'eng', t: 'eng', tr: 'Motor', en: 'Engine', g: 0, req: 1 },
  { k: 'bat', t: 'bat', tr: 'Akü', en: 'Battery', g: 0, req: 1 },
  { k: 'pump', t: 'pump', tr: 'Yakıt pompası', en: 'Fuel pump', g: 0, req: 1 },
  { k: 'tank', t: 'tank', tr: 'Yakıt deposu', en: 'Fuel tank', g: 0, req: 1 },
  { k: 'exh', t: 'exh', tr: 'Egzoz', en: 'Exhaust', g: 0 },
  { k: 'sus', t: 'sus', tr: 'Süspansiyon', en: 'Suspension', g: 0 },
  { k: 'tFL', t: 'tire', tr: 'Sol ön lastik', en: 'Front-left tire', g: 1, req: 1 },
  { k: 'tFR', t: 'tire', tr: 'Sağ ön lastik', en: 'Front-right tire', g: 1, req: 1 },
  { k: 'tRL', t: 'tire', tr: 'Sol arka lastik', en: 'Rear-left tire', g: 1, req: 1 },
  { k: 'tRR', t: 'tire', tr: 'Sağ arka lastik', en: 'Rear-right tire', g: 1, req: 1 },
  { k: 'hood', t: 'hood', tr: 'Kaput', en: 'Hood', g: 2 },
  { k: 'dL', t: 'door', tr: 'Sol kapı', en: 'Left door', g: 2 },
  { k: 'dR', t: 'door', tr: 'Sağ kapı', en: 'Right door', g: 2 },
  { k: 'bF', t: 'bump', tr: 'Ön tampon', en: 'Front bumper', g: 2 },
  { k: 'bR', t: 'bump', tr: 'Arka tampon', en: 'Rear bumper', g: 2 },
  { k: 'wsh', t: 'wsh', tr: 'Ön cam', en: 'Windshield', g: 2 },
  { k: 'hlL', t: 'hl', tr: 'Sol far', en: 'Left headlight', g: 3 },
  { k: 'hlR', t: 'hl', tr: 'Sağ far', en: 'Right headlight', g: 3 },
  { k: 'seat', t: 'seat', tr: 'Sürücü koltuğu', en: 'Driver seat', g: 3, req: 1 },
  { k: 'strw', t: 'strw', tr: 'Direksiyon', en: 'Steering wheel', g: 3, req: 1 }
];
const SLOT_BY = {}; for (const s of SLOTS) SLOT_BY[s.k] = s;
const PART_GROUPS = [['⚙ Mekanik', 'Mechanical'], ['🛞 Lastikler', 'Tires'], ['🚗 Gövde', 'Body'], ['💡 Elektrik ve iç mekan', 'Electrics and interior']];
const BODY_SLOTS = ['hood', 'dL', 'dR', 'bF', 'bR', 'wsh'], TIRE_SLOTS = ['tFL', 'tFR', 'tRL', 'tRR'];
const REQ_COUNT = SLOTS.filter(s => s.req).length;

function partLabel(t, q) { const T = PART_TYPES[t]; return T.ic + ' ' + L(T.tr, T.en) + ' · ' + L(TIERS[q].tr, TIERS[q].en); }
function tierBadge(q) { return q ? '<span class="tb" style="background:' + TIERS[q].col + '">' + L(TIERS[q].tr, TIERS[q].en) + '</span>' : '<span class="tb miss">' + L('Eksik', 'Missing') + '</span>'; }

/* araç başlangıç durumları */
function startParts() { return { tank: 1, exh: 1, sus: 1, hood: 1, dL: 1, dR: 1, bF: 1, bR: 1, wsh: 1, hlL: 1, hlR: 1, seat: 1, strw: 1 }; }
function shellParts() { return { tank: 1, exh: 1, sus: 1, hood: 1, dL: 1, dR: 1, bR: 1, wsh: 1, seat: 1, strw: 1 }; }
function missingEssential(P) { return SLOTS.filter(s => s.req && !P[s.k]); }
function filledRequired(P) { return SLOTS.filter(s => s.req && P[s.k]).length; }

/* ganimet tabloları */
function rollTier(rng, dist, bonus) {
  const a = clamp((dist + (bonus || 0)) / 4500, 0, 1), r = rng();
  const p4 = 0.004 + 0.1 * a * a, p3 = p4 + 0.04 + 0.3 * a, p2 = p3 + 0.26 + 0.2 * a;
  return r < p4 ? 4 : r < p3 ? 3 : r < p2 ? 2 : 1;
}
const PART_KEYS = Object.keys(PART_TYPES), PART_WSUM = PART_KEYS.reduce((s, k) => s + PART_TYPES[k].w, 0);
function rollType(rng) { let r = rng() * PART_WSUM; for (const k of PART_KEYS) { r -= PART_TYPES[k].w; if (r <= 0) return k; } return 'tire'; }
function rollPart(rng, dist, bonus) { return { t: rollType(rng), q: rollTier(rng, dist, bonus) }; }

/* envanter */
function addPart(t, q) { G.parts.push({ t, q }); }
function bestPartIdx(type) { let bi = -1, bq = 0; G.parts.forEach((p, i) => { if (p.t === type && p.q > bq) { bq = p.q; bi = i; } }); return bi; }
function partCounts() { const o = {}; for (const p of G.parts) { const k = p.t + p.q; o[k] = (o[k] || 0) + 1; } return o; }

/* araç istatistikleri */
function carStats(id) {
  const d = CAR_DEFS[id], P = G.carData[id].parts, m = s => P[s] ? TIERS[P[s]].m : 0;
  const eng = P.eng ? m('eng') : 0.82, ex = P.exh ? m('exh') : 0.7, su = P.sus ? m('sus') : 0.85, tk = P.tank ? m('tank') : 0.82, pu = P.pump ? m('pump') : 0.82, bt = P.bat ? m('bat') : 0.82;
  const tl = TIRE_SLOTS.map(m).filter(x => x > 0), tAvg = tl.length ? tl.reduce((a, b) => a + b, 0) / tl.length : 0.82;
  const bAvg = BODY_SLOTS.map(m).reduce((a, b) => a + b, 0) / BODY_SLOTS.length;
  return {
    top: d.top * (1 + (eng - 1) * 0.4) * (1 + (ex - 1) * 0.15), power: d.power * eng * (1 + (ex - 1) * 0.2),
    grip: d.grip * (0.35 + 0.65 * tAvg) * (1 + (su - 1) * 0.1), offroad: Math.max(0, (d.offroad || 0) + (tAvg - 1) * 0.2 + (su - 1) * 0.2),
    tank: d.tank * tk, maxHp: d.hp * (0.55 + 0.45 * bAvg), dmgMul: clamp(1.25 - 0.25 * bAvg, 0.8, 1.3) * (1 - (su - 1) * 0.2),
    fuelK: 1.25 - 0.25 * pu, lightL: P.hlL ? P.hlL : 0, lightR: P.hlR ? P.hlR : 0, batM: bt
  };
}
function defaultCarData() {
  const o = {};
  for (const id of CAR_ORDER) { const d = CAR_DEFS[id]; o[id] = { own: id === 'pikap', parts: id === 'pikap' ? startParts() : shellParts(), paint: d.paints[0], fuel: d.tank * 0.5, hp: d.hp }; }
  return o;
}
function carNeedsParts() { const c = G.car; return !!c && missingEssential(G.carData[c.id].parts).length > 0; }

/* aktif araca parça tak / sök */
function refreshCarParts() {
  const c = G.car, cd = G.carData[c.id], oldMax = c.st.maxHp;
  c.st = carStats(c.id);
  if (c.st.maxHp > oldMax) c.hp += c.st.maxHp - oldMax; else c.hp = Math.min(c.hp, c.st.maxHp);
  c.fuel = Math.min(c.fuel, c.st.tank);
  applyPartsVisual(c.model, cd.parts);
  checkQuestParts();
}
function installPart(slot, idx) {
  const c = G.car, P = G.carData[c.id].parts, s = SLOT_BY[slot], it = G.parts[idx];
  if (!it || it.t !== s.t) return false;
  G.parts.splice(idx, 1);
  if (P[slot]) addPart(s.t, P[slot]);
  P[slot] = it.q; G.stats.ups++;
  refreshCarParts(); SFX.fix();
  return true;
}
function removePart(slot) {
  const c = G.car, P = G.carData[c.id].parts, s = SLOT_BY[slot];
  if (!P[slot]) return false;
  addPart(s.t, P[slot]); P[slot] = 0; refreshCarParts(); SFX.click();
  return true;
}
function installBest(slot) { const s = SLOT_BY[slot], P = G.carData[G.car.id].parts, i = bestPartIdx(s.t); if (i < 0) return false; if (P[slot] && G.parts[i].q <= P[slot]) return false; return installPart(slot, i); }
function installAll() { let n = 0; for (const s of SLOTS) if (installBest(s.k)) n++; return n; }

/* çarpışmada gövde parçası kopması */
function shedPart() {
  const c = G.car, P = G.carData[c.id].parts, cand = BODY_SLOTS.filter(k => P[k]);
  if (!cand.length) return;
  const k = cand[Math.floor(Math.random() * cand.length)], q = P[k], s = SLOT_BY[k];
  P[k] = 0; refreshCarParts();
  const side = Math.random() < 0.5 ? 1 : -1, lx = Math.cos(c.h), lz = -Math.sin(c.h), fx = Math.sin(c.h), fz = Math.cos(c.h);
  spawnDrop(c.x + lx * side * (c.def.hw + 2.5) + fx * (Math.random() - 0.3) * 4, c.z + lz * side * (c.def.hw + 2.5) + fz * (Math.random() - 0.3) * 4, s.t, q);
  toast(L(s.tr, s.en) + ' ' + L('koptu! Yerden alıp tekrar takabilirsin.', 'fell off! Pick it up to refit it.'), 'bad');
  SFX.crash(0.8);
}

/* görev: ilk 7 parça (motor, akü, pompa, 4 lastik) */
function questSlots() { return ['eng', 'bat', 'pump', 'tFL', 'tFR', 'tRL', 'tRR']; }
function checkQuestParts() {
  if (G.quest.stage >= 2 || !G.car || G.car.id !== 'pikap') return;
  const P = G.carData.pikap.parts;
  if (questSlots().every(k => P[k])) {
    G.quest.stage = 2; G.car.fuel = Math.max(G.car.fuel, 14);
    toast(L('Araba çalışır durumda! Yola çıkma vakti.', 'The car runs! Time to hit the road.'), 'good');
  }
}

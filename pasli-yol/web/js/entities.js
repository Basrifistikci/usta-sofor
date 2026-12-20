'use strict';
/* Paslı Yol - oyuncu, zombiler, ganimet, görevler, hayatta kalma ve ana güncelleme döngüsü */
const DIFF = 1;
function disposeObj(o) {
  o.traverse(n => { if (n.geometry) n.geometry.dispose(); if (n.material && n.material !== DECOR_MAT && n.material.dispose) n.material.dispose(); });
}
function posNow() { return G.foot ? G.p : G.car; }

/* ---------- Oyuncu ---------- */
function initPlayer(x, z, yaw) {
  if (G.p && G.p.model) SCENE.remove(G.p.model.group);
  const m = buildPlayerModel(); SCENE.add(m.group);
  G.p = { x, y: terrainH(x, z), z, yaw: yaw || 0, vy: 0, hp: 100, hunger: 100, thirst: 100, stam: 100, ammo: 12, fireCd: 0, walkT: 0, model: m, onGround: true, warnF: false, warnW: false, flashT: 0, bob: 0 };
  G.cam.yaw = yaw || 0; G.cam.pitch = 0.28;
}
function hurtPlayer(n, silent) {
  const p = G.p; if (!p || G.state !== 'play') return;
  p.hp -= n; G.dmgFlash = Math.min(1, (G.dmgFlash || 0) + n * 0.06);
  if (!silent) { SFX.hurt(); G.shake = Math.max(G.shake, 0.25); }
  if (p.hp <= 0) { p.hp = 0; playerDied(); }
}
function playerDied() {
  G.state = 'dead'; hornOn(false); saveGame();
  showDead();
}
function respawnPlayer() {
  const o = OUTPOSTS[0], p = G.p;
  p.hp = 60; p.hunger = Math.max(p.hunger, 60); p.thirst = Math.max(p.thirst, 60); p.stam = 100;
  const lost = Math.floor(G.inv.scrap * 0.2); G.inv.scrap -= lost;
  clearZombies();
  p.x = o.x + 4; p.z = o.z + 5; p.y = terrainH(p.x, p.z); p.vy = 0;
  G.foot = true;
  const c = G.car; c.x = o.x + 14; c.z = o.z + 14; c.y = terrainH(c.x, c.z); c.vx = c.vz = c.vy = c.vf = 0; c.h = 0.5; c.lastG = c.y;
  if (c.hp < c.st.maxHp * 0.3) c.hp = c.st.maxHp * 0.3;
  G.cam.yaw = 0; G.state = 'play'; closeModal();
  toast(L('Kül Kampı\'nda uyandın. Hurdanın %20\'sini kaybettin.', 'You woke up at Ash Camp. Lost 20% of your scrap.'), 'bad');
}
function updatePlayer(dt) {
  const p = G.p, cam = G.cam, m = p.model;
  p.fireCd -= dt;
  if (!G.foot) {
    const c = G.car; p.x = c.x; p.y = c.y; p.z = c.z; m.group.visible = false;
    return;
  }
  m.group.visible = !cam.fp;
  let mx = IN.mx, my = IN.my; const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  const moving = len > 0.08, gnd = terrainH(p.x, p.z);
  const sprint = IN.run && p.stam > 3 && moving;
  let sp = (sprint ? 6.4 : 3.5) * (len > 1 ? 1 : Math.max(len, 0.45));
  if (gnd < WATER_Y + 0.3) sp *= 0.5;
  if (moving) {
    const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw), rx = -Math.cos(cam.yaw), rz = Math.sin(cam.yaw);
    const dx = fx * my + rx * mx, dz = fz * my + rz * mx;
    const nx = p.x + dx * sp * dt, nz = p.z + dz * sp * dt;
    if (terrainH(nx, nz) > WATER_Y - 1.1) { p.x = nx; p.z = nz; }
    const ty = Math.atan2(dx, dz);
    p.yaw += angDiff(p.yaw, ty) * Math.min(1, dt * 12);
  }
  p.stam = clamp(p.stam + (sprint ? -18 : 12) * dt, 0, 100);
  if (IN.jump && p.onGround) { p.vy = 6.4; p.onGround = false; IN.jump = false; T.jump = false; }
  p.vy -= 22 * dt; p.y += p.vy * dt;
  const g = terrainH(p.x, p.z);
  if (p.y <= g) { p.y = g; p.vy = 0; p.onGround = true; } else p.onGround = p.y < g + 0.12;
  eachCollider(p.x, p.z, 2, col => {
    const dx = p.x - col.x, dz = p.z - col.z, d = Math.sqrt(dx * dx + dz * dz), min = col.r + 0.45;
    if (d < min && d > 0.001) { p.x += dx / d * (min - d); p.z += dz / d * (min - d); }
  });
  { // araba gövdesi
    const c = G.car, fx = Math.sin(c.h), fz = Math.cos(c.h);
    for (const off of [c.def.hl - 0.7, 0, -(c.def.hl - 0.7)]) {
      const px = c.x + fx * off, pz = c.z + fz * off, dx = p.x - px, dz = p.z - pz, d = Math.sqrt(dx * dx + dz * dz), min = c.def.hw + 0.55;
      if (d < min && d > 0.001) { p.x += dx / d * (min - d); p.z += dz / d * (min - d); }
    }
  }
  if (IN.fire) playerFire();
  p.walkT += dt * (moving ? (sprint ? 11 : 7.5) : 0);
  const sw = moving ? Math.sin(p.walkT) * (sprint ? 0.95 : 0.7) : 0;
  m.legL.rotation.x = sw; m.legR.rotation.x = -sw;
  m.arms.rotation.x = -sw * 0.5;
  p.bob = moving ? Math.abs(Math.sin(p.walkT)) * 0.06 : 0;
  m.group.position.set(p.x, p.y + p.bob, p.z); m.group.rotation.y = p.yaw;
  p.flashT -= dt;
}
function playerFire() {
  const p = G.p; if (p.fireCd > 0) return;
  const gun = p.ammo > 0;
  p.fireCd = gun ? 0.3 : 0.6;
  const range = gun ? 40 : 2.7;
  let best = null, bs = 1e9, bAng = 0;
  for (const z of G.zombies) {
    if (z.dead) continue;
    const dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz);
    if (d > range) continue;
    const a = Math.atan2(dx, dz), da = Math.abs(angDiff(G.cam.yaw, a));
    if (da > 0.65 && d > 2.2) continue;
    const sc = d + da * 12;
    if (sc < bs) { bs = sc; best = z; bAng = a; }
  }
  if (gun) {
    p.ammo--; SFX.shot(); G.shake = Math.max(G.shake, 0.07);
    puff(p.x + Math.sin(best ? bAng : G.cam.yaw) * 0.8, p.y + 1.25, p.z + Math.cos(best ? bAng : G.cam.yaw) * 0.8, 0, 0.2, 0, 0.09, 0.2, 0.5, 0xffe08a, 0.95, 0);
  } else { SFX.zhit(); if (p.ammo <= 0 && Math.random() < 0.1) hintFlash(L('Mermi bitti, sopa kullanıyorsun', 'Out of ammo, using a bat')); }
  if (best) {
    p.yaw = bAng;
    best.hp -= gun ? 27 : 22; best.hitT = 0.15;
    best.kx += Math.sin(bAng) * (gun ? 1.5 : 4); best.kz += Math.cos(bAng) * (gun ? 1.5 : 4);
    SFX.zhit();
    puff(best.x, best.y + 1.2, best.z, 0, 1, 0, 0.4, 0.15, 0.4, 0x8a1a1a, 0.8, 6);
    if (best.hp <= 0) killZombie(best, 'gun');
  } else p.yaw = G.cam.yaw;
}

/* ---------- Zombiler ---------- */
let spawnT = 2;
function zombieMax() { return [8, 13, 18][G.settings.quality] + (SKY.nightF > 0.5 ? 5 : 0); }
function removeZombie(z) { SCENE.remove(z.m.group); disposeObj(z.m.group); }
function clearZombies() { for (const z of G.zombies) removeZombie(z); G.zombies.length = 0; }
function spawnZombie() {
  const pos = posNow(), a = Math.random() * TAU, r = 55 + Math.random() * 35;
  const x = pos.x + Math.cos(a) * r, z = pos.z + Math.sin(a) * r, h = terrainH(x, z);
  if (h < WATER_Y + 0.8 || nearOutpost(x, z, 52)) return;
  const night = SKY.nightF > 0.5, rr = Math.random();
  let type = 'walker';
  if (rr < (night ? 0.28 : 0.12)) type = 'runner'; else if (rr > (night ? 0.9 : 0.95)) type = 'tank';
  const def = ZTYPES[type], m = buildZombie(type);
  SCENE.add(m.group);
  G.zombies.push({ type, def, x, z, y: h, yaw: Math.random() * TAU, hp: def.hp, m, walkT: Math.random() * 6, atkT: 0, dead: false, deadT: 0, state: 0, wanderT: 0, wy: 0, wMove: false, groanT: 2 + Math.random() * 6, kx: 0, kz: 0, hitT: 0 });
}
function killZombie(z, how) {
  if (z.dead) return;
  z.dead = true; z.deadT = 0; G.stats.kills++;
  const n = Math.floor(lerp(z.def.drop[0], z.def.drop[1] + 1, Math.random()));
  addScrap(n);
  if (Math.random() < 0.12) { G.p.ammo += 5; hintFlash(L('+5 mermi', '+5 ammo')); }
  if (Math.random() < 0.05) { G.inv.food++; hintFlash(L('+1 yemek', '+1 food')); }
  if (Math.random() < (z.type === 'tank' ? 0.3 : 0.06)) { const it = rollPart(Math.random, Math.hypot(z.x, z.z)); addPart(it.t, it.q); toast('+ ' + partLabel(it.t, it.q), 'good'); }
  for (let i = 0; i < 3; i++) puff(z.x, z.y + 0.9, z.z, (Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3, 0.6, 0.2, 0.5, 0x7a1010, 0.8, 7);
  if (G.contract && G.contract.type === 'hunt') { G.contract.progress++; if (G.contract.progress >= G.contract.need) completeContract(); }
}
function updateZombies(dt) {
  spawnT -= dt;
  if (spawnT <= 0) { spawnT = 1.2; let alive = 0; for (const z of G.zombies) if (!z.dead) alive++; if (alive < zombieMax() && G.state === 'play') spawnZombie(); }
  const pos = posNow(), c = G.car, night = SKY.nightF > 0.5;
  const driving = !G.foot, carMoving = driving && Math.abs(c.vf) > 4.5;
  const fx = Math.sin(c.h), fz = Math.cos(c.h);
  for (let i = G.zombies.length - 1; i >= 0; i--) {
    const z = G.zombies[i], dx = pos.x - z.x, dz = pos.z - z.z, dist = Math.hypot(dx, dz);
    if (z.dead) {
      z.deadT += dt;
      z.m.group.rotation.x = -1.45 * Math.min(1, z.deadT * 3);
      z.m.group.position.set(z.x, z.y - (z.deadT > 3 ? (z.deadT - 3) * 0.5 : 0), z.z);
      if (z.deadT > 5.5) { removeZombie(z); G.zombies.splice(i, 1); }
      continue;
    }
    if (dist > 150) { removeZombie(z); G.zombies.splice(i, 1); continue; }
    const so = nearOutpost(z.x, z.z, 36);
    if (so) { const ax = z.x - so.x, az = z.z - so.z, al = Math.hypot(ax, az) || 1; z.x += ax / al * 4 * dt; z.z += az / al * 4 * dt; z.state = 0; }
    const det = z.def.detect * (night ? 1.35 : 1) * (driving && c.engine ? 1.2 : 1);
    if (dist < det && !so) z.state = 1; else if (dist > det * 1.6) z.state = 0;
    let speed = 0;
    if (z.state === 1) {
      z.yaw += angDiff(z.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 6);
      speed = (dist < 22 || night) && z.type !== 'tank' ? z.def.run : z.def.speed;
      if (z.type === 'walker' && !night && dist >= 22) speed = z.def.speed;
    } else {
      z.wanderT -= dt;
      if (z.wanderT <= 0) { z.wanderT = 2 + Math.random() * 4; z.wy = Math.random() * TAU; z.wMove = Math.random() < 0.6; }
      if (z.wMove) { z.yaw += angDiff(z.yaw, z.wy) * Math.min(1, dt * 2); speed = z.def.speed * 0.4; }
    }
    const sc = z.def.scale;
    if (speed > 0 && !(z.state === 1 && dist < 1.1 * sc)) { z.x += Math.sin(z.yaw) * speed * dt; z.z += Math.cos(z.yaw) * speed * dt; }
    z.x += z.kx * dt; z.z += z.kz * dt; z.kx *= Math.exp(-dt * 6); z.kz *= Math.exp(-dt * 6);
    let gh = terrainH(z.x, z.z);
    if (gh < WATER_Y - 0.3) { z.x -= Math.sin(z.yaw) * speed * dt * 1.6; z.z -= Math.cos(z.yaw) * speed * dt * 1.6; z.yaw += 1.5; gh = Math.max(gh, WATER_Y - 0.3); }
    z.y = gh;
    eachCollider(z.x, z.z, 1.5, col => {
      const ddx = z.x - col.x, ddz = z.z - col.z, d = Math.sqrt(ddx * ddx + ddz * ddz), min = col.r + 0.4;
      if (d < min && d > 0.001) { z.x += ddx / d * (min - d); z.z += ddz / d * (min - d); z.yaw += 0.04; }
    });
    z.atkT -= dt;
    if (G.foot) {
      if (dist < 1.25 * sc + 0.35 && z.atkT <= 0) { z.atkT = 0.9; hurtPlayer(z.def.dmg * DIFF); }
    } else if (dist < c.def.hw + 1.1 && Math.abs(c.vf) < 4 && z.atkT <= 0) {
      z.atkT = 1.0; damageCar(2.2 * sc * c.st.dmgMul); G.shake = Math.max(G.shake, 0.15);
      if (Math.random() < 0.25) hurtPlayer(2.5 * DIFF);
    }
    if (carMoving) {
      const cr = c.def.hw + 0.2;
      for (const off of [c.def.hl - 0.5, 0, -(c.def.hl - 0.5)]) {
        const px = c.x + fx * off, pz = c.z + fz * off;
        if (Math.hypot(z.x - px, z.z - pz) < cr + 0.5 * sc) {
          const spd = Math.abs(c.vf);
          z.hp -= spd * spd * 0.9; z.hitT = 0.2;
          z.kx += c.vx * 0.7; z.kz += c.vz * 0.7;
          c.vx *= 0.93; c.vz *= 0.93;
          damageCar(0.25 * sc * sc * (spd / 10) * c.st.dmgMul); SFX.zhit(); G.shake = Math.max(G.shake, 0.18);
          if (z.hp <= 0) killZombie(z, 'car');
          break;
        }
      }
      if (z.dead) continue;
    }
    z.groanT -= dt;
    if (z.groanT <= 0) { z.groanT = 4 + Math.random() * 7; if (dist < 28) SFX.zomb(); }
    z.walkT += dt * (speed > 0 ? speed * 2.3 : 0.6);
    const sw = Math.sin(z.walkT) * (speed > 0 ? 0.8 : 0.1);
    z.m.legL.rotation.x = sw; z.m.legR.rotation.x = -sw; z.m.arms.rotation.x = Math.sin(z.walkT * 0.6) * 0.12;
    z.hitT -= dt;
    z.m.group.position.set(z.x, z.y, z.z);
    z.m.group.rotation.set(z.hitT > 0 ? -0.25 : 0, z.yaw, 0);
  }
}

/* ---------- Ganimet / etkileşim ---------- */
function addScrap(n) { G.inv.scrap += n; if (n > 0) G.stats.scrapTotal += n; }
function addInv(k, n) { G.inv[k] = (G.inv[k] || 0) + n; }
function updateWorldAnim(dt) {
  const pos = posNow();
  for (const lo of ACTIVE_LOOT) {
    if (lo.taken) continue;
    if (Math.abs(lo.x - pos.x) > 90 || Math.abs(lo.z - pos.z) > 90) continue;
    if (lo.by === undefined) lo.by = lo.mark.position.y;
    lo.mark.rotation.y += dt * 2; lo.mark.position.y = lo.by + Math.sin(G.t * 2 + lo.x) * 0.14;
  }
  for (const a of ACTIVE_ANIM) {
    if (a.type === 'flame') { a.mesh.scale.set(1 + 0.18 * Math.sin(G.t * 13), 1 + 0.3 * Math.sin(G.t * 9 + 1), 1 + 0.18 * Math.cos(G.t * 11)); }
  }
  if (G.towerMesh) { G.towerMesh.blink.visible = Math.sin(G.t * 4) > -0.2; }
}
function lootRewards(lo) {
  const r = Math.random, out = [];
  if (lo.kind === 'crate') {
    const s = 6 + Math.floor(r() * 21); addScrap(s); out.push(s + ' ' + L('hurda', 'scrap'));
    if (r() < 0.45) { addInv('food', 1); out.push(L('yemek', 'food')); }
    if (r() < 0.45) { addInv('water', 1); out.push(L('su', 'water')); }
    if (r() < 0.18) { addInv('med', 1); out.push(L('ilk yardım', 'medkit')); }
    if (r() < 0.32) { const a = 6 + Math.floor(r() * 7); G.p.ammo += a; out.push(a + ' ' + L('mermi', 'ammo')); }
    if (r() < 0.16) { addInv('can', 1); out.push(L('yakıt bidonu', 'fuel can')); }
    if (r() < 0.1) { addInv('kit', 1); out.push(L('tamir kiti', 'repair kit')); }
    if (r() < 0.2) { const it = rollPart(r, Math.hypot(lo.x, lo.z)); addPart(it.t, it.q); out.push(partLabel(it.t, it.q)); }
  } else {
    const s = 15 + Math.floor(r() * 31); addScrap(s); out.push(s + ' ' + L('hurda', 'scrap'));
    if (r() < 0.4) { addInv('can', 1); out.push(L('yakıt bidonu', 'fuel can')); }
    if (r() < 0.28) { addInv('kit', 1); out.push(L('tamir kiti', 'repair kit')); }
    if (r() < 0.35) { const a = 5 + Math.floor(r() * 8); G.p.ammo += a; out.push(a + ' ' + L('mermi', 'ammo')); }
    if (r() < 0.22) { addInv('food', 1); out.push(L('yemek', 'food')); }
    if (r() < 0.15) { addInv('med', 1); out.push(L('ilk yardım', 'medkit')); }
    for (let i = 0, n = r() < 0.4 ? 2 : 1; i < n; i++) { const it = rollPart(r, Math.hypot(lo.x, lo.z), 300); addPart(it.t, it.q); out.push(partLabel(it.t, it.q)); }
  }
  return out;
}
function openLoot(lo) {
  if (lo.kind === 'mission') {
    for (const it of lo.items) addPart(it.t, it.q);
    takeLoot(lo); SFX.pick();
    const names = {}; for (const it of lo.items) names[it.t] = (names[it.t] || 0) + 1;
    toast('+ ' + Object.keys(names).map(t => (names[t] > 1 ? names[t] + '× ' : '') + L(PART_TYPES[t].tr, PART_TYPES[t].en)).join(', ') + ' — ' + L('arabana tak (🔧)', 'fit it to your car (🔧)'), 'good');
    return;
  }
  if (lo.kind === 'part') { addPart(lo.item.t, lo.item.q); takeLoot(lo); SFX.pick(); toast('+ ' + partLabel(lo.item.t, lo.item.q), 'good'); return; }
  if (lo.kind === 'carwreck') {
    const cd = G.carData[lo.carId], d = CAR_DEFS[lo.carId];
    cd.own = true; cd.parts = shellParts(); cd.fuel = d.tank * 0.3; cd.hp = d.hp * 0.5; G.stats.cars++;
    takeLoot(lo); SFX.fix();
    toast(L(d.tr, d.en) + ' ' + L('senin! Herhangi bir karakolun garajından seç, eksik parçaları bulup tak.', 'is yours! Pick it at any outpost garage and find the missing parts.'), 'good');
    return;
  }
  const items = lootRewards(lo);
  takeLoot(lo); SFX.pick();
  toast('+ ' + items.join(', '), 'good');
}
function findInteract() {
  G.prompt = null; G.canExit = false;
  const pos = posNow();
  const o = nearOutpost(pos.x, pos.z, 40);
  G.nearOutpost = o && Math.hypot(o.x - pos.x, o.z - pos.z) < o.r ? o : null;
  if (G.state !== 'play') return;
  if (!G.foot) {
    const c = G.car;
    G.canExit = Math.abs(c.vf) < 6;
    if (G.nearOutpost && Math.abs(c.vf) < 12) G.prompt = { type: 'outpost', label: L('Garaj & Pazar', 'Garage & Market'), obj: G.nearOutpost };
    return;
  }
  const p = G.p;
  let best = null, bd = 1e9;
  for (const lo of ACTIVE_LOOT) {
    if (lo.taken) continue;
    const d = Math.hypot(lo.x - p.x, lo.z - p.z);
    if (d < (lo.kind === 'carwreck' ? 5 : 3.4) && d < bd) { bd = d; best = { type: 'loot', label: lo.kind === 'crate' ? L('Sandığı aç', 'Open crate') : lo.kind === 'mission' ? L('Parçaları al', 'Take the parts') : lo.kind === 'part' ? L('Al: ', 'Take: ') + partLabel(lo.item.t, lo.item.q) : lo.kind === 'carwreck' ? L('Terk edilmiş araç: ', 'Abandoned car: ') + L(CAR_DEFS[lo.carId].tr, CAR_DEFS[lo.carId].en) + L(' — sahiplen', ' — claim it') : L('Enkazı ara', 'Search wreck'), obj: lo }; }
  }
  const c = G.car, cd = Math.hypot(c.x - p.x, c.z - p.z);
  if (cd < 5.2 && cd - 1.0 < bd) {
    if (carNeedsParts()) best = { type: 'car', label: L('Araba: eksik parçaları tak 🔧', 'Car: fit the missing parts 🔧'), obj: c };
    else best = { type: 'car', label: L('Arabaya bin', 'Enter car'), obj: c };
    bd = cd - 1.0;
  }
  if (G.nearOutpost && !best) best = { type: 'outpost', label: L('Garaj & Pazar', 'Garage & Market'), obj: G.nearOutpost };
  G.prompt = best;
}
function doInteract() {
  const pr = G.prompt; if (!pr || G.state !== 'play') return;
  if (pr.type === 'loot') openLoot(pr.obj);
  else if (pr.type === 'car') {
    if (carNeedsParts()) showCarParts(); else enterCar();
  } else if (pr.type === 'outpost') { if (!G.foot) { /* garaj araçtayken de açılır */ } openGarage(pr.obj); }
}
function enterCar() {
  if (!G.foot) return;
  G.foot = false; G.cam.hLag = G.car.h; G.cam.off = 0; G.cam.mode = G.settings.camMode || 0; SFX.door();
  hornOn(false);
}
function exitCar() {
  if (G.foot) return;
  const c = G.car;
  if (Math.abs(c.vf) > 6) { toast(L('Önce yavaşla', 'Slow down first'), 'bad'); return; }
  const p = G.p, lx = Math.cos(c.h), lz = -Math.sin(c.h);
  p.x = c.x + lx * (c.def.hw + 1.4); p.z = c.z + lz * (c.def.hw + 1.4); p.y = terrainH(p.x, p.z); p.yaw = c.h; p.vy = 0;
  G.foot = true; G.cam.yaw = c.h; G.cam.pitch = 0.28; SFX.door(); hornOn(false);
}
function useItem(k) {
  const p = G.p, c = G.car, nearCar = !G.foot || Math.hypot(c.x - p.x, c.z - p.z) < 7;
  if (!(G.inv[k] > 0)) return false;
  if (k === 'food') { if (p.hunger > 96) { toast(L('Tok değilsin ki', 'You are not hungry'), 'bad'); return false; } p.hunger = Math.min(100, p.hunger + 38); p.hp = Math.min(100, p.hp + 3); SFX.eat(); }
  else if (k === 'water') { if (p.thirst > 96) { toast(L('Susamadın', 'You are not thirsty'), 'bad'); return false; } p.thirst = Math.min(100, p.thirst + 45); SFX.drink(); }
  else if (k === 'med') { if (p.hp > 97) { toast(L('Sağlığın zaten iyi', 'Health is already fine'), 'bad'); return false; } p.hp = Math.min(100, p.hp + 45); SFX.pick(); }
  else if (k === 'can') {
    if (!nearCar) { toast(L('Arabanın yanına git', 'Get next to the car'), 'bad'); return false; }
    if (c.fuel > c.st.tank - 5) { toast(L('Depo dolu', 'Tank is full'), 'bad'); return false; }
    c.fuel = Math.min(c.st.tank, c.fuel + 20); SFX.fix(); toast('+20 L ' + L('yakıt', 'fuel'), 'good');
  } else if (k === 'kit') {
    if (!nearCar) { toast(L('Arabanın yanına git', 'Get next to the car'), 'bad'); return false; }
    if (c.hp > c.st.maxHp * 0.95) { toast(L('Araç sağlam', 'Car is fine'), 'bad'); return false; }
    c.hp = Math.min(c.st.maxHp, c.hp + c.st.maxHp * 0.4); SFX.fix(); toast(L('Araç onarıldı', 'Car repaired'), 'good');
  }
  G.inv[k]--; return true;
}

/* ---------- Görevler ---------- */
function toStageText() {
  const q = G.quest;
  if (q.stage < 2) {
    const P = G.carData.pikap.parts, qs = questSlots(), got = qs.filter(k => P[k]).length;
    const miss = []; if (!P.eng) miss.push(L('motor', 'engine')); if (!P.bat) miss.push(L('akü', 'battery')); if (!P.pump) miss.push(L('yakıt pompası', 'fuel pump'));
    const nt = TIRE_SLOTS.filter(k => !P[k]).length; if (nt) miss.push(nt + ' ' + L('lastik', 'tires'));
    let best = null, bd = 1e9; const pos = posNow();
    for (const mw of MISSION_WRECKS) { if (G.looted.has(mw.id)) continue; const d = Math.hypot(mw.x - pos.x, mw.z - pos.z); if (d < bd) { bd = d; best = mw; } }
    const inv = G.parts.length ? L('\nÇantada parça var: arabaya tak (🔧)', '\nYou carry parts: fit them (🔧)') : '';
    return { text: L('Arabanı çalıştır: eksik parçaları bul ve tak', 'Get the car running: find and fit the missing parts') + ' (' + got + '/7)\n' + miss.join(', ') + inv, x: best && best.x, z: best && best.z };
  }
  if (q.stage === 2) { const o = OUTPOSTS[1]; return { text: L('İlk karakola sür: ', 'Drive to the first outpost: ') + o.name, x: o.x, z: o.z }; }
  const c = G.contract;
  if (c) {
    if (c.type === 'del') { const o = OUTPOSTS[c.to]; return { text: L('Paketi teslim et: ', 'Deliver the package: ') + o.name + '  (+' + c.reward + ')', x: o.x, z: o.z }; }
    if (c.type === 'hunt') return { text: L('Zombi avı: ', 'Zombie hunt: ') + c.progress + '/' + c.need + '  (+' + c.reward + ')', x: null, z: null };
    if (c.type === 'tower') return { text: L('Işık kulesini bul', 'Find the beacon tower') + '  (+' + c.reward + ')', x: c.x, z: c.z };
  }
  const pos = posNow(); let best = null, bd = 1e9;
  for (const o of OUTPOSTS) { const d = Math.hypot(o.x - pos.x, o.z - pos.z); if (d > o.r && d < bd) { bd = d; best = o; } }
  return { text: L('Serbest sürüş. En yakın karakol: ', 'Free roam. Nearest outpost: ') + (best ? best.name : '-'), x: best && best.x, z: best && best.z };
}
function genOffers(o) {
  const rng = mulberry32((hash2(o.id, G.stats.contracts, 77) * 4294967296) | 0), offers = [];
  const cand = OUTPOSTS.filter(q => q.id !== o.id).map(q => ({ q, d: Math.hypot(q.x - o.x, q.z - o.z) })).filter(e => e.d > 700 && e.d < 3800);
  if (cand.length) { const e = cand[Math.floor(rng() * cand.length)]; offers.push({ type: 'del', to: e.q.id, dist: e.d, reward: Math.round(50 + e.d * 0.055) }); }
  const need = 6 + Math.floor(rng() * 8); offers.push({ type: 'hunt', need, progress: 0, reward: 60 + need * 9 });
  for (let t = 0; t < 30; t++) {
    const a = rng() * TAU, dist = 700 + rng() * 800, x = o.x + Math.cos(a) * dist, z = o.z + Math.sin(a) * dist;
    if (terrainH(x, z) > WATER_Y + 2.5 && !nearOutpost(x, z, 80)) { offers.push({ type: 'tower', x, z, dist, reward: Math.round(85 + dist * 0.06) }); break; }
  }
  return offers;
}
function offersFor(o) { if (!G.offers[o.id]) G.offers[o.id] = genOffers(o); return G.offers[o.id]; }
function acceptOffer(o, i) {
  if (G.contract) { toast(L('Önce mevcut görevi bitir veya iptal et', 'Finish or cancel the current contract first'), 'bad'); return false; }
  const of = offersFor(o)[i]; if (!of) return false;
  G.contract = Object.assign({}, of, { from: o.id });
  if (of.type === 'tower') makeTower(of.x, of.z);
  SFX.pick(); toast(L('Görev alındı', 'Contract accepted'), 'good');
  return true;
}
function cancelContract() { removeTower(); G.contract = null; }
function completeContract() {
  const c = G.contract; if (!c) return;
  addScrap(c.reward); G.stats.contracts++; removeTower();
  if (Math.random() < 0.4) { addInv('can', 1); }
  G.contract = null; G.offers = {};
  SFX.money(); toast(L('Görev tamamlandı! +', 'Contract complete! +') + c.reward + ' ' + L('hurda', 'scrap'), 'good');
}
function makeTower(x, z) {
  removeTower();
  const y = terrainH(x, z), g = new THREE.Group(); g.position.set(x, y, z);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.5, 38, 8), new THREE.MeshLambertMaterial({ color: 0x8a8a90 })); body.position.y = 19; g.add(body);
  const blink = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a1a, fog: false })); blink.position.y = 39; g.add(blink);
  const beam = new THREE.Mesh(BEACON_GEO, BEACON_MAT); beam.position.y = 35; beam.scale.set(1.6, 1.4, 1.6); g.add(beam);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(4, 5, 1.2, 8), new THREE.MeshLambertMaterial({ color: 0x55555a })); base.position.y = 0.4; g.add(base);
  SCENE.add(g); G.towerMesh = { group: g, blink };
}
function removeTower() { if (G.towerMesh) { SCENE.remove(G.towerMesh.group); G.towerMesh = null; } }
let questT = 0;
function updateQuest(dt) {
  questT -= dt; if (questT > 0) return; questT = 0.25;
  const pos = posNow();
  for (const o of OUTPOSTS) {
    if (Math.hypot(o.x - pos.x, o.z - pos.z) < o.r * 1.1 && !G.stats.visited[o.id]) {
      G.stats.visited[o.id] = 1;
      if (!o.camp) { addScrap(15); toast(L('Keşfedildi: ', 'Discovered: ') + o.name + ' (+15)', 'good'); SFX.money(); }
      if (G.quest.stage === 2 && o.id === 1) { G.quest.stage = 3; addScrap(60); toast(L('İlk karakola ulaştın! +60 hurda', 'First outpost reached! +60 scrap'), 'good'); }
    }
  }
  const c = G.contract;
  if (c) {
    if (c.type === 'del') { const o = OUTPOSTS[c.to]; if (Math.hypot(o.x - pos.x, o.z - pos.z) < o.r * 0.9) completeContract(); }
    else if (c.type === 'tower') { if (Math.hypot(c.x - pos.x, c.z - pos.z) < 28) completeContract(); }
  }
}

/* ---------- Başarımlar ---------- */
const ACHS = [
  { id: 'part', tr: 'Parça avcısı (10 parça bul)', en: 'Part hunter (find 10 parts)', d: () => G.stats.ups >= 1 || G.parts.length >= 5 },
  { id: 'fix', tr: 'Tekrar yolda', en: 'Back on the road', d: () => G.quest.stage >= 2 },
  { id: 'km1', tr: '1 km yol', en: '1 km driven', d: () => G.stats.dist >= 1000 },
  { id: 'km10', tr: '10 km yol', en: '10 km driven', d: () => G.stats.dist >= 10000 },
  { id: 'km50', tr: '50 km yol', en: '50 km driven', d: () => G.stats.dist >= 50000 },
  { id: 's100', tr: 'Hız tutkunu (100 km/s)', en: 'Speedster (100 km/h)', d: () => G.stats.topSpeed >= 100 },
  { id: 's160', tr: 'Rüzgarı yar (160 km/s)', en: 'Wind breaker (160 km/h)', d: () => G.stats.topSpeed >= 160 },
  { id: 'k10', tr: '10 zombi', en: '10 zombies', d: () => G.stats.kills >= 10 },
  { id: 'k50', tr: '50 zombi', en: '50 zombies', d: () => G.stats.kills >= 50 },
  { id: 'k200', tr: 'Zombi kasırgası (200)', en: 'Zombie hurricane (200)', d: () => G.stats.kills >= 200 },
  { id: 'c1', tr: 'İlk görev', en: 'First contract', d: () => G.stats.contracts >= 1 },
  { id: 'c5', tr: 'Güvenilir kurye (5 görev)', en: 'Reliable courier (5)', d: () => G.stats.contracts >= 5 },
  { id: 'c15', tr: 'Yol efsanesi (15 görev)', en: 'Road legend (15)', d: () => G.stats.contracts >= 15 },
  { id: 'v5', tr: 'Gezgin (5 karakol)', en: 'Explorer (5 outposts)', d: () => Object.keys(G.stats.visited).length >= 5 },
  { id: 'v15', tr: 'Haritacı (15 karakol)', en: 'Cartographer (15 outposts)', d: () => Object.keys(G.stats.visited).length >= 15 },
  { id: 'rich', tr: 'Hurda kralı (1000)', en: 'Scrap king (1000)', d: () => G.stats.scrapTotal >= 1000 },
  { id: 'tune', tr: 'Tamirci (10 parça tak)', en: 'Mechanic (fit 10 parts)', d: () => G.stats.ups >= 10 },
  { id: 'cars', tr: 'Koleksiyoncu (3 araç bul)', en: 'Collector (find 3 cars)', d: () => G.stats.cars >= 3 },
  { id: 'night', tr: 'Gece sürücüsü', en: 'Night driver', d: () => G.stats.night >= 120 },
  { id: 'air', tr: 'Uçan araba', en: 'Flying car', d: () => G.stats.air >= 2 }
];
let achT = 0;
function checkAch(dt) {
  achT -= dt; if (achT > 0) return; achT = 1.5;
  for (const a of ACHS) if (!G.ach[a.id] && a.d()) { G.ach[a.id] = 1; toast('🏆 ' + L(a.tr, a.en), 'ach'); SFX.ach(); addScrap(20); }
}

/* ---------- Hayatta kalma ---------- */
function updateSurvival(dt) {
  const p = G.p;
  p.hunger = Math.max(0, p.hunger - dt * 100 / 1500); p.thirst = Math.max(0, p.thirst - dt * 100 / 1000);
  if (p.hunger <= 0 || p.thirst <= 0) hurtPlayer(dt * 1.6, true);
  else if (p.hp < 100 && p.hunger > 50 && p.thirst > 50) p.hp = Math.min(100, p.hp + dt * 0.5);
  if (p.hunger < 20 && !p.warnF) { p.warnF = true; toast(L('Karnın acıkıyor!', 'You are getting hungry!'), 'bad'); } if (p.hunger > 30) p.warnF = false;
  if (p.thirst < 20 && !p.warnW) { p.warnW = true; toast(L('Susuzluk başladı!', 'You are getting thirsty!'), 'bad'); } if (p.thirst > 30) p.warnW = false;
  G.dmgFlash = Math.max(0, (G.dmgFlash || 0) - dt * 1.6);
}

/* ---------- Yeni oyun / kayıttan yükleme ---------- */
function initNewGame() {
  G.looted = new Set(); G.inv = { scrap: 0, food: 1, water: 1, med: 0, can: 0, kit: 0 };
  G.carData = defaultCarData(); G.quest = { stage: 0 }; G.parts = []; clearDrops();
  G.contract = null; G.offers = {}; removeTower();
  G.stats = { dist: 0, kills: 0, scrapTotal: 0, topSpeed: 0, contracts: 0, air: 0, visited: {}, night: 0, ups: 0, cars: 1 };
  G.ach = {}; G.dayT = 0.33; G.weather = 'clear'; G.wInt = 0; G.wTarget = 0; G.wTimer = 120;
  clearZombies();
  spawnCar('pikap', -12, 16, 1.0);
  initPlayer(-14.5, 12, 0.6);
  G.foot = true;
}
function applySave(s) {
  G.looted = new Set(s.looted || []); G.inv = Object.assign({ scrap: 0, food: 1, water: 1, med: 0, can: 0, kit: 0 }, s.inv || {});
  const def = defaultCarData(); G.carData = def;
  for (const id of CAR_ORDER) if (s.carData && s.carData[id]) { const o = s.carData[id]; def[id] = Object.assign(def[id], o, { parts: Object.assign({}, o.parts || def[id].parts) }); }
  G.quest = s.quest || { stage: 0 }; if (G.quest.stage === 1) G.quest.stage = 2;
  G.parts = Array.isArray(s.parts) ? s.parts : []; clearDrops(); for (const d of (s.drops || [])) spawnDrop(d.x, d.z, d.t, d.q, d.id); G.contract = s.contract || null; G.offers = s.offers || {};
  G.stats = Object.assign(G.stats, s.stats || {}); G.stats.visited = (s.stats && s.stats.visited) || {};
  G.ach = s.ach || {}; G.dayT = s.dayT || 0.33;
  clearZombies(); removeTower();
  const c = s.car || { x: -12, z: 16, h: 1 };
  spawnCar(s.activeCar && CAR_DEFS[s.activeCar] ? s.activeCar : 'pikap', c.x, c.z, c.h);
  const p = s.p || { x: -14, z: 12, yaw: 0 };
  initPlayer(p.x, p.z, p.yaw);
  G.p.hp = Math.max(20, p.hp || 100); G.p.hunger = p.hunger == null ? 100 : p.hunger; G.p.thirst = p.thirst == null ? 100 : p.thirst; G.p.ammo = p.ammo == null ? 12 : p.ammo;
  G.foot = s.foot !== false;
  if (!G.foot) { G.p.x = c.x; G.p.z = c.z; }
  if (G.contract && G.contract.type === 'tower') makeTower(G.contract.x, G.contract.z);
}

/* ---------- Ana güncelleme ---------- */
function readInput() {
  const left = K.ArrowLeft || K.KeyA, right = K.ArrowRight || K.KeyD, up = K.ArrowUp || K.KeyW, down = K.ArrowDown || K.KeyS;
  let steer = (right ? 1 : 0) - (left ? 1 : 0);
  if (Math.abs(T.steer) > Math.abs(steer)) steer = T.steer;
  IN.steer = clamp(steer, -1, 1);
  IN.thr = Math.max(up ? 1 : 0, T.gas); IN.brk = Math.max(down ? 1 : 0, T.brake); IN.hand = (K.Space ? 1 : 0) || T.hand;
  IN.mx = clamp((right ? 1 : 0) - (left ? 1 : 0) + T.mx, -1, 1); IN.my = clamp((up ? 1 : 0) - (down ? 1 : 0) + T.my, -1, 1);
  IN.run = !!(K.ShiftLeft || K.ShiftRight || T.run);
  if ((K.Space && G.foot) || T.jump) IN.jump = true; else IN.jump = false;
  IN.fire = !!((K.KeyF && G.foot) || K.mouseFire || T.fire);
  IN.horn = !!(K.KeyH || T.horn);
}
function stepGame(dt) {
  G.t += dt;
  readInput();
  const pos = posNow();
  ensureChunks(pos.x, pos.z, 1);
  updateCar(dt);
  updatePlayer(dt);
  updateEnv(dt, pos.x, pos.z);
  updateZombies(dt);
  updateWorldAnim(dt);
  updateSurvival(dt);
  updateQuest(dt);
  findInteract();
  checkAch(dt);
  updateParticles(dt);
  hornOn(IN.horn && !G.foot);
  const c = G.car, drv = !G.foot;
  audioEngine(c.rpm, drv ? IN.thr : 0, c.engine, clamp(Math.abs(c.vf) / c.st.top, 0, 1.2), G.weather === 'storm' && G.wKind === 'rain' ? G.wInt : 0,
    drv && !c.air && Math.abs(c.vf) > 4 && c.surf !== 'snow' ? clamp((c.slip - 2.5) / 6, 0, 1) : 0);
  G.saveT += dt;
  if (G.saveT > 15) { G.saveT = 0; saveGame(); }
  updateCamera(dt, false);
  if (renderer.shadowMap.enabled) { sun.shadow.camera.updateProjectionMatrix(); }
}

'use strict';
// ================== OYUN DURUMU & MANTIK ==================
let S = null;
const G = {
  modalOpen: false, keys: {}, joy: { x: 0, y: 0 }, fx: [], warnT: {}, breakAcc: 0, stuckAcc: 0,
  flash: 0, prompt: null, nearVeh: null, nearImp: null, nearPet: null, nearStuck: null, run: false, stamina: 100, staminaLock: false, running: false, hudT: 0,
  npcs: [], transfers: [],
};
const DIRV = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

const TOWN_NAMES = { 1: 'Hasanbeyli', 2: 'Çamlık' };
const SALE_CATS = {
  tohum: 'Tohumlar', malzeme: 'Tarım Malzemeleri', mazot: 'Akaryakıt (Mazot)',
  giyim: 'Giyim & Şapka', makine: 'Makineler & Yedek Parça',
};
function makeTownEcon() {
  const e = { buyMod: { 1: 1, 2: 1 }, sellMod: { 1: 1, 2: 1 }, sale: { town: 0, cat: '', pct: 0 } };
  rollTownEcon(null, e);
  return e;
}
function rollTownEcon(rep, target) {
  const e = target || (S && S.econ);
  if (!e) return;
  // Uçurum olmadan ufak tefek günlük farklılıklar (±%5 civarı, bazen biri bazen diğeri avantajlı)
  e.buyMod[1] = Math.round(rnd(0.95, 1.05) * 100) / 100;
  e.buyMod[2] = Math.round(rnd(0.95, 1.05) * 100) / 100;
  e.sellMod[1] = Math.round(rnd(0.96, 1.06) * 100) / 100;
  e.sellMod[2] = Math.round(rnd(0.96, 1.06) * 100) / 100;
  if (Math.random() < 0.72) {
    const t = Math.random() < 0.5 ? 1 : 2;
    const cat = pick(Object.keys(SALE_CATS));
    const pct = Math.floor(rnd(8, 16));
    e.sale = { town: t, cat, pct };
    if (rep) rep.push(`🏷️ <b>${TOWN_NAMES[t]} İndirimi:</b> Bugün ${SALE_CATS[cat]} %${pct} indirimli!`);
  } else {
    e.sale = { town: 0, cat: '', pct: 0 };
  }
}
function dayAbs() { return (S.year - 1) * DAYS_PER_YEAR + S.season * DAYS_PER_SEASON + S.day; }
function P(price) { return Math.round(price * S.infl); }
function PT(price, cat, town) {
  const tw = town || (typeof UI !== 'undefined' && UI.town) || 1;
  const e = S && S.econ;
  let m = S.infl * (e && e.buyMod[tw] ? e.buyMod[tw] : 1);
  if (e && e.sale && e.sale.town === tw && e.sale.cat === cat) m *= (1 - e.sale.pct / 100);
  return Math.round(price * m);
}

// ---------- Yeni oyun ----------
function makeAnimal(s, type) {
  const pen = World.pens[ANIMALS[type].building];
  return {
    id: s.nextId++, type, name: pick(ANIMAL_NAMES), age: type === 'tavuk' ? 12 : 30, health: 90, happy: 70,
    fed: false, watered: false, petted: false, sick: false,
    px: rnd(pen.x0 + 0.3, pen.x1 + 0.7) * TILE, py: rnd(pen.y0 + 0.6, pen.y1 + 0.9) * TILE, tx: 0, ty: 0, face: 1, moving: false, wait: 0,
  };
}
function makePet(s, type, x, y, name) {
  return {
    id: s.nextId++, type, name: name || PETS[type].defName,
    x: x !== undefined ? x : 6.5 * TILE, y: y !== undefined ? y : 30.2 * TILE,
    face: 1, sitting: true, moving: false, hunger: 85, thirst: 85, happy: 80,
    voiceT: rnd(5, 12), bubble: '', bubbleT: 0,
  };
}
function newGameState() {
  const s = {
    v: 1, mapVer: 3, day: 1, season: 0, year: 1, time: DAY_START, money: 250000, energy: 100,
    infl: 1, landIndex: 1,
    player: { x: 5.5 * TILE, y: 30 * TILE, dir: 'down', walk: 0 },
    char: defaultChar(), wardrobe: defaultWardrobe(), farmName: 'ÇİFTLİK EVİ',
    house: { tier: 'kulube', cond: 85, paint: '#e8d5b0', roofPaint: '#a0412d' },
    ownedHouses: ['ev_baslangic'], activeHome: 'ev_baslangic',
    houseMats: { tamir_malzeme: 0, boya_kutusu: 0, cati_boya: 0 },
    inv: {}, seeds: {}, sup: { yem: 150, gubre: 20, ilac: 0 }, parts: { lastik: 1, kayis: 0, aku: 0, yag_filtre: 0, tamir_kiti: 0 }, decorInv: { korkuluk: 1, cicek: 2 },
    trees: {}, saplings: {}, saplingSel: 'elma', manavUsed: {},
    pets: [], petInv: { mama: 5, oyuncak: 0 },
    can: 40, canMax: 40,
    fields: {}, owned: World.parcels.map((p, i) => i === 0),
    vehicles: [], implements: [], nextId: 1,
    animals: [], ahirCap: 8, kumesCap: 12, pending: { ahir: {}, kumes: {} }, autoWater: { ahir: false, kumes: false },
    decor: {}, fuelTank: 300, fuelTankMax: 1000,
    bank: { deposit: 0, loans: [], history: [] }, insuranceUntil: 0,
    priceMult: {}, prevMult: {}, animalMult: {},
    weather: { now: 'gunesli', rained: false, forecast: [], dry: 0 },
    econ: makeTownEcon(), muhtarGiftDay: { 1: -10, 2: -10 },
    tool: 'hoe', seedSel: 'bugday', decorSel: 'korkuluk',
    inVehicle: null, stats: { harvestKg: 0, earned: 0, spent: 0, days: 0 },
  };
  for (const k in CROPS) { s.inv[k] = 0; s.seeds[k] = 0; s.priceMult[k] = 1; s.prevMult[k] = 1; }
  for (const k in PRODUCTS) { s.inv[k] = 0; s.priceMult[k] = 1; s.prevMult[k] = 1; }
  for (const k in ANIMALS) s.animalMult[k] = 1;
  s.seeds.bugday = 40; s.seeds.patates = 10;
  const tr = { id: s.nextId++, type: 'traktor_eski', x: 13.5 * TILE, y: 29.6 * TILE, dir: 'right', fuel: 50, cond: 65, hours: 1240, oilAt: 1300, broken: null, attached: null, lowered: false, kmh: 0, stored: true };
  s.vehicles.push(tr);
  s.implements.push(
    { id: s.nextId++, type: 'pulluk_1', cond: 75, broken: null, x: 11 * TILE, y: 32 * TILE, dir: 'up', stored: true },
    { id: s.nextId++, type: 'mibzer_1', cond: 85, broken: null, x: 13.8 * TILE, y: 32 * TILE, dir: 'up', stored: true },
    { id: s.nextId++, type: 'pulverizator_1', cond: 85, broken: null, x: 16.5 * TILE, y: 32 * TILE, dir: 'up', stored: true }
  );
  for (let i = 0; i < 4; i++) s.animals.push(makeAnimal(s, 'tavuk'));
  s.weather.forecast = [rollWeather(0), rollWeather(0), rollWeather(0)];
  return s;
}
function migrateState(s) {
  const d = newGameState();
  for (const k in d) if (s[k] === undefined) s[k] = d[k];
  for (const k in d.inv) if (s.inv[k] === undefined) s.inv[k] = 0;
  for (const k in d.seeds) if (s.seeds[k] === undefined) s.seeds[k] = 0;
  for (const k in d.priceMult) { if (s.priceMult[k] === undefined) s.priceMult[k] = 1; if (s.prevMult[k] === undefined) s.prevMult[k] = 1; }
  if (!s.char) s.char = defaultChar();
  if (!Array.isArray(s.wardrobe)) s.wardrobe = defaultWardrobe();
  if (!s.farmName) s.farmName = 'ÇİFTLİK EVİ';
  if (!s.parts) s.parts = { lastik: 0, kayis: 0, aku: 0, yag_filtre: 0, tamir_kiti: 0 };
  for (const k in SPARE_PARTS) if (s.parts[k] === undefined) s.parts[k] = 0;
  if (!s.petInv) s.petInv = { mama: 0, oyuncak: 0 };
  if (!Array.isArray(s.pets)) s.pets = [];
  if (!s.econ) s.econ = makeTownEcon();
  if (!s.muhtarGiftDay) s.muhtarGiftDay = { 1: -10, 2: -10 };
  if (!s.house) s.house = { tier: 'kulube', cond: 85, paint: '#e8d5b0', roofPaint: '#a0412d' };
  if (!Array.isArray(s.ownedHouses) || !s.ownedHouses.length) s.ownedHouses = ['ev_baslangic'];
  if (!s.activeHome) s.activeHome = 'ev_baslangic';
  if (!s.houseMats) s.houseMats = { tamir_malzeme: 0, boya_kutusu: 0, cati_boya: 0 };
  if (!s.trees) s.trees = {};
  if (!s.saplings) s.saplings = {};
  if (!s.saplingSel) s.saplingSel = 'elma';
  if (!s.manavUsed) s.manavUsed = {};
  for (const v of s.vehicles) { if (v.kmh === undefined) v.kmh = 0; delete v.rev; }
  for (const imp of s.implements) {
    if (imp.type === 'pulluk') imp.type = 'pulluk_1';
    if (imp.type === 'mibzer') imp.type = 'mibzer_1';
    if (imp.type === 'pulverizator') imp.type = 'pulverizator_1';
    if (imp.x === undefined || imp.y === undefined || s.mapVer !== 3) {
      const sp = freeDepotSpot(s.implements);
      imp.x = sp.x; imp.y = sp.y; imp.dir = 'up';
    }
  }
  while (s.owned.length < World.parcels.length) s.owned.push(false);
  if (s.mapVer !== 3) {
    s.mapVer = 3;
    s.player.x = 5.5 * TILE; s.player.y = 30 * TILE;
    s.vehicles.forEach((v, i) => { v.x = (12 + i * 2.5) * TILE; v.y = 29.6 * TILE; });
    s.animals.forEach(a => {
      const pen = World.pens[ANIMALS[a.type].building];
      a.px = rnd(pen.x0 + 0.3, pen.x1 + 0.7) * TILE; a.py = rnd(pen.y0 + 0.6, pen.y1 + 0.9) * TILE; a.tx = 0;
    });
  }
  return s;
}
function isAttached(impId) { return S.vehicles.some(v => v.attached === impId); }
function freeDepotSpot(list) {
  const imps = (list || (S ? S.implements : [])).filter(i => !i.stored);
  const dp = World.depot;
  for (let y = dp.y1; y >= dp.y0; y--) {
    for (let x = dp.x0 + 1; x <= dp.x1; x += 2.6) {
      const px = x * TILE, py = y * TILE;
      if (!imps.some(i => i.x !== undefined && Math.hypot(i.x - px, i.y - py) < TILE * 1.5)) return { x: px, y: py };
    }
  }
  return { x: (dp.x0 + 1) * TILE, y: dp.y1 * TILE };
}
function saveGame(silent) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); if (!silent) toast('💾 Oyun kaydedildi.', 'good'); }
  catch (e) { toast('Kayıt başarısız: ' + e.message, 'bad'); }
}
function loadGame() {
  try { const raw = localStorage.getItem(SAVE_KEY); if (!raw) return false; S = migrateState(JSON.parse(raw)); return true; }
  catch (e) { console.error(e); return false; }
}
function hasSave() { return !!localStorage.getItem(SAVE_KEY); }

// ---------- Para ----------
function logTx(a, d) { S.bank.history.unshift({ day: dayAbs(), a: Math.round(a), d }); if (S.bank.history.length > 80) S.bank.history.length = 80; }
function spend(amount, desc) {
  if (S && S.admin) { logTx(0, '[ADMIN] ' + desc); return true; }
  amount = Math.round(amount);
  if (S.money < amount) { toast(`Yetersiz nakit! Gereken: ${fmt(amount)}`, 'bad'); return false; }
  S.money -= amount; S.stats.spent += amount; logTx(-amount, desc); return true;
}
function earn(amount, desc) { amount = Math.round(amount); S.money += amount; S.stats.earned += amount; logTx(amount, desc); if (amount > 0 && typeof SFX !== 'undefined') SFX.coin(); }

// ---------- Değerler ----------
function parcelArea(p) { return p.tiles * TILE_M2 / 1000; } // dekar
function landValue(p) { return parcelArea(p) * BASE_LAND_PRICE * p.quality * slopeValueFactor(p.slope) * S.landIndex; }
function machineValue(o) { const m = MACHINES[o.type]; return m.price * S.infl * (0.35 + 0.55 * o.cond / 100) - (o.broken ? o.broken.c * S.infl : 0); }
function animalValue(a) { const A = ANIMALS[a.type]; return A.price * S.animalMult[a.type] * S.infl * (0.5 + 0.5 * a.health / 100) * (a.age < 5 ? 0.7 : 1) * (a.sick ? 0.6 : 1); }
function sellPrice(key, town) {
  const it = itemInfo(key);
  const twMod = town && S && S.econ && S.econ.sellMod[town] ? S.econ.sellMod[town] : 1;
  return it.price * S.priceMult[key] * S.infl * twMod;
}
function totalDebt(type) { return S.bank.loans.filter(l => !type || l.type === type).reduce((s, l) => s + l.bal, 0); }
function assets() {
  let land = 0, mach = 0, anim = 0, inv = 0;
  World.parcels.forEach((p, i) => { if (S.owned[i]) land += landValue(p); });
  S.vehicles.forEach(v => { if (!v.rented) mach += machineValue(v); }); S.implements.forEach(v => mach += machineValue(v));
  S.animals.forEach(a => anim += animalValue(a));
  for (const k in S.inv) if (S.inv[k] > 0) inv += S.inv[k] * sellPrice(k);
  return { land, mach, anim, inv, cash: S.money, deposit: S.bank.deposit, debt: totalDebt() };
}
function netWorth() { const a = assets(); return a.land + a.mach + a.anim + a.inv + a.cash + a.deposit - a.debt; }
function farmBeauty() {
  let b = (S.house && HOUSES[S.house.tier] ? HOUSES[S.house.tier].beauty : 0);
  for (const k in S.decor) b += DECOR[S.decor[k].t].beauty;
  return Math.round(b * 10) / 10;
}
function ownedDekar() { return World.parcels.reduce((s, p, i) => s + (S.owned[i] ? parcelArea(p) : 0), 0); }

// ---------- Tarla ----------
function fkey(x, y) { return x + ',' + y; }
function ownedField(x, y) { const pi = parcelIdx(x, y); return pi >= 0 && S.owned[pi]; }
function getField(x, y) { const k = fkey(x, y); let f = S.fields[k]; if (!f) { f = { p: false, wet: false, fert: false, crop: null }; S.fields[k] = f; } return f; }
function peekField(x, y) { return S.fields[fkey(x, y)]; }
function plant(f, t) { f.crop = { t, g: 0, dry: 0, fert: !!f.fert, pest: false, dmg: 0, ripe: 0, dead: false }; f.fert = false; }
function harvestTile(x, y, f, harvesterVeh) {
  const c = CROPS[f.crop.t], p = World.parcels[parcelIdx(x, y)];
  let kg = c.yield * p.quality * slopeYieldFactor(p.slope) * (f.crop.fert ? 1.3 : 1) * (f.crop.pest ? 0.5 : 1) * (1 - f.crop.dmg) * rnd(0.9, 1.1);
  kg = Math.round(kg * 10) / 10;
  if (harvesterVeh) {
    if (!harvesterVeh.cargo) harvesterVeh.cargo = { crop: null, kg: 0 };
    const cap = MACHINES[harvesterVeh.type].grainCap || 3500;
    harvesterVeh.cargo.crop = f.crop.t;
    harvesterVeh.cargo.kg = Math.min(cap, Math.round((harvesterVeh.cargo.kg + kg) * 10) / 10);
    addFx(x, y, `+${fmtN(kg)} kg`, '#fff27a');
  } else {
    S.inv[f.crop.t] += kg;
    addFx(x, y, `+${fmtN(kg)} kg`, '#fff27a');
  }
  S.stats.harvestKg += kg;
  if (c.straw) S.inv.saman += Math.round(c.straw * rnd(0.8, 1.1));
  if (c.regrow) { f.crop.g = c.days - c.regrow; f.crop.ripe = 0; f.crop.dmg = 0; f.crop.fert = false; }
  else { f.crop = null; f.p = false; }
  return kg;
}
function addFx(tx, ty, text, col) { if (G.fx.length > 40) return; G.fx.push({ x: (tx + 0.5) * TILE, y: ty * TILE, text, col: col || '#fff', t: 0 }); }
function warnOnce(key, msg, type) { const now = performance.now(); if (!G.warnT[key] || now - G.warnT[key] > 4000) { G.warnT[key] = now; toast(msg, type || 'warn'); } }

// ---------- Çarpışma ----------
function solidTile(tx, ty, veh) {
  const t = tileAt(tx, ty);
  if (SOLID.has(t)) return true;
  if (veh && t === T.PEN) return true;
  const d = S.decor[fkey(tx, ty)];
  if (d && DECOR[d.t].solid) return true;
  if (S.trees && S.trees[fkey(tx, ty)]) return true;
  return false;
}
function blockedAt(px, py, hw, hTop, hBot, veh) {
  const pts = [[px - hw, py - hTop], [px + hw, py - hTop], [px - hw, py + hBot], [px + hw, py + hBot]];
  for (const [x, y] of pts) if (solidTile(Math.floor(x / TILE), Math.floor(y / TILE), veh)) return true;
  return false;
}
function findFreePos(px, py, veh) {
  const hw = veh ? 5 : 3.2, ht = veh ? 4 : 2.5, hb = veh ? 3.5 : 1;
  if (!blockedAt(px, py, hw, ht, hb, veh)) return { x: px, y: py };
  const baseTx = Math.floor(px / TILE), baseTy = Math.floor(py / TILE);
  for (let r = 1; r <= 6; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const nx = (baseTx + dx + 0.5) * TILE, ny = (baseTy + dy + 0.5) * TILE;
        if (!blockedAt(nx, ny, hw, ht, hb, veh)) return { x: nx, y: ny };
      }
    }
  }
  return activeHomeDoor();
}
function tryMove(e, dx, dy, veh) {
  const hw = veh ? 5 : 3.2, ht = veh ? 4 : 2.5, hb = veh ? 3.5 : 1;
  // Eğer karakter veya araç halihazırda bir engelin içine sıkıştıysa anında en yakın boş noktaya kurtar
  if (blockedAt(e.x, e.y, hw, ht, hb, veh)) {
    const fp = findFreePos(e.x, e.y, veh);
    e.x = fp.x; e.y = fp.y;
  }
  if (dx) {
    if (!blockedAt(e.x + dx, e.y, hw, ht, hb, veh)) e.x += dx;
    else {
      // Köşeye takılmamak için hafifçe kaydır
      const step = Math.min(Math.abs(dx), 2.5);
      if (!blockedAt(e.x + dx, e.y - 4, hw, ht, hb, veh)) e.y -= step;
      else if (!blockedAt(e.x + dx, e.y + 4, hw, ht, hb, veh)) e.y += step;
    }
  }
  if (dy) {
    if (!blockedAt(e.x, e.y + dy, hw, ht, hb, veh)) e.y += dy;
    else {
      const step = Math.min(Math.abs(dy), 2.5);
      if (!blockedAt(e.x - 4, e.y + dy, hw, ht, hb, veh)) e.x -= step;
      else if (!blockedAt(e.x + 4, e.y + dy, hw, ht, hb, veh)) e.x += step;
    }
  }
}

// ---------- Ana güncelleme ----------
function curVehicle() { return S.inVehicle ? S.vehicles.find(v => v.id === S.inVehicle) : null; }
function getImpl(id) { return S.implements.find(i => i.id === id); }

function update(dt) {
  if (!S || G.modalOpen || !G.running) return;
  dt = Math.min(dt, 0.1);
  const prevH = Math.floor(S.time / 60);
  const ts = (S.admin && S.timeScale) ? S.timeScale : 1;
  S.time += dt * MIN_PER_SEC * ts;
  const h = Math.floor(S.time / 60);
  if (h !== prevH) hourTick(h);
  if (S.time >= DAY_END) { passOut(); return; }
  const mv = getMoveVector();
  if (S.inVehicle) updateVehicle(dt, mv); else updatePlayer(dt, mv);
  updateCargoTransfers(dt);
  updateAnimals(dt);
  updatePets(dt);
  updateNpcs(dt);
  if (typeof SFX !== 'undefined') SFX.updateAmbient(dt);
  for (const f of G.fx) f.t += dt;
  G.fx = G.fx.filter(f => f.t < 1.4);
  if (G.flash > 0) G.flash -= dt * 3;
  // istem (prompt) hesapla
  G.prompt = null; G.nearVeh = null; G.nearImp = null; G.nearPet = null; G.nearStuck = null;
  if (!S.inVehicle) {
    const b = nearDoor(); if (b) G.prompt = { type: 'door', b };
    G.nearVeh = nearVehicle();
    G.nearPet = nearPet();
  } else {
    const v = curVehicle();
    if (v && !v.attached) G.nearImp = nearImplement(v);
    if (v && !v.stuck && MACHINES[v.type].kind === 'tractor') G.nearStuck = nearStuckVehicle(v);
    if (v) {
      for (const stType of ['istasyon', 'istasyon2']) {
        const st = buildingByType(stType);
        if (st && Math.hypot((st.door.x + 0.5) * TILE - v.x, (st.door.y + 0.8) * TILE - v.y) < TILE * 2.2) {
          G.prompt = { type: 'door', b: st };
          break;
        }
      }
      if (!G.prompt && v.attached) {
        const imp = getImpl(v.attached);
        if (imp && MACHINES[imp.type].op === 'trailer' && imp.cargo && imp.cargo.kg > 0.1) {
          for (const bType of ['garaj', 'market', 'market2']) {
            const b = buildingByType(bType);
            if (b && Math.hypot((b.door.x + 0.5) * TILE - v.x, (b.door.y + 0.8) * TILE - v.y) < TILE * 3.0) {
              G.prompt = { type: 'unload', imp, b };
              break;
            }
          }
        }
      }
    }
  }
}

function updatePlayer(dt, mv) {
  const p = S.player;
  const moving = !!(mv.x || mv.y);
  const wantRun = (G.run || G.keys['ShiftLeft'] || G.keys['ShiftRight']) && S.energy > 0 && !G.staminaLock;
  const sprinting = wantRun && moving && G.stamina > 0;
  let sp = (sprinting ? 4.3 : 2.7) * TILE * dt;
  if (S.energy <= 0) { sp *= 0.6; G.run = false; }
  if (moving) {
    p.walk += dt * (sprinting ? 1.4 : 0.9);
    if (Math.abs(mv.x) > Math.abs(mv.y)) p.dir = mv.x > 0 ? 'right' : 'left'; else p.dir = mv.y > 0 ? 'down' : 'up';
    tryMove(p, mv.x * sp, mv.y * sp, false);
  } else p.walk = 0;

  if (sprinting) {
    G.stamina = Math.max(0, G.stamina - dt * 22);
    S.energy = Math.max(0, S.energy - dt * 0.4);
    if (G.stamina <= 0) {
      G.staminaLock = true;
      G.run = false;
      warnOnce('stamina', '😮‍💨 Nefes nefese kaldın! Biraz dinlenince tekrar koşabilirsin.');
    }
  } else {
    const regen = moving ? 16 : 28;
    G.stamina = Math.min(100, G.stamina + dt * regen);
    if (G.staminaLock && G.stamina >= 25) G.staminaLock = false;
  }
}
function toggleRun() {
  if (!S || S.inVehicle) return;
  if (!G.run && S.energy <= 0) { toast('😫 Enerjin bitti, koşamazsın!', 'bad'); return; }
  if (!G.run && G.staminaLock) { toast('😮‍💨 Biraz soluklan, hemen koşabilirsin.', 'warn'); return; }
  G.run = !G.run;
  updateHUD();
  toast(G.run ? '🏃 Hızlı koşma açık.' : '🚶 Normal yürüyüş.');
}

function updateVehicle(dt, mv) {
  const v = curVehicle(); if (!v) { S.inVehicle = null; return; }
  const m = MACHINES[v.type];
  let sp = m.speed * TILE * dt;
  if (v.wheels === 'krom' && !v.lowered) sp *= 1.08;
  if (v.broken) sp *= 0.35;
  if (WEATHER[S.weather.now].wet && m.style !== 'tracked') sp *= (v.wheels === 'genis' ? 0.96 : 0.85);
  if (v.lowered) sp *= (m.workMult || 0.42); // Beygir gücüne göre ekim/sürme hızı
  const pi = parcelIdx(Math.floor(v.x / TILE), Math.floor(v.y / TILE));
  if (pi >= 0 && m.style !== 'tracked') {
    const sf = v.wheels === 'genis' || (m.hp || 0) >= 200 ? 0.007 : 0.015;
    sp *= 1 - World.parcels[pi].slope * sf;
  }
  v.moving = false;
  if (!(mv.x || mv.y)) {
    v.kmh = Math.max(0, (v.kmh || 0) - dt * 55);
    return;
  }
  if (v.stuck) {
    v.kmh = 0;
    warnOnce('stuck', '🚜💦 Tarlaya saplandın! Daha büyük bir traktörle önüne gelip ⛓️ (T) ile zincir takıp çek!', 'bad');
    return;
  }
  if (v.fuel <= 0) { v.kmh = 0; warnOnce('fuel', '⛽ Yakıt bitti! Araç panelinden bidonla yakıt getirebilirsin.', 'bad'); return; }
  let dx = 0, dy = 0;
  if (Math.abs(mv.x) > Math.abs(mv.y)) { dx = Math.sign(mv.x); v.dir = dx > 0 ? 'right' : 'left'; }
  else { dy = Math.sign(mv.y); v.dir = dy > 0 ? 'down' : 'up'; }
  const ox = v.x, oy = v.y;
  if (v.towing) sp *= 0.6; // Çekerken yükten dolayı yavaşlar
  tryMove(v, dx * sp, dy * sp, true);
  // Sıra düzgün olsun diye dik eksende karo ortasına hizala
  const k = Math.min(1, dt * 6);
  if (dx) { const ty = Math.floor(v.y / TILE) * TILE + TILE / 2; if (!blockedAt(v.x, v.y + (ty - v.y) * k, 5, 4, 3.5, true)) v.y += (ty - v.y) * k; }
  else { const tx = Math.floor(v.x / TILE) * TILE + TILE / 2; if (!blockedAt(v.x + (tx - v.x) * k, v.y, 5, 4, 3.5, true)) v.x += (tx - v.x) * k; }
  const dist = Math.hypot(v.x - ox, v.y - oy) / TILE;
  const targetKmh = dt > 0 ? (dist / dt) * 8.0 : 0;
  v.kmh = (v.kmh || 0) + (targetKmh - (v.kmh || 0)) * Math.min(1, dt * 10);
  if (dist > 0) {
    v.moving = true;
    v.fuel = Math.max(0, v.fuel - dist * 0.03 * m.fuelUse);
    v.cond = Math.max(0, v.cond - dist * 0.003 * m.wear);
    v.hours += dt * MIN_PER_SEC / 60;
    vehicleWork(v);
    breakdownCheck(dt, v);
    // Çeki zinciriyle saplanan traktörü çekme
    if (v.towing) {
      const sv = S.vehicles.find(x => x.id === v.towing && !x.stored);
      if (!sv || !sv.stuck) { v.towing = null; }
      else {
        const tdx = v.x - sv.x, tdy = v.y - sv.y, td = Math.hypot(tdx, tdy);
        if (td > 26) {
          const pull = td - 26;
          sv.x += tdx / td * pull; sv.y += tdy / td * pull;
          sv.dir = Math.abs(tdx) > Math.abs(tdy) ? (tdx > 0 ? 'right' : 'left') : (tdy > 0 ? 'down' : 'up');
        }
        sv.stuckPulled = (sv.stuckPulled || 0) + dist;
        if (sv.stuckPulled >= 2.2 || tileAt(Math.floor(sv.x / TILE), Math.floor(sv.y / TILE)) !== T.FIELD) {
          sv.stuck = false; sv.stuckPulled = 0; v.towing = null;
          if (typeof SFX !== 'undefined') SFX.hitch();
          toast(`🎉 ${MACHINES[sv.type].name} çamurdan kurtarıldı! Zincir çözüldü.`, 'good');
        }
      }
    }
    // Yağmur / kar / fırtınada tarlaya saplanma (yalnızca 2+ traktör varsa ve daha güçlü traktör mevcutsa, 350'lik Paletli hariç!)
    const hasRescue = S.vehicles.filter(x => MACHINES[x.type].kind === 'tractor').length >= 2
      && S.vehicles.some(x => MACHINES[x.type].kind === 'tractor' && (MACHINES[x.type].hp || 65) > (m.hp || 65));
    if (hasRescue && !v.towing && v.type !== 'traktor_paletli' && tileAt(Math.floor(v.x / TILE), Math.floor(v.y / TILE)) === T.FIELD && ['yagmurlu', 'firtina', 'dolu', 'kar'].includes(S.weather.now)) {
      G.stuckAcc += dt;
      if (G.stuckAcc >= 1) {
        G.stuckAcc = 0;
        let ch = ['firtina', 'kar'].includes(S.weather.now) ? 0.16 : 0.10;
        if (v.wheels === 'genis') ch *= 0.65;
        if (Math.random() < ch) {
          v.stuck = true; v.stuckPulled = 0; v.lowered = false; v.kmh = 0; v.moving = false;
          if (typeof SFX !== 'undefined') SFX.breakdown();
          toast(`🚜💦 ${m.name} tarlaya saplandı! Daha büyük bir traktörle önüne gelip ⛓️ (T) ile zincir takıp çek!`, 'bad');
        }
      }
    }
  }
}

function rowOffsets(w) {
  if (w <= 1) return [0];
  if (w === 2) return [0, 1];
  if (w === 3) return [-1, 0, 1];
  if (w === 4) return [-1, 0, 1, 2];
  return [-2, -1, 0, 1, 2];
}
function vehicleWork(v) {
  if (!v.lowered || v.broken) return;
  const m = MACHINES[v.type];
  const imp = getImpl(v.attached);
  if (!imp || imp.broken) return;
  let op, rows;
  if (m.kind === 'harvester') {
    if (MACHINES[imp.type].op !== 'header') return;
    op = 'harvest'; rows = MACHINES[imp.type].width || 2;
  } else {
    op = MACHINES[imp.type].op; rows = MACHINES[imp.type].width || 1;
  }
  const cx = Math.floor(v.x / TILE), cy = Math.floor(v.y / TILE);
  const d = DIRV[v.dir], s = op === 'harvest' ? 1 : -1;
  const bx = cx + d.x * s, by = cy + d.y * s, px = -d.y, py = d.x;
  let worked = 0;
  for (const k of rowOffsets(rows)) if (workTile(op, bx + px * k, by + py * k, v, imp)) worked++;
  if (worked) {
    const pi = parcelIdx(bx, by), sf = pi >= 0 ? slopeWorkFactor(World.parcels[pi].slope) : 1;
    const wetF = WEATHER[S.weather.now].wet ? 1.4 : 1;
    const oilF = v.hours > v.oilAt ? 2 : 1;
    const tireWear = v.wheels === 'cift' ? 0.75 : 1;
    v.fuel = Math.max(0, v.fuel - worked * 0.07 * m.fuelUse * sf);
    v.cond = Math.max(0, v.cond - worked * 0.025 * m.wear * sf * wetF * oilF * tireWear);
    if (imp) imp.cond = Math.max(0, imp.cond - worked * 0.03 * MACHINES[imp.type].wear * sf * wetF);
  }
}

function workTile(op, x, y, veh, imp) {
  if (!ownedField(x, y)) return false;
  const f = getField(x, y);
  if (op === 'plow') {
    if (f.crop && !f.crop.dead) return false;
    if (f.p && !f.crop) return false;
    f.p = true; f.crop = null; return true;
  }
  if (op === 'seed') {
    if (!f.p || f.crop) return false;
    const t = S.seedSel, c = CROPS[t];
    if (!c.seeder) { warnOnce('seeder', `${c.name} mibzerle ekilemez, elle ek (🌱).`); return false; }
    if (!c.seasons.includes(S.season)) { warnOnce('season', `${c.name} ${SEASONS[S.season]} mevsiminde ekilmez!`); return false; }
    if ((S.seeds[t] || 0) < 1) { warnOnce('noseed', `${c.name} tohumu bitti! Marketten al.`, 'bad'); return false; }
    S.seeds[t]--; plant(f, t); return true;
  }
  if (op === 'spray') {
    if (!f.crop || f.crop.dead) { if (f.p && !f.fert && S.sup.gubre >= 1) { S.sup.gubre--; f.fert = true; return true; } return false; }
    if (f.crop.pest && S.sup.ilac >= 1) { S.sup.ilac--; f.crop.pest = false; return true; }
    if (f.crop.pest) warnOnce('noilac', 'Zararlı var ama ilaç yok! Marketten ilaç al.', 'bad');
    if (!f.crop.fert && S.sup.gubre >= 1) { S.sup.gubre--; f.crop.fert = true; return true; }
    return false;
  }
  if (op === 'harvest') {
    if (!f.crop || f.crop.dead) return false;
    const c = CROPS[f.crop.t];
    if (f.crop.g < c.days) return false;
    const hCrops = imp && MACHINES[imp.type] ? MACHINES[imp.type].crops : null;
    if (hCrops && !hCrops.includes(f.crop.t)) {
      warnOnce('wronghdr', `⚠️ ${MACHINES[imp.type].name} ile ${c.name} biçilemez! Uygun başlığı tak.`, 'warn');
      return false;
    }
    if (!hCrops && !c.machine) { warnOnce('nomach', `${c.name} bu makineyle hasat edilemez, orakla topla.`); return false; }
    if (veh) {
      if (!veh.cargo) veh.cargo = { crop: null, kg: 0 };
      const cap = MACHINES[veh.type].grainCap || 3500;
      if (veh.cargo.kg >= cap - 0.5) { warnOnce('hfull', '🌾 Biçerdöver deposu doldu! Römorku yanına getirip boşalt!', 'bad'); return false; }
      if (veh.cargo.crop && veh.cargo.crop !== f.crop.t && veh.cargo.kg > 0.5) { warnOnce('hmix', '🌾 Biçerdöverde başka ürün var! Önce römorka boşalt.', 'warn'); return false; }
    }
    harvestTile(x, y, f, veh); return true;
  }
  return false;
}
function updateCargoTransfers(dt) {
  G.transfers = [];
  if (!S) return;
  const trailers = S.implements.filter(i => !i.stored && MACHINES[i.type] && MACHINES[i.type].op === 'trailer');
  if (!trailers.length) return;
  for (const hv of S.vehicles) {
    if (hv.stored || MACHINES[hv.type].kind !== 'harvester') continue;
    if (!hv.cargo || !hv.cargo.crop || hv.cargo.kg <= 0.05) continue;
    for (const trImp of trailers) {
      let tx = trImp.x, ty = trImp.y;
      const puller = S.vehicles.find(v => !v.stored && v.attached === trImp.id);
      if (puller) { const d = DIRV[puller.dir]; tx = puller.x - d.x * 16; ty = puller.y - d.y * 16; }
      if (Math.hypot(hv.x - tx, hv.y - ty) > TILE * 3.5) continue;
      if (!trImp.cargo) trImp.cargo = { crop: null, kg: 0 };
      const cap = MACHINES[trImp.type].cap || 2500;
      if (trImp.cargo.kg >= cap - 0.5) { warnOnce('tfull', '🚛 Römork doldu! Garaj veya Market önünde boşalt.', 'warn'); continue; }
      if (trImp.cargo.crop && trImp.cargo.crop !== hv.cargo.crop && trImp.cargo.kg > 0.5) { warnOnce('tmix', '🚛 Römorkta başka ürün var!', 'warn'); continue; }
      const amt = Math.min(hv.cargo.kg, cap - trImp.cargo.kg, dt * 950);
      if (amt > 0) {
        hv.cargo.kg = Math.max(0, hv.cargo.kg - amt);
        trImp.cargo.crop = hv.cargo.crop;
        trImp.cargo.kg = Math.min(cap, trImp.cargo.kg + amt);
        G.transfers.push({ x1: hv.x, y1: hv.y - 16, x2: tx, y2: ty - 6, col: (CROPS[trImp.cargo.crop] || {}).color || '#f2d13a' });
        if (hv.cargo.kg <= 0.05) {
          hv.cargo.kg = 0; hv.cargo.crop = null;
          toast(`🌾 Biçerdöver römorka boşaltıldı! (${fmtN(trImp.cargo.kg)} kg)`, 'good');
        }
        break;
      }
    }
  }
}
function unloadTrailer(imp) {
  if (!imp || !imp.cargo || !imp.cargo.crop || imp.cargo.kg <= 0.05) return;
  const crop = imp.cargo.crop, kg = Math.round(imp.cargo.kg * 10) / 10;
  S.inv[crop] = (S.inv[crop] || 0) + kg;
  imp.cargo = { crop: null, kg: 0 };
  if (typeof SFX !== 'undefined') SFX.coin();
  toast(`🌾 ${fmtN(kg)} kg ${CROPS[crop].name} depoya boşaltıldı!`, 'good');
  updateHUD();
}

// ---------- Arızalar ----------
function breakdownCheck(dt, v) {
  G.breakAcc += dt;
  if (G.breakAcc < 1) return;
  G.breakAcc = 0;
  const m = MACHINES[v.type];
  const imp = v.attached ? getImpl(v.attached) : null;
  const wetF = WEATHER[S.weather.now].wet ? 1.3 : 1, oilF = v.hours > v.oilAt ? 2 : 1;
  const working = v.lowered ? 1.5 : 1;
  if (!v.broken) {
    const ch = 0.00045 * (1 + (100 - v.cond) / 12) * working * wetF * oilF * (m.wear + 0.3);
    if (Math.random() < ch) { triggerBreakdown(v, m.kind === 'harvester' ? 'harvester' : 'tractor'); return; }
  }
  if (imp && v.lowered && !imp.broken) {
    const ch = 0.0005 * (1 + (100 - imp.cond) / 12) * wetF;
    if (Math.random() < ch) triggerBreakdown(imp, MACHINES[imp.type].op);
  }
}
function findMatchingPart(breakName) {
  for (const k in SPARE_PARTS) {
    if ((S.parts[k] || 0) > 0 && SPARE_PARTS[k].matches.includes(breakName)) return k;
  }
  if ((S.parts.tamir_kiti || 0) > 0) return 'tamir_kiti';
  return null;
}
function triggerBreakdown(obj, cat) {
  const b = pick(BREAKDOWNS[cat]);
  obj.broken = { n: b.n, c: b.c };
  if (typeof SFX !== 'undefined') SFX.breakdown();
  const isVeh = !!S.vehicles.find(v => v.id === obj.id);
  const v = curVehicle(); if (v) v.lowered = false;
  const cost = P(b.c), mobile = Math.round(cost * 1.5);
  const partKey = findMatchingPart(b.n);
  const btns = [];
  if (partKey) {
    const sp = SPARE_PARTS[partKey];
    btns.push({ label: `${sp.icon} ${sp.name} ile Onar (Ücretsiz)`, fn: () => { S.parts[partKey]--; obj.broken = null; obj.cond = Math.min(100, Math.max(obj.cond + 15, 45)); toast(`🧰 ${sp.name} kullanılarak onarıldı!`, 'good'); } });
  }
  btns.push(
    { label: `🚐 Seyyar Tamirci (${fmt(mobile)})`, fn: () => { if (spend(mobile, 'Seyyar tamir: ' + b.n)) { obj.broken = null; obj.cond = Math.max(obj.cond, 40); toast('Tamir edildi.', 'good'); } } },
    { label: 'Sonra (Tamirhanede onar)', fn: () => { } }
  );
  showDialog('🔧 ANİ ARIZA!',
    `<p><b>${MACHINES[obj.type].name}</b>: <span class="bad">${b.n}</span></p>
     <p>Tamirhanede onarım: <b>${fmt(cost)}</b><br>Seyyar tamirci (yerinde): <b>${fmt(mobile)}</b>${partKey ? `<br><span class="good">✔ Elinde uygun yedek parça var: ${SPARE_PARTS[partKey].name}</span>` : ''}</p>
     <p class="muted">${isVeh ? 'Arızalı araç çok yavaş gider ve ekipman çalıştıramaz.' : 'Arızalı ekipman çalışmaz.'}</p>`,
    btns);
}

// ---------- Etkileşim ----------
function nearDoor() {
  const p = S.player;
  for (const b of World.buildings) {
    if (b.type === 'koy_evi' || b.type === 'koy_evi2' || b.type === 'koy_evi3') continue;
    const dx = (b.door.x + 0.5) * TILE - p.x, dy = (b.door.y + 0.4) * TILE - p.y;
    if (Math.abs(dx) < TILE * 1.0 && Math.abs(dy) < TILE * 0.8) return b;
  }
  return null;
}
function nearVehicle() {
  const p = S.player; let best = null, bd = TILE * 1.7;
  for (const v of S.vehicles) { if (v.stored) continue; const d = Math.hypot(v.x - p.x, v.y - p.y); if (d < bd) { bd = d; best = v; } }
  return best;
}
function nearStuckVehicle(v) {
  let best = null, bd = TILE * 3.4;
  for (const sv of S.vehicles) {
    if (sv.stored || !sv.stuck || sv.id === v.id) continue;
    const d = Math.hypot(sv.x - v.x, sv.y - v.y);
    if (d < bd) { bd = d; best = sv; }
  }
  return best;
}
function toggleTow() {
  if (!S || !S.inVehicle) return;
  const v = curVehicle(); if (!v) return;
  if (v.towing) {
    v.towing = null;
    if (typeof SFX !== 'undefined') SFX.hitch();
    toast('⛓️ Çeki zinciri çözüldü.');
    updateHUD(); return;
  }
  const sv = G.nearStuck || nearStuckVehicle(v);
  if (!sv) { toast('Yakında saplanmış araç yok.', 'warn'); return; }
  const myHp = MACHINES[v.type].hp || 65, svHp = MACHINES[sv.type].hp || 65;
  if (myHp <= svHp) {
    toast(`⚠️ Çekmek için daha büyük bir traktör gerekli! (${MACHINES[sv.type].name}: ${svHp} HP, seninki: ${myHp} HP)`, 'bad');
    return;
  }
  v.towing = sv.id; v.lowered = false;
  if (typeof SFX !== 'undefined') SFX.hitch();
  toast(`⛓️ ${MACHINES[sv.type].name} zincirle bağlandı! İleri sürerek çamurdan çek!`, 'good');
  updateHUD();
}
function nearPet() {
  if (!S || !S.pets) return null;
  const p = S.player; let best = null, bd = TILE * 1.6;
  for (const pt of S.pets) { const d = Math.hypot(pt.x - p.x, pt.y - p.y); if (d < bd) { bd = d; best = pt; } }
  return best;
}
function nearImplement(v) {
  if (!v) return null;
  const isHarv = MACHINES[v.type].kind === 'harvester';
  const d = DIRV[v.dir];
  const s = isHarv ? 1 : -1;
  const hx = v.x + d.x * 16 * s, hy = v.y + d.y * 16 * s;
  let best = null, bd = TILE * 2.3;
  for (const imp of S.implements) {
    if (imp.stored || isAttached(imp.id) || imp.x === undefined) continue;
    const isHdr = MACHINES[imp.type].op === 'header';
    if (isHarv !== isHdr) continue;
    const dist = Math.min(Math.hypot(imp.x - hx, imp.y - hy), Math.hypot(imp.x - v.x, imp.y - v.y));
    if (dist < bd) { bd = dist; best = imp; }
  }
  return best;
}
function toggleAttach() {
  if (!S || !S.inVehicle) return;
  const v = curVehicle(); if (!v) return;
  const isHarv = MACHINES[v.type].kind === 'harvester';
  const d = DIRV[v.dir];
  if (v.attached) {
    const imp = getImpl(v.attached);
    if (imp) {
      const s = isHarv ? 1 : -1;
      imp.x = clamp(v.x + d.x * 22 * s, TILE, (MAP_W - 2) * TILE);
      imp.y = clamp(v.y + d.y * 22 * s, TILE, (MAP_H - 2) * TILE);
      imp.dir = v.dir;
    }
    v.attached = null; v.lowered = false;
    if (typeof SFX !== 'undefined') SFX.hitch();
    updateToolbar(); updateHUD();
    toast(`🔩 ${imp ? MACHINES[imp.type].name : 'Ekipman'} bırakıldı.`);
    return;
  }
  const target = G.nearImp || nearImplement(v);
  if (!target) {
    toast(isHarv ? 'Depodaki biçerdöver başlığına yanaş ve 🔩 / F bas.' : 'Depodaki ekipmana yanaş ve 🔩 / F tuşuna bas.', 'warn');
    return;
  }
  const needHp = MACHINES[target.type].minHp || 60, haveHp = MACHINES[v.type].hp || 65;
  if (haveHp < needHp) {
    toast(`⚠️ ${MACHINES[target.type].name} için en az ${needHp} HP gerekli! (Bu araç ${haveHp} HP)`, 'bad');
    return;
  }
  v.attached = target.id; v.lowered = false;
  G.nearImp = null;
  if (typeof SFX !== 'undefined') SFX.hitch();
  updateToolbar(); updateHUD();
  toast(`🔩 ${MACHINES[target.type].name} takıldı!`, 'good');
}
function facingTile() {
  const p = S.player, d = DIRV[p.dir];
  const tx = Math.floor(p.x / TILE), ty = Math.floor((p.y - 3) / TILE);
  return { x: tx + d.x, y: ty + d.y };
}
function useEnergy(n) { S.energy = Math.max(0, S.energy - n); if (S.energy === 0) warnOnce('tired', '😫 Çok yorgunsun! Eve gidip uyu.', 'bad'); }

function toggleVehicle() {
  if (S.inVehicle) {
    const v = curVehicle(); v.lowered = false; v.moving = false; v.kmh = 0;
    const opts = [[0, 1.2], [0, -1.2], [1.3, 0], [-1.3, 0], [1.3, 1.2], [-1.3, 1.2], [1.3, -1.2], [-1.3, -1.2]];
    let placed = false;
    for (const [ox, oy] of opts) {
      const nx = v.x + ox * TILE, ny = v.y + oy * TILE;
      if (!blockedAt(nx, ny, 3.2, 2.5, 1, false)) { S.player.x = nx; S.player.y = ny; placed = true; break; }
    }
    if (!placed) {
      const fp = findFreePos(v.x, v.y, false);
      S.player.x = fp.x; S.player.y = fp.y;
    }
    S.inVehicle = null; if (typeof SFX !== 'undefined') SFX.stopEngine(); updateToolbar(); updateHUD(); return;
  }
  const v = G.nearVeh || nearVehicle();
  if (!v) { toast('Yakında araç yok.', 'warn'); return; }
  S.inVehicle = v.id; v.kmh = 0;
  if (typeof SFX !== 'undefined') SFX.startEngine(MACHINES[v.type].kind === 'harvester');
  updateToolbar(); updateHUD();
  const m = MACHINES[v.type];
  if (m.kind === 'tractor') {
    const imp = getImpl(v.attached);
    toast(imp ? `🚜 ${m.name} + ${MACHINES[imp.type].name}. ⬇️ indir, 🔩 (F) bırak.` : `🚜 ${m.name}. Depodaki ekipmana yanaşıp 🔩 (F) ile tak!`);
  } else toast('🌾 Biçerdöver: ⬇️ ile tablayı indir ve olgun ekinlerin üstünden geç.');
}

function activeHomeDoor() {
  const hid = (S && S.activeHome) || 'ev_baslangic';
  const b = World.buildings.find(x => x.homeId === hid) || World.buildings.find(x => x.type === 'ev');
  return b ? { x: (b.door.x + 0.5) * TILE, y: (b.door.y + 0.6) * TILE } : { x: 5.5 * TILE, y: 30 * TILE };
}
function doAction() {
  if (!S || G.modalOpen) return;
  if (S.inVehicle) {
    if (G.prompt && G.prompt.type === 'unload') { unloadTrailer(G.prompt.imp); return; }
    if (G.prompt && G.prompt.type === 'door') { openBuilding(G.prompt.b.type, G.prompt.b); return; }
    const v = curVehicle();
    const m = MACHINES[v.type];
    if (!v.attached) {
      if (G.nearImp) { toggleAttach(); return; }
      toast(m.kind === 'harvester' ? 'Ağızlık (başlık) takılı değil! Garajdan başlık çıkarıp 🔩 (F) ile tak.' : 'Ekipman takılı değil. Depodaki ekipmana yanaşıp 🔩 (F) ile tak.', 'warn');
      return;
    }
    const imp = v.attached ? getImpl(v.attached) : null;
    if (imp && MACHINES[imp.type].op === 'trailer') {
      if (imp.cargo && imp.cargo.kg > 0.1) toast('🚛 Römorku boşaltmak için Garaj veya Market önüne yaklaş ve Boşluk bas.');
      else toast('🚛 Römorku biçerdöverin yanına yanaştır, tahıl otomatik dolacaktır.');
      return;
    }
    if (v.broken) { toast('Araç arızalı! Ekipman çalışmaz.', 'bad'); return; }
    v.lowered = !v.lowered;
    updateToolbar(); updateHUD(); return;
  }
  if (G.prompt && G.prompt.type === 'door') { openBuilding(G.prompt.b.type, G.prompt.b); return; }
  useTool();
}

function useTool() {
  const { x, y } = facingTile();
  const tool = S.tool;
  const pi = parcelIdx(x, y);
  const owned = ownedField(x, y);
  const needOwned = () => { if (pi >= 0 && !owned) toast(`Parsel ${pi + 1} senin değil! Tapudan satın alabilirsin.`, 'warn'); else toast('Burası tarla değil.', 'warn'); };
  const tired = () => { if (S.energy <= 0) { toast('😫 Enerjin bitti, uyuman lazım.', 'bad'); return true; } return false; };
  const f = owned ? getField(x, y) : null;
  switch (tool) {
    case 'hoe':
      if (!owned) return needOwned(); if (tired()) return;
      if (f.crop && !f.crop.dead) return toast('Burada ekin var.', 'warn');
      if (f.p && !f.crop) return;
      f.p = true; f.crop = null; useEnergy(2); addFx(x, y, '⛏️');
      return;
    case 'water': {
      const d = S.decor[fkey(x, y)];
      if (tileAt(x, y) === T.WATER || (d && DECOR[d.t].water)) { S.can = S.canMax; toast('💧 Sulama kabı doldu.', 'good'); return; }
      const tr = S.trees && S.trees[fkey(x, y)];
      if (tr) {
        if (S.can <= 0) return toast('Sulama kabı boş! Gölet, nehir ya da çeşmeden doldur.', 'warn');
        if (tired()) return;
        tr.wet = true; S.can--; useEnergy(1); addFx(x, y, '💧');
        toast(`💧 ${FRUIT_TREES[tr.t].name} sulandı!`, 'good');
        return;
      }
      if (!owned) return needOwned();
      if (S.can <= 0) return toast('Sulama kabı boş! Gölet, nehir ya da çeşmeden doldur.', 'warn');
      if (!f.p && !f.crop) return toast('Önce toprağı sür.', 'warn');
      if (tired()) return;
      f.wet = true; S.can--; useEnergy(1); addFx(x, y, '💧');
      return;
    }
    case 'seed': {
      if (!owned) return needOwned();
      const t = S.seedSel, c = CROPS[t];
      if (!f.p) return toast('Önce toprağı çapala ya da sür.', 'warn');
      if (f.crop) return toast('Burada zaten ekin var.', 'warn');
      if (!c.seasons.includes(S.season)) return toast(`${c.name} ${SEASONS[S.season]} mevsiminde ekilmez!`, 'warn');
      if ((S.seeds[t] || 0) < 1) return toast(`${c.name} tohumun yok! Marketten al.`, 'bad');
      if (tired()) return;
      S.seeds[t]--; plant(f, t); useEnergy(1); addFx(x, y, '🌱');
      return;
    }
    case 'sickle':
      if (!owned) return needOwned();
      if (!f.crop) return toast('Hasat edilecek ekin yok.', 'warn');
      if (tired()) return;
      if (f.crop.dead) { f.crop = null; f.p = false; useEnergy(1); addFx(x, y, '🧹'); return; }
      if (f.crop.g < CROPS[f.crop.t].days) return toast(`Henüz olmadı (${Math.floor(f.crop.g)}/${CROPS[f.crop.t].days} gün).`, 'warn');
      harvestTile(x, y, f); useEnergy(2);
      return;
    case 'gubre':
      if (!owned) return needOwned();
      if (S.sup.gubre < 1) return toast('Gübren yok! Marketten al.', 'bad');
      if (f.crop && !f.crop.dead) { if (f.crop.fert) return toast('Zaten gübrelendi.'); f.crop.fert = true; }
      else if (f.p) { if (f.fert) return toast('Zaten gübrelendi.'); f.fert = true; }
      else return toast('Önce toprağı sür.', 'warn');
      S.sup.gubre--; useEnergy(1); addFx(x, y, '🧪');
      return;
    case 'ilac':
      if (!owned) return needOwned();
      if (S.sup.ilac < 1) return toast('İlacın yok! Marketten al.', 'bad');
      if (!f.crop || f.crop.dead) return toast('İlaçlanacak ekin yok.', 'warn');
      if (!f.crop.pest) return toast('Bu ekinde zararlı yok.');
      f.crop.pest = false; S.sup.ilac--; useEnergy(1); addFx(x, y, '🧴');
      return;
    case 'hand': return handInteract(x, y);
    case 'sapling': return plantTree(x, y);
    case 'decor': return placeDecor(x, y);
    case 'remove': return removeDecor(x, y);
  }
}

function handInteract(x, y) {
  const tr = S.trees && S.trees[fkey(x, y)];
  if (tr) {
    const ft = FRUIT_TREES[tr.t];
    if (tr.fruit >= 1) {
      const kg = Math.floor(tr.fruit);
      S.inv[tr.t] = (S.inv[tr.t] || 0) + kg;
      tr.fruit -= kg;
      addFx(x, y, `+${kg} kg ${ft.icon}`, '#fff27a');
      if (typeof SFX !== 'undefined') SFX.coin();
      toast(`${ft.icon} ${kg} kg ${PRODUCTS[tr.t].name} toplandı! Manav veya Toptancı'da satabilirsin.`, 'good');
    } else if (tr.age < ft.days) {
      toast(`${ft.icon} ${ft.name} büyüyor (${tr.age}/${ft.days} gün). ${tr.wet || S.weather.rained ? '💧 Sulandı.' : '💧 Su gerekiyor!'}`, 'warn');
    } else if (!ft.seasons.includes(S.season)) {
      toast(`${ft.icon} ${PRODUCTS[tr.t].name} ağacı şu an mevsiminde değil (${ft.seasons.map(s => SEASONS[s]).join(', ')} mevsiminde meyve verir).`);
    } else {
      toast(`${ft.icon} Henüz olgun meyve yok. ${tr.wet || S.weather.rained ? 'Yarın sabah meyve verecek!' : '💧 Sulamayı unutma!'}`);
    }
    return;
  }
  const d = S.decor[fkey(x, y)];
  if (d) {
    if (d.t === 'elma_agaci') { if (d.fruit >= 1) { const kg = Math.floor(d.fruit); S.inv.elma += kg; d.fruit -= kg; addFx(x, y, `+${kg} kg 🍎`); } else toast('Henüz elma yok.'); return; }
    if (d.t === 'ari_kovani') { if (d.honey >= 0.5) { const kg = Math.round(d.honey * 10) / 10; S.inv.bal += kg; d.honey = 0; addFx(x, y, `+${kg} kg 🍯`); } else toast('Bal henüz birikmedi.'); return; }
    if (d.t === 'bank' || d.t === 'cardak') { S.energy = Math.min(100, S.energy + 5); toast('🪑 Biraz dinlendin (+5 enerji).', 'good'); return; }
  }
  // Evcil hayvanla ilgilenme (Kedi & Köpek)
  const np = G.nearPet || nearPet();
  if (np) { openPetMenu(np); return; }
  // Hayvan sevme
  const p = S.player;
  let best = null, bd = TILE * 1.6;
  for (const a of S.animals) { if (!animalsVisible()) break; const dd = Math.hypot(a.px - p.x, a.py - p.y); if (dd < bd) { bd = dd; best = a; } }
  if (best) {
    if (best.petted) return toast(`${best.name} bugün zaten sevildi. 😊`);
    best.petted = true; best.happy = Math.min(100, best.happy + 5); addFx(Math.floor(best.px / TILE), Math.floor(best.py / TILE) - 1, '❤️');
    if (typeof SFX !== 'undefined') SFX.animal(best.type, 0.95);
    toast(`${ANIMALS[best.type].icon} ${best.name} çok mutlu!`, 'good'); return;
  }
  // Kasaba halkıyla selamlaşma
  if (npcsVisible()) {
    let bestNpc = null, nd = TILE * 1.8;
    for (const n of G.npcs) { const dd = Math.hypot(n.x - p.x, n.y - p.y); if (dd < nd) { nd = dd; bestNpc = n; } }
    if (bestNpc) {
      bestNpc.bubble = '👋'; bestNpc.bubbleT = 3;
      const greet = pick(bestNpc.gender === 'f' ? NPC_GREET_F : NPC_GREET_M);
      if (typeof SFX !== 'undefined') SFX.speakNpc(bestNpc.gender, greet);
      toast(`💬 <b>${bestNpc.name}:</b> "${greet} ${pick(NPC_LINES)}"`); return;
    }
  }
  toast('Etkileşilecek bir şey yok. (Hayvan sev, halkla konuş, elma/bal topla)');
}

function canPlantTree(x, y) {
  if (S.trees && S.trees[fkey(x, y)]) return 'Burada zaten meyve ağacı var.';
  if (S.decor[fkey(x, y)]) return 'Burada süs eşyası var.';
  if (y < 22 || x > 127) return 'Sadece çiftlik ve kır arazisindeki boş yerlere dikebilirsin.';
  const t = tileAt(x, y);
  if (t === T.FIELD) { if (!ownedField(x, y)) return 'Bu parsel senin değil.'; const f = peekField(x, y); if (f && f.crop) return 'Ekinin üstüne dikemezsin.'; return null; }
  if (![T.GRASS, T.FLOWER].includes(t)) return 'Buraya fidan dikilemez (boş yeşil alan seç).';
  const vp = S.vehicles.some(v => !v.stored && Math.floor(v.x / TILE) === x && Math.floor(v.y / TILE) === y);
  if (vp) return 'Burada araç var.';
  return null;
}
function plantTree(x, y) {
  const t = S.saplingSel;
  if (!t || !(S.saplings[t] > 0)) { toast('Elinde bu fidan yok! Fidancı\'dan fidan al, 🌳 düğmesine tekrar dokunup seç.', 'warn'); return; }
  const err = canPlantTree(x, y); if (err) return toast(err, 'warn');
  if (S.energy <= 0) return toast('😫 Enerjin bitti.', 'bad');
  S.trees[fkey(x, y)] = { t, age: 0, wet: false, dry: 0, fruit: 0 };
  S.saplings[t]--; useEnergy(2); addFx(x, y, '🌳');
  toast(`🌳 ${FRUIT_TREES[t].name} dikildi! Büyümesi için sulamayı unutma (🚿).`, 'good');
  updateToolbar();
}
function canPlaceDecor(x, y) {
  if (S.decor[fkey(x, y)]) return 'Burada zaten süs var.';
  if (y < 22 || x > 127) return 'Sadece çiftlik ve tarla arazisine yerleştirebilirsin.';
  const t = tileAt(x, y);
  if (t === T.FIELD) { if (!ownedField(x, y)) return 'Bu parsel senin değil.'; const f = peekField(x, y); if (f && f.crop) return 'Ekinin üstüne koyamazsın.'; return null; }
  if (![T.GRASS, T.FLOWER, T.PATH, T.SAND].includes(t)) return 'Buraya yerleştirilemez.';
  const vp = S.vehicles.some(v => !v.stored && Math.floor(v.x / TILE) === x && Math.floor(v.y / TILE) === y);
  if (vp) return 'Araç var.';
  return null;
}
function placeDecor(x, y) {
  const t = S.decorSel;
  if (!t || !(S.decorInv[t] > 0)) { toast('Envanterde bu süs yok. Marketin "Süs" bölümünden al, 🎨 düğmesine tekrar dokunup seç.', 'warn'); return; }
  const err = canPlaceDecor(x, y); if (err) return toast(err, 'warn');
  S.decor[fkey(x, y)] = { t, fruit: 0, honey: 0, spray: 0 };
  S.decorInv[t]--; addFx(x, y, '✨');
  toast(`${DECOR[t].icon} ${DECOR[t].name} yerleştirildi. Güzellik: ${farmBeauty()}`, 'good');
  if (S.decorInv[t] <= 0) delete S.decorInv[t];
  updateToolbar();
}
function removeDecor(x, y) {
  const d = S.decor[fkey(x, y)];
  if (!d) return toast('Burada süs yok.', 'warn');
  delete S.decor[fkey(x, y)];
  S.decorInv[d.t] = (S.decorInv[d.t] || 0) + 1;
  toast(`${DECOR[d.t].name} envantere alındı.`); updateToolbar();
}

// ---------- Evcil Hayvanlar (Kedi & Köpek) ----------
function updatePets(dt) {
  if (!S || !S.pets) return;
  const v = curVehicle();
  const tx = v ? v.x : S.player.x, ty = v ? v.y : S.player.y;
  for (let i = 0; i < S.pets.length; i++) {
    const pt = S.pets[i];
    if (pt.bubbleT > 0) { pt.bubbleT -= dt; if (pt.bubbleT <= 0) pt.bubble = ''; }
    // Açlık ve susuzluk yavaşça azalır
    const rate = pt.sitting ? 0.05 : 0.11;
    pt.hunger = Math.max(0, pt.hunger - dt * rate);
    pt.thirst = Math.max(0, pt.thirst - dt * (rate * 1.15));
    if (pt.hunger < 15 || pt.thirst < 15) pt.happy = Math.max(0, pt.happy - dt * 0.12);

    const dist = Math.hypot(tx - pt.x, ty - pt.y);
    if (pt.sitting) {
      pt.moving = false;
    } else {
      const followDist = TILE * (1.8 + (i % 2) * 0.7);
      if (dist > TILE * 16) {
        // Çok uzaklaştıysa oyuncunun yanına gelsin
        pt.x = tx - (i % 2 ? 18 : -18); pt.y = ty + 14;
        pt.moving = false;
      } else if (dist > followDist) {
        const dx = tx - pt.x, dy = ty - pt.y;
        const sp = (dist > TILE * 4 ? 4.4 : 3.2) * TILE * dt;
        const vx = dx / dist * sp, vy = dy / dist * sp;
        pt.face = vx >= 0 ? 1 : -1;
        pt.moving = true;
        const nx = pt.x + vx, ny = pt.y + vy;
        if (!SOLID.has(tileAt(Math.floor(nx / TILE), Math.floor(ny / TILE)))) { pt.x = nx; pt.y = ny; }
        else if (!SOLID.has(tileAt(Math.floor(nx / TILE), Math.floor(pt.y / TILE)))) { pt.x = nx; }
        else if (!SOLID.has(tileAt(Math.floor(pt.x / TILE), Math.floor(ny / TILE)))) { pt.y = ny; }
      } else {
        pt.moving = false;
      }
    }

    // Doğal ses (havlama / miyavlama)
    pt.voiceT -= dt;
    if (pt.voiceT <= 0) {
      pt.voiceT = rnd(8, 16);
      if (dist < TILE * 13 && typeof SFX !== 'undefined') {
        const vol = clamp(1 - dist / (TILE * 14), 0.18, 0.85);
        SFX.pet(pt.type, vol);
      }
    }
  }
}

// ---------- Hayvan hareketi ----------
function animalsVisible() { return S.time >= 390 && S.time < 1170 && !['firtina', 'dolu', 'kar'].includes(S.weather.now); }
function updateAnimals(dt) {
  for (const a of S.animals) {
    const pen = World.pens[ANIMALS[a.type].building];
    if (a.wait > 0) { a.wait -= dt; a.moving = false; continue; }
    if (!a.tx) { a.tx = rnd(pen.x0 + 0.3, pen.x1 + 0.7) * TILE; a.ty = rnd(pen.y0 + 0.6, pen.y1 + 0.9) * TILE; }
    const dx = a.tx - a.px, dy = a.ty - a.py, d = Math.hypot(dx, dy);
    const sp = (a.type === 'tavuk' ? 14 : 8) * dt;
    if (d < 1) { a.tx = 0; a.wait = rnd(1, 5); a.moving = false; }
    else { a.px += dx / d * sp; a.py += dy / d * sp; a.face = dx >= 0 ? 1 : -1; a.moving = true; }
  }
}

// ---------- Kasaba Halkı (NPC) ----------
const NPC_DEFS = [
  { name: 'Ahmet Amca',   gender: 'm', shirt: '#4a6fa5', pants: '#3b3b3b', hair: '#d8d8d8', hat: '#5a4632' },
  { name: 'Ayşe Teyze',   gender: 'f', shirt: '#b85d79', pants: '#4d3b4d', hair: '#e0d6cc', scarf: '#f2c94c' },
  { name: 'Hasan Usta',   gender: 'm', shirt: '#3e7a48', pants: '#2c3e50', hair: '#3a2a1a', hat: '#2c3e50' },
  { name: 'Zeynep',       gender: 'f', shirt: '#d97736', pants: '#364f6b', hair: '#4a2c18' },
  { name: 'Mehmet Dayı',  gender: 'm', shirt: '#7f5a3a', pants: '#3a3228', hair: '#cfcfcf', hat: '#6b4423' },
  { name: 'Fatma Hanım',  gender: 'f', shirt: '#6a5acd', pants: '#3c3556', hair: '#5a3a22', scarf: '#e8a0b0' },
  { name: 'Mustafa',      gender: 'm', shirt: '#2e86ab', pants: '#2f3640', hair: '#2a2018' },
  { name: 'Emine Teyze',  gender: 'f', shirt: '#4f8a6e', pants: '#3b4a42', hair: '#dcdcdc', scarf: '#f5e6c8' },
  { name: 'Ali',          gender: 'm', shirt: '#c0392b', pants: '#2c3e50', hair: '#3b2412' },
  { name: 'Hatice',       gender: 'f', shirt: '#c48f2d', pants: '#4a3c2a', hair: '#4a2c18', scarf: '#88c999' },
  { name: 'Kemal Amca',   gender: 'm', shirt: '#5d6d7e', pants: '#2e343a', hair: '#d0d0d0', hat: '#3e3e3e' },
  { name: 'Muhtar İhsan Bey',  gender: 'm', town: 1, muhtar: true, shirt: '#2c3e50', pants: '#1a252f', hair: '#dcdcdc', hat: '#1a252f' },
  { name: 'Muhtar Sevim Hanım', gender: 'f', town: 2, muhtar: true, shirt: '#1f618d', pants: '#154360', hair: '#5a3a22', scarf: '#f8c471' },
  { name: 'Orhan (Çamlık)',    gender: 'm', town: 2, shirt: '#1e8449', pants: '#2c3e50', hair: '#3b2412', hat: '#5d4037' },
  { name: 'Merve (Çamlık)',    gender: 'f', town: 2, shirt: '#8e44ad', pants: '#34495e', hair: '#4a2c18' },
  { name: 'Hüseyin (Çamlık)',  gender: 'm', town: 2, shirt: '#b9770e', pants: '#2e343a', hair: '#d8d8d8' },
];
const TOWN2_SPOTS = [
  [97.5, 13.5], [101.5, 13.5], [96.0, 10.5], [103.5, 10.5],
  [98.0, 21.5], [88.0, 14.5], [108.0, 14.5], [99.0, 8.2],
];
const NPC_GREET_M = ['Merhaba!', 'Selamün aleyküm!', 'Kolay gelsin!', 'Hayırlı işler!', 'Hoş geldin!'];
const NPC_GREET_F = ['Merhaba!', 'Hoş geldin!', 'Kolay gelsin!', 'İyi günler!', 'Nasılsın?'];
const NPC_LINES = [
  'Hayırlı işler komşu, mahsul bol olsun!',
  'Kahvehanede taze çay demlendi, bir soluklan istersen.',
  'Meydandaki fıskiye kasabaya pek yakıştı.',
  'Bugün hava güzel, tarlada işler hızlı gider.',
  'Traktörün bakımlarını aksatma, tamirhane hemen doğuda.',
  'Bu sene buğday fiyatları iyi gider diyorlar.',
  'Hoş geldin evlat, kolay gelsin!',
];
// Meydan ağırlıklı gezinme noktaları
const TOWN_SPOTS = [
  [24.5, 10.2], [25.0, 12.8], [28.0, 13.5], [31.5, 10.5], [32.0, 13.0],
  [24.0, 13.4], [28.0, 9.4],  [30.8, 9.6],  [26.2, 13.4], [30.0, 13.4],
  [22.5, 14.5], [34.5, 14.5], [17.5, 8.8],  [38.5, 8.8],  [12.0, 14.5], [45.5, 14.5],
];

function initNpcs() {
  G.npcs = [];
  World.seats.forEach(s => { s.occ = null; });
  NPC_DEFS.forEach((def, idx) => {
    const isT2 = def.town === 2;
    const spots = isT2 ? TOWN2_SPOTS : TOWN_SPOTS;
    const startSit = !isT2 && !def.muhtar && idx < 4 && World.seats[idx * 2];
    const sp = def.muhtar ? (isT2 ? [98, 21.3] : [26, 20.5]) : pick(spots);
    const n = {
      id: idx + 1, ...def,
      x: sp[0] * TILE, y: sp[1] * TILE, dir: 'down', walk: 0,
      state: 'idle', tx: 0, ty: 0, seat: null, timer: rnd(1, 5), bubble: '', bubbleT: 0, greetCd: 0,
    };
    if (startSit) {
      const seat = World.seats[idx * 2];
      seat.occ = n.id; n.seat = seat; n.state = 'sit';
      n.x = seat.x * TILE; n.y = seat.y * TILE;
      n.dir = seat.face > 0 ? 'right' : 'left';
      n.timer = rnd(8, 22);
    }
    G.npcs.push(n);
  });
}
function npcsVisible() {
  return S && S.time >= 390 && S.time < 1320 && !['firtina', 'dolu'].includes(S.weather.now);
}
function updateNpcs(dt) {
  if (!G.npcs.length) initNpcs();
  if (!npcsVisible()) return;
  for (const n of G.npcs) {
    if (n.bubbleT > 0) { n.bubbleT -= dt; if (n.bubbleT <= 0) n.bubble = ''; }
    if (n.greetCd > 0) n.greetCd -= dt;
    // Oyuncu yanından geçince ara sıra selam ver
    if (!S.inVehicle && n.greetCd <= 0 && Math.hypot(n.x - S.player.x, n.y - S.player.y) < TILE * 2.1) {
      n.greetCd = 28;
      n.bubble = '👋'; n.bubbleT = 2.6;
      if (typeof SFX !== 'undefined') SFX.speakNpc(n.gender, pick(n.gender === 'f' ? NPC_GREET_F : NPC_GREET_M));
    }
    if (n.state === 'sit') {
      n.walk = 0; n.timer -= dt;
      if (!n.bubble && Math.random() < dt * 0.08) { n.bubble = pick(['☕', '💬', '😊']); n.bubbleT = 2.6; }
      if (n.timer <= 0) {
        if (n.seat) { n.seat.occ = null; n.seat = null; }
        n.y += 10; // masadan kalkıp meydana doğru adım at
        const sp = pick(TOWN_SPOTS);
        n.tx = (sp[0] + rnd(-0.4, 0.4)) * TILE; n.ty = (sp[1] + rnd(-0.4, 0.4)) * TILE;
        n.state = 'walk';
      }
      continue;
    }
    if (n.state === 'idle') {
      n.walk = 0; n.timer -= dt;
      if (!n.bubble && Math.random() < dt * 0.05) { n.bubble = pick(['☀️', '💬', '🌾']); n.bubbleT = 2.2; }
      if (n.timer <= 0) {
        const isT2 = n.town === 2;
        const spots = isT2 ? TOWN2_SPOTS : TOWN_SPOTS;
        const freeSeats = !isT2 && !n.muhtar ? World.seats.filter(s => !s.occ) : [];
        if (freeSeats.length && Math.random() < 0.38) {
          const seat = pick(freeSeats);
          seat.occ = n.id; n.seat = seat;
          n.tx = seat.x * TILE; n.ty = seat.y * TILE;
          n.state = 'toSeat';
        } else {
          const sp = pick(spots);
          n.tx = (sp[0] + rnd(-0.5, 0.5)) * TILE; n.ty = (sp[1] + rnd(-0.5, 0.5)) * TILE;
          n.state = 'walk';
        }
      }
      continue;
    }
    // Yürüme ('walk' veya 'toSeat')
    const dx = n.tx - n.x, dy = n.ty - n.y, d = Math.hypot(dx, dy);
    const sp = 18 * dt;
    if (d < 2) {
      n.x = n.tx; n.y = n.ty; n.walk = 0;
      if (n.state === 'toSeat' && n.seat) {
        n.state = 'sit'; n.dir = n.seat.face > 0 ? 'right' : 'left';
        n.timer = rnd(12, 26); n.bubble = '☕'; n.bubbleT = 2.5;
      } else {
        n.state = 'idle'; n.timer = rnd(3, 8);
      }
    } else {
      const vx = dx / d * sp, vy = dy / d * sp;
      if (Math.abs(vx) > Math.abs(vy)) n.dir = vx > 0 ? 'right' : 'left';
      else n.dir = vy > 0 ? 'down' : 'up';
      n.walk += dt * 0.9;
      // Basit engel kontrolü (havuz/bina içine girmesin)
      const nx = n.x + vx, ny = n.y + vy;
      if (!SOLID.has(tileAt(Math.floor(nx / TILE), Math.floor(ny / TILE)))) { n.x = nx; n.y = ny; }
      else if (!SOLID.has(tileAt(Math.floor(nx / TILE), Math.floor(n.y / TILE)))) { n.x = nx; }
      else if (!SOLID.has(tileAt(Math.floor(n.x / TILE), Math.floor(ny / TILE)))) { n.y = ny; }
      else {
        // Sıkışırsa yeni hedef seç
        if (n.seat) { n.seat.occ = null; n.seat = null; }
        n.state = 'idle'; n.timer = 1;
      }
    }
  }
}

// ---------- Saat olayları ----------
function hourTick(h) {
  weatherHour(h);
  if (h === 18) toast('🌇 Akşam oluyor. Hayvanlar ahıra dönüyor.');
  if (h === 24) toast('🌙 Gece yarısı! Saat 02:00\'de bayılırsın, eve dönüp uyu.', 'warn');
  if (h === 25) toast('😴 Çok geç oldu! 1 saat içinde uyumazsan bayılacaksın.', 'bad');
  if (S.weather.now === 'sicak' && h === 14) {
    let n = 0; for (const k in S.fields) { if (S.fields[k].wet) { S.fields[k].wet = false; n++; } }
    if (n) toast('🔥 Kavurucu sıcak toprağı kuruttu! Ekinleri tekrar sula.', 'warn');
  }
}
function rollWeather(season) {
  const pr = WEATHER_PROB[season]; let r = Math.random(), acc = 0;
  for (const k in pr) { acc += pr[k]; if (r < acc) return k; }
  return 'gunesli';
}
function sanitizeWeather(w, season) {
  if (season !== 3 && w === 'kar') return 'yagmurlu';
  if (season === 3 && (w === 'sicak' || w === 'dolu')) return 'kar';
  if (season !== 1 && w === 'sicak') return 'gunesli';
  return w;
}
function weatherHour(h) {
  const w = S.weather, cur = w.now;
  let next = cur;
  const r = Math.random();
  if (cur === 'dolu' && r < 0.6) next = 'yagmurlu';
  else if (r < 0.08) {
    const T2 = {
      gunesli: S.season === 1 ? ['bulutlu', 'sicak'] : ['bulutlu'], bulutlu: S.season === 3 ? ['kar', 'gunesli'] : ['gunesli', 'yagmurlu'],
      yagmurlu: (S.season <= 1 ? ['bulutlu', 'firtina', 'dolu'] : ['bulutlu', 'firtina']), firtina: ['yagmurlu'], sicak: ['gunesli'], kar: ['bulutlu'], dolu: ['yagmurlu'],
    };
    next = pick(T2[cur] || ['gunesli']);
  }
  if (next !== cur) {
    w.now = next;
    const msg = {
      yagmurlu: '🌧️ Yağmur başladı! Tarlalar sulanıyor, yollar çamurlu.', firtina: '⛈️ ANİ FIRTINA! Dışarıdaki makineler ve ekinler zarar görebilir!',
      dolu: '🌨️ DOLU YAĞIYOR! Ekinler hasar alıyor!', gunesli: '☀️ Hava açtı.', bulutlu: '⛅ Hava bulutlandı.', sicak: '🔥 Sıcak dalgası! Ekinler hızla kuruyabilir.', kar: '❄️ Kar yağışı başladı.',
    };
    toast(msg[next] || 'Hava değişti.', ['firtina', 'dolu'].includes(next) ? 'bad' : '');
  }
  if (WEATHER[w.now].wet) w.rained = true;
  if (w.now === 'firtina') stormDamage();
  if (w.now === 'dolu') hailDamage();
}
function insured() { return S.insuranceUntil >= dayAbs(); }
function cropValue(f) { const c = CROPS[f.crop.t]; return c.yield * c.price * S.priceMult[f.crop.t] * S.infl; }
function insurancePay(lost, cause) {
  if (lost <= 0) return;
  if (insured()) { const pay = lost * 0.7; earn(pay, 'TARSİM tazminatı: ' + cause); toast(`🛡️ Sigorta ${cause} hasarı için ${fmt(pay)} ödedi.`, 'good'); }
  else toast(`💸 ${cause} hasarı ~${fmt(lost)}. Sigortan yok! (Bankadan TARSİM yaptır)`, 'bad');
}
function stormDamage() {
  G.flash = 1;
  let lost = 0, n = 0;
  for (const k in S.fields) { const f = S.fields[k]; if (f.crop && !f.crop.dead && Math.random() < 0.06) { f.crop.dmg = Math.min(0.8, f.crop.dmg + 0.15); lost += cropValue(f) * 0.15; n++; } }
  // Eğimli parsellerde erozyon, düz parsellerde su birikmesi
  World.parcels.forEach((p, i) => {
    if (!S.owned[i]) return;
    if (p.slope >= 10 || p.slope === 0) for (let y = p.y0; y <= p.y1; y++) for (let x = p.x0; x <= p.x1; x++) {
      const f = peekField(x, y); if (f && f.crop && !f.crop.dead && Math.random() < 0.08) { f.crop.dmg = Math.min(0.8, f.crop.dmg + 0.1); lost += cropValue(f) * 0.1; n++; }
    }
  });
  const gz = World.garageZone;
  for (const v of S.vehicles) {
    if (v.stored) continue;
    const tx = v.x / TILE, ty = v.y / TILE;
    const inside = tx >= gz.x0 && tx <= gz.x1 && ty >= gz.y0 && ty <= gz.y1;
    if (!inside && Math.random() < 0.3) { v.cond = Math.max(0, v.cond - 4); if (!v.broken && Math.random() < 0.15) { v.broken = pick(BREAKDOWNS.tractor); toast(`⛈️ Fırtına ${MACHINES[v.type].name} aracına zarar verdi: ${v.broken.n}`, 'bad'); } }
  }
  const keys = Object.keys(S.decor).filter(k => ['cicek', 'saksi', 'fener', 'korkuluk', 'cit'].includes(S.decor[k].t));
  if (keys.length && Math.random() < 0.12) { const k = pick(keys); const t = S.decor[k].t; delete S.decor[k]; toast(`⛈️ Fırtına ${DECOR[t].name} süsünü uçurdu!`, 'bad'); }
  if (n) insurancePay(lost, 'Fırtına');
}
function hailDamage() {
  let lost = 0, n = 0;
  for (const k in S.fields) { const f = S.fields[k]; if (f.crop && !f.crop.dead && f.crop.g > 1 && Math.random() < 0.25) { f.crop.dmg = Math.min(0.85, f.crop.dmg + 0.3); lost += cropValue(f) * 0.3; n++; } }
  if (n) { toast(`🌨️ Dolu ${n} karo ekine zarar verdi!`, 'bad'); insurancePay(lost, 'Dolu'); }
}

// ---------- Gün geçişi ----------
function sleep() {
  if (S.time < 1080) { showDialog('🛏️ Uyumak istiyor musun?', '<p>Henüz akşam olmadı. Uyursan doğrudan yarın sabah 06:00\'ya geçilir.</p>', [{ label: '🛏️ Uyu', fn: () => newDay(1) }, { label: 'Vazgeç', fn: () => { } }]); return; }
  newDay(S.time <= 1440 ? 1 : 0.75);
}
function passOut() {
  const cost = P(1500);
  S.money -= cost; logTx(-cost, 'Bayılma - doktor masrafı');
  S.inVehicle = null;
  newDay(0.5, `😵 Saat 02:00'de yorgunluktan bayıldın! Komşun seni eve taşıdı. Doktor masrafı: ${fmt(cost)}`);
}
function newDay(energyFrac, firstMsg) {
  const rep = [];
  if (firstMsg) rep.push(firstMsg);
  if (S.inVehicle) { const v = curVehicle(); if (v) v.lowered = false; S.inVehicle = null; }
  processCrops(rep);
  processTrees(rep);
  processAnimals(rep);
  // Tarih ilerlet
  S.day++; S.stats.days++;
  if (S.day > DAYS_PER_SEASON) {
    S.day = 1; S.season++;
    if (S.season > 3) { S.season = 0; S.year++; rep.push(`🎉 Yeni yıl! Yıl ${S.year} başladı.`); }
    seasonChange(rep);
  }
  S.time = DAY_START;
  S.infl *= 1.0012;
  S.landIndex *= 1 + 0.0015 + rnd(-0.002, 0.002);
  processBank(rep);
  processMarket();
  rollTownEcon(rep);
  newWeather(rep);
  processDecor(rep);
  randomEvents(rep);
  // Kiralık araç süresi
  const before = S.vehicles.length;
  S.vehicles = S.vehicles.filter(v => !v.rented || v.rentUntil >= dayAbs());
  if (S.vehicles.length < before) rep.push('🚜 Kiralık aracın süresi doldu, iade edildi.');
  // Hayvan otomatik suluk
  for (const a of S.animals) if (S.autoWater[ANIMALS[a.type].building]) a.watered = true;
  const hd = activeHomeDoor();
  // Evcil hayvanlar gece biraz acıkır/susar
  if (S.pets) for (const pt of S.pets) {
    pt.hunger = Math.max(0, pt.hunger - 12);
    pt.thirst = Math.max(0, pt.thirst - 14);
    if (!pt.sitting) { pt.x = hd.x + 18; pt.y = hd.y + 4; }
  }
  // Ev eskimesi (yağmur, kar, fırtınada daha hızlı eskir)
  if (S.house) {
    const hDef = HOUSES[S.house.tier] || HOUSES.kulube;
    const wxW = ['firtina', 'dolu', 'kar'].includes(S.weather.now) ? 4 : S.weather.now === 'yagmurlu' ? 2.5 : 1.5;
    S.house.cond = Math.max(0, Math.round((S.house.cond - wxW * hDef.wear) * 10) / 10);
    if (S.house.cond < 25) { energyFrac *= 0.85; rep.push('🏚️ Evin çok eskidi! Emlakçıdan tamir malzemesi alıp evini yenile.'); }
    else if (S.house.cond < 50) rep.push(`🏠 Evinin sıvası/boyası yıpranıyor (Durum: %${Math.round(S.house.cond)}).`);
  }
  S.energy = Math.round(100 * energyFrac);
  S.player.x = hd.x; S.player.y = hd.y; S.player.dir = 'down';
  S.can = S.canMax;
  updateToolbar();
  saveGame(true);
  showReport(rep);
}
function processTrees(rep) {
  S.manavUsed = {};
  if (!S.trees) return;
  const rained = S.weather.rained;
  let ready = 0, dryN = 0, matured = 0;
  for (const k in S.trees) {
    const tr = S.trees[k], ft = FRUIT_TREES[tr.t];
    if (!ft) continue;
    const watered = tr.wet || rained;
    if (watered) {
      tr.dry = 0;
      if (tr.age < ft.days) {
        tr.age++;
        if (tr.age >= ft.days) matured++;
      } else if (ft.seasons.includes(S.season)) {
        const add = Math.round(ft.yield * rnd(0.85, 1.15));
        tr.fruit = Math.min(25, (tr.fruit || 0) + add);
        if (tr.fruit >= 1) ready++;
      }
    } else {
      tr.dry = (tr.dry || 0) + 1;
      if (tr.dry >= 2) dryN++;
    }
    tr.wet = false;
  }
  if (matured) rep.push(`🌳 ${matured} meyve ağacın büyüyüp olgunlaştı!`);
  if (ready) rep.push(`🍎 ${ready} meyve ağacında toplanacak meyve var (✋ ile topla).`);
  if (dryN) rep.push(`💧 ${dryN} meyve ağacın susuz kaldı! Sulama kabıyla sula.`);
}
function processCrops(rep) {
  const rained = S.weather.rained;
  let died = 0, dry = 0, grown = 0;
  for (const k in S.fields) {
    const f = S.fields[k], c = f.crop;
    if (c && !c.dead) {
      const C = CROPS[c.t];
      const watered = f.wet || rained;
      if (c.g >= C.days) { c.ripe++; if (c.ripe > 6) { c.dead = true; died++; } }
      else if (watered) {
        const rate = S.season === 3 ? (C.winterRate || 0) : 1;
        const before = c.g; c.g = Math.min(C.days, c.g + rate); c.dry = 0;
        if (before < C.days && c.g >= C.days) grown++;
      } else { c.dry++; if (c.dry >= 4) { c.dead = true; died++; } else if (c.dry >= 2) dry++; }
    }
    f.wet = false;
  }
  if (grown) rep.push(`🌾 ${grown} karo ekin hasada hazır!`);
  if (died) rep.push(`🥀 ${died} karo ekin kurudu ya da çürüdü.`);
  if (dry) rep.push(`⚠️ ${dry} karo ekin susuz kaldı! Sula ya da yağmur bekle (4 gün susuz kalırsa ölür).`);
  if (rained) S.weather.dry = 0; else S.weather.dry++;
}
function seasonChange(rep) {
  let died = 0;
  for (const k in S.fields) { const c = S.fields[k].crop; if (c && !c.dead && !CROPS[c.t].seasons.includes(S.season)) { c.dead = true; died++; } }
  rep.push(`${SEASON_ICON[S.season]} ${SEASONS[S.season]} mevsimi başladı!`);
  if (died) rep.push(`🥀 Mevsim değişimiyle ${died} karo ekin öldü.`);
  if (S.season === 3) rep.push('❄️ Kışın sadece buğday ve arpa (yavaş) büyür. Hayvanların daha çok bakıma ihtiyacı var.');
}
function processAnimals(rep) {
  const beauty = farmBeauty();
  const dead = [];
  let unfed = 0;
  for (const a of S.animals) {
    const A = ANIMALS[a.type];
    a.age++;
    if (a.fed) a.health += 4; else { a.health -= 12; a.happy -= 18; unfed++; }
    if (a.watered) a.happy += 2; else { a.happy -= 10; a.health -= 5; }
    if (a.petted) a.happy += 8; else a.happy -= 3;
    a.happy += Math.min(6, beauty / 25);
    if (S.season === 3) a.happy -= 2;
    if (a.sick) a.health -= 8;
    else if (Math.random() < (a.health < 50 ? 0.15 : 0.015)) { a.sick = true; rep.push(`🤒 ${A.icon} ${a.name} hastalandı! Veteriner çağır.`); }
    a.happy = clamp(a.happy, 0, 100); a.health = clamp(a.health, 0, 100);
    if (a.health <= 0) { dead.push(a); continue; }
    if (a.fed && !a.sick) {
      let amt = A.perDay * (0.4 + 0.6 * a.happy / 100) * (0.5 + 0.5 * a.health / 100);
      if (a.type === 'tavuk') amt = Math.random() < (0.35 + 0.65 * a.happy / 100) ? 1 : 0;
      const b = A.building; S.pending[b][A.product] = (S.pending[b][A.product] || 0) + amt;
    }
    a.fed = false; a.watered = false; a.petted = false;
  }
  if (unfed) rep.push(`🍽️ ${unfed} hayvan dün aç kaldı! Sağlıkları düşüyor.`);
  for (const a of dead) rep.push(`💀 ${ANIMALS[a.type].icon} ${a.name} öldü... (bakımsızlık)`);
  S.animals = S.animals.filter(a => !dead.includes(a));
  // Tilki saldırısı
  const hens = S.animals.filter(a => a.type === 'tavuk');
  if (hens.length && Math.random() < 0.025) { const h = pick(hens); S.animals = S.animals.filter(a => a !== h); rep.push(`🦊 Gece tilki kümese girdi ve ${h.name} adlı tavuğu kaptı!`); }
}
function processBank(rep) {
  const b = S.bank;
  if (b.deposit > 0) { const i = b.deposit * BANK.depositRate / DAYS_PER_YEAR; b.deposit += i; rep.push(`🏦 Mevduat faizi: +${fmt(i)} (bakiye ${fmt(b.deposit)})`); }
  const today = dayAbs();
  for (const L of b.loans) {
    const overdue = today > L.due;
    const rate = overdue ? BANK.lateRate : L.rate;
    L.bal += L.bal * rate / DAYS_PER_YEAR;
    if (overdue) {
      rep.push(`🚨 ${L.name} vadesi ${today - L.due} gün geçti! Gecikme faizi %${Math.round(BANK.lateRate * 100)}. Borç: ${fmt(L.bal)}`);
      if (today - L.due >= 7) seize(L, rep);
    } else if (L.due - today <= 3) rep.push(`📅 ${L.name} vadesine ${L.due - today} gün kaldı. Borç: ${fmt(L.bal)}`);
  }
  b.loans = b.loans.filter(l => l.bal > 1);
  if (S.insuranceUntil && S.insuranceUntil === today) rep.push('🛡️ TARSİM poliçen bugün sona eriyor.');
}
function seize(L, rep) {
  rep.push('⚖️ İCRA: Banka borcu tahsil etmek için hesaplarına ve varlıklarına el koyuyor!');
  const take = (amt, desc) => { const x = Math.min(amt, L.bal); L.bal -= x; return x; };
  let x = take(S.bank.deposit); S.bank.deposit -= x;
  if (L.bal > 0 && S.money > 0) { x = take(S.money); S.money -= x; logTx(-x, 'Haciz tahsilatı'); }
  while (L.bal > 1) {
    const cand = [];
    World.parcels.forEach((p, i) => { if (S.owned[i] && i !== 0) cand.push({ kind: 'land', i, val: landValue(p) * 0.7 }); });
    S.implements.forEach(o => cand.push({ kind: 'impl', o, val: machineValue(o) * 0.7 }));
    S.vehicles.forEach(o => { if (!o.rented) cand.push({ kind: 'veh', o, val: machineValue(o) * 0.7 }); });
    S.animals.forEach(o => cand.push({ kind: 'anim', o, val: animalValue(o) * 0.7 }));
    if (!cand.length) break;
    cand.sort((a, b) => b.val - a.val);
    const c = cand[0];
    if (c.kind === 'land') { S.owned[c.i] = false; clearParcelFields(c.i); rep.push(`⚖️ Parsel ${c.i + 1} haczedildi ve satıldı.`); }
    if (c.kind === 'impl') { S.implements = S.implements.filter(o => o !== c.o); S.vehicles.forEach(v => { if (v.attached === c.o.id) v.attached = null; }); rep.push(`⚖️ ${MACHINES[c.o.type].name} haczedildi.`); }
    if (c.kind === 'veh') { S.vehicles = S.vehicles.filter(o => o !== c.o); rep.push(`⚖️ ${MACHINES[c.o.type].name} haczedildi.`); }
    if (c.kind === 'anim') { S.animals = S.animals.filter(o => o !== c.o); rep.push(`⚖️ ${ANIMALS[c.o.type].name} ${c.o.name} haczedildi.`); }
    const used = Math.min(c.val, L.bal); L.bal -= used;
    if (c.val > used) { S.money += c.val - used; }
  }
}
function clearParcelFields(i) {
  const p = World.parcels[i];
  for (let y = p.y0; y <= p.y1; y++) for (let x = p.x0; x <= p.x1; x++) { delete S.fields[fkey(x, y)]; delete S.decor[fkey(x, y)]; }
}
function processMarket() {
  for (const k in S.priceMult) {
    S.prevMult[k] = S.priceMult[k];
    let target = 1;
    if (CROPS[k]) { if (S.season === 2 && CROPS[k].machine) target = 0.88; else if (S.season === 3) target = 1.15; else if (S.season === 1 && ['domates', 'cilek', 'patates'].includes(k)) target = 0.9; }
    const vol = CROPS[k] ? 0.06 : 0.03;
    let m = S.priceMult[k] * (1 + rnd(-vol, vol));
    m += (target - m) * 0.12;
    S.priceMult[k] = clamp(m, 0.6, 1.7);
  }
  for (const k in S.animalMult) S.animalMult[k] = clamp(S.animalMult[k] * (1 + rnd(-0.04, 0.04)) + (1 - S.animalMult[k]) * 0.1, 0.75, 1.35);
}
function newWeather(rep) {
  const w = S.weather;
  if (!w.forecast.length) w.forecast = [rollWeather(S.season)];
  const fc = w.forecast.shift();
  w.now = sanitizeWeather(Math.random() < 0.75 ? fc : rollWeather(S.season), S.season);
  while (w.forecast.length < 3) w.forecast.push(rollWeather(S.season));
  w.forecast = w.forecast.map(x => sanitizeWeather(x, S.season));
  w.rained = WEATHER[w.now].wet;
  rep.push(`${WEATHER[w.now].icon} Bugün hava: <b>${WEATHER[w.now].name}</b>. Yarın: ${WEATHER[w.forecast[0]].icon} ${WEATHER[w.forecast[0]].name}`);
  if (w.dry >= 5 && S.season !== 3) rep.push(`🏜️ KURAKLIK: ${w.dry} gündür yağmur yok! Ekinleri sulamayı unutma.`);
  if (w.now === 'dolu' || w.now === 'firtina') rep.push('⚠️ Şiddetli hava uyarısı! Makineleri garaja çek.');
}
function processDecor(rep) {
  let sprinkled = 0, honey = false;
  for (const k in S.decor) {
    const d = S.decor[k], [x, y] = k.split(',').map(Number);
    if (d.t === 'fiskiye') {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        if (ownedField(x + dx, y + dy)) { const f = getField(x + dx, y + dy); if (f.p || f.crop) { f.wet = true; sprinkled++; } }
        const tr = S.trees && S.trees[fkey(x + dx, y + dy)];
        if (tr) { tr.wet = true; sprinkled++; }
      }
      d.spray = 1;
    }
    if (d.t === 'elma_agaci' && (S.season === 1 || S.season === 2)) d.fruit = Math.min(20, (d.fruit || 0) + rnd(1.5, 4));
    if (d.t === 'ari_kovani' && S.season !== 3) { d.honey = Math.min(6, (d.honey || 0) + 0.3); if (d.honey >= 2) honey = true; }
  }
  if (sprinkled) rep.push(`⛲ Fıskiyeler ${sprinkled} karoyu suladı.`);
  if (honey) rep.push('🍯 Arı kovanlarında bal birikti, ✋ ile topla.');
}
function randomEvents(rep) {
  // Zararlı böcek salgını
  const pestCh = [0.08, 0.13, 0.05, 0][S.season];
  if (Math.random() < pestCh) {
    const cand = World.parcels.filter((p, i) => S.owned[i] && hasCrops(p));
    if (cand.length) {
      const p = pick(cand); let n = 0;
      for (let y = p.y0; y <= p.y1; y++) for (let x = p.x0; x <= p.x1; x++) { const f = peekField(x, y); if (f && f.crop && !f.crop.dead && Math.random() < 0.7) { f.crop.pest = true; n++; } }
      if (n) rep.push(`🐛 ZARARLI SALGINI: Parsel ${p.no}'de ${n} karo ekine süne/böcek dadandı! İlaçlamazsan verim yarıya düşer.`);
    }
  }
  // Kargalar
  World.parcels.forEach((p, i) => {
    if (!S.owned[i] || !hasCrops(p)) return;
    let scare = false;
    for (let y = p.y0 - 1; y <= p.y1 + 1 && !scare; y++) for (let x = p.x0 - 1; x <= p.x1 + 1; x++) { const d = S.decor[fkey(x, y)]; if (d && DECOR[d.t].scare) { scare = true; break; } }
    if (scare || Math.random() > 0.45) return;
    let eaten = 0;
    for (let t = 0; t < 8 && eaten < 4; t++) {
      const x = p.x0 + Math.floor(Math.random() * (p.x1 - p.x0 + 1)), y = p.y0 + Math.floor(Math.random() * (p.y1 - p.y0 + 1));
      const f = peekField(x, y); if (f && f.crop && !f.crop.dead && f.crop.g < 2) { f.crop = null; eaten++; }
    }
    if (eaten) rep.push(`🐦‍⬛ Kargalar Parsel ${p.no}'de ${eaten} karo tohumu yedi! (Korkuluk koy)`);
  });
  // Piyasa haberleri
  if (Math.random() < 0.06) { const k = pick(Object.keys(CROPS)); S.priceMult[k] = clamp(S.priceMult[k] * 1.25, 0.6, 1.7); rep.push(`📰 Piyasa: ${CROPS[k].name} fiyatları ihracat talebiyle yükseldi!`); }
  if (Math.random() < 0.04) { const k = pick(Object.keys(CROPS)); S.priceMult[k] = clamp(S.priceMult[k] * 0.8, 0.6, 1.7); rep.push(`📰 Piyasa: ${CROPS[k].name} fiyatları ithalat nedeniyle düştü.`); }
  if (Math.random() < 0.03 && S.weather.now !== 'firtina') { const pay = P(rnd(2000, 6000)); earn(pay, 'Tarım desteği (DGD)'); rep.push(`🏛️ Devlet tarım desteği hesabına yattı: +${fmt(pay)}`); }
}
function hasCrops(p) {
  for (let y = p.y0; y <= p.y1; y++) for (let x = p.x0; x <= p.x1; x++) { const f = peekField(x, y); if (f && f.crop && !f.crop.dead) return true; }
  return false;
}

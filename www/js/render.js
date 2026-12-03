'use strict';
// ================== ÇİZİM ==================
const RD = { cv: null, ctx: null, light: null, lctx: null, zoom: 3, camX: 0, camY: 0, drops: [], t: 0 };

function initRender() {
  RD.cv = document.getElementById('game');
  RD.ctx = RD.cv.getContext('2d');
  RD.light = document.createElement('canvas');
  RD.lctx = RD.light.getContext('2d');
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  for (let i = 0; i < 220; i++) RD.drops.push({ x: Math.random(), y: Math.random(), s: rnd(0.6, 1.2) });
}
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const w = window.innerWidth, h = window.innerHeight;
  RD.cv.width = Math.floor(w * dpr); RD.cv.height = Math.floor(h * dpr);
  RD.cv.style.width = w + 'px'; RD.cv.style.height = h + 'px';
  RD.light.width = RD.cv.width; RD.light.height = RD.cv.height;
  const tilesVisible = Math.min(w, h) < 500 ? 11 : 14;
  RD.zoom = Math.max(2, Math.round(Math.min(RD.cv.width, RD.cv.height) / (TILE * tilesVisible)));
}

function nightAlpha() {
  const t = S.time;
  let a;
  if (t < 420) a = 0.5 * (1 - (t - 360) / 60);
  else if (t < 1080) a = 0;
  else if (t < 1230) a = 0.62 * (t - 1080) / 150;
  else a = 0.62 + Math.min(0.1, (t - 1230) / 600);
  return clamp(a + WEATHER[S.weather.now].dark, 0, 0.8);
}

function render(dt) {
  const g = RD.ctx, cv = RD.cv;
  RD.t += dt;
  g.imageSmoothingEnabled = false;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#1b2a14'; g.fillRect(0, 0, cv.width, cv.height);
  if (!S) return;
  const z = RD.zoom;
  const vw = cv.width / z, vh = cv.height / z;
  const v = curVehicle();
  const fx = v ? v.x : S.player.x, fy = v ? v.y : S.player.y - 8;
  RD.camX = clamp(fx - vw / 2, 0, Math.max(0, MAP_W * TILE - vw));
  RD.camY = clamp(fy - vh / 2, 0, Math.max(0, MAP_H * TILE - vh));
  const cx = Math.round(RD.camX * z) / z, cy = Math.round(RD.camY * z) / z;
  g.setTransform(z, 0, 0, z, -cx * z, -cy * z);

  const x0 = Math.max(0, Math.floor(cx / TILE) - 1), y0 = Math.max(0, Math.floor(cy / TILE) - 1);
  const x1 = Math.min(MAP_W - 1, Math.ceil((cx + vw) / TILE) + 1), y1 = Math.min(MAP_H - 1, Math.ceil((cy + vh) / TILE) + 2);
  const season = S.season;
  const waterFrame = Math.floor(RD.t * 1.5) % 2;
  const rainWet = S.weather.rained;
  const sprites = [];

  // ---- Zemin ----
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const t = World.tiles[y][x];
    const hv = (x * 73856093 ^ y * 19349663) >>> 0;
    let key = 'grass', variant = hv % 4;
    switch (t) {
      case T.PATH: key = 'path'; break;
      case T.ROAD: key = 'road'; break;
      case T.WATER: key = 'water'; variant = (hv + waterFrame) % 2; break;
      case T.SAND: key = 'sand'; break;
      case T.PEN: key = 'pen'; break;
      case T.FLOWER: key = 'flower'; break;
      case T.FENCE: key = 'grass'; break;
      case T.BUILD: key = (y >= 22 ? 'path' : 'road'); break;
      case T.FIELD: {
        const pi = World.parcelAt[y][x];
        if (!S.owned[pi]) key = 'meadow';
        else {
          const f = S.fields[x + ',' + y];
          if (f && (f.p || f.crop)) key = (f.wet || rainWet) ? 'plowed_wet' : 'plowed';
          else key = 'stubble';
        }
        break;
      }
    }
    g.drawImage(getTileCanvas(key, season, variant), x * TILE, y * TILE);
    if (t === T.FIELD) {
      const p = World.parcels[World.parcelAt[y][x]];
      // Eğim gölgelendirmesi (yükseklik hissi)
      if (p.slope > 0) {
        const ly = (y - p.y0) / (p.y1 - p.y0);
        g.fillStyle = `rgba(0,0,0,${(ly * p.slope * 0.012).toFixed(3)})`; g.fillRect(x * TILE, y * TILE, TILE, TILE);
        const step = Math.max(3, 14 - p.slope);
        if ((y - p.y0 + Math.floor((x - p.x0) / 3)) % step === 0) { g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x * TILE, y * TILE + 7, TILE, 1); }
      }
      const f = S.fields[x + ',' + y];
      if (f && f.crop) {
        const st = cropStage(f.crop);
        g.drawImage(getCropCanvas(f.crop.t, st), x * TILE, y * TILE - 4);
        if (f.crop.pest && !f.crop.dead) { const bx = x * TILE + 3 + Math.sin(RD.t * 6 + x) * 3, by = y * TILE + 5 + Math.cos(RD.t * 5 + y) * 2; R(g, bx, by, 2, 1, '#222'); R(g, bx + 5, by + 4, 2, 1, '#222'); }
        if (f.crop.fert && st !== 'dead' && st < 3) { R(g, x * TILE + 1, y * TILE + 14, 1, 1, '#ffffff'); R(g, x * TILE + 12, y * TILE + 13, 1, 1, '#ffffff'); }
      } else if (f && f.fert) { R(g, x * TILE + 4, y * TILE + 6, 1, 1, '#fff'); R(g, x * TILE + 10, y * TILE + 10, 1, 1, '#fff'); }
    }
    if (t === T.TREE) { const hv2 = hv % 3; sprites.push({ y: (y + 1) * TILE, d: () => g.drawImage(getTreeCanvas(season, hv2), x * TILE - 4, y * TILE - 15) }); }
    else if (t === T.ROCK) sprites.push({ y: (y + 1) * TILE - 2, d: () => g.drawImage(getRockCanvas(), x * TILE, y * TILE) });
    else if (t === T.FENCE) sprites.push({ y: (y + 1) * TILE - 3, d: () => drawFenceTile(g, x, y) });
    const dk = x + ',' + y, d = S.decor[dk];
    if (d) {
      if (d.t === 'tasyol') drawDecor(g, d.t, x, y, d, season);
      else sprites.push({ y: (y + 1) * TILE - 1, d: () => drawDecor(g, d.t, x, y, d, season) });
    }
    const ft = S.trees && S.trees[dk];
    if (ft) sprites.push({ y: (y + 1) * TILE - 1, d: () => drawFruitTree(g, x, y, ft, season) });
  }

  // ---- Parsel tabelaları ----
  World.parcels.forEach((p, i) => {
    if (p.x0 > x1 || p.x0 < x0 - 2 || p.y0 > y1 || p.y0 < y0 - 2) return;
    const owned = S.owned[i];
    sprites.push({ y: p.y0 * TILE + 15, d: () => drawSign(g, p.x0 * TILE, p.y0 * TILE - 2, owned ? `P${p.no} • %${p.slope}` : `SATILIK P${p.no}`, owned ? '#2a3a1a' : '#b3261e') });
  });

  // ---- Depo, Kasaba Meydanları ve Köprü tabelaları ----
  sprites.push({ y: 31 * TILE + 15, d: () => drawSign(g, 9 * TILE, 31 * TILE - 2, 'DEPO', '#3a2a1a') });
  sprites.push({ y: 13 * TILE + 15, d: () => drawSign(g, 24 * TILE, 13 * TILE - 2, 'HASANBEYLİ MEYDANI', '#2a3a1a') });
  sprites.push({ y: 13 * TILE + 15, d: () => drawSign(g, 66 * TILE, 13 * TILE - 2, 'ÇAMLIK KÖPRÜSÜ →', '#1e4e8c') });
  sprites.push({ y: 47 * TILE + 15, d: () => drawSign(g, 66 * TILE, 47 * TILE - 2, 'GÜNEY KÖPRÜSÜ →', '#1e4e8c') });
  sprites.push({ y: 13 * TILE + 15, d: () => drawSign(g, 96 * TILE, 13 * TILE - 2, 'ÇAMLIK MEYDANI', '#144c4c') });

  // ---- Binalar ----
  for (const b of World.buildings) {
    if (b.x > x1 || b.x + b.w < x0 || b.y > y1 || b.y + b.h < y0 - 2) continue;
    sprites.push({ y: (b.y + b.h) * TILE, d: () => {
      g.drawImage(getBuildingCanvas(b, season), b.x * TILE, b.y * TILE - 8);
      const st = BUILDING_STYLE[b.type];
      let signTxt = st.sign, signCol = '#3a2a1a';
      if (b.type === 'ev') {
        const owned = !b.homeId || (S.ownedHouses && S.ownedHouses.includes(b.homeId));
        if (b.homeId === S.activeHome || !b.homeId) { signTxt = S.farmName || 'ÇİFTLİK EVİ'; }
        else if (owned) { signTxt = 'EVİM'; signCol = '#257a25'; }
        else { signTxt = 'SATILIK EV'; signCol = '#b3261e'; }
      }
      if (signTxt) {
        g.font = 'bold 5px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        const w = g.measureText(signTxt).width + 6, sx = (b.x + b.w / 2) * TILE, sy = b.y * TILE + b.h * TILE * 0.45 - 1;
        R(g, sx - w / 2, sy - 4, w, 8, '#3a2a1a'); R(g, sx - w / 2 + 0.5, sy - 3.5, w - 1, 7, '#f6e7c1');
        g.fillStyle = signCol; g.fillText(signTxt, sx, sy + 0.3);
      }
    } });
  }

  // ---- Meydan Fıskiyeleri & Kahvehane Masaları ----
  if (World.fountain) sprites.push({ y: (World.fountain.y + 0.6) * TILE, d: () => drawTownFountain(g, World.fountain.x, World.fountain.y) });
  sprites.push({ y: 11.6 * TILE, d: () => drawTownFountain(g, 100, 11) });
  for (const tb of World.tables) sprites.push({ y: tb.y * TILE + 1, d: () => drawCafeTable(g, tb.x, tb.y) });

  // ---- Kasaba Halkı ----
  if (npcsVisible()) for (const n of G.npcs) sprites.push({ y: n.y, d: () => drawNpc(g, n) });

  // ---- Hayvanlar ----
  if (animalsVisible()) for (const a of S.animals) sprites.push({ y: a.py, d: () => drawAnimal(g, a) });

  // ---- Evcil Hayvanlar (Köpek & Kedi) ----
  if (S.pets) for (const pt of S.pets) sprites.push({ y: pt.y, d: () => drawPet(g, pt) });

  // ---- Park halindeki ekipmanlar (Depo) ----
  for (const imp of S.implements) {
    if (imp.stored || isAttached(imp.id) || imp.x === undefined) continue;
    const hl = G.nearImp && G.nearImp.id === imp.id;
    sprites.push({ y: imp.y + 3, d: () => drawParkedImplement(g, imp, hl) });
  }

  // ---- Araçlar ----
  for (const veh of S.vehicles) {
    if (veh.stored) continue;
    const m = MACHINES[veh.type];
    const imp = veh.attached ? getImpl(veh.attached) : null;
    sprites.push({ y: veh.y + 4, d: () => {
      if (m.kind === 'harvester') drawHarvester(g, veh, veh.lowered, imp || null); else drawTractor(g, veh, imp || null, veh.lowered);
      if (veh.stuck) {
        g.fillStyle = 'rgba(78, 48, 24, 0.65)';
        g.beginPath(); g.ellipse(veh.x, veh.y + 4, 15, 5, 0, 0, Math.PI * 2); g.fill();
        g.font = 'bold 4.5px sans-serif'; g.textAlign = 'center';
        g.fillStyle = 'rgba(180,30,20,0.9)'; g.fillRect(veh.x - 16, veh.y - 34, 32, 7);
        g.fillStyle = '#fff'; g.fillText('SAPLANDI!', veh.x, veh.y - 29);
      }
      if (veh.rented) { g.font = 'bold 4px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('KİRALIK', veh.x, veh.y - 30); }
    } });
  }

  // ---- Oyuncu ----
  if (!S.inVehicle) sprites.push({ y: S.player.y, d: () => drawPlayer(g, S.player.x, S.player.y, S.player.dir, S.player.walk) });

  sprites.sort((a, b) => a.y - b.y);
  for (const s of sprites) s.d();

  // ---- Çeki Zincirleri (Saplanan traktörü çekme) ----
  for (const veh of S.vehicles) {
    if (veh.stored || !veh.towing) continue;
    const sv = S.vehicles.find(x => x.id === veh.towing && !x.stored);
    if (sv) drawTowChain(g, veh.x, veh.y - 2, sv.x, sv.y - 2);
  }

  // ---- Biçerdöver -> Römork tahıl boşaltma borusu ve akış animasyonu ----
  if (G.transfers && G.transfers.length) {
    for (const tr of G.transfers) {
      g.strokeStyle = '#333'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(tr.x1, tr.y1); g.lineTo(tr.x2, tr.y2 - 8); g.stroke();
      g.strokeStyle = tr.col; g.lineWidth = 2;
      g.beginPath(); g.moveTo(tr.x2, tr.y2 - 8); g.lineTo(tr.x2, tr.y2 + 1); g.stroke();
      const spark = Math.sin(RD.t * 25) * 1.5;
      R(g, tr.x2 - 1 + spark, tr.y2 - 3, 2, 2, '#fff5a0');
    }
  }

  // ---- Hedef karo ----
  if (!S.inVehicle && !G.prompt) {
    const ft = facingTile();
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 0.7;
    g.strokeRect(ft.x * TILE + 0.5, ft.y * TILE + 0.5, TILE - 1, TILE - 1);
    if (S.tool === 'decor' && S.decorSel && S.decorInv[S.decorSel] > 0) {
      g.globalAlpha = 0.55; drawDecor(g, S.decorSel, ft.x, ft.y, null, season); g.globalAlpha = 1;
      if (canPlaceDecor(ft.x, ft.y)) { g.fillStyle = 'rgba(255,0,0,0.25)'; g.fillRect(ft.x * TILE, ft.y * TILE, TILE, TILE); }
    } else if (S.tool === 'sapling' && S.saplingSel && (S.saplings[S.saplingSel] || 0) > 0) {
      g.globalAlpha = 0.6; drawFruitTree(g, ft.x, ft.y, { t: S.saplingSel, age: 0, wet: false, fruit: 0 }, season); g.globalAlpha = 1;
      if (canPlantTree(ft.x, ft.y)) { g.fillStyle = 'rgba(255,0,0,0.25)'; g.fillRect(ft.x * TILE, ft.y * TILE, TILE, TILE); }
    }
  }
  // Araç çalışma alanı / çeki göstergesi
  if (v && v.lowered) {
    const m = MACHINES[v.type], d = DIRV[v.dir], s = m.kind === 'harvester' ? 1 : -1;
    const imp = v.attached ? getImpl(v.attached) : null;
    const rows = imp ? (MACHINES[imp.type].width || 1) : 0;
    const offs = rows ? rowOffsets(rows) : [];
    const bx = Math.floor(v.x / TILE) + d.x * s, by = Math.floor(v.y / TILE) + d.y * s;
    g.strokeStyle = 'rgba(255,240,120,0.75)'; g.lineWidth = 0.6;
    for (const k of offs) {
      if (d.x) g.strokeRect(bx * TILE, (by + k) * TILE, TILE, TILE);
      else g.strokeRect((bx + k) * TILE, by * TILE, TILE, TILE);
    }
  } else if (v && !v.attached && G.nearImp) {
    const d = DIRV[v.dir], s = MACHINES[v.type].kind === 'harvester' ? 1 : -1;
    const hx = v.x + d.x * 16 * s, hy = v.y + d.y * 16 * s;
    g.strokeStyle = '#5cd65c'; g.lineWidth = 0.9;
    g.beginPath(); g.arc(hx, hy, 4, 0, Math.PI * 2); g.stroke();
  }

  // ---- Efekt yazıları ----
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const f of G.fx) {
    g.globalAlpha = clamp(1.4 - f.t, 0, 1);
    g.font = 'bold 6px sans-serif';
    g.fillStyle = '#000'; g.fillText(f.text, f.x + 0.4, f.y - f.t * 10 + 0.4);
    g.fillStyle = f.col; g.fillText(f.text, f.x, f.y - f.t * 10);
  }
  g.globalAlpha = 1;

  // ---- Gece ve ışıklar ----
  const na = nightAlpha();
  if (na > 0.01) {
    const L = RD.lctx, lw = RD.light.width, lh = RD.light.height;
    L.globalCompositeOperation = 'source-over';
    L.clearRect(0, 0, lw, lh);
    L.fillStyle = `rgba(10,14,40,${na})`; L.fillRect(0, 0, lw, lh);
    if (na > 0.25) {
      L.globalCompositeOperation = 'destination-out';
      const light = (wx, wy, r, k) => {
        const sx = (wx - cx) * z, sy = (wy - cy) * z, sr = r * z;
        if (sx < -sr || sy < -sr || sx > lw + sr || sy > lh + sr) return;
        const gr = L.createRadialGradient(sx, sy, 0, sx, sy, sr);
        gr.addColorStop(0, `rgba(0,0,0,${k})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
        L.fillStyle = gr; L.beginPath(); L.arc(sx, sy, sr, 0, Math.PI * 2); L.fill();
      };
      for (const k in S.decor) if (DECOR[S.decor[k].t].light) { const [x, y] = k.split(',').map(Number); light((x + 0.5) * TILE, y * TILE + 2, 48, 0.95); }
      for (const b of World.buildings) light((b.door.x + 0.5) * TILE, b.door.y * TILE - 6, 34, 0.85);
      for (const veh of S.vehicles) if (veh.id === S.inVehicle) { const d = DIRV[veh.dir]; light(veh.x + d.x * 24, veh.y + d.y * 24 - 4, 40, 0.9); light(veh.x, veh.y - 6, 18, 0.6); }
      if (!S.inVehicle) light(S.player.x, S.player.y - 8, 26, 0.6);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(RD.light, 0, 0);
    // pencere ışıkları
    if (na > 0.3) {
      g.setTransform(z, 0, 0, z, -cx * z, -cy * z);
      g.fillStyle = 'rgba(255,220,120,0.55)';
      for (const b of World.buildings) if (['ev', 'market', 'kahvehane', 'butik', 'emlak', 'fidanci', 'manav', 'toptanci', 'banka', 'tapu', 'pazar', 'istasyon', 'koy_evi', 'muhtar1', 'muhtar2', 'market2', 'kahvehane2', 'butik2', 'istasyon2', 'koy_evi2', 'koy_evi3'].includes(b.type)) { const wy = b.y * TILE - 8 + Math.floor((b.h * TILE + 8) * 0.45) + 9; g.fillRect(b.x * TILE + 9, wy, 8, 7); g.fillRect((b.x + b.w) * TILE - 17, wy, 8, 7); }
    }
  }

  // ---- Hava efektleri (ekran uzayı) ----
  g.setTransform(1, 0, 0, 1, 0, 0);
  const W = cv.width, H = cv.height, wn = S.weather.now;
  if (['yagmurlu', 'firtina', 'dolu'].includes(wn)) {
    const n = wn === 'yagmurlu' ? 120 : 220, wind = wn === 'firtina' ? 0.5 : 0.15;
    g.strokeStyle = wn === 'dolu' ? 'rgba(235,245,255,0.85)' : 'rgba(170,200,255,0.55)'; g.lineWidth = Math.max(1, z * 0.35);
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const d = RD.drops[i];
      if (!G.modalOpen) { d.y += dt * 1.6 * d.s; d.x += dt * wind * d.s; if (d.y > 1) { d.y -= 1; d.x = Math.random(); } if (d.x > 1) d.x -= 1; }
      const px = d.x * W, py = d.y * H;
      if (wn === 'dolu') { g.moveTo(px, py); g.lineTo(px + 2, py + 2); } else { g.moveTo(px, py); g.lineTo(px + wind * 30 * z * 0.3, py + 14 * z * 0.3 * d.s); }
    }
    g.stroke();
  } else if (wn === 'kar') {
    g.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 160; i++) {
      const d = RD.drops[i];
      if (!G.modalOpen) { d.y += dt * 0.12 * d.s; d.x += Math.sin(RD.t + i) * dt * 0.02; if (d.y > 1) { d.y -= 1; d.x = Math.random(); } }
      g.fillRect(((d.x % 1) + 1) % 1 * W, d.y * H, z * 0.6 * d.s, z * 0.6 * d.s);
    }
  } else if (wn === 'sicak') {
    g.fillStyle = 'rgba(255,170,60,0.08)'; g.fillRect(0, 0, W, H);
  }
  if (G.flash > 0) { g.fillStyle = `rgba(255,255,255,${clamp(G.flash, 0, 1) * 0.7})`; g.fillRect(0, 0, W, H); }
  else if (wn === 'firtina' && Math.random() < 0.004 && !G.modalOpen) G.flash = 1;
}

function drawFenceTile(g, x, y) {
  const px = x * TILE, py = y * TILE;
  const h = tileAt(x - 1, y) === T.FENCE || tileAt(x + 1, y) === T.FENCE;
  const vv = tileAt(x, y - 1) === T.FENCE || tileAt(x, y + 1) === T.FENCE;
  R(g, px + 6, py + 2, 4, 13, '#8a5a2b'); R(g, px + 6, py + 2, 4, 1, '#b07a3e');
  if (h) { R(g, px, py + 5, 16, 2, '#a8743a'); R(g, px, py + 10, 16, 2, '#a8743a'); }
  if (vv) { R(g, px + 7, py, 2, 16, '#a8743a'); }
}

// Mini harita
function drawMinimap(canvas, showPlayer) {
  const g = canvas.getContext('2d');
  const s = Math.floor(Math.min(canvas.width / MAP_W, canvas.height / MAP_H));
  canvas.width = MAP_W * s; canvas.height = MAP_H * s;
  const col = { 0: '#6db24a', 1: '#c49a6c', 2: '#3d8ed8', 3: '#8db558', 4: '#2f6d2f', 5: '#8e4a3a', 6: '#6b6e72', 7: '#8a5a2b', 8: '#c8b37a', 9: '#7cc45a', 10: '#8a8f96', 11: '#e3cf8e' };
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    let c = col[World.tiles[y][x]];
    const pi = World.parcelAt[y][x];
    if (pi >= 0) { c = S.owned[pi] ? '#a07a4a' : '#5f8f3e'; const f = S.fields[x + ',' + y]; if (S.owned[pi] && f && f.crop) c = f.crop.dead ? '#6a4a28' : (f.crop.g >= CROPS[f.crop.t].days ? '#f2c94c' : '#3fa34d'); }
    g.fillStyle = c; g.fillRect(x * s, y * s, s, s);
  }
  g.font = `bold ${s * 4}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  World.parcels.forEach((p, i) => {
    const mx = (p.x0 + p.x1 + 1) / 2 * s, my = (p.y0 + p.y1 + 1) / 2 * s;
    g.fillStyle = S.owned[i] ? '#fff' : '#ffdddd'; g.strokeStyle = '#000'; g.lineWidth = 2;
    g.strokeText('P' + p.no, mx, my); g.fillText('P' + p.no, mx, my);
  });
  if (showPlayer) {
    const v = curVehicle(); const px = (v ? v.x : S.player.x) / TILE * s, py = (v ? v.y : S.player.y) / TILE * s;
    g.fillStyle = '#ff2d55'; g.beginPath(); g.arc(px, py, s * 1.6, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke();
  }
}

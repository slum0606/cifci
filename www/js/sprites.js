'use strict';
// ================== PROSEDÜREL PİKSEL GRAFİKLER ==================
const Spr = { cache: {} };

function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function R(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
function specks(ctx, rr, n, colors, w = TILE, h = TILE) {
  for (let i = 0; i < n; i++) { R(ctx, Math.floor(rr() * w), Math.floor(rr() * h), 1, 1, colors[Math.floor(rr() * colors.length)]); }
}

const GRASS_COL = [
  { base: '#6db24a', d: '#5c9c3c', l: '#82c45e' },
  { base: '#79b844', d: '#68a338', l: '#90cc58' },
  { base: '#a3a04a', d: '#8e8a3c', l: '#bdb560' },
  { base: '#e6edf2', d: '#cfd9e2', l: '#ffffff' },
];

function getTileCanvas(key, season, variant) {
  const ck = key + '_' + season + '_' + variant;
  if (Spr.cache[ck]) return Spr.cache[ck];
  const c = mkCanvas(TILE, TILE), g = c.getContext('2d');
  const rr = seededRng(variant * 977 + season * 31 + key.length * 7);
  const gc = GRASS_COL[season];
  const grass = () => { R(g, 0, 0, 16, 16, gc.base); specks(g, rr, 14, [gc.d]); specks(g, rr, 6, [gc.l]); };
  switch (key) {
    case 'grass': grass(); if (variant === 3 && season !== 3) { R(g, 4, 5, 1, 2, gc.d); R(g, 10, 10, 1, 2, gc.d); } break;
    case 'flower': grass(); if (season !== 3) {
      const cols = ['#ff6b8a', '#ffd84a', '#ffffff', '#b07cff'];
      for (let i = 0; i < 4; i++) { const x = 2 + Math.floor(rr() * 12), y = 2 + Math.floor(rr() * 12); R(g, x, y + 1, 1, 2, '#3f7f2a'); R(g, x - 1, y, 3, 1, cols[(i + variant) % 4]); R(g, x, y - 1, 1, 3, cols[(i + variant) % 4]); R(g, x, y, 1, 1, '#fff3a0'); }
    } break;
    case 'path': R(g, 0, 0, 16, 16, season === 3 ? '#d8d2c8' : '#c49a6c'); specks(g, rr, 18, season === 3 ? ['#c5bdb0', '#eeeae4'] : ['#b0875a', '#d4ad80', '#a57c50']); break;
    case 'road': R(g, 0, 0, 16, 16, '#6b6e72'); specks(g, rr, 20, ['#5d6064', '#7a7d82']); if (season === 3) specks(g, rr, 12, ['#e9eef3']); break;
    case 'sand': R(g, 0, 0, 16, 16, '#e3cf8e'); specks(g, rr, 16, ['#d4bd78', '#efe0a8']); break;
    case 'pen': R(g, 0, 0, 16, 16, '#c8b37a'); specks(g, rr, 14, ['#e0cc8a', '#a8935c']); for (let i = 0; i < 4; i++) R(g, Math.floor(rr() * 13), Math.floor(rr() * 16), 3, 1, '#e8d58e'); break;
    case 'water': {
      R(g, 0, 0, 16, 16, season === 3 ? '#9cc7e6' : '#3d8ed8');
      const o = variant % 2 * 4;
      for (let i = 0; i < 3; i++) R(g, (o + i * 6 + Math.floor(rr() * 3)) % 14, 3 + i * 5, 3, 1, season === 3 ? '#d8ecf8' : '#6fb3f0');
    } break;
    case 'meadow': R(g, 0, 0, 16, 16, season === 3 ? '#e0e8ee' : (season === 2 ? '#9a9446' : '#5f9e3e')); for (let i = 0; i < 9; i++) { const x = Math.floor(rr() * 15), y = Math.floor(rr() * 13); R(g, x, y, 1, 3, season === 3 ? '#c8d4de' : (season === 2 ? '#7f7a34' : '#4a8530')); } break;
    case 'stubble': R(g, 0, 0, 16, 16, season === 3 ? '#e2e8ec' : '#8db558'); for (let y = 1; y < 16; y += 4) for (let x = (y % 8 === 1 ? 1 : 3); x < 16; x += 4) R(g, x, y, 1, 2, season === 3 ? '#c5ced6' : '#6f9a40'); break;
    case 'plowed': R(g, 0, 0, 16, 16, '#7b5134'); for (let y = 1; y < 16; y += 4) { R(g, 0, y, 16, 1, '#5f3c24'); R(g, 0, y + 1, 16, 1, '#8d6141'); } specks(g, rr, 6, ['#6a442b']); break;
    case 'plowed_wet': R(g, 0, 0, 16, 16, '#573722'); for (let y = 1; y < 16; y += 4) { R(g, 0, y, 16, 1, '#3f2716'); R(g, 0, y + 1, 16, 1, '#664430'); } specks(g, rr, 6, ['#4a2e1c']); break;
  }
  Spr.cache[ck] = c;
  return c;
}

// ---------- Ekin sprite'ları ----------
function cropStage(crop) {
  const c = CROPS[crop.t];
  if (crop.dead) return 'dead';
  if (crop.g >= c.days) return 3;
  const f = crop.g / c.days;
  return f < 0.25 ? 0 : f < 0.6 ? 1 : 2;
}
function getCropCanvas(type, stage) {
  const ck = 'crop_' + type + '_' + stage;
  if (Spr.cache[ck]) return Spr.cache[ck];
  const c = mkCanvas(16, 20), g = c.getContext('2d'); // üst 4px taşma payı
  const C = CROPS[type];
  const Y = 4;
  const green = '#3f8f2f', green2 = '#5cb043', dark = '#2d6b22';
  if (stage === 'dead') {
    for (let i = 0; i < 4; i++) { const x = 2 + i * 4; R(g, x, Y + 8, 1, 6, '#7a5a30'); R(g, x - 1, Y + 9, 1, 2, '#8a6a3a'); R(g, x + 1, Y + 11, 1, 2, '#6a4a28'); }
  } else if (stage === 0) {
    for (let i = 0; i < 6; i++) { const x = 2 + (i % 3) * 5, y = Y + 4 + Math.floor(i / 3) * 6; R(g, x, y + 2, 2, 1, '#4a2e1c'); R(g, x, y + 1, 1, 1, green2); }
  } else if (stage === 1) {
    for (let i = 0; i < 6; i++) { const x = 2 + (i % 3) * 5, y = Y + 4 + Math.floor(i / 3) * 6; R(g, x, y, 1, 3, green); R(g, x - 1, y, 1, 1, green2); R(g, x + 1, y + 1, 1, 1, green2); }
  } else if (stage === 2) {
    const tall = ['misir', 'aycicegi'].includes(type);
    for (let i = 0; i < 4; i++) {
      const x = 2 + i * 4, h = tall ? 10 : 7;
      R(g, x, Y + 14 - h, 1, h, green); R(g, x - 1, Y + 14 - h + 2, 1, 2, green2); R(g, x + 1, Y + 14 - h + 4, 1, 2, green2);
      if (['patates', 'pancar', 'domates', 'cilek', 'pamuk'].includes(type)) { R(g, x - 1, Y + 8, 3, 3, green2); R(g, x, Y + 7, 1, 1, green); }
    }
  } else {
    switch (type) {
      case 'bugday': case 'arpa':
        for (let i = 0; i < 5; i++) { const x = 1 + i * 3; R(g, x, Y + 4, 1, 11, '#b8962e'); R(g, x - 1, Y + 1, 3, 4, C.color); R(g, x, Y, 1, 1, '#f3d47a'); if (type === 'arpa') R(g, x + 1, Y - 2, 1, 2, '#d8c88a'); }
        break;
      case 'misir':
        for (let i = 0; i < 3; i++) { const x = 3 + i * 5; R(g, x, Y - 3, 1, 18, '#4f9a33'); R(g, x - 2, Y + 3, 2, 1, green2); R(g, x + 1, Y + 6, 2, 1, green2); R(g, x + 1, Y + 1, 2, 4, '#f2d13a'); R(g, x + 1, Y, 1, 1, '#c79a3a'); R(g, x, Y - 4, 1, 1, '#d8c070'); }
        break;
      case 'aycicegi':
        for (let i = 0; i < 3; i++) { const x = 3 + i * 5; R(g, x, Y, 1, 15, green); R(g, x - 2, Y - 3, 5, 5, '#f5c518'); R(g, x - 1, Y - 2, 3, 3, '#6b3d12'); R(g, x + 1, Y + 6, 2, 2, green2); }
        break;
      case 'pamuk':
        for (let i = 0; i < 4; i++) { const x = 2 + i * 4; R(g, x, Y + 6, 1, 8, '#5d7a2a'); R(g, x - 1, Y + 6, 3, 2, dark); R(g, x - 1, Y + 3, 3, 3, '#ffffff'); R(g, x + 1, Y + 8, 2, 2, '#f4f4f4'); }
        break;
      case 'pancar':
        for (let i = 0; i < 3; i++) { const x = 2 + i * 5; R(g, x, Y + 11, 4, 3, '#e8d2b0'); R(g, x - 1, Y + 5, 6, 6, '#3e9a35'); R(g, x + 1, Y + 3, 2, 3, '#55b448'); }
        break;
      case 'patates':
        for (let i = 0; i < 3; i++) { const x = 2 + i * 5; R(g, x - 1, Y + 6, 6, 7, '#3f8a2f'); R(g, x, Y + 5, 4, 2, '#55a843'); R(g, x + 1, Y + 4, 1, 1, '#ffffff'); R(g, x + 3, Y + 6, 1, 1, '#f0e0ff'); R(g, x, Y + 13, 3, 2, '#b88a4a'); }
        break;
      case 'domates':
        for (let i = 0; i < 3; i++) { const x = 2 + i * 5; R(g, x + 1, Y + 1, 1, 14, '#8a6a3a'); R(g, x - 1, Y + 3, 5, 9, '#3f8a2f'); R(g, x, Y + 5, 2, 2, '#e23b2e'); R(g, x + 2, Y + 8, 2, 2, '#e23b2e'); R(g, x - 1, Y + 9, 2, 2, '#ff5a3c'); }
        break;
      case 'cilek':
        for (let i = 0; i < 4; i++) { const x = 1 + i * 4; R(g, x, Y + 9, 4, 4, '#3f8a2f'); R(g, x + 1, Y + 8, 2, 1, '#55a843'); R(g, x + 1, Y + 12, 2, 2, '#e0283c'); R(g, x + 3, Y + 10, 1, 2, '#ff4058'); }
        break;
    }
  }
  Spr.cache[ck] = c;
  return c;
}

// ---------- Ağaç ----------
function getTreeCanvas(season, v) {
  const ck = 'tree_' + season + '_' + v;
  if (Spr.cache[ck]) return Spr.cache[ck];
  const c = mkCanvas(24, 32), g = c.getContext('2d');
  const pal = [['#2f7d32', '#3f9a3f', '#5dbb52'], ['#2a7330', '#3a8f38', '#52ad46'], ['#b5541c', '#d9782a', '#efa340'], ['#e6edf2', '#c9d3db', '#ffffff']][season];
  R(g, 0, 0, 0, 0, '#000');
  g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.ellipse(12, 29, 8, 3, 0, 0, Math.PI * 2); g.fill();
  R(g, 10, 20, 4, 10, '#6b4423'); R(g, 11, 20, 1, 10, '#83552c');
  if (season === 3 && v % 2 === 0) {
    // çıplak kış ağacı
    R(g, 11, 8, 2, 12, '#6b4423'); R(g, 7, 10, 4, 1, '#6b4423'); R(g, 13, 12, 5, 1, '#6b4423'); R(g, 6, 9, 1, 1, '#ffffff'); R(g, 7, 9, 4, 1, '#ffffff'); R(g, 13, 11, 5, 1, '#ffffff');
  } else {
    const circ = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
    circ(12, 13, 10, pal[0]); circ(9, 11, 7, pal[1]); circ(15, 12, 6, pal[1]); circ(10, 8, 4, pal[2]); circ(14, 7, 2, pal[2]);
    if (v === 2 && season < 2) { R(g, 6, 14, 2, 2, '#e23b2e'); R(g, 16, 10, 2, 2, '#e23b2e'); R(g, 11, 17, 2, 2, '#e23b2e'); }
  }
  Spr.cache[ck] = c;
  return c;
}

function getRockCanvas() {
  if (Spr.cache.rock) return Spr.cache.rock;
  const c = mkCanvas(16, 16), g = c.getContext('2d');
  R(g, 3, 6, 10, 8, '#8a8f96'); R(g, 4, 5, 8, 1, '#8a8f96'); R(g, 4, 6, 4, 2, '#b0b5bb'); R(g, 3, 13, 10, 1, '#62666b');
  Spr.cache.rock = c; return c;
}

// ---------- Binalar ----------
const BUILDING_STYLE = {
  market:    { wall: '#f0e6d2', roof: '#b03a2e', roof2: '#8e2b20', sign: 'MARKET & HAL', awning: true },
  kahvehane: { wall: '#ecd8b6', roof: '#6b3e26', roof2: '#4e2b18', sign: 'KAHVEHANE', awning: true, chimney: true },
  butik:     { wall: '#f8e6ea', roof: '#c44d6c', roof2: '#9a3550', sign: 'GİYİM', awning: true },
  pazar:     { wall: '#c89a68', roof: '#7a4f2a', roof2: '#5e3b1e', sign: 'HAYVAN PAZARI' },
  banka:     { wall: '#dfe3ea', roof: '#41557a', roof2: '#2f3f5c', sign: 'TARIM BANKASI', columns: true },
  tapu:      { wall: '#eadcae', roof: '#6a7a3a', roof2: '#4f5c2a', sign: 'TAPU' },
  tamirhane: { wall: '#9aa0a8', roof: '#4a4f57', roof2: '#383c42', sign: 'TAMİRHANE', garage: true },
  istasyon:  { wall: '#f2f4f7', roof: '#d63031', roof2: '#f2c94c', sign: 'AKARYAKIT', station: true },
  ev:        { wall: '#e8d5b0', roof: '#a0412d', roof2: '#7e3122', sign: '', chimney: true, house: true },
  garaj:     { wall: '#8c939b', roof: '#5a6068', roof2: '#454a51', sign: 'GARAJ', garage: true },
  ahir:      { wall: '#b33a2a', roof: '#6b2a1e', roof2: '#4f1e15', sign: 'AHIR', barn: true },
  kumes:     { wall: '#c9a06a', roof: '#7a5530', roof2: '#5e4024', sign: 'KÜMES', small: true },
  koy_evi:   { wall: '#f0dfc4', roof: '#8f4d32', roof2: '#6e3822', sign: '', chimney: true },
  // Çamlık Kasabası (farklı tasarım ve renkler)
  market2:    { wall: '#dce8e6', roof: '#1e6b6b', roof2: '#144c4c', sign: 'ÇAMLIK PAZARI', awning: true },
  kahvehane2: { wall: '#e4ded2', roof: '#3d5a80', roof2: '#293e5a', sign: 'ÇAY BAHÇESİ', awning: true, chimney: true },
  butik2:     { wall: '#efe2f5', roof: '#7b4397', roof2: '#5a2d72', sign: 'ÇAMLIK MODA', awning: true },
  tamirhane2: { wall: '#cfd6dc', roof: '#2d3a4b', roof2: '#1e2733', sign: 'DOĞU SERVİS', garage: true },
  istasyon2:  { wall: '#eaf0f6', roof: '#0984e3', roof2: '#f2c94c', sign: 'ÇAMLIK AKARYAKIT', station: true },
  koy_evi2:   { wall: '#d8d4cc', roof: '#4a5568', roof2: '#2d3748', sign: '', chimney: true, columns: true },
  koy_evi3:   { wall: '#e8eff5', roof: '#2b6cb0', roof2: '#1e4e8c', sign: '', chimney: true },
  muhtar1:    { wall: '#f5efe2', roof: '#a93226', roof2: '#7b241c', sign: 'MUHTARLIK', columns: true, flag: true },
  muhtar2:    { wall: '#e6eef2', roof: '#1f618d', roof2: '#154360', sign: 'MUHTARLIK', columns: true, flag: true },
  emlak:      { wall: '#f2ead8', roof: '#1e7a68', roof2: '#145a4c', sign: 'EMLAKÇI', awning: true, columns: true },
  fidanci:    { wall: '#e8f0dc', roof: '#2e7d32', roof2: '#1b5e20', sign: 'FİDANCI', awning: true },
  manav:      { wall: '#fff0d6', roof: '#e67e22', roof2: '#b85d10', sign: 'MANAV', awning: true },
  toptanci:   { wall: '#dfe6ec', roof: '#2c3e50', roof2: '#1a252f', sign: 'TOPTANCI HALİ', garage: true },
};

function getBuildingCanvas(b, season) {
  const isActHome = b.type === 'ev' && S && S.house && (!b.homeId || b.homeId === S.activeHome);
  const lot = b.type === 'ev' && b.lot ? b.lot : null;
  const hs = isActHome
    ? S.house
    : (lot ? { tier: lot.tier, paint: lot.paint, roofPaint: lot.roof, cond: 100 } : null);
  const wornBand = hs ? (hs.cond < 30 ? 2 : hs.cond < 60 ? 1 : 0) : 0;
  const ck = hs
    ? `bld_ev_${b.w}x${b.h}_${season}_${hs.tier}_${hs.paint}_${hs.roofPaint}_${wornBand}`
    : ('bld_' + b.type + '_' + season);
  if (Spr.cache[ck]) return Spr.cache[ck];
  const baseSt = BUILDING_STYLE[b.type];
  const st = hs ? Object.assign({}, baseSt, {
    wall: hs.paint || baseSt.wall,
    roof: hs.roofPaint || baseSt.roof,
    roof2: shade(hs.roofPaint || baseSt.roof, -32),
    columns: hs.tier === 'tas_ev' || hs.tier === 'villa',
    awning: hs.tier === 'villa',
  }) : baseSt;
  const W = b.w * TILE, H = b.h * TILE + 8; // üstten taşma
  const c = mkCanvas(W, H), g = c.getContext('2d');
  const wallTop = Math.floor(H * (hs && hs.tier === 'kulube' ? 0.52 : hs && hs.tier === 'villa' ? 0.36 : 0.45));
  // Gölge
  g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(3, H - 4, W - 3, 4);
  // Duvar
  R(g, 1, wallTop, W - 2, H - wallTop - 2, st.wall);
  for (let y = wallTop + 4; y < H - 2; y += 5) R(g, 1, y, W - 2, 1, shade(st.wall, -12));
  R(g, 1, H - 4, W - 2, 2, shade(st.wall, -35));
  // Çatı
  for (let i = 0; i < wallTop; i++) {
    const inset = Math.max(0, Math.floor((wallTop - i) * 0.12));
    R(g, inset, i, W - inset * 2, 1, i % 4 === 3 ? st.roof2 : st.roof);
  }
  R(g, 0, wallTop - 2, W, 3, st.roof2);
  if (season === 3) { for (let i = 0; i < wallTop - 4; i++) { const inset = Math.max(0, Math.floor((wallTop - i) * 0.12)); if (i < wallTop * 0.6) R(g, inset, i, W - inset * 2, 1, i % 4 === 3 ? '#dfe7ee' : '#f4f8fb'); } }
  if (st.chimney) { R(g, W - 18, 2, 6, 12, '#7a4a3a'); R(g, W - 19, 1, 8, 2, '#5a3428'); }
  // Kapı
  const dx = Math.floor(W / 2);
  if (st.garage) {
    R(g, dx - 14, H - 26, 28, 24, '#5d636b'); for (let y = H - 25; y < H - 2; y += 3) R(g, dx - 13, y, 26, 1, '#4a4f56');
  } else if (st.barn) {
    R(g, dx - 10, H - 24, 20, 22, '#f2efe8'); R(g, dx - 8, H - 22, 16, 20, '#8e2b20');
    g.strokeStyle = '#f2efe8'; g.lineWidth = 2; g.beginPath(); g.moveTo(dx - 8, H - 22); g.lineTo(dx + 8, H - 2); g.moveTo(dx + 8, H - 22); g.lineTo(dx - 8, H - 2); g.stroke();
  } else {
    R(g, dx - 5, H - 18, 10, 16, '#6b4423'); R(g, dx - 4, H - 17, 8, 15, '#83552c'); R(g, dx + 2, H - 10, 1, 2, '#f2d13a');
  }
  // Pencereler
  const win = (x, y) => { R(g, x, y, 10, 9, '#f2efe8'); R(g, x + 1, y + 1, 8, 7, '#7ec8f0'); R(g, x + 1, y + 1, 3, 3, '#bfe6fa'); R(g, x + 5, y, 1, 9, '#f2efe8'); R(g, x, y + 4, 10, 1, '#f2efe8'); };
  if (!st.barn && !st.small) {
    const wy = wallTop + 8;
    if (st.garage) { win(6, wy); } else { win(8, wy); win(W - 18, wy); if (W > 100) { win(28, wy); win(W - 38, wy); } }
  } else if (st.barn) { R(g, 8, wallTop + 8, 10, 10, '#f2efe8'); R(g, 9, wallTop + 9, 8, 8, '#3a2a1a'); R(g, W - 18, wallTop + 8, 10, 10, '#f2efe8'); R(g, W - 17, wallTop + 9, 8, 8, '#3a2a1a'); }
  if (st.columns) { for (const x of [6, 20, W - 24, W - 10]) { R(g, x, wallTop + 2, 4, H - wallTop - 6, '#f6f6f8'); R(g, x + 3, wallTop + 2, 1, H - wallTop - 6, '#c8ccd4'); } }
  if (st.awning) { for (let x = 2; x < W - 2; x += 6) { R(g, x, wallTop + 1, 3, 6, '#d63a2e'); R(g, x + 3, wallTop + 1, 3, 6, '#ffffff'); } }
  if (st.pump) { R(g, W - 14, H - 22, 8, 20, '#d63a2e'); R(g, W - 13, H - 20, 6, 5, '#e8f4fa'); R(g, W - 6, H - 16, 3, 1, '#222'); }
  if (st.station) {
    // İki akaryakıt pompası ve sarı şerit
    R(g, 0, wallTop - 4, W, 2, '#f2c94c');
    for (const px of [12, W - 22]) {
      R(g, px, H - 22, 10, 20, '#d63031'); R(g, px + 1, H - 20, 8, 6, '#e8f4fa');
      R(g, px + 2, H - 12, 6, 2, '#f2c94c'); R(g, px + 10, H - 17, 2, 7, '#222');
    }
  }
  if (st.small) { R(g, 4, wallTop + 6, 6, 6, '#3a2a1a'); }
  if (st.flag) {
    // Muhtarlık önünde bayrak direği ve kırmızı bayrak
    R(g, W - 10, 2, 1.5, wallTop + 4, '#dfe6e9');
    R(g, W - 9, 3, 8, 5, '#d63031'); R(g, W - 6, 5, 2, 1.5, '#ffffff');
  }
  // Ev seviyesi detayları ve eskime/çatlak izleri
  if (hs) {
    if (hs.tier === 'kulube') {
      // Mütevazı ahşap kulübe yamaları
      R(g, 3, wallTop + 2, W - 6, 2, shade(st.wall, -25));
    } else if (hs.tier === 'tas_ev' || hs.tier === 'villa') {
      // Üst kat pencere / balkon korkuluğu
      R(g, 10, wallTop + 2, W - 20, 2, hs.tier === 'villa' ? '#f2c94c' : '#d5d0c5');
      if (hs.tier === 'villa') {
        R(g, dx - 16, wallTop + 20, 32, 1, '#fff');
      }
    }
    if (wornBand >= 1) {
      // Eskime çatlakları ve dökülen sıva
      R(g, 14, wallTop + 18, 5, 3, '#7a6a58');
      R(g, W - 22, wallTop + 12, 4, 2, '#6b5b49');
      R(g, 16, wallTop + 21, 1, 5, '#4a3d30');
    }
    if (wornBand >= 2) {
      R(g, 24, wallTop + 10, 7, 4, '#5e4e3e');
      R(g, W - 30, wallTop + 22, 6, 3, '#5e4e3e');
      R(g, dx + 8, wallTop + 16, 1, 7, '#3a2d20');
    }
  }
  Spr.cache[ck] = c;
  return c;
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), g = clamp((n >> 8 & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

// ---------- Oyuncu ----------
function drawPlayer(g, x, y, dir, walk, customChar) {
  x = Math.round(x); y = Math.round(y);
  const ch = customChar || (S && S.char) || defaultChar();
  const out = CLOTHES[ch.outfit] || CLOTHES.tulum_kirmizi;
  const hat = CLOTHES[ch.hat] || CLOTHES.yok;
  const bw = ch.body === 'kilolu' ? 10 : ch.body === 'ince' ? 6 : 8;
  const bh = Math.floor(bw / 2);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x, y, bh + 1, 2, 0, 0, Math.PI * 2); g.fill();
  const step = walk ? Math.round(Math.sin(walk * 10) * 1.5) : 0;

  // Bacaklar / Elbise eteği
  if (out.style === 'dress') {
    R(g, x - bh, y - 6, bw, 4, out.top);
    R(g, x - bh - 1, y - 4, bw + 2, 2, out.pants);
    R(g, x - 2, y - 2 + (step > 0 ? -1 : 0), 2, 2, '#3a2a1a');
    R(g, x + 1, y - 2 + (step < 0 ? -1 : 0), 2, 2, '#3a2a1a');
  } else {
    const legW = ch.body === 'kilolu' ? 3 : 2;
    const lx = ch.body === 'kilolu' ? 4 : ch.body === 'ince' ? 2 : 3;
    R(g, x - lx, y - 5 + (step > 0 ? -1 : 0), legW, 5, out.pants);
    R(g, x + lx - legW, y - 5 + (step < 0 ? -1 : 0), legW, 5, out.pants);
    R(g, x - lx, y - 1, legW, 1, '#3a2a1a'); R(g, x + lx - legW, y - 1, legW, 1, '#3a2a1a');
  }

  // Gövde
  R(g, x - bh, y - 11, bw, 6, out.top);
  if (out.style === 'overall') {
    R(g, x - bh + 1, y - 8, bw - 2, 3, out.accent);
    R(g, x - bh + 1, y - 11, 1, 3, out.accent); R(g, x + bh - 2, y - 11, 1, 3, out.accent);
  } else if (out.style === 'jacket') {
    R(g, x - 1, y - 11, 2, 6, out.accent);
  } else if (out.style === 'vest') {
    R(g, x - bh, y - 11, 2, 6, out.accent); R(g, x + bh - 2, y - 11, 2, 6, out.accent);
  } else if (out.style === 'dress') {
    R(g, x - bh, y - 7, bw, 1, out.accent);
  } else {
    R(g, x - bh, y - 9, bw, 1, out.accent);
  }

  // Kollar
  const arm = walk ? Math.round(Math.sin(walk * 10 + Math.PI) * 1) : 0;
  if (dir === 'left' || dir === 'right') {
    R(g, x - 1, y - 10 + arm, 2, 5, out.top); R(g, x - 1, y - 6 + arm, 2, 1, ch.skin);
  } else {
    R(g, x - bh - 1, y - 10 + arm, 1, 5, out.top); R(g, x + bh, y - 10 - arm, 1, 5, out.top);
    R(g, x - bh - 1, y - 6 + arm, 1, 1, ch.skin); R(g, x + bh, y - 6 - arm, 1, 1, ch.skin);
  }

  // Arka uzun saç (ön bakışta omuzlara düşer)
  if (dir !== 'up' && (ch.hairStyle === 'uzun' || ch.hairStyle === 'orta')) {
    const hLen = ch.hairStyle === 'uzun' ? 7 : 4;
    R(g, x - 4, y - 15, 1, hLen, ch.hairCol); R(g, x + 3, y - 15, 1, hLen, ch.hairCol);
  }

  // Kafa
  R(g, x - 3, y - 16, 6, 5, ch.skin);
  if (dir === 'down') {
    R(g, x - 2, y - 14, 1, 1, '#222'); R(g, x + 1, y - 14, 1, 1, '#222');
    if (ch.gender === 'kadin') { R(g, x - 3, y - 13, 1, 1, '#e89090'); R(g, x + 2, y - 13, 1, 1, '#e89090'); }
    else { R(g, x - 1, y - 12, 2, 1, shade(ch.skin, -35)); }
  } else if (dir === 'left') {
    R(g, x - 3, y - 14, 1, 1, '#222');
    if (ch.hairStyle !== 'kel') R(g, x + 1, y - 16, 2, ch.hairStyle === 'uzun' ? 7 : ch.hairStyle === 'orta' ? 5 : 3, ch.hairCol);
  } else if (dir === 'right') {
    R(g, x + 2, y - 14, 1, 1, '#222');
    if (ch.hairStyle !== 'kel') R(g, x - 3, y - 16, 2, ch.hairStyle === 'uzun' ? 7 : ch.hairStyle === 'orta' ? 5 : 3, ch.hairCol);
  } else {
    if (ch.hairStyle !== 'kel') {
      const hLen = ch.hairStyle === 'uzun' ? 9 : ch.hairStyle === 'orta' ? 6 : 4;
      R(g, x - 3, y - 16, 6, hLen, ch.hairCol);
    }
  }

  // Üst saç / Topuz
  if (ch.hairStyle !== 'kel') {
    R(g, x - 3, y - 17, 6, 2, ch.hairCol);
    if (ch.hairStyle === 'atkuyrugu') {
      R(g, x - 2, y - 19, 4, 2, ch.hairCol);
    }
  }

  // Şapka / Başlık
  if (ch.hat === 'hasir' || ch.hat === 'kovboy' || ch.hat === 'sapka_siyah') {
    R(g, x - 5, y - 17, 10, 2, hat.col); R(g, x - 3, y - 20, 6, 3, hat.col); R(g, x - 3, y - 18, 6, 1, hat.band);
  } else if (ch.hat === 'kasket') {
    R(g, x - 4, y - 17, 8, 2, hat.col); R(g, x - 3, y - 19, 6, 2, hat.col);
    R(g, dir === 'left' ? x - 5 : x + 2, y - 17, 3, 1, hat.band);
  } else if (ch.hat === 'bere_kirmizi') {
    R(g, x - 3, y - 19, 6, 3, hat.col); R(g, x - 4, y - 17, 8, 1, hat.band); R(g, x - 1, y - 20, 2, 1, hat.col);
  } else if (ch.hat === 'basortusu') {
    R(g, x - 4, y - 17, 8, 2, hat.col); R(g, x - 4, y - 15, 1, 5, hat.col); R(g, x + 3, y - 15, 1, 5, hat.col);
    R(g, x - 3, y - 16, 6, 1, hat.band);
  }
}

// ---------- Araçlar ----------
function wheel(g, x, y, r, hub) {
  g.fillStyle = '#1e1e1e'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#3a3a3a'; g.beginPath(); g.arc(x, y, r - 1.2, 0, Math.PI * 2); g.fill();
  g.fillStyle = hub; g.beginPath(); g.arc(x, y, Math.max(1.2, r * 0.4), 0, Math.PI * 2); g.fill();
}
function drawTractor(g, v, implType, lowered) {
  const m = MACHINES[v.type];
  const x = Math.round(v.x), y = Math.round(v.y);
  const body = v.paint || m.color, dark = shade(body, -40), light = shade(body, 30);
  const st = m.style || 'classic';
  const isBig = st === 'heavy' || st === 'mega' || st === 'tracked';
  const isMega = st === 'mega' || st === 'tracked';
  const isTracked = st === 'tracked';
  const wDef = (v.wheels && TRACTOR_WHEELS[v.wheels]) || TRACTOR_WHEELS.standart;
  const hub = wDef.hub, ra = (wDef.rAdd || 0) + (isMega ? 1.4 : isBig ? 0.8 : 0);
  const tw = (isTracked ? 6 : v.wheels === 'cift' ? 6 : v.wheels === 'genis' ? 5 : 4) + (isMega ? 1 : 0);
  const blink = (Math.floor(performance.now() / 350) % 2) === 0;
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x, y + 4, (isMega ? 15 : isBig ? 13 : 11) + ra * 0.5, 3.8, 0, 0, Math.PI * 2); g.fill();
  const dir = v.dir;
  if (dir === 'left' || dir === 'right') {
    g.save(); g.translate(x, y); if (dir === 'left') g.scale(-1, 1);
    if (implType) drawImplementSide(g, implType, lowered);
    const hoodL = isMega ? 14 : isBig ? 12 : 10;
    const cabH = isMega ? 15 : isBig ? 14 : 13;
    // Gövde ve kaput
    R(g, -10, -8, 18 + (isBig ? 3 : 0), 6, body);
    R(g, -1, -12 - (isMega ? 1 : 0), hoodL, 5 + (isMega ? 1 : 0), body);
    R(g, hoodL - 3, -11, 2, 7, '#222'); // ön ızgara
    R(g, 0, -12 - (isMega ? 1 : 0), hoodL - 2, 1, light);
    if (isBig) R(g, 2, -9, hoodL - 5, 1.5, '#222'); // yan hava menfezi
    // Kabin
    R(g, -9, -8 - cabH, isMega ? 11 : 9, cabH, '#222');
    R(g, -8, -7 - cabH, isMega ? 9 : 7, 7, '#9fd3f0');
    R(g, -7, -6 - cabH, 2, 3, '#dff4ff');
    R(g, -10, -9 - cabH, isMega ? 13 : 11, 2, body);
    // Tepe lambası (200/300/350 HP)
    if (isBig) R(g, -6, -11 - cabH, 2, 2, blink ? '#ffae00' : '#b86b00');
    // Egzoz(lar)
    R(g, 5, -16 - (isMega ? 2 : 0), 1.5, 5 + (isMega ? 2 : 0), '#222');
    if (isMega) R(g, 2, -16, 1.5, 5, '#222');
    // Tekerlekler veya kauçuk palet
    if (isTracked) {
      R(g, -10, -2, 22, 7, '#1a1a1a'); R(g, -9, -1, 20, 5, '#333');
      for (const rx of [-7, -2, 3, 8]) wheel(g, rx, 1.5, 2.2, hub);
    } else {
      wheel(g, -5, 0, 6.5 + ra * 0.65, hub);
      wheel(g, isMega ? 9 : 7, 1.5, (isMega ? 5.2 : 4) + ra * 0.45, hub);
    }
    if (v.broken) drawSmoke(g, 6, -15);
    g.restore();
  } else if (dir === 'up') {
    if (implType) drawImplementVert(g, x, y + 10, implType, lowered);
    const hw = isMega ? 7 : 6;
    if (!isTracked) { wheel(g, x - hw - 2, y, 4.5 + ra * 0.5, hub); wheel(g, x + hw + 2, y, 4.5 + ra * 0.5, hub); }
    R(g, x - hw - tw, y - (isTracked ? 7 : 4), tw, isTracked ? 13 : 9, '#1e1e1e');
    R(g, x + hw, y - (isTracked ? 7 : 4), tw, isTracked ? 13 : 9, '#1e1e1e');
    if (v.wheels === 'cift' || isTracked) { R(g, x - hw - tw + 2, y - 4, 1, 9, '#444'); R(g, x + hw + 2, y - 4, 1, 9, '#444'); }
    R(g, x - (hw - 2), y - 15 - (isMega ? 2 : 0), (hw - 2) * 2, 7 + (isMega ? 2 : 0), body);
    R(g, x - hw, y - 8, hw * 2, 9, body);
    R(g, x - hw, y - 22 - (isMega ? 1 : 0), hw * 2, 11 + (isMega ? 1 : 0), '#222');
    R(g, x - hw + 1, y - 21 - (isMega ? 1 : 0), hw * 2 - 2, 6, '#7ab8da');
    R(g, x - hw - 1, y - 23 - (isMega ? 1 : 0), hw * 2 + 2, 2, body);
    if (isBig) R(g, x - 1, y - 25 - (isMega ? 1 : 0), 2, 2, blink ? '#ffae00' : '#b86b00');
    R(g, x - 3, y + 1, 6, 2, dark);
    if (v.broken) drawSmoke(g, x, y - 18);
  } else {
    if (implType) drawImplementVert(g, x, y - 20, implType, lowered, true);
    const hw = isMega ? 7 : 6;
    R(g, x - hw - tw, y - (isTracked ? 5 : 2), tw, isTracked ? 12 : 8, '#1e1e1e');
    R(g, x + hw, y - (isTracked ? 5 : 2), tw, isTracked ? 12 : 8, '#1e1e1e');
    if (v.wheels === 'cift' || isTracked) { R(g, x - hw - tw + 2, y - 2, 1, 8, '#444'); R(g, x + hw + 2, y - 2, 1, 8, '#444'); }
    R(g, x - hw, y - 10, hw * 2, 10, body);
    R(g, x - hw, y - 22 - (isMega ? 1 : 0), hw * 2, 12 + (isMega ? 1 : 0), '#222');
    R(g, x - hw + 1, y - 21 - (isMega ? 1 : 0), hw * 2 - 2, 6, '#9fd3f0');
    R(g, x - hw - 1, y - 23 - (isMega ? 1 : 0), hw * 2 + 2, 2, body);
    if (isBig) R(g, x - 1, y - 25 - (isMega ? 1 : 0), 2, 2, blink ? '#ffae00' : '#b86b00');
    R(g, x - (hw - 2), y - 4, (hw - 2) * 2, 7 + (isMega ? 2 : 0), body);
    R(g, x - (hw - 3), y - 2, (hw - 3) * 2, 4 + (isMega ? 1 : 0), '#333');
    R(g, x - (hw - 2), y - 5, 2, 1.5, '#fff6b0'); R(g, x + (hw - 4), y - 5, 2, 1.5, '#fff6b0');
    if (!isTracked) { wheel(g, x - 4, y + 4, 2.5 + ra * 0.4, hub); wheel(g, x + 4, y + 4, 2.5 + ra * 0.4, hub); }
    if (v.broken) drawSmoke(g, x, y - 18);
  }
}
function drawSmoke(g, x, y) {
  const t = performance.now() / 300;
  for (let i = 0; i < 3; i++) { const a = (t + i * 0.7) % 2; g.fillStyle = `rgba(60,60,60,${0.5 - a * 0.25})`; g.beginPath(); g.arc(x + Math.sin(t + i) * 2, y - a * 8, 2 + a * 2, 0, Math.PI * 2); g.fill(); }
}
function drawImplementSide(g, impOrType, lowered) {
  const type = typeof impOrType === 'string' ? impOrType : (impOrType && impOrType.type);
  const cargo = typeof impOrType === 'object' && impOrType ? impOrType.cargo : null;
  const m = MACHINES[type] || {}, op = m.op || 'plow', dy = lowered ? 0 : -3;
  if (op === 'plow') { R(g, -22, -6 + dy, 12, 2, '#555'); for (let i = 0; i < 3; i++) { R(g, -21 + i * 4, -5 + dy, 2, 6, '#888'); R(g, -22 + i * 4, 0 + dy, 3, 2, '#bbb'); } }
  else if (op === 'seed') { R(g, -24, -12 + dy, 14, 9, '#2e7d32'); R(g, -24, -12 + dy, 14, 2, '#4caf50'); R(g, -23, -3 + dy, 12, 2, '#333'); wheel(g, -17, 1 + dy, 2.5, '#888'); }
  else if (op === 'spray') { R(g, -24, -13 + dy, 13, 10, '#f4f4f4'); R(g, -24, -13 + dy, 13, 2, '#1e88e5'); R(g, -26, -3 + dy, 16, 1, '#555'); wheel(g, -17, 1 + dy, 2.5, '#888'); }
  else if (op === 'trailer') {
    const len = 14 + (m.width || 1) * 3;
    const fill = cargo && cargo.kg > 0.1 ? clamp(cargo.kg / (m.cap || 2500), 0.12, 1) : 0;
    R(g, -10 - len, -4, len, 2, '#333'); // çeki oku & şasi
    R(g, -12 - len, -13, len, 9, '#c0392b'); R(g, -12 - len, -13, len, 2, '#e74c3c');
    if (fill > 0) {
      const col = (CROPS[cargo.crop] || {}).color || '#f2d13a';
      R(g, -11 - len, -13 - Math.round(fill * 3), len - 2, Math.round(fill * 3) + 1, col);
    }
    wheel(g, -12 - len * 0.35, 1, 3.2, '#f2d13a');
    if ((m.width || 1) >= 4) wheel(g, -12 - len * 0.72, 1, 3.2, '#f2d13a');
  }
}
function drawImplementVert(g, x, y, impOrType, lowered, behindTop) {
  const type = typeof impOrType === 'string' ? impOrType : (impOrType && impOrType.type);
  const cargo = typeof impOrType === 'object' && impOrType ? impOrType.cargo : null;
  const m = MACHINES[type] || {}, op = m.op || 'plow', rows = m.width || 1;
  const w = lowered ? Math.max(12, rows * 12) : Math.max(10, rows * 8);
  if (op === 'plow') {
    R(g, x - w / 2, y - 2, w, 2, '#555');
    for (let i = 0; i < rows; i++) { const ox = rows === 1 ? 0 : -w / 2 + 3 + i * ((w - 6) / (rows - 1)); R(g, x + ox - 1, y - 1, 3, 5, '#aaa'); }
  } else if (op === 'seed') { R(g, x - w / 2, y - 5, w, 8, '#2e7d32'); R(g, x - w / 2, y - 5, w, 2, '#4caf50'); }
  else if (op === 'spray') { R(g, x - 5, y - 6, 10, 9, '#f4f4f4'); R(g, x - (lowered ? w : 10) / 2, y + 1, lowered ? w : 10, 1.5, '#555'); }
  else if (op === 'trailer') {
    const bw = 12 + Math.min(4, rows), bh = 10 + rows * 2;
    const fill = cargo && cargo.kg > 0.1 ? clamp(cargo.kg / (m.cap || 2500), 0.15, 1) : 0;
    R(g, x - bw / 2, y - bh / 2, bw, bh, '#c0392b');
    R(g, x - bw / 2 + 1, y - bh / 2 + 1, bw - 2, bh - 2, fill > 0 ? ((CROPS[cargo.crop] || {}).color || '#f2d13a') : '#7a251c');
  }
}
function drawParkedImplement(g, imp, highlight) {
  const x = Math.round(imp.x), y = Math.round(imp.y);
  const m = MACHINES[imp.type] || {}, op = m.op || 'plow', rows = m.width || 1;
  if (highlight) {
    g.strokeStyle = '#ffe066'; g.lineWidth = 1.2;
    g.beginPath(); g.arc(x, y - 2, 13, 0, Math.PI * 2); g.stroke();
  }
  g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.ellipse(x, y + 3, 10 + rows, 3, 0, 0, Math.PI * 2); g.fill();
  R(g, x - 1, y - 10, 2, 5, '#444'); R(g, x - 2, y - 11, 4, 2, '#f2c94c');
  if (op === 'plow') {
    const bw = 12 + rows * 3;
    R(g, x - bw / 2, y - 5, bw, 3, '#555');
    for (let i = -1; i <= 1; i++) { R(g, x + i * 6 - 1, y - 3, 3, 6, '#999'); R(g, x + i * 6 - 2, y + 2, 4, 2, '#ccc'); }
  } else if (op === 'seed') {
    const bw = 14 + rows * 3;
    R(g, x - bw / 2, y - 7, bw, 9, '#2e7d32'); R(g, x - bw / 2, y - 7, bw, 2, '#66bb6a');
    R(g, x - bw / 2 + 1, y + 2, bw - 2, 2, '#333'); wheel(g, x - bw / 2, y + 2, 2.5, '#aaa'); wheel(g, x + bw / 2, y + 2, 2.5, '#aaa');
  } else if (op === 'spray') {
    R(g, x - 7, y - 8, 14, 10, '#f4f4f4'); R(g, x - 7, y - 8, 14, 2, '#1e88e5');
    const bw = 16 + rows * 3;
    R(g, x - bw / 2, y + 1, bw, 2, '#555'); wheel(g, x - 8, y + 2, 2.5, '#888'); wheel(g, x + 8, y + 2, 2.5, '#888');
  } else if (op === 'trailer') {
    const bw = 14 + rows * 2;
    const fill = imp.cargo && imp.cargo.kg > 0.1;
    R(g, x - bw / 2, y - 8, bw, 10, '#c0392b');
    R(g, x - bw / 2 + 1, y - 7, bw - 2, 8, fill ? ((CROPS[imp.cargo.crop] || {}).color || '#f2d13a') : '#7a251c');
    wheel(g, x - bw / 2, y + 2, 2.8, '#f2d13a'); wheel(g, x + bw / 2, y + 2, 2.8, '#f2d13a');
  } else if (op === 'header') {
    const bw = 16 + rows * 4;
    const col = m.hCol || '#c62828';
    R(g, x - bw / 2, y - 6, bw, 7, col); R(g, x - bw / 2, y - 6, bw, 2, shade(col, 25));
    for (let rx = -bw / 2 + 2; rx < bw / 2 - 1; rx += 4) R(g, x + rx, y - 3, 1, 3, '#f2d13a');
    R(g, x - 3, y - 8, 6, 2, '#333');
  }
  const opLbl = { plow: 'PULLUK', seed: 'MİBZER', spray: 'PÜLV.', trailer: 'RÖMORK', header: 'BAŞLIK' }[op] || 'EKİPMAN';
  const lbl = m.lbl || (op === 'trailer' ? `${opLbl} ${Math.round((m.cap || 2500) / 1000)}T` : `${opLbl} ${rows}S`);
  g.font = 'bold 4px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(20,14,8,0.75)'; g.fillRect(x - 18, y + 6, 36, 6);
  g.fillStyle = highlight ? '#ffe066' : '#fff'; g.fillText(lbl, x, y + 9);
}
function drawHarvester(g, v, lowered, imp) {
  const m = MACHINES[v.type] || MACHINES.bicerdover;
  const x = Math.round(v.x), y = Math.round(v.y);
  const body = v.paint || m.color, dark = shade(body, -50);
  const isMega = m.style === 'mega', isMid = m.style === 'mid';
  const hm = imp ? MACHINES[imp.type] : null;
  const hCol = hm ? (hm.hCol || '#c62828') : null;
  const hW = hm ? Math.max(26, (hm.width || 2) * 15) : 0;
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x, y + 5, isMega ? 17 : 14, 4, 0, 0, Math.PI * 2); g.fill();
  const dir = v.dir;
  const t = performance.now() / 120;
  if (dir === 'left' || dir === 'right') {
    g.save(); g.translate(x, y); if (dir === 'left') g.scale(-1, 1);
    const bl = isMega ? 24 : isMid ? 22 : 20;
    R(g, -12, -16 - (isMega ? 2 : 0), bl, 14 + (isMega ? 2 : 0), body);
    R(g, -12, -16 - (isMega ? 2 : 0), bl, 2, shade(body, 30));
    R(g, -14, -20 - (isMega ? 2 : 0), 8, 6, dark);
    R(g, 2, -26 - (isMega ? 2 : 0), 9 + (isMega ? 2 : 0), 12, '#2a2a2a');
    R(g, 3, -25 - (isMega ? 2 : 0), 7 + (isMega ? 2 : 0), 6, '#9fd3f0');
    R(g, 1, -27 - (isMega ? 2 : 0), 11 + (isMega ? 2 : 0), 2, body);
    R(g, -15, -24, 2, 10, dark); R(g, -15, -24, 6, 2, dark);
    if (hm) {
      const hy = lowered ? 0 : -4;
      R(g, 10, -6 + hy, 10, 8, hCol); R(g, 18, -8 + hy, 3, 10, shade(hCol, -35));
      for (let i = 0; i < 3; i++) { const a = t + i * 2.1; R(g, 12 + Math.cos(a) * 3 + 2, -3 + Math.sin(a) * 3 + hy, 1, 1, '#f2d13a'); }
    }
    wheel(g, -6, 0, isMega ? 7 : 6, '#333'); wheel(g, 8, 2, isMega ? 4.8 : 4, '#333');
    if (v.broken) drawSmoke(g, -4, -20);
    g.restore();
  } else {
    const front = dir === 'down';
    const hy = front ? 8 : -24;
    const bw = isMega ? 24 : 20;
    R(g, x - bw / 2, y - 18, bw, 18, body); R(g, x - 6, y - 26, 12, 9, '#2a2a2a'); R(g, x - 5, y - 25, 10, 5, '#9fd3f0'); R(g, x - 7, y - 27, 14, 2, body);
    R(g, x - bw / 2 - 2, y - 4, 4, 9, '#1e1e1e'); R(g, x + bw / 2 - 2, y - 4, 4, 9, '#1e1e1e');
    if (hm) {
      R(g, x - hW / 2, y + hy - (lowered ? 0 : 2), hW, 6, hCol);
      R(g, x - hW / 2, y + hy - (lowered ? 0 : 2), hW, 1, shade(hCol, 30));
      for (let i = -hW / 2 + 2; i < hW / 2; i += 4) R(g, x + i, y + hy + 2 - (lowered ? 0 : 2) + Math.round(Math.sin(t + i) * 1), 1, 2, '#f2d13a');
    }
    if (v.broken) drawSmoke(g, x, y - 22);
  }
}

// ---------- Hayvanlar ----------
function drawAnimal(g, a) {
  const x = Math.round(a.px), y = Math.round(a.py);
  const bob = a.moving ? Math.round(Math.sin(performance.now() / 120 + a.id) * 0.8) : 0;
  const flip = a.face < 0;
  g.save(); g.translate(x, y); if (flip) g.scale(-1, 1);
  g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(0, 0, a.type === 'tavuk' ? 3 : 7, 2, 0, 0, Math.PI * 2); g.fill();
  if (a.type === 'tavuk') {
    R(g, -3, -6 + bob, 6, 5, '#ffffff'); R(g, 1, -9 + bob, 3, 4, '#ffffff'); R(g, 4, -8 + bob, 2, 1, '#f2a33a'); R(g, 2, -10 + bob, 2, 1, '#e53935'); R(g, 3, -8 + bob, 1, 1, '#222');
    R(g, -4, -5 + bob, 2, 2, '#eeeeee'); R(g, -1, -1, 1, 1, '#f2a33a'); R(g, 1, -1, 1, 1, '#f2a33a');
  } else if (a.type === 'inek') {
    R(g, -8, -11 + bob, 14, 8, '#f6f6f6'); R(g, -5, -10 + bob, 4, 3, '#222'); R(g, 1, -8 + bob, 3, 3, '#222'); R(g, -8, -11 + bob, 2, 3, '#222');
    R(g, 5, -13 + bob, 5, 6, '#f6f6f6'); R(g, 8, -9 + bob, 3, 2, '#f2a0a0'); R(g, 7, -12 + bob, 1, 1, '#222'); R(g, 5, -14 + bob, 1, 2, '#ddd'); R(g, 9, -14 + bob, 1, 2, '#ddd');
    R(g, -7, -3, 2, 3, '#f0f0f0'); R(g, -3, -3, 2, 3, '#f0f0f0'); R(g, 1, -3, 2, 3, '#f0f0f0'); R(g, 4, -3, 2, 3, '#f0f0f0'); R(g, -9, -10 + bob, 1, 5, '#ddd');
    R(g, -2, -3 + bob, 3, 1, '#f2a0a0');
  } else if (a.type === 'koyun') {
    R(g, -6, -9 + bob, 11, 7, '#f4f1e8'); R(g, -5, -10 + bob, 9, 1, '#ffffff'); R(g, 4, -10 + bob, 4, 5, '#3a3a3a'); R(g, 6, -9 + bob, 1, 1, '#fff');
    R(g, -5, -2, 2, 2, '#3a3a3a'); R(g, 2, -2, 2, 2, '#3a3a3a');
  } else if (a.type === 'keci') {
    R(g, -6, -9 + bob, 10, 6, '#a0724a'); R(g, 3, -12 + bob, 4, 5, '#a0724a'); R(g, 6, -9 + bob, 1, 3, '#e8e0d0'); R(g, 4, -14 + bob, 1, 2, '#555'); R(g, 6, -14 + bob, 1, 2, '#555'); R(g, 5, -11 + bob, 1, 1, '#222');
    R(g, -5, -3, 1, 3, '#7a5233'); R(g, -2, -3, 1, 3, '#7a5233'); R(g, 1, -3, 1, 3, '#7a5233'); R(g, 3, -3, 1, 3, '#7a5233'); R(g, -7, -10 + bob, 2, 2, '#a0724a');
  }
  if (a.sick) { g.scale(flip ? -1 : 1, 1); R(g, -1, -18, 2, 2, '#4caf50'); }
  g.restore();
}

// ---------- Evcil Hayvanlar (Köpek & Kedi) ----------
function drawPet(g, p) {
  const x = Math.round(p.x), y = Math.round(p.y);
  const t = performance.now() / 120;
  const bob = p.moving ? Math.round(Math.sin(t + p.id) * 1) : 0;
  const wag = Math.round(Math.sin(t * 1.5 + p.id) * 1.2);
  const flip = p.face < 0;
  g.save(); g.translate(x, y); if (flip) g.scale(-1, 1);
  g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.ellipse(0, 0, p.type === 'kopek' ? 5.5 : 4.2, 1.8, 0, 0, Math.PI * 2); g.fill();
  if (p.type === 'kopek') {
    const fur = '#c68b4a', dark = '#7a4b23', collar = '#d63031';
    if (p.sitting) {
      // Oturan köpek
      R(g, -4, -6, 7, 6, fur); R(g, -3, -5, 2, 3, dark); // gövde
      R(g, -6, -4 + wag, 2, 2, dark); // sallanan kuyruk
      R(g, 1, -10, 5, 5, fur); R(g, 5, -8, 2, 2, '#f0d5b0'); R(g, 6, -8, 1, 1, '#222'); // burun
      R(g, 4, -9, 1, 1, '#222'); // göz
      R(g, 1, -11, 2, 3, dark); // sarkık kulak
      R(g, 0, -6, 4, 1, collar); // kırmızı tasma
      R(g, 1, -2, 2, 2, fur); R(g, -3, -1, 3, 1, fur); // patiler
    } else {
      // Yürüyen/koşan köpek
      R(g, -5, -7 + bob, 9, 5, fur); R(g, -2, -7 + bob, 3, 2, dark);
      R(g, -7, -8 + bob + wag, 2, 2, dark); // kuyruk
      R(g, 3, -10 + bob, 5, 5, fur); R(g, 7, -8 + bob, 2, 2, '#f0d5b0'); R(g, 8, -8 + bob, 1, 1, '#222');
      R(g, 6, -9 + bob, 1, 1, '#222'); R(g, 3, -10 + bob, 2, 3, dark);
      R(g, 2, -6 + bob, 3, 1, collar);
      R(g, -4, -2 + (bob > 0 ? -1 : 0), 2, 2, fur); R(g, 2, -2 + (bob < 0 ? -1 : 0), 2, 2, fur);
    }
  } else {
    const fur = '#e89b44', stripe = '#b8681c', collar = '#2980b9';
    if (p.sitting) {
      // Oturan kedi
      R(g, -3, -6, 6, 6, fur); R(g, -2, -5, 4, 1, stripe);
      R(g, -5, -5, 2, 4, fur); R(g, -6, -7 + wag, 2, 2, stripe); // dik kuyruk
      R(g, 0, -10, 5, 4, fur); R(g, 0, -11, 1, 1, fur); R(g, 4, -11, 1, 1, fur); // sivri kulaklar
      R(g, 3, -9, 1, 1, '#222'); R(g, 4, -8, 1, 1, '#f29999'); // burun
      R(g, 0, -6, 4, 1, collar);
    } else {
      // Yürüyen kedi
      R(g, -4, -6 + bob, 7, 4, fur); R(g, -3, -6 + bob, 2, 1, stripe); R(g, 0, -6 + bob, 2, 1, stripe);
      R(g, -6, -9 + bob + wag, 2, 4, fur);
      R(g, 2, -9 + bob, 5, 4, fur); R(g, 2, -10 + bob, 1, 1, fur); R(g, 6, -10 + bob, 1, 1, fur);
      R(g, 5, -8 + bob, 1, 1, '#222'); R(g, 6, -7 + bob, 1, 1, '#f29999');
      R(g, 2, -5 + bob, 2, 1, collar);
      R(g, -3, -2 + (bob > 0 ? -1 : 0), 1, 2, fur); R(g, 1, -2 + (bob < 0 ? -1 : 0), 1, 2, fur);
    }
  }
  g.restore();
  // İhtiyaç veya duygu balonu
  const icon = p.bubble || (p.hunger < 30 ? '🍖' : p.thirst < 30 ? '💧' : '');
  if (icon) {
    g.fillStyle = 'rgba(255,252,240,0.92)'; g.fillRect(x - 5, y - 22, 10, 8);
    g.strokeStyle = '#6b4423'; g.lineWidth = 0.6; g.strokeRect(x - 5, y - 22, 10, 8);
    g.font = '6px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(icon, x, y - 17.8);
  }
}

// ---------- Süs eşyaları ----------
function drawDecor(g, type, tx, ty, d, season) {
  const x = tx * TILE, y = ty * TILE;
  switch (type) {
    case 'cicek': { const cols = ['#ff6b8a', '#ffd84a', '#ff8f3a', '#b07cff']; R(g, x + 1, y + 9, 14, 6, '#6b4423'); for (let i = 0; i < 4; i++) { R(g, x + 2 + i * 3.5, y + 5, 1, 5, '#3f8f2f'); R(g, x + 1 + i * 3.5, y + 3, 3, 3, season === 3 ? '#ddd' : cols[i]); } } break;
    case 'saksi': R(g, x + 5, y + 9, 6, 6, '#b5562a'); R(g, x + 4, y + 9, 8, 2, '#c96a3a'); R(g, x + 5, y + 4, 6, 5, '#3f8f2f'); R(g, x + 7, y + 3, 2, 2, '#ff6b8a'); break;
    case 'tasyol': R(g, x + 1, y + 1, 6, 6, '#a8a8a8'); R(g, x + 9, y + 2, 6, 5, '#9a9a9a'); R(g, x + 2, y + 9, 5, 6, '#9a9a9a'); R(g, x + 9, y + 9, 6, 6, '#b0b0b0'); break;
    case 'cit': R(g, x + 1, y + 4, 3, 11, '#8a5a2b'); R(g, x + 12, y + 4, 3, 11, '#8a5a2b'); R(g, x, y + 6, 16, 2, '#a8743a'); R(g, x, y + 11, 16, 2, '#a8743a'); break;
    case 'fener': R(g, x + 7, y + 4, 2, 11, '#333'); R(g, x + 5, y - 2, 6, 7, '#333'); R(g, x + 6, y - 1, 4, 5, '#ffe9a0'); R(g, x + 5, y + 14, 6, 2, '#222'); break;
    case 'bank': R(g, x + 1, y + 6, 14, 3, '#a8743a'); R(g, x + 1, y + 2, 14, 2, '#a8743a'); R(g, x + 2, y + 9, 2, 5, '#333'); R(g, x + 12, y + 9, 2, 5, '#333'); break;
    case 'kopek_kulubesi':
      R(g, x + 2, y + 5, 12, 10, '#a8743a'); R(g, x + 2, y + 8, 12, 1, '#8a5a2b'); R(g, x + 2, y + 11, 12, 1, '#8a5a2b');
      R(g, x + 1, y + 3, 14, 3, '#b03a2e'); R(g, x + 3, y + 1, 10, 2, '#b03a2e'); R(g, x + 5, y, 6, 1, '#8e2b20');
      R(g, x + 5, y + 8, 6, 7, '#2a1a10'); R(g, x + 6, y + 7, 4, 1, '#2a1a10');
      R(g, x + 6, y + 4, 4, 1, '#f5e6c8'); // küçük kemik işareti
      break;
    case 'korkuluk': R(g, x + 7, y - 2, 2, 17, '#7a5233'); R(g, x + 2, y + 3, 12, 2, '#7a5233'); R(g, x + 5, y + 2, 6, 7, '#5d8ac4'); R(g, x + 5, y - 4, 6, 6, '#e6c35c'); R(g, x + 3, y - 4, 10, 1, '#c8a040'); R(g, x + 6, y - 1, 1, 1, '#222'); R(g, x + 9, y - 1, 1, 1, '#222'); break;
    case 'fiskiye': R(g, x + 6, y + 8, 4, 6, '#9aa0a8'); R(g, x + 5, y + 7, 6, 2, '#c0c6ce'); if (d && d.spray > 0) { g.fillStyle = 'rgba(150,200,255,0.5)'; g.beginPath(); g.arc(x + 8, y + 8, 12, 0, Math.PI * 2); g.fill(); } break;
    case 'elma_agaci': { const c = getTreeCanvas(season, 2); g.drawImage(c, x - 4, y - 16); if (d && d.fruit > 0 && season !== 3) { R(g, x + 1, y - 4, 2, 2, '#e23b2e'); R(g, x + 11, y - 8, 2, 2, '#e23b2e'); R(g, x + 6, y, 2, 2, '#e23b2e'); } } break;
    case 'ari_kovani': R(g, x + 3, y + 3, 10, 12, '#e6b84a'); for (let i = 0; i < 3; i++) R(g, x + 3, y + 5 + i * 4, 10, 1, '#b8902e'); R(g, x + 2, y + 2, 12, 2, '#8a6a2a'); R(g, x + 7, y + 12, 2, 2, '#3a2a1a'); if (d && d.honey >= 2) R(g, x + 11, y + 1, 3, 3, '#f2a33a'); break;
    case 'cesme': R(g, x + 1, y + 7, 14, 8, '#b0b5bb'); R(g, x + 2, y + 8, 12, 5, '#5aa8e8'); R(g, x + 6, y - 2, 4, 10, '#c8ccd2'); R(g, x + 7, y - 1, 2, 2, '#5aa8e8'); R(g, x + 7, y + 2 + (Math.floor(performance.now() / 200) % 3), 1, 2, '#9ad0ff'); break;
    case 'cardak': R(g, x - 4, y - 14, 24, 6, '#8e2b20'); R(g, x - 4, y - 9, 24, 1, '#6b2018'); R(g, x - 2, y - 8, 2, 22, '#7a5233'); R(g, x + 16, y - 8, 2, 22, '#7a5233'); R(g, x + 2, y + 6, 12, 3, '#a8743a'); break;
    case 'heykel': R(g, x + 1, y + 10, 14, 5, '#9aa0a8'); R(g, x + 2, y + 2, 10, 6, '#b0874a'); R(g, x + 8, y - 2, 5, 5, '#b0874a'); R(g, x + 9, y - 1, 3, 2, '#d8c090'); wheel(g, x + 4, y + 8, 3.5, '#d8b060'); wheel(g, x + 12, y + 9, 2, '#d8b060'); break;
  }
}

// ---------- Meydan Fıskiyesi, Kahvehane Masası & Kasaba Halkı ----------
function drawTownFountain(g, tx, ty) {
  const x = Math.round((tx + 0.5) * TILE), y = Math.round((ty + 0.5) * TILE);
  const t = performance.now() / 160;
  // Taş kaide ve çanak
  R(g, x - 9, y - 3, 18, 8, '#9aa0a8'); R(g, x - 8, y - 4, 16, 2, '#c8cdd4');
  R(g, x - 7, y - 2, 14, 4, '#5aa8e8'); R(g, x - 6, y - 1, 12, 2, '#82c8ff');
  // Orta sütun ve üst çanak
  R(g, x - 2, y - 12, 4, 11, '#b0b6be'); R(g, x - 5, y - 10, 10, 3, '#c8cdd4');
  R(g, x - 4, y - 9, 8, 1, '#70beff');
  // Animasyonlu fıskiye su jetleri
  for (let i = 0; i < 4; i++) {
    const p = (t + i * 0.5) % 2;
    const h = p * 8 - p * p * 3.8;
    const spread = p * 5;
    R(g, Math.round(x - spread), Math.round(y - 12 - h), 1.5, 1.5, '#d6f0ff');
    R(g, Math.round(x + spread), Math.round(y - 12 - h), 1.5, 1.5, '#d6f0ff');
  }
  const topPop = Math.floor(t * 1.5) % 2;
  R(g, x - 1, y - 15 - topPop, 2, 3, '#bfe8ff');
}

function drawCafeTable(g, tx, ty) {
  const x = Math.round(tx * TILE), y = Math.round(ty * TILE);
  // Sol ve sağ ahşap sandalyeler
  R(g, x - 14, y - 5, 5, 6, '#8a5a2b'); R(g, x - 14, y - 8, 2, 4, '#6b4423'); R(g, x - 13, y + 1, 1, 3, '#5a381a'); R(g, x - 10, y + 1, 1, 3, '#5a381a');
  R(g, x + 9, y - 5, 5, 6, '#8a5a2b'); R(g, x + 12, y - 8, 2, 4, '#6b4423'); R(g, x + 10, y + 1, 1, 3, '#5a381a'); R(g, x + 13, y + 1, 1, 3, '#5a381a');
  // Masa gölgesi ve ahşap masa
  g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x - 7, y + 2, 14, 3);
  R(g, x - 7, y - 6, 14, 7, '#a8743a'); R(g, x - 7, y - 6, 14, 2, '#c48f50');
  R(g, x - 6, y + 1, 2, 3, '#6b4423'); R(g, x + 4, y + 1, 2, 3, '#6b4423');
  // İki çay bardağı
  R(g, x - 4, y - 5, 2, 2, '#ffffff'); R(g, x - 4, y - 5, 2, 1, '#b83227');
  R(g, x + 2, y - 4, 2, 2, '#ffffff'); R(g, x + 2, y - 4, 2, 1, '#b83227');
}

function drawNpc(g, n) {
  const x = Math.round(n.x), y = Math.round(n.y);
  const sit = n.state === 'sit';
  const dy = sit ? 2 : 0;
  if (!sit) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.ellipse(x, y, 4.5, 1.8, 0, 0, Math.PI * 2); g.fill(); }
  const step = !sit && n.walk ? Math.round(Math.sin(n.walk * 9) * 1.4) : 0;
  // Bacaklar
  if (sit) {
    R(g, x - 3, y - 3, 6, 3, n.pants);
  } else {
    R(g, x - 3, y - 5 + (step > 0 ? -1 : 0), 2, 5, n.pants);
    R(g, x + 1, y - 5 + (step < 0 ? -1 : 0), 2, 5, n.pants);
  }
  // Gövde
  R(g, x - 4, y - 11 + dy, 8, 6, n.shirt);
  R(g, x - 4, y - 11 + dy, 8, 1, shade(n.shirt, 22));
  // Kafa
  R(g, x - 3, y - 16 + dy, 6, 5, '#f1c27d');
  if (n.dir === 'down') { R(g, x - 2, y - 14 + dy, 1, 1, '#222'); R(g, x + 1, y - 14 + dy, 1, 1, '#222'); }
  else if (n.dir === 'left') { R(g, x - 3, y - 14 + dy, 1, 1, '#222'); R(g, x + 1, y - 15 + dy, 2, 3, n.hair); }
  else if (n.dir === 'right') { R(g, x + 2, y - 14 + dy, 1, 1, '#222'); R(g, x - 3, y - 15 + dy, 2, 3, n.hair); }
  else { R(g, x - 3, y - 15 + dy, 6, 4, n.hair); }
  // Saç / kasket / başörtüsü
  if (n.scarf) {
    R(g, x - 4, y - 17 + dy, 8, 2, n.scarf);
    R(g, x - 4, y - 15 + dy, 1, 4, n.scarf); R(g, x + 3, y - 15 + dy, 1, 4, n.scarf);
  } else if (n.hat) {
    R(g, x - 4, y - 17 + dy, 8, 2, n.hat); R(g, x - 3, y - 19 + dy, 6, 2, n.hat);
  } else {
    R(g, x - 3, y - 17 + dy, 6, 2, n.hair);
  }
  // Konuşma/çay balonu
  if (n.bubble) {
    g.fillStyle = 'rgba(255,252,240,0.92)'; g.fillRect(x - 5, y - 27 + dy, 10, 8);
    g.strokeStyle = '#6b4423'; g.lineWidth = 0.6; g.strokeRect(x - 5, y - 27 + dy, 10, 8);
    g.font = '6px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(n.bubble, x, y - 22.8 + dy);
  }
}

// ---------- Dikili Meyve Ağaçları ----------
function drawFruitTree(g, tx, ty, tr, season) {
  const x = tx * TILE, y = ty * TILE;
  const ft = FRUIT_TREES[tr.t] || FRUIT_TREES.elma;
  const wet = tr.wet || (S && S.weather && S.weather.rained);
  // Toprak çukuru (sulandıysa koyu ıslak)
  g.fillStyle = wet ? '#4a2e1c' : '#8a6642';
  g.beginPath(); g.ellipse(x + 8, y + 13, 6, 2.6, 0, 0, Math.PI * 2); g.fill();
  const ratio = tr.age / ft.days;
  if (ratio < 0.4) {
    // Fidan + destek çıtası
    R(g, x + 9, y + 5, 1, 8, '#8a5a2b');
    R(g, x + 7, y + 7, 2, 6, '#6b4423');
    R(g, x + 5, y + 4, 6, 4, '#4caf50'); R(g, x + 6, y + 3, 4, 2, '#66bb6a');
  } else if (ratio < 1) {
    // Genç ağaç
    R(g, x + 6, y + 4, 4, 9, '#6b4423');
    const c1 = season === 3 ? '#d8e2ea' : season === 2 ? '#c48a30' : '#2e7d32';
    const c2 = season === 3 ? '#ffffff' : season === 2 ? '#e0a840' : '#4caf50';
    g.fillStyle = c1; g.beginPath(); g.arc(x + 8, y + 1, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = c2; g.beginPath(); g.arc(x + 7, y - 1, 4.5, 0, Math.PI * 2); g.fill();
  } else {
    // Olgun meyve ağacı
    const tc = getTreeCanvas(season, 1);
    g.drawImage(tc, x - 4, y - 16);
    if (tr.fruit >= 1) {
      const pts = [[2, -5], [11, -9], [6, -1], [12, -2], [3, -11]];
      const n = Math.min(pts.length, Math.max(2, Math.floor(tr.fruit / 3)));
      for (let i = 0; i < n; i++) {
        R(g, x + pts[i][0], y + pts[i][1], 2.5, 2.5, ft.col);
        R(g, x + pts[i][0], y + pts[i][1], 1, 1, '#fff');
      }
    }
  }
}

// ---------- Çeki Zinciri ----------
function drawTowChain(g, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, dist = Math.hypot(dx, dy);
  if (dist < 2) return;
  const steps = Math.max(4, Math.floor(dist / 3.5));
  g.strokeStyle = '#2d3436'; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = x1 + dx * t, cy = y1 + dy * t;
    g.fillStyle = i % 2 === 0 ? '#dfe6e9' : '#7f8c8d';
    g.fillRect(cx - 1.3, cy - 1.3, 2.6, 2.6);
  }
}

// ---------- Tabelalar ----------
function drawSign(g, x, y, text, col) {
  g.font = 'bold 4px sans-serif';
  const w = Math.max(14, g.measureText(text).width + 4);
  R(g, x + 7, y + 6, 2, 9, '#6b4423');
  R(g, x + 8 - w / 2, y, w, 7, '#c89a5a'); R(g, x + 8 - w / 2, y + 6, w, 1, '#8a6a3a');
  g.fillStyle = col || '#3a2a1a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + 8, y + 3.6);
}

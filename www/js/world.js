'use strict';
// ================== DÜNYA / HARİTA ==================
const T = { GRASS: 0, PATH: 1, WATER: 2, FIELD: 3, TREE: 4, BUILD: 5, ROAD: 6, FENCE: 7, PEN: 8, FLOWER: 9, ROCK: 10, SAND: 11 };
const SOLID = new Set([T.WATER, T.TREE, T.BUILD, T.FENCE, T.ROCK]);

const World = {
  tiles: [], parcelAt: [], parcels: [], buildings: [], pens: {},
  tables: [], seats: [], fountain: { x: 28, y: 11 },
  parking: { x0: 10, y0: 29, x1: 17, y1: 30 },
  depot: { x0: 10, y0: 31, x1: 17, y1: 32 },
  garageZone: { x0: 9, y0: 23, x1: 18, y1: 33 },
};

function seededRng(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function buildWorld() {
  const W = MAP_W, H = MAP_H;
  const t = [], pa = [];
  for (let y = 0; y < H; y++) { t.push(new Array(W).fill(T.GRASS)); pa.push(new Array(W).fill(-1)); }
  World.tiles = t; World.parcelAt = pa; World.parcels = []; World.buildings = []; World.tables = []; World.seats = [];
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) t[y][x] = v; };
  const rect = (x0, y0, x1, y1, v) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, v); };
  const r = seededRng(20261204);

  // Üst orman
  rect(0, 0, W - 1, 1, T.TREE);

  // ==================== UFAK KASABA (y: 2..22) ====================
  rect(2, 14, 66, 15, T.ROAD);   // Ana kasaba caddesi
  rect(12, 8, 22, 9, T.ROAD);    // Kuzey-batı sokağı
  rect(34, 8, 46, 9, T.ROAD);    // Kuzey-doğu sokağı
  // Kasaba meydanı ve Kahvehane terası
  rect(23, 7, 33, 14, T.PATH);
  rect(26, 10, 30, 12, T.GRASS);
  rect(27, 11, 29, 11, T.WATER); // Fıskiye havuzu (ortada fıskiye: x=28, y=11)
  for (const [fx, fy] of [[26, 10], [30, 10], [26, 12], [30, 12]]) set(fx, fy, T.FLOWER);
  // Dikey sokaklar
  rect(11, 8, 12, 15, T.ROAD);
  rect(45, 8, 46, 22, T.ROAD);
  rect(31, 21, 59, 22, T.PATH);  // Giyim Mağazası & Hayvan Pazarı yolu

  const B = (type, name, x, y, w, h, extra) => {
    World.buildings.push(Object.assign({ type, name, x, y, w, h, door: { x: x + Math.floor(w / 2), y: y + h } }, extra || {}));
    rect(x, y, x + w - 1, y + h - 1, T.BUILD);
  };

  // ---- Kasaba binaları (dağınık) ----
  B('manav', 'Hasanbeyli Manavı', 9, 3, 5, 4);
  rect(10, 7, 13, 8, T.PATH);
  B('market', 'Market & Hal', 14, 3, 7, 5);
  B('kahvehane', 'Köy Kahvehanesi', 25, 2, 7, 5);
  B('banka', 'Tarım Bankası', 35, 3, 7, 5);
  B('fidanci', 'Fidancı & Fidanlık', 49, 2, 6, 5);
  rect(46, 7, 56, 8, T.PATH);
  B('tapu', 'Tapu Müdürlüğü', 3, 9, 6, 5);
  B('tamirhane', 'Tamirhane', 48, 9, 8, 5);
  B('istasyon', 'Akaryakıt İstasyonu', 58, 9, 7, 5);
  B('emlak', 'Emlakçı', 15, 16, 6, 4);
  B('muhtar1', 'Hasanbeyli Muhtarlığı', 23, 16, 6, 4);
  B('butik', 'Giyim Mağazası', 36, 16, 6, 5);
  B('pazar', 'Hayvan Pazarı', 51, 16, 7, 5);
  rect(9, 20, 31, 21, T.PATH); // Emlakçı & Muhtarlık önü yolu

  // Kahvehane önündeki masa ve sandalyeler
  const addTable = (tx, ty) => {
    World.tables.push({ x: tx, y: ty });
    World.seats.push({ x: tx - 0.72, y: ty + 0.12, face: 1, occ: null });
    World.seats.push({ x: tx + 0.72, y: ty + 0.12, face: -1, occ: null });
  };
  addTable(24.5, 8.2);
  addTable(26.5, 8.2);
  addTable(30.2, 8.2);
  addTable(32.2, 8.2);

  // ---- Ufak köy evleri ----
  // (Eski yerler Fidancı ve Satılık Evler oldu)

  // Kasaba ağaç ve çiçek dokusu
  for (let x = 2; x < 66; x++) for (let y = 2; y < 22; y++) {
    if (t[y][x] !== T.GRASS) continue;
    const v = r();
    if (v < 0.07) set(x, y, T.TREE);
    else if (v < 0.16) set(x, y, T.FLOWER);
  }

  // ==================== ÇİFTLİK AVLUSU (Ev, Garaj/Depo, Ahır, Kümes yan yana) ====================
  // Kasabadan çiftliğe yollar
  rect(8, 15, 9, 29, T.PATH);
  rect(31, 15, 32, 29, T.PATH);
  // Çiftlik ana avlusu yolu
  rect(1, 29, 41, 30, T.PATH);
  // Ekipman deposu park alanı (Garajın hemen karşısı)
  rect(10, 31, 17, 32, T.PATH);

  // ---- Çiftlik binaları (Başlangıç evi + haritadaki tüm satılık evler) ----
  for (const hl of HOUSE_LOTS) {
    B('ev', hl.name, hl.x, hl.y, hl.w, hl.h, { homeId: hl.id, lot: hl });
    // Kapı önünü yürünebilir yola bağla
    rect(hl.x + Math.floor(hl.w / 2) - 1, hl.y + hl.h, hl.x + Math.floor(hl.w / 2) + 1, hl.y + hl.h + 1, T.PATH);
  }
  B('garaj', 'Garaj & Depo', 10, 24, 7, 5);
  B('ahir', 'Ahır', 18, 24, 7, 5);
  B('kumes', 'Kümes', 26, 24, 5, 5);

  // Ahır ve Kümes ağılları (hemen karşılarında)
  const penTop = (x0, y0, x1, y1, gx) => {
    for (let x = x0; x <= x1; x++) { set(x, y0, T.FENCE); set(x, y1, T.FENCE); }
    for (let y = y0; y <= y1; y++) { set(x0, y, T.FENCE); set(x1, y, T.FENCE); }
    rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, T.PEN);
    set(gx, y0, T.PEN); // kapı yukarıya (avluya) açılır
  };
  penTop(19, 31, 24, 35, 21);
  World.pens.ahir = { x0: 20, y0: 32, x1: 23, y1: 34 };
  penTop(26, 31, 30, 35, 28);
  World.pens.kumes = { x0: 27, y0: 32, x1: 29, y1: 34 };

  // Gölet (çiftliğin doğu yanı)
  rect(34, 23, 40, 28, T.SAND);
  rect(35, 24, 39, 27, T.WATER);

  // ==================== DAĞINIK TARLALAR & KIR YOLLARI ====================
  // Kıvrımlı köy/tarla yolları
  rect(14, 33, 15, 59, T.PATH);  // Batı-orta iniş yolu
  rect(1, 35, 15, 36, T.PATH);   // P1 üst yolu
  rect(15, 47, 48, 48, T.PATH);  // Orta doğu-batı tarla yolu
  rect(1, 47, 15, 48, T.PATH);   // P6 üst yolu
  rect(31, 30, 32, 60, T.PATH);  // Merkez iniş yolu
  rect(40, 29, 41, 48, T.PATH);  // Doğu çiftlik yolu (P3, P5)
  rect(41, 35, 55, 36, T.PATH);  // P3-P4 arası yol
  rect(54, 22, 55, 41, T.PATH);  // Doğu ovası yolu (P4)
  rect(47, 41, 48, 63, T.PATH);  // Güney-doğu yolu (P8, P12)
  rect(47, 51, 63, 52, T.PATH);  // P12 üst yolu
  rect(15, 59, 48, 60, T.PATH);  // Güney ana tarla yolu (P10, P11)
  rect(1, 58, 15, 59, T.PATH);   // P10 giriş yolu

  // ---- Organik, farklı boyut ve konumlarda 12 Parsel ----
  const PDEF = [
    { x0: 2,  y0: 37, x1: 13, y1: 45, slope: 2,  quality: 1.00 }, // P1 (başlangıç - evin yanı)
    { x0: 18, y0: 38, x1: 29, y1: 46, slope: 4,  quality: 0.95 }, // P2
    { x0: 42, y0: 26, x1: 53, y1: 33, slope: 1,  quality: 1.15 }, // P3
    { x0: 56, y0: 27, x1: 64, y1: 38, slope: 0,  quality: 1.15 }, // P4 (nehir ovası)
    { x0: 34, y0: 37, x1: 45, y1: 45, slope: 7,  quality: 0.90 }, // P5
    { x0: 3,  y0: 49, x1: 12, y1: 56, slope: 3,  quality: 1.10 }, // P6 (küçük verimli bahçe)
    { x0: 17, y0: 50, x1: 29, y1: 58, slope: 5,  quality: 1.00 }, // P7
    { x0: 50, y0: 42, x1: 62, y1: 49, slope: 12, quality: 0.80 }, // P8 (dik yamaç)
    { x0: 34, y0: 49, x1: 45, y1: 57, slope: 6,  quality: 0.95 }, // P9
    { x0: 4,  y0: 60, x1: 16, y1: 67, slope: 14, quality: 0.75 }, // P10 (tepe)
    { x0: 20, y0: 61, x1: 34, y1: 68, slope: 2,  quality: 1.05 }, // P11 (güney ova)
    { x0: 49, y0: 54, x1: 63, y1: 63, slope: 9,  quality: 0.85 }, // P12 (geniş doğu tarlası)
    // ---- DOĞU BÖLGESİ (Çamlık Kasabası - İrili Ufaklı Tarlalar P13..P21) ----
    { x0: 75,  y0: 25, x1: 80,  y1: 30, slope: 1,  quality: 1.20 }, // P13 (ufak bahçe 3.6 da)
    { x0: 84,  y0: 25, x1: 90,  y1: 31, slope: 2,  quality: 1.15 }, // P14 (küçük tarla 4.9 da)
    { x0: 95,  y0: 25, x1: 106, y1: 32, slope: 3,  quality: 1.05 }, // P15 (orta ova 9.6 da)
    { x0: 112, y0: 26, x1: 119, y1: 32, slope: 8,  quality: 0.90 }, // P16 (küçük yamaç 5.6 da)
    { x0: 76,  y0: 35, x1: 93,  y1: 46, slope: 2,  quality: 1.05 }, // P17 (DEV TARLA 21.6 da)
    { x0: 98,  y0: 36, x1: 113, y1: 46, slope: 5,  quality: 0.95 }, // P18 (büyük tarla 17.6 da)
    { x0: 117, y0: 38, x1: 125, y1: 44, slope: 11, quality: 0.85 }, // P19 (küçük tepe 6.3 da)
    { x0: 80,  y0: 52, x1: 101, y1: 64, slope: 1,  quality: 1.10 }, // P20 (DEV OVA 28.6 da)
    { x0: 106, y0: 53, x1: 120, y1: 64, slope: 6,  quality: 0.95 }, // P21 (büyük güney-doğu 18 da)
  ];
  PDEF.forEach((p, idx) => {
    World.parcels.push({ id: idx, no: idx + 1, ...p, tiles: (p.x1 - p.x0 + 1) * (p.y1 - p.y0 + 1) });
    for (let y = p.y0; y <= p.y1; y++) for (let x = p.x0; x <= p.x1; x++) { t[y][x] = T.FIELD; pa[y][x] = idx; }
  });

  // ==================== NEHİR & 2 KÖPRÜ ====================
  rect(67, 0, 67, H - 1, T.SAND);
  rect(68, 0, 71, H - 1, T.WATER);
  rect(72, 0, 72, H - 1, T.SAND);
  // 1) Kuzey Ana Köprüsü (İki kasabayı bağlar)
  rect(67, 14, 72, 15, T.ROAD);
  // 2) Güney Köy Köprüsü (Tarlalardan doğu ovalarına kestirme)
  rect(63, 48, 75, 49, T.PATH);
  rect(47, 48, 64, 49, T.PATH);

  // ==================== 2. KASABA: ÇAMLIK KASABASI (x: 73..129) ====================
  rect(73, 14, 126, 15, T.ROAD);   // Çamlık ana caddesi
  rect(81, 7, 120, 8, T.ROAD);     // Kuzey çam sokağı
  rect(81, 7, 82, 23, T.ROAD);     // Batı bağlantı
  rect(114, 7, 115, 23, T.ROAD);   // Doğu bağlantı
  rect(73, 22, 125, 23, T.PATH);   // Güney kasaba yolu
  // Çamlık Meydanı
  rect(95, 9, 105, 14, T.PATH);
  rect(98, 10, 102, 12, T.GRASS);
  rect(99, 11, 101, 11, T.WATER);
  for (const [fx, fy] of [[98, 10], [102, 10], [98, 12], [102, 12]]) set(fx, fy, T.FLOWER);

  // Çamlık iş yerleri (farklı tasarım ve renklerde)
  B('toptanci',   'Meyve Toptancısı',    74,  2, 7, 5);
  rect(74, 7, 81, 8, T.PATH);
  B('market2',    'Çamlık Pazarı',       84,  2, 7, 5);
  B('kahvehane2', 'Çamlık Çay Bahçesi',  96,  2, 7, 5);
  B('butik2',     'Çamlık Moda',         106, 2, 6, 5);
  B('tamirhane2', 'Doğu Tamir & Servis', 74,  9, 7, 5);
  B('istasyon2',  'Çamlık Akaryakıt',    117, 9, 7, 5);
  // Çamlık taş ve mavi çatılı evleri + Muhtarlık
  B('koy_evi3', 'Mavi Çatılı Ev',  84,  17, 6, 4);
  B('muhtar2',  'Çamlık Muhtarlığı', 95, 17, 6, 4);
  B('koy_evi3', 'Mavi Çatılı Ev',  105, 17, 6, 4);
  B('koy_evi2', 'Taş Ev',          117, 17, 6, 4);

  // Doğu tarla yolları
  rect(74, 23, 74, 50, T.PATH);
  rect(94, 23, 95, 51, T.PATH);
  rect(114, 23, 115, 51, T.PATH);
  rect(74, 33, 124, 34, T.PATH);
  rect(74, 48, 125, 50, T.PATH);
  rect(103, 49, 104, 65, T.PATH);
  rect(78, 65, 122, 66, T.PATH);

  // Doğu sınır ormanı
  rect(128, 0, W - 1, H - 1, T.TREE);

  // Tarlalar arası doğal kır, ağaçlar, kayalar ve çiçekler
  for (let y = 2; y < H; y++) for (let x = 73; x < 128; x++) {
    if (t[y][x] !== T.GRASS) continue;
    const v = r();
    if (y >= 67) { if (v < 0.55) set(x, y, T.TREE); else if (v < 0.65) set(x, y, T.FLOWER); }
    else if (y >= 24) { if (v < 0.16) set(x, y, T.TREE); else if (v < 0.24) set(x, y, T.FLOWER); else if (v < 0.27) set(x, y, T.ROCK); }
    else { if (v < 0.1) set(x, y, T.TREE); else if (v < 0.2) set(x, y, T.FLOWER); }
  }
  for (let y = 22; y < H; y++) for (let x = 0; x < 67; x++) {
    if (t[y][x] !== T.GRASS) continue;
    const v = r();
    if (y >= 69) { if (v < 0.55) set(x, y, T.TREE); else if (v < 0.63) set(x, y, T.FLOWER); else if (v < 0.67) set(x, y, T.ROCK); }
    else if (y >= 35) {
      if (v < 0.14) set(x, y, T.TREE);
      else if (v < 0.22) set(x, y, T.FLOWER);
      else if (v < 0.25) set(x, y, T.ROCK);
    } else if (y === 22 || y === 23) {
      if (v < 0.12) set(x, y, T.TREE); else if (v < 0.22) set(x, y, T.FLOWER);
    } else if (v < 0.05) set(x, y, T.FLOWER);
  }
  // Ev önü çiçekleri
  for (const [x, y] of [[2, 31], [3, 31], [6, 31], [7, 31], [1, 32], [8, 32]]) set(x, y, T.FLOWER);
}

function tileAt(x, y) { if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return T.TREE; return World.tiles[y][x]; }
function parcelIdx(x, y) { if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return -1; return World.parcelAt[y][x]; }
function buildingByType(type) { return World.buildings.find(b => b.type === type); }

// Eğime göre değer çarpanı: %1-3 ideal drenaj, düz arazide su birikir, dikte erozyon/makine zorlanır
function slopeValueFactor(s) { return clamp(1 - 0.045 * Math.abs(s - 2), 0.35, 1.0); }
function slopeYieldFactor(s) { return clamp(1 - 0.012 * Math.max(0, s - 3) - (s === 0 ? 0.04 : 0), 0.7, 1.0); }
function slopeWorkFactor(s) { return 1 + s * 0.05; }

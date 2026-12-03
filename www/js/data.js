'use strict';
// ================== TEMEL SABİTLER ==================
const TILE = 16;
const MAP_W = 132, MAP_H = 74;
const MIN_PER_SEC = 10 / 7;          // 7 gerçek saniye = 10 oyun dakikası (Stardew oranı)
const DAY_START = 360;               // 06:00
const DAY_END = 1560;                // 02:00 (ertesi gün) -> bayılma
const DAYS_PER_SEASON = 14;
const SEASONS = ['İlkbahar', 'Yaz', 'Sonbahar', 'Kış'];
const SEASON_ICON = ['🌸', '☀️', '🍂', '❄️'];
const DAYS_PER_YEAR = DAYS_PER_SEASON * 4;
const TILE_M2 = 100;                 // 1 karo = 100 m² = 0.1 dekar
const BASE_LAND_PRICE = 60000;       // ₺ / dekar (sadeleştirilmiş)
const FUEL_PRICE = 47.5;             // ₺ / litre mazot
const SAVE_KEY = 'ciftci_simulator_save_v1';

// ================== EKİNLER ==================
// seed: 1 karo için tohum maliyeti (₺), yield: kg/karo, price: ₺/kg
const CROPS = {
  bugday:   { name: 'Buğday',        icon: '🌾', days: 8,  seasons: [0, 1, 2, 3], winterRate: 0.5, seed: 60,  yield: 50,  price: 13,  color: '#e2b94b', machine: true,  seeder: true, straw: 30 },
  arpa:     { name: 'Arpa',          icon: '🌾', days: 7,  seasons: [0, 1, 2, 3], winterRate: 0.5, seed: 50,  yield: 45,  price: 11,  color: '#cdbb6a', machine: true,  seeder: true, straw: 25 },
  misir:    { name: 'Mısır',         icon: '🌽', days: 10, seasons: [0, 1],                         seed: 110, yield: 100, price: 11,  color: '#f2d13a', machine: true,  seeder: true },
  aycicegi: { name: 'Ayçiçeği',      icon: '🌻', days: 9,  seasons: [0, 1],                         seed: 90,  yield: 25,  price: 24,  color: '#f5c518', machine: true,  seeder: true },
  pamuk:    { name: 'Pamuk',         icon: '☁️', days: 11, seasons: [0, 1],                         seed: 120, yield: 45,  price: 32,  color: '#f4f4f4', machine: true,  seeder: true },
  pancar:   { name: 'Şeker Pancarı', icon: '🍠', days: 10, seasons: [0, 1, 2],                      seed: 150, yield: 450, price: 3.2, color: '#d8b48a', machine: false, seeder: true },
  patates:  { name: 'Patates',       icon: '🥔', days: 7,  seasons: [0, 1, 2],                      seed: 650, yield: 230, price: 12,  color: '#b88a4a', machine: false, seeder: true },
  domates:  { name: 'Domates',       icon: '🍅', days: 6,  seasons: [0, 1],                         seed: 700, yield: 110, price: 14,  color: '#e23b2e', machine: false, seeder: false, regrow: 3 },
  cilek:    { name: 'Çilek',         icon: '🍓', days: 5,  seasons: [0, 1],                         seed: 900, yield: 22,  price: 80,  color: '#e0283c', machine: false, seeder: false, regrow: 2 },
};

// ================== HAYVANSAL / DİĞER ÜRÜNLER ==================
const PRODUCTS = {
  yumurta:   { name: 'Yumurta',   unit: 'adet', price: 5,   icon: '🥚' },
  inek_sutu: { name: 'İnek Sütü', unit: 'L',    price: 18,  icon: '🥛' },
  keci_sutu: { name: 'Keçi Sütü', unit: 'L',    price: 26,  icon: '🍼' },
  yun:       { name: 'Yün',       unit: 'kg',   price: 75,  icon: '🧶' },
  bal:       { name: 'Bal',       unit: 'kg',   price: 450, icon: '🍯' },
  elma:      { name: 'Elma',      unit: 'kg',   price: 22,  icon: '🍎' },
  kiraz:     { name: 'Kiraz',     unit: 'kg',   price: 42,  icon: '🍒' },
  portakal:  { name: 'Portakal',  unit: 'kg',   price: 28,  icon: '🍊' },
  seftali:   { name: 'Şeftali',   unit: 'kg',   price: 34,  icon: '🍑' },
  armut:     { name: 'Armut',     unit: 'kg',   price: 25,  icon: '🍐' },
  zeytin:    { name: 'Zeytin',    unit: 'kg',   price: 65,  icon: '🫒' },
  saman:     { name: 'Saman',     unit: 'kg',   price: 3,   icon: '🌿' },
};
const FRUIT_TREES = {
  elma:     { name: 'Elma Fidanı',     icon: '🍎', price: 1400, days: 6, seasons: [1, 2], yield: 8, col: '#e23b2e', desc: 'Yaz ve Sonbahar elma verir.' },
  kiraz:    { name: 'Kiraz Fidanı',    icon: '🍒', price: 2100, days: 7, seasons: [0, 1], yield: 6, col: '#b81d24', desc: 'İlkbahar ve Yaz kiraz verir.' },
  portakal: { name: 'Portakal Fidanı', icon: '🍊', price: 2400, days: 8, seasons: [2, 3], yield: 9, col: '#f39c12', desc: 'Sonbahar ve Kış portakal verir.' },
  seftali:  { name: 'Şeftali Fidanı',  icon: '🍑', price: 1900, days: 6, seasons: [1],    yield: 7, col: '#ff9a76', desc: 'Yazın bol şeftali verir.' },
  armut:    { name: 'Armut Fidanı',    icon: '🍐', price: 1600, days: 6, seasons: [1, 2], yield: 8, col: '#bdd645', desc: 'Yaz ve Sonbahar armut verir.' },
  zeytin:   { name: 'Zeytin Fidanı',   icon: '🫒', price: 2800, days: 9, seasons: [2, 3], yield: 5, col: '#4a6b2f', desc: 'Sonbahar ve Kış değerli zeytin verir.' },
};

// ================== MARKET MALZEMELERİ ==================
const SUPPLIES = {
  yem:   { name: 'Hayvan Yemi',     unit: 'kg',   price: 11, pack: 50, icon: '🌰', desc: 'Tüm hayvanlar yer.' },
  gubre: { name: 'Gübre (DAP)',     unit: 'karo', price: 45, pack: 10, icon: '🧪', desc: 'Verimi %30 artırır.' },
  ilac:  { name: 'Tarım İlacı',     unit: 'karo', price: 30, pack: 10, icon: '🧴', desc: 'Zararlı böcekleri öldürür.' },
};

// ================== HAYVANLAR ==================
const ANIMALS = {
  tavuk: { name: 'Tavuk', icon: '🐔', price: 350,   building: 'kumes', feed: 0.15, product: 'yumurta',   perDay: 1,   space: 1 },
  koyun: { name: 'Koyun', icon: '🐑', price: 9500,  building: 'ahir',  feed: 2.5,  product: 'yun',       perDay: 0.4, space: 1 },
  keci:  { name: 'Keçi',  icon: '🐐', price: 7500,  building: 'ahir',  feed: 2.2,  product: 'keci_sutu', perDay: 2,   space: 1 },
  inek:  { name: 'İnek',  icon: '🐄', price: 95000, building: 'ahir',  feed: 18,   product: 'inek_sutu', perDay: 22,  space: 3 },
};
const PETS = {
  kopek: { name: 'Köpek', icon: '🐶', price: 1500, defName: 'Karabaş', desc: 'Sadık dostun! Ayağa kaldırınca peşinden gelir.' },
  kedi:  { name: 'Kedi',  icon: '🐱', price: 900,  defName: 'Pamuk',   desc: 'Sevimli ev kedisi! Oturunca bekler, kaldırınca takip eder.' },
};
const PET_ITEMS = {
  mama:    { name: 'Kedi & Köpek Maması', icon: '🍖', price: 120, pack: 5, unit: 'öğün', desc: 'Evcil hayvanının açlığını (+50) giderir.' },
  oyuncak: { name: 'Oyun Topu / Yumak',   icon: '🎾', price: 250, pack: 1, unit: 'adet', desc: 'Evcil hayvanınla oynayıp mutlu et (+35 mutluluk).' },
};
const ANIMAL_NAMES = ['Sarıkız', 'Benekli', 'Pamuk', 'Karabaş', 'Duman', 'Minnoş', 'Boncuk', 'Zeytin', 'Fındık', 'Tarçın',
  'Papatya', 'Lale', 'Gülizar', 'Maviş', 'Cesur', 'Kınalı', 'Nazlı', 'Şeker', 'Bulut', 'Karamel', 'Fıstık', 'Limon', 'Menekşe', 'Yıldız'];

// ================== MAKİNELER ==================
const MACHINES = {
  traktor_eski:    { name: 'Eski Traktör (65 HP)',     kind: 'tractor',   hp: 65,  style: 'classic', price: 650000,  speed: 3.5, workMult: 0.42, fuelCap: 80,  fuelUse: 1.0, wear: 1.2,  color: '#c0392b', desc: 'İkinci el, yorgun ama çalışkan.' },
  traktor_yeni:    { name: 'Orta Traktör (110 HP)',    kind: 'tractor',   hp: 110, style: 'modern',  price: 2300000, speed: 4.4, workMult: 0.46, fuelCap: 150, fuelUse: 0.9, wear: 0.65, color: '#2e8b3e', desc: 'Hızlı, az arıza yapar, klimalı kabin.' },
  traktor_150:     { name: 'Mavi Seri (150 HP)',       kind: 'tractor',   hp: 150, style: 'modern',  price: 3400000, speed: 4.8, workMult: 0.50, fuelCap: 210, fuelUse: 1.0, wear: 0.55, color: '#2563eb', desc: 'Güçlü tork, büyük tarlalar için ideal.' },
  traktor_200:     { name: '200\'lük Ağır Seri (200 HP)', kind: 'tractor', hp: 200, style: 'heavy',  price: 4800000, speed: 5.1, workMult: 0.55, fuelCap: 300, fuelUse: 1.15, wear: 0.45, color: '#e67e22', desc: '200 beygir ağır hizmet! Eğimli tarlada güçlü çekiş.' },
  traktor_300:     { name: '300\'lük Dev Traktör (300 HP)', kind: 'tractor', hp: 300, style: 'mega', price: 7200000, speed: 5.4, workMult: 0.62, fuelCap: 420, fuelUse: 1.35, wear: 0.35, color: '#1e6b34', desc: '300 beygir canavar! Geniş şasi, çok hızlı tarla işi.' },
  traktor_paletli: { name: '350\'lik Paletli Dev (350 HP)', kind: 'tractor', hp: 350, style: 'tracked', price: 9500000, speed: 4.9, workMult: 0.68, fuelCap: 500, fuelUse: 1.5, wear: 0.30, color: '#d4a017', desc: 'Kauçuk paletli! Çamurda ve dik yamaçta hiç yavaşlamaz.' },
  bicerdover:      { name: 'Küçük Biçerdöver (180 HP)',   kind: 'harvester', hp: 180, style: 'small', price: 2200000, speed: 2.7, workMult: 0.42, fuelCap: 180, grainCap: 3500,  fuelUse: 1.3, wear: 0.9,  color: '#e6b800', desc: 'Giriş seviyesi biçerdöver. 3.500 kg depo. Başlık takılır.' },
  bicerdover_2:    { name: 'Orta Biçerdöver (280 HP)',    kind: 'harvester', hp: 280, style: 'mid',   price: 4500000, speed: 3.2, workMult: 0.50, fuelCap: 280, grainCap: 7000,  fuelUse: 1.6, wear: 0.65, color: '#2e8b3e', desc: 'Güçlü biçerdöver. 7.000 kg depo, 3 sıra başlıklar.' },
  bicerdover_3:    { name: 'Dev Biçerdöver (420 HP)',     kind: 'harvester', hp: 420, style: 'mega',  price: 7800000, speed: 3.6, workMult: 0.58, fuelCap: 420, grainCap: 14000, fuelUse: 2.0, wear: 0.45, color: '#c0392b', desc: '420 HP dev biçerdöver! 14.000 kg depo, 5 sıra dev başlık.' },
  // 1. Kademe (1 Sıra - 65 HP ve üstü)
  pulluk_1:        { name: 'Pulluk (1 Sıra)',          kind: 'implement', op: 'plow',  width: 1, minHp: 60,  price: 35000,  wear: 1.1, desc: '1 sıra sürer. Min 60 HP traktör.' },
  mibzer_1:        { name: 'Mibzer (1 Sıra)',          kind: 'implement', op: 'seed',  width: 1, minHp: 60,  price: 55000,  wear: 1.1, desc: '1 sıra eker. Min 60 HP traktör.' },
  pulverizator_1:  { name: 'Pülverizatör (1 Sıra)',    kind: 'implement', op: 'spray', width: 1, minHp: 60,  price: 45000,  wear: 0.9, desc: '1 sıra ilaç/gübre atar. Min 60 HP.' },
  // 2. Kademe (2 Sıra - 110 HP ve üstü)
  pulluk_2:        { name: 'Pulluk (2 Sıra)',          kind: 'implement', op: 'plow',  width: 2, minHp: 100, price: 85000,  wear: 1.0, desc: '2 sıra sürer. Min 100 HP (110\'luk+).' },
  mibzer_2:        { name: 'Mibzer (2 Sıra)',          kind: 'implement', op: 'seed',  width: 2, minHp: 100, price: 130000, wear: 1.0, desc: '2 sıra eker. Min 100 HP (110\'luk+).' },
  pulverizator_2:  { name: 'Pülverizatör (2 Sıra)',    kind: 'implement', op: 'spray', width: 2, minHp: 100, price: 105000, wear: 0.85, desc: '2 sıra ilaç/gübre. Min 100 HP.' },
  // 3. Kademe (3 Sıra - 150 HP ve üstü)
  pulluk_3:        { name: 'Pulluk (3 Sıra)',          kind: 'implement', op: 'plow',  width: 3, minHp: 150, price: 165000, wear: 0.9, desc: '3 sıra sürer. Min 150 HP traktör.' },
  mibzer_3:        { name: 'Mibzer (3 Sıra)',          kind: 'implement', op: 'seed',  width: 3, minHp: 150, price: 240000, wear: 0.9, desc: '3 sıra eker. Min 150 HP traktör.' },
  pulverizator_3:  { name: 'Pülverizatör (3 Sıra)',    kind: 'implement', op: 'spray', width: 3, minHp: 150, price: 190000, wear: 0.8, desc: '3 sıra ilaç/gübre. Min 150 HP.' },
  // 4. Kademe (4 Sıra - 200 HP ve üstü)
  pulluk_4:        { name: 'Pulluk (4 Sıra)',          kind: 'implement', op: 'plow',  width: 4, minHp: 200, price: 310000, wear: 0.8, desc: '4 sıra sürer. Min 200 HP (200\'lük+).' },
  mibzer_4:        { name: 'Mibzer (4 Sıra)',          kind: 'implement', op: 'seed',  width: 4, minHp: 200, price: 420000, wear: 0.8, desc: '4 sıra eker. Min 200 HP (200\'lük+).' },
  pulverizator_4:  { name: 'Pülverizatör (4 Sıra)',    kind: 'implement', op: 'spray', width: 4, minHp: 200, price: 340000, wear: 0.75, desc: '4 sıra ilaç/gübre. Min 200 HP.' },
  // 5. Kademe (5 Sıra - 300 HP ve üstü)
  pulluk_5:        { name: 'Dev Pulluk (5 Sıra)',      kind: 'implement', op: 'plow',  width: 5, minHp: 300, price: 520000, wear: 0.7, desc: '5 sıra dev sürüm! Min 300 HP.' },
  mibzer_5:        { name: 'Dev Mibzer (5 Sıra)',      kind: 'implement', op: 'seed',  width: 5, minHp: 300, price: 680000, wear: 0.7, desc: '5 sıra dev ekim! Min 300 HP.' },
  pulverizator_5:  { name: 'Dev Pülverizatör (5 Sıra)', kind: 'implement', op: 'spray', width: 5, minHp: 300, price: 540000, wear: 0.65, desc: '5 sıra dev ilaç/gübre! Min 300 HP.' },
  // Kademeli Römorklar (Biçerdöverden tahıl taşıma)
  romork_1:        { name: 'Küçük Römork (2.5 Ton)',   kind: 'implement', op: 'trailer', cap: 2500,  width: 1, minHp: 60,  price: 95000,   wear: 0.4, desc: '2.500 kg tahıl kapasitesi. Min 60 HP.' },
  romork_2:        { name: 'Orta Römork (6 Ton)',      kind: 'implement', op: 'trailer', cap: 6000,  width: 2, minHp: 100, price: 210000,  wear: 0.4, desc: '6.000 kg tahıl kapasitesi. Min 100 HP.' },
  romork_3:        { name: 'Büyük Römork (12 Ton)',    kind: 'implement', op: 'trailer', cap: 12000, width: 3, minHp: 150, price: 390000,  wear: 0.35, desc: '12.000 kg tahıl kapasitesi. Min 150 HP.' },
  romork_4:        { name: 'Çift Dingil Römork (22 Ton)', kind: 'implement', op: 'trailer', cap: 22000, width: 4, minHp: 200, price: 680000, wear: 0.3, desc: '22.000 kg dev kapasite! Min 200 HP.' },
  romork_5:        { name: 'Tır Tipi Dev Römork (40 Ton)', kind: 'implement', op: 'trailer', cap: 40000, width: 5, minHp: 300, price: 1150000, wear: 0.25, desc: '40.000 kg devasa kapasite! Min 300 HP.' },
  // Biçerdöver Ağızlıkları / Başlıkları (Ekin türüne göre)
  baslik_tahil_1:  { name: 'Tahıl Başlığı (2 Sıra)',       kind: 'implement', op: 'header', crops: ['bugday', 'arpa'],       width: 2, minHp: 150, price: 140000, wear: 0.9, hCol: '#c62828', lbl: 'TAHIL 2S',   desc: 'Buğday ve arpa biçer (2 sıra). Min 150 HP biçer.' },
  baslik_tahil_2:  { name: 'Geniş Tahıl Başlığı (3 Sıra)', kind: 'implement', op: 'header', crops: ['bugday', 'arpa'],       width: 3, minHp: 250, price: 280000, wear: 0.8, hCol: '#d32f2f', lbl: 'TAHIL 3S',   desc: 'Buğday ve arpa biçer (3 sıra). Min 250 HP biçer.' },
  baslik_tahil_3:  { name: 'Dev Tahıl Başlığı (5 Sıra)',   kind: 'implement', op: 'header', crops: ['bugday', 'arpa'],       width: 5, minHp: 380, price: 520000, wear: 0.7, hCol: '#991b1b', lbl: 'TAHIL 5S',   desc: '5 sıra dev tahıl hasadı! Min 380 HP biçer.' },
  baslik_misir:    { name: 'Mısır & Ayçiçeği Başlığı (3S)',kind: 'implement', op: 'header', crops: ['misir', 'aycicegi'],    width: 3, minHp: 150, price: 260000, wear: 0.85, hCol: '#e67e22', lbl: 'MISIR 3S',  desc: 'Mısır ve ayçiçeği biçer (3 sıra). Min 150 HP.' },
  baslik_pamuk:    { name: 'Pamuk Toplama Başlığı (3S)',   kind: 'implement', op: 'header', crops: ['pamuk'],                width: 3, minHp: 180, price: 310000, wear: 0.85, hCol: '#dfe6e9', lbl: 'PAMUK 3S',  desc: 'Pamuk hasadı yapar (3 sıra). Min 180 HP.' },
  baslik_patates:  { name: 'Patates & Pancar Başlığı (2S)',kind: 'implement', op: 'header', crops: ['patates', 'pancar'],    width: 2, minHp: 150, price: 290000, wear: 0.9, hCol: '#2980b9', lbl: 'PATATES 2S', desc: 'Patates ve şeker pancarı söker (2 sıra). Min 150 HP.' },
};
const BREAKDOWNS = {
  tractor:   [{ n: 'Lastik patladı', c: 4500 }, { n: 'Hidrolik hortum patladı', c: 7500 }, { n: 'Akü bitti', c: 6000 }, { n: 'Motor hararet yaptı', c: 18000 },
              { n: 'V kayışı koptu', c: 3500 }, { n: 'Yakıt pompası arızalandı', c: 22000 }, { n: 'Marş motoru yandı', c: 9500 }, { n: 'Debriyaj balatası bitti', c: 14000 }],
  harvester: [{ n: 'Hasat bıçağı kırıldı', c: 12000 }, { n: 'Elevatör zinciri koptu', c: 15000 }, { n: 'Lastik patladı', c: 8000 }, { n: 'Motor hararet yaptı', c: 26000 }],
  plow:      [{ n: 'Pulluk demiri kırıldı', c: 5000 }, { n: 'Pulluk şasisi eğildi', c: 9000 }],
  seed:      [{ n: 'Mibzer dişlisi kırıldı', c: 6500 }, { n: 'Tohum borusu tıkandı', c: 1500 }],
  spray:     [{ n: 'Nozullar tıkandı', c: 2000 }, { n: 'İlaç pompası arızalandı', c: 8000 }],
};

// ================== YEDEK PARÇA, BOYA & TEKERLEK ==================
const SPARE_PARTS = {
  lastik:     { name: 'Yedek Lastik',         price: 3500, icon: '🛞', desc: 'Lastik patlayınca ücretsiz anında değiştir.', matches: ['Lastik patladı'] },
  kayis:      { name: 'Kayış & Hortum Seti',  price: 2800, icon: '➰', desc: 'V kayışı ve hidrolik hortum arızasını onarır.', matches: ['V kayışı koptu', 'Hidrolik hortum patladı', 'Elevatör zinciri koptu'] },
  aku:        { name: 'Akü & Marş Seti',      price: 5200, icon: '🔋', desc: 'Akü ve marş motoru arızasını onarır.', matches: ['Akü bitti', 'Marş motoru yandı'] },
  yag_filtre: { name: 'Motor Yağı & Filtre',  price: 3200, icon: '🛢️', desc: 'Garajdan motor yağını kendin değiştir.', matches: [] },
  tamir_kiti: { name: 'Genel Tamir Takımı',   price: 6500, icon: '🧰', desc: 'Her arızayı yerinde onarır veya bakımda +25% durum verir.', matches: ['*'] },
};
const TRACTOR_PAINTS = [
  { id: 'kirmizi', name: 'Kırmızı',  col: '#c0392b', price: 8500 },
  { id: 'yesil',   name: 'Yeşil',    col: '#2e8b3e', price: 8500 },
  { id: 'mavi',    name: 'Mavi',     col: '#2563eb', price: 8500 },
  { id: 'sari',    name: 'Sarı',     col: '#e6b800', price: 8500 },
  { id: 'turuncu', name: 'Turuncu',  col: '#e67e22', price: 8500 },
  { id: 'siyah',   name: 'Siyah',    col: '#2d3436', price: 9500 },
  { id: 'beyaz',   name: 'Beyaz',    col: '#dfe6e9', price: 9500 },
  { id: 'mor',     name: 'Mor',      col: '#8e44ad', price: 10500 },
];
const TRACTOR_WHEELS = {
  standart: { name: 'Standart Lastik',      price: 0,     hub: '#f2d13a', rAdd: 0,   desc: 'Fabrika çıkışı lastik ve sarı jant.' },
  genis:    { name: 'Geniş Arazi Lastiği',  price: 14000, hub: '#dfe6e9', rAdd: 1.0, desc: 'Çamurlu ve eğimli arazide daha iyi çekiş (+%12).' },
  krom:     { name: 'Krom Jantlı Lastik',   price: 18000, hub: '#ffffff', rAdd: 0.4, desc: 'Parlak krom jant, yolda +%8 hız.' },
  cift:     { name: 'Çift Ağır Hizmet',     price: 24000, hub: '#e74c3c', rAdd: 1.4, desc: 'Kırmızı jantlı ağır hizmet, tarlada -%25 aşınma.' },
};

// ================== EV SİSTEMİ & EMLAKÇI ==================
const HOUSES = {
  kulube:  { name: 'Giriş Seviyesi Köy Kulübesi', tier: 1, price: 0,       wear: 1.0, beauty: 0,  desc: 'Mütevazı başlangıç evin. Zamanla eskir, bakım ister.' },
  orta_ev: { name: 'Bahçeli Köy Evi',             tier: 2, price: 450000,  wear: 0.8, beauty: 6,  desc: 'Geniş pencereli, ferah ve daha dayanıklı ev.' },
  tas_ev:  { name: 'İki Katlı Taş Konak',         tier: 3, price: 1400000, wear: 0.5, beauty: 14, desc: 'Sağlam taş duvarlı, fırtınaya dayanıklı konak.' },
  villa:   { name: 'Lüks Çiftlik Villası',        tier: 4, price: 3200000, wear: 0.3, beauty: 25, desc: 'En büyük ve en lüks çiftlik villası (+25 güzellik).' },
};
const HOUSE_LOTS = [
  { id: 'ev_baslangic', name: 'Çiftlik Kulübesi (Başlangıç)', loc: 'Çiftlik Avlusu',   x: 2,   y: 24, w: 6, h: 5, tier: 'kulube',  price: 0,       paint: '#e8d5b0', roof: '#a0412d' },
  { id: 'ev_dere',      name: 'Köy Kenarı Küçük Ev',          loc: 'Hasanbeyli Güney', x: 2,   y: 16, w: 5, h: 4, tier: 'kulube',  price: 320000,  paint: '#f2e8d5', roof: '#8f4d32' },
  { id: 'ev_hasanbeyli',name: 'Hasanbeyli Bahçeli Ev',        loc: 'Hasanbeyli Batı',  x: 2,   y: 2,  w: 6, h: 5, tier: 'orta_ev', price: 580000,  paint: '#f5efe2', roof: '#b03a2e' },
  { id: 'ev_guney',     name: 'Güney Ova Çiftlik Evi',        loc: 'Güney Tarlaları',  x: 36,  y: 61, w: 7, h: 5, tier: 'orta_ev', price: 950000,  paint: '#e6ead8', roof: '#2e7d32' },
  { id: 'ev_camlik',    name: 'Çamlık Taş Konağı',            loc: 'Çamlık Kasabası',  x: 118, y: 2,  w: 7, h: 5, tier: 'tas_ev',  price: 1650000, paint: '#d8d4cc', roof: '#34495e' },
  { id: 'ev_villa',     name: 'Doğu Ovası Lüks Villası',      loc: 'Çamlık Doğu Ovası',x: 121, y: 26, w: 7, h: 5, tier: 'villa',   price: 3500000, paint: '#f5f0e6', roof: '#1e6b6b' },
];
const HOUSE_MATS = {
  tamir_malzeme: { name: 'Sıva & Ahşap Tamir Seti', icon: '🧱', price: 18000, desc: 'Evin yıpranmasını +%35 onarır.' },
  boya_kutusu:   { name: 'Dış Cephe Boyası',        icon: '🎨', price: 12000, desc: 'Evin duvarını istediğin renge boya (+%10 durum).' },
  cati_boya:     { name: 'Çatı Boyası & İzolasyon', icon: '🏠', price: 14000, desc: 'Çatıyı boya ve su yalıtımı yap (+%15 durum).' },
};
const HOUSE_WALL_COLORS = ['#e8d5b0', '#f5f0e6', '#d9e6f2', '#e8dfd5', '#f2d9d0', '#d8ead8', '#e6d8ec', '#c9b393'];
const HOUSE_ROOF_COLORS = ['#a0412d', '#34495e', '#1e6b6b', '#2b6cb0', '#6b3e26', '#2e7d32'];

// ================== SÜS EŞYALARI ==================
const DECOR = {
  cicek:      { name: 'Çiçek Tarhı',      price: 450,   beauty: 2,   icon: '🌷', desc: 'Renkli laleler.' },
  saksi:      { name: 'Saksı Çiçeği',     price: 250,   beauty: 1,   icon: '🪴', desc: 'Küçük ve şirin.' },
  tasyol:     { name: 'Taş Yol',          price: 90,    beauty: 0.3, icon: '🪨', desc: 'Yürüyüş yolu.' },
  cit:        { name: 'Ahşap Çit',        price: 150,   beauty: 0.5, icon: '🪵', solid: true, desc: 'Sınır çiz.' },
  fener:      { name: 'Bahçe Feneri',     price: 1800,  beauty: 2,   icon: '🏮', solid: true, light: true, desc: 'Geceleri aydınlatır.' },
  bank:       { name: 'Bahçe Bankı',      price: 2500,  beauty: 3,   icon: '🪑', solid: true, desc: 'Dinlenme köşesi.' },
  kopek_kulubesi: { name: 'Köpek Kulübesi', price: 2200, beauty: 3,  icon: '🐶', solid: true, desc: 'Köpeğin için ahşap kulübe.' },
  korkuluk:   { name: 'Korkuluk',         price: 900,   beauty: 1,   icon: '🧑‍🌾', solid: true, scare: true, desc: 'Bulunduğu parseli kargalardan korur.' },
  fiskiye:    { name: 'Sulama Fıskiyesi', price: 3500,  beauty: 0,   icon: '⛲', sprinkler: true, desc: 'Her sabah çevresindeki 8 karoyu sular.' },
  elma_agaci: { name: 'Elma Ağacı',       price: 1500,  beauty: 4,   icon: '🍎', solid: true, fruit: true, desc: 'Yaz/Sonbahar elma verir (✋ ile topla).' },
  ari_kovani: { name: 'Arı Kovanı',       price: 4000,  beauty: 1,   icon: '🐝', solid: true, honey: true, desc: 'Haftada ~2 kg bal (✋ ile topla).' },
  cesme:      { name: 'Çeşme',            price: 12000, beauty: 8,   icon: '⛲', solid: true, water: true, desc: 'Sulama kabını doldurabilirsin.' },
  cardak:     { name: 'Çardak',           price: 18000, beauty: 10,  icon: '🏡', solid: true, desc: 'Gölgelik oturma alanı.' },
  heykel:     { name: 'Traktör Heykeli',  price: 25000, beauty: 15,  icon: '🗿', solid: true, desc: 'Çiftliğin gururu.' },
};

// ================== HAVA DURUMU ==================
const WEATHER = {
  gunesli:  { name: 'Güneşli',        icon: '☀️', wet: false, dark: 0 },
  bulutlu:  { name: 'Bulutlu',        icon: '⛅', wet: false, dark: 0.08 },
  yagmurlu: { name: 'Yağmurlu',       icon: '🌧️', wet: true,  dark: 0.18 },
  firtina:  { name: 'Fırtına',        icon: '⛈️', wet: true,  dark: 0.3 },
  dolu:     { name: 'Dolu',           icon: '🌨️', wet: true,  dark: 0.25 },
  sicak:    { name: 'Kavurucu Sıcak', icon: '🔥', wet: false, dark: 0 },
  kar:      { name: 'Karlı',          icon: '❄️', wet: true,  dark: 0.12 },
};
const WEATHER_PROB = [
  { gunesli: .35, bulutlu: .25, yagmurlu: .27, firtina: .09, dolu: .04 },
  { gunesli: .48, sicak: .24, bulutlu: .13, yagmurlu: .09, firtina: .05, dolu: .01 },
  { gunesli: .3, bulutlu: .32, yagmurlu: .27, firtina: .11 },
  { kar: .4, bulutlu: .3, gunesli: .2, yagmurlu: .1 },
];

// ================== BANKA ==================
const BANK = {
  depositRate: 0.38,     // yıllık mevduat faizi
  lateRate: 0.80,        // gecikme faizi
  loans: {
    tarim:   { name: 'Tarım Kredisi (Destekli)', rate: 0.22, term: 28, desc: 'Arazi, makine ve hayvan teminatıyla.' },
    ihtiyac: { name: 'İhtiyaç Kredisi',          rate: 0.48, term: 14, desc: 'Teminatsız, hızlı nakit. Limit 150.000 ₺.' },
  },
  insurancePerDa: 450,   // TARSİM yıllık prim ₺/dekar
};

// ================== ARAÇ ÇUBUĞU ==================
const TOOLS = [
  { id: 'hoe',    icon: '⛏️', name: 'Çapa' },
  { id: 'water',  icon: '🚿', name: 'Sulama Kabı' },
  { id: 'seed',   icon: '🌱', name: 'Tohum' },
  { id: 'sickle', icon: '🔪', name: 'Orak' },
  { id: 'gubre',  icon: '🧪', name: 'Gübre' },
  { id: 'ilac',   icon: '🧴', name: 'İlaç' },
  { id: 'hand',   icon: '✋', name: 'El' },
  { id: 'sapling',icon: '🌳', name: 'Fidan Dik' },
  { id: 'decor',  icon: '🎨', name: 'Süs Yerleştir' },
  { id: 'remove', icon: '🧹', name: 'Süs Kaldır' },
];

// ================== KARAKTER & GİYİM ==================
const SKIN_TONES = ['#f8d5b0', '#f1c27d', '#d99b66', '#9e6338'];
const HAIR_COLORS = ['#222222', '#4a2c18', '#8a5a30', '#e2be58', '#b54526', '#d8d8d8'];
const HAIR_STYLES = {
  kel:       'Çok Kısa / Kel',
  kisa:      'Kısa',
  orta:      'Orta',
  uzun:      'Uzun',
  atkuyrugu: 'Topuz / Bağlı',
};
const BODY_TYPES = {
  ince:   'İnce',
  normal: 'Normal',
  kilolu: 'Kilolu',
};
const CLOTHES = {
  // Kıyafetler (slot: 'outfit')
  tulum_kirmizi: { name: 'Kırmızı Ekose & Tulum', slot: 'outfit', price: 0,    top: '#c0392b', accent: '#3d5f9a', pants: '#2f4a7a', style: 'overall', icon: '👕' },
  tulum_mavi:    { name: 'Mavi Gömlek & Tulum',   slot: 'outfit', price: 0,    top: '#3498db', accent: '#5a4632', pants: '#4a3828', style: 'overall', icon: '👔' },
  elbise_yesil:  { name: 'Yeşil Köy Elbisesi',    slot: 'outfit', price: 0,    top: '#3d8b37', accent: '#f5e6c8', pants: '#2e6b29', style: 'dress',   icon: '👗' },
  kot_ceket:     { name: 'Kot Ceket & Pantolon',  slot: 'outfit', price: 1200, top: '#3b6998', accent: '#eef2f5', pants: '#273c56', style: 'jacket',  icon: '🧥' },
  kazak_bordo:   { name: 'Bordo Yün Kazak',       slot: 'outfit', price: 850,  top: '#8e2438', accent: '#c95a6e', pants: '#3a3a3a', style: 'shirt',   icon: '🧶' },
  ciftci_yelek:  { name: 'Deri Yelekli Takım',    slot: 'outfit', price: 1650, top: '#efe4cf', accent: '#7a4b2a', pants: '#3e3226', style: 'vest',    icon: '🦺' },
  elbise_cicek:  { name: 'Çiçekli Yazlık Elbise', slot: 'outfit', price: 1100, top: '#e06c88', accent: '#ffe066', pants: '#c4506c', style: 'dress',   icon: '🌸' },
  tulum_sari:    { name: 'Sarı Bahçıvan Tulumu',  slot: 'outfit', price: 950,  top: '#f2f2f2', accent: '#d49b1a', pants: '#b58010', style: 'overall', icon: '🌻' },
  mont_yesil:    { name: 'Kışlık Yeşil Mont',     slot: 'outfit', price: 1900, top: '#2f6d4f', accent: '#d8b470', pants: '#2a2e33', style: 'jacket',  icon: '🧥' },
  takim_lacivert:{ name: 'Kasaba Şık Takım',      slot: 'outfit', price: 2800, top: '#24344d', accent: '#ffffff', pants: '#1a2538', style: 'jacket',  icon: '🤵' },
  // Şapkalar (slot: 'hat')
  yok:           { name: 'Şapkasız',              slot: 'hat',    price: 0,    col: '',        icon: '🙂' },
  hasir:         { name: 'Hasır Şapka',           slot: 'hat',    price: 0,    col: '#e6c35c', band: '#b8902e', icon: '👒' },
  kasket:        { name: 'Köy Kasketi',           slot: 'hat',    price: 350,  col: '#5a4a3a', band: '#3a2e24', icon: '🧢' },
  kovboy:        { name: 'Kovboy Şapkası',        slot: 'hat',    price: 750,  col: '#8a5229', band: '#3a2210', icon: '🤠' },
  bere_kirmizi:  { name: 'Kırmızı Örgü Bere',     slot: 'hat',    price: 400,  col: '#c0392b', band: '#922b21', icon: '🧶' },
  basortusu:     { name: 'Çiçekli Yazma / Eşarp', slot: 'hat',    price: 450,  col: '#f2c94c', band: '#e06c88', icon: '🧣' },
  sapka_siyah:   { name: 'Şık Fötr Şapka',        slot: 'hat',    price: 1100, col: '#2b2b2b', band: '#c0392b', icon: '🎩' },
};
function defaultChar() {
  return { gender: 'erkek', body: 'normal', skin: '#f1c27d', hairStyle: 'kisa', hairCol: '#4a2c18', outfit: 'tulum_kirmizi', hat: 'hasir' };
}
function defaultWardrobe() {
  return ['tulum_kirmizi', 'tulum_mavi', 'elbise_yesil', 'yok', 'hasir'];
}

// ================== YARDIMCILAR ==================
function fmt(n) { return Math.round(n).toLocaleString('tr-TR') + ' ₺'; }
function fmtN(n, d = 0) { return Number(n).toLocaleString('tr-TR', { maximumFractionDigits: d, minimumFractionDigits: 0 }); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function rnd(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function itemInfo(key) {
  if (CROPS[key]) return { name: CROPS[key].name, unit: 'kg', price: CROPS[key].price, icon: CROPS[key].icon };
  return PRODUCTS[key];
}
function timeStr(m) {
  const mm = Math.floor(m) % 1440;
  const h = Math.floor(mm / 60), mi = Math.floor(mm % 60 / 10) * 10;
  return String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
}

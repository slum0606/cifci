'use strict';
// ================== ARAYÜZ ==================
const UI = { cur: null, dialogQueue: [] };
const $ = id => document.getElementById(id);

// ---------- Bildirimler ----------
function toast(msg, type) {
  const c = $('toast-container');
  const d = document.createElement('div');
  d.className = 'toast ' + (type || '');
  d.innerHTML = msg;
  c.appendChild(d);
  while (c.children.length > 4) c.removeChild(c.firstChild);
  setTimeout(() => d.classList.add('fade'), 3600);
  setTimeout(() => d.remove(), 4200);
}

// ---------- HUD ----------
function updateHUD() {
  if (!S) return;
  const w = WEATHER[S.weather.now];
  $('hud-date').textContent = `${SEASON_ICON[S.season]} ${SEASONS[S.season]} ${S.day}. gün • Yıl ${S.year}`;
  $('hud-time').textContent = `🕒 ${timeStr(S.time)}`;
  $('hud-weather').textContent = `${w.icon} ${w.name}`;
  $('hud-money').textContent = S.admin ? '∞ ₺ (ADMIN)' : fmt(S.money);
  $('energy-bar').style.width = S.energy + '%';
  $('energy-bar').style.background = S.energy > 50 ? '#5cd65c' : S.energy > 20 ? '#f2c94c' : '#eb5757';
  const sb = $('stamina-bar');
  if (sb) {
    sb.style.width = Math.round(G.stamina) + '%';
    sb.style.background = G.staminaLock ? '#eb5757' : G.stamina < 30 ? '#f2c94c' : '#4da6ff';
  }
  const v = curVehicle();
  const vh = $('vehicle-hud');
  if (v) {
    const m = MACHINES[v.type], imp = v.attached ? getImpl(v.attached) : null;
    const fuelP = v.fuel / m.fuelCap * 100;
    const kmh = Math.round(v.kmh || 0);
    const maxKmh = 45;
    const angle = -90 + clamp(kmh / maxKmh, 0, 1) * 180;
    const gear = v.lowered ? '<span class="gear work">İŞ</span>' : '<span class="gear">D</span>';
    vh.classList.remove('hidden');
    vh.innerHTML = `<div class="dash">
      <div class="speedo">
        <svg viewBox="0 0 80 48" class="speedo-svg">
          <path d="M 8 44 A 32 32 0 0 1 72 44" fill="none" stroke="#3a2312" stroke-width="6" stroke-linecap="round"/>
          <path d="M 8 44 A 32 32 0 0 1 28 15" fill="none" stroke="#5cd65c" stroke-width="4" stroke-linecap="round"/>
          <path d="M 28 15 A 32 32 0 0 1 56 17" fill="none" stroke="#f2c94c" stroke-width="4"/>
          <path d="M 56 17 A 32 32 0 0 1 72 44" fill="none" stroke="#eb5757" stroke-width="4" stroke-linecap="round"/>
          <g transform="translate(40,44) rotate(${angle})">
            <line x1="0" y1="0" x2="0" y2="-26" stroke="#c0392b" stroke-width="2.5" stroke-linecap="round"/>
            <circle cx="0" cy="0" r="3.5" fill="#3a2312"/>
          </g>
        </svg>
        <div class="speedo-val">${kmh} <small>km/s</small> ${gear}</div>
      </div>
      <div class="dash-info">
        <div class="dash-title"><b>${m.name}</b>${v.rented ? ' <span class="muted">(kiralık)</span>' : ''}</div>
        <div class="dash-gauges">
          <div class="bar-row">⛽ <div class="bar"><div style="width:${fuelP}%;background:${fuelP < 15 ? '#eb5757' : '#f2994a'}"></div></div> <span>${fmtN(v.fuel)} L</span></div>
          <div class="bar-row">🔧 <div class="bar"><div style="width:${v.cond}%;background:${v.cond < 30 ? '#eb5757' : v.cond < 60 ? '#f2c94c' : '#5cd65c'}"></div></div> <span>%${Math.round(v.cond)}</span></div>
          ${m.kind === 'harvester' ? (() => { const cg = v.cargo || { kg: 0 }, p = clamp(cg.kg / (m.grainCap || 3500) * 100, 0, 100); return `<div class="bar-row">🌾 <div class="bar"><div style="width:${p}%;background:#f2c94c"></div></div> <span>${fmtN(cg.kg)}/${fmtN(m.grainCap || 3500)} kg</span></div>`; })() : ''}
          ${imp && MACHINES[imp.type].op === 'trailer' ? (() => { const cg = imp.cargo || { kg: 0 }, cap = MACHINES[imp.type].cap || 2500, p = clamp(cg.kg / cap * 100, 0, 100); return `<div class="bar-row">🚛 <div class="bar"><div style="width:${p}%;background:#f2c94c"></div></div> <span>${fmtN(cg.kg)}/${fmtN(cap)} kg${cg.crop ? ' ' + CROPS[cg.crop].icon : ''}</span></div>`; })() : ''}
        </div>
        <div class="dash-meta">
          ${imp ? `<span>🔩 ${MACHINES[imp.type].name} %${Math.round(imp.cond)}${imp.broken ? ' <b class="bad">ARIZALI</b>' : ''}</span>` : `<span class="muted">🔩 ${m.kind === 'harvester' ? 'Başlık yok (Depodan tak)' : 'Ekipman yok (Depodan tak)'}</span>`}
          <span>${v.lowered ? '⬇️ <b class="good">ÇALIŞIYOR</b>' : '⬆️ Yol hızı'}</span>
        </div>
        ${v.stuck ? '<div class="bad">💦 SAPLANDI! Büyük traktörle çek!</div>' : ''}
        ${v.towing ? '<div class="good">⛓️ ZİNCİR TAKILI — İleri sür!</div>' : ''}
        ${v.broken ? `<div class="bad">⚠️ ${v.broken.n}</div>` : ''}
        ${v.hours > v.oilAt ? '<div class="warn">🛢️ Yağ değişimi gecikti!</div>' : ''}
        ${v.fuel < 8 ? `<button class="btn small" onclick="emergencyFuel()">🛢️ Bidonla 20 L (${fmt(P(FUEL_PRICE * 20 * 1.3))})</button>` : ''}
      </div>
    </div>`;
  } else vh.classList.add('hidden');
  // Eylem düğmeleri
  const ab = $('btn-action');
  if (G.prompt) ab.textContent = '🚪';
  else if (v) ab.textContent = v.lowered ? '⬆️' : '⬇️';
  else ab.textContent = (TOOLS.find(t => t.id === S.tool) || {}).icon || '✋';
  const vb = $('btn-vehicle');
  vb.textContent = v ? '🚶' : '🚜';
  vb.classList.toggle('glow', !v && !!G.nearVeh);
  const tbBtn = $('btn-attach');
  const towBtn = $('btn-tow');
  const hornBtn = $('btn-horn');
  const runBtn = $('btn-run');
  if (hornBtn) hornBtn.classList.toggle('hidden', !v);
  if (towBtn) {
    const showTow = !!(v && MACHINES[v.type].kind === 'tractor' && (G.nearStuck || v.towing));
    towBtn.classList.toggle('hidden', !showTow);
    towBtn.classList.toggle('glow', showTow);
  }
  if (runBtn) {
    runBtn.classList.toggle('hidden', !!v);
    runBtn.classList.toggle('active-run', !G.staminaLock && !!(G.run || G.keys['ShiftLeft'] || G.keys['ShiftRight']));
    runBtn.classList.toggle('tired-run', !!G.staminaLock);
  }
  if (tbBtn) {
    const canAtt = !!v;
    tbBtn.classList.toggle('hidden', !canAtt);
    tbBtn.classList.toggle('glow', !!(canAtt && (G.nearImp || v.attached)));
    tbBtn.title = v && v.attached ? 'Ekipmanı/Başlığı Bırak (F)' : 'Ekipmanı/Başlığı Tak (F)';
  }
  const pr = $('prompt');
  if (G.prompt && G.prompt.type === 'unload') { pr.classList.remove('hidden'); pr.textContent = `🌾 Römorku Boşalt (${fmtN(G.prompt.imp.cargo.kg)} kg) — Boşluk / Dokun`; }
  else if (G.prompt) { pr.classList.remove('hidden'); pr.textContent = `🚪 ${G.prompt.b.name} — Gir (✋ / Boşluk)`; }
  else if (v && G.nearStuck && !v.towing) { pr.classList.remove('hidden'); pr.textContent = `⛓️ ${MACHINES[G.nearStuck.type].name} (Saplandı) — Zincir Tak (⛓️ / T)`; }
  else if (v && G.nearImp) { pr.classList.remove('hidden'); pr.textContent = `🔩 ${MACHINES[G.nearImp.type].name} — Tak (🔩 / F)`; }
  else if (!v && G.nearVeh) { pr.classList.remove('hidden'); pr.textContent = `🚜 ${MACHINES[G.nearVeh.type].name} — Bin (🚜 / E)`; }
  else if (!v && G.nearPet) { pr.classList.remove('hidden'); pr.textContent = `${PETS[G.nearPet.type].icon} ${G.nearPet.name} (${G.nearPet.sitting ? 'Oturuyor' : 'Takip ediyor'}) — Dokun / ✋`; }
  else pr.classList.add('hidden');
  updateCropHUD(v);
}
function updateCropHUD(v) {
  const ch = $('crop-hud');
  if (!ch || !S) return;
  let tx, ty;
  if (v) {
    tx = Math.floor(v.x / TILE); ty = Math.floor(v.y / TILE);
  } else {
    const ux = Math.floor(S.player.x / TILE), uy = Math.floor((S.player.y - 3) / TILE);
    const ft = facingTile();
    // Önce bakılan meyve ağacını kontrol et
    const tree = S.trees && S.trees[fkey(ft.x, ft.y)];
    if (tree) {
      const fDef = FRUIT_TREES[tree.t], wet = tree.wet || S.weather.rained;
      const pct = clamp(Math.round(tree.age / fDef.days * 100), 0, 100);
      const mature = tree.age >= fDef.days;
      ch.classList.remove('hidden');
      ch.innerHTML = `<div class="ch-head"><b>${fDef.icon} ${PRODUCTS[tree.t].name} Ağacı</b></div>
        ${mature
          ? `<div class="ch-meta">${tree.fruit >= 1 ? `<span class="good">🧺 Toplanabilir: ${Math.floor(tree.fruit)} kg (✋)</span>` : '<span class="muted">Olgun ağaç</span>'}</div>`
          : `<div class="bar-row">🌳 <div class="bar"><div style="width:${pct}%;background:#5cd65c"></div></div> <b>%${pct}</b></div>`}
        <div class="ch-meta">${wet ? '<span class="good">💧 Sulandı</span>' : '<span class="warn">💧 Su Gerekli (🚿)</span>'}</div>`;
      return;
    }
    const uf = ownedField(ux, uy) ? peekField(ux, uy) : null;
    const ff = ownedField(ft.x, ft.y) ? peekField(ft.x, ft.y) : null;
    if (uf && uf.crop) { tx = ux; ty = uy; }
    else if (ff && ff.crop) { tx = ft.x; ty = ft.y; }
    else if (ownedField(ux, uy)) { tx = ux; ty = uy; }
    else if (ownedField(ft.x, ft.y)) { tx = ft.x; ty = ft.y; }
    else { ch.classList.add('hidden'); return; }
  }
  if (!ownedField(tx, ty)) { ch.classList.add('hidden'); return; }
  const pi = parcelIdx(tx, ty), p = World.parcels[pi];
  const f = peekField(tx, ty);
  const wet = (f && f.wet) || S.weather.rained;
  ch.classList.remove('hidden');
  if (f && f.crop) {
    const cr = f.crop, C = CROPS[cr.t];
    if (cr.dead) {
      ch.innerHTML = `<div class="ch-head"><b>${C.icon} ${C.name}</b> <span class="muted">P${p.no}</span></div>
        <div class="bad">🥀 Kurumuş / Ölü</div><div class="muted">Orakla veya pullukla temizle</div>`;
      return;
    }
    const pct = clamp(Math.round(cr.g / C.days * 100), 0, 100);
    const ready = cr.g >= C.days;
    const waterTxt = ready
      ? '<span class="good">✅ Hasada Hazır!</span>'
      : wet
        ? '<span class="good">💧 Sulandı</span>'
        : cr.dry >= 2
          ? `<span class="bad">💧 Acil Su! (${Math.max(1, 4 - cr.dry)} gün)</span>`
          : '<span class="warn">💧 Su Gerekli</span>';
    ch.innerHTML = `<div class="ch-head"><b>${C.icon} ${C.name}</b> <span class="muted">P${p.no}</span></div>
      <div class="bar-row">🌱 <div class="bar"><div style="width:${pct}%;background:${ready ? '#f2c94c' : '#5cd65c'}"></div></div> <b>%${pct}</b></div>
      <div class="ch-meta">${waterTxt}${cr.fert ? ' • <span class="good">🧪 Gübreli</span>' : ''}${cr.pest ? ' • <span class="bad">🐛 Zararlı!</span>' : ''}${cr.dmg > 0.05 ? ` • <span class="bad">Hasar %${Math.round(cr.dmg * 100)}</span>` : ''}</div>`;
  } else {
    const plowed = f && f.p;
    ch.innerHTML = `<div class="ch-head"><b>${plowed ? '🟫 Sürülmüş Toprak' : '🌿 Tarla'}</b> <span class="muted">P${p.no} • %${p.slope}</span></div>
      <div class="ch-meta">${plowed ? (wet ? '<span class="good">💧 Islak</span>' : 'Ekime hazır') : 'Önce çapa/pullukla sür'}${f && f.fert ? ' • <span class="good">🧪 Gübreli</span>' : ''}</div>`;
  }
}
function emergencyFuel() {
  const v = curVehicle(); if (!v) return;
  const cost = P(FUEL_PRICE * 20 * 1.3);
  if (spend(cost, 'Acil yakıt bidonu')) { v.fuel = Math.min(MACHINES[v.type].fuelCap, v.fuel + 20); toast('🛢️ 20 L mazot geldi.', 'good'); }
}

// ---------- Araç çubuğu ----------
function updateToolbar() {
  const tb = $('toolbar');
  if (!S) { tb.innerHTML = ''; return; }
  const v = curVehicle();
  if (v) {
    const m = MACHINES[v.type], imp = v.attached ? getImpl(v.attached) : null;
    let html = '';
    if (imp && MACHINES[imp.type].op === 'seed') {
      for (const k in CROPS) if (CROPS[k].seeder) html += `<button class="tool ${S.seedSel === k ? 'sel' : ''}" onclick="selectSeed('${k}')">${CROPS[k].icon}<small>${S.seeds[k] || 0}</small></button>`;
    } else if (imp && MACHINES[imp.type].op === 'spray') {
      html = `<div class="tool-info">🧪 Gübre: ${S.sup.gubre} • 🧴 İlaç: ${S.sup.ilac}</div>`;
    } else if (m.kind === 'harvester') {
      if (imp && MACHINES[imp.type].crops) {
        const cNames = MACHINES[imp.type].crops.map(k => CROPS[k].icon + ' ' + CROPS[k].name).join(', ');
        html = `<div class="tool-info">🌾 ${MACHINES[imp.type].name} (${cNames}) • ⬇️ indir ve biç • 🔩 (F) bırak</div>`;
      } else {
        html = `<div class="tool-info">🌾 Başlık takılı değil! Garajdan uygun başlığı çıkarıp 🔩 (F) ile tak</div>`;
      }
    } else if (imp && MACHINES[imp.type].op === 'trailer') {
      const cg = imp.cargo || { kg: 0 };
      html = `<div class="tool-info">🚛 Römork: ${fmtN(cg.kg)}/${fmtN(MACHINES[imp.type].cap)} kg • Biçerdöverin yanına yanaştır, dolunca Garaj/Market önünde boşalt</div>`;
    } else if (imp) html = `<div class="tool-info">⛏️ Toprağı sürmek için ⬇️ indir (yavaş gider) • 🔩 (F) bırak</div>`;
    else html = `<div class="tool-info">Depodaki ekipmana yanaş ve 🔩 (F) ile tak</div>`;
    tb.innerHTML = html; return;
  }
  tb.innerHTML = TOOLS.map((t, i) => {
    let badge = '';
    if (t.id === 'seed') badge = `${CROPS[S.seedSel].icon}${S.seeds[S.seedSel] || 0}`;
    if (t.id === 'water') badge = `${S.can}`;
    if (t.id === 'gubre') badge = S.sup.gubre;
    if (t.id === 'ilac') badge = S.sup.ilac;
    if (t.id === 'sapling') badge = S.saplingSel && (S.saplings[S.saplingSel] || 0) ? `${FRUIT_TREES[S.saplingSel].icon}${S.saplings[S.saplingSel]}` : '';
    if (t.id === 'decor') badge = S.decorSel && S.decorInv[S.decorSel] ? `${DECOR[S.decorSel].icon}${S.decorInv[S.decorSel]}` : '';
    return `<button class="tool ${S.tool === t.id ? 'sel' : ''}" data-tool="${t.id}" title="${t.name} (${i + 1})">${t.icon}<small>${badge}</small></button>`;
  }).join('');
  tb.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => selectTool(b.dataset.tool));
}
function selectTool(id) {
  if (S.tool === id && id === 'seed') { openSeedPicker(); return; }
  if (S.tool === id && id === 'sapling') { openSaplingPicker(); return; }
  if (S.tool === id && id === 'decor') { openDecorPicker(); return; }
  S.tool = id;
  if (id === 'sapling' && !(S.saplingSel && (S.saplings[S.saplingSel] || 0) > 0)) { openSaplingPicker(); }
  if (id === 'decor' && !(S.decorSel && S.decorInv[S.decorSel])) { openDecorPicker(); }
  updateToolbar();
  toast(`${TOOLS.find(t => t.id === id).name} seçildi${id === 'seed' || id === 'decor' || id === 'sapling' ? ' (değiştirmek için tekrar dokun)' : ''}`);
}
function openSaplingPicker() {
  openModal({ title: '🌳 Fidan Seç', tabs: [{ id: 'sp', label: 'Fidanlarım', render: () => {
    const keys = Object.keys(FRUIT_TREES).filter(k => (S.saplings[k] || 0) > 0);
    if (!keys.length) return '<p>Elinde fidan yok. Kasabadaki <b>Fidancı</b>\'dan meyve fidanı alabilirsin.</p>';
    return '<div class="grid">' + keys.map(k => `<div class="card ${S.saplingSel === k ? 'selc' : ''}"><div class="big">${FRUIT_TREES[k].icon}</div><b>${FRUIT_TREES[k].name}</b><div>x${S.saplings[k]}</div><button class="btn" data-act="pickSapling" data-arg="${k}">Seç</button></div>`).join('') + '</div>';
  } }] });
}
function selectSeed(k) { S.seedSel = k; updateToolbar(); }
function openSeedPicker() {
  openModal({ title: '🌱 Tohum Seç', tabs: [{ id: 's', label: 'Tohumlar', render: () => {
    let h = '<div class="grid">';
    for (const k in CROPS) {
      const c = CROPS[k], ok = c.seasons.includes(S.season);
      h += `<div class="card ${S.seedSel === k ? 'selc' : ''}"><div class="big">${c.icon}</div><b>${c.name}</b><div>${S.seeds[k] || 0} karo'luk</div>
        <div class="${ok ? 'good' : 'bad'}">${ok ? 'Bu mevsim ekilir' : 'Mevsimi değil'}</div><button class="btn" data-act="pickSeed" data-arg="${k}">Seç</button></div>`;
    }
    return h + '</div>';
  } }] });
}
function openDecorPicker() {
  openModal({ title: '🎨 Süs Seç', tabs: [{ id: 'd', label: 'Envanter', render: () => {
    const keys = Object.keys(S.decorInv).filter(k => S.decorInv[k] > 0);
    if (!keys.length) return '<p>Envanterinde süs eşyası yok. <b>Market → Süs</b> bölümünden satın al.</p>';
    return '<div class="grid">' + keys.map(k => `<div class="card ${S.decorSel === k ? 'selc' : ''}"><div class="big">${DECOR[k].icon}</div><b>${DECOR[k].name}</b><div>x${S.decorInv[k]}</div><button class="btn" data-act="pickDecor" data-arg="${k}">Seç</button></div>`).join('') + '</div>';
  } }] });
}

// ---------- Modal sistemi ----------
function openModal(def) {
  UI.cur = def; def.tab = def.tab || def.tabs[0].id;
  G.modalOpen = true;
  if (typeof SFX !== 'undefined') SFX.stopEngine();
  $('modal').classList.remove('hidden');
  renderModal();
}
function closeModal() {
  UI.cur = null; UI.draftChar = null; G.modalOpen = false;
  $('modal').classList.add('hidden');
  updateToolbar(); updateHUD();
  if (UI.dialogQueue.length) { const d = UI.dialogQueue.shift(); showDialog(d.title, d.html, d.buttons); }
}
function renderModal() {
  const d = UI.cur; if (!d) return;
  $('modal-title').innerHTML = d.title;
  $('modal-tabs').innerHTML = d.tabs.length > 1 ? d.tabs.map(t => `<button class="tab ${t.id === d.tab ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>`).join('') : '';
  const tab = d.tabs.find(t => t.id === d.tab) || d.tabs[0];
  const scroll = $('modal-body').scrollTop;
  $('modal-body').innerHTML = tab.render();
  $('modal-body').scrollTop = scroll;
  if (tab.after) tab.after();
  $('modal-tabs').querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { d.tab = b.dataset.tab; $('modal-body').scrollTop = 0; renderModal(); });
  $('modal-money').textContent = S ? (S.admin ? '∞ ₺ (ADMIN)' : fmt(S.money)) : '';
}
function showDialog(title, html, buttons) {
  if (UI.cur && UI.cur.dialog) { UI.dialogQueue.push({ title, html, buttons }); return; }
  const btns = buttons || [{ label: 'Tamam', fn: () => { } }];
  UI._dlgBtns = btns;
  openModal({ title, dialog: true, tabs: [{ id: 'd', label: '', render: () => html + `<div class="dlg-btns">${btns.map((b, i) => `<button class="btn ${i === 0 ? 'primary' : ''}" data-act="dlg" data-arg="${i}">${b.label}</button>`).join('')}</div>` }] });
}
function showReport(lines) {
  const html = `<div class="report">${lines.map(l => `<div class="rline">${l}</div>`).join('')}</div>
    <p class="muted">Net değer: <b>${fmt(netWorth())}</b> • Nakit: ${fmt(S.money)}</p>`;
  showDialog(`🌅 Günaydın! ${SEASONS[S.season]} ${S.day}. gün, Yıl ${S.year}`, html, [{ label: '☀️ Güne Başla', fn: () => { } }]);
}

// ---------- Eylemler (data-act) ----------
const ACT = {
  dlg: (i) => { const b = UI._dlgBtns[+i]; closeModal(); if (b && b.fn) b.fn(); },
  pickSeed: (k) => { S.seedSel = k; S.tool = 'seed'; closeModal(); },
  pickSapling: (k) => { S.saplingSel = k; S.tool = 'sapling'; closeModal(); toast('Boş yeşil alana bakıp ✋ ile fidanı dik!'); },
  pickDecor: (k) => { S.decorSel = k; S.tool = 'decor'; closeModal(); toast('Yerleştirmek için bak ve ✋ düğmesine bas.'); },
  sleep: () => { closeModal(); sleep(); },
  save: () => saveGame(),
  // Market
  sell: (arg) => {
    const [k, frac] = arg.split('|'); const q = frac === 'all' ? S.inv[k] : Math.floor(S.inv[k] / 2 * 10) / 10;
    if (q <= 0) return; const val = q * sellPrice(k, UI.town || 1);
    S.inv[k] -= q; if (S.inv[k] < 0.05) S.inv[k] = 0; earn(val, `${TOWN_NAMES[UI.town || 1]}: ${itemInfo(k).name} satışı (${fmtN(q, 1)} ${itemInfo(k).unit})`); toast(`💰 +${fmt(val)}`, 'good');
  },
  sellAll: () => {
    let tot = 0; for (const k in S.inv) if (S.inv[k] > 0 && k !== 'saman') { tot += S.inv[k] * sellPrice(k, UI.town || 1); S.inv[k] = 0; }
    if (tot > 0) { earn(tot, `${TOWN_NAMES[UI.town || 1]}: Toplu ürün satışı`); toast(`💰 Tüm ürünler satıldı: +${fmt(tot)}`, 'good'); }
  },
  buySeed: (arg) => { const [k, n] = arg.split('|'); const tiles = 10 * +n; const cost = PT(CROPS[k].seed * tiles, 'tohum'); if (spend(cost, `${CROPS[k].name} tohumu ${n} dekar`)) { S.seeds[k] += tiles; toast(`🌱 ${tiles} karo'luk ${CROPS[k].name} tohumu alındı.`, 'good'); } },
  buySup: (arg) => { const [k, n] = arg.split('|'); const s = SUPPLIES[k]; const q = s.pack * +n; const cost = PT(s.price * q, 'malzeme'); if (spend(cost, `${s.name} ${q} ${s.unit}`)) { S.sup[k] += q; toast(`${s.icon} ${q} ${s.unit} ${s.name} alındı.`, 'good'); } },
  buyDecor: (k) => { if (spend(PT(DECOR[k].price, 'malzeme'), DECOR[k].name)) { S.decorInv[k] = (S.decorInv[k] || 0) + 1; S.decorSel = k; toast(`${DECOR[k].icon} ${DECOR[k].name} alındı. 🎨 aracıyla yerleştir.`, 'good'); } },
  buyPetItem: (k) => {
    const it = PET_ITEMS[k]; if (!it) return;
    if (spend(P(it.price), it.name)) {
      S.petInv[k] = (S.petInv[k] || 0) + it.pack;
      toast(`${it.icon} ${it.pack} ${it.unit} ${it.name} alındı!`, 'good');
    }
  },
  adoptPet: (k) => {
    const P0 = PETS[k]; if (!P0) return;
    if (S.pets.length >= 6) return toast('En fazla 6 evcil hayvan sahiplenebilirsin.', 'warn');
    if (spend(P(P0.price), P0.name + ' sahiplenme')) {
      const pt = makePet(S, k, S.player.x + 14, S.player.y + 8, P0.defName);
      pt.sitting = false;
      S.pets.push(pt);
      if (typeof SFX !== 'undefined') SFX.pet(k, 0.95);
      toast(`${P0.icon} ${pt.name} artık seninle! Peşinden geliyor.`, 'good');
    }
  },
  petSit: (id) => {
    const pt = S.pets.find(x => x.id === +id); if (!pt) return;
    pt.sitting = !pt.sitting; pt.moving = false;
    pt.bubble = pt.sitting ? '🪑' : '🐾'; pt.bubbleT = 2.2;
    if (typeof SFX !== 'undefined') SFX.pet(pt.type, 0.9);
    toast(pt.sitting ? `${PETS[pt.type].icon} ${pt.name} oturdu, seni burada bekleyecek.` : `${PETS[pt.type].icon} ${pt.name} ayağa kalktı, peşinden geliyor!`, 'good');
  },
  petFeed: (id) => {
    const pt = S.pets.find(x => x.id === +id); if (!pt) return;
    if ((S.petInv.mama || 0) < 1) return toast('Maman yok! Market → Evcil Hayvan bölümünden mama al.', 'bad');
    S.petInv.mama--;
    pt.hunger = Math.min(100, pt.hunger + 50); pt.happy = Math.min(100, pt.happy + 10);
    pt.bubble = '🍖'; pt.bubbleT = 2.5;
    if (typeof SFX !== 'undefined') SFX.pet(pt.type, 0.95);
    toast(`🍖 ${pt.name} mamasını afiyetle yedi!`, 'good');
  },
  petWater: (id) => {
    const pt = S.pets.find(x => x.id === +id); if (!pt) return;
    pt.thirst = 100; pt.happy = Math.min(100, pt.happy + 5);
    pt.bubble = '💧'; pt.bubbleT = 2.2;
    if (typeof SFX !== 'undefined') SFX.pet(pt.type, 0.85);
    toast(`💧 ${pt.name} suyunu içti!`, 'good');
  },
  petPlay: (id) => {
    const pt = S.pets.find(x => x.id === +id); if (!pt) return;
    if ((S.petInv.oyuncak || 0) < 1) return toast('Oyuncağın yok! Market → Evcil Hayvan bölümünden top/yumak al.', 'bad');
    pt.happy = Math.min(100, pt.happy + 35); pt.hunger = Math.max(0, pt.hunger - 5); pt.thirst = Math.max(0, pt.thirst - 6);
    pt.bubble = '🎾'; pt.bubbleT = 2.8;
    if (typeof SFX !== 'undefined') SFX.pet(pt.type, 1.0);
    toast(`🎾 ${pt.name} oyuncakla oynayıp çok sevindi!`, 'good');
  },
  petPet: (id) => {
    const pt = S.pets.find(x => x.id === +id); if (!pt) return;
    pt.happy = Math.min(100, pt.happy + 12);
    pt.bubble = '❤️'; pt.bubbleT = 2.5;
    if (typeof SFX !== 'undefined') SFX.pet(pt.type, 0.9);
    toast(`❤️ ${pt.name} çok mutlu oldu!`, 'good');
  },
  renamePet: (id) => {
    const pt = S.pets.find(x => x.id === +id); if (!pt) return;
    showDialog(`✏️ İsim Değiştir (${PETS[pt.type].icon})`,
      `<p>Yeni isim girin:</p><input id="pet-name-inp" type="text" maxlength="16" value="${pt.name.replace(/"/g, '&quot;')}">`,
      [{ label: '✅ Kaydet', fn: () => {
        const el = $('pet-name-inp'), nm = (el ? el.value : '').trim().slice(0, 16);
        if (nm) { pt.name = nm; toast(`✏️ Yeni isim: ${pt.name}`, 'good'); }
        openPetMenu(pt);
      } }, { label: 'Vazgeç', fn: () => openPetMenu(pt) }]);
  },
  // Hayvan
  buyAnimal: (k) => {
    const A = ANIMALS[k];
    if (A.building === 'kumes' && S.animals.filter(a => a.type === 'tavuk').length >= S.kumesCap) return toast('Kümes dolu! Kümesi genişlet.', 'bad');
    if (A.building === 'ahir' && ahirUsed() + A.space > S.ahirCap) return toast('Ahırda yer yok! Ahırı genişlet.', 'bad');
    const price = Math.round(A.price * S.animalMult[k] * S.infl);
    if (spend(price, `${A.name} alımı`)) { const a = makeAnimal(S, k); S.animals.push(a); if (typeof SFX !== 'undefined') SFX.animal(k, 0.9); toast(`${A.icon} ${a.name} adlı ${A.name.toLowerCase()} çiftliğe geldi!`, 'good'); }
  },
  sellAnimal: (id) => { const a = S.animals.find(x => x.id === +id); if (!a) return; const val = animalValue(a); S.animals = S.animals.filter(x => x !== a); earn(val, `${ANIMALS[a.type].name} satışı (${a.name})`); toast(`💰 ${a.name} satıldı: +${fmt(val)}`, 'good'); },
  feed: (b) => feedAnimals(b),
  water: (b) => { const list = S.animals.filter(a => ANIMALS[a.type].building === b); list.forEach(a => a.watered = true); useEnergy(1); toast('💧 Hayvanlara su verildi.', 'good'); },
  collect: (b) => {
    const p = S.pending[b]; let txt = [];
    for (const k in p) { const q = k === 'yumurta' ? Math.floor(p[k]) : Math.round(p[k] * 10) / 10; if (q > 0) { S.inv[k] += q; p[k] -= q; txt.push(`${PRODUCTS[k].icon} ${fmtN(q, 1)} ${PRODUCTS[k].unit}`); } }
    toast(txt.length ? 'Toplandı: ' + txt.join(', ') : 'Toplanacak ürün yok.', txt.length ? 'good' : '');
  },
  petAll: (b) => { const list = S.animals.filter(a => ANIMALS[a.type].building === b && !a.petted); if (!list.length) return toast('Hepsi zaten sevildi.'); if (S.energy < list.length) return toast('Yeterli enerjin yok.', 'bad'); list.forEach(a => { a.petted = true; a.happy = Math.min(100, a.happy + 3); }); useEnergy(list.length); if (typeof SFX !== 'undefined') SFX.animal(list[0].type, 0.85); toast(`🤗 ${list.length} hayvan sevildi.`, 'good'); },
  vet: (b) => { const list = S.animals.filter(a => ANIMALS[a.type].building === b && a.sick); if (!list.length) return toast('Hasta hayvan yok.'); const cost = P(1500) * list.length; if (spend(cost, 'Veteriner')) { list.forEach(a => { a.sick = false; a.health = Math.min(100, a.health + 20); }); toast(`🩺 ${list.length} hayvan tedavi edildi.`, 'good'); } },
  expand: (b) => { const cost = P(b === 'ahir' ? 120000 : 25000); if (spend(cost, (b === 'ahir' ? 'Ahır' : 'Kümes') + ' genişletme')) { if (b === 'ahir') S.ahirCap += 6; else S.kumesCap += 8; toast('🔨 Kapasite artırıldı!', 'good'); } },
  renameAnimal: (id) => {
    const a = S.animals.find(x => x.id === +id); if (!a) return;
    const bld = ANIMALS[a.type].building;
    showDialog(`✏️ İsim Değiştir (${ANIMALS[a.type].icon} ${ANIMALS[a.type].name})`,
      `<p>Yeni isim girin (en fazla 16 karakter):</p><input id="anim-name-inp" type="text" maxlength="16" value="${a.name.replace(/"/g, '&quot;')}">`,
      [{ label: '✅ Kaydet', fn: () => {
        const el = $('anim-name-inp');
        const nm = (el ? el.value : '').trim().slice(0, 16);
        if (nm) { a.name = nm; toast(`✏️ Yeni isim: ${a.name}`, 'good'); }
        animalMenu(bld);
      } }, { label: 'Vazgeç', fn: () => animalMenu(bld) }]);
  },
  autoWater: (b) => { const cost = P(b === 'ahir' ? 35000 : 12000); if (spend(cost, 'Otomatik suluk')) { S.autoWater[b] = true; S.animals.forEach(a => { if (ANIMALS[a.type].building === b) a.watered = true; }); toast('🚰 Otomatik suluk kuruldu! Artık her gün su veriliyor.', 'good'); } },
  // Banka
  deposit: (arg) => { const amt = arg === 'all' ? S.money : arg === 'inp' ? readAmt() : +arg; if (amt <= 0) return; if (amt > S.money) return toast('Yeterli nakit yok.', 'bad'); S.money -= amt; S.bank.deposit += amt; logTx(-amt, 'Mevduata yatırıldı'); toast(`🏦 ${fmt(amt)} yatırıldı.`, 'good'); },
  withdraw: (arg) => { const amt = arg === 'all' ? Math.floor(S.bank.deposit) : arg === 'inp' ? readAmt() : +arg; if (amt <= 0) return; if (amt > S.bank.deposit + 0.5) return toast('Hesapta yeterli para yok.', 'bad'); S.bank.deposit = Math.max(0, S.bank.deposit - amt); S.money += amt; logTx(amt, 'Mevduattan çekildi'); toast(`🏦 ${fmt(amt)} çekildi.`, 'good'); },
  loan: (type) => {
    const amt = readAmt(); const lim = loanLimit(type); const L = BANK.loans[type];
    if (amt < 1000) return toast('En az 1.000 ₺ girin.', 'warn');
    if (amt > lim) return toast(`Limit aşıldı! Kullanılabilir limit: ${fmt(lim)}`, 'bad');
    S.bank.loans.push({ id: S.nextId++, type, name: L.name, principal: amt, bal: amt, rate: L.rate, due: dayAbs() + L.term, taken: dayAbs() });
    S.money += amt; logTx(amt, L.name + ' kullanıldı'); toast(`💳 ${fmt(amt)} kredi hesabına yattı. Vade: ${L.term} gün.`, 'good');
  },
  repay: (id) => { const L = S.bank.loans.find(l => l.id === +id); if (!L) return; const amt = Math.min(S.money, L.bal); if (amt <= 0) return toast('Nakit yok.', 'bad'); L.bal -= amt; S.money -= amt; logTx(-amt, L.name + ' ödemesi'); if (L.bal < 1) { S.bank.loans = S.bank.loans.filter(l => l !== L); toast('✅ Kredi kapatıldı!', 'good'); } else toast(`Kısmi ödeme: ${fmt(amt)}`); },
  insure: () => { const cost = insuranceCost(); if (cost <= 0) return; if (spend(cost, 'TARSİM poliçesi')) { S.insuranceUntil = dayAbs() + DAYS_PER_YEAR; toast('🛡️ Ekinlerin 1 yıl boyunca sigortalı.', 'good'); } },
  // Tapu
  buyLand: (i) => { const p = World.parcels[+i]; const cost = Math.round(landValue(p) * 1.04); if (spend(cost, `Parsel ${p.no} alımı (tapu harcı dahil)`)) { S.owned[+i] = true; toast(`📜 Parsel ${p.no} artık senin! (${fmtN(parcelArea(p))} dekar, %${p.slope} eğim)`, 'good'); } },
  sellLand: (i) => {
    const p = World.parcels[+i]; const val = Math.round(landValue(p) * 0.96);
    showDialog('📜 Arazi Satışı', `<p>Parsel ${p.no}'yi <b>${fmt(val)}</b> karşılığında satmak istiyor musun?</p><p class="warn">Üzerindeki ekinler ve süsler gider!</p>`,
      [{ label: '✅ Sat', fn: () => { S.owned[+i] = false; clearParcelFields(+i); earn(val, `Parsel ${p.no} satışı`); toast(`Parsel ${p.no} satıldı: +${fmt(val)}`, 'good'); } }, { label: 'Vazgeç', fn: () => { } }]);
  },
  // Tamirhane
  repair: (id) => { const o = findMachine(+id); if (!o || !o.broken) return; if (spend(P(o.broken.c), 'Onarım: ' + o.broken.n)) { toast(`🔧 ${o.broken.n} onarıldı.`, 'good'); o.broken = null; } },
  service: (id) => { const o = findMachine(+id); if (!o) return; const c = serviceCost(o); if (c <= 0) return toast('Makine zaten bakımlı.'); if (spend(c, 'Periyodik bakım: ' + MACHINES[o.type].name)) { o.cond = 100; toast('🛠️ Bakım yapıldı, durum %100.', 'good'); } },
  oil: (id) => { const o = findMachine(+id); if (!o) return; if (spend(P(4500), 'Yağ değişimi')) { o.oilAt = o.hours + 100; toast('🛢️ Motor yağı ve filtreler değişti.', 'good'); } },
  buyPart: (k) => {
    const sp = SPARE_PARTS[k]; if (!sp) return;
    if (spend(PT(sp.price, 'makine'), 'Yedek parça: ' + sp.name)) {
      S.parts[k] = (S.parts[k] || 0) + 1;
      toast(`${sp.icon} ${sp.name} alındı (Stok: ${S.parts[k]}).`, 'good');
    }
  },
  useKit: (id) => {
    const o = findMachine(+id); if (!o) return;
    if ((S.parts.tamir_kiti || 0) < 1) return toast('Tamir takımın yok. Tamirhaneden al.', 'bad');
    S.parts.tamir_kiti--;
    o.broken = null;
    o.cond = Math.min(100, o.cond + 25);
    toast(`🧰 ${MACHINES[o.type].name} kendin onardın! Durum: %${Math.round(o.cond)}`, 'good');
  },
  useOilPart: (id) => {
    const o = findMachine(+id); if (!o) return;
    if ((S.parts.yag_filtre || 0) < 1) return toast('Yağ & filtre setin yok.', 'bad');
    S.parts.yag_filtre--;
    o.oilAt = o.hours + 100;
    toast(`🛢️ ${MACHINES[o.type].name} yağını kendin değiştirdin!`, 'good');
  },
  paintTractor: (arg) => {
    const [vid, pid] = arg.split('|');
    const v = S.vehicles.find(x => x.id === +vid);
    const pt = TRACTOR_PAINTS.find(p => p.id === pid);
    if (!v || !pt) return;
    if ((v.paint || MACHINES[v.type].color) === pt.col) return toast('Traktör zaten bu renkte.');
    if (spend(P(pt.price), `Traktör boya: ${pt.name}`)) {
      v.paint = pt.col;
      toast(`🎨 Traktör ${pt.name} rengine boyandı!`, 'good');
    }
  },
  wheelTractor: (arg) => {
    const [vid, wid] = arg.split('|');
    const v = S.vehicles.find(x => x.id === +vid);
    const w = TRACTOR_WHEELS[wid];
    if (!v || !w) return;
    if ((v.wheels || 'standart') === wid) return toast('Bu tekerlek zaten takılı.');
    if (w.price === 0 || spend(P(w.price), `Tekerlek: ${w.name}`)) {
      v.wheels = wid;
      toast(`🛞 ${w.name} takıldı!`, 'good');
    }
  },
  buyMachine: (k) => {
    const m = MACHINES[k]; if (!spend(PT(m.price, 'makine'), m.name + ' alımı')) return;
    if (m.kind === 'implement') {
      const sp = freeDepotSpot();
      S.implements.push({ id: S.nextId++, type: k, cond: 100, broken: null, x: sp.x, y: sp.y, dir: 'up', stored: true });
    } else {
      const spot = freeParking();
      S.vehicles.push({ id: S.nextId++, type: k, x: spot.x, y: spot.y, dir: 'right', fuel: m.fuelCap * 0.5, cond: 100, hours: 0, oilAt: 100, broken: null, attached: null, lowered: false, kmh: 0, stored: true });
    }
    toast(`🎉 ${m.name} satın alındı ve Garajına eklendi! Garaja girip dışarı çıkarabilirsin.`, 'good');
  },
  shopCat: (cat) => { UI.shopCat = cat; },
  sellMachine: (id) => {
    const o = findMachine(+id); if (!o) return;
    if (S.inVehicle === o.id) return toast('Kullandığın aracı satamazsın.', 'bad');
    const val = Math.max(0, machineValue(o));
    S.vehicles = S.vehicles.filter(v => v !== o); S.implements = S.implements.filter(v => v !== o);
    S.vehicles.forEach(v => { if (v.attached === o.id) v.attached = null; });
    earn(val, MACHINES[o.type].name + ' satışı'); toast(`💰 ${MACHINES[o.type].name} satıldı: +${fmt(val)}`, 'good');
  },
  buyFuel: (arg) => { const room = S.fuelTankMax - S.fuelTank; const q = arg === 'fill' ? Math.floor(room) : Math.min(+arg, room); if (q <= 0) return toast('Depo dolu.'); if (spend(PT(FUEL_PRICE * q, 'mazot'), `Mazot ${q} L`)) { S.fuelTank += q; toast(`⛽ Çiftlik deposuna ${q} L mazot.`, 'good'); } },
  fillVeh: (arg) => {
    const [vid, mode] = arg.split('|');
    const v = S.vehicles.find(x => x.id === +vid); if (!v) return;
    const cap = MACHINES[v.type].fuelCap, need = cap - v.fuel;
    const q = mode === 'fill' ? need : Math.min(+mode, need);
    if (q < 0.5) return toast('Araç deposu zaten dolu.');
    const cost = PT(FUEL_PRICE * q, 'mazot');
    if (spend(cost, `${MACHINES[v.type].name} yakıt (${fmtN(q, 1)} L)`)) {
      v.fuel = Math.min(cap, v.fuel + q);
      toast(`⛽ ${MACHINES[v.type].name} deposuna ${fmtN(q, 1)} L mazot doldu.`, 'good');
    }
  },
  rentMachine: (arg) => {
    const [k, daysStr] = arg.split('|'), n = +daysStr, m = MACHINES[k];
    if (!m) return;
    const daily = rentDailyPrice(k);
    const total = n >= 7 ? Math.round(daily * n * 0.8) : daily * n;
    if (!spend(total, `${m.name} kiralama (${n} gün)`)) return;
    const spot = freeParking();
    S.vehicles.push({ id: S.nextId++, type: k, rented: true, rentUntil: dayAbs() + n - 1, x: spot.x, y: spot.y, dir: 'right', fuel: m.fuelCap, cond: 95, hours: 300, oilAt: 400, broken: null, attached: null, lowered: false, kmh: 0, stored: true });
    toast(`🚜 ${m.name} ${n} günlüğüne kiralandı ve Garajına eklendi!`, 'good');
  },
  garVehCat: (c) => { UI.garVehCat = c; },
  garImpCat: (c) => { UI.garImpCat = c; },
  // Garaj
  toggleStoreVeh: (vid) => {
    const v = S.vehicles.find(x => x.id === +vid); if (!v) return;
    if (S.inVehicle === v.id) return toast('İçinde olduğun aracı garaja kaldıramazsın.', 'warn');
    if (v.stored) {
      const sp = freeParking();
      v.x = sp.x; v.y = sp.y; v.dir = 'right'; v.stored = false; v.lowered = false;
      toast(`🚜 ${MACHINES[v.type].name} garajdan dışarı çıkarıldı!`, 'good');
    } else {
      v.stored = true; v.lowered = false; v.kmh = 0;
      toast(`🏚️ ${MACHINES[v.type].name} garaja kaldırıldı.`);
    }
  },
  toggleStoreImp: (iid) => {
    const imp = S.implements.find(x => x.id === +iid); if (!imp) return;
    if (imp.stored) {
      const sp = freeDepotSpot();
      imp.x = sp.x; imp.y = sp.y; imp.dir = 'up'; imp.stored = false;
      toast(`🔩 ${MACHINES[imp.type].name} garajdan dışarı çıkarıldı!`, 'good');
    } else {
      S.vehicles.forEach(v => { if (v.attached === imp.id) { v.attached = null; v.lowered = false; } });
      imp.stored = true;
      toast(`🏚️ ${MACHINES[imp.type].name} garaja kaldırıldı.`);
    }
  },
  attach: (arg) => {
    const [vid, iid] = arg.split('|').map(Number);
    const v = S.vehicles.find(x => x.id === vid), imp = getImpl(iid);
    if (!v || !imp) return;
    const needHp = MACHINES[imp.type].minHp || 60, haveHp = MACHINES[v.type].hp || 65;
    if (haveHp < needHp) return toast(`⚠️ ${MACHINES[imp.type].name} için en az ${needHp} HP traktör gerekli!`, 'bad');
    S.vehicles.forEach(x => { if (x.attached === iid) x.attached = null; });
    imp.stored = false; v.attached = iid; v.lowered = false; toast(`🔩 ${MACHINES[imp.type].name} takıldı.`, 'good');
  },
  detach: (vid) => {
    const v = S.vehicles.find(x => x.id === +vid);
    const imp = v.attached ? getImpl(v.attached) : null;
    if (imp) { const sp = freeDepotSpot(); imp.x = sp.x; imp.y = sp.y; imp.dir = 'up'; imp.stored = true; }
    v.attached = null; v.lowered = false; toast('Ekipman sökülüp garaja kaldırıldı.');
  },
  refuel: (vid) => { const v = S.vehicles.find(x => x.id === +vid); const need = MACHINES[v.type].fuelCap - v.fuel; const q = Math.min(need, S.fuelTank); if (q <= 0.5) return toast(S.fuelTank <= 0 ? 'Çiftlik deposu boş! Tamirhaneden mazot al.' : 'Depo zaten dolu.', 'warn'); v.fuel += q; S.fuelTank -= q; toast(`⛽ ${fmtN(q)} L dolduruldu.`, 'good'); },
  bringVeh: (vid) => { const v = S.vehicles.find(x => x.id === +vid); if (S.inVehicle === v.id) return; const cost = P(2500); if (spend(cost, 'Çekici hizmeti')) { const s = freeParking(); v.x = s.x; v.y = s.y; v.lowered = false; toast('🚛 Araç çekiciyle garaj önüne getirildi.', 'good'); } },
  // Menü
  drink: (arg) => {
    const [name, price, en] = arg.split('|');
    if (S.energy >= 100) return toast('Enerjin zaten tam!');
    if (spend(P(+price), 'Kahvehane: ' + name)) {
      S.energy = Math.min(100, S.energy + (+en));
      toast(`☕ ${name} içtin (+${en} enerji). Afiyet olsun!`, 'good');
    }
  },
  setChar: (arg) => {
    const [field, val] = arg.split('|');
    const ch = UI.draftChar || (S && S.char);
    if (!ch) return;
    ch[field] = val;
    if (field === 'gender' && UI.draftChar) {
      if (val === 'kadin' && ch.hairStyle === 'kisa') ch.hairStyle = 'uzun';
      if (val === 'erkek' && ch.hairStyle === 'uzun') ch.hairStyle = 'kisa';
    }
  },
  rotChar: () => {
    const dirs = ['down', 'right', 'up', 'left'];
    UI.prevDir = dirs[(dirs.indexOf(UI.prevDir || 'down') + 1) % 4];
  },
  finishChar: () => {
    const chosen = Object.assign(defaultChar(), UI.draftChar || {});
    UI.draftChar = null;
    closeModal();
    startGame(false, chosen);
  },
  buyCloth: (k) => {
    const c = CLOTHES[k]; if (!c) return;
    if (S.wardrobe.includes(k)) return toast('Bu kıyafet zaten dolabında var.');
    if (spend(PT(c.price, 'giyim'), 'Giyim: ' + c.name)) {
      S.wardrobe.push(k);
      toast(`🛍️ ${c.name} alındı ve evindeki dolaba koyuldu!`, 'good');
    }
  },
  muhtarAid: (tw) => {
    const t = +tw, today = dayAbs();
    const last = (S.muhtarGiftDay && S.muhtarGiftDay[t]) || -10;
    if (today - last < 7) return toast(`Bu hafta desteği zaten aldın (${7 - (today - last)} gün sonra tekrar uğra).`, 'warn');
    S.muhtarGiftDay[t] = today;
    const cash = P(2500);
    earn(cash, `${TOWN_NAMES[t]} Muhtarlık desteği`);
    S.seeds.bugday = (S.seeds.bugday || 0) + 15;
    toast(`🏛️ ${TOWN_NAMES[t]} Muhtarı destek verdi: +${fmt(cash)} ve +15 karo buğday tohumu!`, 'good');
  },
  buyHouse: (tier) => {
    const h = HOUSES[tier]; if (!h) return;
    if (S.house.tier === tier) return toast('Zaten bu evde yaşıyorsun.');
    const curPrice = (HOUSES[S.house.tier] || HOUSES.kulube).price;
    const cost = Math.max(0, P(h.price - curPrice * 0.5));
    if (spend(cost, 'Ev yükseltme: ' + h.name)) {
      S.house.tier = tier; S.house.cond = 100;
      toast(`🏡 Tebrikler! Yeni evin: ${h.name}`, 'good');
    }
  },
  buyHouseLot: (id) => {
    const hl = HOUSE_LOTS.find(x => x.id === id); if (!hl) return;
    if (S.ownedHouses.includes(id)) { ACT.setActiveHome(id); return; }
    const cost = P(hl.price);
    if (spend(cost, 'Ev alımı: ' + hl.name)) {
      S.ownedHouses.push(id);
      S.activeHome = id;
      S.house.tier = hl.tier;
      S.house.paint = hl.paint;
      S.house.roofPaint = hl.roof;
      S.house.cond = 100;
      toast(`🏡 ${hl.name} satın alındı! Artık asıl evin burası — sabahları burada uyanacaksın.`, 'good');
    }
  },
  setActiveHome: (id) => {
    const hl = HOUSE_LOTS.find(x => x.id === id); if (!hl || !S.ownedHouses.includes(id)) return;
    S.activeHome = id;
    S.house.tier = hl.tier;
    S.house.paint = hl.paint;
    S.house.roofPaint = hl.roof;
    toast(`🏡 Asıl evin değiştirildi: ${hl.name}`, 'good');
  },
  buyHouseMat: (k) => {
    const m = HOUSE_MATS[k]; if (!m) return;
    if (spend(PT(m.price, 'malzeme'), m.name)) {
      S.houseMats[k] = (S.houseMats[k] || 0) + 1;
      toast(`${m.icon} ${m.name} alındı! Evinin içinden kullanabilirsin.`, 'good');
    }
  },
  repairHouse: () => {
    if ((S.houseMats.tamir_malzeme || 0) < 1) return toast('Tamir setin yok! Emlakçıdan al.', 'bad');
    if (S.house.cond >= 99.5) return toast('Evin zaten yepyeni!');
    S.houseMats.tamir_malzeme--;
    S.house.cond = Math.min(100, S.house.cond + 35);
    toast(`🧱 Evin yenilendi! Durum: %${Math.round(S.house.cond)}`, 'good');
  },
  paintHouseWall: (col) => {
    if ((S.houseMats.boya_kutusu || 0) < 1) return toast('Dış cephe boyan yok! Emlakçıdan al.', 'bad');
    S.houseMats.boya_kutusu--;
    S.house.paint = col;
    S.house.cond = Math.min(100, S.house.cond + 10);
    toast('🎨 Evin duvarları boyandı!', 'good');
  },
  paintHouseRoof: (col) => {
    if ((S.houseMats.cati_boya || 0) < 1) return toast('Çatı boyan yok! Emlakçıdan al.', 'bad');
    S.houseMats.cati_boya--;
    S.house.roofPaint = col;
    S.house.cond = Math.min(100, S.house.cond + 15);
    toast('🏠 Çatı boyandı ve yalıtıldı!', 'good');
  },
  wearCloth: (k) => {
    const c = CLOTHES[k]; if (!c || !S.wardrobe.includes(k)) return;
    S.char[c.slot] = k;
    toast(`👗 ${c.name} giyildi!`, 'good');
  },
  setFarmName: () => {
    const el = $('farm-sign-inp');
    const txt = (el ? el.value : '').trim().slice(0, 22);
    S.farmName = txt || 'ÇİFTLİK EVİ';
    saveGame(true);
    toast(`🪧 Ev tabelası güncellendi: ${S.farmName}`, 'good');
  },
  newGame: () => showDialog('⚠️ Yeni Oyun', '<p>Mevcut kayıt silinecek. Emin misin?</p>', [{ label: 'Evet, yeni oyun', fn: () => { localStorage.removeItem(SAVE_KEY); openCharCreator(); } }, { label: 'Vazgeç', fn: () => { } }]),
  openBank: () => { closeModal(); openBuilding('banka'); },
  toggleAdmin: () => {
    S.admin = !S.admin;
    if (!S.admin) S.timeScale = 1;
    toast(S.admin ? '🛡️ Admin Modu AÇILDI! Para artık sınırsız (∞ ₺).' : '🛡️ Admin Modu kapatıldı.', S.admin ? 'good' : '');
  },
  setTimeScale: (val) => {
    S.timeScale = +val;
    toast(`⏱️ Zaman hızı: ${S.timeScale}x`, 'good');
  },
  unloadImp: (iid) => {
    const imp = S.implements.find(x => x.id === +iid);
    if (imp) unloadTrailer(imp);
  },
  adminEnergy: () => { S.energy = 100; G.stamina = 100; G.staminaLock = false; toast('⚡ Enerji ve koşma fullendi.', 'good'); },
  buySapling: (arg) => {
    const [k, n] = arg.split('|'), ft = FRUIT_TREES[k]; if (!ft) return;
    const cost = PT(ft.price * (+n), 'tohum');
    if (spend(cost, `${ft.name} x${n}`)) {
      S.saplings[k] = (S.saplings[k] || 0) + (+n);
      S.saplingSel = k;
      toast(`🌳 ${n} adet ${ft.name} alındı! 🌳 aracıyla boş yerlere dik.`, 'good');
    }
  },
  sellManav: (k) => {
    const have = S.inv[k] || 0;
    const used = (S.manavUsed && S.manavUsed[k]) || 0;
    const left = Math.max(0, 20 - used);
    if (left <= 0) return toast('Manavın bu meyve için günlük alım kotası doldu! Yarın gel veya Toptancı\'ya sat.', 'warn');
    const q = Math.min(have, left);
    if (q <= 0.05) return toast('Elinde bu meyveden yok.');
    const val = q * sellPrice(k, UI.town || 1) * 1.28;
    S.inv[k] -= q; if (S.inv[k] < 0.05) S.inv[k] = 0;
    S.manavUsed[k] = used + q;
    earn(val, `Manav satışı: ${PRODUCTS[k].name} (${fmtN(q, 1)} kg)`);
    toast(`🍎 Manava ${fmtN(q, 1)} kg satıldı: +${fmt(val)}`, 'good');
  },
  sellToptanci: (k) => {
    const q = S.inv[k] || 0; if (q <= 0.05) return;
    const val = q * sellPrice(k, UI.town || 2) * 0.82;
    S.inv[k] = 0;
    earn(val, `Toptancı satışı: ${PRODUCTS[k].name} (${fmtN(q, 1)} kg)`);
    toast(`📦 Toptancıya ${fmtN(q, 1)} kg satıldı: +${fmt(val)}`, 'good');
  },
  sellToptanciAll: () => {
    let tot = 0;
    for (const k in FRUIT_TREES) {
      const q = S.inv[k] || 0;
      if (q > 0.05) { tot += q * sellPrice(k, UI.town || 2) * 0.82; S.inv[k] = 0; }
    }
    if (tot > 0) { earn(tot, 'Toptancı toplu meyve satışı'); toast(`📦 Tüm meyveler toptancıya satıldı: +${fmt(tot)}`, 'good'); }
    else toast('Satılacak meyven yok.');
  },
  adminGrow: () => {
    let n = 0;
    for (const k in S.fields) { const c = S.fields[k].crop; if (c && !c.dead) { c.g = CROPS[c.t].days; n++; } }
    for (const k in S.trees) { const tr = S.trees[k], ft = FRUIT_TREES[tr.t]; if (ft) { tr.age = ft.days; tr.fruit = Math.min(25, (tr.fruit || 0) + ft.yield); n++; } }
    toast(n ? `🌾 ${n} ekin/ağaç olgunlaştırıldı!` : 'Ekili ürün/ağaç yok.', 'good');
  },
  adminWeather: (w) => { S.weather.now = w; S.weather.rained = WEATHER[w].wet; toast(`${WEATHER[w].icon} Hava: ${WEATHER[w].name}`, 'good'); },
  adminNextDay: () => { closeModal(); newDay(1); },
};
function readAmt() { const el = $('amt'); return el ? Math.max(0, Math.floor(+el.value || 0)) : 0; }
function findMachine(id) { return S.vehicles.find(v => v.id === id) || S.implements.find(v => v.id === id); }
function serviceCost(o) { return Math.round((100 - o.cond) * MACHINES[o.type].price * S.infl * 0.00035); }
function rentDailyPrice(k) {
  const m = MACHINES[k];
  const base = k === 'bicerdover' ? 18000 : Math.max(3500, Math.round(m.price * 0.0055 / 500) * 500);
  return PT(base, 'makine');
}
function freeParking() {
  const pk = World.parking;
  for (let y = pk.y0; y <= pk.y1; y++) for (let x = pk.x0; x <= pk.x1; x += 2) {
    const px = (x + 0.5) * TILE, py = (y + 0.5) * TILE;
    if (!S.vehicles.some(v => !v.stored && Math.hypot(v.x - px, v.y - py) < TILE * 1.5)) return { x: px, y: py };
  }
  return { x: (pk.x0 + 0.5) * TILE, y: (pk.y0 + 0.5) * TILE };
}
function ahirUsed() { return S.animals.filter(a => ANIMALS[a.type].building === 'ahir').reduce((s, a) => s + ANIMALS[a.type].space, 0); }
function loanLimit(type) {
  if (type === 'ihtiyac') return Math.max(0, Math.round(150000 * S.infl - totalDebt('ihtiyac')));
  const a = assets();
  return Math.max(0, Math.round(a.land * 0.5 + a.mach * 0.3 + a.anim * 0.2 - totalDebt('tarim')));
}
function insuranceCost() { return Math.round(ownedDekar() * BANK.insurancePerDa * S.infl); }
function feedAnimals(b) {
  const list = S.animals.filter(a => ANIMALS[a.type].building === b && !a.fed);
  if (!list.length) return toast('Hepsi zaten beslendi.');
  const sources = b === 'ahir' ? [['sup', 'yem'], ['inv', 'saman'], ['inv', 'arpa'], ['inv', 'misir'], ['inv', 'bugday']] : [['sup', 'yem'], ['inv', 'bugday'], ['inv', 'arpa'], ['inv', 'misir']];
  let fedN = 0; const used = {};
  for (const a of list) {
    let need = ANIMALS[a.type].feed;
    for (const [store, k] of sources) {
      const box = store === 'sup' ? S.sup : S.inv;
      const take = Math.min(box[k] || 0, need); if (take > 0) { box[k] -= take; need -= take; used[k] = (used[k] || 0) + take; }
      if (need <= 1e-6) break;
    }
    if (need <= 1e-6) { a.fed = true; fedN++; } else break;
  }
  const u = Object.keys(used).map(k => `${fmtN(used[k], 1)} kg ${(SUPPLIES[k] || itemInfo(k)).name}`).join(', ');
  if (fedN) { if (typeof SFX !== 'undefined' && list[0]) SFX.animal(list[0].type, 0.75); toast(`🌾 ${fedN} hayvan beslendi (${u}).`, 'good'); }
  if (fedN < list.length) toast(`⚠️ Yem yetmedi! ${list.length - fedN} hayvan aç. Marketten yem al.`, 'bad');
}

// tıklama yönlendirme
function bindModal() {
  $('modal-body').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const fn = ACT[b.dataset.act]; if (!fn) return;
    const wasDialog = UI.cur && UI.cur.dialog && b.dataset.act === 'dlg';
    fn(b.dataset.arg, b);
    if (!wasDialog && UI.cur) renderModal();
    updateHUD();
  });
  $('modal-close').onclick = () => { if (UI.cur && UI.cur.dialog) { const b = UI._dlgBtns[UI._dlgBtns.length - 1]; closeModal(); if (b && b.fn && UI._dlgBtns.length > 1) b.fn(); } else closeModal(); };
}

// ---------- Yardımcı HTML ----------
function bar(p, col) { return `<div class="bar inline"><div style="width:${clamp(p, 0, 100)}%;background:${col || (p < 30 ? '#eb5757' : p < 60 ? '#f2c94c' : '#5cd65c')}"></div></div>`; }
function trend(k) { const a = S.priceMult[k], b = S.prevMult[k] || a; if (a > b * 1.005) return '<span class="good">▲</span>'; if (a < b * 0.995) return '<span class="bad">▼</span>'; return '<span class="muted">•</span>'; }
function amtInput(ph) { return `<input id="amt" type="number" inputmode="numeric" min="0" step="1000" placeholder="${ph || 'Tutar (₺)'}">`; }

// ---------- BİNALAR ----------
function townBanner(cat) {
  const tw = UI.town || 1, e = S.econ;
  const s = e && e.sale;
  let saleHtml = '';
  if (s && s.town === tw && (!cat || s.cat === cat)) {
    saleHtml = ` • <span class="good">🏷️ BUGÜN ${SALE_CATS[s.cat]} %${s.pct} İNDİRİMLİ!</span>`;
  } else if (s && s.town && s.town !== tw && (!cat || s.cat === cat)) {
    saleHtml = ` • <span class="warn">💡 ${TOWN_NAMES[s.town]}'ta ${SALE_CATS[s.cat]} %${s.pct} indirimli</span>`;
  }
  return `<div class="rline" style="margin-bottom:8px">📍 <b>${TOWN_NAMES[tw]}</b>${saleHtml}</div>`;
}
function openBuilding(type, b) {
  if (type === 'ev' && b && b.homeId && !S.ownedHouses.includes(b.homeId)) {
    const hl = b.lot;
    const cost = P(hl.price);
    showDialog(`🏡 SATILIK EV: ${hl.name}`,
      `<p>Konum: <b>${hl.loc}</b> • Tip: <b>${HOUSES[hl.tier].name}</b><br>Fiyat: <b>${fmt(cost)}</b></p>
       <p class="muted">Bu evi satın aldığında <b>asıl evin</b> burası olur ve her sabah bu evin önünde uyanırsın!</p>`,
      [{ label: `🏡 Satın Al & Asıl Evim Yap (${fmt(cost)})`, fn: () => ACT.buyHouseLot(hl.id) }, { label: 'Kapat', fn: () => { } }]);
    return;
  }
  UI.town = ['market2', 'kahvehane2', 'butik2', 'tamirhane2', 'istasyon2', 'muhtar2', 'toptanci'].includes(type) ? 2 : 1;
  const map = {
    ev: houseMenu, market: marketMenu, market2: marketMenu,
    kahvehane: kahvehaneMenu, kahvehane2: kahvehaneMenu,
    butik: butikMenu, butik2: butikMenu,
    emlak: emlakMenu, fidanci: fidanciMenu, manav: manavMenu, toptanci: toptanciMenu,
    muhtar1: () => muhtarMenu(1), muhtar2: () => muhtarMenu(2),
    pazar: pazarMenu, banka: bankMenu, tapu: tapuMenu,
    tamirhane: tamirMenu, tamirhane2: tamirMenu,
    istasyon: istasyonMenu, istasyon2: istasyonMenu,
    garaj: garageMenu, ahir: () => animalMenu('ahir'), kumes: () => animalMenu('kumes'),
  };
  (map[type] || (() => { }))();
}
function muhtarMenu(tw) {
  const isT1 = tw === 1;
  const mName = isT1 ? 'Muhtar İhsan Bey' : 'Muhtar Sevim Hanım';
  const gender = isT1 ? 'm' : 'f';
  if (typeof SFX !== 'undefined') SFX.speakNpc(gender, isT1 ? 'Hoş geldin evlat!' : 'Hoş geldin komşu!');
  openModal({ title: `🏛️ ${TOWN_NAMES[tw]} Muhtarlığı`, tabs: [{ id: 'm', label: 'Muhtarlık', render: () => {
    const e = S.econ, s = e.sale;
    const today = dayAbs(), last = (S.muhtarGiftDay && S.muhtarGiftDay[tw]) || -10;
    const wait = Math.max(0, 7 - (today - last));
    const fmtDiff = (v) => {
      const p = Math.round((v - 1) * 100);
      return p > 0 ? `<span class="warn">+%${p}</span>` : p < 0 ? `<span class="good">%${p}</span>` : '<span class="muted">Normal</span>';
    };
    const fmtSell = (v) => {
      const p = Math.round((v - 1) * 100);
      return p > 0 ? `<span class="good">+%${p}</span>` : p < 0 ? `<span class="warn">%${p}</span>` : '<span class="muted">Normal</span>';
    };
    return `<div class="card wide">
      <div class="big">${isT1 ? '👨‍💼' : '👩‍💼'}</div>
      <b>${mName}</b>
      <p>"${isT1 ? 'Hasanbeyli\'mize hoş geldin! Çiftçimiz kazansın diye fiyatları her gün takip ediyoruz.' : 'Çamlık kasabamıza hoş geldin! İki kasaba arasında tatlı bir rekabet var, indirimleri kaçırma.'}"</p>
    </div>
    <h4>📊 İki Kasaba Günlük Ekonomi Karşılaştırması</h4>
    <table class="tbl">
      <tr><th>Kasaba</th><th>Alış Fiyatları</th><th>Ürün Satış</th><th>Günün İndirimi</th></tr>
      <tr><td><b>Hasanbeyli</b></td><td>${fmtDiff(e.buyMod[1])}</td><td>${fmtSell(e.sellMod[1])}</td><td>${s.town === 1 ? `<span class="good">🏷️ ${SALE_CATS[s.cat]} -%${s.pct}</span>` : '<span class="muted">—</span>'}</td></tr>
      <tr><td><b>Çamlık</b></td><td>${fmtDiff(e.buyMod[2])}</td><td>${fmtSell(e.sellMod[2])}</td><td>${s.town === 2 ? `<span class="good">🏷️ ${SALE_CATS[s.cat]} -%${s.pct}</span>` : '<span class="muted">—</span>'}</td></tr>
    </table>
    <div class="card wide">
      <b>🎁 Haftalık Köy Çiftçi Desteği</b>
      <p class="muted">Her hafta muhtarlıktan ${fmt(P(2500))} nakit + 15 karo buğday tohumu desteği alabilirsin.</p>
      ${wait === 0 ? `<button class="btn primary" data-act="muhtarAid" data-arg="${tw}">🎁 Haftalık Desteği Al</button>` : `<span class="muted">Sonraki destek için ${wait} gün kaldı.</span>`}
    </div>`;
  } }] });
}
function drawCharPreview(ch) {
  const cv = $('char-prev'); if (!cv) return;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#dcecc8'; g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#c49a6c'; g.fillRect(0, cv.height - 20, cv.width, 20);
  g.save();
  g.scale(4, 4);
  drawPlayer(g, 12, 23, UI.prevDir || 'down', 0, ch);
  g.restore();
}
function charEditorHtml(ch, wardrobe, isNew) {
  const owned = wardrobe || defaultWardrobe();
  const btn = (field, val, label) => `<button class="btn small ${ch[field] === val ? 'primary' : ''}" data-act="setChar" data-arg="${field}|${val}">${label}</button>`;
  const sw = (field, list) => `<div class="swatches">${list.map(col => `<button class="swatch ${ch[field] === col ? 'sel' : ''}" style="background:${col}" data-act="setChar" data-arg="${field}|${col}" title="${col}"></button>`).join('')}</div>`;
  const outfits = owned.filter(k => CLOTHES[k] && CLOTHES[k].slot === 'outfit');
  const hats = owned.filter(k => CLOTHES[k] && CLOTHES[k].slot === 'hat');
  return `<div class="char-wrap">
    <div class="char-prev-box">
      <canvas id="char-prev" width="96" height="112"></canvas>
      <button class="btn small" data-act="rotChar">🔄 Döndür</button>
    </div>
    <div class="char-opts">
      <div class="opt-row"><b>Cinsiyet:</b> ${btn('gender', 'erkek', '👨 Erkek')}${btn('gender', 'kadin', '👩 Kadın')}</div>
      <div class="opt-row"><b>Vücut Tipi:</b> ${Object.keys(BODY_TYPES).map(k => btn('body', k, BODY_TYPES[k])).join('')}</div>
      <div class="opt-row"><b>Ten Rengi:</b> ${sw('skin', SKIN_TONES)}</div>
      <div class="opt-row"><b>Saç Uzunluğu:</b> ${Object.keys(HAIR_STYLES).map(k => btn('hairStyle', k, HAIR_STYLES[k])).join('')}</div>
      <div class="opt-row"><b>Saç Rengi:</b> ${sw('hairCol', HAIR_COLORS)}</div>
    </div>
  </div>
  <h4>👕 ${isNew ? 'Başlangıç Kıyafeti' : 'Dolabımdaki Kıyafetler'}</h4>
  <div class="btnrow">${outfits.map(k => btn('outfit', k, `${CLOTHES[k].icon} ${CLOTHES[k].name}`)).join('')}</div>
  <h4>👒 ${isNew ? 'Başlangıç Şapkası' : 'Dolabımdaki Şapkalar'}</h4>
  <div class="btnrow">${hats.map(k => btn('hat', k, `${CLOTHES[k].icon} ${CLOTHES[k].name}`)).join('')}</div>
  ${isNew ? '<button class="btn primary wide" data-act="finishChar">🌾 Çiftliğe Başla</button>' : '<p class="muted">Kasabadaki <b>Giyim Mağazası</b>\'ndan yeni kıyafet ve şapkalar alıp dolabına ekleyebilirsin!</p>'}`;
}
function openCharCreator() {
  UI.draftChar = defaultChar();
  UI.prevDir = 'down';
  openModal({ title: '🧑‍🌾 Karakterini Tasarla', tabs: [{
    id: 'c', label: 'Görünüm',
    render: () => charEditorHtml(UI.draftChar, defaultWardrobe(), true),
    after: () => drawCharPreview(UI.draftChar),
  }] });
}
function butikMenu() {
  const renderSlot = (slot) => {
    let h = townBanner('giyim') + '<p class="muted">Satın aldığın tüm kıyafet ve şapkalar <b>evindeki dolapta</b> saklanır, istediğin zaman değiştirip giyebilirsin.</p><div class="grid">';
    for (const k in CLOTHES) {
      const c = CLOTHES[k];
      if (c.slot !== slot || c.price <= 0) continue;
      const own = S.wardrobe.includes(k);
      const wearing = S.char[slot] === k;
      h += `<div class="card ${wearing ? 'selc' : ''}"><div class="big">${c.icon}</div><b>${c.name}</b>
        <div>${own ? '<span class="good">✔ Dolabında</span>' : `<b>${fmt(PT(c.price, 'giyim'))}</b>`}</div>
        <div>${own
          ? (wearing ? '<span class="muted">Üzerinde</span>' : `<button class="btn small" data-act="wearCloth" data-arg="${k}">👗 Giy</button>`)
          : `<button class="btn small primary" data-act="buyCloth" data-arg="${k}">Satın Al</button>`}</div></div>`;
    }
    return h + '</div>';
  };
  openModal({ title: '🛍️ Giyim Mağazası', tabs: [
    { id: 'o', label: '👕 Kıyafetler', render: () => renderSlot('outfit') },
    { id: 'h', label: '👒 Şapkalar', render: () => renderSlot('hat') },
  ] });
}
function kahvehaneMenu() {
  openModal({ title: '☕ Köy Kahvehanesi', tabs: [{ id: 'k', label: 'Çay Ocağı', render: () => `
    <p>Kasabanın kalbi! Sıcak bir çay veya kahve içip enerjini tazeleyebilirsin. Mevcut enerjin: <b>%${Math.round(S.energy)}</b></p>
    <div class="grid">
      <div class="card"><div class="big">🍵</div><b>Demli Çay</b><div class="muted">+20 Enerji</div><div><b>${fmt(P(15))}</b></div><button class="btn small primary" data-act="drink" data-arg="Demli Çay|15|20">İç</button></div>
      <div class="card"><div class="big">☕</div><b>Türk Kahvesi</b><div class="muted">+35 Enerji</div><div><b>${fmt(P(40))}</b></div><button class="btn small primary" data-act="drink" data-arg="Türk Kahvesi|40|35">İç</button></div>
      <div class="card"><div class="big">🥨</div><b>Çay + Poğaça</b><div class="muted">+55 Enerji</div><div><b>${fmt(P(75))}</b></div><button class="btn small primary" data-act="drink" data-arg="Çay + Poğaça|75|55">Ye &amp; İç</button></div>
    </div>
    <p class="muted">💡 İpucu: Dışarıda gezen ve masalarda oturan kasaba halkına ✋ aracıyla selam verebilirsin.</p>` }] });
}

function openPetMenu(pt) {
  openModal({ title: `${PETS[pt.type].icon} ${pt.name}`, tabs: [{ id: 'p', label: 'Evcil Hayvan', render: () => {
    const p = S.pets.find(x => x.id === pt.id); if (!p) return '';
    return `<div class="card wide">
      <div class="ch-head"><b>${PETS[p.type].icon} ${p.name} (${PETS[p.type].name})</b> <button class="btn small" data-act="renamePet" data-arg="${p.id}">✏️ İsim</button></div>
      <div class="muted">Durum: ${p.sitting ? '🪑 <b>Oturuyor</b> (seni takip etmiyor)' : '🐾 <b class="good">Seni takip ediyor</b>'}</div>
      <div class="bar-row">🍖 Açlık: ${bar(p.hunger)} %${Math.round(p.hunger)}</div>
      <div class="bar-row">💧 Susuzluk: ${bar(p.thirst, '#4da6ff')} %${Math.round(p.thirst)}</div>
      <div class="bar-row">❤️ Mutluluk: ${bar(p.happy, '#f78fb3')} %${Math.round(p.happy)}</div>
      <div class="btnrow">
        <button class="btn primary" data-act="petSit" data-arg="${p.id}">${p.sitting ? '🚶 Ayağa Kaldır (Takip Et)' : '🪑 Otur (Burada Bekle)'}</button>
        <button class="btn" data-act="petFeed" data-arg="${p.id}">🍖 Mama Ver (${S.petInv.mama || 0})</button>
        <button class="btn" data-act="petWater" data-arg="${p.id}">💧 Su Ver</button>
        <button class="btn" data-act="petPlay" data-arg="${p.id}">🎾 Oyna (${S.petInv.oyuncak || 0} oyuncak)</button>
        <button class="btn" data-act="petPet" data-arg="${p.id}">🤗 Sev</button>
      </div>
      <p class="muted">Mama ve oyuncağı <b>Market → 🐾 Evcil Hayvan</b> bölümünden alabilirsin.</p>
    </div>`;
  } }] });
}
function fidanciMenu() {
  openModal({ title: '🌱 Fidancı & Fidanlık', tabs: [{ id: 'f', label: 'Meyve Fidanları', render: () => {
    let h = townBanner('tohum') + '<p class="muted">Fidanları alıp <b>🌳 Fidan Dik</b> aracıyla çiftlikteki veya kırdaki boş yeşil alanlara dikebilirsin. Büyümeleri ve meyve vermeleri için düzenli <b>sulamayı (🚿)</b> unutma!</p><div class="grid">';
    for (const k in FRUIT_TREES) {
      const ft = FRUIT_TREES[k], pr = PT(ft.price, 'tohum');
      h += `<div class="card"><div class="big">${ft.icon}</div><b>${ft.name}</b>
        <div class="muted">${ft.desc}</div>
        <div>⏱️ ${ft.days} günde meyve verir • ~${ft.yield} kg/gün</div>
        <div>Mevsim: ${ft.seasons.map(s => SEASON_ICON[s]).join('')} • Sende: <b>${S.saplings[k] || 0}</b></div>
        <div><b>${fmt(pr)}</b> / adet</div>
        <div class="btnrow">
          <button class="btn small primary" data-act="buySapling" data-arg="${k}|1">+1</button>
          <button class="btn small" data-act="buySapling" data-arg="${k}|5">+5</button>
        </div></div>`;
    }
    return h + '</div>';
  } }] });
}
function manavMenu() {
  const tw = UI.town || 1;
  openModal({ title: '🍎 Hasanbeyli Manavı', tabs: [{ id: 'm', label: 'Meyve Sat (+%28 Fiyat)', render: () => {
    let h = '<p class="muted">Manav taze meyveleri <b>+%28 daha pahalıya</b> alır; ancak günlük alım kapasitesi <b>en fazla 20 kg / meyve</b> ile sınırlıdır. Daha fazla ürünün varsa Çamlık\'taki <b>Toptancı</b>\'ya satabilirsin.</p><table class="tbl"><tr><th>Meyve</th><th>Stok</th><th>Manav Fiyatı</th><th>Günlük Kota</th><th></th></tr>';
    for (const k in FRUIT_TREES) {
      const it = PRODUCTS[k], q = S.inv[k] || 0;
      const used = (S.manavUsed && S.manavUsed[k]) || 0, left = Math.max(0, 20 - used);
      const pr = sellPrice(k, tw) * 1.28;
      h += `<tr class="${q > 0 ? '' : 'dim'}"><td>${it.icon} ${it.name}</td><td>${fmtN(q, 1)} kg</td><td class="good">${fmtN(pr, 2)} ₺/kg</td><td>${left > 0 ? `${fmtN(left)}/20 kg` : '<span class="bad">Dolu</span>'}</td>
        <td>${q > 0 && left > 0 ? `<button class="btn small primary" data-act="sellManav" data-arg="${k}">Sat (maks ${fmtN(Math.min(q, left), 1)} kg)</button>` : ''}</td></tr>`;
    }
    return h + '</table>';
  } }] });
}
function toptanciMenu() {
  const tw = UI.town || 2;
  openModal({ title: '📦 Meyve Toptancısı (Toplu Alım)', tabs: [{ id: 't', label: 'Toplu Sat (-%18 Fiyat / Sınırsız)', render: () => {
    let h = '<p class="muted">Toptancı meyveleri piyasanın <b>%18 altına</b> alır ama <b>sınırsız miktarda</b> tek seferde nakit satın alır! Büyük meyve bahçeleri için idealdir.</p><table class="tbl"><tr><th>Meyve</th><th>Stok</th><th>Toptan Fiyat</th><th></th></tr>';
    for (const k in FRUIT_TREES) {
      const it = PRODUCTS[k], q = S.inv[k] || 0;
      const pr = sellPrice(k, tw) * 0.82;
      h += `<tr class="${q > 0 ? '' : 'dim'}"><td>${it.icon} ${it.name}</td><td>${fmtN(q, 1)} kg</td><td>${fmtN(pr, 2)} ₺/kg</td>
        <td>${q > 0 ? `<button class="btn small primary" data-act="sellToptanci" data-arg="${k}">Hepsini Sat</button>` : ''}</td></tr>`;
    }
    return h + '</table><button class="btn primary wide" data-act="sellToptanciAll">📦 Tüm Meyveleri Toplu Sat</button>';
  } }] });
}
function emlakMenu() {
  openModal({ title: '🏡 Emlakçı & Yapı Market', tabs: [
    { id: 'lots', label: '🗺️ Haritadaki Evler', render: () => {
      let h = '<p class="muted">Haritanın farklı bölgelerinde irili ufaklı evler var! Bir evi satın aldığında <b>asıl evin</b> orası olur ve sabahları orada uyanırsın.</p><div class="grid">';
      for (const hl of HOUSE_LOTS) {
        const owned = S.ownedHouses.includes(hl.id);
        const isAct = S.activeHome === hl.id;
        const hv = HOUSES[hl.tier];
        h += `<div class="card ${isAct ? 'selc' : ''}"><div class="big">${hv.tier === 4 ? '🏰' : hv.tier === 3 ? '🏛️' : hv.tier === 2 ? '🏡' : '🏚️'}</div>
          <b>${hl.name}</b><div class="muted">📍 ${hl.loc} • ${hv.name}</div>
          <div>${isAct ? '<span class="good">⭐ Asıl Evin</span>' : owned ? '<span class="good">✔ Sahipsin</span>' : `<b>${fmt(P(hl.price))}</b>`}</div>
          ${isAct ? '' : owned
            ? `<button class="btn small" data-act="setActiveHome" data-arg="${hl.id}">🏡 Asıl Evim Yap</button>`
            : `<button class="btn small primary" data-act="buyHouseLot" data-arg="${hl.id}">Satın Al &amp; Taşın</button>`}</div>`;
      }
      return h + '</div>';
    } },
    { id: 'ev', label: '🔨 Mevcut Evi Büyüt', render: () => {
      const cur = HOUSES[S.house.tier] || HOUSES.kulube;
      let h = `<p>Mevcut evin: <b>${cur.name}</b> (Durum: %${Math.round(S.house.cond)}). Eski evinin yarı değeri yeni evden düşülür.</p><div class="grid">`;
      for (const k in HOUSES) {
        const hv = HOUSES[k], own = S.house.tier === k, lower = hv.tier < cur.tier;
        const cost = Math.max(0, P(hv.price - cur.price * 0.5));
        h += `<div class="card ${own ? 'selc' : ''}"><div class="big">${hv.tier === 4 ? '🏰' : hv.tier === 3 ? '🏛️' : hv.tier === 2 ? '🏡' : '🏚️'}</div><b>${hv.name}</b>
          <div class="muted">${hv.desc}</div><div>✨ +${hv.beauty} Güzellik</div>
          <div>${own ? '<span class="good">✔ Mevcut Evin</span>' : lower ? '<span class="muted">Daha küçük</span>' : `<b>${fmt(cost)}</b>`}</div>
          ${own || lower ? '' : `<button class="btn small primary" data-act="buyHouse" data-arg="${k}">Satın Al &amp; Taşın</button>`}</div>`;
      }
      return h + '</div>';
    } },
    { id: 'mat', label: '🧱 Tamir & Boya Malzemeleri', render: () => {
      let h = townBanner('malzeme') + '<p class="muted">Aldığın malzemelerle <b>Çiftlik Evi → 🛠️ Ev Bakım &amp; Boya</b> sekmesinden evini tamir edip boyayabilirsin.</p><div class="grid">';
      for (const k in HOUSE_MATS) {
        const m = HOUSE_MATS[k];
        h += `<div class="card"><div class="big">${m.icon}</div><b>${m.name}</b><div class="muted">${m.desc}</div><div>Stok: <b>${S.houseMats[k] || 0}</b></div><div><b>${fmt(PT(m.price, 'malzeme'))}</b></div><button class="btn small primary" data-act="buyHouseMat" data-arg="${k}">Satın Al</button></div>`;
      }
      return h + '</div>';
    } },
  ] });
}
function houseMenu() {
  UI.draftChar = null;
  openModal({ title: '🏠 Çiftlik Evi', tabs: [
    { id: 'h', label: 'Ev', render: () => `
      <div class="card wide"><div class="big">🛏️</div><b>Uyu</b><p>Günü bitirir, kaydeder ve sabah 06:00'ya geçer.<br><span class="muted">Gece 24:00'ten sonra uyursan veya evin çok eskiyse enerjin tam dolmaz.</span></p><button class="btn primary" data-act="sleep">Uyu</button></div>
      <div class="card wide"><div class="big">💾</div><b>Kaydet</b><p>Oyun her uykuda otomatik kaydedilir.</p><button class="btn" data-act="save">Şimdi Kaydet</button></div>
      <div class="card wide"><div class="big">🪧</div><b>Ev Tabelası</b><p class="muted">Evinin üstündeki tabelada yazacak isim (en fazla 22 karakter):</p>
        <div class="btnrow"><input id="farm-sign-inp" type="text" maxlength="22" value="${(S.farmName || 'ÇİFTLİK EVİ').replace(/"/g, '&quot;')}" placeholder="Örn: AHMET ÇİFTLİĞİ"><button class="btn primary" data-act="setFarmName">Yazıyı Değiştir</button></div></div>
      <div class="card wide"><div class="big">📺</div><b>Hava Tahmini</b>${forecastHtml()}</div>` },
    { id: 'fix', label: '🛠️ Bakım & Boya', render: () => {
      const hDef = HOUSES[S.house.tier] || HOUSES.kulube;
      return `<div class="card wide">
        <b>🏡 ${hDef.name}</b>
        <div class="bar-row">Durum: ${bar(S.house.cond)} <b>%${Math.round(S.house.cond)}</b></div>
        <p class="muted">Evler yağmur, kar ve fırtınada zamanla eskir. Malzemeleri kasabadaki <b>Emlakçı</b>'dan alabilirsin.</p>
        <div class="btnrow"><button class="btn primary" data-act="repairHouse">🧱 Tamir Et (+%35) — Stok: ${S.houseMats.tamir_malzeme || 0}</button></div>
      </div>
      <div class="card wide">
        <b>🎨 Duvar Boyası (Stok: ${S.houseMats.boya_kutusu || 0})</b>
        <div class="swatches" style="margin-top:6px">${HOUSE_WALL_COLORS.map(c => `<button class="swatch ${S.house.paint === c ? 'sel' : ''}" style="background:${c}" data-act="paintHouseWall" data-arg="${c}"></button>`).join('')}</div>
      </div>
      <div class="card wide">
        <b>🏠 Çatı Boyası &amp; İzolasyon (Stok: ${S.houseMats.cati_boya || 0})</b>
        <div class="swatches" style="margin-top:6px">${HOUSE_ROOF_COLORS.map(c => `<button class="swatch ${S.house.roofPaint === c ? 'sel' : ''}" style="background:${c}" data-act="paintHouseRoof" data-arg="${c}"></button>`).join('')}</div>
      </div>`;
    } },
    { id: 'w', label: '👗 Dolap & Görünüm', render: () => charEditorHtml(S.char, S.wardrobe, false), after: () => drawCharPreview(S.char) },
    { id: 's', label: 'Durum', render: statusHtml },
  ] });
}
function forecastHtml() {
  const w = S.weather;
  return `<div class="fc"><div><small>Bugün</small><div class="big">${WEATHER[w.now].icon}</div>${WEATHER[w.now].name}</div>${w.forecast.map((f, i) => `<div><small>${['Yarın', '2 gün', '3 gün'][i]}</small><div class="big">${WEATHER[f].icon}</div>${WEATHER[f].name}</div>`).join('')}</div>
    <p class="muted">Tahminler %75 doğrudur. Gün içinde hava aniden değişebilir. ${w.dry >= 3 ? `<span class="warn">${w.dry} gündür yağmur yok!</span>` : ''}</p>`;
}
function statusHtml() {
  const a = assets();
  return `<table class="tbl">
    <tr><td>💵 Nakit</td><td>${fmt(a.cash)}</td></tr><tr><td>🏦 Mevduat</td><td>${fmt(a.deposit)}</td></tr>
    <tr><td>🌍 Araziler (${fmtN(ownedDekar())} da)</td><td>${fmt(a.land)}</td></tr><tr><td>🚜 Makineler</td><td>${fmt(a.mach)}</td></tr>
    <tr><td>🐄 Hayvanlar (${S.animals.length})</td><td>${fmt(a.anim)}</td></tr><tr><td>📦 Depodaki ürünler</td><td>${fmt(a.inv)}</td></tr>
    <tr><td>💳 Borçlar</td><td class="bad">-${fmt(a.debt)}</td></tr><tr class="total"><td>NET DEĞER</td><td>${fmt(netWorth())}</td></tr></table>
    <p>🌸 Çiftlik güzelliği: <b>${farmBeauty()}</b> (hayvan mutluluğunu artırır)<br>🌾 Toplam hasat: <b>${fmtN(S.stats.harvestKg)} kg</b><br>📅 Geçen gün: ${S.stats.days}<br>📈 Enflasyon endeksi: ${fmtN(S.infl, 3)} • Arazi endeksi: ${fmtN(S.landIndex, 3)}</p>`;
}

function marketMenu() {
  const tw = UI.town || 1;
  openModal({ title: `🏪 ${TOWN_NAMES[tw]} Market & Hal`, tabs: [
    { id: 'sell', label: '💰 Sat', render: () => {
      let h = townBanner() + '<table class="tbl"><tr><th>Ürün</th><th>Stok</th><th>Fiyat</th><th></th></tr>';
      const keys = [...Object.keys(CROPS), ...Object.keys(PRODUCTS)];
      for (const k of keys) {
        const it = itemInfo(k), q = S.inv[k] || 0;
        h += `<tr class="${q > 0 ? '' : 'dim'}"><td>${it.icon} ${it.name}</td><td>${fmtN(q, 1)} ${it.unit}</td><td>${fmtN(sellPrice(k, tw), 2)} ₺/${it.unit} ${trend(k)}</td>
          <td>${q > 0 ? `<button class="btn small" data-act="sell" data-arg="${k}|half">½</button><button class="btn small primary" data-act="sell" data-arg="${k}|all">Sat</button>` : ''}</td></tr>`;
      }
      return h + '</table><button class="btn primary wide" data-act="sellAll">💰 Hepsini Sat (saman hariç)</button><p class="muted">Fiyatlar her gün ve kasabaya göre ufak farklılıklar gösterir.</p>';
    } },
    { id: 'seed', label: '🌱 Tohum', render: () => {
      let h = townBanner('tohum') + '<div class="grid">';
      for (const k in CROPS) {
        const c = CROPS[k], ok = c.seasons.includes(S.season), pr = PT(c.seed * 10, 'tohum');
        h += `<div class="card"><div class="big">${c.icon}</div><b>${c.name}</b>
          <div class="muted">${c.days} günde olur${c.regrow ? `, ${c.regrow} günde bir tekrar verir` : ''}</div>
          <div>Mevsim: ${c.seasons.map(s => SEASON_ICON[s]).join('')}</div>
          <div class="${ok ? 'good' : 'bad'}">${ok ? '✔ Şimdi ekilir' : '✖ Mevsimi değil'}</div>
          <div>~${c.yield} kg/karo • ${c.machine ? '🚜 Biçerdöver' : '✋ Elle hasat'}${c.seeder ? '' : ' • Elle ekim'}</div>
          <div>Stok: ${S.seeds[k]} karo</div><div><b>${fmt(pr)}</b> / dekar (10 karo)</div>
          <div><button class="btn small" data-act="buySeed" data-arg="${k}|1">+1 da</button><button class="btn small" data-act="buySeed" data-arg="${k}|5">+5 da</button><button class="btn small" data-act="buySeed" data-arg="${k}|14">+14 da</button></div></div>`;
      }
      return h + '</div>';
    } },
    { id: 'sup', label: '🧪 Malzeme', render: () => {
      let h = townBanner('malzeme') + '<div class="grid">';
      for (const k in SUPPLIES) {
        const s = SUPPLIES[k];
        h += `<div class="card"><div class="big">${s.icon}</div><b>${s.name}</b><div class="muted">${s.desc}</div><div>Stok: ${fmtN(S.sup[k], 1)} ${s.unit}</div>
          <div>${fmt(PT(s.price * s.pack, 'malzeme'))} / ${s.pack} ${s.unit}</div><div><button class="btn small" data-act="buySup" data-arg="${k}|1">x1</button><button class="btn small" data-act="buySup" data-arg="${k}|5">x5</button><button class="btn small" data-act="buySup" data-arg="${k}|14">x14</button></div></div>`;
      }
      return h + '</div>';
    } },
    { id: 'decor', label: '🌷 Süs', render: () => {
      let h = `<p>Çiftlik güzelliği: <b>${farmBeauty()}</b>. Süsler hayvanları mutlu eder, bazıları işe de yarar!</p><div class="grid">`;
      for (const k in DECOR) {
        const d = DECOR[k];
        h += `<div class="card"><div class="big">${d.icon}</div><b>${d.name}</b><div class="muted">${d.desc}</div><div>✨ +${d.beauty} • Sende: ${S.decorInv[k] || 0}</div><div><b>${fmt(P(d.price))}</b></div><button class="btn small primary" data-act="buyDecor" data-arg="${k}">Satın Al</button></div>`;
      }
      return h + '</div>';
    } },
    { id: 'pet', label: '🐾 Evcil Hayvan', render: () => {
      let h = '<h4>🍖 Mama &amp; Oyuncak</h4><div class="grid">';
      for (const k in PET_ITEMS) {
        const it = PET_ITEMS[k];
        h += `<div class="card"><div class="big">${it.icon}</div><b>${it.name}</b><div class="muted">${it.desc}</div><div>Stok: <b>${S.petInv[k] || 0}</b></div><div><b>${fmt(P(it.price))}</b> / ${it.pack} ${it.unit}</div><button class="btn small primary" data-act="buyPetItem" data-arg="${k}">Satın Al</button></div>`;
      }
      h += '</div><h4>🐶 Yeni Dost Sahiplen</h4><div class="grid">';
      for (const k in PETS) {
        const p = PETS[k];
        h += `<div class="card"><div class="big">${p.icon}</div><b>${p.name}</b><div class="muted">${p.desc}</div><div><b>${fmt(P(p.price))}</b></div><button class="btn small primary" data-act="adoptPet" data-arg="${k}">Sahiplen</button></div>`;
      }
      return h + '</div>';
    } },
  ] });
}

function pazarMenu() {
  openModal({ title: '🐄 Hayvan Pazarı', tabs: [
    { id: 'buy', label: 'Satın Al', render: () => {
      let h = `<p>Ahır: ${ahirUsed()}/${S.ahirCap} yer • Kümes: ${S.animals.filter(a => a.type === 'tavuk').length}/${S.kumesCap}</p><div class="grid">`;
      for (const k in ANIMALS) {
        const A = ANIMALS[k], pr = Math.round(A.price * S.animalMult[k] * S.infl), pp = PRODUCTS[A.product];
        h += `<div class="card"><div class="big">${A.icon}</div><b>${A.name}</b><div>${fmt(pr)} ${S.animalMult[k] > 1.03 ? '<span class="bad">▲</span>' : S.animalMult[k] < 0.97 ? '<span class="good">▼</span>' : ''}</div>
          <div class="muted">Yer: ${A.building === 'ahir' ? 'Ahır' : 'Kümes'} (${A.space} birim)<br>Yem: ${A.feed} kg/gün<br>Ürün: ${pp.icon} ~${A.perDay} ${pp.unit}/gün</div>
          <button class="btn small primary" data-act="buyAnimal" data-arg="${k}">Satın Al</button></div>`;
      }
      return h + '</div>';
    } },
    { id: 'sell', label: 'Sat', render: () => {
      if (!S.animals.length) return '<p>Hiç hayvanın yok.</p>';
      let h = '<table class="tbl"><tr><th>Hayvan</th><th>Sağlık</th><th>Yaş</th><th>Değer</th><th></th></tr>';
      for (const a of S.animals) h += `<tr><td>${ANIMALS[a.type].icon} ${a.name}${a.sick ? ' 🤒' : ''}</td><td>${bar(a.health)}</td><td>${a.age} gün</td><td>${fmt(animalValue(a))}</td><td><button class="btn small" data-act="sellAnimal" data-arg="${a.id}">Sat</button></td></tr>`;
      return h + '</table><p class="muted">Sağlıklı ve yetişkin hayvanlar daha değerlidir.</p>';
    } },
  ] });
}

function animalMenu(b) {
  const nm = b === 'ahir' ? '🐄 Ahır' : '🐔 Kümes';
  openModal({ title: nm, tabs: [{ id: 'a', label: nm, render: () => {
    const list = S.animals.filter(a => ANIMALS[a.type].building === b);
    const pend = S.pending[b]; const pendTxt = Object.keys(pend).filter(k => pend[k] >= (k === 'yumurta' ? 1 : 0.1)).map(k => `${PRODUCTS[k].icon} ${fmtN(k === 'yumurta' ? Math.floor(pend[k]) : pend[k], 1)} ${PRODUCTS[k].unit}`).join(', ');
    const cap = b === 'ahir' ? `${ahirUsed()}/${S.ahirCap}` : `${list.length}/${S.kumesCap}`;
    const feedNeed = list.filter(a => !a.fed).reduce((s, a) => s + ANIMALS[a.type].feed, 0);
    let h = `<p>Kapasite: <b>${cap}</b> • Yem stoğu: ${fmtN(S.sup.yem, 1)} kg${b === 'ahir' ? ` • Saman: ${fmtN(S.inv.saman)} kg` : ''} • Bugün gereken: ${fmtN(feedNeed, 1)} kg</p>
      <div class="btnrow">
        <button class="btn primary" data-act="feed" data-arg="${b}">🌾 Besle</button>
        ${S.autoWater[b] ? '<span class="good">🚰 Otomatik suluk</span>' : `<button class="btn" data-act="water" data-arg="${b}">💧 Su Ver</button>`}
        <button class="btn" data-act="collect" data-arg="${b}">🧺 Topla ${pendTxt ? '(' + pendTxt + ')' : ''}</button>
        <button class="btn" data-act="petAll" data-arg="${b}">🤗 Hepsini Sev</button>
        <button class="btn" data-act="vet" data-arg="${b}">🩺 Veteriner (${fmt(P(1500))}/hayvan)</button>
      </div>`;
    if (!list.length) h += '<p>Burada hiç hayvan yok. Hayvan Pazarı\'ndan satın al.</p>';
    else {
      h += '<table class="tbl"><tr><th>Ad</th><th>Sağlık</th><th>Mutluluk</th><th>Durum</th></tr>';
      for (const a of list) h += `<tr><td>${ANIMALS[a.type].icon} ${a.name} <button class="btn small" data-act="renameAnimal" data-arg="${a.id}" title="İsim Değiştir">✏️</button></td><td>${bar(a.health)}</td><td>${bar(a.happy, '#f78fb3')}</td><td>${a.fed ? '🌾✔' : '🌾✖'} ${a.watered ? '💧✔' : '💧✖'} ${a.petted ? '❤️' : ''} ${a.sick ? '🤒' : ''}</td></tr>`;
      h += '</table>';
    }
    h += `<div class="btnrow"><button class="btn" data-act="expand" data-arg="${b}">🔨 Genişlet (+${b === 'ahir' ? 6 : 8} yer, ${fmt(P(b === 'ahir' ? 120000 : 25000))})</button>
      ${S.autoWater[b] ? '' : `<button class="btn" data-act="autoWater" data-arg="${b}">🚰 Otomatik suluk (${fmt(P(b === 'ahir' ? 35000 : 12000))})</button>`}</div>
      <p class="muted">Her gün besle ve su ver. Aç kalan hayvanların sağlığı düşer, ölebilirler. Sevilen hayvanlar daha çok ürün verir. Ahırda yem yoksa saman, arpa, mısır, buğday kullanılır.</p>`;
    return h;
  } }] });
}

function bankMenu() {
  openModal({ title: '🏦 Tarım Bankası', tabs: [
    { id: 'acc', label: 'Hesap', render: () => {
      const a = assets();
      return `<table class="tbl"><tr><td>💵 Nakit</td><td>${fmt(S.money)}</td></tr><tr><td>🏦 Vadeli mevduat</td><td>${fmt(S.bank.deposit)}</td></tr>
        <tr><td>💳 Toplam borç</td><td class="bad">${fmt(a.debt)}</td></tr><tr><td>📊 Tarım kredisi limiti</td><td>${fmt(loanLimit('tarim'))}</td></tr>
        <tr><td>📊 İhtiyaç kredisi limiti</td><td>${fmt(loanLimit('ihtiyac'))}</td></tr><tr><td>🛡️ TARSİM</td><td>${insured() ? `<span class="good">Aktif (${S.insuranceUntil - dayAbs()} gün)</span>` : '<span class="bad">Yok</span>'}</td></tr>
        <tr class="total"><td>Net değer</td><td>${fmt(netWorth())}</td></tr></table>
        <p class="muted">Faizler günlük işler. 1 oyun yılı = ${DAYS_PER_YEAR} gün.</p>`;
    } },
    { id: 'dep', label: 'Mevduat', render: () => `
      <p>Yıllık faiz: <b>%${Math.round(BANK.depositRate * 100)}</b> (günlük ≈ %${fmtN(BANK.depositRate / DAYS_PER_YEAR * 100, 3)})<br>Hesap: <b>${fmt(S.bank.deposit)}</b> • Günlük getiri ≈ ${fmt(S.bank.deposit * BANK.depositRate / DAYS_PER_YEAR)}</p>
      ${amtInput()}
      <div class="btnrow"><button class="btn primary" data-act="deposit" data-arg="inp">Yatır</button><button class="btn" data-act="withdraw" data-arg="inp">Çek</button></div>
      <div class="btnrow"><button class="btn small" data-act="deposit" data-arg="10000">+10.000</button><button class="btn small" data-act="deposit" data-arg="50000">+50.000</button><button class="btn small" data-act="deposit" data-arg="all">Tüm nakdi yatır</button></div>
      <div class="btnrow"><button class="btn small" data-act="withdraw" data-arg="10000">-10.000</button><button class="btn small" data-act="withdraw" data-arg="50000">-50.000</button><button class="btn small" data-act="withdraw" data-arg="all">Tümünü çek</button></div>` },
    { id: 'loan', label: 'Kredi', render: () => {
      let h = amtInput('Kredi tutarı (₺)') + '<div class="grid">';
      for (const k in BANK.loans) { const L = BANK.loans[k]; h += `<div class="card"><b>${L.name}</b><div>Yıllık faiz: %${Math.round(L.rate * 100)}</div><div>Vade: ${L.term} gün</div><div class="muted">${L.desc}</div><div>Limit: <b>${fmt(loanLimit(k))}</b></div><button class="btn primary small" data-act="loan" data-arg="${k}">Kredi Çek</button></div>`; }
      h += '</div><h4>Aktif Krediler</h4>';
      if (!S.bank.loans.length) h += '<p class="muted">Aktif kredin yok.</p>';
      else { h += '<table class="tbl"><tr><th>Kredi</th><th>Borç</th><th>Vade</th><th></th></tr>'; for (const L of S.bank.loans) { const left = L.due - dayAbs(); h += `<tr><td>${L.name}<br><small class="muted">Anapara ${fmt(L.principal)}</small></td><td>${fmt(L.bal)}</td><td class="${left < 0 ? 'bad' : left <= 3 ? 'warn' : ''}">${left < 0 ? `${-left} gün gecikti!` : left + ' gün'}</td><td><button class="btn small" data-act="repay" data-arg="${L.id}">Öde</button></td></tr>`; } h += '</table>'; }
      return h + `<p class="muted">⚠️ Vadesi geçen kredilere %${Math.round(BANK.lateRate * 100)} gecikme faizi uygulanır. 7 gün sonra icra başlar ve banka varlıklarına el koyar!</p>`;
    } },
    { id: 'ins', label: 'Sigorta', render: () => `<div class="card wide"><div class="big">🛡️</div><b>TARSİM Devlet Destekli Tarım Sigortası</b>
      <p>Dolu ve fırtınanın ekinlere verdiği zararın <b>%70'ini</b> öder.<br>Prim: ${fmt(BANK.insurancePerDa * S.infl)}/dekar/yıl • Arazin: ${fmtN(ownedDekar())} dekar</p>
      ${insured() ? `<p class="good">Poliçen aktif. Kalan: ${S.insuranceUntil - dayAbs()} gün</p>` : `<button class="btn primary" data-act="insure">Poliçe Al (${fmt(insuranceCost())} / 1 yıl)</button>`}</div>` },
    { id: 'his', label: 'Hareketler', render: () => '<table class="tbl">' + (S.bank.history.slice(0, 50).map(t => `<tr><td><small>Gün ${t.day}</small></td><td>${t.d}</td><td class="${t.a >= 0 ? 'good' : 'bad'}">${t.a >= 0 ? '+' : ''}${fmt(t.a)}</td></tr>`).join('') || '<tr><td>Henüz işlem yok.</td></tr>') + '</table>' },
  ] });
}

function tapuMenu() {
  openModal({ title: '📜 Tapu Müdürlüğü', tabs: [
    { id: 'list', label: 'Parseller', render: () => {
      let h = `<canvas id="mm" width="528" height="296" class="minimap"></canvas>
        <p class="muted">Arazi değeri; alan, toprak verimi ve <b>eğime</b> göre belirlenir. %1-3 eğim idealdir (iyi drenaj). Düz arazide (%0) yağmurda su birikir; eğim arttıkça makineler zorlanır, yakıt/aşınma artar, erozyon olur ve verim düşer — bu yüzden fiyat ucuzlar. Alımda %4 tapu harcı, satışta %4 masraf vardır.</p>
        <table class="tbl"><tr><th>Parsel</th><th>Alan</th><th>Eğim</th><th>Verim</th><th>Değer</th><th></th></tr>`;
      World.parcels.forEach((p, i) => {
        const v = landValue(p), own = S.owned[i];
        const sc = p.slope >= 10 ? 'bad' : p.slope >= 6 || p.slope === 0 ? 'warn' : 'good';
        h += `<tr class="${own ? 'ownrow' : ''}"><td><b>P${p.no}</b>${own ? ' ✅' : ''}</td><td>${fmtN(parcelArea(p))} da</td><td class="${sc}">%${p.slope}</td><td>${Math.round(p.quality * 100)}%</td><td>${fmt(v)}<br><small class="muted">${fmt(v / parcelArea(p))}/da</small></td>
          <td>${own ? (i === 0 ? '<small class="muted">Ev parseli</small>' : `<button class="btn small" data-act="sellLand" data-arg="${i}">Sat (${fmt(v * 0.96)})</button>`) : `<button class="btn small primary" data-act="buyLand" data-arg="${i}">Al (${fmt(v * 1.04)})</button>`}</td></tr>`;
      });
      return h + '</table>';
    }, after: () => { const c = $('mm'); if (c) drawMinimap(c, true); } },
  ] });
}

function machineRow(o, isVeh) {
  const m = MACHINES[o.type];
  const sc = serviceCost(o);
  return `<div class="card wide"><b>${m.name}</b>${o.rented ? ' <span class="muted">(kiralık)</span>' : ''}
    <div>Durum: ${bar(o.cond)} %${Math.round(o.cond)}</div>
    ${isVeh ? `<div>Motor saati: ${fmtN(o.hours)} s • Yağ değişimi: ${o.hours > o.oilAt ? '<span class="bad">GECİKTİ</span>' : `${fmtN(o.oilAt - o.hours)} s kaldı`}</div><div>Yakıt: ${fmtN(o.fuel)}/${m.fuelCap} L</div>` : ''}
    ${o.broken ? `<div class="bad">⚠️ Arıza: ${o.broken.n}</div>` : '<div class="good">Arıza yok</div>'}
    <div class="btnrow">
      ${o.broken ? `<button class="btn primary small" data-act="repair" data-arg="${o.id}">🔧 Onar (${fmt(P(o.broken.c))})</button>` : ''}
      ${sc > 0 ? `<button class="btn small" data-act="service" data-arg="${o.id}">🛠️ Bakım → %100 (${fmt(sc)})</button>` : ''}
      ${(S.parts.tamir_kiti || 0) > 0 && (o.broken || o.cond < 99) ? `<button class="btn small primary" data-act="useKit" data-arg="${o.id}">🧰 Tamir Takımı (${S.parts.tamir_kiti})</button>` : ''}
      ${isVeh ? `<button class="btn small" data-act="oil" data-arg="${o.id}">🛢️ Yağ değişimi (${fmt(P(4500))})</button>` : ''}
      ${isVeh && (S.parts.yag_filtre || 0) > 0 ? `<button class="btn small" data-act="useOilPart" data-arg="${o.id}">🛢️ Yedek Yağ Kullan (${S.parts.yag_filtre})</button>` : ''}
    </div></div>`;
}
function tamirMenu() {
  openModal({ title: '🔧 Tamirhane', tabs: [
    { id: 'my', label: 'Makinelerim', render: () => {
      let h = '<p class="muted">Düşük durumdaki makineler daha sık arıza yapar. Yağ değişimi geciken motor iki kat hızlı aşınır. Mazot almak için yanındaki <b>Akaryakıt İstasyonu</b>\'na uğra.</p>';
      S.vehicles.forEach(v => h += machineRow(v, true)); S.implements.forEach(v => h += machineRow(v, false));
      return h;
    } },
    { id: 'buy', label: 'Satın Al', render: () => {
      const cat = UI.shopCat || 'traktor';
      const cats = [
        ['traktor', '🚜 Traktör & Biçer'],
        ['plow',    '⛏️ Pulluklar'],
        ['seed',    '🌱 Mibzerler'],
        ['spray',   '🧪 Pülverizatörler'],
        ['trailer', '🚛 Römorklar'],
        ['header',  '🌾 Biçer Başlıkları'],
      ];
      let h = townBanner('makine') + `<div class="btnrow">${cats.map(([id, lbl]) => `<button class="btn small ${cat === id ? 'primary' : ''}" data-act="shopCat" data-arg="${id}">${lbl}</button>`).join('')}</div><div class="grid">`;
      for (const k in MACHINES) {
        const m = MACHINES[k];
        if (cat === 'traktor') {
          if (m.kind === 'implement') continue;
          const n = S.vehicles.filter(v => v.type === k && !v.rented).length;
          h += `<div class="card"><div class="big">${m.kind === 'harvester' ? '🌾' : '🚜'}</div><b>${m.name}</b><div class="muted">${m.desc}</div><div>⚡ ${m.hp} HP • Depo: ${m.fuelCap} L${m.grainCap ? ` • 🌾 ${fmtN(m.grainCap)} kg` : ''}</div><div>Sende: ${n}</div><div><b>${fmt(PT(m.price, 'makine'))}</b></div><button class="btn small primary" data-act="buyMachine" data-arg="${k}">Satın Al</button></div>`;
        } else {
          if (m.kind !== 'implement' || m.op !== cat) continue;
          const n = S.implements.filter(v => v.type === k).length;
          const ic = cat === 'plow' ? '⛏️' : cat === 'seed' ? '🌱' : cat === 'trailer' ? '🚛' : cat === 'header' ? '🌾' : '🧪';
          const spec = cat === 'trailer'
            ? `📦 ${fmtN(m.cap)} kg • Min <b>${m.minHp} HP</b>`
            : cat === 'header'
              ? `${m.crops.map(c => CROPS[c].icon).join('')} ${m.width} sıra • Min <b>${m.minHp} HP</b>`
              : `📏 ${m.width} sıra • Min <b>${m.minHp} HP</b>`;
          h += `<div class="card"><div class="big">${ic}</div><b>${m.name}</b><div class="muted">${m.desc}</div><div>${spec}</div><div>Sende: ${n}</div><div><b>${fmt(PT(m.price, 'makine'))}</b></div><button class="btn small primary" data-act="buyMachine" data-arg="${k}">Satın Al</button></div>`;
        }
      }
      return h + '</div>';
    } },
    { id: 'sell', label: 'Sat', render: () => {
      let h = '<table class="tbl"><tr><th>Makine</th><th>Durum</th><th>Değer</th><th></th></tr>';
      [...S.vehicles.filter(v => !v.rented), ...S.implements].forEach(o => h += `<tr><td>${MACHINES[o.type].name}</td><td>%${Math.round(o.cond)}${o.broken ? ' ⚠️' : ''}</td><td>${fmt(Math.max(0, machineValue(o)))}</td><td><button class="btn small" data-act="sellMachine" data-arg="${o.id}">Sat</button></td></tr>`);
      return h + '</table><p class="muted">İkinci el değeri duruma göre belirlenir; arızalıysa onarım bedeli düşülür.</p>';
    } },
    { id: 'parts', label: '🧰 Yedek Parça', render: () => {
      let h = '<p class="muted">Yedek parçalar yanında durur. Tarlada arıza çıkınca seyyar tamirciye para vermeden kendin anında onarabilirsin!</p><div class="grid">';
      for (const k in SPARE_PARTS) {
        const sp = SPARE_PARTS[k];
        h += `<div class="card"><div class="big">${sp.icon}</div><b>${sp.name}</b><div class="muted">${sp.desc}</div><div>Stok: <b>${S.parts[k] || 0}</b></div><div><b>${fmt(P(sp.price))}</b></div><button class="btn small primary" data-act="buyPart" data-arg="${k}">Satın Al</button></div>`;
      }
      return h + '</div>';
    } },
    { id: 'mod', label: '🎨 Boya & Tekerlek', render: () => {
      const trs = S.vehicles.filter(v => MACHINES[v.type].kind === 'tractor' && !v.rented);
      if (!trs.length) return '<p>Modifiye edilecek kendi traktörün yok.</p>';
      let h = '';
      for (const v of trs) {
        const m = MACHINES[v.type], curCol = v.paint || m.color, curW = v.wheels || 'standart';
        h += `<div class="card wide"><b>🚜 ${m.name}</b>
          <div class="opt-row"><b>🎨 Boya (${fmt(P(8500))}+):</b> <div class="swatches">${TRACTOR_PAINTS.map(pt => `<button class="swatch ${curCol === pt.col ? 'sel' : ''}" style="background:${pt.col}" data-act="paintTractor" data-arg="${v.id}|${pt.id}" title="${pt.name} (${fmt(P(pt.price))})"></button>`).join('')}</div></div>
          <div style="margin-top:6px"><b>🛞 Tekerlek &amp; Jant:</b></div>
          <div class="grid">${Object.keys(TRACTOR_WHEELS).map(wk => {
            const w = TRACTOR_WHEELS[wk], active = curW === wk;
            return `<div class="card ${active ? 'selc' : ''}"><b>${w.name}</b><div class="muted">${w.desc}</div><div>${active ? '<span class="good">✔ Takılı</span>' : (w.price ? `<b>${fmt(P(w.price))}</b>` : 'Ücretsiz')}</div>${active ? '' : `<button class="btn small primary" data-act="wheelTractor" data-arg="${v.id}|${wk}">Tak</button>`}</div>`;
          }).join('')}</div></div>`;
      }
      return h;
    } },
    { id: 'rent', label: 'Kiralama', render: () => {
      let h = townBanner('makine') + '<p class="muted">Traktörleri ve biçerdöveri günlük veya haftalık (%20 indirimli) kiralayabilirsin. Kiralanan araç yakıtı dolu olarak Garajına gelir.</p><div class="grid">';
      for (const k in MACHINES) {
        const m = MACHINES[k]; if (m.kind === 'implement') continue;
        const d1 = rentDailyPrice(k), d7 = Math.round(d1 * 7 * 0.8);
        h += `<div class="card"><div class="big">${m.kind === 'harvester' ? '🌾' : '🚜'}</div><b>${m.name}</b>
          <div class="muted">⚡ ${m.hp} HP • Depo: ${m.fuelCap} L</div>
          <div>Günlük: <b>${fmt(d1)}</b><br>Haftalık: <b>${fmt(d7)}</b></div>
          <div class="btnrow">
            <button class="btn small primary" data-act="rentMachine" data-arg="${k}|1">1 Gün</button>
            <button class="btn small" data-act="rentMachine" data-arg="${k}|7">7 Gün</button>
          </div></div>`;
      }
      return h + '</div>';
    } },
  ] });
}

function istasyonMenu() {
  const tw = UI.town || 1;
  const lp = PT(FUEL_PRICE * 100, 'mazot', tw) / 100;
  openModal({ title: `⛽ ${TOWN_NAMES[tw]} Akaryakıt`, tabs: [
    { id: 'veh', label: '🚜 Araca Dolum', render: () => {
      let h = townBanner('mazot') + `<p>Güncel mazot fiyatı: <b>${fmtN(lp, 2)} ₺/L</b></p>`;
      for (const v of S.vehicles) {
        const m = MACHINES[v.type], need = Math.max(0, m.fuelCap - v.fuel);
        h += `<div class="card wide"><b>${m.name}</b>${v.rented ? ' <span class="muted">(kiralık)</span>' : ''}
          <div>⛽ ${bar(v.fuel / m.fuelCap * 100, '#f2994a')} ${fmtN(v.fuel, 1)} / ${m.fuelCap} L</div>
          <div class="btnrow">
            <button class="btn small" data-act="fillVeh" data-arg="${v.id}|20">+20 L (${fmt(PT(FUEL_PRICE * Math.min(20, need), 'mazot', tw))})</button>
            <button class="btn small primary" data-act="fillVeh" data-arg="${v.id}|fill">⛽ Fullet (${fmt(PT(FUEL_PRICE * need, 'mazot', tw))})</button>
          </div></div>`;
      }
      return h + '<p class="muted">Traktörle doğrudan istasyonun önüne gelip inmeden de yakıt alabilirsin!</p>';
    } },
    { id: 'tank', label: '🛢️ Çiftlik Deposu', render: () => townBanner('mazot') + `<p>Mazot: <b>${fmtN(lp, 2)} ₺/L</b></p><p>Çiftlik yakıt deposu: ${bar(S.fuelTank / S.fuelTankMax * 100, '#f2994a')} ${fmtN(S.fuelTank)} / ${S.fuelTankMax} L</p>
      <div class="btnrow"><button class="btn" data-act="buyFuel" data-arg="100">+100 L</button><button class="btn" data-act="buyFuel" data-arg="500">+500 L</button><button class="btn primary" data-act="buyFuel" data-arg="fill">Depoyu Doldur</button></div>
      <p class="muted">Çiftlik deposundaki mazotu Garaj'dan araçlarına aktarabilirsin.</p>` },
  ] });
}

function garageMenu() {
  openModal({ title: '🏚️ Garaj & Depo', tabs: [
    { id: 'veh', label: '🚜 Araçlarım', render: () => {
      const cat = UI.garVehCat || 'tractor';
      const trN = S.vehicles.filter(v => MACHINES[v.type].kind === 'tractor').length;
      const hvN = S.vehicles.filter(v => MACHINES[v.type].kind === 'harvester').length;
      let h = `<p>⛽ Çiftlik deposu: ${bar(S.fuelTank / S.fuelTankMax * 100, '#f2994a')} ${fmtN(S.fuelTank)} L <span class="muted">(Akaryakıt İstasyonu'ndan mazot al)</span></p>
        <div class="btnrow">
          <button class="btn small ${cat === 'tractor' ? 'primary' : ''}" data-act="garVehCat" data-arg="tractor">🚜 Traktörler (${trN})</button>
          <button class="btn small ${cat === 'harvester' ? 'primary' : ''}" data-act="garVehCat" data-arg="harvester">🌾 Biçerdöverler (${hvN})</button>
        </div>`;
      const list = S.vehicles.filter(v => MACHINES[v.type].kind === cat);
      if (!list.length) h += `<p class="muted">Bu kategoride aracın yok. Tamirhane'den satın alabilir veya kiralayabilirsin.</p>`;
      for (const v of list) {
        const m = MACHINES[v.type];
        const cur = v.attached ? getImpl(v.attached) : null;
        h += `<div class="card wide">
          <div class="ch-head"><b>${m.name}</b>${v.rented ? ` <span class="warn">(Kiralık: ${Math.max(0, v.rentUntil - dayAbs() + 1)} gün)</span>` : ''} ${v.stored ? '<span class="muted">🏚️ Garajda</span>' : '<span class="good">☀️ Dışarıda</span>'}</div>
          <div>⛽ ${bar(v.fuel / m.fuelCap * 100, '#f2994a')} ${fmtN(v.fuel)}/${m.fuelCap} L • 🔧 %${Math.round(v.cond)} ${v.broken ? `<span class="bad">⚠️ ${v.broken.n}</span>` : ''}</div>
          <div class="btnrow">
            <button class="btn small ${v.stored ? 'primary' : ''}" data-act="toggleStoreVeh" data-arg="${v.id}">${v.stored ? '🚪 Dışarı Çıkar' : '🏚️ Garaja Kaldır'}</button>
            <button class="btn small" data-act="refuel" data-arg="${v.id}">⛽ Yakıt Doldur</button>
            ${!v.stored ? `<button class="btn small" data-act="bringVeh" data-arg="${v.id}">🚛 Çekici (${fmt(P(2500))})</button>` : ''}
          </div>`;
        h += `<div>Takılı ${m.kind === 'harvester' ? 'başlık' : 'ekipman'}: <b>${cur ? MACHINES[cur.type].name : 'Yok'}</b> ${cur ? `<button class="btn small" data-act="detach" data-arg="${v.id}">Sök</button>` : ''}</div>`;
        h += '</div>';
      }
      return h + '<p class="muted">💡 Garajdaki araçlar fırtınadan hiç zarar görmez.</p>';
    } },
    { id: 'imp', label: '🔩 Ekipmanlarım', render: () => {
      const cat = UI.garImpCat || 'plow';
      const cats = [
        ['plow',    '⛏️ Pulluklar'],
        ['seed',    '🌱 Mibzerler'],
        ['spray',   '🧪 Pülverizatörler'],
        ['trailer', '🚛 Römorklar'],
        ['header',  '🌾 Başlıklar'],
      ];
      let h = `<div class="btnrow">${cats.map(([id, lbl]) => {
        const cnt = S.implements.filter(i => MACHINES[i.type] && MACHINES[i.type].op === id).length;
        return `<button class="btn small ${cat === id ? 'primary' : ''}" data-act="garImpCat" data-arg="${id}">${lbl} (${cnt})</button>`;
      }).join('')}</div>`;
      const list = S.implements.filter(i => MACHINES[i.type] && MACHINES[i.type].op === cat);
      if (!list.length) return h + '<p class="muted">Bu kategoride ekipmanın yok. Tamirhane → Satın Al bölümünden alabilirsin.</p>';
      for (const imp of list) {
        const att = isAttached(imp.id);
        const cg = imp.cargo && imp.cargo.kg > 0.1 ? imp.cargo : null;
        h += `<div class="card wide">
          <div class="ch-head"><b>🔩 ${MACHINES[imp.type].name}</b> ${att ? '<span class="good">🔗 Traktöre takılı</span>' : imp.stored ? '<span class="muted">🏚️ Garajda</span>' : '<span class="good">☀️ Dışarıda</span>'}</div>
          <div>🔧 Durum: ${bar(imp.cond)} %${Math.round(imp.cond)} ${imp.broken ? `<span class="bad">⚠️ ${imp.broken.n}</span>` : ''}</div>
          ${cg ? `<div class="good">🌾 Yüklü: ${fmtN(cg.kg)} kg ${CROPS[cg.crop].name}</div>` : ''}
          <div class="btnrow">
            ${cg ? `<button class="btn small primary" data-act="unloadImp" data-arg="${imp.id}">🌾 Depoya Boşalt</button>` : ''}
            ${att ? '' : `<button class="btn small ${imp.stored ? 'primary' : ''}" data-act="toggleStoreImp" data-arg="${imp.id}">${imp.stored ? '🚪 Dışarı Çıkar' : '🏚️ Garaja Kaldır'}</button>`}
          </div></div>`;
      }
      return h;
    } },
  ] });
}

// ---------- Telefon menüsü ----------
function phoneMenu() {
  openModal({ title: '📱 Telefon', tabs: [
    { id: 'st', label: 'Durum', render: statusHtml },
    { id: 'inv', label: 'Envanter', render: () => {
      let h = '<h4>Ürünler</h4><div class="chips">';
      for (const k in S.inv) if (S.inv[k] > 0) { const it = itemInfo(k); h += `<span class="chip">${it.icon} ${it.name}: ${fmtN(S.inv[k], 1)} ${it.unit}</span>`; }
      h += '</div><h4>Tohumlar (karo)</h4><div class="chips">';
      for (const k in S.seeds) if (S.seeds[k] > 0) h += `<span class="chip">${CROPS[k].icon} ${CROPS[k].name}: ${S.seeds[k]}</span>`;
      h += '</div><h4>Malzemeler</h4><div class="chips">';
      for (const k in S.sup) h += `<span class="chip">${SUPPLIES[k].icon} ${SUPPLIES[k].name}: ${fmtN(S.sup[k], 1)} ${SUPPLIES[k].unit}</span>`;
      h += `<span class="chip">🚿 Sulama kabı: ${S.can}/${S.canMax}</span><span class="chip">⛽ Depo: ${fmtN(S.fuelTank)} L</span><span class="chip">🍖 Mama: ${S.petInv.mama || 0}</span><span class="chip">🎾 Oyuncak: ${S.petInv.oyuncak || 0}</span></div><h4>🧰 Yedek Parçalar</h4><div class="chips">`;
      for (const k in SPARE_PARTS) if ((S.parts[k] || 0) > 0) h += `<span class="chip">${SPARE_PARTS[k].icon} ${SPARE_PARTS[k].name}: ${S.parts[k]}</span>`;
      h += '</div><h4>Süsler</h4><div class="chips">';
      for (const k in S.decorInv) if (S.decorInv[k] > 0) h += `<span class="chip">${DECOR[k].icon} ${DECOR[k].name}: ${S.decorInv[k]}</span>`;
      return h + '</div>';
    } },
    { id: 'wx', label: 'Hava', render: forecastHtml },
    { id: 'map', label: 'Harita', render: () => '<canvas id="mm2" width="528" height="296" class="minimap"></canvas><p class="muted">🔴 Sen • Sol: Hasanbeyli &amp; Çiftlik • Sağ (Köprüler): Çamlık Kasabası &amp; Doğu Tarlaları</p>', after: () => { const c = $('mm2'); if (c) drawMinimap(c, true); } },
    { id: 'bank', label: 'Mobil Banka', render: () => `<p>Mobil bankacılıkla her yerden işlem yapabilirsin.</p><button class="btn primary" data-act="openBank">🏦 Bankayı Aç</button>` },
    { id: 'admin', label: '🛡️ Admin', render: () => `
      <div class="card wide">
        <div class="big">🛡️</div>
        <b>Admin Modu (Test Paneli)</b>
        <p>Durum: ${S.admin ? '<span class="good">AÇIK — Para Sınırsız (∞ ₺)</span>' : '<span class="muted">Kapalı</span>'}</p>
        <p class="muted">Admin modu açıkken hiçbir alışverişte paran azalmaz; kapattığında gerçek nakit bakiyene (${fmt(S.money)}) geri dönersin.</p>
        <button class="btn ${S.admin ? '' : 'primary'}" data-act="toggleAdmin">${S.admin ? '🔒 Admin Modunu Kapat' : '🔓 Admin Modunu Aç (Sınırsız Para)'}</button>
      </div>
      ${S.admin ? `<div class="card wide"><b>⏱️ Zaman Hızı Kademesi</b>
        <div class="btnrow">${[1, 2, 5, 10, 25].map(x => `<button class="btn small ${(S.timeScale || 1) === x ? 'primary' : ''}" data-act="setTimeScale" data-arg="${x}">${x}x</button>`).join('')}</div>
        <b>⚡ Hızlı Test Araçları</b>
        <div class="btnrow">
          <button class="btn small" data-act="adminEnergy">⚡ Enerji Fulle</button>
          <button class="btn small" data-act="adminGrow">🌾 Ekinleri Büyüt</button>
          <button class="btn small" data-act="adminNextDay">⏩ +1 Gün İlerle</button>
        </div>
        <div class="btnrow">
          <button class="btn small" data-act="adminWeather" data-arg="gunesli">☀️ Güneşli</button>
          <button class="btn small" data-act="adminWeather" data-arg="yagmurlu">🌧️ Yağmurlu</button>
          <button class="btn small" data-act="adminWeather" data-arg="firtina">⛈️ Fırtına</button>
          <button class="btn small" data-act="adminWeather" data-arg="kar">❄️ Karlı</button>
        </div></div>` : ''}` },
    { id: 'game', label: 'Oyun', render: () => `<div class="btnrow"><button class="btn primary" data-act="save">💾 Kaydet</button><button class="btn" data-act="newGame">🆕 Yeni Oyun</button></div>${helpHtml()}` },
  ] });
}
function helpHtml() {
  return `<h4>Nasıl Oynanır?</h4><ul class="help">
    <li>🕹️ <b>Hareket:</b> Sol alttaki joystick (klavye: WASD / ok tuşları). 🏃 düğmesi (klavye: Shift veya C) ile hızlı koşabilirsin.</li>
    <li>✋ <b>Eylem:</b> Seçili aracı kullan / kapıya gir / ekipmanı indir-kaldır (klavye: Boşluk)</li>
    <li>🚜 <b>Bin/İn:</b> Araca yaklaş ve bas (klavye: E)</li>
    <li>🔩 <b>Ekipman Tak/Bırak (🔩 / F):</b> Depodaki pulluk, mibzer ve pülverizatöre yanaşıp 🔩 / F tuşuyla takabilir veya bırakabilirsin.</li>
    <li>🔢 Alttaki çubuktan alet seç (klavye: 1-9). Tohum ve Süs'e tekrar dokununca seçim açılır.</li>
    <li>🌾 Döngü: <b>Sür → (Gübrele) → Ek → Sula → Bekle → Biç → Markette Sat</b></li>
    <li>🚜 Traktör + Pulluk: 3 sıra sürer. Mibzer: 3 sıra eker. Pülverizatör: ilaç/gübre. Biçerdöver: hasat.</li>
    <li>💧 Yağmur yağan günler tarlalar kendiliğinden sulanır. 4 gün susuz kalan ekin ölür.</li>
    <li>⏱️ 7 gerçek saniye = 10 oyun dakikası. Bir gün ~14 dakika. Saat 02:00'de bayılırsın!</li>
    <li>🔧 Makineler aşınır ve aniden arızalanır. Tamirhanede bakım, onarım ve yağ değişimi yap.</li>
    <li>🏦 Banka: mevduat faizi kazan, kredi çek, TARSİM ile dolu/fırtınaya karşı sigortalan.</li>
    <li>📜 Tapu: yeni parsel al. Eğim arazinin fiyatını, verimini ve makine aşınmasını etkiler.</li></ul>`;
}

// ---------- Başlangıç ekranı ----------
function showStart() {
  const s = $('start-screen');
  s.classList.remove('hidden');
  $('btn-continue').style.display = hasSave() ? '' : 'none';
}

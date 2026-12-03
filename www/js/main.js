'use strict';
// ================== GİRİŞ, KONTROLLER VE OYUN DÖNGÜSÜ ==================
function getMoveVector() {
  let x = 0, y = 0;
  if (G.keys['KeyA'] || G.keys['ArrowLeft']) x -= 1;
  if (G.keys['KeyD'] || G.keys['ArrowRight']) x += 1;
  if (G.keys['KeyW'] || G.keys['ArrowUp']) y -= 1;
  if (G.keys['KeyS'] || G.keys['ArrowDown']) y += 1;
  if (Math.hypot(G.joy.x, G.joy.y) > 0.15) { x = G.joy.x; y = G.joy.y; }
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  return { x, y };
}

function initControls() {
  // Klavye
  window.addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    G.keys[e.code] = true;
    if (e.code === 'Escape') {
      if (G.modalOpen) closeModal();
      else if (G.running) phoneMenu();
      return;
    }
    if (!G.running || G.modalOpen) return;
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); doAction(); }
    else if (e.code === 'KeyE') { e.preventDefault(); toggleVehicle(); }
    else if (e.code === 'KeyC') { e.preventDefault(); toggleRun(); }
    else if (e.code === 'KeyF') { e.preventDefault(); toggleAttach(); }
    else if (e.code === 'KeyT' && S.inVehicle) { e.preventDefault(); toggleTow(); }
    else if (e.code === 'KeyH' && S.inVehicle && !e.repeat) { e.preventDefault(); SFX.hornStart(); }
    else if (e.code === 'KeyM' || e.code === 'Tab') { e.preventDefault(); phoneMenu(); }
    else if (e.code.startsWith('Digit')) {
      const idx = parseInt(e.code.slice(5), 10) - 1;
      if (!S.inVehicle && idx >= 0 && idx < TOOLS.length) selectTool(TOOLS[idx].id);
    }
  });
  window.addEventListener('keyup', e => {
    G.keys[e.code] = false;
    if (e.code === 'KeyH') SFX.hornStop();
  });
  window.addEventListener('blur', () => { G.keys = {}; G.joy.x = 0; G.joy.y = 0; resetStick(); SFX.hornStop(); });

  // Sanal Joystick (Dokunmatik + Fare)
  const joy = $('joystick');
  const knob = $('joy-knob');
  let activeId = null;

  function resetStick() {
    G.joy.x = 0; G.joy.y = 0;
    if (knob) knob.style.transform = 'translate(-50%, -50%)';
  }
  function updateStick(clientX, clientY) {
    const r = joy.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const maxR = r.width * 0.38;
    let dx = clientX - cx, dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) { dx = dx / d * maxR; dy = dy / d * maxR; }
    G.joy.x = dx / maxR; G.joy.y = dy / maxR;
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }

  joy.addEventListener('pointerdown', e => {
    e.preventDefault();
    activeId = e.pointerId;
    joy.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  });
  joy.addEventListener('pointermove', e => {
    if (e.pointerId !== activeId) return;
    e.preventDefault();
    updateStick(e.clientX, e.clientY);
  });
  const endJoy = e => {
    if (e.pointerId !== activeId) return;
    activeId = null;
    resetStick();
  };
  joy.addEventListener('pointerup', endJoy);
  joy.addEventListener('pointercancel', endJoy);

  // Mobil Eylem Düğmeleri
  let actionInterval = null;
  const actBtn = $('btn-action');
  actBtn.addEventListener('pointerdown', e => {
    e.preventDefault();
    doAction();
    if (!S || S.inVehicle || G.prompt) return;
    clearInterval(actionInterval);
    actionInterval = setInterval(() => {
      if (!G.running || G.modalOpen || S.inVehicle || G.prompt) { clearInterval(actionInterval); return; }
      doAction();
    }, 240);
  });
  const stopAct = () => { clearInterval(actionInterval); actionInterval = null; };
  actBtn.addEventListener('pointerup', stopAct);
  actBtn.addEventListener('pointercancel', stopAct);
  actBtn.addEventListener('pointerleave', stopAct);

  $('btn-vehicle').addEventListener('click', e => { e.preventDefault(); toggleVehicle(); });
  $('btn-run').addEventListener('click', e => { e.preventDefault(); toggleRun(); });
  $('btn-attach').addEventListener('click', e => { e.preventDefault(); toggleAttach(); });
  const towBtn = $('btn-tow');
  if (towBtn) towBtn.addEventListener('click', e => { e.preventDefault(); toggleTow(); });
  const hornBtn = $('btn-horn');
  if (hornBtn) {
    hornBtn.addEventListener('pointerdown', e => { e.preventDefault(); if (S && S.inVehicle) SFX.hornStart(); });
    const stopHorn = () => SFX.hornStop();
    hornBtn.addEventListener('pointerup', stopHorn);
    hornBtn.addEventListener('pointercancel', stopHorn);
    hornBtn.addEventListener('pointerleave', stopHorn);
  }
  $('btn-phone').addEventListener('click', e => { e.preventDefault(); if (G.running && !G.modalOpen) phoneMenu(); });
  const sb = $('btn-sound');
  const vp = $('vol-pop');
  if (sb && vp) {
    SFX.syncUI();
    sb.addEventListener('click', e => { e.preventDefault(); vp.classList.toggle('hidden'); SFX.syncUI(); });
    $('vol-slider').addEventListener('input', e => SFX.setVolume(+e.target.value / 100));
    $('btn-vol-down').addEventListener('click', e => { e.preventDefault(); SFX.setVolume(SFX.volume - 0.15); });
    $('btn-vol-up').addEventListener('click', e => { e.preventDefault(); SFX.setVolume(SFX.volume + 0.15); });
    $('btn-mute').addEventListener('click', e => { e.preventDefault(); SFX.toggleMute(); });
  }
  const unlockOnce = () => {
    SFX.unlock();
    try { if (window.speechSynthesis) window.speechSynthesis.getVoices(); } catch (_) {}
  };
  window.addEventListener('pointerdown', unlockOnce, { once: true });
  window.addEventListener('keydown', unlockOnce, { once: true });
  $('prompt').addEventListener('click', e => {
    e.preventDefault();
    if (!G.running || G.modalOpen) return;
    if (G.prompt && G.prompt.type === 'unload') unloadTrailer(G.prompt.imp);
    else if (G.prompt && G.prompt.type === 'door') openBuilding(G.prompt.b.type, G.prompt.b);
    else if (S.inVehicle && G.nearStuck) toggleTow();
    else if (S.inVehicle && G.nearImp) toggleAttach();
    else if (!S.inVehicle && G.nearVeh) toggleVehicle();
    else if (!S.inVehicle && G.nearPet) openPetMenu(G.nearPet);
  });

  // Başlangıç ekranı düğmeleri
  $('btn-new').onclick = () => openCharCreator();
  $('btn-continue').onclick = () => startGame(true);
}

function startGame(fromSave, customChar) {
  if (fromSave && loadGame()) {
    toast('💾 Kayıtlı çiftlik yüklendi!', 'good');
  } else {
    S = newGameState();
    if (customChar) S.char = customChar;
    saveGame(true);
    toast('🌾 Yeni çiftliğine hoş geldin! Evinden çıkıp traktöre binebilirsin.', 'good');
  }
  $('start-screen').classList.add('hidden');
  G.running = true;
  G.modalOpen = false;
  updateToolbar();
  updateHUD();
}

// Ana döngü
let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - lastT) / 1000);
  lastT = now;
  update(dt);
  render(dt);
  if (G.running) {
    G.hudT += dt;
    if (G.hudT >= 0.15) { G.hudT = 0; updateHUD(); }
  }
  requestAnimationFrame(loop);
}

window.addEventListener('DOMContentLoaded', () => {
  buildWorld();
  initNpcs();
  initRender();
  bindModal();
  initControls();
  showStart();
  // Arka planda canlı harita önizlemesi için geçici durum
  if (!S) S = newGameState();
  requestAnimationFrame(loop);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
});

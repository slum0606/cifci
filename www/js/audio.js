'use strict';
// ================== PROSEDÜREL SES MOTORU (Web Audio API) ==================
const SFX = {
  ctx: null,
  masterOut: null,
  muted: localStorage.getItem('ciftci_muted') === '1',
  volume: (() => { const v = parseFloat(localStorage.getItem('ciftci_vol')); return isNaN(v) ? 0.75 : clamp(v, 0, 1); })(),
  engine: null,
  animalT: 3,

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterOut = this.ctx.createGain();
      this.masterOut.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);
      this.masterOut.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  },

  out() { return this.masterOut || (this.ctx && this.ctx.destination); },

  setVolume(val) {
    this.volume = clamp(val, 0, 1);
    if (this.volume > 0 && this.muted) this.muted = false;
    localStorage.setItem('ciftci_vol', String(this.volume));
    localStorage.setItem('ciftci_muted', this.muted ? '1' : '0');
    if (this.masterOut && this.ctx) {
      this.masterOut.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
    if (this.volume <= 0) this.stopEngine();
    this.syncUI();
  },

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('ciftci_muted', this.muted ? '1' : '0');
    if (this.masterOut && this.ctx) {
      this.masterOut.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
    if (this.muted) {
      this.stopEngine();
      try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (_) {}
    }
    this.syncUI();
  },

  syncUI() {
    const b = document.getElementById('btn-sound');
    if (b) b.textContent = (this.muted || this.volume <= 0.01) ? '🔇' : this.volume <= 0.5 ? '🔉' : '🔊';
    const sl = document.getElementById('vol-slider');
    if (sl) sl.value = Math.round(this.muted ? 0 : this.volume * 100);
    const lb = document.getElementById('vol-pct');
    if (lb) lb.textContent = (this.muted ? 0 : Math.round(this.volume * 100)) + '%';
  },

  // ---------- Köylü Sesli Diyalog (Kadın / Erkek) ----------
  speakNpc(gender, text) {
    if (this.muted || this.volume <= 0.01) return;
    try {
      if (window.speechSynthesis) {
        if (window.speechSynthesis.speaking) return;
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'tr-TR';
        u.volume = clamp(this.volume * 0.9, 0.05, 1);
        u.pitch = gender === 'f' ? rnd(1.28, 1.48) : rnd(0.76, 0.92);
        u.rate = gender === 'f' ? rnd(1.0, 1.1) : rnd(0.92, 1.02);
        const voices = window.speechSynthesis.getVoices() || [];
        const trVoices = voices.filter(v => (v.lang || '').toLowerCase().startsWith('tr'));
        if (trVoices.length) {
          const femHints = /yelda|emel|filiz|seda|female|kadın|woman|ayse/i;
          const maleHints = /tolga|ahmet|mehmet|male|erkek|man|cem/i;
          const match = trVoices.find(v => gender === 'f' ? femHints.test(v.name) : maleHints.test(v.name));
          u.voice = match || trVoices[0];
        }
        window.speechSynthesis.speak(u);
        return;
      }
    } catch (_) {}
    // Yedek yumuşak ses tonu
    this.unlock();
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    const base = gender === 'f' ? 370 : 190;
    o.type = 'triangle';
    o.frequency.setValueAtTime(base, t);
    o.frequency.linearRampToValueAtTime(base * 1.18, t + 0.11);
    o.frequency.linearRampToValueAtTime(base * 0.95, t + 0.22);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.08, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    o.connect(g); g.connect(this.out());
    o.start(t); o.stop(t + 0.25);
  },

  // ---------- Traktör / Biçerdöver Motoru (Gerçekçi Dizel) ----------
  _noiseBuf: null,
  hornNodes: null,
  getNoiseBuf() {
    if (this._noiseBuf || !this.ctx) return this._noiseBuf;
    const c = this.ctx, len = c.sampleRate * 2;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.08 * w) / 1.08; // sıcak kahverengi/egzoz gürültüsü
      data[i] = last * 3.2;
    }
    this._noiseBuf = buf;
    return buf;
  },

  startEngine(isHarvester) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.engine) return;
    const c = this.ctx, t = c.currentTime;

    // Kısa marş alma (2-3 tur çevirme)
    for (let i = 0; i < 3; i++) {
      const st = t + i * 0.13;
      const mo = c.createOscillator(), mg = c.createGain(), mf = c.createBiquadFilter();
      mo.type = 'triangle';
      mo.frequency.setValueAtTime(62 + i * 6, st);
      mo.frequency.linearRampToValueAtTime(92 + i * 8, st + 0.09);
      mf.type = 'lowpass'; mf.frequency.setValueAtTime(220, st);
      mg.gain.setValueAtTime(0.001, st);
      mg.gain.linearRampToValueAtTime(0.08, st + 0.03);
      mg.gain.exponentialRampToValueAtTime(0.001, st + 0.11);
      mo.connect(mf); mf.connect(mg); mg.connect(this.out());
      mo.start(st); mo.stop(st + 0.12);
    }

    // 1) Filtrelenmiş egzoz gürültüsü (dizel "puf-puf" dokusu)
    const noise = c.createBufferSource();
    noise.buffer = this.getNoiseBuf();
    noise.loop = true;

    const exhaustFilter = c.createBiquadFilter();
    exhaustFilter.type = 'lowpass';
    exhaustFilter.frequency.setValueAtTime(160, t);
    exhaustFilter.Q.setValueAtTime(1.4, t);

    // 2) Derin sub-bas silindir vuruşu (elektronik vızıltı yok)
    const sub = c.createOscillator();
    sub.type = 'triangle';
    const base = isHarvester ? 30 : 35;
    sub.frequency.setValueAtTime(base, t);

    const subFilter = c.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.setValueAtTime(95, t);

    const subGain = c.createGain();
    subGain.gain.setValueAtTime(0.55, t);

    // 3) Silindir ateşleme darbesi (pat-pat-pat ritmi)
    const chug = c.createOscillator();
    chug.type = 'sine';
    chug.frequency.setValueAtTime(isHarvester ? 7.5 : 9.0, t);

    const chugAmp = c.createGain();
    chugAmp.gain.setValueAtTime(0.45, t);

    const pulseGain = c.createGain();
    pulseGain.gain.setValueAtTime(0.55, t);

    const master = c.createGain();
    master.gain.setValueAtTime(0.001, t);
    master.gain.linearRampToValueAtTime(0.11, t + 0.45);

    chug.connect(chugAmp);
    chugAmp.connect(pulseGain.gain);

    noise.connect(exhaustFilter);
    exhaustFilter.connect(pulseGain);

    sub.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(pulseGain);

    pulseGain.connect(master);
    master.connect(this.out());

    noise.start(t); sub.start(t); chug.start(t);
    this.engine = { noise, sub, chug, exhaustFilter, master, base };
  },

  updateEngine(v, active) {
    if (this.muted || !active || !v) {
      if (this.engine) this.stopEngine();
      return;
    }
    if (!this.engine) this.startEngine(MACHINES[v.type].kind === 'harvester');
    if (!this.engine || !this.ctx) return;
    const e = this.engine, t = this.ctx.currentTime;
    const kmh = clamp(v.kmh || 0, 0, 45);
    const rev = kmh / 40;
    const workLoad = v.lowered && v.moving ? 1 : 0;
    e.sub.frequency.setTargetAtTime(e.base + rev * 26 + workLoad * 6, t, 0.09);
    e.chug.frequency.setTargetAtTime(8.5 + rev * 14 + workLoad * 3.5, t, 0.09);
    e.exhaustFilter.frequency.setTargetAtTime(145 + rev * 210 + workLoad * 75, t, 0.09);
    const vol = v.fuel <= 0 ? 0.001 : (0.09 + rev * 0.065 + workLoad * 0.035);
    e.master.gain.setTargetAtTime(vol, t, 0.1);
  },

  stopEngine() {
    this.hornStop();
    if (!this.engine) return;
    const e = this.engine;
    this.engine = null;
    try {
      const t = this.ctx.currentTime;
      e.master.gain.cancelScheduledValues(t);
      e.master.gain.setTargetAtTime(0.0001, t, 0.05);
      setTimeout(() => {
        try { e.noise.stop(); e.sub.stop(); e.chug.stop(); e.master.disconnect(); } catch (_) {}
      }, 180);
    } catch (_) {}
  },

  // ---------- Traktör Kornası (Çift Tonlu DÜÜT) ----------
  hornStart() {
    if (this.muted || this.hornNodes) return;
    this.unlock();
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const o1 = c.createOscillator(), o2 = c.createOscillator();
    const f = c.createBiquadFilter(), g = c.createGain();
    o1.type = 'sawtooth'; o2.type = 'sawtooth';
    o1.frequency.setValueAtTime(311, t); // Eb4
    o2.frequency.setValueAtTime(392, t); // G4 (klasik çift tonlu traktör/kamyon kornası)
    f.type = 'lowpass'; f.frequency.setValueAtTime(1150, t); f.Q.setValueAtTime(1.8, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.03);
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.out());
    o1.start(t); o2.start(t);
    this.hornNodes = { o1, o2, g, started: t };
  },

  hornStop() {
    if (!this.hornNodes || !this.ctx) return;
    const h = this.hornNodes;
    this.hornNodes = null;
    const t = this.ctx.currentTime;
    const stopAt = Math.max(t + 0.06, h.started + 0.18); // kısa basışta bile net "düt"
    try {
      h.g.gain.setValueAtTime(h.g.gain.value, Math.max(t, stopAt - 0.05));
      h.g.gain.exponentialRampToValueAtTime(0.0001, stopAt);
      h.o1.stop(stopAt + 0.02); h.o2.stop(stopAt + 0.02);
    } catch (_) {}
  },

  // ---------- Hayvan Sesleri ----------
  animal(type, vol = 1) {
    if (this.muted || vol <= 0.02) return;
    this.unlock();
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const v = clamp(vol, 0.05, 1);

    if (type === 'tavuk') {
      // Gıt-gıt-gıdak (2-3 kısa tiz çırpıntı)
      const count = Math.random() < 0.5 ? 2 : 3;
      for (let i = 0; i < count; i++) {
        const st = t + i * 0.14;
        const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
        o.type = 'triangle';
        const p = 680 + i * 65 + rnd(-30, 30);
        o.frequency.setValueAtTime(p, st);
        o.frequency.exponentialRampToValueAtTime(p * 1.38, st + 0.04);
        o.frequency.exponentialRampToValueAtTime(p * 0.72, st + 0.11);
        f.type = 'bandpass'; f.frequency.setValueAtTime(1100, st); f.Q.setValueAtTime(2.5, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.09 * v, st + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.12);
        o.connect(f); f.connect(g); g.connect(this.out());
        o.start(st); o.stop(st + 0.13);
      }
    } else if (type === 'inek') {
      // Derin sıcak "Möööö"
      const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
      o.type = 'sawtooth';
      const base = 138 + rnd(-10, 10);
      o.frequency.setValueAtTime(base * 0.92, t);
      o.frequency.linearRampToValueAtTime(base * 1.08, t + 0.15);
      o.frequency.exponentialRampToValueAtTime(base * 0.78, t + 0.85);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(320, t);
      f.frequency.linearRampToValueAtTime(520, t + 0.2);
      f.frequency.linearRampToValueAtTime(240, t + 0.85);
      f.Q.setValueAtTime(3.2, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11 * v, t + 0.12);
      g.gain.setValueAtTime(0.10 * v, t + 0.55);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      o.connect(f); f.connect(g); g.connect(this.out());
      o.start(t); o.stop(t + 0.92);
    } else if (type === 'koyun' || type === 'keci') {
      // Vibratolu "Meeee" (keçi daha tiz ve kısa)
      const isGoat = type === 'keci';
      const dur = isGoat ? 0.45 : 0.62;
      const o = c.createOscillator(), vib = c.createOscillator(), vg = c.createGain();
      const g = c.createGain(), f = c.createBiquadFilter();
      o.type = 'sawtooth';
      const base = isGoat ? 410 + rnd(-20, 20) : 290 + rnd(-15, 15);
      o.frequency.setValueAtTime(base, t);
      o.frequency.linearRampToValueAtTime(base * 0.86, t + dur);
      vib.frequency.setValueAtTime(isGoat ? 24 : 17, t);
      vg.gain.setValueAtTime(isGoat ? 26 : 18, t);
      vib.connect(vg); vg.connect(o.frequency);
      f.type = 'bandpass'; f.frequency.setValueAtTime(base * 2.1, t); f.Q.setValueAtTime(2.2, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.095 * v, t + 0.05);
      g.gain.setValueAtTime(0.085 * v, t + dur * 0.65);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(f); f.connect(g); g.connect(this.out());
      o.start(t); vib.start(t); o.stop(t + dur + 0.03); vib.stop(t + dur + 0.03);
    }
  },

  // ---------- Evcil Hayvan Sesleri (Köpek Hav / Kedi Miyav) ----------
  pet(type, vol = 1) {
    if (this.muted || this.volume <= 0.01 || vol <= 0.02) return;
    this.unlock();
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, v = clamp(vol, 0.05, 1);
    if (type === 'kopek') {
      // Çift "Hav! Hav!"
      const barks = Math.random() < 0.65 ? 2 : 1;
      for (let i = 0; i < barks; i++) {
        const st = t + i * 0.21;
        const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
        o.type = 'sawtooth';
        const p = 240 + rnd(-20, 20);
        o.frequency.setValueAtTime(p * 1.35, st);
        o.frequency.exponentialRampToValueAtTime(p * 0.62, st + 0.13);
        f.type = 'bandpass'; f.frequency.setValueAtTime(620, st); f.Q.setValueAtTime(1.8, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.16 * v, st + 0.018);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.15);
        o.connect(f); f.connect(g); g.connect(this.out());
        o.start(st); o.stop(st + 0.16);
      }
    } else if (type === 'kedi') {
      // Tatlı "Miyaaav"
      const o = c.createOscillator(), o2 = c.createOscillator();
      const f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'triangle'; o2.type = 'sine';
      const p = 520 + rnd(-25, 35);
      o.frequency.setValueAtTime(p, t);
      o.frequency.linearRampToValueAtTime(p * 1.42, t + 0.16);
      o.frequency.exponentialRampToValueAtTime(p * 0.88, t + 0.52);
      o2.frequency.setValueAtTime(p * 2, t);
      o2.frequency.linearRampToValueAtTime(p * 2.84, t + 0.16);
      o2.frequency.exponentialRampToValueAtTime(p * 1.76, t + 0.52);
      f.type = 'bandpass'; f.frequency.setValueAtTime(1250, t); f.Q.setValueAtTime(1.6, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13 * v, t + 0.07);
      g.gain.setValueAtTime(0.11 * v, t + 0.3);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.54);
      o.connect(f); o2.connect(f); f.connect(g); g.connect(this.out());
      o.start(t); o2.start(t); o.stop(t + 0.56); o2.stop(t + 0.56);
    }
  },

  // ---------- Çevre & Aksiyon Sesleri ----------
  hitch() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    // Metalik "çınk-tık" ekipman kilit sesi
    for (const [dt, fr] of [[0, 240], [0.07, 420]]) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(fr, t + dt);
      o.frequency.exponentialRampToValueAtTime(fr * 0.55, t + dt + 0.08);
      g.gain.setValueAtTime(0.07, t + dt);
      g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.09);
      o.connect(g); g.connect(this.out());
      o.start(t + dt); o.stop(t + dt + 0.1);
    }
  },

  breakdown() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.45);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    o.connect(g); g.connect(this.out());
    o.start(t); o.stop(t + 0.5);
  },

  coin() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    for (const [dt, fr] of [[0, 880], [0.07, 1320]]) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(fr, t + dt);
      g.gain.setValueAtTime(0.06, t + dt);
      g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.14);
      o.connect(g); g.connect(this.out());
      o.start(t + dt); o.stop(t + dt + 0.15);
    }
  },

  updateAmbient(dt) {
    if (!S || this.muted || G.modalOpen || !G.running) return;
    const v = curVehicle();
    this.updateEngine(v, !!v && !G.modalOpen && G.running);

    // Yakındaki hayvanların doğal ortam sesleri
    if (!animalsVisible() || !S.animals.length) return;
    this.animalT -= dt;
    if (this.animalT <= 0) {
      this.animalT = rnd(4.5, 9.5);
      const px = v ? v.x : S.player.x, py = v ? v.y : S.player.y;
      const near = S.animals.filter(a => Math.hypot(a.px - px, a.py - py) < TILE * 18);
      if (near.length) {
        const a = pick(near);
        const dist = Math.hypot(a.px - px, a.py - py) / TILE;
        const vol = clamp(1 - dist / 19, 0.15, 0.85);
        this.animal(a.type, vol);
      }
    }
  },
};

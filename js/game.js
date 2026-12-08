/* =========================================================
   game.js — alur permainan, HUD, suara, dan game loop
   ========================================================= */

/* ---------- Suara (dibuat dengan Web Audio, tanpa file) ---------- */
let audioCtx = null, noiseBuf = null;
const ac = () => audioCtx || (audioCtx = new (window.AudioContext || window.webkitAudioContext)());
function tone(f, dur, type = 'sine', vol = 0.3, delay = 0) {
  const a = ac(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime + delay;
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + dur);
}
function getNoise() {
  if (noiseBuf) return noiseBuf;
  const a = ac(), len = a.sampleRate * 2;
  noiseBuf = a.createBuffer(1, len, a.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
function noise(dur, freq, vol) {
  const a = ac(), src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime;
  src.buffer = getNoise(); f.type = 'lowpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(a.destination);
  src.start(t); src.stop(t + dur);
}
const sfx = {
  hammer: () => { tone(220, 0.12, 'triangle', 0.4); tone(180, 0.12, 'triangle', 0.35, 0.15); },
  wrong: () => tone(130, 0.3, 'sawtooth', 0.12),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'sine', 0.22, i * 0.15)),
  whoosh: () => noise(0.4, 2500, 0.15),
  splash: () => noise(0.5, 900, 0.3),
  bite: () => { tone(880, 0.1, 'square', 0.15); tone(880, 0.1, 'square', 0.15, 0.15); },
  buoy: () => { tone(660, 0.2, 'sine', 0.25); tone(990, 0.3, 'sine', 0.25, 0.15); },
  bump: () => { noise(0.4, 300, 0.4); tone(70, 0.4, 'sine', 0.4); },
};
function startAmbient() {   // suara ombak terus-menerus
  const a = ac(), src = a.createBufferSource();
  src.buffer = getNoise(); src.loop = true;
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
  const g = a.createGain(); g.gain.value = 0.04;
  const lfo = a.createOscillator(), lg = a.createGain();
  lfo.frequency.value = 0.12; lg.gain.value = 0.03;
  lfo.connect(lg).connect(g.gain);
  src.connect(f).connect(g).connect(a.destination);
  src.start(); lfo.start();
}

/* ---------- Animasi sederhana (tween) ---------- */
const tweens = [];
const easeInOut = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
function tween(dur, update, done, ease = easeInOut) { tweens.push({ t: 0, dur, update, done, ease }); }
function runTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t += dt;
    const k = Math.min(1, tw.t / tw.dur);
    tw.update(tw.ease(k));
    if (k >= 1) { tweens.splice(i, 1); if (tw.done) tw.done(); }
  }
}

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg, good = false, ms = 2200) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.toggle('good', good);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

/* ---------- Penanda visual ---------- */
const selBox = new THREE.BoxHelper(parts[0].hit, 0xffd34d);
selBox.visible = false;
scene.add(selBox);

const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 40, 16, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.35, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
beam.visible = false;
scene.add(beam);

const ghostMat = new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
const ghostLineMat = new THREE.LineBasicMaterial({ color: 0xffd34d, transparent: true });
let ghost = null, hintTimer = 0;

/* ---------- Status game ---------- */
const Game = {
  mode: 'start',     // start | walk | sail | fish | anim | fade | modal | pause
  prevMode: 'walk', pausedMode: 'walk',
  step: 0, mistakes: 0, hints: 0, buildTime: 0,
  built: false, launched: false, shipAfloat: false, finished: false,
  fishCaught: 0, modalOpen: false, promptText: '',
  inside: null,          // ruangan rumah yang sedang dimasuki
  infoRead: new Set(),   // papan informasi yang sudah dibaca

  playable() { return ['walk', 'sail', 'fish', 'anim'].includes(this.mode); },
  canLock() { return this.playable(); },
  setPrompt(text) { if (!this.promptText) this.promptText = text; },

  onUnlock() {
    if (!this.modalOpen && this.playable()) {
      this.pausedMode = this.mode;
      this.mode = 'pause';
      $('pauseScreen').classList.remove('hidden');
    }
  },

  openModal(id) {
    this.modalOpen = true;
    this.prevMode = this.mode;
    this.mode = 'modal';
    $(id).classList.remove('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
  },
  closeModal(id) {
    $(id).classList.add('hidden');
    this.modalOpen = false;
    this.mode = this.prevMode;
    lockPointer();
  },

  fade(callback) {
    const prev = this.mode;
    this.mode = 'fade';
    $('fade').classList.add('on');
    setTimeout(() => {
      callback();
      if (this.mode === 'fade') this.mode = prev;
      $('fade').classList.remove('on');
    }, 500);
  },

  updateHUD() {
    $('stBuild').textContent = parts.filter(p => p.placed).length;
    $('stTotal').textContent = parts.length;
    $('stFish').textContent = this.fishCaught;
    $('stBuoy').textContent = Sail.passed;
    $('stBuoyTotal').textContent = buoys.length;
    $('stInfo').textContent = this.infoRead.size;
    $('stInfoTotal').textContent = TOTAL_BOARDS;
  },

  updateObjective() {
    let title, sub;
    if (this.inside) {
      $('objTitle').textContent = this.inside.H.title;
      $('objSub').textContent = 'Dekati papan informasi lalu tekan E untuk membaca. Pintu keluar ada di belakangmu.';
      return;
    }
    if (!this.built) {
      const d = parts[this.step].def;
      title = `Pasang: ${d.name}`; sub = d.clue + ' (H: petunjuk)';
    } else if (!this.launched) {
      title = 'Luncurkan kapal'; sub = 'Dekati Phinisi di pasir lalu tekan E.';
    } else if (this.mode === 'sail' || this.mode === 'fade') {
      if (Sail.passed < buoys.length) {
        title = `Lewati pelampung merah (${Sail.passed}/${buoys.length})`;
        sub = 'W/S: maju/mundur · A/D: belok · Kembali ke dermaga untuk turun.';
      } else {
        title = 'Jelajahi laut bebas'; sub = 'Kembali ke dermaga untuk turun dan memancing.';
      }
    } else if (this.mode === 'fish') {
      title = 'Memancing'; sub = 'Lempar kail ke laut dan tangkap ikan khas perairan Sulawesi.';
    } else {
      title = 'Bebas menjelajah';
      sub = 'Naik kapal di ujung DERMAGA, memancing di TEMPAT MEMANCING, atau masuki rumah panggung untuk mengenal Tana Beru.';
    }
    $('objTitle').textContent = title;
    $('objSub').textContent = sub;
  },

  showCatch(fish, kg) {
    this.fishCaught++;
    $('catchRarity').textContent = fish.rarity;
    $('catchName').textContent = fish.name;
    $('catchWeight').textContent = `Berat: ${kg} kg · Total tangkapan: ${this.fishCaught}`;
    $('catchFact').textContent = fish.fact;
    this.updateHUD();
    this.openModal('catchModal');
  },

  onAllBuoys() {
    if (this.finished) return;
    this.finished = true;
    sfx.win();
    setTimeout(() => {
      const stars = this.mistakes <= 1 && this.hints === 0 ? 3 : (this.mistakes <= 4 && this.hints <= 2 ? 2 : 1);
      $('stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      const m = Math.floor(this.buildTime / 60), s = Math.floor(this.buildTime % 60);
      $('endStats').textContent =
        `Waktu merakit ${m}:${String(s).padStart(2, '0')} · ${this.mistakes} kesalahan · ${this.hints} petunjuk · ${this.fishCaught} ikan ditangkap`;
      this.openModal('endScreen');
    }, 1200);
  },
};

/* ---------- Merakit kapal ---------- */
function clearHint() {
  if (ghost) { shipGroup.remove(ghost); ghost = null; }
  beam.visible = false;
  hintTimer = 0;
}
function giveHint() {
  if (Game.built) return;
  clearHint();
  Game.hints++;
  const p = parts[Game.step];
  ghost = p.inner.clone(true);
  ghost.traverse(o => {
    if (o.isMesh) { o.material = ghostMat; o.castShadow = false; }
    if (o.isLine) o.material = ghostLineMat;
  });
  ghost.position.set(0, 0, 0);
  shipGroup.add(ghost);
  p.pivot.getWorldPosition(beam.position);
  beam.position.y += 20;
  beam.visible = true;
  hintTimer = 4;
  toast('Cahaya kuning menandai bagian yang benar. Bayangan kuning menunjukkan letaknya di kapal.', true, 3000);
}

function placePart(p) {
  Game.mode = 'anim';
  p.moving = true;
  clearHint();
  const from = p.pivot.position.clone(), s0 = p.pivot.scale.x;
  let r0 = p.pivot.rotation.y % (Math.PI * 2);
  if (r0 > Math.PI) r0 -= Math.PI * 2;
  tween(1.2, k => {
    p.pivot.position.lerpVectors(from, p.home, k);
    p.pivot.position.y += Math.sin(Math.PI * k) * 3;
    p.pivot.scale.setScalar(THREE.MathUtils.lerp(s0, 1, k));
    p.pivot.rotation.y = THREE.MathUtils.lerp(r0, 0, k);
  }, () => {
    p.placed = true; p.moving = false;
    sfx.hammer();
    Game.updateHUD();
    $('factTitle').textContent = p.def.name;
    $('factText').textContent = p.def.fact;
    Game.mode = 'walk';
    Game.openModal('factModal');
  });
}

function wrongPart(p) {
  Game.mistakes++;
  sfx.wrong();
  toast('Belum saatnya memasang bagian itu. Baca petunjuk di kiri atas!');
  const base = p.pivot.position.clone();
  p.moving = true;
  tween(0.45, k => { p.pivot.position.x = base.x + Math.sin(k * 40) * 0.15 * (1 - k); },
    () => { p.pivot.position.copy(base); p.moving = false; }, k => k);
}

/* ---------- Meluncurkan kapal (Annyorong Lopi) ---------- */
function launchShip() {
  Game.launched = true;
  Game.mode = 'anim';
  Blockers.splice(Blockers.indexOf(SHIP_BLOCK), 1);
  toast('Annyorong Lopi! Warga bergotong royong mendorong kapal ke laut…', true, 5000);
  sfx.hammer();
  const y0 = shipGroup.position.y;
  tween(6, k => {
    shipGroup.position.z = 26 * k;
    shipGroup.position.y = THREE.MathUtils.lerp(y0, FLOAT_Y, k);
    shipGroup.rotation.x = Math.sin(k * Math.PI) * 0.05;
  }, () => {
    Game.shipAfloat = true;
    sfx.win();
    toast('Phinisi mengapung! Selamat berlayar.', true);
    Game.fade(() => Sail.board());
  });
}

/* ---------- Interaksi saat berjalan ---------- */
const ray = new THREE.Raycaster();
const screenCenter = new THREE.Vector2(0, 0);
let lookedPart = null;

/* ---------- Masuk / keluar rumah ---------- */
function enterHouse(h) {
  Game.fade(() => {
    const R = h.room;
    Game.inside = R;
    Player.pos.set(R.x, 0, R.z + R.hd - 1.0);
    Player.yaw = 0; Player.pitch = -0.05;   // menghadap ke dalam ruangan
    roomLight.position.set(R.x, R.h - 0.6, R.z);
    Game.updateObjective();
  });
}
function exitHouse() {
  const h = Houses[Game.inside.index];
  Game.fade(() => {
    Game.inside = null;
    Player.pos.copy(h.stair).addScaledVector(h.fwd, 0.8);
    Player.pos.y = sandH(Player.pos.x, Player.pos.z);
    Player.yaw = h.H.ry + Math.PI;           // menghadap ke laut
    Game.updateObjective();
  });
}
function showInfo(b) {
  $('infoHouse').textContent = b.house;
  $('infoTitle').textContent = b.title;
  const body = $('infoBody');
  body.innerHTML = '';
  for (const para of b.body) {
    const el = document.createElement('p');
    el.textContent = para;
    body.appendChild(el);
  }
  const fresh = !Game.infoRead.has(b.id);
  Game.infoRead.add(b.id);
  Game.updateHUD();
  if (fresh && Game.infoRead.size === TOTAL_BOARDS) toast('Kamu sudah membaca semua papan informasi. Hebat!', true, 3500);
  Game.openModal('infoModal');
}
function houseInteract() {
  const R = Game.inside;
  ray.setFromCamera(screenCenter, camera);
  const hit = ray.intersectObjects(R.boards, false)[0];
  if (hit && hit.distance < 3.5) {
    const b = hit.object.userData.board;
    Game.setPrompt(`E: Baca "${b.title}"${Game.infoRead.has(b.id) ? ' ✓' : ''}`);
    if (Input.action) { Input.action = false; showInfo(b); }
    return;
  }
  if (Math.hypot(Player.pos.x - R.door.x, Player.pos.z - R.door.z) < 1.6) {
    Game.setPrompt('E: Keluar rumah');
    if (Input.action) { Input.action = false; exitHouse(); }
  }
}

function walkInteract() {
  const p = Player.pos;
  lookedPart = null;
  if (Game.inside) { houseInteract(); return; }

  // 0. masuk rumah panggung
  for (const h of Houses) {
    if (Math.hypot(p.x - h.stair.x, p.z - h.stair.z) < 2.2) {
      Game.setPrompt(`E: Masuk ${h.H.sign}`);
      if (Input.action) { Input.action = false; enterHouse(h); }
    }
  }

  // 1. mengambil bagian kapal
  if (!Game.built) {
    ray.setFromCamera(screenCenter, camera);
    const targets = parts.filter(q => !q.placed && !q.moving).map(q => q.hit);
    const hit = ray.intersectObjects(targets, false)[0];
    if (hit && hit.distance < CFG.REACH) {
      lookedPart = parts[hit.object.userData.part];
      Game.setPrompt('E / Klik: Pasang ke kapal');
      if (Input.action) {
        if (lookedPart === parts[Game.step]) placePart(lookedPart); else wrongPart(lookedPart);
        Input.action = false;
      }
    }
  }

  // 2. meluncurkan kapal
  if (Game.built && !Game.launched && Math.hypot(p.x, p.z) < 10) {
    Game.setPrompt('E: Luncurkan kapal (Annyorong Lopi)');
    if (Input.action) { launchShip(); Input.action = false; }
  }

  // 3. naik kapal di dermaga
  if (Game.shipAfloat && onPier(DOCK, p.x, p.z) && p.z > DOCK.z1 - 8 && Sail.nearDock()) {
    Game.setPrompt('E: Naik ke kapal');
    if (Input.action) { Input.action = false; Game.fade(() => Sail.board()); }
  }

  // 4. memancing
  if (onPier(JETTY, p.x, p.z) && p.z > JETTY.z1 - 3.5) {
    Game.setPrompt('E: Mulai memancing');
    if (Input.action) {
      Input.action = false;
      Game.mode = 'fish';
      Fishing.enter();
      Game.updateObjective();
    }
  } else if (onPier(JETTY, p.x, p.z)) {
    Game.setPrompt('Jalan ke ujung jembatan untuk memancing');
  }
}

/* ---------- Tombol-tombol ---------- */
$('startBtn').onclick = () => {
  ac(); startAmbient();
  $('startScreen').classList.add('hidden');
  $('hud').classList.remove('hidden');
  if (Input.isTouch) $('touchUI').classList.remove('hidden');
  Game.mode = 'walk';
  Game.updateHUD(); Game.updateObjective();
  lockPointer();
};
$('resumeBtn').onclick = () => {
  $('pauseScreen').classList.add('hidden');
  Game.mode = Game.pausedMode;
  lockPointer();
};
$('factBtn').onclick = () => {
  Game.closeModal('factModal');
  Game.step++;
  if (Game.step >= parts.length) {
    Game.built = true;
    toast('Phinisi selesai dirakit! Dekati kapal lalu tekan E untuk meluncurkannya.', true, 4000);
  }
  Game.updateObjective();
};
$('catchBtn').onclick = () => Game.closeModal('catchModal');
$('infoBtn').onclick = () => Game.closeModal('infoModal');
$('continueBtn').onclick = () => { Game.closeModal('endScreen'); Game.updateObjective(); };
$('againBtn').onclick = () => location.reload();

/* ---------- Game loop ---------- */
const clock = new THREE.Clock();
let lastObjMode = '';

function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  Game.promptText = '';

  if (Game.mode !== 'pause') {
    runTweens(dt);
    updateSea(t);

    // bagian kapal yang belum dipasang berputar pelan
    for (const p of parts) if (!p.placed && !p.moving) p.pivot.rotation.y += dt * 0.4;
    // pelampung terombang-ambing
    for (const b of buoys) {
      b.g.position.y = CFG.WATER_Y + Math.sin(t * 1.5 + b.phase) * 0.15;
      b.g.rotation.z = Math.sin(t * 1.1 + b.phase) * 0.08;
    }
    // kapal mengapung saat tidak dikendarai
    if (Game.shipAfloat && Game.mode !== 'sail') {
      shipGroup.position.y = FLOAT_Y + Math.sin(t * 1.2) * 0.12;
      shipGroup.rotation.set(Math.sin(t * 0.9) * 0.035, Sail.heading, Math.sin(t * 0.7) * 0.02);
    }
    // petunjuk
    if (hintTimer > 0) {
      hintTimer -= dt;
      ghostMat.opacity = 0.2 + 0.2 * Math.sin(t * 6);
      beam.material.opacity = 0.25 + 0.15 * Math.sin(t * 6);
      if (hintTimer <= 0) clearHint();
    }

    switch (Game.mode) {
      case 'walk':
        updateWalk(dt);
        walkInteract();
        if (Input.hint) giveHint();
        break;
      case 'anim':
        if (!Game.shipAfloat || !Game.launched) updateLookOnly();
        break;
      case 'fish':
        updateLookOnly();
        Fishing.update(dt, t);
        break;
      case 'sail':
        Sail.update(dt, t);
        break;
    }

    if (!Game.built && Game.playable()) {
      Game.buildTime += dt;
      $('stTime').textContent = `${Math.floor(Game.buildTime / 60)}:${String(Math.floor(Game.buildTime % 60)).padStart(2, '0')}`;
    }
    followSun(Game.mode === 'sail' ? shipGroup.position : Player.pos);
  }

  // perbarui tujuan jika mode berubah
  if (Game.mode !== lastObjMode && Game.mode !== 'modal' && Game.mode !== 'pause') {
    lastObjMode = Game.mode;
    Game.updateObjective();
  }

  // HUD: prompt, kotak pilihan, petunjuk kunci kursor
  const pr = $('prompt');
  pr.textContent = Game.promptText;
  pr.classList.toggle('hidden', !Game.promptText);
  selBox.visible = !!lookedPart && Game.mode === 'walk';
  if (selBox.visible) selBox.setFromObject(lookedPart.hit);
  $('lockHint').classList.toggle('hidden', Input.isTouch || Input.locked || !Game.playable());
  $('crosshair').classList.toggle('hidden', Game.mode === 'sail');

  Input.action = Input.hint = Input.cancel = false;
  renderer.render(scene, camera);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// posisi awal kamera & mulai
updateLookOnly();
followSun(Player.pos);
loop();
$('loadMsg').textContent = 'Siap!';
$('startBtn').disabled = false;

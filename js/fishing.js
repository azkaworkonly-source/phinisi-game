/* =========================================================
   fishing.js — mini game memancing di jembatan kayu
   Alur: lempar kail → tunggu → ikan menyambar (tekan E) →
         tarik ikan (jaga kail di zona hijau)
   ========================================================= */

/* ---------- Joran (menempel di kamera) ---------- */
const fishingRod = new THREE.Group();
{
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.02, 1.6, 6), makeWood(0x3b2a1a));
  pole.position.y = 0.8;
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 12),
    new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.6, roughness: 0.4 }));
  reel.rotation.z = Math.PI / 2; reel.position.set(0.04, 0.25, 0);
  fishingRod.add(pole, reel);
}
const rodTip = new THREE.Object3D();
rodTip.position.set(0, 1.6, 0);
fishingRod.add(rodTip);
fishingRod.position.set(0.32, -0.42, -0.5);
fishingRod.rotation.set(-0.9, 0, -0.15);
fishingRod.visible = false;
camera.add(fishingRod);

/* ---------- Pelampung kail & senar ---------- */
const bobber = new THREE.Group();
{
  const bot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xd8342a }));
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xffffff }));
  bobber.add(bot, top);
}
bobber.visible = false;
scene.add(bobber);

const LINE_N = 16;
const fishLine = new THREE.Line(
  new THREE.BufferGeometry().setFromPoints(Array.from({ length: LINE_N }, () => V())),
  new THREE.LineBasicMaterial({ color: 0xeeeeee, transparent: true, opacity: 0.8 }));
fishLine.frustumCulled = false;
fishLine.visible = false;
scene.add(fishLine);

/* ---------- Logika memancing ---------- */
const Fishing = {
  phase: 'off',   // off | idle | cast | wait | bite | reel
  t: 0, timer: 0,
  from: V(), target: V(),
  fish: null, hook: 0.3, hookV: 0, zone: 0.5, zoneTarget: 0.5, zoneSize: 0.3, zoneSpeed: 0.3, zoneTimer: 0,
  progress: 0.3,

  msg(text, bite = false) {
    $('fishMsg').textContent = text;
    $('fishMsg').classList.toggle('bite', bite);
  },

  enter() {
    this.phase = 'idle';
    fishingRod.visible = true;
    $('fishUI').classList.remove('hidden');
    $('reel').classList.add('hidden');
    this.msg(Input.isTouch ? 'Hadap ke laut, lalu tekan E untuk melempar kail' : 'Hadap ke laut, lalu tekan E / klik untuk melempar kail · Q berhenti');
  },

  exit() {
    this.phase = 'off';
    fishingRod.visible = bobber.visible = fishLine.visible = false;
    $('fishUI').classList.add('hidden');
  },

  cast() {
    const tgt = Player.pos.clone().addScaledVector(lookDir(), 9);
    if (groundAt(tgt.x, tgt.z) !== null || tgt.z < 8) {
      toast('Arahkan pandangan ke laut lepas dulu');
      return;
    }
    this.target.set(tgt.x, CFG.WATER_Y + 0.02, tgt.z);
    rodTip.getWorldPosition(this.from);
    this.phase = 'cast'; this.t = 0;
    bobber.visible = fishLine.visible = true;
    this.msg('Melempar kail…');
    sfx.whoosh();
  },

  pickFish() {
    const total = FISH.reduce((a, f) => a + f.chance, 0);
    let r = Math.random() * total;
    for (const f of FISH) { r -= f.chance; if (r <= 0) return f; }
    return FISH[0];
  },

  startReel() {
    this.fish = this.pickFish();
    const d = this.fish.diff;
    this.zoneSize = [0, 0.36, 0.28, 0.21][d];
    this.zoneSpeed = [0, 0.25, 0.45, 0.7][d];
    this.hook = 0.3; this.hookV = 0; this.zone = 0.5; this.zoneTarget = 0.5; this.zoneTimer = 0;
    this.progress = 0.3;
    this.phase = 'reel';
    $('reel').classList.remove('hidden');
    this.msg(Input.isTouch ? 'Tahan tombol E agar kail tetap di zona hijau!' : 'Tahan klik / Spasi agar kail tetap di zona hijau!');
  },

  finish(caught) {
    $('reel').classList.add('hidden');
    bobber.visible = fishLine.visible = false;
    this.phase = 'idle';
    if (caught) {
      const [a, b] = this.fish.w;
      const kg = (a + Math.random() * (b - a)).toFixed(1);
      sfx.win();
      Game.showCatch(this.fish, kg);
      this.msg('Tekan E untuk melempar kail lagi · Q berhenti');
    } else {
      sfx.wrong();
      this.msg('Yah, ikannya lepas! Tekan E untuk mencoba lagi.');
    }
  },

  update(dt, time) {
    if (Input.cancel) { this.exit(); Game.mode = 'walk'; return; }

    switch (this.phase) {
      case 'idle':
        if (Input.action) this.cast();
        break;

      case 'cast': {
        this.t += dt;
        const k = Math.min(1, this.t / 0.7);
        bobber.position.lerpVectors(this.from, this.target, k);
        bobber.position.y += Math.sin(Math.PI * k) * 3;
        if (k >= 1) {
          this.phase = 'wait';
          this.timer = 2 + Math.random() * 4;
          this.msg('Menunggu ikan menyambar…');
          sfx.splash();
        }
        break;
      }

      case 'wait':
        bobber.position.y = this.target.y + Math.sin(time * 2.5) * 0.04;
        this.timer -= dt;
        if (Input.action) { this.finish(false); this.msg('Terlalu cepat! Ikannya kabur. Tekan E untuk melempar lagi.'); }
        else if (this.timer <= 0) {
          this.phase = 'bite'; this.timer = 1.1;
          this.msg('Ikan menyambar! Tekan E sekarang!', true);
          sfx.bite();
        }
        break;

      case 'bite':
        bobber.position.y = this.target.y - 0.12 + Math.sin(time * 30) * 0.05;
        this.timer -= dt;
        if (Input.action) this.startReel();
        else if (this.timer <= 0) this.finish(false);
        break;

      case 'reel': {
        // kail naik saat ditahan, turun saat dilepas
        this.hookV += (holding() ? 2.6 : -2.2) * dt;
        this.hookV = THREE.MathUtils.clamp(this.hookV, -1.4, 1.4);
        this.hook += this.hookV * dt;
        if (this.hook < 0) { this.hook = 0; this.hookV = 0; }
        if (this.hook > 1) { this.hook = 1; this.hookV = 0; }
        // zona hijau bergerak acak (ikan melawan)
        this.zoneTimer -= dt;
        if (this.zoneTimer <= 0) {
          const h = this.zoneSize / 2;
          this.zoneTarget = h + Math.random() * (1 - 2 * h);
          this.zoneTimer = 0.5 + Math.random() * 1.5 / this.fish.diff;
        }
        const step = this.zoneSpeed * dt;
        this.zone += THREE.MathUtils.clamp(this.zoneTarget - this.zone, -step, step);
        const inside = Math.abs(this.hook - this.zone) < this.zoneSize / 2;
        this.progress += (inside ? (this.fish.diff === 3 ? 0.18 : 0.22) : -0.16) * dt;

        $('zone').style.bottom = ((this.zone - this.zoneSize / 2) * 100) + '%';
        $('zone').style.height = (this.zoneSize * 100) + '%';
        $('hookMark').style.bottom = (this.hook * 92) + '%';
        $('progBar').style.height = (THREE.MathUtils.clamp(this.progress, 0, 1) * 100) + '%';

        bobber.position.x = this.target.x + Math.sin(time * 17) * 0.1;
        bobber.position.y = this.target.y - 0.08 + Math.sin(time * 23) * 0.04;
        if (this.progress >= 1) this.finish(true);
        else if (this.progress <= 0) this.finish(false);
        break;
      }
    }

    // gambar senar melengkung dari ujung joran ke pelampung
    if (fishLine.visible) {
      const a = rodTip.getWorldPosition(V()), b = bobber.position;
      const arr = fishLine.geometry.attributes.position;
      const sag = this.phase === 'reel' || this.phase === 'bite' ? 0.1 : 0.8;
      for (let i = 0; i < LINE_N; i++) {
        const k = i / (LINE_N - 1);
        arr.setXYZ(i,
          a.x + (b.x - a.x) * k,
          a.y + (b.y - a.y) * k - Math.sin(Math.PI * k) * sag,
          a.z + (b.z - a.z) * k);
      }
      arr.needsUpdate = true;
    }
  },
};

/* =========================================================
   sailing.js — mengendarai kapal Phinisi di laut
   W/S: maju/mundur · A/D: belok · mouse: melihat sekeliling
   ========================================================= */

const Sail = {
  heading: 0,                 // arah haluan (radian); 0 = menghadap sumbu +x
  speed: 0,                   // m/detik
  maxSpeed: 10,
  bumpCD: 0,
  passed: 0,
  eye: V(-2.2, 3.85, 0.75),   // posisi mata pemain di geladak (koordinat lokal kapal)

  board() {
    Game.mode = 'sail';
    this.speed = 0;
    Player.yaw = this.heading - Math.PI / 2;   // menghadap ke haluan
    Player.pitch = -0.05;
    $('speedo').classList.remove('hidden');
    $('pillBuoy').classList.remove('hidden');
    Game.updateObjective();
  },

  disembark() {
    Game.mode = 'walk';
    this.speed = 0;
    Player.pos.set(DOCK.x, DOCK.y, DOCK.z1 - 1.5);
    const dx = shipGroup.position.x - Player.pos.x, dz = shipGroup.position.z - Player.pos.z;
    Player.yaw = Math.atan2(-dx, -dz);   // menoleh ke arah kapal
    $('speedo').classList.add('hidden');
    Game.updateObjective();
  },

  nearDock() {
    const dx = shipGroup.position.x - DOCK.x, dz = shipGroup.position.z - DOCK.z1;
    return Math.hypot(dx, dz) < 16;
  },

  // mengembalikan pesan jika posisi (x, z) tidak bisa dilewati kapal
  collide(x, z) {
    if (z < 16) return 'Air terlalu dangkal, jangan terlalu dekat ke pantai!';
    if (Math.abs(x) > 200 || z > 230) return 'Terlalu jauh ke laut lepas. Putar balik!';
    if (Math.abs(x - DOCK.x) < 7 && z < DOCK.z1 + 6) return 'Hati-hati, hampir menabrak dermaga!';
    for (const I of ISLANDS) if (Math.hypot(x - I.x, z - I.z) < I.r + 6) return 'Awas, kapal hampir kandas di pulau!';
    return null;
  },

  update(dt, time) {
    applyLook();
    const k = Input.keys;
    const thr = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + Input.stick.y;
    const turn = (k.KeyA || k.ArrowLeft ? 1 : 0) - (k.KeyD || k.ArrowRight ? 1 : 0) - Input.stick.x;

    // percepatan & hambatan air
    this.speed += thr * 2.5 * dt;
    if (Math.abs(thr) < 0.1) this.speed *= 1 - 0.35 * dt;
    this.speed = THREE.MathUtils.clamp(this.speed, -2, this.maxSpeed);

    // belok: makin cepat, makin mudah berbelok
    const steer = THREE.MathUtils.clamp(Math.abs(this.speed) / 4, 0.25, 1);
    const dh = turn * 0.45 * steer * dt * (this.speed < 0 ? -1 : 1);
    this.heading += dh;
    Player.yaw += dh;   // pandangan ikut berputar bersama kapal

    // gerak maju sesuai arah haluan
    const nx = shipGroup.position.x + Math.cos(this.heading) * this.speed * dt;
    const nz = shipGroup.position.z - Math.sin(this.heading) * this.speed * dt;
    const hit = this.collide(nx, nz);
    if (hit) {
      this.speed *= -0.3;
      if (this.bumpCD <= 0) { toast(hit); sfx.bump(); this.bumpCD = 2.5; }
    } else {
      shipGroup.position.x = nx;
      shipGroup.position.z = nz;
    }
    this.bumpCD -= dt;

    // ayunan ombak
    const roll = Math.sin(time * 0.9) * 0.035 + turn * this.speed * 0.004;
    const pitch = Math.sin(time * 0.7) * 0.02 + this.speed * 0.002;
    shipGroup.position.y = FLOAT_Y + Math.sin(time * 1.2) * 0.12;
    shipGroup.rotation.set(roll, this.heading, pitch);

    // kamera di geladak
    shipGroup.updateMatrixWorld();
    camera.position.copy(shipGroup.localToWorld(this.eye.clone()));
    camera.rotation.set(Player.pitch, Player.yaw, 0);

    // pelampung
    for (const b of buoys) {
      if (b.done) continue;
      if (Math.hypot(shipGroup.position.x - b.x, shipGroup.position.z - b.z) < 9) {
        b.done = true;
        b.red.color.set(0x2fa35a); b.flagMat.color.set(0x2fa35a);
        this.passed++;
        sfx.buoy();
        toast(`Pelampung ${this.passed}/${buoys.length} terlewati!`, true);
        Game.updateHUD(); Game.updateObjective();
        if (this.passed === buoys.length) Game.onAllBuoys();
      }
    }

    $('speedVal').textContent = (Math.abs(this.speed) * 1.94).toFixed(1);

    // turun di dermaga
    if (this.nearDock() && Math.abs(this.speed) < 1.5) {
      Game.setPrompt('E: Turun ke dermaga');
      if (Input.action) Game.fade(() => this.disembark());
    } else if (this.nearDock()) {
      Game.setPrompt('Pelankan kapal untuk turun (S)');
    }
  },
};

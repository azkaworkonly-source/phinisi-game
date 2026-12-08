/* =========================================================
   models.js — kumpulan model 3D yang dipakai di game,
   ditulis sebagai fungsi pembuat (builder) yang mandiri.
   Dipakai oleh Galeri Aset 3D (gallery.html) untuk
   ditampilkan dan diekspor menjadi file .glb.
   ========================================================= */

const Models = (() => {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  /* ---------- Material ---------- */
  const grainTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 64);
    for (let i = 0; i < 70; i++) {
      x.strokeStyle = `rgba(60,35,15,${0.05 + Math.random() * 0.12})`;
      x.lineWidth = 0.5 + Math.random() * 1.5;
      const y = Math.random() * 64;
      x.beginPath(); x.moveTo(0, y);
      for (let s = 0; s <= 512; s += 32) x.lineTo(s, y + Math.sin(s * 0.02 + i) * 2);
      x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const wood = (hex, name, side = THREE.FrontSide) => {
    const m = new THREE.MeshStandardMaterial({ color: hex, map: grainTex, roughness: 0.85, side });
    m.name = name;
    return m;
  };
  const plain = (hex, name, opts = {}) => {
    const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.8, ...opts });
    m.name = name;
    return m;
  };

  /* ---------- Helper geometri ---------- */
  function box(w, h, d, mat, x, y, z, parent, name) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (name) m.name = name;
    parent.add(m);
    return m;
  }
  function rodBetween(a, b, r, mat, name) {
    const d = V().subVectors(b, a), len = d.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, len, 10), mat);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    if (name) m.name = name;
    return m;
  }
  function ribbon(a, b, uRep = 3) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i < a.length; i++) {
      pos.push(a[i].x, a[i].y, a[i].z, b[i].x, b[i].y, b[i].z);
      const u = i / (a.length - 1) * uRep;
      uv.push(u, 0, u, 1);
    }
    for (let i = 0; i < a.length - 1; i++) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  function canvasTexture(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  function fitFont(ctx, text, maxW, size, style = 'bold') {
    do { ctx.font = `${style} ${size}px system-ui, sans-serif`; size -= 2; } while (ctx.measureText(text).width > maxW && size > 20);
  }

  /* =======================================================
     KAPAL PHINISI
     ======================================================= */
  const SM = {
    keel: wood(0x5a3a1f, 'Kayu Lunas'), stem: wood(0x4e321b, 'Kayu Linggi'),
    plank: [wood(0x8a5a2e, 'Papan Bawah', 2), wood(0x9c6b3a, 'Papan Tengah', 2), wood(0x7d5028, 'Papan Atas', 2)],
    deck: wood(0xc89f6c, 'Geladak', 2), mast: wood(0x6e4826, 'Kayu Tiang'),
    cabin: wood(0xe6d6b5, 'Dinding Bilik'), roof: wood(0x7a4a25, 'Atap Bilik'),
    sail: plain(0xf4ecd8, 'Kain Layar', { roughness: 0.9, side: THREE.DoubleSide }),
    rope: new THREE.LineBasicMaterial({ color: 0x3a2a1a, name: 'Tali' }),
  };
  const L = 10, H = 2.2, B = 1.7;
  function hullPt(l, t, s) {
    const at = Math.abs(t);
    const x = t * L / 2 + Math.sign(t) * l * (t > 0 ? 1.1 : 0.5) * Math.pow(at, 4);
    const y = l * (H + 0.9 * t * t * (t > 0 ? 1.35 : 1));
    const hb = B * Math.pow(l, 0.55) * Math.sqrt(Math.max(0, 1 - Math.pow(at, 2.4)));
    return V(x, y, s * hb);
  }
  function hullBand(l0, l1, s, N = 40) {
    const a = [], b = [];
    for (let i = 0; i <= N; i++) { const t = -1 + 2 * i / N; a.push(hullPt(l0, t, s)); b.push(hullPt(l1, t, s)); }
    return ribbon(a, b);
  }
  function plankRow(g, l0, l1, mat) {
    const r = new THREE.Mesh(hullBand(l0, l1, 1), mat); r.name = 'Sisi Kanan';
    const l = new THREE.Mesh(hullBand(l0, l1, -1), mat); l.name = 'Sisi Kiri';
    g.add(r, l);
  }
  function sailPoly(points, z = 0) {
    const pos = [];
    for (let i = 1; i < points.length - 1; i++)
      for (const p of [points[0], points[i], points[i + 1]]) pos.push(p[0], p[1], z);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return new THREE.Mesh(g, SM.sail);
  }
  const rope = (...pts) => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), SM.rope); l.name = 'Tali'; return l; };
  const FORE = 1.8, MAIN = -1.6, BS_A = V(5.4, 3.3, 0), BS_B = V(9.8, 4.3, 0);

  const SHIP_PARTS = [
    ['Lunas', g => box(10.2, 0.36, 0.32, SM.keel, 0, -0.12, 0, g)],
    ['Linggi Haluan & Buritan', g => {
      for (const s of [1, -1]) {
        const pts = []; for (let i = 0; i <= 10; i++) pts.push(hullPt(i / 10 * 1.08, s, 0));
        g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.11, 8), SM.stem));
      }
    }],
    ['Papan Lambung Bawah', g => plankRow(g, 0, 0.36, SM.plank[0])],
    ['Papan Lambung Tengah', g => plankRow(g, 0.36, 0.69, SM.plank[1])],
    ['Papan Lambung Atas', g => {
      plankRow(g, 0.69, 1, SM.plank[2]);
      for (const s of [1, -1]) {
        const pts = []; for (let i = 0; i <= 30; i++) pts.push(hullPt(1, -1 + i / 15, s));
        g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.06, 6), SM.stem));
      }
    }],
    ['Geladak & Rumah Kapal', g => {
      const a = [], b = [];
      for (let i = 0; i <= 40; i++) { const t = -1 + i / 20; a.push(hullPt(0.9, t, -1)); b.push(hullPt(0.9, t, 1)); }
      const deck = new THREE.Mesh(ribbon(a, b, 6), SM.deck); deck.name = 'Geladak'; g.add(deck);
      box(1.8, 1.0, 1.9, SM.cabin, -3.6, 2.9, 0, g, 'Bilik');
      box(2.1, 0.12, 2.2, SM.roof, -3.6, 3.46, 0, g, 'Atap Bilik');
      box(1.4, 0.3, 1.0, SM.roof, 0.4, 2.1, 0, g, 'Tutup Palka');
    }],
    ['Dua Tiang Layar', g => {
      g.add(rodBetween(V(FORE, 1.9, 0), V(FORE, 10.2, 0), 0.14, SM.mast, 'Tiang Depan'));
      g.add(rodBetween(V(MAIN, 1.9, 0), V(MAIN, 9.8, 0), 0.14, SM.mast, 'Tiang Belakang'));
      g.add(rodBetween(V(FORE, 3.1, 0), V(FORE - 2.9, 3.3, 0), 0.07, SM.mast, 'Bom Depan'));
      g.add(rodBetween(V(MAIN, 3.1, 0), V(MAIN - 3.3, 3.3, 0), 0.07, SM.mast, 'Bom Belakang'));
      g.add(rodBetween(V(FORE, 7.4, 0), V(FORE - 2.7, 8.5, 0), 0.06, SM.mast, 'Palang Atas Depan'));
      g.add(rodBetween(V(MAIN, 7.2, 0), V(MAIN - 3.0, 8.3, 0), 0.06, SM.mast, 'Palang Atas Belakang'));
      for (const s of [1, -1]) {
        g.add(rope(V(FORE, 10.0, 0), hullPt(1, 0.36, s)));
        g.add(rope(V(MAIN, 9.6, 0), hullPt(1, -0.32, s)));
      }
      g.add(rope(V(FORE, 10.0, 0), V(MAIN, 9.6, 0)));
      g.add(rope(V(MAIN, 9.6, 0), hullPt(1, -1, 0)));
    }],
    ['Anjungan', g => {
      g.add(rodBetween(BS_A, BS_B, 0.1, SM.mast, 'Batang Anjungan'));
      g.add(rope(V(FORE, 10.0, 0), BS_B));
      g.add(rope(BS_B, hullPt(0.3, 1, 0)));
    }],
    ['Tiga Layar Haluan', g => {
      [[0.25, 6.0], [0.6, 7.8], [0.95, 9.7]].forEach(([f, hy], k) => {
        const tack = V().lerpVectors(BS_A, BS_B, f);
        const clew = [THREE.MathUtils.lerp(tack.x, FORE, 0.6), tack.y - 0.2 + k * 0.3];
        const s = sailPoly([[FORE + 0.1, hy], [tack.x, tack.y + 0.05], clew], (k - 1) * 0.05);
        s.name = `Layar Haluan ${k + 1}`;
        g.add(s);
      });
    }],
    ['Dua Layar Utama', g => {
      const a = sailPoly([[FORE, 3.15], [FORE - 2.9, 3.35], [FORE - 2.7, 8.45], [FORE, 7.45]]); a.name = 'Layar Utama Depan';
      const b = sailPoly([[MAIN, 3.15], [MAIN - 3.3, 3.35], [MAIN - 3.0, 8.25], [MAIN, 7.25]]); b.name = 'Layar Utama Belakang';
      g.add(a, b);
    }],
    ['Dua Layar Puncak', g => {
      const a = sailPoly([[FORE, 7.55], [FORE, 10.0], [FORE - 2.7, 8.6]]); a.name = 'Layar Puncak Depan';
      const b = sailPoly([[MAIN, 7.35], [MAIN, 9.6], [MAIN - 3.0, 8.4]]); b.name = 'Layar Puncak Belakang';
      g.add(a, b);
    }],
  ];

  function phinisi() {
    const g = new THREE.Group(); g.name = 'Kapal Phinisi';
    for (const [name, build] of SHIP_PARTS) {
      const sub = new THREE.Group(); sub.name = name;
      build(sub); g.add(sub);
    }
    return g;
  }

  function phinisiParts() {
    const g = new THREE.Group(); g.name = 'Bagian Kapal Phinisi';
    const cols = 4, gap = 1.5;
    let cursorX = 0, rowZ = 0, rowDepth = 0, col = 0;
    SHIP_PARTS.forEach(([name, build]) => {
      const sub = new THREE.Group(); sub.name = name;
      build(sub);
      const bb = new THREE.Box3().setFromObject(sub), size = bb.getSize(V()), c = bb.getCenter(V());
      // letakkan berjajar, alas di y = 0
      sub.position.set(cursorX + size.x / 2 - c.x, -bb.min.y, rowZ - c.z);
      g.add(sub);
      cursorX += size.x + gap;
      rowDepth = Math.max(rowDepth, size.z);
      if (++col === cols) { col = 0; cursorX = 0; rowZ += rowDepth + gap * 2; rowDepth = 0; }
    });
    return g;
  }

  /* =======================================================
     LINGKUNGAN
     ======================================================= */
  const leafGeo = (() => {
    const g = new THREE.PlaneGeometry(0.8, 3.2, 1, 8);
    g.translate(0, 1.6, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const l = p.getY(i), w = p.getX(i);
      p.setXYZ(i, l, -0.18 * l * l + 0.45 * l, w * (1 - l / 3.4));
    }
    g.computeVertexNormals();
    return g;
  })();

  function kelapa(h = 7, lean = 1.4) {
    const g = new THREE.Group(); g.name = 'Pohon Kelapa';
    const trunkM = plain(0x7a6248, 'Batang Kelapa', { roughness: 1 });
    const leafM = plain(0x3f7d2c, 'Daun Kelapa', { side: THREE.DoubleSide });
    const nutM = plain(0x5a4a1e, 'Buah Kelapa');
    const top = V(lean, h, 0);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(
      new THREE.QuadraticBezierCurve3(V(), V(lean * 0.2, h * 0.5, 0), top), 12, 0.2, 8), trunkM);
    trunk.name = 'Batang'; g.add(trunk);
    for (let i = 0; i < 8; i++) {
      const leaf = new THREE.Mesh(leafGeo, leafM);
      leaf.name = `Pelepah ${i + 1}`;
      leaf.position.copy(top);
      leaf.rotation.y = i / 8 * Math.PI * 2;
      leaf.rotation.z = (i % 2 ? 0.12 : -0.1);
      g.add(leaf);
    }
    for (let i = 0; i < 3; i++) {
      const n = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), nutM);
      n.name = `Buah ${i + 1}`;
      n.position.copy(top).add(V(Math.cos(i * 2) * 0.25, -0.25, Math.sin(i * 2) * 0.25));
      g.add(n);
    }
    return g;
  }

  function rumahPanggung() {
    const g = new THREE.Group(); g.name = 'Rumah Panggung';
    const post = wood(0x5e3d22, 'Kayu Tiang'), wall = wood(0xa8784a, 'Dinding Kayu'), roof = wood(0x6b3f22, 'Atap');
    const tiang = new THREE.Group(); tiang.name = 'Tiang Panggung'; g.add(tiang);
    for (const px of [-1.8, 0, 1.8]) for (const pz of [-1.3, 1.3]) box(0.2, 2, 0.2, post, px, 1, pz, tiang, 'Tiang');
    box(4, 2, 3, wall, 0, 3, 0, g, 'Badan Rumah');
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0, 2.9, 1.8, 4, 1), roof);
    r.name = 'Atap'; r.rotation.y = Math.PI / 4; r.scale.set(1.3, 1, 1); r.position.y = 4.9;
    g.add(r);
    box(0.95, 1.6, 0.06, wood(0x3b2414, 'Daun Pintu'), 0, 2.8, 1.52, g, 'Pintu');
    box(1.15, 0.12, 0.1, post, 0, 3.65, 1.53, g, 'Ambang Pintu');
    box(1.6, 0.1, 0.7, post, 0, 1.97, 1.85, g, 'Teras');
    const tangga = new THREE.Group(); tangga.name = 'Tangga'; g.add(tangga);
    for (const sx of [-0.42, 0.42]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 2.4), post);
      rail.name = 'Ibu Tangga'; rail.position.set(sx, 1, 3.0); rail.rotation.x = 0.75;
      tangga.add(rail);
    }
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      box(0.8, 0.06, 0.28, post, 0, 0.18 + 1.64 * t, 3.88 - 1.76 * t, tangga, `Anak Tangga ${i + 1}`);
    }
    return g;
  }

  function dermaga(len = 6) {
    const g = new THREE.Group(); g.name = 'Dermaga Kayu';
    const plankM = wood(0xa47a4c, 'Papan Dermaga'), postM = wood(0x5e3d22, 'Tiang Dermaga');
    const w = 2.6, y = 1.5;
    for (let z = 0; z < len; z += 0.6) box(w, 0.1, 0.52, plankM, 0, y - 0.05, z + 0.3, g, 'Papan');
    for (let z = 0.5; z < len; z += 2.5) for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, y + 0.6, 8), postM);
      p.name = 'Tiang'; p.position.set(s * (w / 2 - 0.1), (y + 0.6) / 2, z);
      g.add(p);
    }
    return g;
  }

  function papanNama(text = 'TEMPAT MEMANCING') {
    const g = new THREE.Group(); g.name = `Papan ${text}`;
    const tex = canvasTexture(512, 192, (x, w, h) => {
      x.fillStyle = '#6b4423'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#e0a526'; x.lineWidth = 10; x.strokeRect(8, 8, w - 16, h - 16);
      x.fillStyle = '#fbefd9'; fitFont(x, text, 460, 56);
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 4);
    });
    const side = wood(0x6b4423, 'Kayu Papan');
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, name: 'Tulisan Papan' });
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 0.08), [side, side, side, side, face, face]);
    board.name = 'Papan'; board.position.y = 2;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8), side);
    pole.name = 'Tiang'; pole.position.y = 1.1;
    g.add(board, pole);
    return g;
  }

  function pelampung() {
    const g = new THREE.Group(); g.name = 'Pelampung Misi';
    const red = plain(0xd8342a, 'Merah', { roughness: 0.5 }), white = plain(0xf2f2f2, 'Putih', { roughness: 0.5 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 1.4, 16), red); body.name = 'Badan'; body.position.y = 0.7;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.73, 0.79, 0.3, 16), white); band.name = 'Cincin'; band.position.y = 0.95;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), white); pole.name = 'Tiang'; pole.position.y = 2.4;
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), plain(0xd8342a, 'Bendera', { side: THREE.DoubleSide }));
    flag.name = 'Bendera'; flag.position.set(0.45, 3.3, 0);
    g.add(body, band, pole, flag);
    return g;
  }

  function pulau() {
    const g = new THREE.Group(); g.name = 'Pulau Kecil';
    const sand = plain(0xe3cc96, 'Pasir Pulau', { roughness: 1 }), rockM = plain(0x6f6a62, 'Batu', { roughness: 1 });
    const r = 9;
    const isl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), sand);
    isl.name = 'Gundukan Pasir'; isl.scale.set(r, 2.2, r);
    g.add(isl);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7, d = r * 0.35 * (i % 2 ? 1 : 0.4);
      const p = kelapa(5.5 + i * 0.8, (i % 2 ? 1 : -1) * 1.1);
      p.position.set(Math.cos(a) * d, 1.6, Math.sin(a) * d);
      p.rotation.y = a;
      g.add(p);
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.4;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6 + (i % 3) * 0.35), rockM);
      rock.name = `Batu ${i + 1}`;
      rock.position.set(Math.cos(a) * r * 0.95, 0.2, Math.sin(a) * r * 0.95);
      g.add(rock);
    }
    return g;
  }

  /* =======================================================
     MEMANCING
     ======================================================= */
  function joran() {
    const g = new THREE.Group(); g.name = 'Joran Pancing';
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.02, 1.6, 6), wood(0x3b2a1a, 'Gagang Joran'));
    pole.name = 'Joran'; pole.position.y = 0.8;
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 12),
      plain(0x777777, 'Logam', { metalness: 0.6, roughness: 0.4 }));
    reel.name = 'Gulungan'; reel.rotation.z = Math.PI / 2; reel.position.set(0.04, 0.25, 0);
    const rod = new THREE.Group(); rod.name = 'Batang Joran';
    rod.add(pole, reel); rod.rotation.z = -0.6;
    g.add(rod);
    const tip = V(Math.sin(0.6) * 1.6, Math.cos(0.6) * 1.6, 0), bob = V(1.6, 0.11, 0);
    const bobber = new THREE.Group(); bobber.name = 'Pelampung Kail'; bobber.position.copy(bob);
    const bot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), plain(0xd8342a, 'Merah'));
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), plain(0xffffff, 'Putih'));
    bobber.add(bot, top);
    g.add(bobber);
    const pts = [];
    for (let i = 0; i <= 16; i++) { const k = i / 16; pts.push(V().lerpVectors(tip, bob, k).add(V(0, -Math.sin(Math.PI * k) * 0.3, 0))); }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xdddddd, name: 'Senar' }));
    line.name = 'Senar'; g.add(line);
    return g;
  }

  // ikan low-poly: badan elips, ekor, sirip
  function ikan(name, color, belly, opts = {}) {
    const g = new THREE.Group(); g.name = name;
    const bodyM = plain(color, `Sisik ${name}`, { roughness: 0.4, metalness: 0.2 });
    const finM = plain(belly, `Sirip ${name}`, { side: THREE.DoubleSide });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 12), bodyM);
    body.name = 'Badan'; body.scale.set(1, opts.tall || 0.45, 0.22);
    g.add(body);
    const belM = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 12, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45),
      plain(belly, `Perut ${name}`, { roughness: 0.4 }));
    belM.name = 'Perut'; belM.scale.set(0.98, (opts.tall || 0.45) * 1.01, 0.225);
    g.add(belM);
    const tri = (pts, nm) => {
      const s = new THREE.Shape(); s.moveTo(...pts[0]); pts.slice(1).forEach(p => s.lineTo(...p)); s.closePath();
      const m = new THREE.Mesh(new THREE.ShapeGeometry(s), finM); m.name = nm; return m;
    };
    g.add(tri([[-0.42, 0], [-0.72, 0.22], [-0.66, 0], [-0.72, -0.22]], 'Ekor'));
    g.add(tri([[-0.15, 0.17], [0.15, 0.2], [-0.25, 0.34]], 'Sirip Punggung'));
    if (opts.wings) {
      for (const s of [1, -1]) {
        const w = tri([[0, 0], [-0.55, 0.05], [-0.45, 0.25]], 'Sirip Sayap');
        w.position.set(0.12, -0.02, s * 0.1); w.rotation.x = s * 1.2;
        g.add(w);
      }
    }
    const eyeM = plain(0x111111, 'Mata', { roughness: 0.2 });
    for (const s of [1, -1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), eyeM);
      e.name = 'Mata'; e.position.set(0.33, 0.06, s * 0.08);
      g.add(e);
    }
    return g;
  }
  function koleksiIkan() {
    const g = new THREE.Group(); g.name = 'Koleksi Ikan';
    const list = [
      ['Ikan Baronang', 0x7d8a52, 0xd8d6b0, { tall: 0.6 }],
      ['Ikan Kakap Merah', 0xc8453a, 0xf3c1b0, {}],
      ['Ikan Kerapu', 0x8b5a3c, 0xd9b48f, { tall: 0.5 }],
      ['Ikan Cakalang', 0x2f4f7a, 0xdfe6ee, {}],
      ['Ikan Terbang', 0x2a6db0, 0xcfe3f5, { tall: 0.35, wings: true }],
    ];
    list.forEach(([n, c, b, o], i) => {
      const f = ikan(n, c, b, o);
      f.position.set(0, 0.5, (i - 2) * 0.9);
      f.rotation.y = 0.3;
      g.add(f);
    });
    g.scale.setScalar(2);
    return g;
  }

  /* =======================================================
     PERABOT DI DALAM RUMAH
     ======================================================= */
  function perabot() {
    const g = new THREE.Group(); g.name = 'Perabot Rumah';
    const beam = wood(0x5e3d22, 'Kayu Gelap');
    // tikar
    const tikarTex = canvasTexture(256, 256, (x) => {
      const cols = ['#c9a25f', '#9e3a24', '#c9a25f', '#e0c27f', '#2f5d50', '#e0c27f'];
      for (let i = 0; i < 16; i++) { x.fillStyle = cols[i % cols.length]; x.fillRect(0, i * 16, 256, 16); }
    });
    const tikar = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), new THREE.MeshStandardMaterial({ map: tikarTex, roughness: 1, name: 'Tikar' }));
    tikar.name = 'Tikar'; tikar.rotation.x = -Math.PI / 2; tikar.position.y = 0.01;
    g.add(tikar);
    // meja rendah
    const meja = new THREE.Group(); meja.name = 'Meja Rendah'; g.add(meja);
    box(1.5, 0.08, 0.85, beam, 0, 0.45, 0, meja, 'Daun Meja');
    for (const sx of [-0.65, 0.65]) for (const sz of [-0.33, 0.33]) box(0.08, 0.45, 0.08, beam, sx, 0.22, sz, meja, 'Kaki Meja');
    // gentong & cangkir
    const clay = plain(0x9b5a35, 'Tanah Liat', { roughness: 0.9 });
    const jar = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), clay);
    jar.name = 'Gentong'; jar.scale.set(1, 1.2, 1); jar.position.set(1.8, 0.42, -0.4);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.1, 10), clay);
    cup.name = 'Cangkir'; cup.position.set(0.3, 0.54, 0.1);
    g.add(jar, cup);
    // lampu gantung (di atas tiang kecil agar bisa dilihat)
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8),
      plain(0xffe2a8, 'Lampu', { emissive: 0xffc870, emissiveIntensity: 1.5 }));
    lamp.name = 'Lampu Gantung'; lamp.position.set(-1.8, 1.4, -0.4);
    g.add(lamp);
    box(0.02, 0.6, 0.02, beam, -1.8, 1.8, -0.4, g, 'Tali Lampu');
    // papan informasi contoh
    const info = new THREE.Group(); info.name = 'Papan Informasi';
    box(1.75, 1.35, 0.06, beam, 0, 0, 0, info, 'Bingkai');
    const tex = canvasTexture(1024, 768, (x) => {
      x.fillStyle = '#f6ead2'; x.fillRect(0, 0, 1024, 768);
      x.fillStyle = '#9e3a24'; x.fillRect(0, 0, 1024, 150);
      x.fillStyle = '#e0a526'; x.fillRect(0, 150, 1024, 10);
      x.fillStyle = '#fbefd9'; x.font = 'bold 64px system-ui, sans-serif'; x.textBaseline = 'middle';
      x.fillText('Legenda Sawerigading', 42, 78);
      x.fillStyle = '#3a2614'; x.font = '42px system-ui, sans-serif';
      ['Menurut kisah I La Galigo, pecahan kapal', 'Sawerigading terdampar di pesisir Bulukumba', 'lalu dirakit kembali oleh warga.']
        .forEach((t, i) => x.fillText(t, 42, 250 + i * 60));
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, name: 'Isi Papan' }));
    face.name = 'Isi Papan'; face.position.z = 0.035;
    info.add(face);
    const stand = new THREE.Group(); stand.name = 'Penyangga';
    box(0.06, 1.7, 0.06, beam, -0.6, 0.85, -0.1, stand); box(0.06, 1.7, 0.06, beam, 0.6, 0.85, -0.1, stand);
    info.position.set(0, 1.7, -1.6);
    g.add(info, stand); stand.position.set(0, 0, -1.6);
    return g;
  }

  /* ---------- Daftar model untuk galeri ---------- */
  return [
    { id: 'kapal-phinisi', name: 'Kapal Phinisi', build: phinisi,
      desc: 'Kapal utama yang dirakit pemain: lambung dari 3 lapis papan, geladak dengan bilik, 2 tiang, anjungan, dan 7 layar. Lambung dibuat dari rumus matematika (fungsi hullPt) yang menghasilkan titik-titik lengkung, lalu disambung menjadi permukaan.' },
    { id: 'bagian-phinisi', name: 'Bagian-bagian Phinisi', build: phinisiParts,
      desc: '11 bagian kapal yang menjadi puzzle, ditata berjajar sesuai urutan merakit: lunas, linggi, papan bawah, tengah, atas, geladak, tiang, anjungan, layar haluan, layar utama, dan layar puncak.' },
    { id: 'rumah-panggung', name: 'Rumah Panggung', build: rumahPanggung,
      desc: 'Rumah panggung khas Bugis-Makassar dengan 6 tiang, atap limas, pintu, teras, dan tangga. Di dalam game, rumah ini bisa dimasuki dan berisi papan informasi.' },
    { id: 'pohon-kelapa', name: 'Pohon Kelapa', build: () => kelapa(),
      desc: 'Batang melengkung dibuat dari kurva Bezier (TubeGeometry). Pelepah daun dibentuk dengan menggeser titik-titik bidang datar agar melengkung. Di game, ratusan pohon digambar dengan InstancedMesh.' },
    { id: 'dermaga', name: 'Dermaga Kayu', build: () => dermaga(),
      desc: 'Potongan dermaga dari papan dan tiang kayu. Di game dipakai untuk dermaga kapal dan jembatan tempat memancing.' },
    { id: 'papan-nama', name: 'Papan Penunjuk', build: () => papanNama(),
      desc: 'Papan nama dengan tulisan yang digambar memakai Canvas 2D, lalu dipakai sebagai tekstur.' },
    { id: 'pelampung', name: 'Pelampung Misi', build: pelampung,
      desc: 'Pelampung merah putih yang harus dilewati saat berlayar. Warnanya berubah hijau setelah dilewati.' },
    { id: 'pulau', name: 'Pulau Kecil', build: pulau,
      desc: 'Gundukan pasir setengah bola dengan pohon kelapa dan batu karang di sekelilingnya.' },
    { id: 'joran', name: 'Joran Pancing', build: joran,
      desc: 'Joran, gulungan senar, senar melengkung, dan pelampung kail merah putih yang dipakai di mini game memancing.' },
    { id: 'koleksi-ikan', name: 'Koleksi Ikan', build: koleksiIkan,
      desc: '5 jenis ikan yang bisa ditangkap: baronang, kakap merah, kerapu, cakalang, dan ikan terbang (torani).' },
    { id: 'perabot', name: 'Perabot Rumah', build: perabot,
      desc: 'Isi ruang dalam rumah: tikar bergaris, meja rendah, gentong tanah liat, cangkir, lampu gantung, dan papan informasi.' },
  ];
})();

/* =========================================================
   ship.js — model kapal Phinisi (dibuat dari kode, tanpa
   file 3D) dan data puzzle urutan merakit
   ========================================================= */

const SM = {
  keel: makeWood(0x5a3a1f), stem: makeWood(0x4e321b),
  plank: [makeWood(0x8a5a2e, 2), makeWood(0x9c6b3a, 2), makeWood(0x7d5028, 2)],
  deck: makeWood(0xc89f6c, 2), mast: makeWood(0x6e4826),
  cabin: makeWood(0xe6d6b5), roof: makeWood(0x7a4a25),
  sail: new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.9, side: THREE.DoubleSide }),
  rope: new THREE.LineBasicMaterial({ color: 0x3a2a1a }),
};

/* ---------- Helper geometri ---------- */
function rodBetween(a, b, r, mat) {
  const d = V().subVectors(b, a), len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, len, 10), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  return m;
}
function ribbon(a, b, uRep = 3) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i < a.length; i++) {
    pos.push(a[i].x, a[i].y, a[i].z, b[i].x, b[i].y, b[i].z);
    const u = i / (a.length - 1) * uRep;
    uv.push(u, 0, u, 1);
  }
  for (let i = 0; i < a.length - 1; i++) {
    const k = i * 2;
    idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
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
const ropeLine = (...pts) => new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), SM.rope);

/* Bentuk lambung. l: 0 (dasar) → 1 (bibir); t: -1 (buritan) → 1 (haluan); s: sisi kiri/kanan */
const HULL = { L: 10, H: 2.2, B: 1.7 };
function hullPt(l, t, s) {
  const at = Math.abs(t);
  const x = t * HULL.L / 2 + Math.sign(t) * l * (t > 0 ? 1.1 : 0.5) * Math.pow(at, 4);
  const y = l * (HULL.H + 0.9 * t * t * (t > 0 ? 1.35 : 1));
  const hb = HULL.B * Math.pow(l, 0.55) * Math.sqrt(Math.max(0, 1 - Math.pow(at, 2.4)));
  return V(x, y, s * hb);
}
function hullBand(l0, l1, s, N = 40) {
  const a = [], b = [];
  for (let i = 0; i <= N; i++) {
    const t = -1 + 2 * i / N;
    a.push(hullPt(l0, t, s)); b.push(hullPt(l1, t, s));
  }
  return ribbon(a, b);
}
function plankRow(g, l0, l1, mat) {
  g.add(new THREE.Mesh(hullBand(l0, l1, 1), mat));
  g.add(new THREE.Mesh(hullBand(l0, l1, -1), mat));
}

const FORE = 1.8, MAIN = -1.6;                  // posisi tiang depan & belakang
const BS_A = V(5.4, 3.3, 0), BS_B = V(9.8, 4.3, 0); // anjungan

/* ---------- Data puzzle: urutan merakit ---------- */
const PARTS = [
  { name: 'Lunas (Kalabiseang)', clue: 'Tulang punggung kapal paling bawah. Selalu dipasang pertama.',
    fact: 'Pembuatan Phinisi diawali ritual annakbang kalabiseang, yaitu pemotongan lunas, dipimpin panrita lopi (ahli pembuat perahu) sebagai doa keselamatan bagi kapal dan awaknya.',
    build: g => { const k = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.36, 0.32), SM.keel); k.position.y = -0.12; g.add(k); } },
  { name: 'Linggi Haluan & Buritan', clue: 'Dua batang lengkung yang berdiri di ujung depan dan belakang lunas.',
    fact: 'Haluan dan buritan menentukan bentuk kapal. Para tukang di Tana Beru membentuknya berdasarkan pengetahuan turun-temurun, bukan gambar teknik.',
    build: g => {
      for (const s of [1, -1]) {
        const pts = [];
        for (let i = 0; i <= 10; i++) pts.push(hullPt(i / 10 * 1.08, s, 0));
        g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.11, 8), SM.stem));
      }
    } },
  { name: 'Papan Lambung Bawah', clue: 'Papan lengkung pertama yang menempel pada lunas.',
    fact: 'Phinisi dibangun dengan cara "kulit dulu": papan lambung dipasang lebih dulu, baru kemudian rangka (gading-gading) dimasukkan ke dalamnya.',
    build: g => plankRow(g, 0, 0.36, SM.plank[0]) },
  { name: 'Papan Lambung Tengah', clue: 'Papan lengkung yang lebih lebar, dipasang di atas papan bawah.',
    fact: 'Antarpapan disambung dengan pasak kayu, bukan paku besi. Pasak mengembang saat terkena air sehingga sambungan makin rapat.',
    build: g => plankRow(g, 0.36, 0.69, SM.plank[1]) },
  { name: 'Papan Lambung Atas', clue: 'Papan paling atas beserta bibir (pagar) kapal.',
    fact: 'Kayu yang umum dipakai antara lain kayu bitti dan ulin, yang kuat dan tahan terhadap air laut.',
    build: g => {
      plankRow(g, 0.69, 1, SM.plank[2]);
      for (const s of [1, -1]) {
        const pts = [];
        for (let i = 0; i <= 30; i++) pts.push(hullPt(1, -1 + i / 15, s));
        g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.06, 6), SM.stem));
      }
    } },
  { name: 'Geladak & Rumah Kapal', clue: 'Lantai kapal tempat awak bekerja, dengan bilik di bagian belakang.',
    fact: 'Geladak menjadi tempat awak bekerja dan menyimpan muatan. Dahulu Phinisi mengangkut barang dagangan ke berbagai pelabuhan Nusantara.',
    build: g => {
      const a = [], b = [];
      for (let i = 0; i <= 40; i++) { const t = -1 + i / 20; a.push(hullPt(0.9, t, -1)); b.push(hullPt(0.9, t, 1)); }
      g.add(new THREE.Mesh(ribbon(a, b, 6), SM.deck));
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.0, 1.9), SM.cabin); cab.position.set(-3.6, 2.9, 0); g.add(cab);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 2.2), SM.roof); roof.position.set(-3.6, 3.46, 0); g.add(roof);
      const hatch = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, 1.0), SM.roof); hatch.position.set(0.4, 2.1, 0); g.add(hatch);
    } },
  { name: 'Dua Tiang Layar', clue: 'Dua batang tinggi tegak, lengkap dengan bom (palang) dan tali penahan.',
    fact: 'Phinisi memiliki dua tiang utama. Bersama tujuh layarnya, susunan ini menjadi ciri khas kapal Phinisi.',
    build: g => {
      g.add(rodBetween(V(FORE, 1.9, 0), V(FORE, 10.2, 0), 0.14, SM.mast));
      g.add(rodBetween(V(MAIN, 1.9, 0), V(MAIN, 9.8, 0), 0.14, SM.mast));
      g.add(rodBetween(V(FORE, 3.1, 0), V(FORE - 2.9, 3.3, 0), 0.07, SM.mast));
      g.add(rodBetween(V(MAIN, 3.1, 0), V(MAIN - 3.3, 3.3, 0), 0.07, SM.mast));
      g.add(rodBetween(V(FORE, 7.4, 0), V(FORE - 2.7, 8.5, 0), 0.06, SM.mast));
      g.add(rodBetween(V(MAIN, 7.2, 0), V(MAIN - 3.0, 8.3, 0), 0.06, SM.mast));
      for (const s of [1, -1]) {
        g.add(ropeLine(V(FORE, 10.0, 0), hullPt(1, 0.36, s)));
        g.add(ropeLine(V(MAIN, 9.6, 0), hullPt(1, -0.32, s)));
      }
      g.add(ropeLine(V(FORE, 10.0, 0), V(MAIN, 9.6, 0)));
      g.add(ropeLine(V(MAIN, 9.6, 0), hullPt(1, -1, 0)));
    } },
  { name: 'Anjungan', clue: 'Batang yang menjorok jauh ke depan haluan.',
    fact: 'Anjungan adalah batang yang menjulur di depan haluan, tempat mengikat layar-layar depan.',
    build: g => {
      g.add(rodBetween(BS_A, BS_B, 0.1, SM.mast));
      g.add(ropeLine(V(FORE, 10.0, 0), BS_B));
      g.add(ropeLine(BS_B, hullPt(0.3, 1, 0)));
    } },
  { name: 'Tiga Layar Haluan', clue: 'Tiga layar segitiga di bagian depan kapal.',
    fact: 'Tiga layar segitiga di depan dibentangkan antara tiang depan dan anjungan, membantu kapal berbelok dan menangkap angin.',
    build: g => {
      [[0.25, 6.0], [0.6, 7.8], [0.95, 9.7]].forEach(([f, hy], k) => {
        const tack = V().lerpVectors(BS_A, BS_B, f);
        const clew = [THREE.MathUtils.lerp(tack.x, FORE, 0.6), tack.y - 0.2 + k * 0.3];
        g.add(sailPoly([[FORE + 0.1, hy], [tack.x, tack.y + 0.05], clew], (k - 1) * 0.05));
      });
    } },
  { name: 'Dua Layar Utama', clue: 'Dua layar besar berbentuk segi empat di antara bom dan palang atas.',
    fact: 'Dua layar utama terpasang di tiang depan dan tiang belakang. Inilah layar terbesar yang menjadi tenaga dorong utama kapal.',
    build: g => {
      g.add(sailPoly([[FORE, 3.15], [FORE - 2.9, 3.35], [FORE - 2.7, 8.45], [FORE, 7.45]]));
      g.add(sailPoly([[MAIN, 3.15], [MAIN - 3.3, 3.35], [MAIN - 3.0, 8.25], [MAIN, 7.25]]));
    } },
  { name: 'Dua Layar Puncak', clue: 'Dua layar segitiga kecil di puncak tiang.',
    fact: 'Lengkap sudah tujuh layar! Tujuh layar Phinisi sering dimaknai sebagai lambang tujuh samudra yang mampu diarungi para pelaut Nusantara.',
    build: g => {
      g.add(sailPoly([[FORE, 7.55], [FORE, 10.0], [FORE - 2.7, 8.6]]));
      g.add(sailPoly([[MAIN, 7.35], [MAIN, 9.6], [MAIN - 3.0, 8.4]]));
    } },
];

/* ---------- Grup kapal di atas pasir ---------- */
const GROUND_Y = sandH(0, 0);
const FLOAT_Y = CFG.WATER_Y - 0.7;   // tinggi kapal saat mengapung
const shipGroup = new THREE.Group();
shipGroup.rotation.order = 'YXZ';    // yaw (arah) dulu, lalu oleng
shipGroup.position.set(0, GROUND_Y + 0.8, 0);
scene.add(shipGroup);

const shipProps = new THREE.Group();  // ganjal penyangga kapal
{
  const m = makeWood(0x6b4a2a);
  for (const x of [-3.5, 0, 3.5]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 1.4), m);
    b.position.set(x, GROUND_Y + 0.25, 0);
    shipProps.add(b);
  }
  shadowAll(shipProps);
  scene.add(shipProps);
}
const SHIP_BLOCK = { x: 0, z: 0, hw: 6.2, hd: 2.4 };
Blockers.push(SHIP_BLOCK);

/* ---------- Membuat bagian-bagian puzzle ---------- */
const hitMat = new THREE.MeshBasicMaterial({ visible: false });
const parts = PARTS.map((def, i) => {
  const inner = new THREE.Group();
  def.build(inner);
  shadowAll(inner);
  const box = new THREE.Box3().setFromObject(inner);
  const home = box.getCenter(V()), size = box.getSize(V());
  inner.position.copy(home).multiplyScalar(-1);

  const s = 1.5 / Math.max(size.x, size.y, size.z);   // skala saat tergeletak di pasir
  const pivot = new THREE.Group();
  pivot.add(inner);
  const minHit = 1.0 / s;   // kotak sentuh minimal ±1 m di dunia
  const hit = new THREE.Mesh(new THREE.BoxGeometry(
    Math.max(size.x * 1.1, minHit), Math.max(size.y * 1.1, minHit), Math.max(size.z * 1.1, minHit)), hitMat);
  hit.userData.part = i;
  pivot.add(hit);
  shipGroup.add(pivot);
  return { def, inner, pivot, hit, home, size, s, placed: false, moving: false };
});

// sebar bagian di pasir dalam urutan acak
{
  const order = [...parts.keys()].sort(() => Math.random() - 0.5);
  const matMat = makeWood(0x9b7b55);
  order.forEach((pi, k) => {
    const row = k < 6 ? 0 : 1;
    const col = row ? k - 6 : k;
    const n = row ? parts.length - 6 : 6;
    const x = (col - (n - 1) / 2) * 4.2, z = row ? -11.5 : -7;
    const gy = sandH(x, z), p = parts[pi];
    p.pivot.scale.setScalar(p.s);
    p.pivot.position.set(x, gy + p.size.y * p.s / 2 + 0.3, z).sub(shipGroup.position);
    p.pivot.rotation.y = Math.random() * Math.PI * 2;
    const mat = new THREE.Mesh(new THREE.BoxGeometry(2, 0.1, 1.6), matMat);
    mat.position.set(x, gy + 0.05, z);
    mat.receiveShadow = true;
    scene.add(mat);
  });
}

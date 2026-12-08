/* =========================================================
   houses.js — rumah panggung Bugis-Makassar yang bisa
   dimasuki. Setiap rumah punya ruang dalam berisi papan
   informasi tentang Tana Beru dan kapal Phinisi.
   Ruang dalam dibangun jauh dari pantai (x = 500 ke atas),
   lalu pemain "dipindahkan" ke sana saat masuk pintu.
   ========================================================= */

const Rooms = [];     // ruang dalam
const Houses = [];    // rumah di pantai

// satu lampu dipakai bergantian untuk ruangan yang sedang dimasuki
const roomLight = new THREE.PointLight(0xffd9a0, 14, 0, 2);
roomLight.position.set(500, 2.7, 0);
scene.add(roomLight);

function addBox(w, h, d, mat, x, y, z, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// memecah teks panjang menjadi beberapa baris
function wrapText(ctx, text, maxW) {
  const words = text.split(' '), lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/* ---------- Tekstur papan informasi ---------- */
function makeBoardTexture(b) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 768;
  const x = c.getContext('2d');
  x.fillStyle = '#f6ead2'; x.fillRect(0, 0, 1024, 768);
  x.fillStyle = '#9e3a24'; x.fillRect(0, 0, 1024, 150);
  x.fillStyle = '#e0a526'; x.fillRect(0, 150, 1024, 10);

  x.fillStyle = '#fbefd9'; x.textBaseline = 'middle';
  let size = 64;
  do { x.font = `bold ${size}px system-ui, sans-serif`; size -= 2; } while (x.measureText(b.title).width > 940 && size > 30);
  x.fillText(b.title, 42, 78);

  x.fillStyle = '#3a2614'; x.font = '42px system-ui, sans-serif'; x.textBaseline = 'alphabetic';
  wrapText(x, b.short, 940).slice(0, 7).forEach((ln, i) => x.fillText(ln, 42, 250 + i * 60));

  x.fillStyle = '#8a5a2e'; x.font = 'italic bold 34px system-ui, sans-serif';
  x.fillText('Tekan E untuk membaca selengkapnya ▸', 42, 725);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// tikar bergaris untuk lantai
const tikarTex = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  const cols = ['#c9a25f', '#9e3a24', '#c9a25f', '#e0c27f', '#2f5d50', '#e0c27f'];
  for (let i = 0; i < 16; i++) { x.fillStyle = cols[i % cols.length]; x.fillRect(0, i * 16, 256, 16); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

/* ---------- Rumah panggung di pantai ---------- */
function rumahPanggung(x, z, ry) {
  const g = new THREE.Group();
  const post = makeWood(0x5e3d22), wall = makeWood(0xa8784a), roof = makeWood(0x6b3f22);
  for (const px of [-1.8, 0, 1.8]) for (const pz of [-1.3, 1.3]) addBox(0.2, 2, 0.2, post, px, 1, pz, g);
  addBox(4, 2, 3, wall, 0, 3, 0, g);
  const r = new THREE.Mesh(new THREE.CylinderGeometry(0, 2.9, 1.8, 4, 1), roof);
  r.rotation.y = Math.PI / 4; r.scale.set(1.3, 1, 1); r.position.y = 4.9;
  g.add(r);
  // pintu
  addBox(0.95, 1.6, 0.06, makeWood(0x3b2414), 0, 2.8, 1.52, g);
  addBox(1.15, 0.12, 0.1, post, 0, 3.65, 1.53, g);
  // teras kecil & tangga
  addBox(1.6, 0.1, 0.7, post, 0, 1.97, 1.85, g);
  // tangga: dua kayu samping (miring) + anak tangga datar
  // bawah di tanah (z ≈ 3.9, y ≈ 0.2), atas di teras (z ≈ 2.1, y ≈ 1.8)
  for (const sx of [-0.42, 0.42]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 2.4), post);
    rail.position.set(sx, 1, 3.0);
    rail.rotation.x = 0.75;   // positif = ujung luar turun ke tanah
    g.add(rail);
  }
  for (let i = 0; i < 6; i++) {
    const t = (i + 0.5) / 6;
    addBox(0.8, 0.06, 0.28, post, 0, 0.18 + 1.64 * t, 3.88 - 1.76 * t, g);
  }
  shadowAll(g);
  g.position.set(x, sandH(x, z), z);
  g.rotation.y = ry;
  scene.add(g);
  Blockers.push({ x, z, hw: 2.4, hd: 2.4 });
}

/* ---------- Ruang dalam rumah ---------- */
function buildRoom(i, H) {
  const R = { x: 500 + i * 40, z: 0, hw: 4, hd: 3, h: 3.2, H, index: i, boards: [] };
  const g = new THREE.Group();
  g.position.set(R.x, 0, R.z);
  scene.add(g);

  const floorM = makeWood(0x9a6a3c), wallM = makeWood(0xc8a074), beamM = makeWood(0x5e3d22), ceilM = makeWood(0x8a6238);
  const W = R.hw * 2, D = R.hd * 2, T = 0.15;

  // lantai, langit-langit, dinding
  addBox(W + 0.3, 0.2, D + 0.3, floorM, 0, -0.1, 0, g);
  addBox(W + 0.3, T, D + 0.3, ceilM, 0, R.h + T / 2, 0, g);
  addBox(W, R.h, T, wallM, 0, R.h / 2, -R.hd - T / 2, g);
  addBox(T, R.h, D, wallM, -R.hw - T / 2, R.h / 2, 0, g);
  addBox(T, R.h, D, wallM, R.hw + T / 2, R.h / 2, 0, g);
  const sideW = (W - 1.2) / 2;   // dinding depan dengan lubang pintu 1.2 m
  addBox(sideW, R.h, T, wallM, -(0.6 + sideW / 2), R.h / 2, R.hd + T / 2, g);
  addBox(sideW, R.h, T, wallM, 0.6 + sideW / 2, R.h / 2, R.hd + T / 2, g);
  addBox(1.2, R.h - 2.2, T, wallM, 0, 2.2 + (R.h - 2.2) / 2, R.hd + T / 2, g);

  // cahaya siang di ambang pintu
  const day = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.2), new THREE.MeshBasicMaterial({ color: 0xfff4dc }));
  day.position.set(0, 1.1, R.hd + T + 0.05); day.rotation.y = Math.PI;
  g.add(day);

  // jendela di dinding samping
  const skyM = new THREE.MeshBasicMaterial({ color: 0xbfe0f0 });
  for (const s of [-1, 1]) for (const wz of [-2.1, 2.1]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.9), skyM);
    win.position.set(s * (R.hw - 0.01), 1.75, wz);
    win.rotation.y = -s * Math.PI / 2;
    g.add(win);
    addBox(0.05, 0.95, 0.06, beamM, s * (R.hw - 0.03), 1.75, wz, g);
    addBox(0.05, 0.06, 0.85, beamM, s * (R.hw - 0.03), 1.75, wz, g);
  }

  // tiang sudut & balok
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(0.2, R.h, 0.2, beamM, sx * (R.hw - 0.1), R.h / 2, sz * (R.hd - 0.1), g);
  for (const bz of [-1.2, 1.2]) addBox(W, 0.18, 0.18, beamM, 0, R.h - 0.09, bz, g);

  // tikar
  const tikar = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), new THREE.MeshStandardMaterial({ map: tikarTex, roughness: 1 }));
  tikar.rotation.x = -Math.PI / 2; tikar.position.y = 0.01;
  g.add(tikar);

  // meja rendah di tengah
  addBox(1.5, 0.08, 0.85, beamM, 0, 0.45, 0, g);
  for (const sx of [-0.65, 0.65]) for (const sz of [-0.33, 0.33]) addBox(0.08, 0.45, 0.08, beamM, sx, 0.22, sz, g);
  Blockers.push({ x: R.x, z: R.z, hw: 1.0, hd: 0.7 });

  if (H.miniature) {
    // miniatur Phinisi dari model yang sama dengan puzzle
    const mini = new THREE.Group();
    PARTS.forEach(p => p.build(mini));
    mini.scale.setScalar(0.11);
    mini.position.set(0, 0.52, 0);
    mini.rotation.y = 0.5;
    g.add(mini);
  } else {
    // gentong tanah liat & cangkir
    const clay = new THREE.MeshStandardMaterial({ color: 0x9b5a35, roughness: 0.9 });
    const jar = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), clay);
    jar.scale.set(1, 1.2, 1); jar.position.set(R.hw - 0.6, 0.42, -R.hd + 0.6);
    g.add(jar);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.1, 10), clay);
    cup.position.set(0.3, 0.54, 0.1);
    g.add(cup);
    Blockers.push({ x: R.x + R.hw - 0.6, z: R.z - R.hd + 0.6, hw: 0.45, hd: 0.45 });
  }

  // lampu gantung
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffc870, emissiveIntensity: 1.5 }));
  lamp.position.set(0, R.h - 0.55, 0);
  g.add(lamp);
  addBox(0.02, 0.4, 0.02, beamM, 0, R.h - 0.25, 0, g);

  // papan informasi: 2 di dinding belakang, 1 di kiri, 1 di kanan
  const spots = [
    { x: -1.9, z: -R.hd + 0.05, ry: 0 },
    { x: 1.9, z: -R.hd + 0.05, ry: 0 },
    { x: -R.hw + 0.05, z: 0, ry: Math.PI / 2 },
    { x: R.hw - 0.05, z: 0, ry: -Math.PI / 2 },
  ];
  H.boards.forEach((b, k) => {
    const s = spots[k], bg = new THREE.Group();
    addBox(1.75, 1.35, 0.06, beamM, 0, 0, 0, bg);
    const tex = makeBoardTexture(b);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2),
      new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.9 }));
    face.position.z = 0.035;
    face.userData.board = { ...b, id: `${i}-${k}`, house: H.sign };
    bg.add(face);
    bg.position.set(s.x, 1.65, s.z);
    bg.rotation.y = s.ry;
    g.add(bg);
    R.boards.push(face);
  });

  shadowAll(g);
  R.door = V(R.x, 0, R.z + R.hd - 0.6);
  Rooms.push(R);
  return R;
}

/* ---------- Membuat semua rumah ---------- */
HOUSES.forEach((H, i) => {
  rumahPanggung(H.x, H.z, H.ry);
  const fwd = V(Math.sin(H.ry), 0, Math.cos(H.ry));      // arah depan rumah
  const right = V(Math.cos(H.ry), 0, -Math.sin(H.ry));
  const stair = V(H.x, 0, H.z).addScaledVector(fwd, 3.7);
  const signPos = V(H.x, 0, H.z).addScaledVector(fwd, 3.4).addScaledVector(right, 2.1);
  makeSign(H.sign.toUpperCase(), signPos.x, signPos.z, H.ry);
  Houses.push({ H, fwd, stair, room: buildRoom(i, H) });
});

const TOTAL_BOARDS = HOUSES.reduce((a, h) => a + h.boards.length, 0);

/* =========================================================
   world.js — dunia 3D: renderer, langit, pantai, laut,
   pohon kelapa, rumah panggung, dermaga, pelampung, pulau
   ========================================================= */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* ---------- Renderer, scene, kamera ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.55;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc4dce8, 90, 330);

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 3000);
camera.rotation.order = 'YXZ';  
scene.add(camera);               

/* ---------- Langit & cahaya ---------- */
const sunDir = V().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 28), THREE.MathUtils.degToRad(145));
function makeSky() {
  const s = new Sky();
  s.scale.setScalar(1500);
  const u = s.material.uniforms;
  u.turbidity.value = 6; u.rayleigh.value = 1.6;
  u.mieCoefficient.value = 0.005; u.mieDirectionalG.value = 0.8;
  u.sunPosition.value.copy(sunDir);
  return s;
}
scene.add(makeSky());
{
  const envScene = new THREE.Scene();
  envScene.add(makeSky());
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(envScene).texture;
}
scene.add(new THREE.HemisphereLight(0xdfefff, 0xc9a978, 0.5));

const sunLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
Object.assign(sunLight.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 200 });
sunLight.shadow.bias = -0.0005;
scene.add(sunLight, sunLight.target);

// bayangan mengikuti posisi pemain
function followSun(pos) {
  sunLight.target.position.copy(pos);
  sunLight.position.copy(pos).addScaledVector(sunDir, 80);
}

/* ---------- Tinggi pasir ---------- */
function sandH(x, z) {
  let y = z < 5 ? Math.min(0.6, (5 - z) * 0.045) : -Math.min(3, (z - 5) * 0.13);
  if (z < -22) y += (-22 - z) * 0.09;   // bukit kecil di belakang kampung
  return y + Math.sin(x * 0.3) * Math.cos(z * 0.25) * 0.06;
}

/* ---------- Pasir ---------- */
{
  const g = new THREE.PlaneGeometry(320, 170, 160, 85);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, -40);
  const p = g.attributes.position, col = [];
  const dry = new THREE.Color(0xe8d3a0), wet = new THREE.Color(0xb89a68), grass = new THREE.Color(0x6f8a45), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, sandH(x, z));
    c.copy(dry).lerp(wet, THREE.MathUtils.smoothstep(z, 1, 6));
    // rumput di area hutan kelapa (belakang & samping)
    const g = Math.max(THREE.MathUtils.smoothstep(-z, 31, 37), THREE.MathUtils.smoothstep(Math.abs(x), 49, 55));
    c.lerp(grass, z < 3 ? g : 0);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const sand = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  sand.receiveShadow = true;
  scene.add(sand);
}

/* ---------- Laut berombak ---------- */
const seaGeo = new THREE.PlaneGeometry(520, 420, 104, 84);
seaGeo.rotateX(-Math.PI / 2);
const seaBase = seaGeo.attributes.position.array.slice();
const sea = new THREE.Mesh(seaGeo, new THREE.MeshStandardMaterial({
  color: 0x1a8aa6, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.86 }));
sea.position.set(0, CFG.WATER_Y, 175);
scene.add(sea);

function updateSea(t) {
  const a = seaGeo.attributes.position.array;
  for (let i = 0; i < a.length; i += 3) {
    const x = seaBase[i], z = seaBase[i + 2];
    a[i + 1] = Math.sin(x * 0.15 + t) * 0.12 + Math.cos(z * 0.2 + t * 1.3) * 0.1;
  }
  seaGeo.attributes.position.needsUpdate = true;
  seaGeo.computeVertexNormals();
}

/* ---------- Tekstur serat kayu (digambar dengan canvas) ---------- */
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
  t.anisotropy = 4;
  return t;
})();
const makeWood = (hex, side = THREE.FrontSide) =>
  new THREE.MeshStandardMaterial({ color: hex, map: grainTex, roughness: 0.85, side });

function shadowAll(obj) {
  obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
}

/* ---------- Penghalang jalan (kotak sederhana) ---------- */
const Blockers = [];   // { x, z, hw, hd } — setengah lebar & setengah dalam

/* ---------- Pohon kelapa ---------- */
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
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a6248, roughness: 1 });
const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f7d2c, roughness: 0.8, side: THREE.DoubleSide });
const nutMat = new THREE.MeshStandardMaterial({ color: 0x5a4a1e });

function palm(x, z, h, lean, baseY) {
  const g = new THREE.Group();
  const top = V(lean, h, 0);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(
    new THREE.QuadraticBezierCurve3(V(), V(lean * 0.2, h * 0.5, 0), top), 12, 0.2, 8), trunkMat));
  for (let i = 0; i < 8; i++) {
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.copy(top);
    leaf.rotation.y = i / 8 * Math.PI * 2 + Math.random() * 0.3;
    leaf.rotation.z = (Math.random() - 0.5) * 0.3;
    g.add(leaf);
  }
  for (let i = 0; i < 3; i++) {
    const n = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), nutMat);
    n.position.copy(top).add(V(Math.cos(i * 2) * 0.25, -0.25, Math.sin(i * 2) * 0.25));
    g.add(n);
  }
  shadowAll(g);
  g.position.set(x, baseY ?? sandH(x, z), z);
  g.rotation.y = Math.random() * Math.PI * 2;
  scene.add(g);
  if (baseY === undefined) Blockers.push({ x, z, hw: 0.4, hd: 0.4 });
}
[[-16, -6, 7, 1.6], [-20, -12, 8, 1.2], [15, -5, 7.5, -1.4], [19, -13, 8.5, -1], [-13, -21, 7, 0.8],
 [13, -22, 7.5, -0.9], [30, -3, 6.5, -1.8], [-31, -3, 7, 2], [-40, -8, 8, 1], [40, -10, 7.5, -1.2]]
  .forEach(a => palm(...a));

/* ---------- Hutan kelapa sebagai pembatas ----------
   Ratusan pohon digambar dengan InstancedMesh: satu bentuk
   batang & daun dipakai berulang kali agar game tetap ringan. */
function palmForest(spots) {
  const N = spots.length, LEAVES = 7;
  const trunkGeo = new THREE.TubeGeometry(
    new THREE.QuadraticBezierCurve3(V(), V(0.24, 3.5, 0), V(1.2, 7, 0)), 8, 0.2, 6);
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, N);
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, N * LEAVES);
  const m = new THREE.Matrix4(), l = new THREE.Matrix4(), top = new THREE.Matrix4().makeTranslation(1.2, 7, 0);
  const q = new THREE.Quaternion(), e = new THREE.Euler(), one = V(1, 1, 1);
  spots.forEach(([x, z], i) => {
    const sc = 0.8 + Math.random() * 0.5;
    q.setFromEuler(e.set(0, Math.random() * Math.PI * 2, 0));
    m.compose(V(x, sandH(x, z), z), q, V(sc, sc * (0.9 + Math.random() * 0.3), sc));
    trunks.setMatrixAt(i, m);
    for (let j = 0; j < LEAVES; j++) {
      q.setFromEuler(e.set(0, j / LEAVES * Math.PI * 2 + Math.random() * 0.4, (Math.random() - 0.5) * 0.3));
      l.compose(V(), q, one);
      leaves.setMatrixAt(i * LEAVES + j, m.clone().multiply(top).multiply(l));
    }
  });
  trunks.castShadow = leaves.castShadow = true;
  scene.add(trunks, leaves);
}
function bushes(spots) {
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0x3d6b2a, roughness: 0.9, flatShading: true });
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  spots.forEach(([x, z], i) => {
    const s = 1.2 + Math.random() * 1.2;
    q.setFromEuler(e.set(0, Math.random() * 6.28, 0));
    m.compose(V(x, sandH(x, z) + 0.3, z), q, V(s, s * (0.6 + Math.random() * 0.5), s));
    mesh.setMatrixAt(i, m);
  });
  mesh.castShadow = true;
  scene.add(mesh);
}
{
  const jitter = a => (Math.random() - 0.5) * a;
  const trees = [], shrubs = [];
  // di belakang kampung
  for (let z = -35; z > -72; z -= 3.4)
    for (let x = -84; x <= 84; x += 3.4) trees.push([x + jitter(2.4), z + jitter(2.4)]);
  // di sisi kiri & kanan pantai
  for (const side of [-1, 1])
    for (let x = 54; x <= 84; x += 3.6)
      for (let z = -33; z < 6; z += 3.6) trees.push([side * (x + jitter(2)), z + jitter(2)]);
  palmForest(trees);
  // semak rapat di batas agar celah antar batang tertutup
  for (let i = 0; i < 280; i++) shrubs.push([jitter(168), -34.5 - Math.random() * 12]);
  for (let i = 0; i < 140; i++) shrubs.push([(i % 2 ? 1 : -1) * (52.5 + Math.random() * 10), -34 + Math.random() * 40]);
  bushes(shrubs);
}

/* ---------- Tumpukan kayu bahan kapal ---------- */
{
  const m = makeWood(0x8a6238);
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 4, 10), m);
    c.rotation.z = Math.PI / 2; c.castShadow = true;
    c.position.set(-12, sandH(-12, -2) + 0.25 + Math.floor(i / 3) * 0.45, -2 + (i % 3) * 0.52 + (i >= 3 ? 0.26 : 0));
    scene.add(c);
  }
  Blockers.push({ x: -12, z: -1.5, hw: 2.2, hd: 1 });
}

/* ---------- Papan penunjuk ---------- */
function makeSign(text, x, z, ry) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192;
  const g2 = c.getContext('2d');
  g2.fillStyle = '#6b4423'; g2.fillRect(0, 0, 512, 192);
  g2.strokeStyle = '#e0a526'; g2.lineWidth = 10; g2.strokeRect(8, 8, 496, 176);
  g2.fillStyle = '#fbefd9';
  let size = 56;   // perkecil huruf jika teks terlalu panjang
  do { g2.font = `bold ${size}px system-ui, sans-serif`; size -= 2; } while (g2.measureText(text).width > 460 && size > 24);
  g2.textAlign = 'center'; g2.textBaseline = 'middle';
  g2.fillText(text, 256, 98);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const side = makeWood(0x6b4423), face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 0.08), [side, side, side, side, face, face]);
  board.position.y = 2;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8), side);
  post.position.y = 1.1;
  const g = new THREE.Group(); g.add(board, post); shadowAll(g);
  g.position.set(x, sandH(x, z), z); g.rotation.y = ry;
  scene.add(g);
  Blockers.push({ x, z, hw: 0.3, hd: 0.3 });
}

/* ---------- Dermaga / jembatan kayu ---------- */
function buildPier(P) {
  const g = new THREE.Group();
  const plankM = makeWood(0xa47a4c), postM = makeWood(0x5e3d22);
  for (let z = P.z0; z < P.z1; z += 0.6) {
    const pl = new THREE.Mesh(new THREE.BoxGeometry(P.w, 0.1, 0.52), plankM);
    pl.position.set(P.x, P.y - 0.05, z + 0.3);
    pl.rotation.y = (Math.random() - 0.5) * 0.02;
    g.add(pl);
  }
  for (let z = P.z0 + 1; z <= P.z1; z += 3) for (const s of [-1, 1]) {
    const bottom = sandH(P.x, z) - 0.5, h = P.y + 0.6 - bottom;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, h, 8), postM);
    post.position.set(P.x + s * (P.w / 2 - 0.1), bottom + h / 2, z);
    g.add(post);
  }
  shadowAll(g);
  scene.add(g);
}
buildPier(DOCK);
buildPier(JETTY);
makeSign('DERMAGA', DOCK.x + 2.6, DOCK.z0 - 1.5, Math.PI);
makeSign('TEMPAT MEMANCING', JETTY.x - 2.6, JETTY.z0 - 1.5, Math.PI);

// perlengkapan memancing di ujung jembatan
{
  const ex = JETTY.x, ez = JETTY.z1 - 1;
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.4, 14, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x3d6f8f, side: THREE.DoubleSide }));
  bucket.position.set(ex + 0.8, JETTY.y + 0.2, ez);
  const stool = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), makeWood(0x7a5230));
  stool.position.set(ex - 0.7, JETTY.y + 0.2, ez - 0.5);
  const g = new THREE.Group(); g.add(bucket, stool); shadowAll(g); scene.add(g);
}

/* ---------- Pelampung (misi berlayar) ---------- */
const buoys = BUOYS.map(([x, z]) => {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xd8342a, roughness: 0.5 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.5 });
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xd8342a, side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 1.4, 16), red); body.position.y = 0.3;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.73, 0.79, 0.3, 16), white); band.position.y = 0.55;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), white); pole.position.y = 2;
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), flagMat); flag.position.set(0.45, 2.9, 0);
  g.add(body, band, pole, flag);
  g.scale.setScalar(1.6);
  shadowAll(g);
  g.position.set(x, CFG.WATER_Y, z);
  scene.add(g);
  return { g, x, z, red, flagMat, done: false, phase: Math.random() * 6 };
});

/* ---------- Pulau kecil ---------- */
{
  const m = new THREE.MeshStandardMaterial({ color: 0xe3cc96, roughness: 1 });
  const rock = new THREE.MeshStandardMaterial({ color: 0x6f6a62, roughness: 1 });
  for (const I of ISLANDS) {
    const isl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), m);
    isl.scale.set(I.r, 3, I.r);
    isl.position.set(I.x, -1.6, I.z);
    isl.receiveShadow = true;
    scene.add(isl);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7, d = I.r * 0.35 * (i % 2 ? 1 : 0.4);
      palm(I.x + Math.cos(a) * d, I.z + Math.sin(a) * d, 6 + i, (i % 2 ? 1 : -1) * 1.2, 1.1);
    }
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3 + 0.5;
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8 + Math.random()), rock);
      r.position.set(I.x + Math.cos(a) * I.r * 0.95, -0.2, I.z + Math.sin(a) * I.r * 0.95);
      r.castShadow = true;
      scene.add(r);
    }
  }
}

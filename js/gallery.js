/* =========================================================
   gallery.js — menampilkan setiap model 3D dari models.js,
   lalu mengekspornya menjadi file .glb (format glTF biner)
   yang bisa dibuka di Blender, Windows 3D Viewer, dll.
   ========================================================= */

const $ = id => document.getElementById(id);

/* ---------- Renderer & scene ---------- */
const stage = $('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdfe9ef);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 500);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.2;

const sun = new THREE.DirectionalLight(0xfff1dc, 1.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

// alas pasir bundar sebagai tempat bayangan
const ground = new THREE.Mesh(new THREE.CircleGeometry(1, 64),
  new THREE.MeshStandardMaterial({ color: 0xe8d3a0, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

/* ---------- Pemilihan model ---------- */
let current = null, currentIndex = -1, wire = false;

function measure(obj) {
  let meshes = 0, tris = 0, verts = 0;
  const mats = new Set();
  obj.traverse(o => {
    if (!o.geometry) return;
    const g = o.geometry, pos = g.attributes.position;
    if (o.isMesh) {
      meshes++;
      tris += g.index ? g.index.count / 3 : pos.count / 3;
    }
    verts += pos.count;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => mats.add(m));
  });
  return { meshes, tris: Math.round(tris), verts, mats: mats.size };
}

function setWire(obj, on) {
  obj.traverse(o => {
    if (!o.material) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if ('wireframe' in m) m.wireframe = on; });
  });
}

function select(i) {
  if (current) scene.remove(current);
  currentIndex = i;
  const def = Models[i];
  current = def.build();
  current.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  setWire(current, wire);

  // letakkan di tengah, alas menyentuh y = 0
  const bb = new THREE.Box3().setFromObject(current);
  const c = bb.getCenter(new THREE.Vector3()), size = bb.getSize(new THREE.Vector3());
  current.position.x -= c.x;
  current.position.z -= c.z;
  current.position.y -= bb.min.y;
  scene.add(current);

  // atur kamera, alas, dan cahaya sesuai ukuran model
  const r = Math.max(size.x, size.y, size.z);
  ground.scale.setScalar(Math.max(size.x, size.z) * 0.9 + r * 0.2);
  controls.target.set(0, size.y * 0.45, 0);
  camera.position.set(r * 1.2, size.y * 0.55 + r * 0.45, r * 1.35);
  controls.minDistance = r * 0.3;
  controls.maxDistance = r * 5;
  controls.update();
  sun.position.set(r * 1.5, r * 2.5, r * 1.2);
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 8 });
  sun.shadow.camera.updateProjectionMatrix();

  // info
  $('mName').textContent = def.name;
  $('mDesc').textContent = def.desc;
  const s = measure(current);
  $('mStats').innerHTML = [
    ['Ukuran', `${size.x.toFixed(1)} × ${size.y.toFixed(1)} × ${size.z.toFixed(1)} m`],
    ['Mesh', s.meshes], ['Segitiga', s.tris.toLocaleString('id-ID')],
    ['Titik', s.verts.toLocaleString('id-ID')], ['Material', s.mats],
  ].map(([k, v]) => `<span class="stat">${k}: <b>${v}</b></span>`).join('');

  document.querySelectorAll('.item').forEach((el, k) => el.classList.toggle('active', k === i));
  try { history.replaceState(null, '', '#' + def.id); } catch (e) { /* abaikan */ }
}

/* ---------- Ekspor .glb ---------- */
function download(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function exportGLB(def) {
  return new Promise((resolve, reject) => {
    const obj = def.build();   // model baru yang bersih, tanpa mode kerangka
    new GLTFExporter().parse(obj,
      result => { download(new Blob([result], { type: 'model/gltf-binary' }), `${def.id}.glb`); resolve(); },
      err => reject(err),
      { binary: true });
  });
}

let statusTimer;
function status(msg, ms = 2500) {
  const el = $('status');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => el.classList.remove('show'), ms);
}

$('glbBtn').onclick = async () => {
  const def = Models[currentIndex];
  try { await exportGLB(def); status(`${def.id}.glb diunduh`); }
  catch (e) { console.error(e); status('Gagal mengekspor model'); }
};

$('allBtn').onclick = async () => {
  const btn = $('allBtn');
  btn.disabled = true;
  for (let i = 0; i < Models.length; i++) {
    status(`Mengekspor ${i + 1}/${Models.length}: ${Models[i].name}…`, 4000);
    try { await exportGLB(Models[i]); } catch (e) { console.error(e); }
    await new Promise(r => setTimeout(r, 500));   // jeda agar browser tidak memblokir unduhan beruntun
  }
  status('Semua model selesai diunduh. Jika browser bertanya, izinkan unduhan beberapa file.', 5000);
  btn.disabled = false;
};

$('shotBtn').onclick = () => {
  renderer.render(scene, camera);
  renderer.domElement.toBlob(b => download(b, `${Models[currentIndex].id}.png`));
  status('Gambar PNG disimpan');
};

$('rotBtn').onclick = () => {
  controls.autoRotate = !controls.autoRotate;
  $('rotBtn').classList.toggle('on', controls.autoRotate);
};
$('wireBtn').onclick = () => {
  wire = !wire;
  setWire(current, wire);
  $('wireBtn').classList.toggle('on', wire);
};

/* ---------- Daftar model ---------- */
Models.forEach((def, i) => {
  const b = document.createElement('button');
  b.className = 'item';
  b.innerHTML = `${def.name}<small>${def.id}.glb</small>`;
  b.onclick = () => select(i);
  $('list').appendChild(b);
});

/* ---------- Ukuran & loop ---------- */
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(h, 1);
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);
resize();

const start = Models.findIndex(m => '#' + m.id === location.hash);
select(start >= 0 ? start : 0);

(function loop() {
  requestAnimationFrame(loop);
  controls.update();
  renderer.render(scene, camera);
})();

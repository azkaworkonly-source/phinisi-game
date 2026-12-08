/* =========================================================
   player.js — input (keyboard, mouse, layar sentuh) dan
   gerakan pemain sudut pandang orang pertama
   ========================================================= */

const Input = {
  keys: {},
  action: false,   // E / klik (sekali tekan)
  hint: false,     // H
  cancel: false,   // Q
  mouseDown: false, touchHold: false,
  lookX: 0, lookY: 0,
  stick: { x: 0, y: 0 },
  locked: false,
  isTouch: matchMedia('(pointer: coarse)').matches,
};
const holding = () => !!(Input.keys.Space || Input.mouseDown || Input.touchHold);
const canvasEl = renderer.domElement;

/* ---------- Keyboard ---------- */
addEventListener('keydown', e => {
  if (e.code === 'Space') e.preventDefault();
  if (!e.repeat) {
    if (e.code === 'KeyE') Input.action = true;
    if (e.code === 'KeyH') Input.hint = true;
    if (e.code === 'KeyQ') Input.cancel = true;
  }
  Input.keys[e.code] = true;
});
addEventListener('keyup', e => { Input.keys[e.code] = false; });
addEventListener('blur', () => { Input.keys = {}; Input.mouseDown = false; });

/* ---------- Mouse + pointer lock ---------- */
function lockPointer() {
  if (Input.isTouch) return;
  try {
    const r = canvasEl.requestPointerLock();
    if (r && r.catch) r.catch(() => {});
  } catch (err) { /* abaikan: pemain bisa klik layar lagi */ }
}
canvasEl.addEventListener('mousedown', e => {
  if (Input.isTouch) return;
  if (!Input.locked) { if (Game.canLock()) lockPointer(); return; }
  if (e.button === 0) { Input.action = true; Input.mouseDown = true; }
});
addEventListener('mouseup', () => { Input.mouseDown = false; });
addEventListener('mousemove', e => {
  if (Input.locked) { Input.lookX += e.movementX; Input.lookY += e.movementY; }
});
document.addEventListener('pointerlockchange', () => {
  Input.locked = document.pointerLockElement === canvasEl;
  if (!Input.locked) Game.onUnlock();
});

/* ---------- Layar sentuh ---------- */
if (Input.isTouch) {
  document.body.classList.add('touch');
  const stick = $('stick'), knob = $('knob');
  let stickId = null, center = { x: 0, y: 0 }, lookId = null, last = { x: 0, y: 0 };

  const moveStick = t => {
    let dx = (t.clientX - center.x) / 50, dy = (t.clientY - center.y) / 50;
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    Input.stick.x = dx; Input.stick.y = -dy;
    knob.style.transform = `translate(${dx * 38}px, ${dy * 38}px)`;
  };
  stick.addEventListener('touchstart', e => {
    const t = e.changedTouches[0], r = stick.getBoundingClientRect();
    stickId = t.identifier;
    center = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    moveStick(t); e.preventDefault();
  }, { passive: false });
  stick.addEventListener('touchmove', e => {
    for (const t of e.changedTouches) if (t.identifier === stickId) moveStick(t);
    e.preventDefault();
  }, { passive: false });
  const endStick = e => {
    for (const t of e.changedTouches) if (t.identifier === stickId) {
      stickId = null; Input.stick.x = Input.stick.y = 0; knob.style.transform = '';
    }
  };
  stick.addEventListener('touchend', endStick);
  stick.addEventListener('touchcancel', endStick);

  // geser di layar untuk melihat sekeliling
  canvasEl.addEventListener('touchstart', e => {
    if (lookId !== null) return;
    const t = e.changedTouches[0];
    lookId = t.identifier; last = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  canvasEl.addEventListener('touchmove', e => {
    for (const t of e.changedTouches) if (t.identifier === lookId) {
      Input.lookX += (t.clientX - last.x) * 2.2;
      Input.lookY += (t.clientY - last.y) * 2.2;
      last = { x: t.clientX, y: t.clientY };
    }
    e.preventDefault();
  }, { passive: false });
  const endLook = e => { for (const t of e.changedTouches) if (t.identifier === lookId) lookId = null; };
  canvasEl.addEventListener('touchend', endLook);
  canvasEl.addEventListener('touchcancel', endLook);

  const act = $('actBtn');
  act.addEventListener('pointerdown', e => { Input.action = true; Input.touchHold = true; e.preventDefault(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => act.addEventListener(ev, () => { Input.touchHold = false; }));
  $('hintBtn').addEventListener('pointerdown', () => { Input.hint = true; });
}
$('fishCancel').addEventListener('click', () => { Input.cancel = true; });

/* ---------- Pemain ---------- */
const Player = { pos: V(0, 0, -18), yaw: Math.PI, pitch: -0.08, bob: 0 };

function onPier(P, x, z) {
  return Math.abs(x - P.x) < P.w / 2 - 0.2 && z >= P.z0 - 0.4 && z <= P.z1 - 0.3;
}
// tinggi tanah di (x, z), atau null jika tidak bisa dilewati
function groundAt(x, z) {
  // di dalam rumah: dibatasi dinding ruangan
  for (const R of Rooms) {
    if (Math.abs(x - R.x) < R.hw + 3 && Math.abs(z - R.z) < R.hd + 3) {
      if (Math.abs(x - R.x) > R.hw - 0.35 || Math.abs(z - R.z) > R.hd - 0.35) return null;
      for (const b of Blockers) if (Math.abs(x - b.x) < b.hw && Math.abs(z - b.z) < b.hd) return null;
      return 0;
    }
  }
  if (onPier(DOCK, x, z)) return DOCK.y;
  if (onPier(JETTY, x, z)) return JETTY.y;
  // laut di depan, hutan kelapa di belakang & samping
  if (z > 6 || z < -33.5 || Math.abs(x) > 51) return null;
  for (const b of Blockers) if (Math.abs(x - b.x) < b.hw && Math.abs(z - b.z) < b.hd) return null;
  return sandH(x, z);
}
Player.pos.y = groundAt(Player.pos.x, Player.pos.z);

function applyLook(sens = 0.0022) {
  Player.yaw -= Input.lookX * sens;
  Player.pitch -= Input.lookY * sens;
  Player.pitch = THREE.MathUtils.clamp(Player.pitch, -1.45, 1.45);
  Input.lookX = Input.lookY = 0;
}
const lookDir = () => V(-Math.sin(Player.yaw), 0, -Math.cos(Player.yaw));

function updateWalk(dt) {
  applyLook();
  const k = Input.keys;
  let f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + Input.stick.y;
  let s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + Input.stick.x;
  const len = Math.hypot(f, s);
  if (len > 1) { f /= len; s /= len; }
  const sp = (k.ShiftLeft || k.ShiftRight) ? CFG.RUN : CFG.WALK;
  const sy = Math.sin(Player.yaw), cy = Math.cos(Player.yaw);
  const dx = (-sy * f + cy * s) * sp * dt;
  const dz = (-cy * f - sy * s) * sp * dt;

  const p = Player.pos;
  if (groundAt(p.x + dx, p.z + dz) !== null) { p.x += dx; p.z += dz; }
  else if (groundAt(p.x + dx, p.z) !== null) p.x += dx;      // meluncur di sepanjang dinding
  else if (groundAt(p.x, p.z + dz) !== null) p.z += dz;

  const gy = groundAt(p.x, p.z) ?? p.y;
  p.y += (gy - p.y) * Math.min(1, dt * 12);
  const moving = len > 0.1;
  if (moving) Player.bob += dt * sp * 1.6;
  camera.position.set(p.x, p.y + CFG.EYE + (moving ? Math.sin(Player.bob) * 0.05 : 0), p.z);
  camera.rotation.set(Player.pitch, Player.yaw, 0);
}

// hanya menoleh, tanpa berjalan (saat memancing / animasi)
function updateLookOnly() {
  applyLook();
  camera.position.set(Player.pos.x, Player.pos.y + CFG.EYE, Player.pos.z);
  camera.rotation.set(Player.pitch, Player.yaw, 0);
}

/* =========================================================
   SoleStudio - main.js
   HCI & Computer Graphics Assignment 2
   Amina Khan (232655), BS Software Engineering, GCUF

   What this file does:
     1. Sets up the Three.js renderer, scene and camera
     2. Lights: ambient + directional (sun) + point (bulb)
     3. Builds the procedural sneaker (see shoe.js)
     4. Mouse picking: hover highlight + click to select a part
     5. Colour and finish swapping with a smooth colour glide + undo
     6. Transformations (turn, tilt, size, move) from sliders and keyboard
     7. Camera: orbit / zoom / pan + preset views with smooth moves
     8. FPS counter
   ========================================================= */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildShoe } from './shoe.js';

/* ---------------------------------------------------------
   DATA: colours, finishes and the parts of the shoe
   --------------------------------------------------------- */
const COLOURS = [
  { name: 'Snow White',    hex: '#f4f4f2' },
  { name: 'Cloud Grey',    hex: '#c9ccd3' },
  { name: 'Graphite',      hex: '#3a3d45' },
  { name: 'Jet Black',     hex: '#17181c' },
  { name: 'Royal Blue',    hex: '#2a49e0' },
  { name: 'Sky Blue',      hex: '#6cb4f0' },
  { name: 'Mint',          hex: '#5cc9a7' },
  { name: 'Sunset Orange', hex: '#ff7a30' },
  { name: 'Cherry Red',    hex: '#d7263d' },
  { name: 'Gum Brown',     hex: '#b07a45' },
];

// roughness: 1 = very rough (no shine), 0 = mirror-like
// metalness: 0 = plastic/fabric, 1 = metal
// clearcoat: an extra shiny layer on top (like varnish)
const FINISHES = {
  matte:    { label: 'Matte',    roughness: 0.92, metalness: 0.0,  clearcoat: 0.0 },
  satin:    { label: 'Satin',    roughness: 0.55, metalness: 0.0,  clearcoat: 0.15 },
  glossy:   { label: 'Glossy',   roughness: 0.28, metalness: 0.0,  clearcoat: 1.0 },
  metallic: { label: 'Metallic', roughness: 0.30, metalness: 0.85, clearcoat: 0.3 },
};

const PARTS = [
  { key: 'upper',   name: 'Upper',          colour: 'Snow White', finish: 'satin' },
  { key: 'toe',     name: 'Toe cap',        colour: 'Cloud Grey', finish: 'satin' },
  { key: 'heel',    name: 'Heel counter',   colour: 'Royal Blue', finish: 'satin' },
  { key: 'stripe',  name: 'Side stripe',    colour: 'Royal Blue', finish: 'satin' },
  { key: 'laces',   name: 'Laces',          colour: 'Snow White', finish: 'matte' },
  { key: 'collar',  name: 'Collar',         colour: 'Graphite',   finish: 'matte' },
  { key: 'midsole', name: 'Midsole',        colour: 'Snow White', finish: 'satin' },
  { key: 'outsole', name: 'Outsole',        colour: 'Gum Brown',  finish: 'matte' },
];
const DEFAULT_DESIGN = PARTS.map(p => ({ key: p.key, colour: p.colour, finish: p.finish }));

const ACCENT = new THREE.Color('#2a49e0');   // same blue as the UI, used for the hover tint
const colourByName = name => COLOURS.find(c => c.name === name);

/* ---------------------------------------------------------
   1. RENDERER, SCENE, CAMERA
   --------------------------------------------------------- */
const stage = document.getElementById('stage');
const canvas = document.getElementById('scene');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();   // background stays see-through, the CSS gradient shows behind

// A soft "room" reflection so glossy and metallic finishes have something to reflect.
// It is kept weak so the three real lights below do most of the work.
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 60);
const TARGET = new THREE.Vector3(0, 0.42, 0);   // the point the camera looks at (middle of the shoe)

/* ---------------------------------------------------------
   2. LIGHTS (ambient + directional + point)
   --------------------------------------------------------- */
const ambient = new THREE.AmbientLight(0xffffff, 0.9);
scene.add(ambient);

// "Sun": a directional light that also casts the shadow on the floor
const sun = new THREE.DirectionalLight(0xffffff, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -3; sun.shadow.camera.right = 3;
sun.shadow.camera.top = 3; sun.shadow.camera.bottom = -3;
sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 20;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
sun.target.position.copy(TARGET);
scene.add(sun, sun.target);

// "Spot bulb": a warm point light. A small glowing ball shows where it is.
const bulb = new THREE.PointLight(0xffd6a0, 22, 0, 2);   // warm colour so you can see which light is which
bulb.position.set(-1.2, 1.9, 1.6);
const bulbBall = new THREE.Mesh(
  new THREE.SphereGeometry(0.035, 16, 12),
  new THREE.MeshBasicMaterial({ color: 0xffe9b0, toneMapped: false })   // not tone mapped, so it looks bright like a bulb
);
bulb.add(bulbBall);
scene.add(bulb);

function placeSun(angleDeg) {
  // the sun moves on a circle around the shoe, 50 degrees above the floor
  const a = THREE.MathUtils.degToRad(angleDeg), r = 6;
  sun.position.set(Math.cos(a) * r * 0.64, r * 0.77, Math.sin(a) * r * 0.64).add(TARGET);
}
placeSun(40);

// Floor that only shows the shadow
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 30),
  new THREE.ShadowMaterial({ opacity: 0.22 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

/* ---------------------------------------------------------
   3. MATERIALS AND THE SHOE
   MeshPhysicalMaterial = Three.js' physically based material.
   It gives diffuse reflection (the base colour) and specular
   reflection (the shiny highlight) controlled by roughness.
   --------------------------------------------------------- */
const state = {};      // per part: current colour, finish, hover amount, animations
const materials = {};

for (const p of PARTS) {
  const f = FINISHES[p.finish];
  const mat = new THREE.MeshPhysicalMaterial({
    color: colourByName(p.colour).hex,
    roughness: f.roughness, metalness: f.metalness,
    clearcoat: f.clearcoat, clearcoatRoughness: 0.12,
  });
  materials[p.key] = mat;
  state[p.key] = {
    name: p.name,
    colourName: p.colour,
    finish: p.finish,
    colour: mat.color.clone(),          // colour shown right now (animated)
    colourFrom: mat.color.clone(),
    colourTo: mat.color.clone(),
    colourT: 1,                         // 0..1 progress of the colour glide
    rough: f.roughness, metal: f.metalness, coat: f.clearcoat,
    finishFrom: null, finishT: 1,
    hover: 0, hoverTarget: 0,           // 0..1 how much hover tint is shown
  };
}

const extra = {
  lining: new THREE.MeshStandardMaterial({ color: 0x2b2e36, roughness: 0.95, side: THREE.BackSide }),
  insole: new THREE.MeshStandardMaterial({ color: 0x4a4e58, roughness: 0.9 }),
  metal:  new THREE.MeshStandardMaterial({ color: 0xc8ccd4, roughness: 0.25, metalness: 0.9 }),
};

const { group: shoeModel, meshes: pickable } = buildShoe(materials, extra);

// Two groups so the shoe turns and grows around its own middle:
//   pivot  -> gets the user's rotation, scale and position
//   shoeModel inside it is moved down so its middle sits on the pivot
const SHOE_MID = 0.40;
const pivot = new THREE.Group();
shoeModel.position.y = -SHOE_MID;
pivot.add(shoeModel);
scene.add(pivot);

/* ---------------------------------------------------------
   4. CAMERA CONTROLS (orbit, zoom, pan)
   --------------------------------------------------------- */
const controls = new OrbitControls(camera, canvas);
controls.target.copy(TARGET);
controls.enableDamping = true;          // smooth slow-down after you let go
controls.dampingFactor = 0.08;
controls.minDistance = 2.2;
controls.maxDistance = 12;
controls.maxPolarAngle = THREE.MathUtils.degToRad(88);  // never go under the floor
controls.autoRotateSpeed = 1.6;

// Preset views: direction from the target and distance
const VIEWS = {
  threeQuarter: { dir: new THREE.Vector3(0.62, 0.42, 0.66), dist: 4.6, label: '3/4 view' },
  front:        { dir: new THREE.Vector3(1, 0.28, 0),        dist: 4.4, label: 'Front' },
  side:         { dir: new THREE.Vector3(0, 0.2, 1),         dist: 4.5, label: 'Side' },
  back:         { dir: new THREE.Vector3(-1, 0.28, 0),       dist: 4.4, label: 'Back' },
  top:          { dir: new THREE.Vector3(0.0, 1, 0.12),      dist: 4.9, label: 'Top' },
};

// On narrow screens the camera needs to step back so the whole shoe fits.
function fitFactor() {
  const aspect = camera.aspect || 1;
  return aspect < 1.35 ? 1.35 / aspect : 1;
}

// Smooth camera move. I move in spherical coordinates (angle + distance)
// around the target so the camera swings around the shoe instead of
// going straight through it.
let camTween = null;
function goToView(name, instant = false) {
  const v = VIEWS[name];
  const endTarget = TARGET.clone();
  const endPos = endTarget.clone().add(v.dir.clone().normalize().multiplyScalar(v.dist * fitFactor()));
  document.querySelectorAll('.view-btn[data-view]').forEach(b =>
    b.setAttribute('aria-pressed', String(b.dataset.view === name)));
  if (instant) {
    camera.position.copy(endPos); controls.target.copy(endTarget); controls.update();
    camTween = null;
    return;
  }
  const s0 = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  const s1 = new THREE.Spherical().setFromVector3(endPos.clone().sub(endTarget));
  // take the short way round
  let dTheta = s1.theta - s0.theta;
  dTheta = Math.atan2(Math.sin(dTheta), Math.cos(dTheta));
  camTween = {
    t: 0, dur: 0.85, s0, dTheta, s1,
    target0: controls.target.clone(), target1: endTarget,
  };
}

function updateCamTween(dt) {
  if (!camTween) return;
  camTween.t = Math.min(1, camTween.t + dt / camTween.dur);
  const k = easeInOutCubic(camTween.t);
  const { s0, s1 } = camTween;
  const sph = new THREE.Spherical(
    THREE.MathUtils.lerp(s0.radius, s1.radius, k),
    THREE.MathUtils.lerp(s0.phi, s1.phi, k),
    s0.theta + camTween.dTheta * k,
  );
  controls.target.lerpVectors(camTween.target0, camTween.target1, k);
  camera.position.setFromSpherical(sph).add(controls.target);
  if (camTween.t >= 1) camTween = null;
}

// If the user grabs the camera during a move, stop the move and let them drive.
controls.addEventListener('start', () => {
  camTween = null;
  document.querySelectorAll('.view-btn[data-view]').forEach(b => b.setAttribute('aria-pressed', 'false'));
});

function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

/* ---------------------------------------------------------
   5. UI: part list, swatches, finishes
   --------------------------------------------------------- */
const $ = id => document.getElementById(id);
let selected = 'upper';

const partList = $('partList');
for (const p of PARTS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'part-btn';
  b.dataset.part = p.key;
  b.setAttribute('role', 'radio');
  b.innerHTML = `<span class="dot"></span><span>${p.name}</span>`;
  b.addEventListener('click', () => selectPart(p.key, true));
  b.addEventListener('mouseenter', () => { state[p.key].hoverTarget = 1; });
  b.addEventListener('mouseleave', () => { if (hovered !== p.key) state[p.key].hoverTarget = 0; });
  partList.appendChild(b);
}

const swatchBox = $('swatches');
for (const c of COLOURS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'swatch';
  b.style.background = c.hex;
  // light colours get a dark tick so the tick is always readable
  if (new THREE.Color(c.hex).getHSL({}).l > 0.6) b.style.setProperty('--tick', '#1c2233');
  b.title = c.name;
  b.setAttribute('aria-label', c.name);
  b.setAttribute('role', 'radio');
  b.dataset.colour = c.name;
  b.addEventListener('click', () => applyChange(selected, { colour: c.name }));
  swatchBox.appendChild(b);
}

const finishBox = $('finishes');
for (const [key, f] of Object.entries(FINISHES)) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'seg';
  b.textContent = f.label;
  b.setAttribute('role', 'radio');
  b.dataset.finish = key;
  b.addEventListener('click', () => applyChange(selected, { finish: key }));
  finishBox.appendChild(b);
}

// Refresh every button so it shows the current state (feedback)
function refreshPanel() {
  for (const b of partList.children) {
    const s = state[b.dataset.part];
    b.setAttribute('aria-checked', String(b.dataset.part === selected));
    b.querySelector('.dot').style.background = colourByName(s.colourName).hex;
  }
  const s = state[selected];
  for (const b of swatchBox.children) b.setAttribute('aria-checked', String(b.dataset.colour === s.colourName));
  for (const b of finishBox.children) b.setAttribute('aria-checked', String(b.dataset.finish === s.finish));
  $('selName').textContent = s.name;
  $('selColor').textContent = `${s.colourName}, ${FINISHES[s.finish].label.toLowerCase()}`;
  $('undoBtn').disabled = undoStack.length === 0;
}

function selectPart(key, pulse) {
  selected = key;
  refreshPanel();
  if (pulse) flashPart(key);
}

// short blue flash on the 3D part so the user sees which part they picked
function flashPart(key) {
  const s = state[key];
  s.hover = 1;
  s.hoverTarget = hovered === key ? 1 : 0;
}

/* ---------------------------------------------------------
   6. CHANGING COLOUR / FINISH + UNDO
   --------------------------------------------------------- */
const undoStack = [];

function snapshot(key) {
  const s = state[key];
  return { key, colour: s.colourName, finish: s.finish };
}

// change = { colour?: name, finish?: key }
function applyChange(key, change, recordUndo = true) {
  const s = state[key];
  const newColour = change.colour ?? s.colourName;
  const newFinish = change.finish ?? s.finish;
  if (newColour === s.colourName && newFinish === s.finish) return;
  if (recordUndo) undoStack.push([snapshot(key)]);
  setPart(key, newColour, newFinish);
  refreshPanel();
}

// starts the smooth animation towards the new colour and finish
function setPart(key, colourName, finishKey) {
  const s = state[key];
  if (colourName !== s.colourName) {
    s.colourFrom.copy(s.colour);
    s.colourTo.set(colourByName(colourName).hex);
    s.colourT = 0;
    s.colourName = colourName;
  }
  if (finishKey !== s.finish) {
    s.finishFrom = { r: s.rough, m: s.metal, c: s.coat };
    s.finishT = 0;
    s.finish = finishKey;
  }
}

function undo() {
  const entry = undoStack.pop();
  if (!entry) return;
  for (const snap of entry) setPart(snap.key, snap.colour, snap.finish);
  if (entry.length === 1) {
    selected = entry[0].key;
    toast(`Undo: ${state[entry[0].key].name} back to ${entry[0].colour}`);
  } else {
    toast('Undo: design restored');
  }
  refreshPanel();
}

function resetDesign() {
  const before = PARTS.map(p => snapshot(p.key));
  const changed = DEFAULT_DESIGN.some(d => state[d.key].colourName !== d.colour || state[d.key].finish !== d.finish);
  if (!changed) { toast('Design is already the default'); return; }
  undoStack.push(before);                       // whole design as one undo step
  for (const d of DEFAULT_DESIGN) setPart(d.key, d.colour, d.finish);
  refreshPanel();
  toast('Design reset (you can undo this)');
}

$('undoBtn').addEventListener('click', undo);
$('resetAll').addEventListener('click', resetDesign);

// runs every frame: moves colours and finishes a little closer to their target
function updatePartAnimations(dt) {
  for (const key in state) {
    const s = state[key], m = materials[key];
    if (s.colourT < 1) {
      s.colourT = Math.min(1, s.colourT + dt / 0.45);
      s.colour.copy(s.colourFrom).lerp(s.colourTo, easeInOutCubic(s.colourT));
    }
    if (s.finishT < 1) {
      s.finishT = Math.min(1, s.finishT + dt / 0.35);
      const f = FINISHES[s.finish], k = easeInOutCubic(s.finishT);
      s.rough = THREE.MathUtils.lerp(s.finishFrom.r, f.roughness, k);
      s.metal = THREE.MathUtils.lerp(s.finishFrom.m, f.metalness, k);
      s.coat = THREE.MathUtils.lerp(s.finishFrom.c, f.clearcoat, k);
    }
    // hover tint fades in and out instead of snapping
    s.hover += (s.hoverTarget - s.hover) * (1 - Math.exp(-dt * 14));
    // Mix the real colour with the accent blue. Mixing works on white
    // parts too (white turns light blue), which an emissive glow did not.
    m.color.copy(s.colour).lerp(ACCENT, 0.25 * s.hover);
    m.emissive.copy(ACCENT).multiplyScalar(0.10 * s.hover);
    m.roughness = s.rough;
    m.metalness = s.metal;
    m.clearcoat = s.coat;
  }
}

/* ---------------------------------------------------------
   7. HOVER AND CLICK (ray picking)
   --------------------------------------------------------- */
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let mouseInside = false, mouseMoved = false;
let hovered = null;
const tip = $('tip');

canvas.addEventListener('pointermove', e => {
  const r = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
  mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  tip.style.left = (e.clientX - r.left) + 'px';
  tip.style.top = (e.clientY - r.top) + 'px';
  mouseInside = true;
  mouseMoved = true;
});
canvas.addEventListener('pointerleave', () => { mouseInside = false; setHovered(null); });

function pickPart() {
  raycaster.setFromCamera(mouse, camera);
  const hit = raycaster.intersectObjects(pickable, false)[0];
  return hit ? hit.object.userData.part : null;
}

function setHovered(key) {
  if (key === hovered) return;
  if (hovered) state[hovered].hoverTarget = 0;
  hovered = key;
  if (key) {
    state[key].hoverTarget = 1;
    tip.textContent = key === selected ? `${state[key].name} (selected)` : `${state[key].name}: click to edit`;
    tip.classList.add('show');
    canvas.classList.add('over-part');
  } else {
    tip.classList.remove('show');
    canvas.classList.remove('over-part');
  }
}

// A click only counts if the mouse did not move much (otherwise it was an orbit drag)
let downAt = null;
canvas.addEventListener('pointerdown', e => { downAt = { x: e.clientX, y: e.clientY, button: e.button }; });
canvas.addEventListener('pointerup', e => {
  if (!downAt || downAt.button !== 0) return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
  downAt = null;
  if (moved > 5) return;
  const key = pickPart();
  if (key) {
    selectPart(key, true);
    tip.textContent = `${state[key].name} (selected)`;
    toast(`Editing ${state[key].name}`);
  }
});

/* ---------------------------------------------------------
   8. TRANSFORMATIONS (translate, rotate, scale)
   Slider and keyboard set a target value, and every frame the
   shoe moves part of the way there, so movement looks smooth.
   --------------------------------------------------------- */
const tfTarget = { ry: 0, rx: 0, s: 100, px: 0, py: 0 };
const tfNow = { ...tfTarget };
let spin = false, spinAngle = 0;

const TF_SLIDERS = {
  ry: { input: 'tfRy', out: 'tfRyOut', fmt: v => `${Math.round(v)}°` },
  rx: { input: 'tfRx', out: 'tfRxOut', fmt: v => `${Math.round(v)}°` },
  s:  { input: 'tfS',  out: 'tfSOut',  fmt: v => `${Math.round(v)}%` },
  px: { input: 'tfPx', out: 'tfPxOut', fmt: v => v.toFixed(2) },
  py: { input: 'tfPy', out: 'tfPyOut', fmt: v => v.toFixed(2) },
};
for (const [k, cfg] of Object.entries(TF_SLIDERS)) {
  $(cfg.input).addEventListener('input', e => setTf(k, parseFloat(e.target.value)));
}

function setTf(k, value) {
  const el = $(TF_SLIDERS[k].input);
  value = THREE.MathUtils.clamp(value, parseFloat(el.min), parseFloat(el.max));
  tfTarget[k] = value;
  el.value = value;
  $(TF_SLIDERS[k].out).textContent = TF_SLIDERS[k].fmt(value);
}

function resetTransform() {
  for (const k of Object.keys(tfTarget)) setTf(k, k === 's' ? 100 : 0);
  setSpin(false);
  // bring the extra spin back to the nearest full turn so it does not jump
  spinAngle = Math.atan2(Math.sin(spinAngle), Math.cos(spinAngle));
}

function setSpin(on) {
  spin = on;
  $('spinBtn').setAttribute('aria-pressed', String(on));
}

$('spinBtn').addEventListener('click', () => setSpin(!spin));
$('resetTf').addEventListener('click', () => { resetTransform(); toast('Position reset'); });

function updateTransform(dt) {
  const k = 1 - Math.exp(-dt * 10);
  for (const key of Object.keys(tfNow)) tfNow[key] += (tfTarget[key] - tfNow[key]) * k;
  if (spin) spinAngle += dt * THREE.MathUtils.degToRad(45);
  else spinAngle += (0 - spinAngle) * (spinAngle !== 0 ? k : 0);   // ease back after a reset

  const scale = tfNow.s / 100;
  pivot.rotation.set(THREE.MathUtils.degToRad(tfNow.rx), THREE.MathUtils.degToRad(tfNow.ry) + spinAngle, 0, 'YXZ');
  pivot.scale.setScalar(scale);
  // keep the sole on the floor when the shoe gets bigger or smaller
  pivot.position.set(tfNow.px, SHOE_MID * scale + tfNow.py, 0);
}

/* ---------------------------------------------------------
   9. LIGHT CONTROLS
   --------------------------------------------------------- */
const LIGHT_DEFAULTS = { lgAmb: 0.9, lgKey: 2.6, lgKeyAng: 40, lgRim: 22 };
let bulbOrbit = false, bulbAngle = Math.atan2(bulb.position.z, bulb.position.x);

function setLight(id, value) {
  $(id).value = value;
  if (id === 'lgAmb')    { ambient.intensity = value; $('lgAmbOut').textContent = value.toFixed(1); }
  if (id === 'lgKey')    { sun.intensity = value; $('lgKeyOut').textContent = value.toFixed(1); }
  if (id === 'lgKeyAng') { placeSun(value); $('lgKeyAngOut').textContent = `${Math.round(value)}°`; }
  if (id === 'lgRim')    {
    bulb.intensity = value;
    $('lgRimOut').textContent = String(Math.round(value));
    bulbBall.visible = value > 0;
  }
}
for (const id of Object.keys(LIGHT_DEFAULTS)) {
  $(id).addEventListener('input', e => setLight(id, parseFloat(e.target.value)));
}
$('rimOrbit').addEventListener('change', e => { bulbOrbit = e.target.checked; });
$('resetLights').addEventListener('click', () => {
  for (const [id, v] of Object.entries(LIGHT_DEFAULTS)) setLight(id, v);
  $('rimOrbit').checked = bulbOrbit = false;
  toast('Lighting reset');
});

function updateBulb(dt) {
  if (!bulbOrbit) return;
  bulbAngle += dt * 0.9;
  bulb.position.set(Math.cos(bulbAngle) * 2.0, 1.9, Math.sin(bulbAngle) * 2.0);
}

/* ---------------------------------------------------------
   10. CAMERA BUTTONS AND KEYBOARD
   --------------------------------------------------------- */
document.querySelectorAll('.view-btn[data-view]').forEach(b =>
  b.addEventListener('click', () => goToView(b.dataset.view)));

$('autoCam').addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  $('autoCam').setAttribute('aria-pressed', String(controls.autoRotate));
});

window.addEventListener('keydown', e => {
  // Ctrl+Z (or Cmd+Z on Mac) = undo, works everywhere
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault(); undo(); return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  // when a slider or tick box has focus, let the browser handle the keys
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  const handled = {
    ArrowLeft:  () => setTf('ry', tfTarget.ry - 10),
    ArrowRight: () => setTf('ry', tfTarget.ry + 10),
    ArrowUp:    () => setTf('rx', tfTarget.rx - 5),
    ArrowDown:  () => setTf('rx', tfTarget.rx + 5),
    '+': () => setTf('s', tfTarget.s + 5),
    '=': () => setTf('s', tfTarget.s + 5),   // same key as + without Shift
    '-': () => setTf('s', tfTarget.s - 5),
    a:   () => setTf('px', tfTarget.px - 0.1),
    d:   () => setTf('px', tfTarget.px + 0.1),
    w:   () => setTf('py', tfTarget.py + 0.1),
    s:   () => setTf('py', tfTarget.py - 0.1),
    r:   () => { resetTransform(); toast('Position reset'); },
  }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (handled) { e.preventDefault(); handled(); }
});

/* ---------------------------------------------------------
   11. SMALL HELPERS: toast + first-time tip
   --------------------------------------------------------- */
let toastTimer = 0;
function toast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

/* ---------------------------------------------------------
   12. RESIZE + MAIN LOOP + FPS
   --------------------------------------------------------- */
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);
resize();

const clock = new THREE.Clock();
let fpsFrames = 0, fpsTime = 0;
const fpsEl = $('fps');

function frame() {
  const dt = Math.min(clock.getDelta(), 0.1);   // cap dt so a slow frame does not make things jump

  updateCamTween(dt);
  controls.update();
  updateTransform(dt);
  updateBulb(dt);

  // hover test once per frame (not on every mouse event)
  if (mouseInside && mouseMoved && !camTween) { setHovered(pickPart()); mouseMoved = false; }
  updatePartAnimations(dt);

  renderer.render(scene, camera);

  // FPS = frames counted in the last half second
  fpsFrames++; fpsTime += dt;
  if (fpsTime >= 0.5) {
    fpsEl.textContent = `${Math.round(fpsFrames / fpsTime)} fps`;
    fpsFrames = 0; fpsTime = 0;
  }
}

/* ---------------------------------------------------------
   START: begin a bit far away and glide into the 3/4 view
   --------------------------------------------------------- */
refreshPanel();
camera.position.set(5.5, 3.2, 7.5);
controls.update();
goToView('threeQuarter');
renderer.setAnimationLoop(frame);

// Handy for testing in the browser console (and for taking screenshots)
window.SoleStudio = {
  goToView, selectPart, applyChange, undo, setTf, setLight, setSpin, toast,
  hover: key => setHovered(key),
  finishAnimations() { for (const k in state) { state[k].colourT = Math.max(state[k].colourT, 0.999); } },
  renderer, scene, camera, controls,
};

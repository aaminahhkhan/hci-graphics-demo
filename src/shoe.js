/* =========================================================
   shoe.js - builds the sneaker out of code (no 3D model file).

   Idea: the upper of a shoe is like a tube that runs from the
   heel to the toe. I describe it with two numbers:
     u = position along the shoe (0 = heel, 1 = toe)
     v = position around the cross-section (0 = outer side at the
         sole, PI/2 = top of the shoe, PI = inner side at the sole)
   upperPoint(u, v) turns (u, v) into an (x, y, z) point. Every
   other part (toe cap, heel counter, stripe, tongue, laces) is
   placed on top of that same surface, pushed out a little, so all
   the parts fit together.

   The two soles are flat outlines of a foot (the "footprint")
   pulled upwards with THREE.ExtrudeGeometry.

   Axes: +x points to the toe, +y is up, +z is the outer side.
   ========================================================= */

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const SHOE_LENGTH = 2.8;
export const SOLE_TOP = 0.24;          // height where the upper sits on the midsole

/* ---------- small maths helpers ---------- */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/* ---------- shape of the shoe ---------- */

// Half of the foot width at position u (seen from above).
// The heel and toe are rounded with quarter-ellipses.
function footHalfWidth(u) {
  u = clamp(u, 0, 1);
  // heel 0.36 wide, a bit narrower at the arch, widest at the ball of the foot
  let w = 0.36 - 0.03 * Math.exp(-Math.pow((u - 0.42) / 0.10, 2)) + 0.10 * smoothstep(0.40, 0.72, u);
  if (u < 0.18) w *= Math.sqrt(Math.max(0, 1 - Math.pow((0.18 - u) / 0.18, 2)));   // round heel
  if (u > 0.76) w *= Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.76) / 0.24, 2)));   // round toe
  return w;
}

// Height of the upper above the sole at position u (seen from the side).
function upperHeight(u) {
  let h = 0.68
    + 0.05 * (1 - smoothstep(0.0, 0.10, u))     // heel sticks up a little at the back
    - 0.04 * smoothstep(0.22, 0.42, u)          // ankle area
    - 0.34 * smoothstep(0.42, 1.0, u);          // slope down over the laces to the toe
  if (u > 0.80) h *= 0.08 + 0.92 * Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.80) / 0.20, 2))); // round toe
  return h;
}

// The main formula: (u, v) on the upper -> 3D point.
// "grow" pushes the point outwards, used to lay parts on top of the upper.
const SUPER = 2 / 2.6;   // super-ellipse exponent: flatter top than a plain ellipse
export function upperPoint(u, v, grow = 0, out = new THREE.Vector3()) {
  let x = -SHOE_LENGTH / 2 + SHOE_LENGTH * (0.01 + 0.98 * u);
  // near the heel and toe, "grow" also pushes backwards / forwards,
  // otherwise a part laid on top would leave a gap at the very ends
  const nearEnd = 1 - smoothstep(0.0, 0.12, Math.min(u, 1 - u));
  x += grow * nearEnd * (u < 0.5 ? -1 : 1);
  const hwBase = footHalfWidth(u) * 0.95;
  // sideways push gets smaller where the shoe gets very narrow (heel/toe tip),
  // so parts on the left and right side meet at the back seam with no gap
  const hw = hwBase + grow * Math.min(1, hwBase / 0.12);
  const h = upperHeight(u) + grow;
  const c = Math.cos(v), s = Math.sin(v);
  const z = hw * Math.sign(c) * Math.pow(Math.abs(c), SUPER);
  const y = SOLE_TOP - 0.03 + h * Math.pow(Math.max(s, 0), SUPER); // tucked slightly into the midsole
  return out.set(x, y, z);
}

/* ---------- the foot opening (where your foot goes in) ---------- */
// It is an ellipse in (u, v) space near the heel.
export const OPENING = { u0: 0.20, ru: 0.17, rv: 0.95 };

export function insideOpening(u, v) {
  const a = (u - OPENING.u0) / OPENING.ru;
  const b = (v - Math.PI / 2) / OPENING.rv;
  return a * a + b * b < 1;
}

// lowest v of the opening edge at position u (PI/2 if no opening there)
function openingEdgeV(u) {
  const a = (u - OPENING.u0) / OPENING.ru;
  if (Math.abs(a) >= 1) return Math.PI / 2;
  return Math.PI / 2 - OPENING.rv * Math.sqrt(1 - a * a);
}

/* ---------- generic surface builder ----------
   Makes a grid of nu x nv squares. map(s, t) gives the (u, v, grow)
   for each grid point (s and t go from 0 to 1). keep(u, v) can drop
   squares, which is how the foot opening is cut out. */
function buildSurface(nu, nv, map, keep = null, flip = false) {
  const pos = [], uvs = [], idx = [];
  const p = new THREE.Vector3();
  const params = [];
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      const s = i / nu, t = j / nv;
      const m = map(s, t);
      params.push(m);
      upperPoint(m.u, m.v, m.grow || 0, p);
      pos.push(p.x, p.y, p.z);
      uvs.push(m.u, m.v / Math.PI);
    }
  }
  const id = (i, j) => i * (nv + 1) + j;
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      if (keep) {
        // test the middle of the square
        const a = params[id(i, j)], c = params[id(i + 1, j + 1)];
        if (!keep((a.u + c.u) / 2, (a.v + c.v) / 2)) continue;
      }
      const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1);
      if (flip) idx.push(a, d, b, b, d, c);
      else idx.push(a, b, d, b, c, d);   // this winding makes normals point outwards
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ---------- foot outline for the soles ---------- */
function footprintShape(scale) {
  const N = 120, pts = [];
  for (let i = 0; i <= N; i++) {             // outer side, heel -> toe
    const u = i / N;
    pts.push(new THREE.Vector2((-SHOE_LENGTH / 2 + SHOE_LENGTH * u) * scale, footHalfWidth(u) * scale));
  }
  for (let i = N - 1; i >= 1; i--) {         // inner side, toe -> heel
    const u = i / N;
    pts.push(new THREE.Vector2((-SHOE_LENGTH / 2 + SHOE_LENGTH * u) * scale, -footHalfWidth(u) * scale));
  }
  return new THREE.Shape(pts);
}

// Extrude the outline up by "depth" and lay it flat on the floor.
function soleGeometry(scale, depth, bevel, yBottom) {
  const g = new THREE.ExtrudeGeometry(footprintShape(scale), {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 5, curveSegments: 12,
  });
  g.rotateX(-Math.PI / 2);                   // extrusion direction now points up (+y)
  g.translate(0, yBottom + bevel, 0);
  // join shared corners so the side wall is shaded smoothly (not in flat strips)
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const smooth = mergeVertices(g, 1e-4);
  smooth.computeVertexNormals();
  return smooth;
}

/* ---------- toe spring ----------
   Real trainers curve up at the toe. Every vertex is lifted a bit
   depending on how close it is to the toe. */
function addToeSpring(geo) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) + SHOE_LENGTH / 2) / SHOE_LENGTH;
    const k = Math.max(0, (u - 0.68) / 0.32);
    p.setY(i, p.getY(i) + 0.13 * k * k);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/* ---------- a small knit pattern used as a bump map on the upper ---------- */
function knitTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#b8b8b8';
  g.lineWidth = 5;
  for (let k = -64; k < 128; k += 16) {     // two sets of slanted lines = little "V" stitches
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 32, 64); g.stroke();
    g.beginPath(); g.moveTo(k + 32, 0); g.lineTo(k, 64); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(60, 16);
  return tex;
}

/* =========================================================
   buildShoe(materials) -> { group, meshes }
   materials[partKey] is the material for that part.
   Every mesh that can be clicked gets mesh.userData.part = key.
   ========================================================= */
export function buildShoe(materials, extra) {
  const group = new THREE.Group();
  group.name = 'sneaker';
  const meshes = [];

  function add(geo, partKey, opts = {}) {
    const mat = partKey ? materials[partKey] : opts.material;
    const m = new THREE.Mesh(addToeSpring(geo), mat);
    m.castShadow = opts.castShadow !== false;
    m.receiveShadow = true;
    if (partKey) { m.userData.part = partKey; meshes.push(m); }
    group.add(m);
    return m;
  }

  const PI = Math.PI;

  // 1) Outsole (rubber at the bottom) and 2) Midsole (the thick foam)
  add(soleGeometry(1.02, 0.03, 0.022, 0.0), 'outsole');
  add(soleGeometry(1.01, 0.11, 0.03, 0.07), 'midsole');

  // 3) Upper: the full surface with the foot opening cut out
  materials.upper.bumpMap = knitTexture();
  materials.upper.bumpScale = 1.2;
  add(buildSurface(170, 72, (s, t) => ({ u: s, v: t * PI }), (u, v) => !insideOpening(u, v)), 'upper');

  // inside lining (dark, seen through the opening). Drawn from the inside (BackSide).
  add(buildSurface(80, 48, (s, t) => ({ u: s * 0.5, v: t * PI, grow: -0.035 })), null,
    { material: extra.lining, castShadow: false });
  // insole: the flat bit you see when you look into the shoe
  const insole = new THREE.ShapeGeometry(footprintShape(0.86));
  insole.rotateX(-PI / 2);
  insole.translate(0, SOLE_TOP + 0.004, 0);
  add(insole, null, { material: extra.insole, castShadow: false });

  // 4) Toe cap: covers the front of the upper
  add(buildSurface(40, 72, (s, t) => ({ u: lerp(0.83, 1.0, s), v: t * PI, grow: 0.012 })), 'toe');

  // 5) Heel counter: wraps round the back, lower towards the middle of the shoe.
  //    Its top edge also stays below the opening so the two never overlap.
  const heelTop = (u) => Math.min(1.22 - 0.75 * smoothstep(0.02, 0.27, u), openingEdgeV(u) - 0.12);
  // The front edge is curved: near the sole the counter reaches further forward.
  // s runs from the back of the heel forwards, t from the sole upwards.
  const heelFront = (t) => 0.17 + 0.17 * Math.cos(t * PI / 2);   // curved front edge
  add(buildSurface(50, 24, (s, t) => { const u = s * heelFront(t); return { u, v: t * heelTop(u), grow: 0.012 }; }), 'heel');
  add(buildSurface(50, 24, (s, t) => { const u = s * heelFront(1 - t); const top = heelTop(u); return { u, v: PI - top + t * top, grow: 0.012 }; }), 'heel');

  // 6) Side stripe: a slanted band on both sides, thin at its two ends
  function stripe(s, t, side) {
    const u = lerp(0.34, 0.80, s);
    const centre = lerp(0.80, 0.44, s);
    const half = 0.17 * (1 - 0.4 * s) * Math.pow(Math.sin(PI * s), 0.4);
    const v = centre - half + 2 * half * t;
    return { u, v: side > 0 ? v : PI - (centre + half) + 2 * half * t, grow: 0.02 };
  }
  add(buildSurface(80, 10, (s, t) => stripe(s, t, +1)), 'stripe');
  add(buildSurface(80, 10, (s, t) => stripe(s, t, -1)), 'stripe');

  // 7) Tongue: sits on top of the laces area, its top end lifts up out of the shoe
  add(buildSurface(60, 20, (s, t) => {
    const u = lerp(0.33, 0.84, s);
    return { u, v: PI / 2 - 0.5 + t * 1.0, grow: 0.014 + 0.11 * (1 - smoothstep(0.33, 0.47, u)) };
  }), 'collar');

  // 8) Padded collar: a closed tube around the edge of the opening
  //    (closed loop, so there are no open tube ends to cap)
  const rim = [];
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * PI * 2;
    rim.push(upperPoint(OPENING.u0 + OPENING.ru * Math.cos(a), PI / 2 + OPENING.rv * Math.sin(a), 0.0));
  }
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 160, 0.05, 14, true), 'collar');

  // heel pull tab: a thin loop that leans backwards from the top of the collar
  const tab = new THREE.TorusGeometry(0.06, 0.016, 10, 28);
  tab.scale(1, 1.5, 1);
  tab.rotateY(PI / 2);
  tab.rotateZ(0.45);                      // lean back
  const back = upperPoint(OPENING.u0 - OPENING.ru, PI / 2);
  tab.translate(back.x - 0.05, back.y + 0.06, 0);
  add(tab, 'collar');

  // 9) Laces: criss-cross tubes over the tongue. Open tube ends are
  //    capped with little metal eyelets (spheres).
  const rows = [0.48, 0.545, 0.61, 0.675, 0.74];
  const vL = PI / 2 + 0.42, vR = PI / 2 - 0.42;
  function lace(u1, v1, u2, v2, grow) {
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      // lift the middle a bit more so the lace never cuts into the tongue
      pts.push(upperPoint(lerp(u1, u2, t), lerp(v1, v2, t), grow + 0.02 * Math.sin(PI * t)));
    }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.021, 8, false), 'laces');
  }
  for (let i = 0; i < rows.length - 1; i++) {
    lace(rows[i], vL, rows[i + 1], vR, 0.040);
    lace(rows[i], vR, rows[i + 1], vL, 0.052);
  }
  lace(rows[0], vL, rows[0], vR, 0.040);              // straight bar at the bottom
  const eyelet = new THREE.SphereGeometry(0.034, 14, 10);
  for (const u of rows) {
    for (const v of [vL, vR]) {
      const p = upperPoint(u, v, 0.03);
      add(eyelet.clone().translate(p.x, p.y, p.z), null, { material: extra.metal });
    }
  }

  return { group, meshes };
}

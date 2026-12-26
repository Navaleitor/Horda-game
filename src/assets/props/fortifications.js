// Fortificaciones Nv1–4 y fabricador: geometría procedural con color por vértice. Dueño: weapons-props-artist.
//
// createFort(type, level) → { root, head|null, muzzles:[Vector3 en espacio de head|root], spin|null }
//   root: origen en el suelo, el frente mira a −Z. head: gira en Y (yaw relativo) y X (cabeceo).
// Dos materiales compartidos: `solid` (iluminado) y `glow` (emisivo). El color de acento sube con el nivel:
//   Nv1 óxido · Nv2 acero · Nv3 rojo · Nv4 azul.

import * as THREE from 'three';
import { box, cylY, cylZ, part, merge, shared, mesh } from './geometry.js';
import { paint } from './enemies.js';

const ACCENT = [0, 0xc07a35, 0x9fb0b8, 0xe0402a, 0x3aa0ff];
const GLOW = [0, 0xffa030, 0xffe08a, 0xff3020, 0x40b8ff];
const DARK = 0x24282b, STEEL = 0x6a7278, RUST = 0x7a5a42, WOOD = 0x6b4a30;

let mats = null;
export function fortMaterials() {
  if (!mats) {
    mats = {
      solid: new THREE.MeshStandardMaterial({ name: 'fort.body', vertexColors: true, roughness: 0.55, metalness: 0.4 }),
      wreck: new THREE.MeshStandardMaterial({ name: 'fort.wreck', color: 0x2a2622, roughness: 1, metalness: 0.1 }),
      glow: new THREE.MeshBasicMaterial({ name: 'fort.glow', vertexColors: true, toneMapped: false }),
      beam: new THREE.MeshBasicMaterial({ name: 'fort.beam', vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
      ghostOk: new THREE.MeshBasicMaterial({ name: 'fort.ghostOk', color: 0x40ff80, transparent: true, opacity: 0.45, depthWrite: false }),
      ghostBad: new THREE.MeshBasicMaterial({ name: 'fort.ghostBad', color: 0xff4030, transparent: true, opacity: 0.45, depthWrite: false }),
    };
  }
  return mats;
}

const P = (geo, c) => paint(geo, c);
const spike = (x, y, z, rx, rz, h = 0.8) => part(new THREE.ConeGeometry(0.05, h, 5), [x, y, z], [rx, 0, rz]);

function barrierParts(l) {
  const solid = [], glow = [], beam = [];
  const W = 2.6;
  if (l === 1) {
    solid.push(P(box(W, 0.12, 0.14, [0, 0.12, 0.25]), WOOD), P(box(W, 0.12, 0.14, [0, 0.12, -0.2]), WOOD));
    for (let i = 0; i < 9; i++) {
      const x = -W / 2 + 0.15 + i * (W - 0.3) / 8;
      solid.push(P(spike(x, 0.42, -0.22, -0.9, 0), STEEL), P(spike(x + 0.1, 0.48, 0.1, -0.35, 0.1), RUST));
    }
  } else if (l === 2) {
    for (const x of [-1.25, 0, 1.25]) solid.push(P(box(0.08, 1.0, 0.08, [x, 0.5, 0], [0, 0, 0.25]), RUST), P(box(0.08, 1.0, 0.08, [x, 0.5, 0], [0, 0, -0.25]), RUST));
    for (const [y, z, r] of [[0.36, -0.3, 0.34], [0.36, 0.3, 0.34], [0.85, 0, 0.32]]) {
      const pts = [];
      for (let i = 0; i <= 110; i++) { const a = i * 0.62; pts.push(new THREE.Vector3(-W / 2 + (W * i) / 110, y + Math.sin(a) * r, z + Math.cos(a) * r)); }
      solid.push(P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, 0.014, 4), 0xb8c0c6));
    }
  } else {
    for (const x of [-1.25, 1.25]) {
      solid.push(P(box(0.24, 0.1, 0.5, [x, 0.05, 0]), DARK), P(box(0.16, 1.15, 0.2, [x, 0.6, 0]), STEEL), P(box(0.2, 0.08, 0.26, [x, 1.2, 0]), ACCENT[l]));
      for (let i = 0; i < 4; i++) glow.push(P(box(0.19, 0.06, 0.06, [x, 0.22 + i * 0.27, 0]), GLOW[l]));
    }
    for (let i = 0; i < 4; i++) {
      glow.push(P(box(W - 0.2, 0.025, 0.025, [0, 0.22 + i * 0.27, 0]), GLOW[l]));
      beam.push(P(box(W - 0.2, 0.12, 0.12, [0, 0.22 + i * 0.27, 0]), GLOW[l]));
    }
    if (l === 4) beam.push(P(box(W - 0.2, 0.95, 0.02, [0, 0.62, 0]), 0x1a5aa0));
  }
  return { solid, glow, beam };
}

function turretParts(l) {
  const A = ACCENT[l];
  const base = [], head = [], glow = [];
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + Math.PI; base.push(P(part(new THREE.BoxGeometry(0.1, 0.1, 0.75), [Math.sin(a) * 0.36, 0.14, Math.cos(a) * 0.36], [0.22, a, 0]), DARK)); }
  base.push(P(cylY(0.09, 0.8, [0, 0.55, 0], 10), STEEL), P(cylY(0.17, 0.1, [0, 0.98, 0], 12), DARK));
  const muzzles = [];
  const w = 0.2 + l * 0.03;
  head.push(P(box(w, 0.24, 0.6, [0, 0, 0]), A), P(box(w * 0.7, 0.1, 0.4, [0, 0.16, 0.02]), DARK));
  head.push(P(box(0.04, 0.05, 0.24, [-0.12, -0.02, 0.4]), DARK), P(box(0.04, 0.05, 0.24, [0.12, -0.02, 0.4]), DARK));
  const barrels = l >= 3 ? [-0.075, 0.075] : [0];
  for (const x of barrels) {
    const len = 0.7 + l * 0.08;
    head.push(P(cylZ(0.03 + l * 0.006, len, [x, 0.02, -0.3 - len / 2], 10), STEEL), P(cylZ(0.055, 0.1, [x, 0.02, -0.3 - len], 10), DARK));
    muzzles.push(new THREE.Vector3(x, 0.02, -0.36 - len));
  }
  head.push(P(box(0.2, 0.22, 0.26, [0.24, -0.04, 0.05]), DARK));
  if (l >= 2) for (const s of [-1, 1]) head.push(P(box(0.42, 0.62, 0.05, [s * 0.37, 0.06, -0.34], [0, s * -0.22, 0]), A), P(box(0.3, 0.08, 0.06, [s * 0.37, 0.3, -0.36], [0, s * -0.22, 0]), DARK));
  if (l >= 4) head.push(P(box(0.3, 0.2, 0.36, [0, 0.34, 0.02]), DARK));
  glow.push(P(box(w + 0.02, 0.03, 0.3, [0, 0.06, 0]), GLOW[l]));
  if (l >= 4) for (const x of [-0.08, 0.08]) glow.push(P(cylZ(0.045, 0.02, [x, 0.34, -0.17], 10), 0xff7020));
  return { solid: base, head, headGlow: glow, headY: 1.14, muzzles };
}

function sentryParts(l) {
  const A = ACCENT[l];
  const base = [], head = [], glow = [];
  base.push(P(cylY(0.36, 0.1, [0, 0.05, 0], 8), DARK), P(cylY(0.13, 0.62, [0, 0.4, 0], 8), STEEL), P(cylY(0.2, 0.1, [0, 0.74, 0], 10), DARK));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; base.push(P(box(0.1, 0.08, 0.1, [Math.sin(a) * 0.38, 0.04, Math.cos(a) * 0.38]), A)); }
  head.push(P(box(0.36, 0.26, 0.38, [0, 0, 0.02]), A), P(box(0.22, 0.12, 0.2, [0, 0.18, 0.04]), DARK));
  const muzzles = [];
  for (const s of l >= 2 ? [-1, 1] : [1]) {
    head.push(P(box(0.11, 0.14, 0.34, [s * 0.24, 0, -0.04]), DARK), P(cylZ(0.024 + l * 0.004, 0.42, [s * 0.24, 0, -0.4], 8), STEEL));
    muzzles.push(new THREE.Vector3(s * 0.24, 0, -0.62));
  }
  if (l >= 3) for (const s of [-1, 1]) head.push(P(box(0.05, 0.4, 0.42, [s * 0.34, 0.02, 0]), A));
  if (l >= 4) head.push(P(cylY(0.09, 0.34, [0, 0.06, 0.28], 10), 0xd05020));
  glow.push(P(box(0.2, 0.05, 0.02, [0, 0.03, -0.175]), GLOW[l]), P(cylY(0.03, 0.12, [0, 0.29, 0.04], 6), GLOW[l]));
  return { solid: base, head, headGlow: glow, headY: 0.93, muzzles };
}

function decoyParts(l) {
  const A = ACCENT[l];
  const solid = [P(cylY(0.32, 0.08, [0, 0.04, 0], 10), DARK), P(cylY(0.04, 0.9, [0, 0.5, 0], 8), STEEL)];
  solid.push(P(part(new THREE.CapsuleGeometry(0.2, 0.42, 4, 10), [0, 1.12, 0]), l === 1 ? 0xb89868 : A), P(part(new THREE.SphereGeometry(0.14, 12, 8), [0, 1.62, 0]), 0xd8c098));
  for (const s of [-1, 1]) solid.push(P(part(new THREE.CapsuleGeometry(0.065, 0.42, 3, 8), [s * 0.34, 1.16, 0], [0, 0, s * 0.5]), l === 1 ? 0xb89868 : A));
  const glow = [P(part(new THREE.TorusGeometry(0.12, 0.018, 6, 18), [0, 1.18, -0.2]), GLOW[l]), P(part(new THREE.SphereGeometry(0.035, 8, 6), [0, 1.18, -0.21]), GLOW[l])];
  if (l >= 2) solid.push(P(box(0.4, 0.34, 0.1, [0, 1.16, -0.17]), DARK), P(part(new THREE.SphereGeometry(0.17, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), [0, 1.65, 0]), DARK));
  if (l >= 3) for (const s of [-1, 1]) { solid.push(P(cylY(0.06, 0.3, [s * 0.12, 0.72, 0.12], 8), 0xc03020)); glow.push(P(box(0.03, 0.03, 0.03, [s * 0.12, 0.9, 0.12]), 0xff3020)); }
  if (l >= 4) { solid.push(P(cylY(0.02, 0.5, [0, 2.0, 0.1], 6), STEEL)); glow.push(P(part(new THREE.TorusGeometry(0.42, 0.025, 6, 26), [0, 0.45, 0], [Math.PI / 2, 0, 0]), GLOW[4])); }
  return { solid, glow };
}

const BUILD = { barrier: barrierParts, turret: turretParts, sentry: sentryParts, decoy: decoyParts };
const MUZ = {};

export function createFort(type, level) {
  const M = fortMaterials();
  const key = `fort.${type}.${level}`;
  let d = null;
  const parts = () => d || (d = BUILD[type](level));
  const root = new THREE.Group();
  root.name = key;
  const add = (to, name, mat) => {
    const k = `${key}.${name}`;
    const list = MUZ[k];
    if (list === null) return;
    if (list === undefined) { const p = parts()[name]; if (!p || !p.length) { MUZ[k] = null; return; } MUZ[k] = 1; }
    const m = mesh(shared(k, () => merge(parts()[name])), mat, name);
    if (mat !== M.solid) { m.castShadow = false; m.receiveShadow = false; }
    to.add(m);
  };
  add(root, 'solid', M.solid);
  add(root, 'glow', M.glow);
  add(root, 'beam', M.beam);
  let head = null, muzzles = [];
  if (type === 'turret' || type === 'sentry') {
    if (!MUZ[key]) MUZ[key] = { y: parts().headY, muzzles: parts().muzzles };
    head = new THREE.Group();
    head.position.y = MUZ[key].y;
    head.rotation.order = 'YXZ';
    add(head, 'head', M.solid);
    add(head, 'headGlow', M.glow);
    root.add(head);
    muzzles = MUZ[key].muzzles;
  }
  return { root, head, muzzles };
}

/** Sustituye el material de todas las mallas (fantasma / destruida). */
export function overrideMaterial(root, mat) {
  root.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = false; } });
}

/** Fabricador: consola con brazo y holograma. Origen en el suelo, el frente (pantalla) mira a −Z. */
export function createFabricator() {
  const M = fortMaterials();
  const root = new THREE.Group();
  root.name = 'fabricator';
  const A = 0xd89a30;
  root.add(mesh(merge([
    P(box(2.2, 0.25, 1.4, [0, 0.12, 0]), DARK), P(box(1.7, 0.75, 0.8, [0, 0.6, 0.15]), STEEL), P(box(1.8, 0.12, 0.95, [0, 1.0, 0.1], [0.25, 0, 0]), DARK),
    P(box(0.3, 1.9, 0.4, [-0.95, 1.05, 0.35]), A), P(box(0.3, 1.9, 0.4, [0.95, 1.05, 0.35]), A), P(box(2.3, 0.3, 0.5, [0, 2.1, 0.35]), DARK),
    P(box(0.16, 0.16, 0.7, [0, 2.0, -0.1]), STEEL), P(cylY(0.06, 0.4, [0, 1.8, -0.4], 8), STEEL),
  ]), M.solid, 'fab.solid'));
  root.add(mesh(merge([
    P(box(1.4, 0.02, 0.6, [0, 1.08, 0.08], [0.25, 0, 0]), 0x40d8ff), P(box(2.0, 0.08, 0.02, [0, 2.1, 0.09]), 0x40d8ff),
    P(box(0.04, 1.4, 0.02, [-0.95, 1.05, 0.14]), 0x40d8ff), P(box(0.04, 1.4, 0.02, [0.95, 1.05, 0.14]), 0x40d8ff),
  ]), M.glow, 'fab.glow'));
  const holo = mesh(P(new THREE.OctahedronGeometry(0.2, 0).toNonIndexed(), 0x40d8ff), M.beam, 'fab.holo');
  holo.position.set(0, 1.5, -0.2);
  holo.castShadow = holo.receiveShadow = false;
  root.add(holo);
  return { root, holo };
}

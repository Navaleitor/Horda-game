// Robots enemigos: geometría procedural por piezas con color por vértice. Dueño: character-artist.
//
// Miran a −Z. Cada tipo devuelve { parts: { nombre: { geo, joint:[x,y,z], swing } } }:
//   geo en espacio local de la articulación; `swing` = cómo lo anima src/ai/enemyRender.js:
//   'torso' | 'head' | 'armL' | 'armR' | 'legL' | 'legR' | 'spin' (gira) .
// Las piezas `glow` (ojos, núcleos) van en otra malla sin iluminación.

import * as THREE from 'three';
import { box, cylY, cylZ, part, merge } from './geometry.js';

export function paint(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const ball = (r, pos, scale) => part(new THREE.IcosahedronGeometry(r, 1), pos, [0, 0, 0], scale);
const cone = (r, h, pos, rot) => part(new THREE.ConeGeometry(r, h, 6), pos, rot);
const J = (geos, joint, swing, glow) => ({ geo: merge(geos), joint, swing, glow: glow ? merge(glow) : null });

const DARK = 0x23272b, STEEL = 0x5b636a;

/** Pierna articulada en la cadera: baja hasta el suelo. */
function leg(len, w, color, x, y, side) {
  return J([
    paint(box(w, len * 0.5, w * 1.1, [0, -len * 0.25, 0]), color),
    paint(box(w * 0.7, len * 0.48, w * 0.8, [0, -len * 0.7, 0.02]), DARK),
    paint(box(w * 1.2, w * 0.5, w * 2.1, [0, -len + w * 0.25, -w * 0.3]), STEEL),
  ], [x, y, 0], side);
}

function grunt() {
  const A = 0x8a4b2f, B = 0xb0653a;
  return {
    torso: J([
      paint(box(0.46, 0.4, 0.3, [0, 0.38, 0]), A), paint(box(0.3, 0.2, 0.24, [0, 0.09, 0]), DARK),
      paint(box(0.52, 0.14, 0.34, [0, 0.52, 0]), B), paint(box(0.3, 0.34, 0.14, [0, 0.4, 0.2]), STEEL),
      paint(box(0.18, 0.16, 0.2, [-0.33, 0.52, 0]), B), paint(box(0.18, 0.16, 0.2, [0.33, 0.52, 0]), B),
    ], [0, 0.86, 0], 'torso', [paint(box(0.12, 0.05, 0.02, [0, 0.42, -0.155]), 0xff3a1a)]),
    head: J([paint(box(0.24, 0.22, 0.26, [0, 0.13, 0]), STEEL), paint(box(0.28, 0.08, 0.3, [0, 0.24, 0]), A), paint(cylY(0.05, 0.08, [0, 0, 0], 8), DARK)],
      [0, 1.5, 0], 'head', [paint(box(0.2, 0.05, 0.02, [0, 0.14, -0.135]), 0xff3a1a)]),
    armL: J([paint(box(0.12, 0.34, 0.13, [0, -0.17, 0]), A), paint(box(0.1, 0.32, 0.1, [0, -0.46, 0]), DARK)], [-0.33, 1.38, 0], 'armL'),
    armR: J([paint(box(0.12, 0.34, 0.13, [0, -0.17, 0]), A), paint(box(0.1, 0.3, 0.1, [0, -0.45, 0]), DARK),
      paint(box(0.09, 0.62, 0.14, [-0.06, -0.72, -0.08]), DARK), paint(cylY(0.025, 0.2, [-0.06, -1.1, -0.08], 8), STEEL)], [0.33, 1.38, 0], 'armR'),
    legL: leg(0.88, 0.17, A, -0.14, 0.88, 'legL'), legR: leg(0.88, 0.17, A, 0.14, 0.88, 'legR'),
  };
}

function runner() {
  const A = 0x9a8a2e, B = 0xc9b440;
  return {
    torso: J([paint(box(0.32, 0.26, 0.5, [0, 0.18, -0.1]), A), paint(box(0.2, 0.14, 0.3, [0, 0.36, 0]), B),
      paint(cone(0.05, 0.26, [0, 0.5, 0.05], [-0.5, 0, 0]), STEEL), paint(cone(0.05, 0.22, [0, 0.44, 0.22], [-0.7, 0, 0]), STEEL)],
    [0, 0.72, 0], 'torso', [paint(box(0.05, 0.05, 0.3, [0.165, 0.2, -0.1]), 0xffc400), paint(box(0.05, 0.05, 0.3, [-0.165, 0.2, -0.1]), 0xffc400)]),
    head: J([paint(box(0.2, 0.17, 0.32, [0, 0, -0.14]), STEEL), paint(box(0.16, 0.05, 0.24, [0, -0.11, -0.16]), DARK)], [0, 1.08, -0.34], 'head',
      [paint(box(0.05, 0.06, 0.02, [-0.06, 0.03, -0.305]), 0xffc400), paint(box(0.05, 0.06, 0.02, [0.06, 0.03, -0.305]), 0xffc400)]),
    armL: J([paint(box(0.08, 0.34, 0.08, [0, -0.17, 0]), DARK), paint(cone(0.055, 0.5, [0, -0.56, 0], [Math.PI, 0, 0]), 0xc8ccd0)], [-0.23, 1.0, -0.2], 'armL'),
    armR: J([paint(box(0.08, 0.34, 0.08, [0, -0.17, 0]), DARK), paint(cone(0.055, 0.5, [0, -0.56, 0], [Math.PI, 0, 0]), 0xc8ccd0)], [0.23, 1.0, -0.2], 'armR'),
    legL: leg(0.76, 0.12, A, -0.13, 0.76, 'legL'), legR: leg(0.76, 0.12, A, 0.13, 0.76, 'legR'),
  };
}

function sniper() {
  const A = 0x4b3a6b, B = 0x6d58a0;
  return {
    torso: J([paint(box(0.34, 0.5, 0.22, [0, 0.34, 0]), A), paint(box(0.4, 0.1, 0.26, [0, 0.56, 0]), B), paint(box(0.16, 0.5, 0.1, [0, 0.4, 0.16]), DARK),
      paint(cylY(0.012, 0.7, [0.1, 0.85, 0.16], 6), STEEL)], [0, 0.98, 0], 'torso'),
    head: J([paint(cylZ(0.12, 0.26, [0, 0.13, 0], 10), STEEL), paint(cylZ(0.07, 0.12, [0, 0.13, -0.17], 10), DARK)], [0, 1.62, 0], 'head',
      [paint(cylZ(0.055, 0.02, [0, 0.13, -0.235], 12), 0xff20ff)]),
    armL: J([paint(box(0.08, 0.36, 0.09, [0, -0.18, 0]), A), paint(box(0.07, 0.34, 0.07, [0, -0.5, 0]), DARK)], [-0.25, 1.52, 0], 'armL'),
    armR: J([paint(box(0.08, 0.36, 0.09, [0, -0.18, 0]), A), paint(box(0.07, 0.3, 0.07, [0, -0.48, 0]), DARK),
      paint(box(0.06, 0.6, 0.1, [-0.08, -0.7, -0.06]), DARK), paint(cylY(0.018, 0.9, [-0.08, -1.35, -0.06], 8), STEEL)], [0.25, 1.52, 0], 'armR'),
    legL: leg(1.0, 0.11, A, -0.11, 1.0, 'legL'), legR: leg(1.0, 0.11, A, 0.11, 1.0, 'legR'),
  };
}

function brute() {
  const A = 0x3f5a48, B = 0x5f8a68;
  const arm = (x, s) => J([paint(box(0.3, 0.55, 0.34, [0, -0.28, 0]), A), paint(box(0.36, 0.6, 0.4, [0, -0.85, 0]), STEEL), paint(box(0.44, 0.3, 0.48, [0, -1.25, 0]), DARK)], [x, 1.98, 0], s);
  return {
    torso: J([paint(box(1.05, 0.75, 0.7, [0, 0.6, 0]), A), paint(box(0.7, 0.34, 0.5, [0, 0.12, 0]), DARK), paint(box(1.2, 0.2, 0.8, [0, 0.98, 0.04]), B),
      paint(cylY(0.1, 0.5, [-0.3, 1.15, 0.36], 8), DARK), paint(cylY(0.1, 0.5, [0.3, 1.15, 0.36], 8), DARK)], [0, 1.02, 0], 'torso',
    [paint(box(0.34, 0.34, 0.02, [0, 0.62, -0.36]), 0x58ff70)]),
    head: J([paint(box(0.34, 0.26, 0.34, [0, 0.1, -0.12]), STEEL), paint(box(0.4, 0.08, 0.4, [0, 0.25, -0.1]), B)], [0, 2.02, -0.26], 'head',
      [paint(box(0.26, 0.05, 0.02, [0, 0.12, -0.3]), 0x58ff70)]),
    armL: arm(-0.74, 'armL'), armR: arm(0.74, 'armR'),
    legL: leg(1.05, 0.34, A, -0.3, 1.05, 'legL'), legR: leg(1.05, 0.34, A, 0.3, 1.05, 'legR'),
  };
}

/** Escudero (figura provisional): plancha delante; las piernas, claras y con luz, son el blanco. */
function shielder() {
  const A = 0x34506e, B = 0x4f79a4, LEG = 0xd8dde2;
  const glowLeg = (l) => ({ ...l, glow: merge([paint(box(0.2, 0.12, 0.03, [0, -0.34, -0.13]), 0xffd020), paint(box(0.13, 0.26, 0.03, [0, -0.6, -0.1]), 0xffd020)]) });
  return {
    torso: J([paint(box(0.5, 0.5, 0.34, [0, 0.42, 0]), A), paint(box(0.32, 0.2, 0.26, [0, 0.1, 0]), DARK), paint(box(0.66, 0.16, 0.42, [0, 0.62, 0]), B),
      paint(box(0.34, 0.42, 0.16, [0, 0.42, 0.24]), STEEL)], [0, 0.86, 0], 'torso', [paint(box(0.2, 0.26, 0.02, [0, 0.42, 0.33]), 0xffd020)]),
    head: J([paint(box(0.28, 0.24, 0.3, [0, 0.13, 0]), STEEL)], [0, 1.58, 0], 'head', [paint(box(0.22, 0.05, 0.02, [0, 0.14, -0.155]), 0x40b0ff)]),
    armR: J([paint(box(0.13, 0.34, 0.14, [0, -0.17, 0]), A), paint(box(0.11, 0.3, 0.11, [0, -0.45, 0]), DARK),
      paint(box(0.1, 0.42, 0.13, [0, -0.7, -0.05]), DARK), paint(cylY(0.03, 0.16, [0, -0.97, -0.05], 8), STEEL)], [0.62, 1.42, 0], 'armR'),
    // Plancha: articulada en su borde inferior (config types.shielder.shield)
    guard: J([paint(box(1.04, 1.26, 0.1, [0, 0.63, 0]), A), paint(box(1.1, 0.12, 0.14, [0, 1.2, 0]), B), paint(box(1.1, 0.12, 0.14, [0, 0.06, 0]), B),
      paint(box(0.16, 1.1, 0.14, [0, 0.6, -0.02]), B), paint(box(0.12, 0.1, 0.5, [-0.2, 0.5, 0.26]), DARK)], [0, 0.72, -0.52], 'guard',
    [paint(box(0.44, 0.05, 0.02, [0, 1.02, -0.1]), 0x40b0ff)]),
    legL: glowLeg(leg(0.88, 0.2, LEG, -0.17, 0.88, 'legL')), legR: glowLeg(leg(0.88, 0.2, LEG, 0.17, 0.88, 'legR')),
  };
}

/** Topo (figura provisional): agachado, garras anchas y broca en la cabeza; "mound" es el montículo de tierra. */
function mole() {
  const A = 0x6b4a2c, B = 0xd08a2a, DIRT = 0x7a5a38;
  const arm = (x, s) => J([paint(box(0.16, 0.36, 0.18, [0, -0.18, 0]), A), paint(box(0.26, 0.24, 0.24, [0, -0.42, 0]), STEEL),
    paint(cone(0.05, 0.3, [-0.08, -0.66, 0], [Math.PI, 0, 0]), B), paint(cone(0.05, 0.3, [0, -0.68, 0], [Math.PI, 0, 0]), B), paint(cone(0.05, 0.3, [0.08, -0.66, 0], [Math.PI, 0, 0]), B)], [x, 1.02, -0.12], s);
  const clods = [];
  for (let i = 0; i < 7; i++) { const a = i * 0.9; clods.push(paint(ball(0.12 + (i % 3) * 0.04, [Math.sin(a) * 0.5, 0.05, Math.cos(a) * 0.5], [1, 0.7, 1]), i % 2 ? DIRT : 0x5e4429)); }
  return {
    torso: J([paint(box(0.56, 0.44, 0.62, [0, 0.24, 0.02]), A), paint(box(0.62, 0.14, 0.68, [0, 0.44, 0.04]), B), paint(box(0.3, 0.16, 0.3, [0, 0, 0]), DARK)],
      [0, 0.62, 0], 'torso', [paint(box(0.08, 0.06, 0.4, [0.25, 0.53, 0.06]), 0xffa020), paint(box(0.08, 0.06, 0.4, [-0.25, 0.53, 0.06]), 0xffa020)]),
    head: J([paint(box(0.32, 0.26, 0.3, [0, 0, -0.08]), STEEL), paint(cone(0.15, 0.44, [0, 0.02, -0.42], [-Math.PI / 2, 0, 0]), B)], [0, 0.98, -0.34], 'head',
      [paint(box(0.06, 0.06, 0.02, [-0.1, 0.08, -0.24]), 0xffa020), paint(box(0.06, 0.06, 0.02, [0.1, 0.08, -0.24]), 0xffa020)]),
    armL: arm(-0.42, 'armL'), armR: arm(0.42, 'armR'),
    legL: leg(0.6, 0.16, A, -0.18, 0.6, 'legL'), legR: leg(0.6, 0.16, A, 0.18, 0.6, 'legR'),
    mound: J([paint(ball(0.55, [0, 0, 0], [1, 0.45, 1]), DIRT), ...clods], [0, 0.02, 0], 'mound'),
  };
}

function exploder() {
  const A = 0x7a2620;
  return {
    torso: J([paint(cylY(0.36, 0.1, [0, 0.36, 0], 12), DARK), paint(cylY(0.2, 0.1, [0, 0.72, 0], 12), DARK), paint(cylY(0.2, 0.1, [0, 0.02, 0], 12), DARK),
      paint(box(0.07, 0.72, 0.07, [0.36, 0.36, 0]), A), paint(box(0.07, 0.72, 0.07, [-0.36, 0.36, 0]), A), paint(box(0.07, 0.72, 0.07, [0, 0.36, 0.36]), A)],
    [0, 0.55, 0], 'torso', [paint(ball(0.32, [0, 0.36, 0]), 0xff5a10)]),
    head: J([paint(box(0.18, 0.14, 0.2, [0, 0.06, 0]), STEEL)], [0, 1.28, 0], 'head', [paint(box(0.13, 0.04, 0.02, [0, 0.07, -0.105]), 0xff2010)]),
    legL: leg(0.6, 0.13, A, -0.16, 0.6, 'legL'), legR: leg(0.6, 0.13, A, 0.16, 0.6, 'legR'),
  };
}

function coloso() {
  const A = 0x5a4038, B = 0x8c3a24;
  return {
    torso: J([paint(box(1.9, 1.3, 1.2, [0, 1.0, 0]), A), paint(box(1.2, 0.5, 0.9, [0, 0.2, 0]), DARK), paint(box(2.2, 0.32, 1.4, [0, 1.62, 0]), B),
      paint(box(0.5, 0.5, 0.6, [-1.15, 1.6, 0]), B), paint(box(0.5, 0.5, 0.6, [1.15, 1.6, 0]), B),
      paint(cone(0.12, 0.6, [-1.15, 2.05, 0]), STEEL), paint(cone(0.12, 0.6, [1.15, 2.05, 0]), STEEL)], [0, 1.75, 0], 'torso',
    // Punto débil: núcleo de la espalda
    [paint(cylZ(0.42, 0.12, [0, 1.0, 0.62], 16), 0x40d0ff), paint(box(0.7, 0.12, 0.02, [0, 1.15, -0.61]), 0xff3010)]),
    head: J([paint(box(0.6, 0.44, 0.6, [0, 0.16, -0.1]), STEEL), paint(box(0.7, 0.12, 0.7, [0, 0.42, -0.08]), B)], [0, 3.5, -0.3], 'head',
      [paint(box(0.46, 0.08, 0.02, [0, 0.2, -0.41]), 0xff3010)]),
    armL: J([paint(box(0.44, 0.9, 0.5, [0, -0.45, 0]), A), paint(box(0.6, 0.9, 0.66, [0, -1.35, 0]), STEEL), paint(box(0.72, 0.4, 0.78, [0, -1.95, 0]), DARK)], [-1.25, 3.3, 0], 'armL'),
    armR: J([paint(box(0.44, 0.9, 0.5, [0, -0.45, 0]), A), paint(cylY(0.36, 1.1, [0, -1.4, 0], 12), DARK), paint(cylY(0.26, 0.5, [0, -2.1, 0], 12), STEEL)], [1.25, 3.3, 0], 'armR',
      [paint(cylY(0.2, 0.02, [0, -2.36, 0], 12), 0xff7020)]),
    legL: leg(1.8, 0.56, A, -0.5, 1.8, 'legL'), legR: leg(1.8, 0.56, A, 0.5, 1.8, 'legR'),
  };
}

function matriarca() {
  const A = 0x37324a, B = 0x8a3aa0;
  const blades = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    blades.push(paint(part(new THREE.BoxGeometry(0.5, 1.1, 0.06), [Math.sin(a) * 1.15, 0, Math.cos(a) * 1.15], [0, a, 0]), i % 2 ? B : STEEL));
  }
  return {
    torso: J([paint(part(new THREE.ConeGeometry(0.75, 1.5, 8), [0, -0.5, 0], [0, 0, 0]), A), paint(box(0.8, 0.7, 0.5, [0, 0.55, 0]), A), paint(box(1.0, 0.16, 0.6, [0, 0.92, 0]), B),
      paint(cone(0.09, 0.8, [-0.36, 1.3, 0.2], [-0.4, 0, 0.3]), STEEL), paint(cone(0.09, 0.8, [0.36, 1.3, 0.2], [-0.4, 0, -0.3]), STEEL)], [0, 1.6, 0], 'torso',
    [paint(ball(0.2, [0, 0.55, -0.2]), 0xff40e0)]),
    head: J([paint(box(0.3, 0.36, 0.34, [0, 0.16, 0]), STEEL), paint(cone(0.2, 0.5, [0, 0.55, 0.06], [-0.2, 0, 0]), B)], [0, 2.6, 0], 'head',
      [paint(box(0.2, 0.05, 0.02, [0, 0.18, -0.175]), 0xff40e0)]),
    armL: J([paint(box(0.16, 0.6, 0.18, [0, -0.3, 0]), A), paint(cone(0.12, 0.7, [0, -0.9, 0], [Math.PI, 0, 0]), B)], [-0.58, 2.45, 0], 'armL'),
    armR: J([paint(box(0.16, 0.6, 0.18, [0, -0.3, 0]), A), paint(cone(0.12, 0.7, [0, -0.9, 0], [Math.PI, 0, 0]), B)], [0.58, 2.45, 0], 'armR'),
    shield: J(blades, [0, 1.9, 0], 'spin'),
  };
}

/** Dron (figura provisional): vuela a 1,55 m (config types.drone.alt). Pocas piezas: van muchos a la vez. */
function drone() {
  const A = 0x2f6f73, B = 0x58b0a8;
  const arms = [], blades = [];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { arms.push(paint(box(0.1, 0.05, 0.1, [x * 0.24, 0.05, z * 0.24]), DARK), paint(cylY(0.03, 0.12, [x * 0.27, 0.1, z * 0.27], 6), STEEL)); }
  blades.push(paint(box(0.86, 0.012, 0.07, [0, 0, 0]), 0xb8c4c8), paint(box(0.07, 0.012, 0.86, [0, 0, 0]), 0xb8c4c8));
  return {
    torso: J([paint(ball(0.19, [0, 0, 0], [1, 0.8, 1.25]), A), paint(box(0.4, 0.06, 0.16, [0, 0.05, 0]), B), ...arms, paint(cylZ(0.03, 0.24, [0, -0.13, -0.16], 6), DARK)],
      [0, 1.55, 0], 'none', [paint(ball(0.075, [0, 0.01, -0.2]), 0x40ffd0)]),
    rotor: J(blades, [0, 1.73, 0], 'rotor'),
  };
}

/** Ariete (figura provisional): cuerpo ancho y bajo con testuz blindado; "core" es el núcleo que se abre al chocar. */
function ariete() {
  const A = 0x4a4f57, B = 0xb8862a;
  return {
    torso: J([paint(box(1.5, 1.0, 1.7, [0, 0.55, 0.1]), A), paint(box(1.7, 0.24, 1.9, [0, 1.08, 0.12]), B), paint(box(1.0, 0.4, 1.1, [0, 0, 0.1]), DARK),
      paint(box(0.4, 0.5, 0.8, [-0.9, 0.85, -0.2]), B), paint(box(0.4, 0.5, 0.8, [0.9, 0.85, -0.2]), B),
      paint(cylY(0.12, 0.6, [-0.45, 1.4, 0.75], 8), DARK), paint(cylY(0.12, 0.6, [0.45, 1.4, 0.75], 8), DARK)], [0, 1.5, 0], 'torso',
    [paint(box(0.9, 0.08, 0.02, [0, 0.6, 0.96]), 0xff3010)]),
    head: J([paint(box(1.15, 0.85, 0.5, [0, 0, -0.35]), STEEL), paint(box(1.3, 0.22, 0.6, [0, 0.36, -0.36]), B), paint(box(1.3, 0.22, 0.6, [0, -0.36, -0.36]), B),
      paint(cone(0.16, 0.9, [-0.68, 0.2, -0.75], [-Math.PI / 2, 0, 0]), 0xd8dde2), paint(cone(0.16, 0.9, [0.68, 0.2, -0.75], [-Math.PI / 2, 0, 0]), 0xd8dde2)], [0, 2.3, -0.75], 'ramHead',
    [paint(box(0.7, 0.08, 0.02, [0, 0.08, -0.61]), 0xff3010)]),
    core: J([paint(cylY(0.5, 0.12, [0, 0, 0], 14), DARK)], [0, 2.72, 0.1], 'core', [paint(ball(0.44, [0, 0.2, 0]), 0x40d0ff)]),
    armL: J([paint(box(0.4, 0.8, 0.45, [0, -0.4, 0]), A), paint(box(0.5, 0.6, 0.55, [0, -1.0, 0]), DARK)], [-1.0, 2.2, -0.2], 'armL'),
    armR: J([paint(box(0.4, 0.8, 0.45, [0, -0.4, 0]), A), paint(box(0.5, 0.6, 0.55, [0, -1.0, 0]), DARK)], [1.0, 2.2, -0.2], 'armR'),
    legL: leg(1.5, 0.5, A, -0.48, 1.5, 'legL'), legR: leg(1.5, 0.5, A, 0.48, 1.5, 'legR'),
  };
}

export const ENEMY_MODELS = { grunt, runner, sniper, brute, shielder, mole, drone, exploder, coloso, matriarca, ariete };

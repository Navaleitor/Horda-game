// Mapa "Plaza Sitiada" (130×130 m, dos pisos). Dueño: level-designer. Ficha: docs/modulos/8-mapas/8.3-plaza-sitiada.md
//
// Convenciones: metros, Y arriba, Norte = −Z, Este = +X. Simétrico en los dos ejes: `corners` repite cada
// pieza en las cuatro esquinas y `sides` en las cuatro calles.
//
//   ┌──────────┬── N ──┬──────────┐   Cuatro edificios en L con piso 2 (galería a la plaza), unidos por
//   │ HOTEL    ╞puente═╡   BANCO  │   cuatro puentes sobre las calles: arriba se da la vuelta entera.
//   │    ┌─────┘       └─────┐    │   Una escalera por edificio, pegada al muro norte o sur.
//   ├puen┤    ┌─────────┐    ├puen┤
//   O    │    │  BASE   │    │    E   Base en el centro, sin espalda segura.
//   ├puen┤    └─────────┘    ├puen┤
//   │    └─────┐       ┌─────┘    │
//   │ MERCADO  ╞puente═╡  TEATRO  │
//   └──────────┴── S ──┴──────────┘

import { createKit, faceTo, F2, HIGH, LOW, UNDER } from '../mapKit.js';

const K = createKit();
const { range, at, slab, wall, pair, stairsX } = K;

const X = 65;              // semilado
const STREET = 14;         // semiancho de las calles
const PLAZA = 40;          // semilado de la plaza
// Nadie debe poder trepar (2,4 m) de una barandilla al muro alto ni de ahí al perímetro y salir del mapa.
const WALL2 = 3.6;         // altura de los muros del piso 2
const PERIM = 12;
const BASE_Y = 0.3;

const corners = (fn) => { fn(1, 1, 'SE'); fn(-1, 1, 'SO'); fn(1, -1, 'NE'); fn(-1, -1, 'NO'); };
/** Repite por calle: P(a, b) → [x, z] con `a` a lo ancho de la calle y `b` hacia fuera. `along` = eje de lo ancho. */
const sides = (fn) => {
  fn((a, b) => [a, -b], 'x', 'N'); fn((a, b) => [a, b], 'x', 'S');
  fn((a, b) => [b, a], 'z', 'E'); fn((a, b) => [-b, a], 'z', 'O');
};
/** Caja centrada en P(a, b) con `w` a lo ancho de la calle y `d` hacia fuera. */
const put = (type, P, along, a, b, w, d, h, y0, name) => { const [x, z] = P(a, b); at(type, x, z, along === 'x' ? w : d, along === 'x' ? d : w, h, y0, name); };

// ── Suelo, perímetro y portones ────────────────────────────────────────────
range('floor', -X - 1, X + 1, -X - 1, X + 1, 0.5, -0.5, 'suelo');
sides((P, along, n) => {
  put('perimeter', P, along, 0, X + 0.5, 2 * X + 2, 1, PERIM, 0, `perimetro-${n}`);
  put('gate', P, along, 0, X - 0.15, 14, 0.3, 5, 0, `porton-${n}`);
});

// ── Edificios ──────────────────────────────────────────────────────────────
corners((sx, sz, n) => {
  for (const [y, h, f] of [[0, UNDER, 'bajo'], [F2, WALL2, 'alto']]) {
    wall('z', sx * STREET, sz * PLAZA, sz * X, [[sz * 50, 6]], h, y, `${n}-${f}-calle-1`);
    wall('x', sz * STREET, sx * PLAZA, sx * X, [[sx * 50, 6]], h, y, `${n}-${f}-calle-2`);
  }
  wall('x', sz * PLAZA, sx * STREET, sx * PLAZA, [[sx * 27, 6]], UNDER, 0, `${n}-fachada-1`);
  wall('z', sx * PLAZA, sz * STREET, sz * PLAZA, [[sz * 27, 6]], UNDER, 0, `${n}-fachada-2`);

  // Piso 2, con el hueco de la escalera (empieza 2 m antes del primer peldaño: los jefes no dan en el techo).
  slab(sx * STREET, sx * X, sz * PLAZA, sz * 58, `${n}-losa-1`);
  slab(sx * STREET, sx * 32, sz * 58, sz * X, `${n}-losa-2`);
  slab(sx * 44, sx * X, sz * 58, sz * X, `${n}-losa-3`);
  slab(sx * 32, sx * 44, sz * 63, sz * X, `${n}-losa-4`);
  slab(sx * PLAZA, sx * X, sz * STREET, sz * PLAZA, `${n}-losa-5`);
  stairsX(sx, sx * 34, sz * 58, sz * 63, `${n}-escalera`);
  range('coverLow', sx * 32, sx * 44, sz * 57.75, sz * 58, LOW, F2, `${n}-hueco-1`);
  range('coverLow', sx * 31.75, sx * 32, sz * 57.75, sz * 63, LOW, F2, `${n}-hueco-2`);

  // Galería a la plaza: antepecho con pasos para saltar abajo.
  for (const [a, b, k] of [[14.3, 20, 1], [22, 30, 2], [32, 38.6, 3]]) {
    range('coverLow', sx * a, sx * b, sz * PLAZA, sz * (PLAZA + 0.5), LOW, F2, `${n}-antepecho-x${k}`);
    range('coverLow', sx * PLAZA, sx * (PLAZA + 0.5), sz * a, sz * b, LOW, F2, `${n}-antepecho-z${k}`);
  }

  // Interiores: lo mismo en los dos pisos, más pilares abajo.
  for (const y of [0, F2]) {
    at('coverHigh', sx * 24, sz * 51, 0.8, 4, HIGH, y, `${n}-interior-alta-1`);
    at('coverHigh', sx * 51, sz * 24, 4, 0.8, HIGH, y, `${n}-interior-alta-2`);
    pair(sx * 53, sz * 48, 'x', y, `${n}-interior-baja-1`);
    pair(sx * 56, sz * 34, 'z', y, `${n}-interior-baja-2`);
  }
  for (const [a, b] of [[20, 45], [34, 45], [45, 45], [45, 34], [45, 20]]) at('pillar', sx * a, sz * b, 0.8, 0.8, UNDER, 0, `${n}-pilar-${a}-${b}`);

  // Plaza, en diagonal desde la base.
  at('coverHigh', sx * 21, sz * 21, 0.8, 4, HIGH, 0, `${n}-plaza-alta`);
  pair(sx * 31, sz * 31, 'x', 0, `${n}-plaza-baja`);
  range('coverLow', sx * 4.5, sx * 7.6, sz * 9.5, sz * 10, LOW, BASE_Y, `${n}-base-1`);
  range('coverLow', sx * 8.8, sx * 12, sz * 9.5, sz * 10, LOW, BASE_Y, `${n}-base-2`);
  range('coverLow', sx * 11.5, sx * 12, sz * 4.2, sz * 8.3, LOW, BASE_Y, `${n}-base-3`);
});

// ── Base: tarima de 0,3 m, un solo peldaño por cualquier lado ──────────────
range('platform', -12, 12, -10, 10, BASE_Y, 0, 'base');

// ── Calles y puentes ───────────────────────────────────────────────────────
sides((P, along, n) => {
  const near = along === 'x' ? 17 : 20;             // la base es más ancha que honda
  for (const s of [-1, 1]) {
    const m = `${n}-${s < 0 ? 'a' : 'b'}`;
    { const [x, z] = P(s * 7.5, near); pair(x, z, along, 0, `${m}-cerca`); }
    { const [x, z] = P(s * 10, 29); pair(x, z, along, 0, `${m}-media`); }
    put('coverHigh', P, along, s * 8, 42, 4, 0.8, HIGH, 0, `${m}-alta`);
  }
  put('container', P, along, 0, 35, 11, 2.6, 3, 0, `${n}-autobus`);      // tapa el tiro directo de la calle a la base
  // Puente (6 m de ancho) con barandillas y una cobertura a un lado: queda paso para un jefe.
  { const [x0, z0] = P(-STREET, 47), [x1, z1] = P(STREET, 53); slab(x0, x1, z0, z1, `${n}-puente`); }
  put('coverLow', P, along, 0, 47.125, 2 * STREET, 0.25, LOW, F2, `${n}-puente-baranda-1`);
  put('coverLow', P, along, 0, 52.875, 2 * STREET, 0.25, LOW, F2, `${n}-puente-baranda-2`);
  put('coverLow', P, along, 0, 48.35, 0.8, 2.2, LOW, F2, `${n}-puente-baja`);
});

// ── Puntos de juego ────────────────────────────────────────────────────────
const playerStart = { pos: [0, 0, -14], yaw: 0 };              // campo de tiro: delante de la base, mirando al Norte
const hordeStart = { pos: [0, BASE_Y, -4], yaw: 0 };
const fabricator = { pos: [0, BASE_Y, 3], yaw: 0 };

const spawns = [
  { id: 'north', name: 'Norte', kind: 'calle', pos: [0, 0, -61], yaw: Math.PI, area: [12, 3] },
  { id: 'east', name: 'Este', kind: 'calle', pos: [61, 0, 0], yaw: Math.PI / 2, area: [3, 12] },
  { id: 'west', name: 'Oeste', kind: 'calle', pos: [-61, 0, 0], yaw: -Math.PI / 2, area: [3, 12] },
  { id: 'south', name: 'Sur', kind: 'calle', pos: [0, 0, 61], yaw: 0, area: [12, 3] },
];

const routes = [
  { id: 'north-calle', spawn: 'north', choke: 'N', points: [[0, 0, -61], [0, 0, -44], [-9, 0, -35], [0, 0, -22], [0, BASE_Y, -8]] },
  { id: 'east-calle', spawn: 'east', choke: 'E', points: [[61, 0, 0], [44, 0, 0], [35, 0, 9], [22, 0, 0], [10, BASE_Y, 0]] },
  { id: 'west-calle', spawn: 'west', choke: 'O', points: [[-61, 0, 0], [-44, 0, 0], [-35, 0, -9], [-22, 0, 0], [-10, BASE_Y, 0]] },
  { id: 'south-calle', spawn: 'south', choke: 'S', points: [[0, 0, 61], [0, 0, 44], [9, 0, 35], [0, 0, 22], [0, BASE_Y, 8]] },
  { id: 'north-edificio', spawn: 'north', choke: 'NE', points: [[0, 0, -61], [14, 0, -50], [32.5, 0, -60.5], [46, F2, -60.5], [48, F2, -45], [50, F2, 0]] },
];

// Tres huecos por lado de la base y dos por puerta de edificio que da a la plaza.
const barrierSlots = [];
sides((P, along, n) => {
  const d = along === 'x' ? 13.2 : 15.5;
  const yaw = { N: 0, S: Math.PI, E: -Math.PI / 2, O: Math.PI / 2 }[n];
  for (const k of [-1, 0, 1]) { const [x, z] = P(k * 2.65, d); barrierSlots.push({ id: `${n}${k + 2}`, choke: n, pos: [x, 0, z], yaw, width: 2.6 }); }
});
corners((sx, sz, n) => {
  for (const k of [-1, 1]) {
    barrierSlots.push({ id: `${n}X${k}`, choke: n, pos: [sx * 27 + k * 1.4, 0, sz * PLAZA], yaw: sz > 0 ? Math.PI : 0, width: 2.6 });
    barrierSlots.push({ id: `${n}Z${k}`, choke: n, pos: [sx * PLAZA, 0, sz * 27 + k * 1.4], yaw: -sx * Math.PI / 2, width: 2.6 });
  }
});

const buildZones = [
  { id: 'Z1', name: 'Norte de la base', pos: [0, 0, -23], size: [12, 8] },
  { id: 'Z2', name: 'Sur de la base', pos: [0, 0, 23], size: [12, 8] },
  { id: 'Z3', name: 'Oeste de la base', pos: [-24.5, 0, 0], size: [5, 10] },
  { id: 'Z4', name: 'Este de la base', pos: [24.5, 0, 0], size: [5, 10] },
];

const turretPads = [
  { id: 'T-N', pos: [0, BASE_Y, -8], yaw: 0 },
  { id: 'T-S', pos: [0, BASE_Y, 8], yaw: Math.PI },
];

// En la esquina de la galería, con vista a la base por el paso del antepecho.
const sniperPositions = [
  { id: 'banco', pos: [41.4, F2, -41.4], yaw: faceTo(41.4, -41.4, 0, 0) },
  { id: 'mercado', pos: [-41.4, F2, 41.4], yaw: faceTo(-41.4, 41.4, 0, 0) },
];

const D = (id, group, x, y, z) => ({ id, group, pos: [x, y, z], yaw: faceTo(x, z, playerStart.pos[0], playerStart.pos[2]) });
const targets = [
  D('D1', 'galeria', -2, 0, -24), D('D2', 'galeria', 4, 0, -25), D('D3', 'galeria', -14, 0, -26), D('D4', 'galeria', 16, 0, -30),
  D('D5', 'lejana', -14, 0, -38), D('D6', 'lejana', 24, 0, -38), D('D7', 'alta', -21, F2, -40.6), D('D8', 'alta', 21, F2, -40.6),
];

export default {
  id: 'plaza',
  name: 'Plaza Sitiada',
  blurb: 'Grande · 2 pisos · 4 entradas',
  size: 130,
  bounds: { min: [-X, 0, -X], max: [X, 0, X] },
  settings: { fog: { near: 50, far: 220 }, sun: { shadowExtent: 92 } },
  boxes: K.boxes, spawns, routes, barrierSlots, buildZones, turretPads, fabricator, sniperPositions, playerStart, hordeStart, targets,
};

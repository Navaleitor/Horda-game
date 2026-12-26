// Mapa "Estación Terminal" (170×90 m, dos pisos). Dueño: level-designer. Ficha: docs/modulos/8-mapas/8.2-estacion-terminal.md
//
// Convenciones: metros, Y arriba, Norte = −Z, Este = +X. Tipos de caja y tags como en outpost.js.
// Casi simétrico respecto a x = 0 (`both` repite cada pieza a los dos lados).
//
//   z=-45 ┌────[escalera]══ GALERÍA NORTE (piso 2) ══[escalera]────┐  entrada N, debajo de la galería
//         │  vagones          │ PASARELA │          vagones        │
//   O ──▶ │  vagones          │ (piso 2) │          vagones        │ ◀── E
//         │  vagones          │          │          vagones        │
//   z=12  │      ┌────────────┴──────────┴────────────┐            │
//   z=22  │ ┌────┤ VESTÍBULO: base en el centro, bajo ├──────────┐ │
//         │ │ofi.│ el hueco; galería alrededor (piso 2)│  taller  │ │ ◀── cuarta entrada
//   z=45  └─┴────┴────────────────────────────────────┴──────────┴─┘

const TAGS = {
  floor: ['floor'],
  perimeter: ['wall', 'perimeter'],
  wall: ['wall', 'cover', 'high'],
  gate: ['wall', 'gate'],
  coverLow: ['cover', 'low'],
  coverHigh: ['cover', 'high'],
  pillar: ['pillar', 'cover', 'high'],
  container: ['container', 'cover', 'high'],
  platform: ['floor', 'platform'],
  stairs: ['floor', 'stairs'],
};

const boxes = [];
/** Caja por rangos: x∈[x0,x1], z∈[z0,z1], y∈[y0,y0+h]. */
function B(type, x0, x1, z0, z1, h, y0, name) {
  boxes.push({ type, name, tags: TAGS[type].slice(), min: [Math.min(x0, x1), y0, Math.min(z0, z1)], max: [Math.max(x0, x1), y0 + h, Math.max(z0, z1)] });
}
/** Caja por centro y tamaño. */
const C = (type, x, z, w, d, h, y0, name) => B(type, x - w / 2, x + w / 2, z - d / 2, z + d / 2, h, y0, name);
const both = (fn) => { fn(1, 'E'); fn(-1, 'O'); };

const LOW = 1, HIGH = 2.2, T = 0.6;    // T: grosor de los muros
export const F2 = 5;                   // altura del piso 2
const SLAB = 0.4;                      // la losa deja 4,6 m libres debajo: los jefes miden 4,2 m
const UNDER = F2 - SLAB;
const WALL2 = 3.6;                      // altura de los muros del piso 2
const HALL_N = 12, HALL_X = 30, WING_N = 22, WING_X = 64, S = 44;

/** Muro recto con huecos [centro, ancho]; eje 'x' (corre en X, z fijo) o 'z'. */
function wall(axis, fixed, a, b, gaps, h, y0, name, type = 'wall') {
  let cur = a, n = 0;
  for (const [c, w] of [...gaps].sort((p, q) => p[0] - q[0]).concat([[b + 1, 2]])) {
    const e = c - w / 2;
    if (e - cur > 0.05) {
      if (axis === 'x') B(type, cur, e, fixed - T / 2, fixed + T / 2, h, y0, `${name}-${++n}`);
      else B(type, fixed - T / 2, fixed + T / 2, cur, e, h, y0, `${name}-${++n}`);
    }
    cur = c + w / 2;
  }
}
/** Cobertura media en dos piezas con hueco de 1,2 m: permite pasar de una a otra sin exponerse. */
function pair(x, z, axis, name) {
  for (const s of [-1, 1]) {
    if (axis === 'x') C('coverLow', x + s * 1.85, z, 2.5, 0.6, LOW, 0, `${name}-${s < 0 ? 'a' : 'b'}`);
    else C('coverLow', x, z + s * 1.85, 0.6, 2.5, LOW, 0, `${name}-${s < 0 ? 'a' : 'b'}`);
  }
}
/** Escalera maciza de 16 peldaños (0,3125 m) y 10 m de largo, subiendo en `dir` ('+x' | '-x' | '+z') desde `low`. */
function stairs(dir, low, a, b, name) {
  const s = dir[0] === '+' ? 1 : -1;
  for (let k = 0; k < 16; k++) {
    const p = low + s * k * 0.625, q = p + s * 0.625, h = F2 * (k + 1) / 16;
    if (dir[1] === 'x') B('stairs', p, q, a, b, h, 0, `${name}-${k + 1}`);
    else B('stairs', a, b, p, q, h, 0, `${name}-${k + 1}`);
  }
}

// ── Suelo, perímetro y portones ────────────────────────────────────────────
const X = 85, Z = 45, HP = 12;   // 12 m: no se puede trepar desde los muros altos
B('floor', -X - 1, X + 1, -Z - 1, Z + 1, 0.5, -0.5, 'suelo');
B('perimeter', -X - 1, X + 1, -Z - 1, -Z, HP, 0, 'perimetro-N');
B('perimeter', -X - 1, X + 1, Z, Z + 1, HP, 0, 'perimetro-S');
both((s, n) => B('perimeter', s * X, s * (X + 1), -Z, Z, HP, 0, `perimetro-${n}`));
B('gate', -6, 6, -Z, -Z + 0.3, 4.4, 0, 'porton-norte');
both((s, n) => B('gate', s * (X - 0.3), s * X, -15, -5, 5, 0, `porton-${n}`));
B('gate', X - 0.3, X, 34.5, 41.5, 4.5, 0, 'porton-aparcamiento');

// ── Piso 1: vestíbulo y alas ───────────────────────────────────────────────
wall('x', HALL_N, -HALL_X, HALL_X, [[-18, 8], [0, 10], [18, 8]], UNDER, 0, 'fachada');
both((s, n) => {
  wall('z', s * HALL_X, HALL_N, Z, [[17, 5], [38, 6]], UNDER, 0, `vestibulo-${n}`);
  wall('z', s * WING_X, WING_N, Z, [[31, 6]], UNDER, 0, `ala-${n}-fondo`);
  wall('z', s * 47, WING_N, Z, [[28, 6]], UNDER, 0, `ala-${n}-tabique`);
  if (s > 0) wall('x', WING_N, HALL_X, WING_X, [[38, 6], [56, 6]], UNDER, 0, `ala-${n}-frente`);
  else wall('x', WING_N, -WING_X, -HALL_X, [[-38, 6], [-56, 6]], UNDER, 0, `ala-${n}-frente`);
  C('coverLow', s * 38, 32, 4, 0.8, LOW, 0, `ala-${n}-baja-1`);
  C('coverLow', s * 55, 38, 4, 0.8, LOW, 0, `ala-${n}-baja-2`);
  C('coverHigh', s * 21, 38, 0.8, 4, HIGH, 0, `vestibulo-${n}-alta`);
  for (const z of [16, 36]) C('pillar', s * 14.6, z, 0.8, 0.8, UNDER, 0, `vestibulo-${n}-pilar-${z}`);
});

// ── Base: tarima de 0,3 m, un solo peldaño por cualquier lado ──────────────
const BASE_Y = 0.3;
B('platform', -12, 12, 19, 33, BASE_Y, 0, 'base');
both((s, n) => {
  B('coverLow', s * 4.4, s * 7.4, 19, 19.5, LOW, BASE_Y, `base-${n}-frente-1`);
  B('coverLow', s * 8.6, s * 12, 19, 19.5, LOW, BASE_Y, `base-${n}-frente-2`);
  B('coverLow', s * 11.5, s * 12, 22.5, 25.4, LOW, BASE_Y, `base-${n}-lado-1`);
  B('coverLow', s * 11.5, s * 12, 26.6, 29.5, LOW, BASE_Y, `base-${n}-lado-2`);
});

// ── Vías: vagones y andenes ────────────────────────────────────────────────
for (const [x, z] of [[-54, -28], [-24, -28], [28, -28], [58, -28], [-42, -16], [38, -16], [-60, -4], [-26, -4], [22, -4], [52, -4]]) {
  C('container', x, z, 20, 3.4, 3.4, 0, `vagon-${x}-${-z}`);
}
both((s, n) => {
  for (const x of [10, 24, 38, 52]) pair(s * x, 6.8, 'x', `anden-${n}-${x}`);
  pair(s * 66, 9, 'x', `anden-${n}-66`);
  pair(s * 66, -33.5, 'x', `cabecera-${n}`);
  for (const z of [-23, -10, 1.5]) pair(s * 74, z, 'z', `via-${n}-${-z}`);
  pair(s * 9, -22, 'z', `cruce-${n}-baja`);
  pair(s * 8, -33, 'x', `norte-${n}-baja`);
  pair(s * 41, -10, 'x', `entrevia-${n}`);
  C('coverHigh', s * 9, -10, 0.8, 4, HIGH, 0, `cruce-${n}-alta`);
  C('coverHigh', s * 46, 14, 4, 0.8, HIGH, 0, `anden-${n}-alta`);
  C('coverHigh', s * 72, 20, 0.8, 4, HIGH, 0, `patio-${n}-alta`);
  pair(s * 73, 31, 'x', `patio-${n}-baja`);
  for (const x of [15, 30]) C('pillar', s * x, -38, 1, 1, UNDER, 0, `galeria-${n}-pilar-${x}`);
  for (const z of [-22, -4]) C('pillar', s * 3.4, z, 1, 1, UNDER, 0, `pasarela-${n}-pilar-${-z}`);
});

// ── Piso 2: losas (con el hueco del atrio y los de las escaleras) ──────────
const slab = (x0, x1, z0, z1, name) => B('platform', x0, x1, z0, z1, SLAB, UNDER, name);
slab(-HALL_X, HALL_X, HALL_N, 17, 'galeria-frente');
slab(-HALL_X, HALL_X, 35, Z, 'galeria-fondo');
both((s, n) => {
  slab(s * 14, s * 23, 17, 35, `galeria-${n}-interior`);
  slab(s * 28, s * HALL_X, 17, 35, `galeria-${n}-exterior`);
  slab(s * 23, s * 28, 30, 35, `galeria-${n}-rellano`);
  slab(s * HALL_X, s * WING_X, WING_N, Z, `ala-${n}-alta`);
});
slab(-4, 4, -34, HALL_N, 'pasarela');
slab(-42, 42, -Z, -34, 'galeria-norte');
both((s, n) => {
  stairs('+z', 20, s * 23, s * 28, `escalera-${n}`);
  stairs(s > 0 ? '-x' : '+x', s * 52, -42, -37, `escalera-norte-${n}`);
});

// ── Piso 2: antepechos, muros y coberturas ─────────────────────────────────
const rail = (x0, x1, z0, z1, name) => B('coverLow', x0, x1, z0, z1, LOW, F2, name);
both((s, n) => {
  // Fachada: antepecho corrido con pilares, para disparar hacia las vías.
  rail(s * 4, s * HALL_X, HALL_N - 0.3, HALL_N + 0.2, `fachada-alta-${n}`);
  for (const x of [4.3, 13, 21.5, 29.6]) C('pillar', s * x, HALL_N, 0.7, 0.7, WALL2, F2, `fachada-alta-${n}-pilar-${x}`);
  // Alrededor del atrio: huecos por los que se salta a la base.
  rail(s * 2.5, s * 10.5, 16.5, 17, `atrio-${n}-frente`);
  rail(s * 14, s * 14.5, 21, 24.9, `atrio-${n}-lado-1`);
  rail(s * 14, s * 14.5, 26.1, 30, `atrio-${n}-lado-2`);
  rail(s * 2.5, s * 10.5, 35, 35.5, `atrio-${n}-fondo`);
  // Barandillas del hueco de la escalera.
  rail(s * 22.75, s * 23, 17, 30, `hueco-${n}-1`);
  rail(s * 28, s * 28.25, 17, 30, `hueco-${n}-2`);
  rail(s * 23, s * 28, 16.75, 17, `hueco-${n}-3`);
  // Alas.
  wall('z', s * HALL_X, HALL_N, Z, [[38, 6]], WALL2, F2, `vestibulo-alto-${n}`);
  wall('z', s * WING_X, WING_N, Z, [], WALL2, F2, `ala-alta-${n}-fondo`);
  wall('z', s * 47, WING_N, Z, [[28, 6]], WALL2, F2, `ala-alta-${n}-tabique`);
  rail(s * (HALL_X + 0.3), s * WING_X, WING_N - 0.3, WING_N + 0.2, `ala-alta-${n}-ventanal`);
  for (const x of [38.5, 55.5]) C('pillar', s * x, WING_N, 0.7, 0.7, WALL2, F2, `ala-alta-${n}-pilar-${x}`);
  C('coverLow', s * 38, 32, 4, 0.8, LOW, F2, `ala-alta-${n}-baja-1`);
  C('coverLow', s * 55, 38, 4, 0.8, LOW, F2, `ala-alta-${n}-baja-2`);
  C('coverHigh', s * 21, 39.5, 0.8, 4, HIGH, F2, `galeria-${n}-alta`);
  // Pasarela y galería norte.
  rail(s * 3.75, s * 4, -34, HALL_N - 0.3, `pasarela-${n}-baranda`);
  rail(s * 4, s * 12, -34.5, -34, `galeria-norte-${n}-1`);
  rail(s * 14, s * 22, -34.5, -34, `galeria-norte-${n}-2`);
  rail(s * 24, s * 42, -34.5, -34, `galeria-norte-${n}-3`);
  C('coverHigh', s * 20, -40, 0.8, 4, HIGH, F2, `galeria-norte-${n}-alta`);
});
C('coverLow', -2, -16, 3, 0.8, LOW, F2, 'pasarela-baja-1');
C('coverLow', 2, -4, 3, 0.8, LOW, F2, 'pasarela-baja-2');

// ── Puntos de juego ────────────────────────────────────────────────────────
const faceTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));

const playerStart = { pos: [0, 0, 3], yaw: 0 };                 // campo de tiro: en el andén, mirando a las vías
const hordeStart = { pos: [0, BASE_Y, 22], yaw: 0 };

// `area` = ancho en X y en Z donde aparecen los enemigos de esa entrada.
const spawns = [
  { id: 'north', name: 'Norte', kind: 'bajo la galería', pos: [0, 0, -41], yaw: Math.PI, area: [11, 3] },
  { id: 'east', name: 'Este', kind: 'vías', pos: [80, 0, -10], yaw: Math.PI / 2, area: [3, 8] },
  { id: 'west', name: 'Oeste', kind: 'vías', pos: [-80, 0, -10], yaw: -Math.PI / 2, area: [3, 8] },
  { id: 'south', name: 'Aparcamiento', kind: 'patio del taller', pos: [80, 0, 38], yaw: Math.PI / 2, area: [3, 5] },
];

const toBase = [[0, 0, 16], [0, BASE_Y, 21]];
const routes = [
  { id: 'north-puerta', spawn: 'north', choke: 'C', points: [[0, 0, -41], [0, 0, -12], [0, 0, 8], ...toBase] },
  { id: 'north-galeria', spawn: 'north', choke: 'P2', points: [[0, 0, -41], [55, 0, -39.5], [42, F2, -39.5], [0, F2, -37], [0, F2, 14], [20, F2, 15], [20, F2, 32], [25.5, F2, 32], [25.5, 0, 18], [10, BASE_Y, 21]] },
  { id: 'east-anden', spawn: 'east', choke: 'E', points: [[80, 0, -10], [66, 0, 4], [22, 0, 9.5], [18, 0, 14], [6, BASE_Y, 21]] },
  { id: 'west-anden', spawn: 'west', choke: 'O', points: [[-80, 0, -10], [-68, 0, 4], [-22, 0, 9.5], [-18, 0, 14], [-6, BASE_Y, 21]] },
  { id: 'south-taller', spawn: 'south', choke: 'T', points: [[80, 0, 38], [64, 0, 31], [47, 0, 28], [30, 0, 38], [14, 0, 34], [8, BASE_Y, 31]] },
];

const slot = (id, choke, x, z, yaw) => ({ id, choke, pos: [x, 0, z], yaw, width: 2.6 });
const barrierSlots = [
  slot('C1', 'C', -2.8, HALL_N, 0), slot('C2', 'C', 0, HALL_N, 0), slot('C3', 'C', 2.8, HALL_N, 0),
];
both((s, n) => {
  for (const k of [-1, 0, 1]) barrierSlots.push(slot(`${n}${k + 2}`, n, s * 18 + k * 2.45, HALL_N, 0));
  for (const k of [-1, 1]) {
    barrierSlots.push(slot(`${n}L${k}`, `${n}-lado`, s * HALL_X, 17 + k * 0.95, -s * Math.PI / 2));
    barrierSlots.push(slot(`${n}A${k}`, `${n}-ala`, s * HALL_X, 38 + k * 1.4, -s * Math.PI / 2));
  }
});

const buildZones = [
  { id: 'Z1', name: 'Tras la puerta central', pos: [0, 0, 15.5], size: [12, 4] },
  { id: 'Z2', name: 'Tras la puerta oeste', pos: [-21, 0, 15.5], size: [10, 4] },
  { id: 'Z3', name: 'Tras la puerta este', pos: [21, 0, 15.5], size: [10, 4] },
];

const turretPads = [
  { id: 'T-O', pos: [-8, BASE_Y, 21.5], yaw: 0 },
  { id: 'T-E', pos: [8, BASE_Y, 21.5], yaw: 0 },
];

const fabricator = { pos: [0, BASE_Y, 28], yaw: 0 };

const sniperPositions = [
  { id: 'galeria-este', pos: [32, F2, -36], yaw: faceTo(32, -36, 0, 12) },
  { id: 'galeria-oeste', pos: [-32, F2, -36], yaw: faceTo(-32, -36, 0, 12) },
];

const D = (id, group, x, y, z) => ({ id, group, pos: [x, y, z], yaw: faceTo(x, z, playerStart.pos[0], playerStart.pos[2]) });
const targets = [
  D('D1', 'galeria', -2, 0, -9), D('D2', 'galeria', 6, 0, -8), D('D3', 'galeria', -6, 0, -14),
  D('D4', 'galeria', 1.5, 0, -18), D('D5', 'galeria', 6, 0, -25), D('D6', 'lejana', -4, 0, -36),
  D('D7', 'alta', -13, F2, -36.5), D('D8', 'alta', 13, F2, -36.5),
];

export default {
  id: 'station',
  name: 'Estación Terminal',
  blurb: 'Grande · 2 pisos · 4 entradas',
  size: 170,
  bounds: { min: [-X, 0, -Z], max: [X, 0, Z] },
  // Ajustes propios sobre config.level (luz y niebla para un mapa más ancho).
  settings: { fog: { near: 50, far: 230 }, sun: { shadowExtent: 92 } },
  boxes, spawns, routes, barrierSlots, buildZones, turretPads, fabricator, sniperPositions, playerStart, hordeStart, targets,
};

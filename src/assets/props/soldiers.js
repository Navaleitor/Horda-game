// Infantería (Guardia Férrea): figuras PROVISIONALES por código. Dueño: character-artist (ficha 4.7).
//
// Una pieza por segmento de src/ai/humanRig.js, en espacio local de su articulación y en pose de T: brazos a lo largo
// de X, piernas hacia −Y, mirando a −Z. `J` trae las articulaciones medidas en el modelo del jugador, así las
// proporciones son las suyas.
// Estilo (decidido por el dueño): casco cerrado y armadura, casi negros, con morado en placas, visor y detalles. El
// morado encendido (GLOW, violeta azulado: el magenta es de la Matriarca y del Tirador) se lee de lejos y en sombra.
// Cada variante lo lleva en otro sitio: Fusilero en horizontal (visor ancho, hombreras); Asaltante en vertical
// (cresta, línea del pecho, espinillas).

import * as THREE from 'three';
import { box, cylY, cylZ, part, merge } from './geometry.js';
import { paint } from './enemies.js';

const CLOTH = 0x15161b, ARMOR = 0x24262e, EDGE = 0x3a3d48, BLACK = 0x0c0d10, STEEL = 0x4b4f5a, PURPLE = 0x4a2a80, GLOW = 0x9a5cff;
const ball = (r, pos, scale) => part(new THREE.IcosahedronGeometry(r, 1), pos, [0, 0, 0], scale);
/** Tramo cónico de `a` a `b` (local), radios r0 → r1. */
function limb(b, r0, r1, sides = 7) {
  const d = new THREE.Vector3(...b), l = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, l, sides, 1);
  g.translate(0, l / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g;
}
const sub = (J, a, b) => [J[b].x - J[a].x, J[b].y - J[a].y, J[b].z - J[a].z];
const at = (v, k) => v.map((x) => x * k);
const P = (geos, glow) => ({ geo: merge(geos), glow: glow ? merge(glow) : null });

function body(J, S) {
  const leg = (s) => {
    const t = sub(J, `thigh${s}`, `shin${s}`), k = sub(J, `shin${s}`, `foot${s}`), floor = -J[`foot${s}`].y;
    return {
      [`thigh${s}`]: P([paint(limb(t, 0.088, 0.062), CLOTH), paint(box(0.15, 0.25, 0.1, [t[0] * 0.45, t[1] * 0.45, -0.045]), ARMOR)]),
      [`shin${s}`]: P([paint(limb(k, 0.062, 0.05), CLOTH), paint(ball(0.076, [0, 0, -0.025]), S.knee), paint(box(0.12, 0.29, 0.1, [k[0] * 0.52, k[1] * 0.52, k[2] * 0.52 - 0.03]), ARMOR)], S.shinGlow ? [paint(box(0.05, 0.25, 0.014, [k[0] * 0.52, k[1] * 0.52, k[2] * 0.52 - 0.086]), GLOW)] : null),
      [`foot${s}`]: P([paint(box(0.115, 0.11, 0.28, [0, floor + 0.055, -0.06]), ARMOR), paint(box(0.12, 0.03, 0.3, [0, floor + 0.015, -0.06]), BLACK)]),
    };
  };
  const arm = (s) => {
    const u = sub(J, `arm${s}`, `fore${s}`), f = sub(J, `fore${s}`, `hand${s}`), o = s === 'L' ? -1 : 1;
    return {
      [`arm${s}`]: P([paint(limb(u, 0.06, 0.047), CLOTH), ...S.shoulder(o)], S.shoulderGlow ? S.shoulderGlow(o) : null),
      [`fore${s}`]: P([paint(limb(at(f, 0.92), 0.05, 0.038), CLOTH), paint(limb(at(f, 0.72), 0.064, 0.054, 6), ARMOR), paint(ball(0.05, f, [1.1, 0.8, 1]), BLACK)]),
    };
  };
  const neck = J.head.y - J.chest.y;
  return {
    hips: P([paint(box(0.3, 0.18, 0.2, [0, 0.02, 0]), CLOTH), paint(box(0.35, 0.07, 0.25, [0, 0.1, 0]), BLACK), paint(box(0.13, 0.15, 0.05, [0, -0.02, -0.12]), ARMOR), paint(box(0.06, 0.17, 0.2, [-0.18, 0, 0]), ARMOR), paint(box(0.06, 0.17, 0.2, [0.18, 0, 0]), ARMOR)]),
    chest: P([paint(box(0.27, 0.16, 0.18, [0, -0.02, 0]), CLOTH), paint(box(0.4, 0.28, 0.27, [0, neck * 0.52, 0]), ARMOR), paint(box(0.17, 0.2, 0.05, [-0.095, neck * 0.55, -0.15], [0, 0.18, 0]), S.plate), paint(box(0.17, 0.2, 0.05, [0.095, neck * 0.55, -0.15], [0, -0.18, 0]), S.plate),
      paint(box(0.24, 0.05, 0.2, [0, 0.06, -0.02]), EDGE), paint(cylY(0.075, 0.1, [0, neck - 0.05, 0.005], 8), BLACK), ...S.chest(neck)], S.chestGlow(neck)),
    head: P(...S.head()),
    ...arm('L'), ...arm('R'), ...leg('L'), ...leg('R'),
    gun: P(...S.gun()),
  };
}

/** Fusilero, ancho y pesado: casco redondo con visor de lado a lado, hombreras grandes encendidas, mochila y fusil largo. */
const rifleman = (J) => body(J, {
  plate: PURPLE, knee: PURPLE,
  shoulder: (o) => [paint(box(0.2, 0.09, 0.23, [o * 0.03, 0.075, 0], [0, 0, -o * 0.25]), PURPLE), paint(box(0.17, 0.1, 0.2, [o * 0.055, 0.005, 0], [0, 0, -o * 0.35]), ARMOR)],
  shoulderGlow: (o) => [paint(box(0.17, 0.055, 0.014, [o * 0.035, 0.07, -0.122], [0, 0, -o * 0.25]), GLOW), paint(box(0.17, 0.055, 0.014, [o * 0.035, 0.07, 0.122], [0, 0, -o * 0.25]), GLOW)],
  chest: (n) => [paint(box(0.34, 0.38, 0.16, [0, n * 0.45, 0.21]), ARMOR), paint(box(0.38, 0.06, 0.2, [0, n * 0.45 + 0.17, 0.2]), EDGE)],
  chestGlow: (n) => [paint(box(0.24, 0.06, 0.014, [0, n * 0.45 + 0.05, 0.295]), GLOW)],
  head: () => [[paint(ball(0.15, [0, 0.12, 0.012], [0.95, 1.05, 1.1]), ARMOR), paint(box(0.2, 0.1, 0.12, [0, 0.035, -0.085]), ARMOR), paint(box(0.26, 0.04, 0.2, [0, 0.165, -0.06], [0.12, 0, 0]), PURPLE), paint(box(0.05, 0.11, 0.13, [-0.145, 0.09, 0]), EDGE), paint(box(0.05, 0.11, 0.13, [0.145, 0.09, 0]), EDGE)],
    [paint(box(0.24, 0.062, 0.022, [0, 0.112, -0.153]), GLOW), paint(box(0.014, 0.06, 0.09, [-0.122, 0.11, -0.115]), GLOW), paint(box(0.014, 0.06, 0.09, [0.122, 0.11, -0.115]), GLOW)]],
  gun: () => [[paint(box(0.05, 0.09, 0.42, [0, 0.03, -0.12]), BLACK), paint(cylZ(0.017, 0.5, [0, 0.045, -0.55], 8), STEEL), paint(box(0.04, 0.11, 0.24, [0, -0.01, 0.2]), ARMOR), paint(box(0.035, 0.18, 0.07, [0, -0.1, -0.16]), STEEL), paint(cylZ(0.024, 0.2, [0, 0.105, -0.1], 8), BLACK)],
    [paint(box(0.012, 0.012, 0.2, [0.028, 0.05, -0.12]), GLOW)]],
});

/** Asaltante, estilizado: casco en punta con cresta, línea vertical en pecho y espinillas, faldón y subfusil corto. */
const assault = (J) => body(J, {
  plate: ARMOR, knee: ARMOR, shinGlow: true,
  shoulder: (o) => [paint(ball(0.078, [o * 0.012, 0.02, 0], [1, 0.85, 1.15]), ARMOR)],
  chest: (n) => [paint(box(0.3, 0.07, 0.29, [0, n * 0.9, 0]), PURPLE), paint(box(0.3, 0.42, 0.025, [0, n * 0.9 - 0.42, 0.15], [-0.12, 0, 0]), PURPLE), paint(box(0.12, 0.16, 0.05, [0, n * 0.5, 0.155]), EDGE)],
  chestGlow: (n) => [paint(box(0.06, 0.28, 0.016, [0, n * 0.52, -0.177]), GLOW), paint(box(0.06, 0.24, 0.016, [0, n * 0.5, 0.187]), GLOW)],
  head: () => [[paint(ball(0.133, [0, 0.11, 0.02], [0.88, 1.1, 1.2]), ARMOR), paint(part(new THREE.ConeGeometry(0.105, 0.2, 5), [0, 0.075, -0.13], [-Math.PI / 2 - 0.25, 0, 0]), EDGE), paint(box(0.035, 0.13, 0.32, [0, 0.235, 0.05], [0.18, 0, 0]), PURPLE)],
    [paint(box(0.095, 0.036, 0.02, [-0.05, 0.125, -0.142], [0, 0.35, -0.4]), GLOW), paint(box(0.095, 0.036, 0.02, [0.05, 0.125, -0.142], [0, -0.35, 0.4]), GLOW), paint(box(0.03, 0.04, 0.3, [0, 0.302, 0.045], [0.18, 0, 0]), GLOW)]],
  gun: () => [[paint(box(0.055, 0.1, 0.3, [0, 0.03, -0.1]), BLACK), paint(cylZ(0.028, 0.16, [0, 0.045, -0.32], 8), STEEL), paint(box(0.04, 0.2, 0.05, [0, -0.11, -0.16]), PURPLE), paint(box(0.025, 0.03, 0.18, [0, 0.03, 0.13]), STEEL)],
    [paint(cylZ(0.02, 0.02, [0, 0.045, -0.405], 8), GLOW)]],
});

export const SOLDIER_MODELS = { rifleman, assault };

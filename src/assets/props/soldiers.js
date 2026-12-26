// Infantería (Guardia Férrea): figuras PROVISIONALES por código. Dueño: character-artist (ficha 4.7).
//
// Una pieza por segmento de src/ai/humanRig.js, en espacio local de su articulación y en pose de T: brazos a lo largo
// de X, piernas hacia −Y, mirando a −Z. `J` trae las articulaciones medidas en el modelo del jugador, así las
// proporciones son las suyas. Uniforme oscuro con carmesí y visor rojo: el jugador es claro y con color de clase.

import * as THREE from 'three';
import { box, cylY, cylZ, part, merge } from './geometry.js';
import { paint } from './enemies.js';

const CLOTH = 0x20242c, CLOTH2 = 0x2c323d, RED = 0xa3182c, STEEL = 0x566069, BLACK = 0x121417, BONE = 0xcfc9bb, VISOR = 0xff2436;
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
      [`thigh${s}`]: P([paint(limb(t, 0.088, 0.062), CLOTH), paint(box(0.13, 0.2, 0.05, [t[0] * 0.45, t[1] * 0.45, -0.07]), S.plate)]),
      [`shin${s}`]: P([paint(limb(k, 0.06, 0.046), CLOTH2), paint(ball(0.068, [0, 0, -0.02]), S.plate), paint(box(0.1, 0.26, 0.05, [k[0] * 0.5, k[1] * 0.5, k[2] * 0.5 - 0.045]), STEEL)]),
      [`foot${s}`]: P([paint(box(0.105, 0.1, 0.27, [0, floor + 0.05, -0.06]), BLACK), paint(box(0.11, 0.03, 0.29, [0, floor + 0.015, -0.06]), STEEL)]),
    };
  };
  const arm = (s) => {
    const u = sub(J, `arm${s}`, `fore${s}`), f = sub(J, `fore${s}`, `hand${s}`), o = s === 'L' ? -1 : 1;
    return {
      [`arm${s}`]: P([paint(limb(u, 0.06, 0.047), CLOTH), paint(ball(S.shoulder, [o * 0.015, 0.02, 0], [1, 0.8, 1.1]), S.plate)]),
      [`fore${s}`]: P([paint(limb(at(f, 0.92), 0.048, 0.037), CLOTH2), paint(limb(at(f, 0.6), 0.056, 0.048), STEEL), paint(ball(0.05, f, [1.1, 0.8, 1]), BLACK)]),
    };
  };
  const neck = J.head.y - J.chest.y;
  return {
    hips: P([paint(box(0.3, 0.2, 0.2, [0, 0.02, 0]), CLOTH), paint(box(0.33, 0.06, 0.23, [0, 0.11, 0]), BLACK), paint(box(0.09, 0.12, 0.07, [-0.17, 0.03, -0.03]), STEEL), paint(box(0.09, 0.12, 0.07, [0.17, 0.03, -0.03]), STEEL)]),
    chest: P([paint(box(0.27, 0.16, 0.18, [0, -0.02, 0]), CLOTH2), paint(box(0.38, 0.27, 0.24, [0, neck * 0.5, 0]), CLOTH), paint(box(0.33, 0.24, 0.05, [0, neck * 0.5, -0.135]), S.plate),
      paint(cylY(0.055, 0.12, [0, neck - 0.05, 0], 8), BLACK), ...S.chest(neck)], [paint(box(0.05, 0.05, 0.015, [0.1, neck * 0.62, -0.165]), VISOR)]),
    head: P(...S.head()),
    ...arm('L'), ...arm('R'), ...leg('L'), ...leg('R'),
    gun: P(...S.gun()),
  };
}

/** Fusilero: casco con ala, mochila cuadrada y fusil largo. */
const rifleman = (J) => body(J, {
  plate: RED, shoulder: 0.092,
  chest: (n) => [paint(box(0.32, 0.36, 0.15, [0, n * 0.45, 0.19]), CLOTH2), paint(cylY(0.05, 0.34, [0, n + 0.02, 0.2], 8), STEEL), paint(box(0.42, 0.05, 0.26, [0, n * 0.88, 0]), STEEL)],
  head: () => [[paint(ball(0.115, [0, 0.1, 0.005], [0.95, 1.15, 1.05]), BLACK), paint(ball(0.14, [0, 0.15, 0.01], [1, 0.85, 1.1]), RED), paint(cylY(0.175, 0.025, [0, 0.13, 0.005], 12), STEEL), paint(box(0.12, 0.08, 0.06, [0, 0.03, -0.1]), STEEL)],
    [paint(box(0.17, 0.035, 0.02, [0, 0.095, -0.118]), VISOR)]],
  gun: () => [[paint(box(0.05, 0.09, 0.42, [0, 0.03, -0.12]), BLACK), paint(cylZ(0.016, 0.5, [0, 0.045, -0.55], 8), STEEL), paint(box(0.04, 0.11, 0.24, [0, -0.01, 0.2]), CLOTH2), paint(box(0.035, 0.18, 0.07, [0, -0.1, -0.16]), STEEL), paint(cylZ(0.024, 0.2, [0, 0.105, -0.1], 8), BLACK)],
    [paint(box(0.012, 0.012, 0.2, [0.028, 0.05, -0.12]), VISOR)]],
});

/** Asaltante: capucha con máscara clara, bufanda, sin mochila y subfusil corto. */
const assault = (J) => body(J, {
  plate: CLOTH2, shoulder: 0.07,
  chest: (n) => [paint(box(0.34, 0.09, 0.3, [0, n * 0.95, 0]), RED), paint(box(0.12, 0.5, 0.03, [0.07, n * 0.95 - 0.25, 0.16]), RED), paint(box(0.05, 0.4, 0.02, [-0.08, n * 0.5, -0.165]), BONE), paint(box(0.3, 0.07, 0.07, [0, n * 0.12, -0.13]), STEEL)],
  head: () => [[paint(ball(0.13, [0, 0.1, 0.02], [0.95, 1.2, 1.1]), CLOTH), paint(part(new THREE.ConeGeometry(0.09, 0.16, 7), [0, 0.2, 0.12], [1.9, 0, 0]), CLOTH), paint(box(0.15, 0.17, 0.05, [0, 0.08, -0.105]), BONE)],
    [paint(box(0.045, 0.03, 0.02, [-0.037, 0.105, -0.13]), VISOR), paint(box(0.045, 0.03, 0.02, [0.037, 0.105, -0.13]), VISOR)]],
  gun: () => [[paint(box(0.055, 0.1, 0.3, [0, 0.03, -0.1]), BLACK), paint(cylZ(0.028, 0.16, [0, 0.045, -0.32], 8), STEEL), paint(box(0.04, 0.2, 0.05, [0, -0.11, -0.16]), BONE), paint(box(0.025, 0.03, 0.18, [0, 0.03, 0.13]), STEEL)],
    [paint(cylZ(0.02, 0.02, [0, 0.045, -0.405], 8), VISOR)]],
});

export const SOLDIER_MODELS = { rifleman, assault };

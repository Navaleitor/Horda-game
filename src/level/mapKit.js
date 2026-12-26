// Piezas comunes para mapas hechos con cajas (maps/*.js). Dueño: level-designer.
// Medidas y reglas: docs/modulos/8-mapas/README.md.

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

export const LOW = 1, HIGH = 2.2;
export const F2 = 5;                   // altura del piso 2
export const SLAB = 0.4;               // la losa deja 4,6 m libres debajo: los jefes miden 4,2 m
export const UNDER = F2 - SLAB;
const WALL_T = 0.6;

/** yaw para mirar desde (x, z) hacia (tx, tz). */
export const faceTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));

/** Constructor de cajas de un mapa. Todos los rangos admiten los extremos en cualquier orden. */
export function createKit() {
  const boxes = [];
  const kit = {
    boxes,
    /** Caja por rangos: x∈[x0,x1], z∈[z0,z1], y∈[y0,y0+h]. */
    range(type, x0, x1, z0, z1, h, y0, name) {
      boxes.push({ type, name, tags: TAGS[type].slice(), min: [Math.min(x0, x1), y0, Math.min(z0, z1)], max: [Math.max(x0, x1), y0 + h, Math.max(z0, z1)] });
    },
    /** Caja por centro y tamaño. */
    at(type, x, z, w, d, h, y0, name) { kit.range(type, x - w / 2, x + w / 2, z - d / 2, z + d / 2, h, y0, name); },
    /** Losa del piso 2. */
    slab(x0, x1, z0, z1, name) { kit.range('platform', x0, x1, z0, z1, SLAB, UNDER, name); },
    /** Muro recto con huecos [centro, ancho]; corre en `axis` ('x' | 'z') de a a b, con la otra coordenada fija. */
    wall(axis, fixed, a, b, gaps, h, y0, name) {
      if (a > b) [a, b] = [b, a];
      let cur = a, n = 0;
      for (const [c, w] of [...gaps].sort((p, q) => p[0] - q[0]).concat([[b + 1, 2]])) {
        const e = c - w / 2;
        if (e - cur > 0.05) {
          if (axis === 'x') kit.range('wall', cur, e, fixed - WALL_T / 2, fixed + WALL_T / 2, h, y0, `${name}-${++n}`);
          else kit.range('wall', fixed - WALL_T / 2, fixed + WALL_T / 2, cur, e, h, y0, `${name}-${++n}`);
        }
        cur = c + w / 2;
      }
    },
    /** Cobertura media en dos piezas con hueco de 1,2 m: permite pasar de una a otra sin exponerse. */
    pair(x, z, axis, y0, name) {
      for (const s of [-1, 1]) {
        if (axis === 'x') kit.at('coverLow', x + s * 1.85, z, 2.5, 0.6, LOW, y0, `${name}-${s < 0 ? 'a' : 'b'}`);
        else kit.at('coverLow', x, z + s * 1.85, 0.6, 2.5, LOW, y0, `${name}-${s < 0 ? 'a' : 'b'}`);
      }
    },
    /** Escalera maciza al piso 2: 16 peldaños (0,3125 m), 10 m de largo, desde `low` hacia `dir` en X; ancho [z0, z1]. */
    stairsX(dir, low, z0, z1, name) {
      for (let k = 0; k < 16; k++) kit.range('stairs', low + dir * k * 0.625, low + dir * (k + 1) * 0.625, z0, z1, F2 * (k + 1) / 16, 0, `${name}-${k + 1}`);
    },
  };
  return kit;
}

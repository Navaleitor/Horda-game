// Dron del Enjambre: frágil y volador. Llega en grupo, da vueltas alrededor del objetivo sin parar y pincha con
// disparos flojos. Pasa por encima de las barreras. Dueño: ai-engineer. Cifras: types.drone. Ficha: 4.6-enjambre.md
//
// `pos` sigue en el suelo (misma rejilla que todos, también en pisos altos); solo el dibujo y la zona de impacto
// están en el aire, a `alt` metros. Así no puede quedarse en un sitio inalcanzable.

export function createDrone({ rnd, range, nav, speedOf, helpers: { walk, halt, faceTarget, advance, stepBurst, setMode } }) {
  return function step(e, dt, dist) {
    const c = e.cfg;
    if (!e.los || dist > e.prefer * (e.mode === 'orbit' ? 1.5 : 1)) { setMode(e, 'advance'); advance(e, dt); return; }
    if (e.mode !== 'orbit') setMode(e, 'orbit', 0);
    faceTarget(e, dt);
    e.modeT -= dt;
    if (e.modeT <= 0) { e.modeT = range(c.turnEvery); if (rnd() < 0.5) e.strafe = -e.strafe; }
    // Lateral, corrigiendo la distancia hacia la preferida
    const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw), k = Math.max(-1, Math.min(1, (dist - e.prefer * 0.8) / 2));
    const dx = -fz * e.strafe + fx * k, dz = fx * e.strafe + fz * k;
    if (nav().walkableAt(e.pos.x + dx, e.pos.z + dz, e.pos.y)) walk(e, e.pos.x + dx * 2, e.pos.z + dz * 2, speedOf(e) * c.orbitSpeed, dt, false);
    else { e.strafe = -e.strafe; halt(e, dt); }
    stepBurst(e, dt);
  };
}

/** Zona de impacto en el aire; sin cabeza aparte. */
export function placeDrone(e) {
  const { x, y, z } = e.pos, c = e.cfg, head = e.hitboxes[0], body = e.hitboxes[1], r = c.radius, h = c.bodyHalf;
  head.min.set(x, -99, z); head.max.set(x, -99, z);
  body.min.set(x - r, y + c.alt - h, z - r); body.max.set(x + r, y + c.alt + h, z + r);
}

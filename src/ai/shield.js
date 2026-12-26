// Escudo del Escudero: un cuerpo aparte en la física, sin vida, que para las balas del jugador y de sus
// defensas. Los demás enemigos disparan a través (mismo equipo). Dueño: ai-engineer. Cifras: types.<tipo>.shield.
//
// Las cajas de impacto no giran, así que la plancha se trocea a lo ancho en `segments` cajas pequeñas.

import * as THREE from 'three';

export function createShield(owner) {
  const hitboxes = [];
  for (let i = 0; i < owner.cfg.shield.segments; i++) hitboxes.push({ part: 'shield', min: new THREE.Vector3(), max: new THREE.Vector3() });
  return { id: `${owner.id}-shield`, kind: 'shield', team: owner.team, owner, pos: owner.pos, alive: true, hitboxes };
}

export function placeShield(e, S) {
  const sin = Math.sin(e.yaw), cos = Math.cos(e.yaw);
  const cx = e.pos.x - sin * S.forward, cz = e.pos.z - cos * S.forward;
  const w = S.width / S.segments;
  // Medio tamaño de un trozo girado, en ejes del mundo
  const hx = (Math.abs(cos) * w + Math.abs(sin) * S.thick) / 2, hz = (Math.abs(sin) * w + Math.abs(cos) * S.thick) / 2;
  for (let i = 0; i < S.segments; i++) {
    const o = (i - (S.segments - 1) / 2) * w, x = cx + cos * o, z = cz - sin * o, b = e.guard.hitboxes[i];
    b.min.set(x - hx, e.pos.y + S.gap, z - hz);
    b.max.set(x + hx, e.pos.y + S.top, z + hz);
  }
}

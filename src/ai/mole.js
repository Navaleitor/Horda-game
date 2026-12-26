// Topo: se acerca bajo tierra (nadie puede dañarlo, pero se ve el rastro), avisa con un círculo en el suelo y
// sale golpeando alrededor. Queda aturdido un momento, pelea a zarpazos y vuelve a hundirse. Dueño: ai-engineer.
// Cifras: types.mole. Ficha: docs/modulos/4-enemigos/4.5-topo.md
//
// Camina siempre por la misma rejilla que los demás (también en pisos altos): enterrado es un estado, no otra
// altura. `tunnelMax` lo obliga a salir aunque no llegue: nunca puede dejar una oleada sin terminar.

import * as THREE from 'three';

const DIRT = 0xa8784a, WARN = 0xffa020;
const _g = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const ground = (e) => _g.set(e.pos.x, e.pos.y + 0.08, e.pos.z);

export function createMole({ game, combat, physics, scale, helpers: { halt, faceTarget, advance, inReach, setMode, emitFx, melee } }) {
  function bury(e, on) {
    e.buried = on;
    e.height = on ? -0.5 : e.cfg.height;                 // bajo el suelo: las centinelas dejan de verlo
    e.applyDamage = on ? null : e.takeDamage;            // y nada puede dañarlo
    if (on) { e.slowT = e.burnT = 0; e.stunT = 0; }
  }

  /** Nada alto entre los dos: un muro protege; una cobertura baja o estar subido a una caja, no. */
  const open = (e, t) => physics.lineOfSight(_a.set(e.pos.x, e.pos.y + 2.4, e.pos.z), _b.set(t.pos.x, t.pos.y + 1, t.pos.z));

  function erupt(e, damage) {
    const c = e.cfg;
    bury(e, false);
    emitFx('ring', ground(e), null, DIRT, c.blast * 1.3);
    emitFx('spark', e.pos, null, DIRT);
    if (damage) {
      const hit = (t) => {
        if (!t.alive || Math.abs(t.pos.y - e.pos.y) > c.blastHeight) return;
        if (Math.hypot(t.pos.x - e.pos.x, t.pos.z - e.pos.z) - (t.radius || 0.4) > c.blast || !open(e, t)) return;
        combat.damage(e, t, damage * scale.damage, 'body', t.pos, 'melee', true);
      };
      if (game.player) hit(game.player);
      if (game.hasService('forts')) for (const f of game.service('forts').list) if (f.type !== 'barrier') hit(f);
    }
    game.events.emit('enemy:melee', e);
  }

  function step(e, dt, dist) {
    const c = e.cfg;
    e.modeT += dt;
    if (e.mode === 'tunnel') {
      e.puffT = (e.puffT || 0) - dt;
      if (e.puffT <= 0) { e.puffT = c.trail; emitFx('puff', e.pos, null, DIRT, 1.6); }
      const t = e.target, near = Math.hypot(t.pos.x - e.pos.x, t.pos.z - e.pos.z) - (t.radius || 0.4) < c.riseDist && Math.abs(t.pos.y - e.pos.y) <= c.blastHeight && open(e, t);
      if ((near && e.modeT > c.tunnelMin) || e.modeT > c.tunnelMax) { setMode(e, 'rise'); e.windT = c.riseTime; e.puffT = 0; return; }
      if (near) halt(e, dt); else advance(e, dt, c.tunnelSpeed / c.speed);
      return;
    }
    if (e.mode === 'rise') {                               // el sitio ya no cambia: apartarse lo esquiva
      halt(e, dt * 4);
      e.puffT -= dt;
      if (e.puffT <= 0) { e.puffT = 0.22; emitFx('ring', ground(e), null, WARN, c.blast); emitFx('puff', e.pos, null, DIRT, 2.4); }
      e.windT -= dt;
      if (e.windT <= 0) { erupt(e, c.riseDamage); setMode(e, 'dazed'); }
      return;
    }
    if (e.mode === 'dazed') { halt(e, dt); if (e.modeT > c.daze) setMode(e, 'fight'); return; }
    if (e.mode === 'dig') {                                // vulnerable mientras se hunde
      halt(e, dt);
      e.puffT -= dt;
      if (e.puffT <= 0) { e.puffT = 0.15; emitFx('puff', e.pos, null, DIRT, 1.8); }
      e.windT -= dt;
      if (e.windT <= 0) { bury(e, true); setMode(e, 'tunnel'); }
      return;
    }
    if (e.modeT > c.fightTime && e.windT <= 0 && !inReach(e, c.reach)) { setMode(e, 'dig'); e.windT = c.digTime; e.puffT = 0; faceTarget(e, dt); return; }
    melee(e, dt, dist);
  }

  return {
    step,
    /** Llega ya enterrado: no asoma en la entrada. */
    init(e) { bury(e, true); setMode(e, 'tunnel'); },
    /** Aturdirlo mientras cava le corta la huida. */
    interrupt(e) { if (e.mode === 'dig') { e.windT = 0; setMode(e, 'fight'); } },
    /** Una explosión del jugador cerca lo saca a la superficie, aturdido y sin golpear. */
    blastOut(e, pos, radius) {
      if (!e.alive || !e.buried || Math.abs(pos.y - e.pos.y) > 2.2 || Math.hypot(pos.x - e.pos.x, pos.z - e.pos.z) > radius) return;
      if (!physics.lineOfSight(_a.set(pos.x, pos.y + 0.3, pos.z), _b.set(e.pos.x, e.pos.y + 0.6, e.pos.z))) return;
      erupt(e, 0);
      e.windT = 0; e.stunT = e.cfg.blastOut; setMode(e, 'fight');
    },
  };
}

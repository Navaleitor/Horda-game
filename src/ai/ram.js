// Ariete (jefe): embiste en línea recta. Marca el carril en el suelo, fija la dirección un instante antes de salir y
// ya no gira: si choca con un muro o una cobertura queda aturdido con el núcleo abierto. Dueño: ai-engineer.
// Cifras: types.ariete. Ficha: docs/modulos/4-enemigos/4.3-jefes.md

import * as THREE from 'three';

const _p = new THREE.Vector3();
const _d = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const WARN = 0xff3010;

export function createRam({ game, combat, physics, dmgOf, helpers: { halt, faceTarget, advance, inReach, setMode, emitFx, facing } }) {
  const dirOf = (e) => _d.set(-Math.sin(e.yaw), 0, -Math.cos(e.yaw));
  const ground = (e) => _p.set(e.pos.x, e.pos.y + 0.1, e.pos.z);

  /** Carril en el suelo: usa la línea de aviso del Tirador. */
  function lane(e) {
    e.laserFrom.set(e.pos.x, e.pos.y + 0.5, e.pos.z);
    dirOf(e);
    const len = e.cfg.chargeSpeed * e.cfg.chargeMax, h = physics.raycast(e.laserFrom, _d, len, null);
    e.laserTo.copy(e.laserFrom).addScaledVector(_d, h ? h.distance : len);
    e.laserOn = true;
  }

  /** Golpea una sola vez por embestida a cada objetivo que atropella. */
  function runOver(e, t, damage) {
    const c = e.cfg;
    if (!t.alive || e.hits.includes(t) || Math.abs(t.pos.y - e.pos.y) > 2.2) return;
    if (Math.hypot(t.pos.x - e.pos.x, t.pos.z - e.pos.z) > c.radius + (t.radius || 0.4) + c.chargeMargin) return;
    // A ras de suelo: ni un muro ni una cobertura baja entre los dos (estamparlo contra ella es la defensa)
    if (!physics.lineOfSight(_a.set(e.pos.x, e.pos.y + 0.6, e.pos.z), _b.set(t.pos.x, t.pos.y + 0.6, t.pos.z))) return;
    e.hits.push(t);
    combat.damage(e, t, damage * dmgOf(e), 'body', t.pos, 'melee', true);
    game.events.emit('enemy:melee', e);
  }

  function crash(e) {
    e.openT = e.cfg.openTime;
    setMode(e, 'open');
    emitFx('ring', ground(e), null, 0xffd080, 4);
    _p.addScaledVector(dirOf(e), e.cfg.radius); _p.y += 1;
    emitFx('spark', _p, null, 0xffd080); emitFx('puff', _p, null, 0xc0a080, 5);
    game.events.emit('enemy:melee', e);
  }

  /** Tras mover la cápsula: ¿se ha estampado de frente? */
  function collided(e, r) {
    if (e.mode !== 'charge' || !r.hitWall) return;
    if (r.wallNormal.dot(dirOf(e)) < -e.cfg.crashDot) crash(e);
  }

  function step(e, dt, dist) {
    const c = e.cfg;
    e.cdT -= dt; e.cd2 -= dt;
    if (e.mode === 'open') {
      halt(e, dt); e.openT -= dt;
      if (e.openT <= 0) { e.openT = 0; e.cd2 = c.chargeCd; setMode(e, 'advance'); }
      return;
    }
    if (e.mode === 'recover') { halt(e, dt); e.modeT -= dt; if (e.modeT <= 0) setMode(e, 'advance'); return; }
    if (e.mode === 'aim') {
      halt(e, dt);
      e.windT -= dt;
      if (e.windT > c.lockTime) faceTarget(e, dt);
      lane(e);
      e.puffT -= dt;
      if (e.puffT <= 0) {                                   // anillos que recorren el carril
        e.puffT = 0.11;
        const len = e.laserFrom.distanceTo(e.laserTo);
        e.laneAt = e.laneAt + 2.5 > len ? 0 : e.laneAt + 2.5;
        emitFx('ring', ground(e).addScaledVector(dirOf(e), e.laneAt), null, WARN, e.laneAt ? 1.2 : 2.2);
        if (!e.laneAt) emitFx('puff', _p, null, 0xa8784a, 2);
      }
      if (e.windT <= 0) { e.laserOn = false; e.hits.length = 0; setMode(e, 'charge', c.chargeMax); }
      return;
    }
    if (e.mode === 'charge') {
      dirOf(e);
      e.vel.x = _d.x * c.chargeSpeed; e.vel.z = _d.z * c.chargeSpeed;
      if (game.player) runOver(e, game.player, c.chargeDamage);
      if (game.hasService('forts')) { const fl = game.service('forts').list; for (let i = 0; i < fl.length; i++) runOver(e, fl[i], c.chargeDamage * c.fortMult); }
      e.modeT -= dt;
      if (e.modeT <= 0) { e.cd2 = c.chargeCd; setMode(e, 'recover', c.recover); }
      return;
    }
    if (e.windT > 0) {                                      // cornada de cerca
      halt(e, dt); faceTarget(e, dt);
      e.windT -= dt; e.attackT = Math.max(0.01, e.windT / c.windup);
      if (e.windT <= 0) {
        e.attackT = 0; e.cdT = c.attackCd;
        if (inReach(e, c.reach + 0.4)) {
          combat.damage(e, e.target, c.damage * dmgOf(e) * (e.target.kind === 'fort' ? c.fortMult : 1), 'body', e.target.pos, 'melee', true);
          game.events.emit('enemy:melee', e);
        }
      }
      return;
    }
    if (e.los && e.cd2 <= 0 && dist > c.chargeRange[0] && dist < c.chargeRange[1] && Math.abs(e.target.pos.y - e.pos.y) < 1.5) {
      halt(e, dt); faceTarget(e, dt);
      if (facing(e) < 0.3) { setMode(e, 'aim'); e.windT = c.aimTime; e.puffT = 0; e.laneAt = 1e3; }
      return;
    }
    if (inReach(e, c.reach) && (e.los || dist < 1.8)) {
      halt(e, dt); faceTarget(e, dt);
      if (e.cdT <= 0) e.windT = c.windup;
      return;
    }
    advance(e, dt);
  }

  return { step, collided };
}

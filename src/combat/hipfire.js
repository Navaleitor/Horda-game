// Disparo desde la cadera: sin apuntar, el gatillo dispara solo al enemigo más cercano que esté dentro
// de un círculo centrado en la mira. Reglas: docs/modulos/2-combate/2.1-disparo.md. Cifras: config.hipfire
// y weapons.<arma>.hip { range, near, far }.
//
// El círculo se mide en pantalla (fracción de su altura), desde la cámara. entity.hip lo leen weapons.js
// (hacia dónde sale la bala), player (hacia dónde gira el torso) y el HUD (evento weapon:hipTarget).

import * as THREE from 'three';
import { canDamage } from './damage.js';

const _p = new THREE.Vector3();
const _d = new THREE.Vector3();
const losOpts = { ignore: null, entities: false };
const shieldOpts = { ignore: null, ignoreTeam: null, entities: true };
const payload = { who: null, target: null };

export function createHipState() {
  return { target: null, point: new THREE.Vector3(), dist: 0, yaw: 0, pitch: 0, dir: new THREE.Vector3(), ray: { origin: new THREE.Vector3(), dir: new THREE.Vector3() } };
}

function boxCenter(e, part, out) {
  for (const h of e.hitboxes) if (h.part === part) return out.addVectors(h.min, h.max).multiplyScalar(0.5);
  return null;
}

/** ¿Cae el punto dentro del círculo de pantalla y por delante del jugador? */
function insideCircle(point, eye, fwd, k, from) {
  if (_d.subVectors(point, from).dot(fwd) < 0.2) return false;
  _d.subVectors(point, eye);
  const z = _d.dot(fwd);
  if (z <= 0.1) return false;
  return Math.sqrt(Math.max(0, _d.lengthSq() - z * z)) / z <= k;
}

function visible(physics, from, to) {
  if (!physics) return true;
  _d.subVectors(to, from);
  const len = _d.length();
  if (len < 1e-3) return true;
  const h = physics.raycast(from, _d.multiplyScalar(1 / len), len, losOpts);
  return !h || h.distance >= len - 0.05;
}

/** Punto visible del torso (o de la cabeza, si el torso está tapado) dentro del círculo. */
function aimPoint(e, eye, fwd, k, muzzle, physics, out) {
  for (const part of ['body', 'head']) {
    if (boxCenter(e, part, out) && insideCircle(out, eye, fwd, k, muzzle) && visible(physics, muzzle, out)) return true;
  }
  return false;
}

/** ¿Pararía la bala un escudo (el suyo o el de otro que esté delante)? */
function shielded(physics, from, to) {
  _d.subVectors(to, from);
  const len = _d.length();
  if (len < 1e-3) return false;
  const h = physics.raycast(from, _d.multiplyScalar(1 / len), len, shieldOpts);
  return !!(h && h.entity && h.entity.kind === 'shield');
}

/** Elige objetivo cada paso. `aim`: rayo de la mira { origin, dir, eye? }; `muzzle`: boca del cañón. */
export function updateHipTarget(game, entity, weaponCfg, aim, muzzle, physics) {
  const H = game.config.hipfire, hip = entity.hip, prev = hip.target;
  let best = null, bestScore = Infinity, bestBlocked = false;
  if (aim && weaponCfg.hip && !entity.intent.aim && !entity.controlLock) {
    const eye = aim.eye || aim.origin;
    const k = H.circleRadius * 2 * Math.tan(game.config.camera.fov * Math.PI / 360);
    losOpts.ignore = shieldOpts.ignore = entity;
    shieldOpts.ignoreTeam = entity.team || null;
    // Un escudo solo cuenta si para la bala: el francotirador lo atraviesa.
    const checkShields = !!physics && !weaponCfg.pierce && game.entities.some((e) => e.guard && e.guard.alive);
    for (const e of game.entities) {
      if (!e.hitboxes || !e.pos || !canDamage(entity, e)) continue;
      const d = Math.hypot(e.pos.x - entity.pos.x, e.pos.z - entity.pos.z);
      // El objetivo actual tiene ventaja: evita saltar entre dos enemigos a la misma distancia.
      const score = d - (e === prev ? H.stickiness : 0);
      if (d > weaponCfg.hip.range || (score >= bestScore && !bestBlocked)) continue;
      if (!aimPoint(e, eye, aim.dir, k, muzzle, physics, _p)) continue;
      // Primero, los que la bala puede alcanzar; tras un escudo, solo si no hay otro.
      const blocked = checkShields && shielded(physics, muzzle, _p);
      if (best && (blocked !== bestBlocked ? blocked : score >= bestScore)) continue;
      best = e; bestScore = score; bestBlocked = blocked;
      hip.point.copy(_p); hip.dist = d;
    }
  }
  hip.target = best;
  if (best) {
    hip.ray.origin.copy(muzzle);
    hip.ray.dir.subVectors(hip.point, muzzle).normalize();
    hip.yaw = Math.atan2(-hip.ray.dir.x, -hip.ray.dir.z);
    hip.pitch = Math.asin(Math.max(-1, Math.min(1, hip.ray.dir.y)));
  }
  if (best !== prev) {
    payload.who = entity; payload.target = best;
    game.events.emit('weapon:hipTarget', payload);
  }
  return best;
}

/** Semiángulo desde la cadera: crece con la distancia hasta el alcance del arma. */
export function hipSpread(weaponCfg, dist) {
  const h = weaponCfg.hip;
  return h.near + (h.far - h.near) * Math.min(1, dist / h.range);
}

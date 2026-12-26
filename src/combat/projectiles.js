// Proyectiles (cohetes, granadas, cañón de jefes), explosiones y hitscan genérico para IA y torretas.
// Dueño: gameplay-programmer + physics-engineer. Cifras: config.grenades y las del emisor.
//
// Fuente de daño = entidad; con team 'neutral' la explosión daña a todos (barriles, Explosivos abatidos).

import * as THREE from 'three';
import { canDamage, dealDamage } from './damage.js';
import { computeMuzzle, getAimRay } from './weapons.js';
import { createGrenadeArc } from './grenadeArc.js';

const MAX = 48;
const _d = new THREE.Vector3();
const _n = new THREE.Vector3();
const _c = new THREE.Vector3();
const _o = new THREE.Vector3();
const _end = new THREE.Vector3();
const _u = new THREE.Vector3();
const _v = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const RIGHT = new THREE.Vector3(1, 0, 0);

export function createProjectiles(game) {
  const G = game.config.grenades;
  const opts = { ignore: null, ignoreTeam: null, entities: true };
  const list = [];
  const pool = [];
  const fx = { type: null, pos: null, dir: null, end: null, color: undefined, decal: true, size: 1 };
  const boom = { pos: new THREE.Vector3(), radius: 0, source: null };
  const grenadePayload = { who: null, count: 0 };

  const geo = new THREE.SphereGeometry(1, 10, 8);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.name = 'projectiles';
  mesh.frustumCulled = false;
  mesh.count = 0;
  const _m = new THREE.Matrix4();
  const _col = new THREE.Color();
  for (let i = 0; i < MAX; i++) mesh.setColorAt(i, _col);
  game.scene.add(mesh);

  const physics = () => game.service('physics');

  function emitFx(type, pos, dir, end, color, decal = true, size = 1) {
    fx.type = type; fx.pos = pos; fx.dir = dir; fx.end = end; fx.color = color; fx.decal = decal; fx.size = size;
    game.events.emit('fx:spawn', fx);
  }

  /**
   * Lanza un proyectil. desc = { pos, vel, gravity?, radius, damage, source, fuse?, bounce?, life?, color?, size?, trail?, fortMult? }
   */
  function launch(desc) {
    if (list.length >= MAX) return null;
    const p = pool.pop() || { pos: new THREE.Vector3(), prev: new THREE.Vector3(), vel: new THREE.Vector3() };
    p.pos.copy(desc.pos); p.prev.copy(desc.pos); p.vel.copy(desc.vel);
    p.gravity = desc.gravity || 0;
    p.radius = desc.radius; p.damage = desc.damage;
    p.source = desc.source; p.team = desc.source ? desc.source.team : null;
    p.fuse = desc.fuse || 0; p.bounce = desc.bounce || 0;
    p.life = desc.life || 6; p.t = 0;
    p.color = desc.color == null ? 0xffa040 : desc.color;
    p.size = desc.size || 0.12;
    p.trail = !!desc.trail; p.trailT = 0;
    p.fortMult = desc.fortMult || 1;
    list.push(p);
    return p;
  }

  /** Cohete del lanzacohetes del jugador. */
  function launchWeapon(entity, c, muzzle, dir, mult) {
    const P = c.projectile;
    launch({
      pos: muzzle, vel: _u.copy(dir).multiplyScalar(P.speed), gravity: P.gravity, radius: P.radius,
      damage: c.damage * mult, source: entity, life: P.life, color: 0xffb060, size: 0.14, trail: true,
    });
  }

  function centerOf(e, out) { return out.set(e.pos.x, e.pos.y + (e.height || 1) * 0.5, e.pos.z); }

  /** Daño en área con caída lineal (35 % en el borde) y línea de visión contra el escenario. */
  function explode(pos, radius, damage, source, { fortMult = 1, color, silent = false, teamMult = null } = {}) {
    boom.pos.copy(pos); boom.radius = radius; boom.source = source;
    if (!silent) {
      emitFx('explosion', boom.pos, null, null, color, true, radius);
      game.events.emit('combat:explosion', boom);
    }
    const ents = game.entities;
    const ph = physics();
    _o.copy(pos); _o.y += 0.25;
    for (let i = ents.length - 1; i >= 0; i--) {
      const e = ents[i];
      if (!e || e.kind === 'target' || !canDamage(source, e)) continue;
      centerOf(e, _c);
      const half = (e.height || 1) * 0.5;
      const dy = Math.max(0, Math.abs(_c.y - pos.y) - half);
      const d = Math.max(0, Math.hypot(_c.x - pos.x, _c.z - pos.z, dy) - (e.radius || 0.4));
      if (d > radius || !ph.lineOfSight(_o, _c)) continue;
      const k = 1 - 0.65 * (d / radius);
      dealDamage(game, source, e, damage * k * (e.kind === 'fort' ? fortMult : 1) * (teamMult ? teamMult[e.team] || 0 : 1), 'body', _c, 'explosion', false);
    }
  }

  /**
   * Disparo instantáneo desde `origin` (centinelas, torretas, robots). Emite trazadora e impacto.
   * @returns {null | { entity, part, killed, point }}  (objeto reutilizado)
   */
  const hsOut = { entity: null, part: null, killed: false, point: new THREE.Vector3() };
  function hitscan(source, origin, dir, range, damage, spread, color, fortMult = 1) {
    _d.copy(dir).normalize();
    if (spread > 0) {
      const r = Math.tan(spread * Math.sqrt(game.rng.next()));
      const th = game.rng.next() * Math.PI * 2;
      _u.crossVectors(_d, Math.abs(_d.y) < 0.99 ? UP : RIGHT).normalize();
      _v.crossVectors(_d, _u);
      _d.addScaledVector(_u, r * Math.cos(th)).addScaledVector(_v, r * Math.sin(th)).normalize();
    }
    opts.ignore = source; opts.ignoreTeam = source.team;
    const h = physics().raycast(origin, _d, range, opts);
    if (h) _end.copy(h.point); else _end.copy(origin).addScaledVector(_d, range);
    const ent = h ? h.entity : null;
    const part = h ? h.part : null;
    if (h) _n.copy(h.normal);
    emitFx('tracer', origin, _d, _end, color);
    if (h) emitFx('impact', _end, _n, null, undefined, !ent);
    hsOut.entity = ent; hsOut.part = part; hsOut.killed = false; hsOut.point.copy(_end);
    if (ent) {
      const res = dealDamage(game, source, ent, damage * (ent.kind === 'fort' ? fortMult : 1), part || 'body', hsOut.point, source.kind, false);
      hsOut.killed = !!(res && res.killed);
    }
    return h ? hsOut : null;
  }

  // ── Granada del jugador (LB) ────────────────────────────────────────────
  // Pulsar LB la prepara y soltarlo la lanza. Mantenerlo enseña la trayectoria; B la guarda.
  const arc = createGrenadeArc(game.scene, G);
  const ghost = { pos: new THREE.Vector3(), prev: new THREE.Vector3(), vel: new THREE.Vector3(), gravity: G.gravity, fuse: G.fuse, bounce: G.bounce, life: 6, t: 0, source: null, team: null };
  const DOWN = new THREE.Vector3(0, -1, 0);
  let aimCtx = null;

  /** Punto de salida y velocidad del lanzamiento: iguales para la granada real y para la trayectoria. */
  function throwFrom(e, ctx, pos, vel) {
    const aim = getAimRay(game, e, ctx.camera);
    computeMuzzle(game, e, aim.dir, pos);
    vel.copy(aim.dir).multiplyScalar(G.speed); vel.y += G.up;
  }

  function stepGrenade(e, dt, ctx) {
    const it = e.intent;
    const A = e.grenadeAim || (e.grenadeAim = { armed: false, t: 0, end: new THREE.Vector3() });
    if (e.grenadeCd > 0) e.grenadeCd -= dt;
    if (it.grenadePressed) { A.armed = true; A.t = 0; }
    if (!A.armed) return;
    if (it.grenadeCancel || !(it.grenadeHeld || it.grenadeReleased)) { A.armed = false; return; }
    A.t += dt;
    aimCtx = ctx;
    if (!it.grenadeReleased) return;
    A.armed = false;
    if (e.grenadeCd > 0 || !(e.grenades > 0)) return;
    e.grenades--;
    e.grenadeCd = G.cooldown;
    throwFrom(e, ctx, _o, _u);
    launch({
      pos: _o, vel: _u, gravity: G.gravity, radius: G.radius, damage: G.damage * (e.damageMult || 1),
      source: e, fuse: G.fuse, bounce: G.bounce, life: ghost.life, color: 0xff7030, size: 0.09,
    });
    grenadePayload.who = e; grenadePayload.count = e.grenades;
    game.events.emit('grenade:thrown', grenadePayload);
  }

  /** Vuela una granada imaginaria con el mismo paso que la real y dibuja su recorrido. */
  function updateArc() {
    const e = game.player, A = e && e.grenadeAim;
    if (!A || !A.armed || !e.alive || A.t < G.preview.delay || !(e.grenades > 0) || e.grenadeCd > 0) { arc.hide(); return; }
    const ph = physics(), dt = game.config.core.fixedDt, p = ghost;
    throwFrom(e, aimCtx, p.pos, p.vel);
    p.t = 0; p.source = e; p.team = e.team;
    arc.begin(p.pos, game.camera.position);
    let done = false;
    while (!done) { done = advance(p, dt, ph); arc.step(p.pos); }
    A.end.copy(p.pos);
    _c.copy(p.pos); _c.y += 0.1;
    opts.entities = false; opts.ignore = null; opts.ignoreTeam = null;
    const h = ph.raycast(_c, DOWN, 40, opts);
    opts.entities = true;
    arc.end(A.end, h ? h.point.y : p.pos.y);
  }

  function remove(i) { pool.push(list[i]); list[i] = list[list.length - 1]; list.pop(); }

  /** Un paso de vuelo con rebotes. Devuelve true si explota en este paso. */
  function advance(p, dt, ph) {
    p.t += dt;
    p.prev.copy(p.pos);
    p.vel.y -= p.gravity * dt;
    if (p.t >= p.life || (p.fuse > 0 && p.t >= p.fuse)) return true;
    const step = p.vel.length() * dt;
    if (step <= 1e-6) return false;
    _d.copy(p.vel).normalize();
    opts.ignore = p.source; opts.ignoreTeam = p.team;
    const h = ph.raycast(p.pos, _d, step + 0.02, opts);
    if (!h) { p.pos.addScaledVector(p.vel, dt); return false; }
    if (p.bounce > 0 && !h.entity) {
      _n.copy(h.normal);
      p.pos.copy(h.point).addScaledVector(_n, 0.03);
      const vn = p.vel.dot(_n);
      p.vel.addScaledVector(_n, -vn * (1 + p.bounce));
      p.vel.multiplyScalar(0.7);
      return false;
    }
    p.pos.copy(h.point).addScaledVector(_d, -0.06);
    return true;
  }

  function fixedUpdate(dt) {
    const ph = physics();
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      const boomNow = advance(p, dt, ph);
      if (p.trail) {
        p.trailT -= dt;
        if (p.trailT <= 0) { p.trailT = 0.04; emitFx('puff', p.pos, null, null, p.color, false, 0.5); }
      }
      if (boomNow) {
        _end.copy(p.pos);
        const { radius, damage, source, fortMult } = p;
        remove(i);
        explode(_end, radius, damage, source, { fortMult });
      }
    }
  }

  function update(dt, alpha) {
    updateArc();
    const n = list.length;
    mesh.count = n;
    mesh.visible = n > 0;
    if (!n) return;
    for (let i = 0; i < n; i++) {
      const p = list[i];
      _c.lerpVectors(p.prev, p.pos, alpha);
      _m.makeScale(p.size, p.size, p.size).setPosition(_c);
      mesh.setMatrixAt(i, _m);
      mesh.setColorAt(i, _col.set(p.color));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }

  function clear() { arc.hide(); while (list.length) remove(list.length - 1); }

  return { launch, launchWeapon, explode, hitscan, stepGrenade, fixedUpdate, update, clear, arc };
}

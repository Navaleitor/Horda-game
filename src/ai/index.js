// Sistema 'ai': robots enemigos (objetivos, movimiento, cobertura, ataques y jefes). Dueño: ai-engineer.
// Servicio 'enemies': spawn, count, clear, setScale, list, nav. Cifras en config.enemies. GDD §8–9.
//
// No importa otros sistemas: usa los servicios physics, level, combat y (si existe) forts, y eventos.
// Las entidades enemigas NO llevan `intent` (combat las ignora como tiradores): disparan con combat.hitscan.

import * as THREE from 'three';
import { createNavGrid } from './navGrid.js';
import { createEnemyRender } from './enemyRender.js';
import { createShield, placeShield } from './shield.js';
import { createMole } from './mole.js';
import { createRam } from './ram.js';
import { createDrone, placeDrone } from './drone.js';
import { createSoldier, stepGait } from './soldier.js';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _delta = new THREE.Vector3();
const _muzzle = new THREE.Vector3();
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const NEUTRAL = { kind: 'neutral', team: 'neutral' };
const RES = [Object.freeze({ killed: false }), Object.freeze({ killed: true })];

export default function create() {
  let game = null, cfg = null, physics = null, combat = null, render = null, nav = null;
  let level = null, mole = null, ram = null, drone = null, soldier = null;
  const list = [];
  const booms = [];           // explosiones pendientes (Explosivos abatidos), fuera de la cadena de daño
  const offs = [];
  const scale = { hp: 1, damage: 1, speed: 1, bossHp: 1, bossDamage: 1 };
  const dmgOf = (e) => scale.damage * (e.cfg.boss ? scale.bossDamage : 1);
  const coverSpots = [];
  let nextId = 1;
  let lane = 0, laneLeft = 0;   // ruta del grupo que está entrando y cuántos quedan por asignarle
  let turns = 3, shooters = 0;   // turnos de ataque: máximo y ocupados en este paso
  let hunt = false;           // quedan los últimos de la oleada: los Tiradores van a por el jugador
  const fx = { type: null, pos: null, dir: null, end: null, color: undefined, decal: true, size: 1 };
  const muzzleColor = 0xff6040;

  const rnd = () => game.rng.next();
  const range = (r) => r[0] + (r[1] - r[0]) * rnd();
  function emitFx(type, pos, dir, color, size = 1) {
    fx.type = type; fx.pos = pos; fx.dir = dir; fx.end = null; fx.color = color; fx.size = size; fx.decal = false;
    game.events.emit('fx:spawn', fx);
  }

  /** Ruta para el que entra: grupos pequeños seguidos comparten la suya. */
  function pickLane(c) {
    if (c.sway === 0) return 0;
    // Los que flanquean nunca van por la ruta corta
    if (c.flank && nav.lanes > 1) return 1 + Math.floor(rnd() * (nav.lanes - 1));
    if (laneLeft-- > 0) return lane;
    const L = cfg.lanes;
    let r = rnd();
    lane = 0;
    while (lane < nav.lanes - 1 && (r -= L.weights[lane]) > 0) lane++;
    laneLeft = Math.round(range(L.group)) - 1;
    return lane;
  }

  // ── Alta y baja ─────────────────────────────────────────────────────────
  function spawn(type, pos, opts = {}) {
    const c = cfg.types[type];
    const hp = c.hp * scale.hp * (c.boss ? scale.bossHp : 1);
    const e = {
      id: `enemy-${nextId++}`, kind: 'enemy', team: 'enemy', type, cfg: c, name: c.name, boss: !!c.boss,
      pos: new THREE.Vector3(pos[0], pos[1], pos[2]), prevPos: new THREE.Vector3(pos[0], pos[1], pos[2]),
      vel: new THREE.Vector3(), yaw: opts.yaw || 0, prevYaw: opts.yaw || 0,
      hp, maxHp: hp, alive: true, radius: c.radius, height: c.height, grounded: true,
      cap: null,
      hitboxes: [
        { part: 'head', min: new THREE.Vector3(), max: new THREE.Vector3() },
        { part: 'body', min: new THREE.Vector3(), max: new THREE.Vector3() },
      ],
      // IA
      target: null, retargetT: rnd() * cfg.retarget, losT: rnd() * cfg.losInterval, los: false, noLosT: 0,
      mode: 'advance', modeT: 0, prefer: c.prefer ? range(c.prefer) : 0, cover: null,
      cdT: 0.5 + rnd(), windT: 0, burst: 0, shotT: 0, cd2: 2 + rnd() * 2, cd3: 6 + rnd() * 3, strafe: rnd() < 0.5 ? -1 : 1,
      wayT: 0, wayX: pos[0], wayZ: pos[2], hasWay: false, stuckT: 0, stuckX: pos[0], stuckZ: pos[2], stuckN: 0,
      lane: opts.lane === undefined ? pickLane(c) : opts.lane, sway: range(cfg.sway.amp) * (c.sway === undefined ? 1 : c.sway), swayW: (Math.PI * 2) / range(cfg.sway.period), swayP: rnd() * 6.3,
      turnT: 0, gait: rnd(), gaitK: 0, legYaw: 0, lowK: 0, kickT: 0, peek: false, peekT: 0, peeks: 0, blind: 0, fired: false, lastSpot: null, thinkT: undefined, strafeT: 0,
      pace: 1, paceT: 0, dodgeT: 0, dodgeCd: 0, dodgeDir: 1, boundT: range(cfg.bound.every),
      fixed: !!opts.fixed, hurtBy: null, hurtT: 0,
      // Estados
      slowT: 0, slowK: 0, frozenT: 0, freezeCd: 0, stunT: 0, burnT: 0, burnDps: 0, burnSrc: null, shielded: type === 'matriarca',
      // Presentación
      animPhase: rnd() * 6, moveK: 0, aimK: 0, aimPitch: 0, attackT: 0, low: false, deadT: 0, bornT: 0, flash: 0, fallDir: 1,
      laserOn: false, laserFrom: new THREE.Vector3(), laserTo: new THREE.Vector3(), lock: new THREE.Vector3(), locked: false,
      applyDamage: null, buried: false, digK: type === 'mole' ? 1 : 0, openT: 0, puffT: 0, hits: [],
    };
    e.cap = { pos: e.pos, radius: Math.min(0.5, c.radius), height: Math.min(2.4, c.height) };
    e.takeDamage = e.applyDamage = (amount, info) => takeDamage(e, amount, info);
    if (c.shield) {
      e.guard = createShield(e); e.guardK = 1; e.legDmg = 0;
      e.hitboxes.push({ part: 'legs', min: new THREE.Vector3(), max: new THREE.Vector3() });
    }
    if (c.core) e.hitboxes.push({ part: 'body', min: new THREE.Vector3(), max: new THREE.Vector3() });
    if (type === 'mole') mole.init(e);
    updateHitboxes(e);
    list.push(e);
    game.addEntity(e);
    physics.addEntity(e);
    if (e.guard) physics.addEntity(e.guard);
    _a.copy(e.pos); _a.y += 1;
    emitFx('spawn', _a, null, c.boss ? 0xff3010 : 0xff8040, c.boss ? 3 : 1);
    return e;
  }

  function takeDamage(e, amount, info) {
    if (!e.alive) return RES[0];
    const c = e.cfg;
    if (c.flying && info.weaponId === 'barrier') return RES[0];   // pasa por encima
    let dmg = amount;
    if (e.openT > 0) dmg *= c.openMult;                    // Ariete estampado: núcleo al aire, sin blindaje
    else if (c.armor && info.part !== 'head') dmg *= 1 - c.armor;
    if (e.shielded) dmg *= c.shieldFactor;
    if (c.weakBack && info.source && info.source.pos) {
      // Disparo por la espalda = punto débil
      const dx = info.source.pos.x - e.pos.x, dz = info.source.pos.z - e.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      if ((dx * Math.sin(e.yaw) + dz * Math.cos(e.yaw)) / d > 0.45) dmg *= c.weakBack;
    }
    e.hp -= dmg;
    e.flash = 0.08;
    if (info.source && info.source.pos && info.source.team === 'player') {
      e.hurtBy = info.source; e.hurtT = 2; e.wasHit = true;
      if (c.dodge && e.dodgeCd <= 0 && !e.low) { e.dodgeT = cfg.dodge.time; e.dodgeCd = range(cfg.dodge.cooldown); e.dodgeDir = rnd() < 0.5 ? -1 : 1; e.swayP += 2; }
    }
    if (e.guard) {
      // Bajan el escudo: las explosiones y castigarle las piernas (la patada ya aturde).
      if (info.weaponId === 'explosion') e.stunT = Math.max(e.stunT, c.blastOpen);
      else if (info.part === 'legs' && e.stunT <= 0 && (e.legDmg += dmg) >= e.maxHp * c.legBreak) { e.legDmg = 0; e.stunT = c.stagger; }
    } else if (!c.boss && dmg > e.maxHp * cfg.flinchFraction) e.stunT = Math.max(e.stunT, cfg.flinchTime);
    if (e.hp > 0) return RES[0];
    e.hp = 0;
    e.alive = false;
    e.stunT = 0; e.kickT = 0;                  // el cadáver no se tambalea
    e.deadT = 1e-3;
    e.laserOn = false;
    if (e.guard) e.guard.alive = false;
    releaseCover(e);
    if (info.source && info.source.pos) {
      const dx = info.source.pos.x - e.pos.x, dz = info.source.pos.z - e.pos.z;
      e.fallDir = dx * -Math.sin(e.yaw) + dz * -Math.cos(e.yaw) >= 0 ? 1 : -1;
    }
    if (e.type === 'exploder' && !e.spent) booms.push({ e, src: NEUTRAL });
    else if (c.boss) booms.push({ e, src: null });
    return RES[1];
  }

  function removeAt(i) {
    const e = list[i];
    list.splice(i, 1);
    releaseCover(e);
    game.removeEntity(e);
    physics.removeEntity(e);
    if (e.guard) physics.removeEntity(e.guard);
  }

  function updateHitboxes(e) {
    const { x, y, z } = e.pos;
    if (e.buried) { for (const b of e.hitboxes) { b.min.set(x, -99, z); b.max.set(x, -99, z); } return; }
    if (e.cfg.flying) { placeDrone(e); return; }
    const c = e.cfg;
    const r = c.radius, h = !e.low ? c.height : c.human ? c.height - cfg.human.kneelDrop : c.height * 0.62;
    const hs = c.boss ? 0.42 : e.type === 'brute' ? 0.24 : 0.17;
    const fx_ = -Math.sin(e.yaw), fz = -Math.cos(e.yaw);
    const off = e.type === 'runner' ? 0.45 : e.type === 'brute' ? 0.36 : e.type === 'ariete' ? 0.7 : e.type === 'mole' ? 0.5 : e.type === 'coloso' ? 0.4 : 0;
    const head = e.hitboxes[0], body = e.hitboxes[1];
    const hy = e.type === 'runner' ? 1.2 : e.type === 'mole' ? 1.15 : h;   // cabeza adelantada y baja
    head.min.set(x + fx_ * off - hs, y + hy - hs * 2, z + fz * off - hs);
    head.max.set(x + fx_ * off + hs, y + hy, z + fz * off + hs);
    body.min.set(x - r, y + 0.05, z - r);
    body.max.set(x + r, y + h - hs * (e.type === 'runner' ? 1 : 1.7), z + r);
    if (c.core) {                                          // Ariete: el núcleo solo existe mientras está abierto
      const k = e.hitboxes[2], q = c.core, cx = x - fx_ * q.back, cz = z - fz * q.back, cy = e.openT > 0 ? y + q.y : -99;
      k.min.set(cx - q.r, cy - q.r, cz - q.r); k.max.set(cx + q.r, cy + q.r, cz + q.r);
    }
    if (e.guard) {
      const legs = e.hitboxes[2], lr = r * 0.75;
      // Más estrecho que el cuerpo: así ninguna esquina asoma por delante de la plancha al girar.
      body.min.set(x - lr, y + c.shield.gap, z - lr); body.max.x = x + lr; body.max.z = z + lr;
      legs.min.set(x - lr, y + 0.03, z - lr); legs.max.set(x + lr, y + c.shield.gap, z + lr);
      e.guard.alive = e.alive && e.stunT <= 0;
      if (e.guard.alive) placeShield(e, c.shield);
    }
  }

  // ── Objetivos (utilidad, GDD §9) ────────────────────────────────────────
  const forts = () => (game.hasService('forts') ? game.service('forts').list : null);

  function scoreOf(e, t) {
    const base = t.kind === 'player' ? e.cfg.targets.player : e.cfg.targets[t.type];
    if (!base || !t.alive) return 0;
    const d = Math.hypot(t.pos.x - e.pos.x, t.pos.z - e.pos.z);
    let w = 1;
    if (t.type === 'decoy') { const L = t.stats; w = d <= L.aggro * (t.tauntT > 0 ? 2 : 1) ? L.weight : 0.2; }
    if (t.type === 'turret' && t.rider) w = 1.5;
    let s = (base * w) / (1 + d / 10);
    if (e.hurtT > 0 && e.hurtBy === t) s *= 1.5;
    return s;
  }

  function retarget(e) {
    let best = null, bs = 0;
    const p = game.player;
    if (p && p.alive) { bs = scoreOf(e, p); best = p; }
    const fl = hunt && e.type === 'sniper' && best ? null : forts();
    if (fl) {
      for (let i = 0; i < fl.length; i++) {
        const f = fl[i];
        if (!f.alive) continue;
        // Las barreras solo interesan de cerca y en el mismo piso (están en el camino).
        if (f.type === 'barrier' && (Math.hypot(f.pos.x - e.pos.x, f.pos.z - e.pos.z) > 7 || Math.abs(f.pos.y - e.pos.y) > 2.6)) continue;
        let s = scoreOf(e, f);
        if (f === e.target) s *= cfg.hysteresis;
        if (s > bs) { bs = s; best = f; }
      }
    }
    if (best !== e.target) { e.target = best; e.los = false; e.hasWay = false; e.wayT = 0; }
  }

  function targetCenter(t, out) {
    const h = t.kind === 'player' && (t.crouched || (t.cover && t.cover.height === 'low' && !t.cover.peeking && !t.cover.aimingOver)) ? 1.1 : (t.height || 1.6);
    return out.set(t.pos.x, t.pos.y + h * 0.62, t.pos.z);
  }
  const eyeOf = (e, out) => out.set(e.pos.x, e.pos.y + (e.low ? 0.8 : e.cfg.boss ? e.cfg.height * 0.7 : cfg.muzzleY), e.pos.z);
  function muzzleOf(e, out) {
    const r = Math.min(e.cfg.radius, 0.45), s = e.cfg.boss ? 1.25 : 0.28, f = e.cfg.boss ? 1.6 : 0.75;
    const sx = Math.cos(e.yaw), sz = -Math.sin(e.yaw), fx_ = -Math.sin(e.yaw), fz = -Math.cos(e.yaw);
    return out.set(e.pos.x + sx * s + fx_ * (f + r * 0), e.pos.y + (e.cfg.boss ? e.cfg.height * 0.72 : cfg.muzzleY), e.pos.z + sz * s + fz * f);
  }

  // ── Movimiento ──────────────────────────────────────────────────────────
  function speedOf(e) {
    let s = e.cfg.speed * scale.speed;
    if (e.slowT > 0) s *= 1 - e.slowK;
    return s;
  }

  /** Avanza hacia (x, z) a velocidad `v` y gira el cuerpo si `face`. */
  function walk(e, x, z, v, dt, face = true) {
    let dx = x - e.pos.x, dz = z - e.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) { e.vel.x = e.vel.z = 0; return; }
    dx /= d; dz /= d;
    const k = Math.min(1, dt * 10);
    e.vel.x += (dx * v - e.vel.x) * k;
    e.vel.z += (dz * v - e.vel.z) * k;
    if (face) turn(e, Math.atan2(-dx, -dz), dt);
  }
  function halt(e, dt) { const k = Math.max(0, 1 - dt * 12); e.vel.x *= k; e.vel.z *= k; }
  function turn(e, yaw, dt) {
    const d = wrap(yaw - e.yaw), m = (e.cfg.boss ? 2.4 : e.cfg.turn || cfg.turnRate) * dt;
    e.yaw = wrap(e.yaw + Math.max(-m, Math.min(m, d)));
  }
  function faceTarget(e, dt) {
    const t = e.target;
    turn(e, Math.atan2(-(t.pos.x - e.pos.x), -(t.pos.z - e.pos.z)), dt);
  }

  /** Ángulo (rad) entre hacia dónde mira y su objetivo. */
  const facing = (e) => Math.abs(wrap(Math.atan2(-(e.target.pos.x - e.pos.x), -(e.target.pos.z - e.pos.z)) - e.yaw));

  const PLAYER_FIELDS = ['player', 'player1', 'player2', 'player3', 'player4', 'player5'];
  const laneGoal = PLAYER_FIELDS.map(() => new THREE.Vector3(1e6, 0, 0));
  /** Campo hacia el objetivo. Las rutas alternativas son para lejos: solo siguen al jugador a saltos de `lanes.follow` m. */
  function targetField(t, lane = 0) {
    if (t.kind !== 'player') return nav.field(t.id, t.pos.x, t.pos.z, t.pos.y);
    if (lane <= 0) return nav.field(PLAYER_FIELDS[0], t.pos.x, t.pos.z, t.pos.y);
    const g = laneGoal[lane];
    if (g.distanceTo(t.pos) > cfg.lanes.follow) g.copy(t.pos);
    return nav.field(PLAYER_FIELDS[lane], g.x, g.z, g.y, lane);
  }
  /** Recoloca en la celda más cercana desde la que SÍ hay camino al objetivo (hay islas: torre, tejados). */
  function relocate(e, x, z) {
    const n = nav.nearest(x, z, 24, targetField(e.target), e.pos.y);
    if (n >= 0) { const q = nav.center(n); e.pos.set(q.x, q.y, q.z); e.prevPos.copy(e.pos); }
  }

  /** Sigue el campo de flujo del objetivo. Devuelve la distancia de camino (m). */
  function advance(e, dt, mult = 1, face = true) {
    const t = e.target;
    e.wayT -= dt;
    if (e.wayT <= 0) {
      e.wayT = 0.12 + rnd() * 0.06;
      // Cerca deja su ruta por la corta; con margen, para no dudar entre las dos en el límite
      const far = Math.hypot(t.pos.x - e.pos.x, t.pos.z - e.pos.z);
      if (far < cfg.lanes.near) e.direct = true; else if (far > cfg.lanes.near + cfg.lanes.margin) e.direct = false;
      const f = targetField(t, e.direct ? 0 : e.lane);
      const n = f && nav.next(f, e.pos.x, e.pos.z, e.pos.y);
      if (n && n.ok) {
        e.wayX = n.x; e.wayZ = n.z; e.pathD = n.dist; e.hasWay = true;
        // Vaivén: apunta a un lado del camino, más cuanto más lejos del objetivo; nunca fuera de lo transitable
        const S = cfg.sway, k = Math.min(1, Math.max(0, (Math.hypot(t.pos.x - e.pos.x, t.pos.z - e.pos.z) - S.fade[0]) / (S.fade[1] - S.fade[0])));
        const o = e.stuckN ? 0 : e.sway * k * Math.sin(e.bornT * e.swayW + e.swayP);
        const dx = n.x - e.pos.x, dz = n.z - e.pos.z, d = Math.hypot(dx, dz);
        if (o && d > 0.3) {
          const ox = (-dz / d) * o, oz = (dx / d) * o;
          if (sameFloor(n.x + ox, n.z + oz, e.pos.y) && sameFloor(e.pos.x + dx * 0.5 + ox, e.pos.z + dz * 0.5 + oz, e.pos.y)) { e.wayX += ox; e.wayZ += oz; }
        }
      }
      else { e.wayX = t.pos.x; e.wayZ = t.pos.z; e.pathD = 99; }
      // De cerca y sin nada en medio, directo a él: el campo puede ir medio segundo por detrás
      const tx = t.pos.x - e.pos.x, tz = t.pos.z - e.pos.z;
      if (e.los && !e.stuckN && Math.hypot(tx, tz) < cfg.direct && Math.abs(t.pos.y - e.pos.y) < 0.5 && clearWalk(e, t.pos, 0)) { e.wayX = t.pos.x; e.wayZ = t.pos.z; }
    }
    if (e.dodgeT > 0) {                        // quiebro lateral al recibir un disparo
      const dx = e.wayX - e.pos.x, dz = e.wayZ - e.pos.z, d = Math.hypot(dx, dz) || 1, sx = (-dz / d) * e.dodgeDir, sz = (dx / d) * e.dodgeDir;
      if (sameFloor(e.pos.x + sx, e.pos.z + sz, e.pos.y)) { walk(e, e.pos.x + sx * 2 + dx / d, e.pos.z + sz * 2 + dz / d, speedOf(e) * cfg.dodge.speed, dt, false); return; }
      e.dodgeT = 0;
    }
    e.paceT -= dt;
    if (e.paceT <= 0) { e.paceT = range(cfg.pace.every); e.pace = e.sway ? range(cfg.pace.range) : 1; }
    walk(e, e.wayX, e.wayZ, speedOf(e) * mult * e.pace, dt, face);
    // Atascado: recolocar en la celda transitable más cercana tras varios intentos.
    e.stuckT += dt;
    if (e.stuckT > 1.6) {
      if (Math.hypot(e.pos.x - e.stuckX, e.pos.z - e.stuckZ) < 0.35 && e.slowT <= 0 && (e.pathD > 2 || !e.los)) {
        if (++e.stuckN > 2) {
          relocate(e, e.pos.x + (rnd() - 0.5) * 3, e.pos.z + (rnd() - 0.5) * 3);
          e.stuckN = 0;
        }
      } else e.stuckN = 0;
      e.stuckT = 0; e.stuckX = e.pos.x; e.stuckZ = e.pos.z;
    }
  }

  // ── Cobertura baja para los Raseros ─────────────────────────────────────
  function buildCoverSpots() {
    for (const c of level.data.coverEdges) {
      if (c.height !== 'low' || c.len < 1.2) continue;
      const x = (c.a[0] + c.b[0]) / 2 + c.normal[0] * 0.55, z = (c.a[1] + c.b[1]) / 2 + c.normal[1] * 0.55;
      const y = nav.heightAt(x, z, c.baseY);
      if (!(y === y) || Math.abs(y - c.baseY) > 0.4) continue;
      coverSpots.push({ x, y, z, nx: c.normal[0], nz: c.normal[1], px: x, pz: z, low: true, by: null });
    }
    // Coberturas altas: en cada esquina, escondido tras la pared y asomado por fuera
    for (const c of level.data.coverEdges) {
      if (c.height !== 'high' || c.len < 1) continue;
      const ux = (c.b[0] - c.a[0]) / c.len, uz = (c.b[1] - c.a[1]) / c.len;
      for (const [ex, ez, o] of [[c.a[0], c.a[1], 1], [c.b[0], c.b[1], -1]]) {
        if (o < 0 && c.len < 1.7) break;                    // pared estrecha: solo cabe uno escondido
        const bx = ex + c.normal[0] * 0.55, bz = ez + c.normal[1] * 0.55;
        const x = bx + ux * o * 0.45, z = bz + uz * o * 0.45, px = bx - ux * o * 0.55, pz = bz - uz * o * 0.55;
        const y = nav.heightAt(x, z, c.baseY), py = nav.heightAt(px, pz, c.baseY);
        if (!(Math.abs(y - c.baseY) <= 0.4) || !(Math.abs(py - y) <= 0.2)) continue;
        coverSpots.push({ x, y, z, nx: c.normal[0], nz: c.normal[1], px, pz, low: false, by: null });
      }
    }
  }
  function releaseCover(e) { if (e.cover) { e.cover.by = null; e.cover = null; } }
  /** ¿Transitable y a la misma altura? (walkableAt también vale para el piso de abajo: por el borde se caerían) */
  function sameFloor(x, z, y) { return Math.abs(nav.heightAt(x, z, y) - y) < 0.5; }
  /** ¿Se llega andando en línea recta, sin cajas ni bordes? Mira cada media celda; `end`: m finales que no cuentan (pegado a la cobertura). */
  function clearWalk(e, s, end = 0.6) {
    const dx = s.x - e.pos.x, dz = s.z - e.pos.z, d = Math.hypot(dx, dz);
    for (let k = 0.25, y = e.pos.y; k < d - end; k += 0.25) {
      const h = nav.heightAt(e.pos.x + dx * k / d, e.pos.z + dz * k / d, y);
      if (!(Math.abs(h - y) < 0.5)) return false;
      y = h;
    }
    return true;
  }
  /** Cobertura libre cercana que lo separe del objetivo. `gain`: metros que debe acercarlo. */
  function findCover(e, gain = 0) {
    const t = e.target, now = gain ? Math.hypot(t.pos.x - e.pos.x, t.pos.z - e.pos.z) : 0;
    let best = null, bd = gain ? cfg.coverSearch * 1.5 : cfg.coverSearch;
    for (const s of coverSpots) {
      if (s.by || !s.low) continue;
      const d = Math.hypot(s.x - e.pos.x, s.z - e.pos.z);
      if (d >= bd || Math.abs(s.y - e.pos.y) > 0.5) continue;
      const tx = t.pos.x - s.x, tz = t.pos.z - s.z, td = Math.hypot(tx, tz);
      if (td < 6 || td > (gain ? now - gain : 26) || (tx * s.nx + tz * s.nz) / td > -0.45) continue;   // la caja queda entre ambos
      if (!clearWalk(e, s)) continue;
      best = s; bd = d;
    }
    return best;
  }

  // ── Disparo ─────────────────────────────────────────────────────────────
  function shoot(e, damage, spread, rangeM, color = muzzleColor, fortMult = 1) {
    const t = e.target;
    muzzleOf(e, _muzzle);
    targetCenter(t, _b);
    _dir.subVectors(_b, _muzzle);
    e.aimPitch = Math.atan2(_dir.y, Math.hypot(_dir.x, _dir.z));
    // Objetivo en movimiento = más dispersión (premia moverse).
    const mv = t.move ? Math.min(1.6, (t.move.speed || 0) / 3.5) : 0;
    e.kickT = cfg.human.kickTime;
    emitFx('muzzle', _muzzle, null, color);
    combat.hitscan(e, _muzzle, _dir, rangeM, damage * scale.damage, spread * (1 + mv), color, fortMult);
    game.events.emit('enemy:fired', e);
  }

  const inReach = (e, reach) => {
    const t = e.target;
    return Math.hypot(t.pos.x - e.pos.x, t.pos.z - e.pos.z) - (t.radius || 0.4) <= reach
      && Math.abs(t.pos.y - e.pos.y) <= cfg.elevatedReach;
  };

  function setMode(e, m, t = 0) { e.mode = m; e.modeT = t; }

  /** Ráfagas con pausa. Devuelve true mientras apunta o dispara. */
  function stepBurst(e, dt) {
    const c = e.cfg;
    e.turnT = 0.25;                            // conserva su turno mientras siga apuntando o disparando
    if (e.burst > 0) {
      e.aimK = Math.min(1, e.aimK + dt * 6);
      e.windT -= dt;
      if (e.windT > 0) return true;
      e.shotT -= dt;
      if (e.shotT <= 0) {
        e.shotT += 1 / c.fireRate;
        shoot(e, c.damage, c.spread, c.range);
        if (--e.burst === 0) e.cdT = range(c.pause);
      }
      return true;
    }
    e.cdT -= dt;
    if (e.cdT <= 0) {
      if (e.target.kind === 'player' && !c.boss) { if (shooters >= turns) { e.cdT = range(cfg.turns.wait); return false; } shooters++; }
      e.burst = c.burst; e.windT = c.windup; e.shotT = 0; return true; }
    return false;
  }

  // ── Comportamientos ─────────────────────────────────────────────────────
  const behaviors = {
    mole(e, dt, dist) { mole.step(e, dt, dist); },
    drone(e, dt, dist) { drone(e, dt, dist); },
    soldier(e, dt, dist) { soldier(e, dt, dist); },
    ariete(e, dt, dist) { ram.step(e, dt, dist); },

    ranged(e, dt, dist) {
      const c = e.cfg;
      e.modeT -= dt;
      if (e.mode === 'advance') {
        e.low = false;
        if (e.los && dist <= e.prefer) {
          const s = c.useCover && e.target.kind === 'player' ? findCover(e) : null;
          if (s) { s.by = e; e.cover = s; setMode(e, 'toCover', 3.5); }
          else setMode(e, 'fight', 3 + rnd() * 4);
          return;
        }
        // De lejos avanza a saltos entre coberturas
        e.boundT -= dt;
        if (e.boundT <= 0) {
          e.boundT = range(cfg.bound.every);
          const s = c.useCover && e.los && e.target.kind === 'player' && dist < cfg.bound.maxDist ? findCover(e, cfg.bound.gain) : null;
          if (s) { s.by = e; e.cover = s; e.bounding = true; setMode(e, 'toCover', 4); return; }
        }
        if (e.los && dist < e.prefer * 1.5 && stepBurst(e, dt)) { halt(e, dt); faceTarget(e, dt); return; }
        advance(e, dt);
        return;
      }
      if (e.mode === 'toCover') {
        walk(e, e.cover.x, e.cover.z, speedOf(e) * 1.25, dt);
        if (Math.hypot(e.cover.x - e.pos.x, e.cover.z - e.pos.z) < 0.3) { setMode(e, 'fight', e.bounding ? range(cfg.bound.hold) : 6 + rnd() * 5); }
        else if (e.modeT <= 0) { releaseCover(e); e.bounding = false; setMode(e, 'fight', 3); }
        return;
      }
      // fight
      faceTarget(e, dt);
      const firing = e.los && stepBurst(e, dt);   // sin tiro no gasta un turno
      e.low = !!e.cover && !firing;
      if (!e.cover) {
        // Desplazamiento lateral corto entre ráfagas
        const sx = Math.cos(e.yaw) * e.strafe, sz = -Math.sin(e.yaw) * e.strafe;
        if (sameFloor(e.pos.x + sx, e.pos.z + sz, e.pos.y)) walk(e, e.pos.x + sx * 2, e.pos.z + sz * 2, speedOf(e) * (firing ? cfg.strafeFire : 0.55), dt, false);
        else { e.strafe = -e.strafe; halt(e, dt); }
      } else halt(e, dt);
      e.noLosT = e.los ? 0 : e.noLosT + dt;
      if (e.modeT <= 0 || e.noLosT > 1.2 || dist > Math.max(e.prefer * 1.8, e.cover ? cfg.bound.maxDist : 0) || (e.cover && dist < 4)) {
        releaseCover(e); e.low = false; e.noLosT = 0; e.strafe = rnd() < 0.5 ? -1 : 1;
        // Presiona: cada vez pelea más cerca
        if (!e.bounding) e.prefer = Math.max(5, e.prefer * 0.75);
        e.bounding = false;
        setMode(e, 'advance');
      }
    },

    melee(e, dt) {
      const c = e.cfg;
      e.cdT -= dt;
      if (e.windT > 0) {
        halt(e, dt); faceTarget(e, dt);
        e.windT -= dt;
        e.attackT = Math.max(0.01, e.windT / c.windup);
        if (e.windT <= 0) {
          e.attackT = 0;
          e.cdT = c.attackCd;
          if (inReach(e, c.reach + 0.35)) {
            combat.damage(e, e.target, c.damage * scale.damage * (e.target.kind === 'fort' ? c.fortMult || 1 : 1), 'body', targetCenter(e.target, _b), 'melee', true);
            game.events.emit('enemy:melee', e);
          }
        }
        return;
      }
      if (inReach(e, c.reach)) {
        halt(e, dt); faceTarget(e, dt);
        if (e.cdT <= 0) e.windT = c.windup;
        return;
      }
      advance(e, dt);
    },

    brute(e, dt, dist) {
      const c = e.cfg;
      e.cd2 -= dt;
      if (e.windT <= 0 && e.cd2 <= 0 && e.los && dist < c.shotRange && dist > c.reach + 1) {
        e.cd2 = c.shotCd;
        faceTarget(e, 1);
        for (let i = 0; i < c.pellets; i++) shoot(e, c.shotDamage, c.shotSpread, c.shotRange + 6, 0x80ff80, c.fortMult);
      }
      behaviors.melee(e, dt);
    },

    /** Escudero: avanza dando la cara, dispara por el lado del escudo y empuja de cerca. */
    shield(e, dt, dist) {
      const c = e.cfg;
      e.cd2 -= dt;
      if (e.windT > 0 && e.bashing) {
        halt(e, dt); faceTarget(e, dt);
        e.windT -= dt; e.attackT = Math.max(0.01, e.windT / c.bashWindup);
        if (e.windT <= 0) {
          e.attackT = 0; e.bashing = false; e.cd2 = c.attackCd;
          if (inReach(e, c.reach + 0.3) && facing(e) < 0.8) {
            combat.damage(e, e.target, c.bash * scale.damage * (e.target.kind === 'fort' ? c.fortMult : 1), 'body', targetCenter(e.target, _b), 'melee', true);
            game.events.emit('enemy:melee', e);
          }
        }
        return;
      }
      if (inReach(e, c.reach)) {
        halt(e, dt); faceTarget(e, dt);
        if (e.cd2 <= 0 && facing(e) < 0.6) { e.windT = c.bashWindup; e.bashing = true; e.burst = 0; }
        return;
      }
      if (e.los) faceTarget(e, dt);
      const firing = e.los && facing(e) < 0.35 && dist < e.prefer * 1.6 && stepBurst(e, dt);
      if (!firing) e.aimK = Math.max(0, e.aimK - dt * 3);
      if (firing) halt(e, dt);
      else advance(e, dt, 1, !e.los);          // nunca se planta: sigue empujando hasta el cuerpo a cuerpo
    },

    exploder(e, dt) {
      const c = e.cfg;
      if (e.windT > 0) {
        halt(e, dt);
        e.windT -= dt;
        if (e.windT <= 0) detonate(e);
        return;
      }
      if (inReach(e, c.reach)) { e.windT = c.windup; return; }
      advance(e, dt);
    },

    sniper(e, dt, dist) {
      const c = e.cfg;
      // Apostado sin ver a nadie: abandona el puesto (si no, la oleada no acabaría nunca).
      e.noLosT = e.los ? 0 : e.noLosT + dt;
      e.postT = (e.postT || 0) + dt;
      if (e.fixed && (hunt || e.noLosT > c.postTime || e.postT > c.postMax)) {
        e.fixed = false;
        const f = targetField(e.target);
        if (!f || !nav.reaches(f, e.pos.x, e.pos.z, e.pos.y) || Math.abs(nav.heightAt(e.pos.x, e.pos.z, e.pos.y) - e.pos.y) > 1) relocate(e, e.pos.x, e.pos.z + 3);
      }
      if (!e.fixed && !e.laserOn) {
        if (!e.los || dist > (hunt ? Math.min(e.prefer, c.huntRange) : e.prefer)) { e.aimK = 0; e.moveT = 0; advance(e, dt); return; }
        if (e.moveT > 0) {                     // cambia de sitio tras disparar
          e.moveT -= dt; e.cdT -= dt;
          const sx = Math.cos(e.yaw) * e.strafe, sz = -Math.sin(e.yaw) * e.strafe;
          faceTarget(e, dt);
          if (nav.walkableAt(e.pos.x + sx, e.pos.z + sz, e.pos.y)) walk(e, e.pos.x + sx * 2, e.pos.z + sz * 2, speedOf(e), dt, false);
          else { e.strafe = -e.strafe; halt(e, dt); }
          return;
        }
      }
      halt(e, dt); faceTarget(e, dt);
      e.aimK = Math.min(1, e.aimK + dt * 4);
      e.cdT -= dt;
      if (e.cdT > 0 || (!e.los && !e.laserOn)) { e.laserOn = false; e.windT = 0; return; }
      if (!e.laserOn) { e.laserOn = true; e.windT = c.aimTime; e.locked = false; }
      e.windT -= dt;
      muzzleOf(e, e.laserFrom);
      // El láser sigue al objetivo y se fija justo antes de disparar: correr de lado en ese instante lo esquiva.
      if (e.windT > c.lockTime) targetCenter(e.target, e.lock);
      _dir.subVectors(e.lock, e.laserFrom).normalize();
      e.aimPitch = Math.asin(Math.max(-1, Math.min(1, _dir.y)));
      const h = physics.raycast(e.laserFrom, _dir, c.range, null);
      e.laserTo.copy(e.laserFrom).addScaledVector(_dir, h ? h.distance : c.range);
      if (e.windT <= 0) {
        e.laserOn = false;
        e.cdT = range(c.pause);
        e.moveT = range(c.reposition); e.strafe = rnd() < 0.5 ? -1 : 1;
        e.prefer = Math.max(c.minRange, e.prefer * c.closeIn);
        emitFx('muzzle', e.laserFrom, null, 0xff40ff);
        combat.hitscan(e, e.laserFrom, _dir, c.range, c.damage * scale.damage, c.spread, 0xff40ff);
        game.events.emit('enemy:fired', e);
      }
    },

    coloso(e, dt, dist) {
      const c = e.cfg;
      e.cdT -= dt; e.cd2 -= dt;
      if (e.windT > 0) {                       // pisotón
        halt(e, dt);
        e.windT -= dt;
        e.attackT = Math.max(0.01, e.windT / c.windup);
        if (e.windT <= 0) {
          e.attackT = 0; e.cdT = c.attackCd;
          _a.copy(e.pos); _a.y += 0.3;
          combat.explode(_a, c.blast, c.damage * dmgOf(e), e, { fortMult: c.fortMult, color: 0xffb070 });
        }
        return;
      }
      if (inReach(e, c.reach) && (e.los || dist < 1.8)) {   // sin muro de por medio
        halt(e, dt); faceTarget(e, dt);
        if (e.cdT <= 0) e.windT = c.windup;
        return;
      }
      e.aimK = Math.max(0, e.aimK - dt);
      if (e.los && e.cd2 <= 0 && dist < c.cannonRange) {
        faceTarget(e, dt * 1.5);
        halt(e, dt);
        e.aimK = Math.min(1, e.aimK + dt * 4);
        const d = Math.abs(wrap(Math.atan2(-(e.target.pos.x - e.pos.x), -(e.target.pos.z - e.pos.z)) - e.yaw));
        if (e.aimK >= 1 && d < 0.2) {
          e.cd2 = c.cannonCd;
          lob(e, c.cannonSpeed, c.cannonRadius, c.cannonDamage, 0xff7020, 0.28, c.fortMult);
        }
        return;
      }
      advance(e, dt);
    },

    matriarca(e, dt, dist) {
      const c = e.cfg;
      e.cd2 -= dt; e.cd3 -= dt;
      if (e.windT > 0) {                       // invocando: sin escudo
        halt(e, dt); faceTarget(e, dt);
        e.windT -= dt; e.attackT = 0.5;
        if (e.windT <= 0) {
          e.attackT = 0; e.shielded = true; e.cd3 = c.summonCd;
          for (let i = 0; i < c.summonCount; i++) {
            const a = (i / c.summonCount) * Math.PI * 2;
            const n = nav.nearest(e.pos.x + Math.cos(a) * 2.2, e.pos.z + Math.sin(a) * 2.2, 6, null, e.pos.y);
            if (n >= 0 && list.length < game.config.horde.maxAliveCap + 8) { const q = nav.center(n); spawn('runner', [q.x, q.y, q.z]).summoned = true; }
          }
        }
        return;
      }
      if (e.cd3 <= 0) { e.windT = c.summonTime; e.shielded = false; return; }
      if (!e.los || dist > e.prefer) advance(e, dt); else { halt(e, dt); faceTarget(e, dt); }
      if (e.los && e.cd2 <= 0 && dist < c.range) {
        lob(e, c.boltSpeed, c.boltRadius, c.damage, 0xff40e0, 0.18, 1);
        e.burst = (e.burst || 0) + 1;
        e.cd2 = e.burst % c.volley === 0 ? c.shotCd : 0.28;
      }
    },
  };

  /** Proyectil de jefe hacia el objetivo, con algo de anticipación. */
  function lob(e, speed, radius, damage, color, size, fortMult) {
    const t = e.target;
    muzzleOf(e, _muzzle);
    targetCenter(t, _b);
    const d = _b.distanceTo(_muzzle), tt = d / speed;
    if (t.vel) { _b.x += t.vel.x * tt * 0.5; _b.z += t.vel.z * tt * 0.5; }
    const g = 5;
    _dir.subVectors(_b, _muzzle).multiplyScalar(1 / tt);
    _dir.y += 0.5 * g * tt;
    emitFx('muzzle', _muzzle, null, color);
    combat.launch({ pos: _muzzle, vel: _dir, gravity: g, radius, damage: damage * dmgOf(e), source: e, color, size, trail: true, fortMult });
    game.events.emit('enemy:fired', e);
  }

  function detonate(e) {
    e.spent = true;
    _a.copy(e.pos); _a.y += 0.6;
    combat.explode(_a, e.cfg.blast, e.cfg.damage * scale.damage, e, { fortMult: e.cfg.fortMult });
    combat.damage(NEUTRAL, e, 1e9, 'body', _a, 'self');
  }

  // ── Paso ────────────────────────────────────────────────────────────────
  function stepEnemy(e, dt) {
    e.bornT += dt;
    if (e.flash > 0) e.flash -= dt;
    if (!e.alive) return;
    if (e.hurtT > 0) e.hurtT -= dt;
    if (e.slowT > 0) e.slowT -= dt;
    if (e.freezeCd > 0) e.freezeCd -= dt;
    if (e.dodgeCd > 0) e.dodgeCd -= dt;
    if (e.dodgeT > 0) e.dodgeT -= dt;
    if (e.burnT > 0) {
      e.burnT -= dt;
      e.burnAcc = (e.burnAcc || 0) + dt;
      if (e.burnAcc >= 0.5) {
        e.burnAcc -= 0.5;
        combat.damage(e.burnSrc || NEUTRAL, e, e.burnDps * 0.5, 'body', targetCenter(e, _b), 'fire');
        if (!e.alive) return;
      }
    }
    const held = e.frozenT > 0 || e.stunT > 0 || e.bornT < cfg.spawnTime;
    if (e.frozenT > 0) e.frozenT -= dt;
    if (e.stunT > 0) e.stunT -= dt;

    e.retargetT -= dt;
    if (e.retargetT <= 0 || (e.target && !e.target.alive)) { e.retargetT = cfg.retarget; retarget(e); }
    const t = e.target;
    if (held || !t) { halt(e, dt); if (held) { if (e.type === 'mole') mole.interrupt(e); e.laserOn = false; if (e.burst) e.burst = 0; } } else {
      e.losT -= dt;
      if (e.losT <= 0) {
        e.losT = cfg.losInterval;
        const low = e.low; e.low = false;
        eyeOf(e, _a); e.low = low;
        targetCenter(t, _b);
        e.los = physics.lineOfSight(_a, _b);
        if (!e.los && t.kind === 'player') { _b.y = t.pos.y + 1.7; e.los = (!t.cover && !t.crouched) && physics.lineOfSight(_a, _b); }
      }
      behaviors[e.cfg.ai](e, dt, Math.hypot(t.pos.x - e.pos.x, t.pos.z - e.pos.z, t.pos.y - e.pos.y));
      if (!e.alive) return;
    }

    // Integración con gravedad
    const g = game.config.physics;
    e.vel.y = e.grounded ? -2 : Math.max(-g.terminalVelocity, e.vel.y - g.gravity * dt);
    _delta.set(e.vel.x * dt, e.vel.y * dt, e.vel.z * dt);
    const r = physics.moveCapsule(e.cap, _delta);
    e.grounded = r.grounded;
    if (e.type === 'ariete') ram.collided(e, r);
    const sp = Math.hypot(e.vel.x, e.vel.z);
    e.moveK += (Math.min(1, sp / 2) - e.moveK) * Math.min(1, dt * 10);
    e.animPhase += sp * dt * (e.cfg.boss ? 1.4 : 2.6);
    if (e.cfg.human) stepGait(e, dt, sp, cfg.human);
    if (!(e.burst > 0) && e.cfg.ai === 'ranged') e.aimK += ((e.mode === 'fight' && !e.low ? 0.8 : 0.3) - e.aimK) * Math.min(1, dt * 6);
    if (e.type === 'mole') {
      const k = e.buried ? 1 : e.mode === 'dig' ? 1 - e.windT / e.cfg.digTime : 0;
      e.digK += (k - e.digK) * Math.min(1, dt * 14);
    }
    if (e.guard) {
      e.guardK += ((e.stunT > 0 ? 0 : 1) - e.guardK) * Math.min(1, dt * 9);
      if (e.stunT > 0) { e.bashing = false; e.windT = 0; e.attackT = 0; }
    }
    updateHitboxes(e);
  }

  const api = {
    list,
    spawn,
    get nav() { return nav; },
    /** Vivos ahora mismo. */
    count() { let n = 0; for (const e of list) if (e.alive) n++; return n; },
    setScale(s) { scale.hp = s.hp; scale.damage = s.damage; scale.speed = s.speed; scale.bossHp = s.bossHp; scale.bossDamage = s.bossDamage; },
    get scale() { return scale; },
    clear() { hunt = false; while (list.length) removeAt(list.length - 1); booms.length = 0; },
    /** Efectos de estado (barreras, torretas, señuelos). */
    slow(e, k, t) { if (e.buried || e.cfg.flying) return; if (e.cfg.boss) k *= 0.4; if (e.slowT <= 0 || k >= e.slowK) { e.slowK = k; e.slowT = t; } },
    freeze(e, t) { if (e.buried || e.cfg.flying || e.freezeCd > 0) return; e.freezeCd = t + 5; e.frozenT = e.cfg.boss ? t * 0.3 : t; },
    stun(e, t) { if (!e.cfg.boss && !e.buried) e.stunT = Math.max(e.stunT, t); },
    burn(e, dps, t, src) { if (e.buried) return; e.burnDps = dps; e.burnT = t; e.burnSrc = src; },
  };

  return {
    name: 'ai',
    init(g) {
      game = g; cfg = g.config.enemies;
      physics = g.service('physics'); combat = g.service('combat'); level = g.service('level');
      const d = level.data;
      const seeds = [...d.spawns.slice().reverse().map((s) => s.pos), d.playerStart.pos];
      soldier = createSoldier({ cfg, rnd, range, coverSpots, isHunting: () => hunt,
        canSee: (x, y, z, t) => physics.lineOfSight(_a.set(x, y + cfg.muzzleY, z), targetCenter(t, _b)),
        helpers: { walk, halt, turn, faceTarget, facing, advance, stepBurst, setMode, speedOf, releaseCover, clearWalk, sameFloor } });
      drone = createDrone({ rnd, range, nav: () => nav, speedOf, helpers: { walk, halt, faceTarget, advance, stepBurst, setMode } });
      ram = createRam({ game: g, combat, physics, dmgOf, helpers: { halt, faceTarget, advance, inReach, setMode, emitFx, facing } });
      nav = createNavGrid(physics, d.bounds, seeds);
      nav.buildLanes(d.spawns.map((s) => s.pos), (d.hordeStart || d.playerStart).pos, cfg.lanes);
      for (let k = 0; k < nav.lanes; k++) nav.field(PLAYER_FIELDS[k], ...(d.hordeStart || d.playerStart).pos.filter((_, i) => i !== 1), d.playerStart.pos[1], k);   // sin tirón en la primera oleada
      buildCoverSpots();
      mole = createMole({ game: g, combat, physics, scale, helpers: { halt, faceTarget, advance, inReach, setMode, emitFx, melee: behaviors.melee } });
      render = createEnemyRender(g);
      g.provide('enemies', api);
      offs.push(g.events.on('fort:changed', () => {
        const fl = forts();
        if (!fl) return;
        nav.setObstacles(fl.filter((f) => f.alive).map((f) => ({ x: f.pos.x, y: f.pos.y, z: f.pos.z, r: f.type === 'barrier' ? 1.4 : 0.8, cost: f.type === 'barrier' ? 25 : 60 })));
        for (const id of [...(api._fids || [])]) if (!fl.some((f) => f.id === id && f.alive)) nav.drop(id);
        api._fids = fl.map((f) => f.id);
      }));
      offs.push(g.events.on('combat:explosion', ({ pos, radius, source }) => {
        if (source && source.team === 'player') for (const e of list) if (e.buried) mole.blastOut(e, pos, radius);
      }));
      offs.push(g.events.on('wave:started', ({ n }) => { hunt = false; turns = Math.min(cfg.turns.max, Math.round(cfg.turns.base + cfg.turns.perWave * n)); }));
      offs.push(g.events.on('wave:last', () => { hunt = true; }));
      offs.push(g.events.on('game:state', ({ state }) => { if (state === 'menu') api.clear(); }));
      if (g.debug.enabled) g.debug.register('enemies', api);
    },
    fixedUpdate(dt) {
      nav.update(cfg.navBudget);
      shooters = 0;
      for (let i = 0; i < list.length; i++) { const e = list[i]; if (e.turnT > 0) e.turnT -= dt; else if (e.burst > 0 && !e.cfg.boss) e.burst = 0;   /* ráfaga interrumpida: pierde el turno */ if (e.alive && e.burst > 0 && e.turnT > 0 && !e.cfg.boss && e.target && e.target.kind === 'player') shooters++; }
      for (let i = 0; i < list.length; i++) stepEnemy(list[i], dt);
      physics.separateAgents(list.filter(isAlive));
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i];
        if (!e.alive && (e.deadT += dt) > cfg.corpseTime) removeAt(i);
      }
      while (booms.length) {
        const { e, src } = booms.pop();
        _a.copy(e.pos); _a.y += e.cfg.boss ? 1.6 : 0.6;
        if (src) combat.explode(_a, e.cfg.blast, e.cfg.damage, src, { teamMult: { enemy: Math.max(1, scale.hp), player: scale.damage * 0.6 } });
        else { fx.type = 'explosion'; fx.pos = _a; fx.dir = null; fx.end = null; fx.color = undefined; fx.size = 7; game.events.emit('fx:spawn', fx); game.events.emit('combat:explosion', { pos: _a, radius: 7, source: e }); }
      }
    },
    update(dt, alpha) { render.update(list, alpha); },
    dispose() { for (const o of offs) o(); api.clear(); render.dispose(); },
  };
}
const isAlive = (e) => e.alive && !e.buried;   // bajo tierra no empuja a nadie

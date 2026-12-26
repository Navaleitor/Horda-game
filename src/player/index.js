// Sistema 'player' (docs/arquitectura.md §3.5–3.8). Dueño: controls-camera-engineer.
// Al recibir 'menu:start' crea la entidad jugador en level.playerStart con el soldado de su clase,
// el rig de animación y el rifle montado; registra game.player y emite 'player:spawned'.
// fixedUpdate → playerController.step; update → coloca object3d interpolado.
//
// Debug (--debug): __game.teleport(x, z, yaw), __game.playerState(), __game.playerCtl.

import * as THREE from 'three';
import { interpPos, interpYaw } from '../core/loop.js';
import { createPlayerController } from './playerController.js';

const _p = new THREE.Vector3();

export default function create() {
  let game = null;
  let ctl = null;
  let entity = null;
  const offs = [];
  let nextId = 1;
  const hurt = { amount: 0, source: null };
  const died = { who: null, by: null };

  /** Vida, regeneración, velocidad y multiplicadores según clase, arma y mejoras de la tienda. */
  function applyStats() {
    const e = entity;
    if (!e) return;
    const horde = game.session.mode === 'horde';
    const k = (horde && game.config.classes[e.classId].perks) || {};
    const up = game.hasService('economy') && horde ? game.service('economy').upgrades : null;
    const U = game.config.shop.upgrades;
    const max = Math.round(game.config.player.maxHp * (k.maxHp || 1)) + (up ? up.vitality * U.vitality.step : 0);
    if (max !== e.maxHp) { e.hp = Math.min(max, e.hp + Math.max(0, max - e.maxHp)); e.maxHp = max; }
    e.damageMult = 1 + (up ? up.damage * U.damage.step : 0);
    e.headshotMult = k.headshot || 1;
    e.reserveMult = k.reserve || 1;
    e.regenMult = k.regen || 1;
    e.classSpeed = k.speed || 1;
    e.grenadeMax = game.config.grenades.max + (k.grenades || 0);
  }

  function giveWeapon(id) {
    const e = entity;
    if (!e) return;
    if (e.inventory.slots[1] === id) { game.service('combat').refill(e); return; }
    delete e.ammo[id];
    e.inventory.slots[1] = id;
    e.inventory.current = 1;
    game.events.emit('weapon:switchRequest', { who: e, slot: 1, weaponId: id });
  }

  const service = {
    applyStats,
    giveWeapon,
    /** Estado que se guarda entre oleadas (JSON). */
    serialize() {
      const e = entity;
      const ammo = {};
      for (const id in e.ammo) ammo[id] = { mag: e.ammo[id].mag, reserve: e.ammo[id].reserve };
      return { slots: [...e.inventory.slots], current: e.inventory.current, ammo, grenades: e.grenades };
    },
    /** Reaparece en el inicio con el inventario dado (reintentar oleada / continuar partida). */
    restore(s) {
      const e = entity;
      applyStats();
      e.alive = true; e.controlLock = null; e.mounted = null; e.carrying = null;
      e.hp = e.maxHp; e.sinceHit = 99;
      if (s) {
        e.inventory.slots = [...s.slots];
        e.inventory.current = s.current;
        game.service('combat').initWeapons(e);
        for (const id in s.ammo) e.ammo[id] = { mag: s.ammo[id].mag, reserve: s.ammo[id].reserve, buffT: 0 };
        const w = e.weapon, a = e.ammo[w.id];
        w.mag = a.mag; w.reserve = a.reserve;
        e.grenades = s.grenades;
        ctl.inventory.attachVisual(w.id);
        game.events.emit('weapon:switched', { who: e, weaponId: w.id, slot: w.slot });
        game.events.emit('weapon:ammo', { who: e, weaponId: w.id, mag: w.mag, reserve: w.reserve, magSize: w.magSize });
      }
      const st = game.service('level').hordeStart || game.service('level').playerStart;
      ctl.teleport(st.pos[0], st.pos[2], st.yaw, st.pos[1]);
    },
    placeAt(x, y, z, yaw) { ctl.teleport(x, z, yaw, y); },
  };

  /** Regeneración y peso (paso fijo). */
  function stepVitals(dt) {
    const e = entity, V = game.config.vitals;
    e.sinceHit += dt;
    if (game.session.mode === 'horde' && e.alive && e.hp < e.maxHp && e.sinceHit > V.regenDelay) {
      e.hp = Math.min(e.maxHp, e.hp + V.regenRate * e.regenMult * (e.maxHp / 100) * dt);
    }
    const wc = e.weapon && game.config.weapons[e.weapon.id];
    e.speedMult = e.classSpeed * (e.controlLock === 'carry' ? game.config.forts.carrySpeed : ((wc && wc.moveMult) || 1));
  }

  function despawn() {
    if (!entity) return;
    if (ctl) { ctl.hideAllPrompts(); ctl.dispose(); }
    if (entity.object3d && entity.object3d.parent) entity.object3d.parent.remove(entity.object3d);
    game.removeEntity(entity);
    game.service('physics').removeEntity(entity);
    if (game.player === entity) game.player = null;
    entity = null;
    ctl = null;
  }

  function spawn({ classId }) {
    despawn();
    const P = game.config.player;
    const cls = classId || game.session.classId || game.config.classOrder[0];
    const start = game.hasService('level') ? game.service('level').playerStart : null;
    const sp = start && start.pos ? start.pos : [0, 0, 0];
    const yaw = start && Number.isFinite(start.yaw) ? start.yaw : 0;

    const soldier = game.service('models').createSoldier(cls);
    const e = {
      id: `player-${nextId++}`,
      kind: 'player',
      team: 'player',
      pos: new THREE.Vector3(sp[0], sp[1], sp[2]),
      prevPos: new THREE.Vector3(sp[0], sp[1], sp[2]),
      vel: new THREE.Vector3(),
      yaw, prevYaw: yaw,
      hp: P.maxHp, maxHp: P.maxHp, alive: true,
      applyDamage(amount, info) {
        // En el campo de tiro (session.mode 'range') la vida no baja de 0 pero no se muere.
        if (!e.alive) return { killed: false };
        const dmg = Math.max(0, amount || 0) * (e.damageTaken == null ? 1 : e.damageTaken);
        e.hp = Math.max(0, e.hp - dmg);
        e.sinceHit = 0;
        const src = info && info.source;
        if (dmg > 0) {
          hurt.amount = dmg; hurt.source = src || null;
          game.events.emit('player:hurt', hurt);
        }
        if (e.hp <= 0 && game.session.mode === 'horde') {
          e.alive = false;
          died.who = e; died.by = src || null;
          game.events.emit('player:died', died);
          return { killed: true };
        }
        return { killed: false };
      },
      hitboxes: [
        { part: 'head', min: new THREE.Vector3(), max: new THREE.Vector3() },
        { part: 'body', min: new THREE.Vector3(), max: new THREE.Vector3() },
      ],
      object3d: soldier.root,
      soldier,
      classId: cls,
      radius: P.radius,
      height: P.height,
      grounded: true,
      move: { mode: 'idle', speed: 0, dir: new THREE.Vector3(0, 0, -1) },
      cover: null,
      aiming: false,
      shoulder: 1,
      crouched: false,
      intent: { fire: false, firePressed: false, reloadPressed: false, meleePressed: false, grenadePressed: false, grenadeHeld: false, grenadeReleased: false, grenadeCancel: false, aim: false },
      inventory: { slots: [...game.config.weapons.startSlots], current: 0 },
      weapon: null,
      ammo: {},
      weaponProp: null,
      rig: null,
      controlLock: null,      // null | 'menu' | 'mounted' | 'carry' (ver playerController)
      carrying: null,         // tipo de la pieza en manos (lo pone fortifications)
      mounted: null,          // torreta en la que va montado (ídem)
      sinceHit: 99, grenades: game.config.grenades.start, grenadeMax: game.config.grenades.max,
      damageMult: 1, headshotMult: 1, reserveMult: 1, regenMult: 1, classSpeed: 1, speedMult: 1,
    };
    soldier.root.position.copy(e.pos);
    soldier.root.rotation.y = yaw;
    game.scene.add(soldier.root);
    e.rig = game.service('anim').createRig(e, soldier);

    game.addEntity(e);
    game.player = e;
    entity = e;
    game.service('physics').addEntity(e);   // los enemigos necesitan poder acertarle
    applyStats();
    e.hp = e.maxHp;
    if (game.session.mode === 'horde') e.grenades += (game.config.classes[cls].perks || {}).grenades || 0;
    ctl = createPlayerController(game, e);
    ctl.inventory.attachVisual(e.inventory.slots[e.inventory.current]);
    ctl.teleport(e.pos.x, e.pos.z, yaw, sp[1]);
    game.events.emit('player:spawned', { entity: e });
  }

  function snapshot() {
    const p = entity;
    if (!p) return null;
    const c = p.cover;
    return {
      pos: [p.pos.x, p.pos.y, p.pos.z], vel: [p.vel.x, p.vel.y, p.vel.z], yaw: p.yaw,
      grounded: p.grounded, mode: p.move.mode, speed: p.move.speed,
      cover: c ? { height: c.height, side: c.side, peeking: c.peeking, aimingOver: c.aimingOver, moving: c.moving,
        boxId: c.info.boxId, atLeftEdge: c.info.atLeftEdge, atRightEdge: c.info.atRightEdge } : null,
      inCover: ctl.cover.inCover,
      aiming: p.aiming, shoulder: p.shoulder, crouched: !!p.crouched,
      weapon: p.weapon ? p.weapon.id : null, slot: p.inventory.current, slots: [...p.inventory.slots],
      carrying: p.carrying, downed: false,
      intent: { ...p.intent },
      action: ctl.movement.act.type,
    };
  }

  return {
    name: 'player',
    init(g) {
      game = g;
      g.provide('player', service);
      offs.push(g.events.on('menu:start', spawn));
      offs.push(g.events.on('shop:purchased', ({ item }) => {
        if (!entity) return;
        if (item.kind === 'weapon') giveWeapon(item.weaponId);
        else if (item.kind === 'ammo') g.service('combat').refill(entity);
        else if (item.kind === 'grenade') entity.grenades = Math.min(entity.grenadeMax, entity.grenades + 1);
        else if (item.kind === 'upgrade') applyStats();
      }));
      offs.push(g.events.on('player:hurt', () => {
        const S = g.config.vitals.hitShake;
        if (ctl) { ctl.ctx.rumble('meleeHit'); g.service('camera').shake(S.amp, S.dur); }
      }));
      offs.push(g.events.on('weapon:switched', (ev) => {
        if (entity && ev.who === entity && ctl) ctl.inventory.attachVisual(ev.weaponId);
      }));
      offs.push(g.events.on('weapon:fired', (ev) => {
        if (entity && ev.who === entity && ctl) { ctl.ctx.rumble('fire'); ctl.onFired(); }
      }));
      offs.push(g.events.on('grenade:thrown', (ev) => {
        if (entity && ev.who === entity && ctl) ctl.onGrenade();
      }));
      offs.push(g.events.on('weapon:activeReload', (ev) => {
        if (entity && ev.who === entity && ctl) ctl.ctx.rumble(ev.result === 'perfect' ? 'reloadPerfect' : ev.result === 'failed' ? 'reloadFailed' : 'reloadGood');
      }));
      offs.push(g.events.on('melee:hit', (ev) => {
        if (entity && ev.who === entity && ctl) ctl.ctx.rumble('meleeHit');
      }));
      offs.push(g.events.on('game:state', ({ state }) => {
        if (state === 'menu') despawn();
      }));
      if (g.debug.enabled) {
        g.debug.register('teleport', (x, z, yaw) => { if (ctl) ctl.teleport(+x, +z, yaw == null ? entity.yaw : +yaw); });
        g.debug.register('playerState', snapshot);
        g.debug.register('playerCtl', () => ctl);
      }
    },
    fixedUpdate(dt) {
      if (ctl) { stepVitals(dt); ctl.step(dt); }
    },
    update(dt, alpha) {
      const e = entity;
      if (!e || !e.object3d) return;
      interpPos(e, alpha, _p);
      e.object3d.position.copy(_p);
      e.object3d.rotation.y = interpYaw(e, alpha);
    },
    dispose() {
      for (const off of offs) off();
      offs.length = 0;
      despawn();
    },
  };
}

// Sistema 'forts': barreras, torretas, centinelas y señuelos — cargar, colocar, mejorar, reparar, montar.
// Dueño: fortifications-engineer. Cifras: config.forts. GDD §10–12.
//
// Servicio 'forts': list, options(fort), act(fort, id), openShop/openMenu (estado para el HUD), carrying, mounted…
// Entrada: X toque = fabricador / menú de la pieza · X mantenida = reparar · con pieza en manos RT coloca,
// LB/RB giran 45°, B cancela (reembolso o vuelve a su sitio) · en la torreta RT dispara, LT apunta, B/X bajar.

import * as THREE from 'three';
import { createFort, createFabricator, fortMaterials, overrideMaterial } from '../assets/props/fortifications.js';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _col = new THREE.Vector3();
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const RES = [Object.freeze({ killed: false }), Object.freeze({ killed: true })];

export default function create() {
  let game = null, F = null, input = null, physics = null, combat = null, level = null;
  const offs = [];
  const list = [];
  let nextId = 1;
  let fab = null;
  let carry = null;          // { type, level, hp, spent, origin|null, cost, rot, ghost, ok, pos, yaw }
  let releaseFire = false;   // tras colocar, espera a que se suelte RT antes de devolver el arma
  let mounted = null;
  let ui = null;             // { kind:'shop' } | { kind:'fort', fort }
  let near = null;           // { kind:'shop'|'fort', fort }
  let repairing = null;
  let repairDebt = 0;
  let swallowX = false;
  let t = 0;
  const prompts = { main: { id: 'fort.main', button: 'X', text: '', on: false }, hold: { id: 'fort.hold', button: 'X', text: '', on: false },
    a: { id: 'fort.a', button: 'RT', text: '', on: false }, b: { id: 'fort.b', button: 'LB/RB', text: '', on: false }, c: { id: 'fort.c', button: 'B', text: '', on: false } };
  const fx = { type: null, pos: null, dir: null, end: null, color: undefined, decal: false, size: 1 };

  const eco = () => game.service('economy');
  const enemies = () => game.service('enemies');
  const perks = () => game.config.classes[game.session.classId].perks || {};
  const inPrep = () => { const p = game.service('horde').phase; return p === 'prep' || p === 'recap'; };
  const changed = () => game.events.emit('fort:changed', {});
  function emitFx(type, pos, color, size) { fx.type = type; fx.pos = pos; fx.color = color; fx.size = size; game.events.emit('fx:spawn', fx); }
  function prompt(p, text, button) {
    if (!text) { if (p.on) { p.on = false; game.events.emit('prompt:hide', p); } return; }
    if (p.on && p.text === text && (!button || p.button === button)) return;
    p.on = true; p.text = text; if (button) p.button = button;
    game.events.emit('prompt:show', p);
  }
  const clearPrompts = () => { for (const k in prompts) prompt(prompts[k], null); };

  // ── Piezas ──────────────────────────────────────────────────────────────
  function applyLevel(f, keepHp) {
    const T = F.types[f.type];
    f.stats = T.levels[f.level];
    f.maxHp = Math.round(f.stats.hp * (perks().fortHp || 1));
    if (!keepHp) f.hp = f.maxHp;
    if (f.model) game.scene.remove(f.model.root);
    f.model = createFort(f.type, f.level);
    f.model.root.position.copy(f.pos);
    f.model.root.rotation.y = f.yaw;
    if (!f.alive) wreck(f);
    game.scene.add(f.model.root);
  }
  function wreck(f) { overrideMaterial(f.model.root, fortMaterials().wreck); f.model.root.scale.set(1, 0.4, 1); }

  function add(type, lvl, pos, yaw, extra = {}) {
    const T = F.types[type];
    const f = {
      id: `fort-${nextId++}`, kind: 'fort', team: 'player', type, name: T.name, level: lvl,
      pos: new THREE.Vector3().copy(pos), prevPos: new THREE.Vector3().copy(pos), yaw, prevYaw: yaw,
      hp: 0, maxHp: 0, alive: extra.alive !== false, radius: T.radius, height: T.height, stats: null, model: null,
      spent: extra.spent || eco().fortCost(type, 1),
      hitboxes: type === 'barrier' ? [] : [{ part: 'body', min: new THREE.Vector3(pos.x - T.radius * 0.7, pos.y, pos.z - T.radius * 0.7), max: new THREE.Vector3(pos.x + T.radius * 0.7, pos.y + T.height, pos.z + T.radius * 0.7) }],
      headYaw: 0, headPitch: 0, target: null, scanT: 0, shotT: 0, barrel: 0, heat: 0, overT: 0, tickT: 0, pulseT: 4, recoil: 0, rider: null, kills: 0,
      applyDamage(amount, info) { return damageFort(f, amount, info); },
    };
    applyLevel(f, false);
    if (extra.hp != null) f.hp = Math.min(extra.hp, f.maxHp);
    list.push(f);
    game.addEntity(f);
    physics.addEntity(f);
    return f;
  }

  function remove(f) {
    const i = list.indexOf(f);
    if (i < 0) return;
    list.splice(i, 1);
    game.removeEntity(f); physics.removeEntity(f);
    game.scene.remove(f.model.root);
    f.alive = false;
  }

  function damageFort(f, amount, info) {
    if (!f.alive) return RES[0];
    const L = f.stats;
    let d = amount;
    if (L.armor) d *= 1 - L.armor;
    if (L.shield && info.source && info.source.pos) {
      const ya = f.yaw + f.headYaw;
      const dx = info.source.pos.x - f.pos.x, dz = info.source.pos.z - f.pos.z;
      if ((dx * -Math.sin(ya) + dz * -Math.cos(ya)) / (Math.hypot(dx, dz) || 1) > 0.3) d *= 1 - L.shield;
    }
    f.hp -= d;
    if (f.hp > 0) return RES[0];
    destroy(f);
    return RES[1];
  }

  const pendingBlast = [];
  function destroy(f) {
    f.hp = 0; f.alive = false;
    if (mounted === f) dismount();
    if (ui && ui.fort === f) closeUi();
    wreck(f);
    _a.copy(f.pos); _a.y += 0.6;
    if (f.stats.blast) pendingBlast.push(f); else emitFx('explosion', _a, undefined, 1.6);
    game.events.emit('fort:destroyed', { fort: f });
    changed();
  }

  // ── Cargar y colocar ────────────────────────────────────────────────────
  function startCarry(c) {
    carry = { rot: 0, ok: false, pos: new THREE.Vector3(), yaw: 0, ghost: createFort(c.type, c.level), ...c };
    overrideMaterial(carry.ghost.root, fortMaterials().ghostBad);
    game.scene.add(carry.ghost.root);
    game.player.controlLock = 'carry';
    game.player.carrying = c.type;          // la animación pide el estado 'carry'
    showWeapon(false);
  }
  function endCarry() {
    game.scene.remove(carry.ghost.root);
    carry = null;
    if (game.player) game.player.carrying = null;
    releaseFire = true;
    showWeapon(true);
    clearPrompts();
  }
  function showWeapon(v) { const w = game.player && game.player.weaponProp; if (w) w.root.visible = v; }

  function cancelCarry() {
    if (!carry) return;
    const c = carry;
    if (c.origin) { add(c.type, c.level, c.origin.pos, c.origin.yaw, { hp: c.hp, spent: c.spent }); changed(); }
    else eco().add(c.cost, 'refund');
    endCarry();
  }

  /** Dos alturas de pisos distintos. */
  const otherFloor = (a, b) => Math.abs(a - b) > 2.6;
  function slotTaken(x, y, z, r) {
    for (const f of list) if (!otherFloor(f.pos.y, y) && Math.hypot(f.pos.x - x, f.pos.z - z) < r) return true;
    return false;
  }

  function updateGhost(p) {
    const c = carry, T = F.types[c.type];
    const cam = game.service('camera');
    const dx = -Math.sin(cam.yaw), dz = -Math.cos(cam.yaw);
    let x = p.pos.x + dx * F.placeDistance, z = p.pos.z + dz * F.placeDistance;
    let yaw = cam.yaw + c.rot;
    let slot = null;
    if (c.type === 'barrier') {
      let bd = F.snapDistance;
      for (const s of level.data.barrierSlots) {
        const d = Math.hypot(s.pos[0] - x, s.pos[2] - z);
        if (d < bd && !otherFloor(s.pos[1], p.pos.y) && !slotTaken(s.pos[0], s.pos[1], s.pos[2], 1.2)) { bd = d; slot = s; }
      }
      if (slot) { x = slot.pos[0]; z = slot.pos[2]; yaw = slot.yaw; }
    }
    let y = physics.supportTop(x, z, 0.1, p.pos.y - 0.7, p.pos.y + 0.7);
    let ok = y > -Infinity;
    if (!ok) y = p.pos.y;
    // En un hueco del mapa la pieza cabe por diseño: su extremo puede rozar la pared, donde no hay navegación.
    if (ok && !slot) {
      const nav = enemies().nav;
      const pts = c.type === 'barrier' ? [-1, 0, 1] : [0];
      for (const k of pts) {
        const qx = x + Math.cos(yaw) * k * 1.0, qz = z - Math.sin(yaw) * k * 1.0;
        const h = nav.heightAt(qx, qz, y);
        if (!(h === h) || Math.abs(h - y) > 0.15) ok = false;
      }
    }
    if (ok) for (const f of list) {
      const rr = c.type === 'barrier' && f.type === 'barrier' ? 1.25 : T.radius + f.radius;
      if (Math.hypot(f.pos.x - x, f.pos.z - z) < rr && Math.abs(f.pos.y - y) < 1.5) { ok = false; break; }
    }
    const fb = level.data.fabricator.pos;
    if (!otherFloor(fb[1], y) && Math.hypot(fb[0] - x, fb[2] - z) < F.minFabDistance) ok = false;
    for (const s of level.data.spawns) if (!otherFloor(s.pos[1], y) && Math.hypot(s.pos[0] - x, s.pos[2] - z) < F.minSpawnDistance) ok = false;
    if (ok !== c.ok) { c.ok = ok; overrideMaterial(c.ghost.root, ok ? fortMaterials().ghostOk : fortMaterials().ghostBad); }
    c.pos.set(x, y, z); c.yaw = wrap(yaw);
  }

  function stepCarry(p) {
    updateGhost(p);
    if (input.pressed('reload')) carry.rot = wrap(carry.rot - Math.PI / 4);
    else if (input.pressed('lb')) carry.rot = wrap(carry.rot + Math.PI / 4);
    prompt(prompts.a, carry.ok ? 'Colocar' : 'Aquí no cabe');
    prompt(prompts.b, 'Girar');
    prompt(prompts.c, carry.origin ? 'Devolver a su sitio' : 'Cancelar (reembolso)');
    if (input.pressed('fire') && carry.ok) {
      const c = carry;
      const f = add(c.type, c.level, c.pos, c.yaw, { hp: c.hp, spent: c.spent });
      endCarry();
      game.events.emit('fort:placed', { fort: f, who: p });
      _a.copy(f.pos); _a.y += 0.3; emitFx('spawn', _a, 0x60ffa0, 1);
      changed();
    } else if (input.pressed('melee')) cancelCarry();
  }

  // ── Torreta manual ──────────────────────────────────────────────────────
  function mount(f) {
    const p = game.player;
    mounted = f; f.rider = p; p.mounted = f;
    p.controlLock = 'mounted';
    showWeapon(false);
    game.service('camera').setYawPitch(f.yaw, 0);
    prompt(prompts.a, 'Disparar', 'RT'); prompt(prompts.c, 'Bajar', 'B');
    swallowX = true;
  }
  function dismount() {
    const f = mounted, p = game.player;
    mounted = null;
    f.rider = null; f.firing = false;
    if (p) { p.mounted = null; if (p.alive) p.controlLock = null; p.aiming = false; }
    releaseFire = true;
    if (p && p.alive) p.controlLock = 'carry';
    showWeapon(true);
    clearPrompts();
  }
  function stepMounted(p, dt) {
    const f = mounted, L = f.stats, T = F.types.turret, cam = game.service('camera');
    p.yaw = cam.yaw;
    p.aiming = input.down('aim');
    const bx = f.pos.x + Math.sin(cam.yaw) * 0.85, bz = f.pos.z + Math.cos(cam.yaw) * 0.85;
    if (physics.capsuleFree(bx, f.pos.y + 0.36, bz, p.radius * 0.8, 1.2)) p.pos.set(bx, f.pos.y, bz);
    f.headYaw = wrap(cam.yaw - f.yaw);
    f.headPitch = cam.pitch;
    if (f.overT > 0) f.overT -= dt;
    f.shotT -= dt;
    const firing = f.firing = input.down('fire') && f.overT <= 0;
    if (firing) {
      f.heat += dt / L.heat;
      if (f.heat >= 1) { f.heat = 1; f.overT = T.overheatTime; game.events.emit('turret:overheat', f); }
      if (f.shotT <= 0) {
        f.shotT = Math.max(f.shotT, -dt) + 1 / L.rate;
        const ray = cam.getAimRay();
        _col.copy(ray.origin); _dir.copy(ray.dir);
        const h = physics.raycast(_col, _dir, T.range, { entities: true, ignoreTeam: 'player' });
        const d = h ? Math.max(2.5, h.distance) : T.range;
        _b.copy(_col).addScaledVector(_dir, d);
        shootFrom(f, _b, L.damage * (p.damageMult || 1), T.spread, 0xffe080, p);
      }
    }
    if (input.pressed('melee') || (input.pressed('interact') && !swallowX)) dismount();
  }

  /** Dispara desde la boca de la pieza hacia `target` y aplica efectos de nivel. */
  function shootFrom(f, target, damage, spread, color, by) {
    const m = f.model.muzzles[f.barrel++ % f.model.muzzles.length];
    const ya = f.yaw + f.headYaw;
    _a.set(m.x, m.y, m.z).applyEuler(_eul.set(f.headPitch, ya, 0, 'YXZ'));
    _a.add(f.pos); _a.y += f.model.head.position.y;
    _dir.subVectors(target, _a).normalize();
    f.recoil = 1;
    emitFx('muzzle', _a, color, 1);
    const hit = combat.hitscan(by || f, _a, _dir, F.types[f.type].range || f.stats.range + 4, damage, spread, color);
    game.events.emit('fort:fired', f);
    if (!hit) return;
    const L = f.stats, en = enemies();
    const e = hit.entity;
    if (hit.killed) f.kills++;
    if (L.splash) { _b.copy(hit.point); combat.explode(_b, L.splash, L.splashDamage, by || f, { silent: true }); emitFx('impact', _b, 0xff9040, 1); }
    if (e && e.alive && e.kind === 'enemy') {
      if (L.slow) en.slow(e, L.slow, 0.6);
      if (L.burn) en.burn(e, L.burn, L.burnTime, f);
    }
  }
  const _eul = new THREE.Euler();

  // ── Comportamiento por tipo ─────────────────────────────────────────────
  function stepSentry(f, dt) {
    const L = f.stats, T = F.types.sentry;
    const en = enemies().list;
    f.scanT -= dt; f.shotT -= dt;
    if (f.target && !f.target.alive) f.target = null;
    if (f.scanT <= 0) {
      f.scanT = F.retarget;
      let best = null, bs = Infinity;
      _a.copy(f.pos); _a.y += T.muzzleY;
      for (const e of en) {
        if (!e.alive) continue;
        const dx = e.pos.x - f.pos.x, dz = e.pos.z - f.pos.z, d = Math.hypot(dx, dz);
        if (d > L.range) continue;
        if (L.arc < 360 && Math.abs(wrap(Math.atan2(-dx, -dz) - f.yaw)) > (L.arc / 2) * Math.PI / 180) continue;
        const s = d * (e.type === 'exploder' && f.level >= 2 ? 0.4 : 1) * (e === f.target ? 0.8 : 1);
        if (s >= bs) continue;
        _b.set(e.pos.x, e.pos.y + e.height * 0.6, e.pos.z);
        if (!physics.lineOfSight(_a, _b)) continue;
        best = e; bs = s;
      }
      f.target = best;
    }
    const e = f.target;
    let wantYaw = Math.sin(t * 0.7 + f.pos.x) * 0.6, wantPitch = 0;
    if (e) {
      const dx = e.pos.x - f.pos.x, dz = e.pos.z - f.pos.z;
      wantYaw = wrap(Math.atan2(-dx, -dz) - f.yaw);
      wantPitch = Math.atan2(e.pos.y + e.height * 0.6 - (f.pos.y + T.muzzleY), Math.hypot(dx, dz));
    }
    const d = wrap(wantYaw - f.headYaw), m = (e ? T.turnRate : 1) * dt;
    f.headYaw = wrap(f.headYaw + Math.max(-m, Math.min(m, d)));
    f.headPitch += (wantPitch - f.headPitch) * Math.min(1, dt * 8);
    if (e && Math.abs(d) < 0.15 && f.shotT <= 0) {
      f.shotT = 1 / L.rate;
      _b.set(e.pos.x, e.pos.y + e.height * 0.6, e.pos.z);
      shootFrom(f, _b, L.damage, T.spread, f.level === 4 ? 0xff8030 : 0x80e0ff, null);
    }
  }

  function stepBarrier(f, dt) {
    f.tickT += dt;
    if (f.tickT < 0.2) return;
    const step = f.tickT; f.tickT = 0;
    const T = F.types.barrier, L = f.stats, en = enemies();
    const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
    for (const e of en.list) {
      if (!e.alive || e.buried || e.cfg.flying) continue;      // el Topo pasa por debajo y los drones por encima
      const dx = e.pos.x - f.pos.x, dz = e.pos.z - f.pos.z;
      if (Math.abs(e.pos.y - f.pos.y) > 1) continue;
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.abs(lx) > T.width / 2 + e.radius * 0.6 || Math.abs(lz) > T.depth / 2 + e.radius) continue;
      en.slow(e, L.slow, 0.35);
      if (L.freeze) en.freeze(e, L.freeze);
      _b.set(e.pos.x, e.pos.y + 0.5, e.pos.z);
      emitFx('spark', _b, f.level >= 3 ? (f.level === 4 ? 0x60c0ff : 0xff5030) : 0xffd27a, 1);
      const dmg = L.dps * step;
      combat.damage(f, e, dmg, 'body', _b, 'barrier');
      f.hp -= dmg * T.wear;
      if (f.hp <= 0) { destroy(f); return; }
    }
  }

  function stepDecoy(f, dt) {
    const L = f.stats;
    if (!L.pulse) return;
    f.pulseT -= dt;
    if (f.pulseT > 0) return;
    let any = false;
    for (const e of enemies().list) if (e.alive && !e.buried && !otherFloor(e.pos.y, f.pos.y) && Math.hypot(e.pos.x - f.pos.x, e.pos.z - f.pos.z) < L.pulseRadius) { enemies().stun(e, L.stun); any = true; }
    f.pulseT = any ? L.pulse : 0.5;
    if (any) { _a.copy(f.pos); _a.y += 0.5; emitFx('ring', _a, 0x40b8ff, L.pulseRadius); }
  }

  /** Torretas y señuelos ocupan sitio: empujón circular suave a jugador y robots. */
  function pushOut(f) {
    const r = f.radius * 0.85;
    const push = (e) => {
      const dx = e.pos.x - f.pos.x, dz = e.pos.z - f.pos.z, d = Math.hypot(dx, dz), rr = r + (e.radius || 0.4);
      if (d >= rr || d < 1e-4 || Math.abs(e.pos.y - f.pos.y) > 1.2) return;
      const k = Math.min(0.06, rr - d) / d;
      physics.moveCapsule(e.cap || e, _dir.set(dx * k, 0, dz * k));
    };
    for (const e of enemies().list) if (e.alive) push(e);
    const p = game.player;
    if (p && p.alive && mounted !== f && !p.cover) push(p);
  }

  // ── Menú de la pieza ────────────────────────────────────────────────────
  function options(f) {
    const E = eco(), prep = inPrep(), T = F.types[f.type];
    const out = [];
    const opt = (id, label, cost, blocked) => out.push({ id, label, cost, enabled: !blocked && E.points >= cost, reason: blocked || (E.points < cost ? 'Puntos insuficientes' : '') });
    if (!f.alive) { opt('rebuild', 'Reconstruir', Math.round(f.spent * F.rebuildFraction), ''); opt('scrap', 'Retirar restos', 0, ''); return out; }
    if (f.type === 'turret') opt('mount', 'Montar', 0, '');
    const next = f.level + 1;
    if (next > F.maxLevel) opt('upgrade', 'Mejorar', 0, 'Nivel máximo');
    else opt('upgrade', `Mejorar a Nv${next} · ${T.levels[next].name}`, E.fortCost(f.type, next), E.unlocked[f.type] < next ? `Desbloquea el nivel ${next} en el fabricador` : '');
    const miss = f.maxHp - f.hp;
    opt('repair', 'Reparar al instante', Math.ceil((miss / F.repairHpPerPoint) * F.instantRepairMult), miss < 1 ? 'Está intacta' : prep ? '' : 'Solo en preparación (mantén X)');
    opt('move', 'Mover', 0, prep ? '' : 'Solo en preparación');
    opt('rotate', 'Girar 90°', 0, prep ? '' : 'Solo en preparación');
    return out;
  }

  function act(f, id) {
    const o = options(f).find((x) => x.id === id);
    if (!o || !o.enabled || !eco().spend(o.cost, 'fort')) return false;
    switch (id) {
      case 'upgrade':
        f.level++; f.spent += o.cost;
        applyLevel(f, false);
        _a.copy(f.pos); _a.y += 0.8; emitFx('spawn', _a, 0x60c0ff, 1.4);
        game.events.emit('fort:upgraded', { fort: f, level: f.level });
        break;
      case 'repair': f.hp = f.maxHp; game.events.emit('fort:repaired', { fort: f }); break;
      case 'rebuild':
        f.alive = true; applyLevel(f, false); changed();
        game.events.emit('fort:placed', { fort: f, who: game.player });
        break;
      case 'scrap': remove(f); closeUi(); changed(); break;
      case 'rotate': f.yaw = f.prevYaw = wrap(f.yaw + Math.PI / 2); f.model.root.rotation.y = f.yaw; break;
      case 'move': {
        const c = { type: f.type, level: f.level, hp: f.hp, spent: f.spent, origin: { pos: f.pos.clone(), yaw: f.yaw }, cost: 0 };
        remove(f); closeUi(); changed(); startCarry(c);
        break;
      }
      case 'mount': closeUi(); mount(f); break;
      default: break;
    }
    return true;
  }

  function openUi(u) {
    ui = u;
    game.player.controlLock = 'menu';
    clearPrompts();
    game.events.emit('ui:open', u);
  }
  function closeUi() {
    if (!ui) return;
    ui = null;
    if (game.player && game.player.controlLock === 'menu') game.player.controlLock = null;
    game.events.emit('ui:close', {});
  }

  // ── Interacción ─────────────────────────────────────────────────────────
  function findNear(p) {
    const fb = level.data.fabricator.pos;
    let best = null, bd = Infinity;
    const df = Math.hypot(fb[0] - p.pos.x, fb[2] - p.pos.z);
    if (df < game.config.shop.range && Math.abs(fb[1] - p.pos.y) < 1.2) { best = { kind: 'shop', fort: null }; bd = df - 1; }
    for (const f of list) {
      const d = Math.hypot(f.pos.x - p.pos.x, f.pos.z - p.pos.z) - f.radius;
      if (d < F.interactRange - f.radius * 0.5 && d < bd && Math.abs(f.pos.y - p.pos.y) < 1.2) { best = { kind: 'fort', fort: f }; bd = d; }
    }
    return best;
  }

  function stepInteract(p, dt) {
    near = findNear(p);
    repairing = null;
    if (!near) { prompt(prompts.main, null); prompt(prompts.hold, null); return; }
    if (near.kind === 'shop') {
      prompt(prompts.main, 'Fabricador'); prompt(prompts.hold, null);
      if (input.pressed('interact')) openUi({ kind: 'shop' });
      return;
    }
    const f = near.fort;
    const hurt = f.alive && f.hp < f.maxHp - 0.5;
    prompt(prompts.main, `${f.name} Nv${f.level}${f.alive ? '' : ' · destruida'}`);
    prompt(prompts.hold, hurt ? `Mantén: reparar  ${Math.ceil((f.hp / f.maxHp) * 100)} %` : null);
    if (hurt && input.heldTime('interact') > F.repairHold) {
      const hp = Math.min(F.repairRate * (perks().repair || 1) * dt, f.maxHp - f.hp);
      repairDebt += hp / F.repairHpPerPoint;
      if (repairDebt >= 1) { const n = Math.floor(repairDebt); if (!eco().spend(n, 'repair')) return; repairDebt -= n; }
      f.hp += hp;
      repairing = f;
      swallowX = true;
      f.tickFx = (f.tickFx || 0) - dt;
      if (f.tickFx <= 0) { f.tickFx = 0.12; _a.set(f.pos.x, f.pos.y + 0.5 + game.rng.next() * 0.6, f.pos.z); emitFx('spark', _a, 0x60ffc0, 1); }
    } else if (input.released('interact') && !swallowX) openUi({ kind: 'fort', fort: f });
  }

  const api = {
    list, options, act, closeUi,
    get ui() { return ui; }, get carrying() { return carry; }, get mounted() { return mounted; }, get repairing() { return repairing; },
    cancelCarry,
    add(type, lvl, x, y, z, yaw = 0) { const f = add(type, lvl, _a.set(x, y, z), yaw); changed(); return f; },
    serialize() {
      const out = list.map((f) => ({ t: f.type, l: f.level, hp: Math.round(f.hp), a: f.alive, p: f.pos.toArray(), y: f.yaw, s: f.spent }));
      return out;
    },
    restore(data) {
      closeUi();
      if (mounted) dismount();
      if (carry) endCarry();
      while (list.length) remove(list[list.length - 1]);
      for (const d of data) { const f = add(d.t, d.l, _a.fromArray(d.p), d.y, { hp: d.hp, spent: d.s, alive: d.a }); if (!d.a) f.hp = 0; }
      releaseFire = false;
      clearPrompts();
      changed();
    },
  };

  return {
    name: 'forts',
    init(g) {
      game = g; F = g.config.forts;
      input = g.service('input'); physics = g.service('physics'); combat = g.service('combat'); level = g.service('level');
      const p = level.data.fabricator.pos;
      fab = createFabricator();
      fab.root.position.fromArray(p);
      g.scene.add(fab.root);
      physics.addBox({ min: [p[0] - 1.1, p[1], p[2] - 0.55], max: [p[0] + 1.1, p[1] + 2.2, p[2] + 0.7], tags: ['obstacle', 'nocover'] });
      g.provide('forts', api);
      offs.push(g.events.on('shop:purchased', ({ item, cost }) => {
        if (item.kind !== 'fort') return;
        closeUi();
        startCarry({ type: item.fortType, level: 1, hp: null, spent: cost, origin: null, cost });
      }));
      offs.push(g.events.on('player:died', () => { if (carry) cancelCarry(); if (mounted) dismount(); closeUi(); clearPrompts(); game.player.controlLock = null; releaseFire = false; }));
      if (g.debug.enabled) g.debug.register('forts', api);
    },
    fixedUpdate(dt) {
      if (game.session.mode !== 'horde') return;
      t += dt;
      const p = game.player;
      if (p && p.alive) {
        if (carry) stepCarry(p);
        else if (mounted) stepMounted(p, dt);
        else if (releaseFire) { if (!input.down('fire')) { releaseFire = false; if (p.controlLock === 'carry') p.controlLock = null; } }
        else if (!ui) stepInteract(p, dt);
      }
      if (!input.down('interact')) swallowX = false;
      for (let i = list.length - 1; i >= 0; i--) {
        const f = list[i];
        if (!f.alive) continue;
        if (f.type === 'sentry') stepSentry(f, dt);
        else if (f.type === 'barrier') stepBarrier(f, dt);
        else if (f.type === 'decoy') stepDecoy(f, dt);
        else if (mounted !== f || f.overT > 0) { if (f.overT > 0 && mounted !== f) f.overT -= dt; }
        if (f.type === 'turret' && !(mounted === f && input.down('fire') && f.overT <= 0)) f.heat = Math.max(0, f.heat - dt * F.types.turret.cool * (f.overT > 0 ? 0.8 : 1));
        if (f.alive && f.type !== 'barrier') pushOut(f);
        if (f.recoil > 0) f.recoil = Math.max(0, f.recoil - dt * 12);
      }
      while (pendingBlast.length) {
        const f = pendingBlast.pop();
        _b.copy(f.pos); _b.y += 0.6;
        combat.explode(_b, f.stats.blast, f.stats.blastDamage, f);
      }
    },
    update(dt) {
      fab.holo.rotation.y += dt * 1.2;
      if (carry) { carry.ghost.root.position.copy(carry.pos); carry.ghost.root.rotation.y = carry.yaw; }
      for (const f of list) {
        const h = f.model.head;
        if (h && f.alive) { h.rotation.set(f.headPitch, f.headYaw, 0); h.position.z = Math.cos(f.headYaw) * 0.05 * f.recoil; h.position.x = Math.sin(f.headYaw) * 0.05 * f.recoil; }
      }
    },
    dispose() { for (const o of offs) o(); },
  };
}

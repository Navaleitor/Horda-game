// Dibuja a los enemigos por lotes (rigBatch.js: una llamada por tipo) y los anima por código; los soldados, con humanRig.js. Dueño: enemy-animator.
// La simulación solo expone: pos/prevPos/yaw/prevYaw, animPhase, moveK (0..1), aimK, attackT, low, deadT, bornT, flash.

import * as THREE from 'three';
import { ENEMY_MODELS } from '../assets/props/enemies.js';
import { SOLDIER_MODELS } from '../assets/props/soldiers.js';
import { createRigBatch } from './rigBatch.js';
import { createHumanRig } from './humanRig.js';
import { interpPos, interpYaw } from '../core/loop.js';

const _root = new THREE.Matrix4();
const _j = new THREE.Matrix4();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);
const _col = new THREE.Color();
const MAX_LASERS = 12;

export function createEnemyRender(game) {
  const cfg = game.config.enemies;
  const group = new THREE.Group();
  group.name = 'enemies';
  game.scene.add(group);
  const human = createHumanRig(game);
  const types = {};
  for (const type in cfg.types) {
    const c = cfg.types[type], cap = c.boss ? 4 : cfg.maxPerType;
    if (c.human) {
      const model = SOLDIER_MODELS[type](human.rest);
      types[type] = { batch: createRigBatch(type, human.segments.map((s) => model[s]), cap, group), parts: null, n: 0, cap };
    } else {
      const model = ENEMY_MODELS[type](), names = Object.keys(model);
      types[type] = { batch: createRigBatch(type, names.map((k) => model[k]), cap, group), parts: names.map((k) => ({ joint: model[k].joint, swing: model[k].swing })), n: 0, cap };
    }
  }
  let batch = null, slot = 0;
  const writePart = (i, m) => batch.setPart(slot, i, m);

  // Láseres de aviso de los Tiradores
  const laserGeo = new THREE.BufferGeometry();
  const laserPos = new Float32Array(MAX_LASERS * 6);
  laserGeo.setAttribute('position', new THREE.BufferAttribute(laserPos, 3).setUsage(THREE.DynamicDrawUsage));
  const lasers = new THREE.LineSegments(laserGeo, new THREE.LineBasicMaterial({ color: 0xff2040, transparent: true, opacity: 0.85, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }));
  lasers.frustumCulled = false; lasers.visible = false;
  group.add(lasers);

  function swingFor(part, e, time) {
    const run = Math.sin(e.animPhase) * e.moveK;
    const atk = e.attackT > 0 ? Math.sin(Math.min(1, 1 - e.attackT) * Math.PI) : 0;
    const c = e.cfg;
    _e.set(0, 0, 0);
    switch (part.swing) {
      case 'legL': _e.x = run * 0.85 + (e.low ? 1.1 : 0); break;
      case 'legR': _e.x = -run * 0.85 + (e.low ? 1.1 : 0); break;
      case 'armL':
        _e.x = c.ai === 'ranged' || c.ai === 'sniper' ? 0.35 + e.aimK * 1.0 : -run * 0.7 + atk * 2.4 + (c.ai === 'melee' || c.ai === 'mole' ? 0.9 : 0.1);
        if (c.ai === 'ranged' || c.ai === 'sniper') _e.z = 0.35 * e.aimK;
        break;
      case 'armR':
        _e.x = c.ai === 'ranged' || c.ai === 'sniper' || c.ai === 'coloso' || c.ai === 'shield' ? 0.35 + e.aimK * (Math.PI / 2 - 0.35 + e.aimPitch) : run * 0.7 + atk * 2.4 + (c.ai === 'melee' || c.ai === 'mole' ? 0.9 : 0.1);
        break;
      case 'torso': if (e.openT > 0) { _e.x = 0.35 + Math.sin(time * 5) * 0.06; break; } _e.x = -e.moveK * (c.ai === 'melee' ? 0.25 : 0.1) - atk * 0.25; _e.y = run * 0.08; break;
      case 'guard': _e.x = -(1 - e.guardK) * 1.25; break;      // bajado: la plancha cae hacia delante
      case 'head': _e.x = e.aimPitch * 0.6; break;
      case 'ramHead': _e.x = e.mode === 'aim' || e.mode === 'charge' ? -0.45 : e.openT > 0 ? -0.8 : atk * -0.6; break;
      case 'rotor': _e.y = time * 38; break;
      case 'mound': _e.y = e.animPhase * 0.3; break;
      case 'spin': _e.y = time * (e.shielded ? 1.6 : 0.2); break;
      default: break;
    }
  }

  function update(list, alpha) {
    const now = game.time.now;
    for (const t in types) types[t].n = 0;
    let nl = 0;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const T = types[e.type];
      if (T.n >= T.cap) continue;
      const k = T.n++;
      interpPos(e, alpha, _p);
      const dig = e.alive ? e.digK * 1.9 : 0;                    // Topo: el cuerpo se hunde; el montículo se queda
      _p.y -= dig;
      const born = Math.min(1, e.bornT / cfg.spawnTime);
      let scale = 0.2 + 0.8 * born;
      _e.set(0, interpYaw(e, alpha), 0, 'YXZ');
      if (e.deadT > 0) {
        const f = Math.min(1, e.deadT / 0.45);
        _e.x = (Math.PI / 2) * f * f * e.fallDir;
        _p.y += 0.25 * f - Math.max(0, e.deadT - cfg.corpseTime + 0.5) * 1.5;
      } else if (e.low && !e.cfg.human) _p.y -= 0.42;
      else if (e.cfg.ai === 'matriarca') _p.y += 0.15 + Math.sin(now * 2 + i) * 0.12;
      if (e.cfg.flying && e.alive) { _p.y += Math.sin(now * 3.1 + e.animPhase * 0.2 + i) * 0.07; _e.x -= 0.18 * e.moveK; }
      if (e.type === 'exploder' && e.windT > 0) scale *= 1 + 0.18 * Math.abs(Math.sin(now * 30));
      _q.setFromEuler(_e);
      _root.compose(_p, _q, _s.setScalar(scale));
      if (e.frozenT > 0) _col.setRGB(0.5, 1.6, 3); else if (e.flash > 0) _col.setRGB(4, 2.6, 2.2); else if (e.burnT > 0) _col.setRGB(2.4, 1, 0.5); else _col.setRGB(1, 1, 1);
      T.batch.setColor(k, _col);
      if (!T.parts) { batch = T.batch; slot = k; human.pose(e, now, _root, writePart); }
      else for (let p = 0; p < T.parts.length; p++) {
        const part = T.parts[p];
        swingFor(part, e, now);
        _e.order = 'XYZ';
        _q.setFromEuler(_e);
        const hide = part.swing === 'spin' && !e.shielded;
        _p.fromArray(part.joint);
        let ps = _one;
        if (hide) ps = _s.setScalar(0.45);
        else if (part.swing === 'core') ps = _s.setScalar(e.openT > 0 ? 1 + 0.12 * Math.sin(now * 14) : 1e-3);   // solo se ve estampado
        else if (part.swing === 'mound') { _p.y += dig; ps = _s.setScalar(Math.max(1e-3, e.alive ? e.digK : 0)); }
        else if (e.digK > 0.97 && e.alive) ps = _s.setScalar(1e-3);   // enterrado: que no asome en el piso de abajo
        _j.compose(_p, _q, ps);
        _m.multiplyMatrices(_root, _j);
        T.batch.setPart(k, p, _m);
      }
      if (e.laserOn && nl < MAX_LASERS && e.alive) {
        const o = nl++ * 6;
        laserPos[o] = e.laserFrom.x; laserPos[o + 1] = e.laserFrom.y; laserPos[o + 2] = e.laserFrom.z;
        laserPos[o + 3] = e.laserTo.x; laserPos[o + 4] = e.laserTo.y; laserPos[o + 5] = e.laserTo.z;
      }
    }
    for (const t in types) types[t].batch.commit(types[t].n);
    lasers.visible = nl > 0;
    if (nl) { laserGeo.setDrawRange(0, nl * 2); laserGeo.attributes.position.needsUpdate = true; }
  }

  function dispose() {
    for (const t in types) types[t].batch.dispose();
    laserGeo.dispose(); lasers.material.dispose();
    game.scene.remove(group);
  }
  return { update, dispose };
}

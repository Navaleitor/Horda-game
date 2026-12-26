// Hit markers sobre el enemigo: uno por enemigo y disparo, en el punto del impacto, con tamaño según la
// distancia. Todo el daño que recibe un enemigo en el mismo paso (perdigones, explosión) es una sola marca.
// Cifras: config.hud.hitmarker. Aspecto: .hz-hit en styles.js. Reglas: docs/modulos/2-combate/2.1-disparo.md

import * as THREE from 'three';
import { interpPos } from '../core/loop.js';

const _w = new THREE.Vector3();
const _v = new THREE.Vector3();

export function createHitmarkers(parent, game) {
  const C = game.config.hud.hitmarker;
  const list = [];
  for (let i = 0; i < C.pool; i++) {
    const el = document.createElement('div');
    el.className = 'hz-hit';
    el.innerHTML = '<i></i><i></i><i></i><i></i>';
    parent.appendChild(el);
    list.push({ el, on: false, t: 0, life: 0, tick: -1, target: null, hits: 0, head: false, kill: false, off: new THREE.Vector3(), scale: 0 });
  }

  function hide(m) { m.on = false; m.target = null; m.el.style.opacity = '0'; }

  /** Un impacto del jugador (damage:dealt). */
  function add({ target, point, part, killed }) {
    if (!target || !target.pos) return;
    const tick = game.time.tick;
    let m = null, oldest = list[0];
    for (const q of list) {
      if (q.on && q.tick === tick && q.target === target) { m = q; break; }
      if (!q.on) { if (oldest.on) oldest = q; } else if (oldest.on && q.t > oldest.t) oldest = q;
    }
    _w.copy(point || target.pos).sub(target.pos);
    if (m) {
      m.hits++;
      m.off.addScaledVector(_w.sub(m.off), 1 / m.hits);   // centro de los perdigones
    } else {
      m = oldest;
      m.on = true; m.t = 0; m.tick = tick; m.target = target; m.hits = 1; m.head = m.kill = false;
      m.off.copy(_w);
    }
    m.head = m.head || part === 'head';
    m.kill = m.kill || !!killed;
    m.life = m.head || m.kill ? C.timeStrong : C.time;
    m.el.classList.toggle('head', m.head && !m.kill);
    m.el.classList.toggle('kill', m.kill);
  }

  /** Cada fotograma en partida: proyecta las marcas activas a la pantalla. */
  function update(dt, alpha) {
    const cam = game.camera;
    let ready = false;
    for (const m of list) {
      if (!m.on) continue;
      m.t += dt;
      if (m.t >= m.life) { hide(m); continue; }
      if (!ready) { cam.updateMatrixWorld(); ready = true; }
      const e = m.target;
      if (e.prevPos) interpPos(e, alpha, _w); else _w.copy(e.pos);
      _w.add(m.off);
      const depth = -_v.copy(_w).applyMatrix4(cam.matrixWorldInverse).z;
      if (depth < 0.1) { m.el.style.opacity = '0'; continue; }     // detrás de la cámara
      _v.copy(_w).project(cam);
      // Mismo tamaño aparente que el enemigo: encoge con la distancia y crece con el zoom.
      const zoom = Math.tan(game.config.camera.fov * Math.PI / 360) / Math.tan(cam.fov * Math.PI / 360);
      m.scale = Math.max(C.minScale, Math.min(C.maxScale, C.refDistance * zoom / depth));
      const k = m.t / m.life;
      const pop = 1 + 0.35 * Math.max(0, 1 - k / 0.6);
      m.el.style.opacity = k < 0.6 ? '1' : String((1 - k) / 0.4);
      m.el.style.transform = `translate(${((_v.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - _v.y) / 2 * innerHeight).toFixed(1)}px) scale(${(m.scale * pop).toFixed(3)})`;
    }
  }

  return { add, update, list, clear() { for (const m of list) hide(m); } };
}

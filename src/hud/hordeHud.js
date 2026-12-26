// HUD de la horda: oleada, puntos, enemigos, granadas, jefe, daño recibido, calor de torreta, marcadores.
// Dueño: ui-hud-designer. Lee los servicios 'horde', 'economy', 'forts' y 'enemies'; el DOM se toca solo si cambia algo.

import * as THREE from 'three';
import { glyph, escapeHtml } from './glyphs.js';

const N_HURT = 5, N_MARK = 10;
const _v = new THREE.Vector3();
const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export { fmt };

export function createHordeHud(parent, game) {
  const el = document.createElement('div');
  el.className = 'hz-screen hz-horde';
  el.innerHTML = `
    <div class="hz-vig"></div>
    ${'<div class="hz-hurt"><i></i></div>'.repeat(N_HURT)}
    ${'<div class="hz-mark"><b></b><span></span></div>'.repeat(N_MARK)}
    <div class="hz-wave"><div class="hz-wave-n"></div><div class="hz-wave-s"></div><div class="hz-ready"><i></i><span></span></div></div>
    <div class="hz-boss"><span></span><div><i></i></div></div>
    <div class="hz-pts"><b>0</b><small>puntos</small><div class="hz-floats"></div></div>
    <div class="hz-banner"><h2></h2><p></p></div>
    <div class="hz-heat"><span>Calor</span><div><i></i></div></div>
    <div class="hz-gren"></div>`;
  parent.appendChild(el);
  const q = (s) => el.querySelector(s);
  const waveN = q('.hz-wave-n'), waveS = q('.hz-wave-s'), ready = q('.hz-ready'), readyBar = ready.firstChild, readyTxt = ready.lastChild;
  const boss = q('.hz-boss'), bossName = q('.hz-boss span'), bossBar = q('.hz-boss i');
  const pts = q('.hz-pts b'), floats = q('.hz-floats');
  const banner = q('.hz-banner'), bH = q('.hz-banner h2'), bP = q('.hz-banner p');
  const heat = q('.hz-heat'), heatBar = q('.hz-heat i');
  const gren = q('.hz-gren'), vig = q('.hz-vig');
  const hurts = [...el.querySelectorAll('.hz-hurt')].map((e) => ({ el: e, t: 0, src: new THREE.Vector3() }));
  const marks = [...el.querySelectorAll('.hz-mark')].map((e) => ({ el: e, txt: e.lastChild, on: false, cls: '', text: '' }));
  const cache = new Map();
  let device = 'gamepad', hurtI = 0, bannerT = 0, vigK = 0;
  const offs = [];

  function text(node, v) { if (cache.get(node) !== v) { cache.set(node, v); node.innerHTML = v; } }
  function scaleX(node, k) { const v = `scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})`; if (cache.get(node) !== v) { cache.set(node, v); node.style.transform = v; } }
  function toggle(node, cls, on) { const k = cls + (on ? 1 : 0); const key = node.className; if (key.split(' ').includes(cls) !== on) { node.classList.toggle(cls, on); } return k; }

  function show(title, sub, cls = '', t = 3.2) {
    bH.textContent = title; bP.textContent = sub || '';
    banner.className = `hz-banner on ${cls}`;
    bannerT = t;
  }

  function float(txt, cls) {
    while (floats.childElementCount > 5) floats.firstChild.remove();
    const d = document.createElement('div');
    d.className = cls; d.textContent = txt;
    d.addEventListener('animationend', () => d.remove());
    floats.appendChild(d);
  }

  const REASON = { headshot: 'Cabeza', wave: 'Oleada superada', refund: 'Reembolso' };
  offs.push(
    game.events.on('points:changed', ({ total, delta, reason }) => {
      text(pts, fmt(total));
      if (!delta || reason === 'repair' || reason === 'start') return;
      float(`${delta > 0 ? '+' : '−'}${fmt(Math.abs(delta))}${REASON[reason] ? ` ${REASON[reason]}` : ''}`, delta < 0 ? 'neg' : reason === 'headshot' ? 'head' : '');
    }),
    game.events.on('wave:started', ({ n, boss: b }) => show(`Oleada ${n}`, b ? '¡Jefe en camino!' : 'Ya vienen', b ? 'boss' : '')),
    game.events.on('wave:ended', ({ n, bonus, noLoss }) => show(`Oleada ${n} superada`, `+${fmt(bonus)} puntos${noLoss ? ' · defensas intactas' : ''}`, 'good')),
    game.events.on('player:hurt', ({ amount, source }) => {
      const p = game.player;
      vigK = Math.min(1, vigK + 0.25 + (amount / p.maxHp) * 1.5);
      if (!source || !source.pos) return;
      const h = hurts[hurtI++ % N_HURT];
      h.src.copy(source.pos); h.t = 1.1;
    }),
    game.events.on('fort:destroyed', ({ fort }) => { if (game.session.mode === 'horde') float(`${fort.name} destruida`, 'neg'); }),
    game.events.on('turret:overheat', () => float('Sobrecalentada', 'neg')),
  );

  function renderReady() { readyTxt.innerHTML = `${glyph('Up', device)} Mantén para empezar ya`; }
  renderReady();

  function fixedUpdate(dt) {
    const H = game.service('horde'), E = game.service('enemies'), Fo = game.service('forts'), p = game.player;
    const ph = H.phase;
    text(waveN, `Oleada <b>${H.wave}</b><small>/${H.waves}</small>`);
    if (ph === 'prep') { const s = Math.max(0, Math.ceil(H.timer)); text(waveS, `Prepárate · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); }
    else if (ph === 'wave') text(waveS, `Enemigos · ${H.remaining}`);
    else text(waveS, ph === 'recap' ? 'Zona despejada' : '');
    toggle(ready, 'on', ph === 'prep');
    if (ph === 'prep') scaleX(readyBar, H.readyK);

    let b = null, bh = 0, bm = 0, names = '';
    for (const e of E.list) if (e.boss && e.alive) { b = e; bh += e.hp; bm += e.maxHp; names += (names ? ' + ' : '') + e.name; }
    toggle(boss, 'on', !!b);
    if (b) { text(bossName, names); scaleX(bossBar, bh / bm); toggle(boss, 'shield', b.shielded); }

    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) banner.classList.remove('on'); }
    const m = Fo.mounted;
    toggle(parent, 'hz-mounted', !!m);
    toggle(heat, 'on', !!m);
    if (m) { scaleX(heatBar, m.heat); toggle(heat, 'over', m.overT > 0); }
    if (p) text(gren, `${glyph('LB', device)} <b>${p.grenades}</b><small>/${p.grenadeMax} granadas</small>`);

    vigK = Math.max(0, vigK - dt * 0.9);
    const low = p ? Math.max(0, 0.5 - p.hp / p.maxHp) * 1.6 : 0;
    const o = Math.min(0.9, Math.max(vigK * 0.7, low)).toFixed(2);
    if (cache.get(vig) !== o) { cache.set(vig, o); vig.style.opacity = o; }
  }

  function setMark(i, x, y, text_, cls, k) {
    const mk = marks[i];
    if (!mk.on) { mk.on = true; mk.el.style.display = 'block'; }
    if (mk.cls !== cls) { mk.cls = cls; mk.el.className = `hz-mark ${cls}`; }
    if (mk.text !== text_) { mk.text = text_; mk.txt.innerHTML = escapeHtml(text_); }
    mk.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    mk.el.style.setProperty('--k', k == null ? 0 : k.toFixed(2));
  }

  /** Por frame: marcadores en pantalla y dirección del daño. */
  function update(dt) {
    const cam = game.camera, W = window.innerWidth, Hh = window.innerHeight;
    const E = game.service('enemies'), Fo = game.service('forts'), H = game.service('horde');
    let n = 0;
    const place = (pos, dy, txt, cls, clampEdge, k) => {
      if (n >= N_MARK) return;
      _v.set(pos.x, pos.y + dy, pos.z).applyMatrix4(cam.matrixWorldInverse);
      const behind = _v.z > -0.1;
      _v.applyMatrix4(cam.projectionMatrix);
      let x = _v.x, y = _v.y;
      if (behind) { x = -x; y = -1; }
      const off = behind || Math.abs(x) > 0.94 || Math.abs(y) > 0.9;
      if (off && !clampEdge) return;
      if (off) { const s = Math.max(Math.abs(x) / 0.94, Math.abs(y) / 0.85, 1e-3); x /= s; y /= s; }
      setMark(n++, (x * 0.5 + 0.5) * W, (-y * 0.5 + 0.5) * Hh, txt, cls, k);
    };
    const p = game.player;
    if (p && H.phase === 'wave' && H.remaining <= game.config.horde.markLast) {
      for (const e of E.list) if (e.alive) place(e.pos, e.height + 0.4, `${Math.round(Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z))} m`, 'foe', true);
    }
    if (p && (H.phase === 'prep' || H.phase === 'recap') && !Fo.ui) {
      const f = game.service('level').data.fabricator.pos;
      const d = Math.hypot(f[0] - p.pos.x, f[2] - p.pos.z);
      if (d > 4.5) { _f.set(f[0], f[1], f[2]); place(_f, 2.6, `Fabricador ${Math.round(d)} m`, 'fab', true); }
    }
    for (const f of Fo.list) {
      const d = p ? Math.hypot(f.pos.x - p.pos.x, f.pos.z - p.pos.z) : 99;
      const k = f.alive ? f.hp / f.maxHp : 0;
      if (f.alive ? k < 0.5 || (d < 7 && k < 0.98) : d < 14) place(f.pos, f.height + 0.35, f.alive ? '' : '✕', f.alive ? (k < 0.35 ? 'fort crit' : 'fort') : 'fort dead', false, k);
    }
    for (let i = n; i < N_MARK; i++) if (marks[i].on) { marks[i].on = false; marks[i].el.style.display = 'none'; }

    for (const h of hurts) {
      if (h.t <= 0) continue;
      h.t -= dt;
      if (p) {
        const e = cam.matrixWorld.elements;
        const dx = h.src.x - p.pos.x, dz = h.src.z - p.pos.z;
        const right = dx * e[0] + dz * e[2], fwd = -(dx * e[8] + dz * e[10]);
        h.el.style.transform = `rotate(${Math.atan2(right, fwd)}rad)`;
      }
      h.el.style.opacity = Math.max(0, Math.min(1, h.t)).toFixed(2);
    }
  }
  const _f = new THREE.Vector3();

  return {
    el, fixedUpdate, update,
    show() { el.classList.add('on'); }, hide() { el.classList.remove('on'); },
    setDevice(d) { device = d; renderReady(); },
    dispose() { for (const o of offs) o(); el.remove(); },
  };
}

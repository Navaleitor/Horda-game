// Fabricador (tienda por pestañas), menú de la pieza y pantalla de fin. Dueño: ui-hud-designer.
// Solo pinta y navega: compra con economy.buy(id) y actúa con forts.act(fort, id).

import { NAV } from './nav.js';
import { glyph, escapeHtml } from './glyphs.js';
import { fmt } from './hordeHud.js';

const pips = (n, max) => `<span class="hz-pips">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;

export function createShopMenu(parent, game, onClose) {
  const el = document.createElement('div');
  el.className = 'hz-screen hz-shop';
  parent.appendChild(el);
  let tab = 0, row = 0, device = 'gamepad', tabs = [], msg = '';

  function render() {
    const E = game.service('economy');
    tabs = E.catalog();
    const items = tabs[tab].items;
    row = Math.max(0, Math.min(items.length - 1, row));
    const it = items[row];
    const max = game.config.forts.maxLevel;
    el.innerHTML = `<div class="hz-panel hz-shop-box"><div class="hz-hazard"></div>
      <header><h2>Fabricador</h2><div class="hz-shop-pts"><b>${fmt(E.points)}</b> puntos</div></header>
      <nav>${glyph('LB', device, 'ui')}${tabs.map((t, i) => `<span data-tab="${i}" class="${i === tab ? 'on' : ''}">${t.name}</span>`).join('')}${glyph('RB', device, 'ui')}</nav>
      <div class="hz-shop-body"><ul>${items.map((x, i) => `<li data-row="${i}" class="${i === row ? 'focus' : ''} ${x.enabled ? '' : 'off'}">
          <div><strong>${escapeHtml(x.name)}</strong><small>${escapeHtml(x.tag || '')}</small></div>
          ${x.unlocked ? pips(x.unlocked, max) : x.levels ? pips(x.level, x.levels) : ''}
          <em>${x.cost ? fmt(x.cost) : '—'}</em></li>`).join('')}</ul>
        <aside>${detail(it, E, max)}</aside></div>
      <footer><span class="hz-fi">${glyph('A', device, 'ui')} ${it.kind === 'fort' ? 'Construir y cargar' : 'Comprar'}</span><span class="hz-fi">${glyph('B', device, 'ui')} Cerrar</span><span class="hz-shop-msg">${escapeHtml(msg || it.reason || '')}</span></footer></div>`;
  }

  function detail(it, E, max) {
    let h = `<h3>${escapeHtml(it.name)}</h3><p>${escapeHtml(it.desc)}</p>`;
    if (it.fortType) {
      const T = game.config.forts.types[it.fortType];
      h += '<ol>';
      for (let l = 1; l <= max; l++) h += `<li class="${l <= E.unlocked[it.fortType] ? 'on' : ''}"><b>Nv${l} ${escapeHtml(T.levels[l].name)}</b><small>${escapeHtml(E.levelLine(it.fortType, l))}</small></li>`;
      h += `</ol><p class="hz-dim">${it.kind === 'unlock' ? 'Desbloquear un nivel permite mejorar cada pieza de este tipo desde su menú.' : 'Sale en Nv1. Colócala y mejórala allí mismo.'}</p>`;
    }
    return h;
  }

  function buy() {
    const it = tabs[tab].items[row];
    const r = game.service('economy').buy(it.id);
    msg = r ? '' : it.reason;
    if (game.service('forts').ui) render();
  }

  function handle(nav, tabDir) {
    if (nav & NAV.BACK) { onClose(); return; }
    let ch = false;
    if (nav & NAV.UP) { row = (row + tabs[tab].items.length - 1) % tabs[tab].items.length; ch = true; }
    else if (nav & NAV.DOWN) { row = (row + 1) % tabs[tab].items.length; ch = true; }
    const d = tabDir || (nav & NAV.RIGHT ? 1 : nav & NAV.LEFT ? -1 : 0);
    if (d) { tab = (tab + d + tabs.length) % tabs.length; row = 0; ch = true; }
    if (ch) { msg = ''; render(); }
    if (nav & NAV.CONFIRM) buy();
  }

  el.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab]'), r = e.target.closest('[data-row]');
    if (t) { tab = +t.dataset.tab; row = 0; msg = ''; render(); }
    else if (r) { const same = row === +r.dataset.row; row = +r.dataset.row; if (same) buy(); else { msg = ''; render(); } }
    else if (!e.target.closest('.hz-shop-box')) onClose();
  });

  return {
    el, handle,
    open() { msg = ''; render(); el.classList.add('on'); },
    close() { el.classList.remove('on'); },
    /** Los puntos cambian con la tienda abierta (bajas de las centinelas). */
    refresh() { if (el.classList.contains('on')) render(); },
    setDevice(d) { device = d; if (el.classList.contains('on')) render(); },
    get state() { return { tab: tabs[tab] && tabs[tab].id, row, item: tabs[tab] && tabs[tab].items[row] && tabs[tab].items[row].id }; },
  };
}

export function createFortMenu(parent, game, onClose) {
  const el = document.createElement('div');
  el.className = 'hz-screen hz-fort';
  parent.appendChild(el);
  let fort = null, row = 0, device = 'gamepad', opts = [];

  function render() {
    const F = game.service('forts'), E = game.service('economy'), C = game.config.forts;
    opts = F.options(fort);
    row = Math.max(0, Math.min(opts.length - 1, row));
    const next = fort.alive && fort.level < C.maxLevel ? fort.level + 1 : 0;
    el.innerHTML = `<div class="hz-panel hz-fort-box"><div class="hz-hazard"></div>
      <header><h3>${escapeHtml(fort.name)} <b>Nv${fort.level}</b> ${pips(fort.level, C.maxLevel)}</h3><div class="hz-shop-pts"><b>${fmt(E.points)}</b> puntos</div></header>
      <div class="hz-fort-hp"><i style="transform:scaleX(${(fort.alive ? fort.hp / fort.maxHp : 0).toFixed(3)})"></i><span>${Math.ceil(fort.hp)} / ${fort.maxHp}</span></div>
      <p><b>${escapeHtml(fort.stats.name)}</b> ${escapeHtml(E.levelLine(fort.type, fort.level))}</p>
      ${next ? `<p class="hz-next"><b>Nv${next}</b> ${escapeHtml(E.levelLine(fort.type, next))}</p>` : ''}
      <ul>${opts.map((o, i) => `<li data-row="${i}" class="${i === row ? 'focus' : ''} ${o.enabled ? '' : 'off'}"><div><strong>${escapeHtml(o.label)}</strong><small>${escapeHtml(o.reason)}</small></div><em>${o.cost ? fmt(o.cost) : ''}</em></li>`).join('')}</ul>
      <footer><span class="hz-fi">${glyph('A', device, 'ui')} Elegir</span><span class="hz-fi">${glyph('B', device, 'ui')} Cerrar</span></footer></div>`;
  }
  function choose() { const o = opts[row]; if (o && o.enabled) { game.service('forts').act(fort, o.id); if (game.service('forts').ui) render(); } }
  function handle(nav) {
    if (nav & NAV.BACK) { onClose(); return; }
    if (nav & NAV.UP) { row = (row + opts.length - 1) % opts.length; render(); }
    else if (nav & NAV.DOWN) { row = (row + 1) % opts.length; render(); }
    if (nav & NAV.CONFIRM) choose();
  }
  el.addEventListener('click', (e) => {
    const r = e.target.closest('[data-row]');
    if (r) { row = +r.dataset.row; render(); choose(); } else if (!e.target.closest('.hz-fort-box')) onClose();
  });
  return {
    el, handle,
    open(f) { fort = f; row = 0; render(); el.classList.add('on'); },
    close() { el.classList.remove('on'); fort = null; },
    refresh() { if (fort) render(); },
    setDevice(d) { device = d; if (fort) render(); },
  };
}

export function createEndScreen(parent, game, { onRetry, onQuit }) {
  const el = document.createElement('div');
  el.className = 'hz-screen hz-pause hz-end';
  parent.appendChild(el);
  let items = [], idx = 0, on = false, device = 'gamepad', won = false;

  function render() {
    const H = game.service('horde'), E = game.service('economy'), s = H.stats;
    items = won ? [{ t: 'Volver al menú', fn: onQuit }] : [{ t: `Reintentar la oleada ${H.wave}`, fn: onRetry }, { t: 'Salir al menú', fn: onQuit }];
    const mm = Math.floor(s.time / 60), ss = Math.floor(s.time % 60);
    el.innerHTML = `<div class="hz-modal hz-panel hz-end-box ${won ? 'won' : ''}"><div class="hz-hazard"></div>
      <h2>${won ? 'Horda derrotada' : 'Has caído'}</h2>
      <p>${won ? `Sobreviviste a las ${H.waves} oleadas en ${game.config.difficulties[game.session.difficulty].name}.` : `La oleada ${H.wave} te superó. Vuelves a la preparación con lo que tenías.`}</p>
      <dl><div><dt>Bajas</dt><dd>${fmt(s.kills)}</dd></div><div><dt>A la cabeza</dt><dd>${fmt(s.headshots)}</dd></div><div><dt>Puntos ganados</dt><dd>${fmt(E.earned)}</dd></div><div><dt>Tiempo</dt><dd>${mm}:${String(ss).padStart(2, '0')}</dd></div></dl>
      <div class="hz-pause-list">${items.map((it, i) => `<div class="hz-item ${i === idx ? 'focus' : ''}" data-i="${i}">${i === idx ? glyph('A', device, 'ui') : ''}${it.t}</div>`).join('')}</div></div>`;
  }
  el.addEventListener('click', (e) => { const i = e.target.closest('[data-i]'); if (i) items[+i.dataset.i].fn(); });
  return {
    el,
    get on() { return on; },
    open(victory) { won = victory; idx = 0; on = true; render(); el.classList.add('on'); },
    close() { on = false; el.classList.remove('on'); },
    setDevice(d) { device = d; if (on) render(); },
    handle(nav) {
      if (nav & (NAV.UP | NAV.DOWN)) { idx = (idx + (nav & NAV.UP ? items.length - 1 : 1)) % items.length; render(); }
      if (nav & NAV.CONFIRM) items[idx].fn();
    },
  };
}

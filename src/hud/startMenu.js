// Menú de inicio: clase + dificultad + Empezar (+ Controles). Dueño: ui-hud-designer.
// Navegación: ↑/↓ cambia de fila; ←/→ cambia la opción de la fila; A avanza
// (Clase → Dificultad → Empezar → emite); B retrocede una fila.
// Textos informativos: los números de balance (multiplicadores, colores) se leen de config.

import { NAV } from './nav.js';
import { glyph, hexColor, escapeHtml } from './glyphs.js';

// Ventaja permanente de cada clase (cifras: config.classes[id].perks).
const pct = (k) => `${Math.round(Math.abs(k - 1) * 100)} %`;
const CLASS_INFO = {
  medic: (k) => ['Aguanta más', [`+${pct(k.maxHp)} de vida máxima`, `Regeneras un ${pct(k.regen)} más rápido`]],
  support: (k) => ['Munición y granadas', [`+${pct(k.reserve)} de munición de reserva`, `+${k.grenades} granadas`]],
  engineer: (k) => ['Defensas', [`Construir y mejorar cuesta un ${pct(k.fortCost)} menos`, `Defensas con +${pct(k.fortHp)} de vida`, `Reparas un ${pct(k.repair)} más rápido`]],
  recon: (k) => ['Precisión y movilidad', [`+${pct(k.speed)} de velocidad`, `+${pct(k.headshot)} de daño a la cabeza`]],
};

export const ROWS = ['class', 'difficulty', 'actions'];

function fmtMult(v) {
  return '×' + String(Math.round(v * 100) / 100).replace('.', ',');
}

export function createStartMenu(parent, game, { onStart, onControls }) {
  const cfg = game.config;
  const saved = game.hasService('horde') ? game.service('horde').saved() : null;
  const actions = [];
  if (saved) actions.push({ id: 'continue', label: `Continuar · oleada ${saved.wave}`, sub: `${cfg.classes[saved.classId].name} · ${cfg.difficulties[saved.difficulty].name}`,
    fn: () => onStart(saved.classId, saved.difficulty, 'horde', saved.json) });
  actions.push(
    { id: 'start', label: saved ? 'Nueva partida' : 'Empezar', fn: () => onStart(classIds[state.classIndex], diffIds[state.diffIndex], 'horde') },
    { id: 'range', label: 'Campo de tiro', fn: () => onStart(classIds[state.classIndex], diffIds[state.diffIndex], 'range') },
    { id: 'controls', label: 'Controles', fn: () => onControls() },
  );
  const classIds = cfg.classOrder.slice();
  const diffIds = cfg.difficultyOrder.slice();

  // Foco inicial en "Empezar": la clase y la dificultad están preseleccionadas y a la vista
  // (↑ para cambiarlas). Un solo A / Enter arranca (lo espera scripts/smoke.mjs).
  const state = {
    row: 2,
    btn: 0,
    classIndex: 0,
    diffIndex: Math.max(0, diffIds.indexOf(cfg.defaultDifficulty)),
  };

  const el = document.createElement('div');
  el.className = 'hz-screen hz-menu';
  parent.appendChild(el);

  let rowEls = [];
  let cardEls = [];
  let diffEls = [];
  let btnEls = [];
  let footer = null;
  let device = 'gamepad';

  function build() {
    let cards = '';
    for (let i = 0; i < classIds.length; i++) {
      const id = classIds[i];
      const c = cfg.classes[id] || { name: id, color: 0x888888 };
      const [role, perks] = CLASS_INFO[id](c.perks);
      cards += `<div class="hz-card" data-i="${i}" style="--cc:${hexColor(c.color)}">
        <span class="hz-tick"></span>
        <h3>${escapeHtml(c.name)}</h3>
        <div class="hz-role">${escapeHtml(role)}</div>
        ${perks.map((t) => `<div class="hz-kv">${escapeHtml(t)}</div>`).join('')}
      </div>`;
    }
    let diffs = '';
    for (let i = 0; i < diffIds.length; i++) {
      const d = cfg.difficulties[diffIds[i]];
      diffs += `<div class="hz-diff" data-i="${i}">
        <h3>${escapeHtml(d.name)}</h3>
        <div class="hz-mult"><span>HP enemigo <b>${fmtMult(d.enemyHp)}</b></span>
          <span>Daño enemigo <b>${fmtMult(d.enemyDamage)}</b></span><span>Puntos <b>${fmtMult(d.points)}</b></span></div>
      </div>`;
    }
    const lr = `${glyph('Left', device, 'ui')}${glyph('Right', device, 'ui')}<span>Cambiar</span>`;
    el.innerHTML = `
      <div class="hz-menu-inner">
        <div class="hz-title"><h1>HORDA</h1><div class="hz-hazard"></div><p>Modo Horda · Puesto Avanzado</p></div>
        <div class="hz-row" data-row="0">
          <div class="hz-row-head"><span class="hz-num">1</span><span class="hz-label">Clase</span><span class="hz-hint">${lr}</span></div>
          <div class="hz-cards">${cards}</div>
        </div>
        <div class="hz-row" data-row="1">
          <div class="hz-row-head"><span class="hz-num">2</span><span class="hz-label">Dificultad</span><span class="hz-hint">${lr}</span></div>
          <div class="hz-diffs">${diffs}</div>
        </div>
        <div class="hz-actions">
${actions.map((x, i) => `<div class="hz-btn ${i === 0 ? 'primary' : ''}" data-btn="${i}">${i === 0 ? glyph('A', device, 'ui') : ''}<span>${escapeHtml(x.label)}${x.sub ? `<small>${escapeHtml(x.sub)}</small>` : ''}</span></div>`).join('')}
        </div>
        <div class="hz-note"><b>${cfg.horde.waves} oleadas</b>, jefe cada ${cfg.horde.bosses.every}. Elimina robots para ganar puntos y gástalos en el fabricador: coloca defensas, desbloquea niveles y mejóralas.</div>
      </div>
      <div class="hz-footer">
        <span class="hz-fi">${glyph('A', device, 'ui')} Seleccionar</span>
        <span class="hz-fi">${glyph('B', device, 'ui')} Atrás</span>
        <span class="hz-fi">${glyph('DPad', device, 'ui')}${device === 'keyboard' ? '' : glyph('LS', device, 'ui')} Navegar</span>
      </div>`;
    rowEls = Array.from(el.querySelectorAll('.hz-row'));
    cardEls = Array.from(el.querySelectorAll('.hz-card'));
    diffEls = Array.from(el.querySelectorAll('.hz-diff'));
    btnEls = Array.from(el.querySelectorAll('.hz-btn'));
    footer = el.querySelector('.hz-footer');
    refresh();
  }

  function refresh() {
    for (let i = 0; i < rowEls.length; i++) rowEls[i].classList.toggle('focus', state.row === i);
    for (let i = 0; i < btnEls.length; i++) btnEls[i].classList.toggle('focus', state.row === 2 && state.btn === i);
    for (let i = 0; i < cardEls.length; i++) cardEls[i].classList.toggle('sel', state.classIndex === i);
    for (let i = 0; i < diffEls.length; i++) diffEls[i].classList.toggle('sel', state.diffIndex === i);
  }

  function confirm() {
    if (state.row === 2) { actions[state.btn].fn(); return; }
    state.row++;
    refresh();
  }

  /** Procesa las banderas NAV de este paso. */
  function handle(nav) {
    if (!nav) return;
    if (nav & (NAV.UP | NAV.BACK)) state.row = Math.max(0, state.row - 1);
    else if (nav & NAV.DOWN) state.row = Math.min(2, state.row + 1);
    const d = nav & NAV.LEFT ? -1 : nav & NAV.RIGHT ? 1 : 0;
    if (d) {
      if (state.row === 0) state.classIndex = (state.classIndex + d + classIds.length) % classIds.length;
      else if (state.row === 1) state.diffIndex = Math.max(0, Math.min(diffIds.length - 1, state.diffIndex + d));
      else state.btn = Math.max(0, Math.min(actions.length - 1, state.btn + d));
    }
    refresh();
    if (nav & NAV.CONFIRM) confirm();
  }

  // Ratón (comodidad de escritorio; el flujo principal es el mando).
  el.addEventListener('click', (e) => {
    const card = e.target.closest('.hz-card');
    const diff = e.target.closest('.hz-diff');
    const btn = e.target.closest('.hz-btn');
    if (card) { state.row = 0; state.classIndex = +card.dataset.i; refresh(); }
    else if (diff) { state.row = 1; state.diffIndex = +diff.dataset.i; refresh(); }
    else if (btn) { state.row = 2; state.btn = +btn.dataset.btn; refresh(); confirm(); }
  });

  function setDevice(d) {
    if (d === device) return;
    device = d;
    build();
  }

  build();

  return {
    el,
    state,
    handle,
    setDevice,
    show() { el.classList.add('on'); },
    hide() { el.classList.remove('on'); },
    get rowName() { return state.row === 2 ? actions[state.btn].id : ROWS[state.row]; },
    get classId() { return classIds[state.classIndex]; },
    get difficulty() { return diffIds[state.diffIndex]; },
    select(classId, difficulty) {
      const ci = classIds.indexOf(classId);
      const di = diffIds.indexOf(difficulty);
      if (ci >= 0) state.classIndex = ci;
      if (di >= 0) state.diffIndex = di;
      refresh();
    },
    footer: () => footer,
  };
}

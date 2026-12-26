// Sistema HUD (alwaysRun). Dueño: ui-hud-designer.
// Pantallas: menú de inicio (clase + dificultad), HUD en partida, pausa, panel de controles, prompts.
// Contrato: docs/arquitectura.md §3. Emite 'menu:start' y 'game:pauseToggle' (único emisor).
//
// Entrada: servicio 'input' (acciones uiUp/uiDown/uiLeft/uiRight/uiConfirm/uiBack/pause, 'aim',
// input.device). Respaldo propio de teclado en menús (flechas, Enter, Retroceso, Esc); se combina
// por OR con el servicio en el mismo paso fijo, así una misma tecla nunca cuenta dos veces.
//
// DOM (dentro de #ui-root):
//   div.hz                       raíz (escala de fuente por altura de ventana; .hz-paused en pausa)
//     div.hz-screen.hz-game      HUD en partida (hud.js)
//     div.hz-prompts             prompts contextuales (prompts.js)
//     div.hz-screen.hz-menu      menú de inicio (startMenu.js)
//     div.hz-screen.hz-pause     pausa + confirmación de salida (pauseMenu.js)
//     div.hz-screen.hz-pause     panel de controles E-Day (pauseMenu.js → createControlsPanel)

import { injectStyles, removeStyles } from './styles.js';
import { reloadWithMap, takePendingStart } from '../core/mapChoice.js';
import { NAV } from './nav.js';
import { createStartMenu } from './startMenu.js';
import { createPauseMenu, createControlsPanel } from './pauseMenu.js';
import { createGameHud } from './hud.js';
import { createPrompts } from './prompts.js';
import { createHordeHud } from './hordeHud.js';
import { createShopMenu, createFortMenu, createEndScreen } from './shopMenu.js';

const KEY_NAV = {
  ArrowUp: NAV.UP, ArrowDown: NAV.DOWN, ArrowLeft: NAV.LEFT, ArrowRight: NAV.RIGHT,
  Enter: NAV.CONFIRM, NumpadEnter: NAV.CONFIRM, Backspace: NAV.BACK,
};

export default function create() {
  let game = null;
  let input = null;
  let root = null;
  let startMenu = null;
  let pauseMenu = null;
  let controls = null;
  let gameHud = null;
  let prompts = null;
  let horde = null, shop = null, fortMenu = null, end = null;
  let panel = null;             // panel abierto en partida: shop | fortMenu | null
  let panelTick = 0;            // se ignora la entrada del paso en que se abre
  let endT = -1, panelRefreshT = 0;
  const offs = [];

  let keyNav = 0;               // banderas del respaldo de teclado, se consumen en fixedUpdate
  let device = 'gamepad';
  // Sub-pantalla: 'menu' | 'menuControls' | 'hud' | 'pause' | 'pauseControls' | 'loading'
  let screen = 'loading';
  let pending = null;           // arranque pendiente tras cambiar de mapa
  let started = false;          // menu:start ya emitido (evita dobles)

  function setScreen(s) {
    if (s === screen) return;
    const prev = screen;
    screen = s;
    if (s === 'menu') startMenu.show(); else startMenu.hide();
    if (s === 'pause') pauseMenu.show(prev !== 'pauseControls'); else pauseMenu.hide();
    if (s === 'menuControls' || s === 'pauseControls') controls.show(); else controls.hide();
  }

  function onState({ state }) {
    root.classList.toggle('hz-paused', state === 'paused');
    if (state === 'menu') setScreen('menu');
    else if (state === 'playing') setScreen('hud');
    else if (state === 'paused') setScreen('pause');
    else setScreen('loading');
    const inGame = state === 'playing' || state === 'paused';
    if (inGame) gameHud.show(); else gameHud.hide();
    if (inGame && game.session.mode === 'horde') horde.show(); else horde.hide();
    prompts.el.style.display = state === 'playing' ? '' : 'none';
  }

  function emitStart(classId, difficulty, mode = 'horde', save = null, map = game.service('level').data.id) {
    if (started || game.state !== 'menu') return;
    // Otro mapa: recarga con él y la partida arranca sola al volver (ver runPending).
    if (map !== game.service('level').data.id) { started = true; setScreen('loading'); reloadWithMap(map, { classId, difficulty, mode, resume: !!save }); return; }
    started = true;
    gameHud.setClass(classId);
    const d = game.config.difficulties[difficulty];
    const c = game.config.classes[classId];
    pauseMenu.setInfo(`${c ? c.name : classId} · ${mode === 'horde' ? (d ? d.name : difficulty) : 'Campo de tiro'}`);
    lockPointer();
    game.events.emit('menu:start', { classId, difficulty, mode, save });
  }

  /** Arranque pedido antes de recargar para cambiar de mapa. */
  function runPending() {
    const p = pending;
    pending = null;
    const C = game.config;
    if (p.resume) { const s = game.service('horde').saved(); if (s) emitStart(s.classId, s.difficulty, 'horde', s.json); return; }
    if (C.classes[p.classId] && C.difficulties[p.difficulty]) emitStart(p.classId, p.difficulty, p.mode);
  }

  /** Con teclado, captura el ratón sin esperar al primer clic (que dispararía). */
  function lockPointer() {
    if (device !== 'keyboard') return;
    try { const p = game.renderer.domElement.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (_) { /* sin gesto */ }
  }

  function openPanel(u) {
    panel = u.kind === 'shop' ? shop : fortMenu;
    panel.open(u.fort);
    panelTick = game.time.tick;
    if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
  }
  function closePanel() {
    if (!panel) return;
    panel.close();
    panel = null;
    if (game.state === 'playing' && game.player && game.player.alive) lockPointer();
  }
  function onPhase({ phase }) {
    if (phase === 'dead' || phase === 'victory') { endT = 1.8; return; }
    endT = -1;
    if (end.on) { end.close(); lockPointer(); }
  }

  function togglePause() {
    if (game.state === 'playing' || game.state === 'paused') game.events.emit('game:pauseToggle', {});
  }

  function onPointerLock() {
    if (!document.pointerLockElement && game.state === 'playing' && !panel && !end.on && game.player && game.player.alive) togglePause();
  }

  function onKey(e) {
    if (e.code === 'Escape') {
      keyNav |= game.state === 'menu' ? NAV.BACK : NAV.PAUSE;
      return;
    }
    const st = game.state;
    if (st !== 'menu' && st !== 'paused') return;
    const f = KEY_NAV[e.code];
    if (!f) return;
    if (e.repeat && (f & (NAV.CONFIRM | NAV.BACK))) return;
    keyNav |= f;
    e.preventDefault();
  }

  function readNav() {
    let nav = keyNav;
    keyNav = 0;
    if (input) {
      if (input.pressed('pause')) nav |= NAV.PAUSE;
      const st = game.state;
      if (st === 'menu' || st === 'paused' || panel || end.on) {
        if (input.pressed('uiUp')) nav |= NAV.UP;
        if (input.pressed('uiDown')) nav |= NAV.DOWN;
        if (input.pressed('uiLeft')) nav |= NAV.LEFT;
        if (input.pressed('uiRight')) nav |= NAV.RIGHT;
        if (input.pressed('uiConfirm')) nav |= NAV.CONFIRM;
        if (input.pressed('uiBack')) nav |= NAV.BACK;
      }
    }
    return nav;
  }

  function syncDevice() {
    const d = input && input.device ? input.device : 'gamepad';
    if (d === device) return;
    device = d;
    startMenu.setDevice(d);
    pauseMenu.setDevice(d);
    controls.setDevice(d);
    gameHud.setDevice(d);
    prompts.setDevice(d);
    horde.setDevice(d); shop.setDevice(d); fortMenu.setDevice(d); end.setDevice(d);
  }

  const debugApi = {
    get screen() { return screen; },
    get device() { return device; },
    get selection() {
      return {
        row: startMenu.rowName,
        map: startMenu.mapId,
        classId: startMenu.classId,
        difficulty: startMenu.difficulty,
        pauseItem: pauseMenu.itemId,
      };
    },
    get prompts() { return prompts.list(); },
    get weapon() {
      const s = gameHud.st;
      return { weaponId: s.weaponId, slot: s.slot, mag: s.mag, reserve: s.reserve, reloading: s.reloading,
        reloadResult: s.reloadResult, slots: s.slots.slice() };
    },
    get hp() { return { hp: gameHud.st.hp, maxHp: gameHud.st.maxHp }; },
    get aiming() { return gameHud.st.aiming; },
    get crouched() { return gameHud.st.crouched && !gameHud.st.inCover; },
    /** Instantánea serializable para Playwright. */
    state() {
      return { screen, device, selection: debugApi.selection, prompts: debugApi.prompts, weapon: debugApi.weapon,
        hp: debugApi.hp, aiming: debugApi.aiming, crouched: debugApi.crouched };
    },
    select(classId, difficulty) { startMenu.select(classId, difficulty); },
    get panel() { return panel === shop && shop ? 'shop' : panel ? 'fort' : end && end.on ? 'end' : null; },
    get shop() { return shop.state; },
  };

  return {
    name: 'hud',
    alwaysRun: true,
    init(g) {
      game = g;
      input = game.hasService('input') ? game.service('input') : null;
      injectStyles();
      const host = document.getElementById('ui-root');
      root = document.createElement('div');
      root.className = 'hz';
      const hc = game.config.hud || {};
      if (hc.promptFade != null) root.style.setProperty('--prompt-fade', hc.promptFade + 's');
      host.appendChild(root);

      gameHud = createGameHud(root, game);
      horde = createHordeHud(root, game);
      prompts = createPrompts(root);
      const closeUi = () => game.service('forts').closeUi();
      shop = createShopMenu(root, game, closeUi);
      fortMenu = createFortMenu(root, game, closeUi);
      end = createEndScreen(root, game, { onRetry: () => game.service('horde').retry(), onQuit: () => location.reload() });
      offs.push(game.events.on('ui:open', openPanel));
      offs.push(game.events.on('ui:close', closePanel));
      offs.push(game.events.on('horde:phase', onPhase));
      startMenu = createStartMenu(root, game, {
        onStart: emitStart,
        onControls: () => setScreen('menuControls'),
      });
      pauseMenu = createPauseMenu(root, {
        onResume: togglePause,
        onControls: () => setScreen('pauseControls'),
        onQuit: () => { location.reload(); },
      });
      controls = createControlsPanel(root);
      controls.onClick(() => setScreen(game.state === 'menu' ? 'menu' : 'pause'));

      gameHud.hide();
      prompts.el.style.display = 'none';
      device = '';
      syncDevice();

      offs.push(game.events.on('game:state', onState));
      offs.push(game.events.on('view:resize', () => startMenu.fit()));
      offs.push(game.events.on('prompt:show', (p) => prompts.show(p)));
      offs.push(game.events.on('prompt:hide', (p) => prompts.hide(p)));
      offs.push(game.events.on('menu:start', ({ classId }) => { started = true; gameHud.setClass(classId); }));

      window.addEventListener('keydown', onKey);
      // Esc suelta el ratón antes de llegar como tecla: perder la captura en partida = pausa.
      document.addEventListener('pointerlockchange', onPointerLock);
      game.debug.register('hud', debugApi);
      onState({ state: game.state });
      pending = takePendingStart();
    },

    fixedUpdate(dt) {
      if (!input && game.hasService('input')) input = game.service('input');
      syncDevice();
      const nav = readNav();
      const st = game.state;

      if (st === 'playing') {
        if (end.on) { end.handle(nav); return; }
        if (panel) {
          if (game.time.tick > panelTick) {
            const dir = input.pressed('uiTabNext') ? 1 : input.pressed('uiTabPrev') ? -1 : 0;
            panel.handle(nav & NAV.PAUSE ? nav | NAV.BACK : nav, dir);
          }
          if (panel) { panelRefreshT -= dt; if (panelRefreshT <= 0) { panelRefreshT = 0.5; panel.refresh(); } }
        } else if (nav & NAV.PAUSE) { togglePause(); return; }
        if (game.session.mode === 'horde') {
          horde.fixedUpdate(dt);
          if (endT > 0) { endT -= dt; if (endT <= 0) { end.open(game.service('horde').phase === 'victory'); if (document.pointerLockElement) document.exitPointerLock(); } }
        }
        gameHud.fixedUpdate(dt, input ? !!input.down('aim') : false);
        return;
      }
      if (st === 'paused') {
        if (nav & NAV.PAUSE) { togglePause(); return; }
        if (screen === 'pauseControls') { if (controls.handle(nav)) setScreen('pause'); }
        else pauseMenu.handle(nav);
        return;
      }
      if (st === 'menu') {
        if (pending) { runPending(); return; }
        if (screen === 'menuControls') { if (controls.handle(nav)) setScreen('menu'); }
        else startMenu.handle(nav);
      }
    },

    update(dt, alpha) {
      if (game.state !== 'playing') return;
      gameHud.update(dt, alpha);
      if (game.session.mode === 'horde') horde.update(dt);
    },

    dispose() {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerlockchange', onPointerLock);
      for (const off of offs) off();
      offs.length = 0;
      if (gameHud) gameHud.dispose();
      if (root) root.remove();
      removeStyles();
    },
  };
}

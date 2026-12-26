// Modo Horda: preparación → oleada → recompensa … hasta la 50, derrota con reintento y guardado.
// Dueño: gameplay-programmer. Solo actúa con game.session.mode === 'horde' (el campo de tiro usa 'range').
//
// Servicio 'horde': phase ('idle'|'prep'|'wave'|'recap'|'dead'|'victory'), wave, timer, remaining, ready(), retry().

import { composeWave, groupOf, scalingOf, maxAliveOf, spawnIntervalOf, bonusOf, bossesOf } from '../waves/waveTable.js';

export default function create() {
  let game = null, H = null;
  const offs = [];
  let phase = 'idle', wave = 0, timer = 0, queue = [], spawnT = 0, readyT = 0;
  let snapshot = null;             // estado al empezar la preparación (reintento / guardado)
  let fortsLost = 0;
  let packDoor = null, packLeft = 0;   // puerta por la que está entrando un grupo y cuántos le faltan
  let lastSent = false;            // ya se avisó de que quedan los últimos
  let pendingRetry = false;
  const stats = { kills: 0, headshots: 0, time: 0, retries: 0 };

  const svc = (n) => game.service(n);
  const emitPhase = () => game.events.emit('horde:phase', { phase, wave, timer });

  /** Una partida guardada por mapa. Puesto Avanzado conserva la clave antigua: las partidas viejas siguen abriendo ahí. */
  const saveKeyOf = (map) => (map === 'outpost' ? H.saveKey : `${H.saveKey}.${map}`);
  const mapId = () => svc('level').data.id;

  function save() {
    snapshot = JSON.stringify({
      v: 1, map: mapId(), wave, classId: game.session.classId, difficulty: game.session.difficulty,
      economy: svc('economy').serialize(), forts: svc('forts').serialize(), player: svc('player').serialize(), stats: { ...stats },
    });
    try { localStorage.setItem(saveKeyOf(mapId()), snapshot); } catch (_) { /* sin almacenamiento */ }
  }
  function clearSave() { try { localStorage.removeItem(saveKeyOf(mapId())); } catch (_) { /* idem */ } }

  function startPrep(n) {
    wave = n;
    phase = 'prep';
    timer = n === 1 ? H.firstPrepTime : H.prepTime;
    readyT = 0;
    save();
    emitPhase();
  }

  function startWave() {
    phase = 'wave';
    timer = 0;
    fortsLost = 0;
    lastSent = false;
    packDoor = null;
    const d = game.config.difficulties[game.session.difficulty];
    svc('enemies').setScale(scalingOf(wave, H, d));
    queue = composeWave(wave, H, game.config.enemies.types, game.rng);
    spawnT = 1;
    game.events.emit('wave:started', { n: wave, boss: bossesOf(wave, H).length > 0, total: queue.length });
    emitPhase();
  }

  function endWave() {
    const bonus = bonusOf(wave, H, fortsLost === 0);
    svc('economy').add(bonus * game.config.difficulties[game.session.difficulty].points, 'wave');
    game.events.emit('wave:ended', { n: wave, bonus, noLoss: fortsLost === 0 });
    if (wave >= H.waves) { phase = 'victory'; clearSave(); emitPhase(); return; }
    phase = 'recap';
    timer = H.recapTime;
    emitPhase();
  }

  function stepSpawns(dt) {
    if (!queue.length) return;
    spawnT -= dt;
    if (spawnT > 0) return;
    const en = svc('enemies');
    if (en.count() >= maxAliveOf(wave, H)) return;
    spawnT = spawnIntervalOf(wave, H);
    const type = queue[0];
    const lvl = svc('level').data;
    const T = game.config.enemies.types[type];
    const TT = game.config.enemies.types, group = groupOf(TT, type);
    if (!packDoor && (T.max || group)) {
      let n = 0, run = 1;
      if (group) while (run < (T.pack || H.squadSize) && queue[run] && groupOf(TT, queue[run]) === group) run++;
      if (T.max) for (const e of en.list) if (e.alive && e.type === type) n++;
      // Sin sitio: un grupo espera entero al final de la cola; los demás se cambian por un Rasero
      if (T.max && n + run > T.max) { const g = queue.splice(0, run); if (group) queue.push(...g); else queue.push('grunt'); return; }
      packLeft = run;
    }
    queue.shift();
    if (type === 'sniper') {
      // Los puestos elevados primero; si están ocupados entra andando.
      const s = lvl.sniperPositions.find((q) => !en.list.some((e) => e.alive && Math.hypot(e.pos.x - q.pos[0], e.pos.y - q.pos[1], e.pos.z - q.pos[2]) < 2.5));
      if (s && wave >= 5) { en.spawn(type, s.pos, { yaw: s.yaw, fixed: true }); return; }
    }
    const doors = lvl.spawns.filter((s) => wave >= H.spawnFrom[s.id]);
    const door = T.boss ? lvl.spawns[0] : (group && packDoor) || doors[Math.floor(game.rng.next() * doors.length)];
    // Un grupo entra junto y por la misma puerta
    packDoor = group && --packLeft > 0 ? door : null;
    if (packDoor) spawnT = H.packInterval;
    const [w, d] = door.area || (door.id === 'north' ? [11, 3] : [2, 2.4]);
    const nav = en.nav;
    const c = nav.nearest(door.pos[0] + (game.rng.next() - 0.5) * w, door.pos[2] + (game.rng.next() - 0.5) * d, 10, null, door.pos[1]);
    const q = nav.center(c);
    en.spawn(type, [q.x, q.y, q.z], { yaw: door.yaw });
  }

  /** Vuelve al inicio de la preparación de la oleada perdida, con el estado guardado. */
  function restore(json) {
    const s = JSON.parse(json);
    svc('enemies').clear();
    svc('combat').clear();
    game.session.classId = s.classId; game.session.difficulty = s.difficulty;
    svc('economy').restore(s.economy);
    svc('forts').restore(s.forts);
    svc('player').restore(s.player);
    Object.assign(stats, s.stats);
    queue = [];
    startPrep(s.wave);
  }

  const api = {
    get phase() { return phase; }, get wave() { return wave; }, get waves() { return H.waves; }, get timer() { return timer; },
    get readyK() { return Math.min(1, readyT / H.readyHold); },
    get remaining() { return queue.length + svc('enemies').count(); },
    stats,
    ready() { if (phase === 'prep') startWave(); },
    retry() { if (phase === 'dead') pendingRetry = true; },
    /** Debug/QA: salta a la preparación de la oleada n. */
    jump(n) { svc('enemies').clear(); queue = []; startPrep(n); },
    skipSpawns() { queue = []; },
    /** Partida guardada (o null) de un mapa (por defecto el cargado) para el menú: { wave, classId, difficulty, json }. */
    saved(map = mapId()) {
      try {
        const json = localStorage.getItem(saveKeyOf(map));
        const s = json && JSON.parse(json);
        const C = game.config;
        return s && s.v === 1 && s.wave > 1 && C.difficulties[s.difficulty] && C.classes[s.classId] ? { wave: s.wave, classId: s.classId, difficulty: s.difficulty, json } : null;
      } catch (_) { return null; }
    },
  };

  return {
    name: 'horde',
    init(g) {
      game = g; H = g.config.horde;
      g.provide('horde', api);
      // Registrado el último: jugador, economía y fortificaciones ya procesaron 'menu:start'.
      offs.push(g.events.on('menu:start', ({ save: json }) => {
        if (g.session.mode !== 'horde') { phase = 'idle'; return; }
        Object.assign(stats, { kills: 0, headshots: 0, time: 0, retries: 0 });
        if (json) { restore(json); return; }
        svc('economy').reset();
        svc('economy').add(H.startPoints, 'start');
        svc('player').restore(null);
        startPrep(1);
      }));
      offs.push(g.events.on('enemy:killed', ({ enemy, headshot }) => {
        if (!enemy.cfg) return;
        stats.kills++; if (headshot) stats.headshots++;
      }));
      offs.push(g.events.on('fort:destroyed', () => { fortsLost++; }));
      offs.push(g.events.on('player:died', () => {
        if (phase !== 'wave' && phase !== 'prep' && phase !== 'recap') return;
        phase = 'dead';
        emitPhase();
      }));
      if (g.debug.enabled) g.debug.register('horde', api);
    },
    fixedUpdate(dt) {
      if (game.session.mode !== 'horde') return;
      if (pendingRetry) { pendingRetry = false; const n = stats.retries + 1; restore(snapshot); stats.retries = n; return; }
      if (phase === 'prep') {
        timer -= dt; stats.time += dt;
        const p = game.player;
        const hold = p && p.controlLock !== 'menu' && svc('input').down('dpadUp');
        readyT = hold ? readyT + dt : 0;
        if (timer <= 0 || readyT >= H.readyHold) startWave();
      } else if (phase === 'wave') {
        stats.time += dt;
        stepSpawns(dt);
        if (!queue.length) {
          const left = svc('enemies').count();
          if (left === 0) endWave();
          else if (!lastSent && left <= H.markLast) { lastSent = true; game.events.emit('wave:last', { n: wave, left }); }
        }
      } else if (phase === 'recap') {
        timer -= dt;
        if (timer <= 0) startPrep(wave + 1);
      }
    },
    update() {},
    dispose() { for (const o of offs) o(); },
  };
}

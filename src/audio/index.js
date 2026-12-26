// Sistema 'audio': efectos sintetizados con WebAudio (sin archivos). Dueño: vfx-artist.
// Solo escucha eventos. El contexto se crea con el primer 'menu:start' (gesto del usuario).

const GUN = {   // [duración, corte del filtro (Hz), volumen, golpe grave (Hz)]
  assaultRifle: [0.12, 2600, 0.5, 150], pistol: [0.14, 3200, 0.5, 190], shotgun: [0.32, 1500, 0.9, 80],
  sniper: [0.5, 2200, 1, 70], hmg: [0.1, 1900, 0.55, 110], launcher: [0.5, 700, 0.9, 60],
};

export default function create() {
  let game = null, ac = null, master = null, noise = null, resumeT = 0;
  const offs = [];
  const last = {};

  function start() {
    if (ac) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ac = new AC();
      const comp = ac.createDynamicsCompressor();
      master = ac.createGain();
      master.gain.value = game.config.audio.master;
      master.connect(comp); comp.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (_) { ac = null; }
  }

  /** Atenuación y paneo de una fuente en el mundo; null = no se oye. */
  function place(pos) {
    if (!pos) return { g: 1, pan: 0 };
    const c = game.camera, dx = pos.x - c.position.x, dz = pos.z - c.position.z, d = Math.hypot(dx, dz);
    const M = game.config.audio.maxDistance;
    if (d > M) return null;
    const e = c.matrixWorld.elements;
    return { g: Math.pow(1 - d / M, 2), pan: Math.max(-0.8, Math.min(0.8, (dx * e[0] + dz * e[2]) / (d + 3))) };
  }

  function out(pos, vol, key) {
    if (!ac) return null;
    if (ac.state !== 'running') {
      // Si la partida arrancó sola al cambiar de mapa, el navegador solo deja sonar tras la primera pulsación.
      const t = performance.now();
      if (game.state === 'playing' && t - resumeT > 1000) { resumeT = t; ac.resume(); }
      return null;
    }
    const now = ac.currentTime;
    if (key) { if (now - (last[key] || 0) < game.config.audio.minInterval) return null; last[key] = now; }
    const p = place(pos);
    if (!p) return null;
    const g = ac.createGain(), s = ac.createStereoPanner();
    g.gain.value = vol * p.g; s.pan.value = p.pan;
    g.connect(s); s.connect(master);
    return g;
  }

  function burst(dst, dur, freq, vol, type = 'lowpass', delay = 0) {
    const t = ac.currentTime + delay;
    const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = noise; n.loop = true;
    f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.25), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(f); f.connect(g); g.connect(dst);
    n.start(t, Math.random()); n.stop(t + dur);
  }
  function tone(dst, f0, f1, dur, vol, type = 'sine', delay = 0) {
    const t = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(dst);
    o.start(t); o.stop(t + dur);
  }
  const click = (f, delay = 0, vol = 0.25) => { const d = out(null, 1); if (d) { burst(d, 0.04, f, vol, 'bandpass', delay); tone(d, f * 0.5, f * 0.3, 0.03, vol * 0.4, 'square', delay); } };
  const ui = (notes, dur = 0.12, vol = 0.18, type = 'triangle') => { const d = out(null, 1); if (d) notes.forEach((n, i) => tone(d, n, n, dur * 1.6, vol, type, i * dur)); };

  const on = {
    'menu:start': start,
    'weapon:fired': ({ who, weaponId }) => {
      const G = GUN[weaponId] || GUN.assaultRifle;
      const d = out(who === game.player ? null : who.pos, G[2]);
      if (d) { burst(d, G[0], G[1], 0.8); tone(d, G[3], G[3] * 0.4, G[0] * 0.9, 0.7); }
    },
    'enemy:fired': (e) => { const d = out(e.pos, e.boss ? 0.9 : 0.4, 'ef'); if (d) { burst(d, 0.11, e.boss ? 700 : 1500, 0.7); tone(d, e.boss ? 90 : 240, 60, 0.1, 0.4, 'sawtooth'); } },
    'fort:fired': (f) => { const d = out(f.pos, 0.38, 'ff'); if (d) { burst(d, 0.09, 2100, 0.7); tone(d, 170, 60, 0.08, 0.5); } },
    'combat:explosion': ({ pos, radius }) => { const d = out(pos, 1.3); if (d) { burst(d, 0.5 + radius * 0.09, 900, 1); tone(d, 90, 28, 0.6, 1); } },
    'damage:dealt': ({ source, part, killed }) => {
      if (source !== game.player) return;
      const d = out(null, 1, 'hit');
      if (d) tone(d, killed ? 520 : part === 'head' ? 1500 : 900, killed ? 260 : 700, killed ? 0.12 : 0.04, part === 'head' || killed ? 0.22 : 0.1, 'square');
    },
    'player:hurt': () => { const d = out(null, 1, 'hurt'); if (d) { burst(d, 0.14, 500, 0.7); tone(d, 130, 60, 0.12, 0.5); } },
    'weapon:reloadStart': () => { click(900); click(600, 0.12); },
    'weapon:activeReload': ({ result }) => (result === 'perfect' ? ui([880, 1320], 0.06, 0.2) : result === 'good' ? ui([660], 0.08, 0.15) : ui([160, 110], 0.09, 0.25, 'square')),
    'weapon:reloaded': () => { click(1200); click(1700, 0.06); },
    'weapon:empty': () => click(2200, 0, 0.15),
    'melee:swing': () => { const d = out(null, 1); if (d) burst(d, 0.18, 1200, 0.3, 'bandpass'); },
    'melee:hit': () => { const d = out(null, 1); if (d) { burst(d, 0.16, 800, 0.9); tone(d, 110, 40, 0.18, 0.8); } },
    'enemy:melee': (e) => { const d = out(e.pos, 0.8, 'em'); if (d) { burst(d, 0.14, 700, 0.8); tone(d, 100, 45, 0.15, 0.7); } },
    'shop:purchased': () => ui([660, 990], 0.07, 0.16),
    'fort:placed': ({ fort }) => { const d = out(fort.pos, 0.8); if (d) { burst(d, 0.2, 500, 0.8); tone(d, 140, 50, 0.2, 0.7); } },
    'fort:upgraded': () => ui([520, 780, 1040], 0.07, 0.16),
    'fort:destroyed': ({ fort }) => { const d = out(fort.pos, 1); if (d) { burst(d, 0.5, 800, 0.9); tone(d, 200, 40, 0.5, 0.5, 'sawtooth'); } },
    'turret:overheat': () => ui([300, 220], 0.12, 0.2, 'sawtooth'),
    'wave:started': ({ boss }) => ui(boss ? [110, 104, 98, 82] : [196, 196, 262], boss ? 0.3 : 0.2, 0.3, 'sawtooth'),
    'wave:ended': () => ui([392, 494, 587, 784], 0.13, 0.2),
    'player:died': () => ui([220, 196, 165, 110], 0.28, 0.28, 'sawtooth'),
  };

  return {
    name: 'audio',
    init(g) {
      game = g;
      for (const k in on) offs.push(g.events.on(k, on[k]));
      offs.push(g.events.on('game:state', ({ state }) => {
        if (!ac) return;
        if (state === 'paused') ac.suspend(); else ac.resume();
      }));
    },
    fixedUpdate() {}, update() {},
    dispose() { for (const o of offs) o(); if (ac) ac.close(); },
  };
}

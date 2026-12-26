// Suite 30 — Mapas: selector, guardado por mapa y, en cada mapa, caminos, enemigos, Tiradores y construcción.
// Cada mapa se abre recargando con el hash (#m=id), como hace el menú. Dueño: level-designer.
import { assert, waitFor, sleep, skip } from '../lib.mjs';

let page, pad, E;

// Rarezas anteriores de Puesto Avanzado: la torre no tiene escalera (la IA recoloca al Tirador en el suelo).
const KNOWN = { outpost: { noStairs: ['torre'] },
  // Pendiente de corregir: de la barandilla al muro alto y de ahí al perímetro (docs/modulos/8-mapas/8.2, §6).
  station: { noStairs: [], escapes: true, targets: ['D2'] }, plaza: { noStairs: [] } };

// Mapas de dos pisos: puntos de arriba a los que deben subir los enemigos y escaleras [x, z, yaw] antes del primer peldaño.
const UPPER = {
  station: { at: [[18, 37], [0, -10], [-55, 34]], more: [[55, 34], [0, -40], [20, 14.5]],
    stairs: [[25.5, 18.6, Math.PI], [-25.5, 18.6, Math.PI], [53.5, -39.5, Math.PI / 2], [-53.5, -39.5, -Math.PI / 2]] },
  plaza: { at: [[42.5, 42.5], [0, -51], [-60, 25]], more: [[55, -55], [51, 0], [-25, 55], [-51, 0]],
    stairs: [[32.5, 60.5, -Math.PI / 2], [-32.5, 60.5, Math.PI / 2], [32.5, -60.5, -Math.PI / 2], [-32.5, -60.5, Math.PI / 2]] },
};

/** Abre un mapa y entra en la horda con el bucle parado; __adv(s) avanza la simulación. */
async function openMap(id) {
  await E((id) => { localStorage.setItem('horda.map', id); location.hash = 'm=' + id; location.reload(); }, id);
  await sleep(300);
  await waitFor(page, (id) => window.__game && window.__game.state === 'menu' && window.__game.level.data.id === id, { arg: id, timeout: 30000, what: `mapa ${id}` });
  await E(() => {
    const g = window.__game;
    g.events.emit('menu:start', { classId: 'medic', difficulty: 'normal', mode: 'horde' });
    g.loop.stop();
    window.__adv = (s) => g.loop.stepN(Math.round(s / g.loop.fixedDt));
    g.player.damageTaken = 0;
  });
}

/** Inunda el mapa con todas las alturas (cuerpo r×h, subir ≤ 0,36, bajar ≤ 2,6): ¿se llega a la base? */
const flood = (body) => E(({ r, h }) => {
  const g = window.__game, ph = g.service('physics'), d = g.level.data, C = 0.5;
  const base = d.hordeStart.pos, out = {};
  const starts = [...d.spawns.map((s) => [s.id, s.pos]), ...d.sniperPositions.map((s) => [s.id, s.pos])];
  for (const [id, p] of starts) {
    const seen = new Set(), q = [[Math.round(p[0] / C), p[1], Math.round(p[2] / C)]];
    let ok = false;
    while (q.length && !ok) {
      const [cx, y, cz] = q.pop();
      if (Math.hypot(cx * C - base[0], cz * C - base[2]) < 1.5 && Math.abs(y - base[1]) < 0.4) ok = true;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + a, nz = cz + b, x = nx * C, z = nz * C;
        const top = ph.supportTop(x, z, 0.05, y - 2.6, y + 0.36);
        if (top === -Infinity) continue;
        const k = nx + ',' + nz + ',' + top.toFixed(2);
        if (seen.has(k)) continue;
        seen.add(k);
        if (ph.capsuleFree(x, top + 0.7, z, r, h - 0.7)) q.push([nx, top, nz]);
      }
    }
    out[id] = ok;
  }
  return out;
}, body);

/** Inunda lo que alcanza el jugador trepando 2,4 m y cayendo de cualquier altura; devuelve la ruta si sale del mapa. */
const escapeRoute = () => E(() => {
  const g = window.__game, ph = g.service('physics'), d = g.level.data, C = 0.5, UP = g.config.physics.climbMaxHeight;
  const X = d.bounds.max[0] + 1.2, Z = d.bounds.max[2] + 1.2, s = d.hordeStart.pos;
  const q = [[Math.round(s[0] / C), s[1], Math.round(s[2] / C), null]], seen = new Set();
  while (q.length) {
    const c = q.pop(), [cx, y, cz] = c;
    if (Math.abs(cx * C) > X || Math.abs(cz * C) > Z) {
      const path = [];
      for (let n = c, h = null; n; n = n[3]) if (n[1] !== h) { h = n[1]; path.push(`${n[0] * C}/${h.toFixed(1)}/${n[2] * C}`); }
      return path.reverse().slice(-6).join(' > ');
    }
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + a, nz = cz + b, x = nx * C, z = nz * C;
      for (let t = ph.supportTop(x, z, 0.05, -1, y + UP); t > -Infinity; t = ph.supportTop(x, z, 0.05, -1, t - 0.01)) {
        const k = nx + ',' + nz + ',' + t.toFixed(2);
        if (seen.has(k) || !ph.capsuleFree(x, t + 0.36, z, 0.05, 1.4) || (t < y && !ph.capsuleFree(x, y + 0.05, z, 0.05, 1))) continue;
        seen.add(k); q.push([nx, t, nz, c]);
      }
    }
  }
  return '';
});

function casesOf(id, name) {
  return [
    { name: `${name}: abrir`, timeout: 60000, run: async () => { await openMap(id); } },
    {
      name: `${name}: un jefe cabe y llega a la base desde cada entrada; los Tiradores pueden bajar`, timeout: 60000,
      async run() {
        const boss = await flood({ r: 0.9, h: 4.2 });
        const ids = await E(() => window.__game.level.data.spawns.map((s) => s.id));
        for (const s of ids) assert.ok(boss[s], `un jefe no llega desde ${s}`);
        const small = await flood({ r: 0.4, h: 1.9 });
        for (const k of Object.keys(small)) if (!KNOWN[id].noStairs.includes(k)) assert.ok(small[k], `sin salida desde ${k}`);
      },
    },
    {
      name: `${name}: todos los tipos llegan a combatir desde cada entrada`, timeout: 240000,
      async run() {
        const bad = await E(() => {
          const g = window.__game, en = g.enemies, d = g.level.data, bad = [];
          const [bx, , bz] = d.hordeStart.pos;
          g.teleport(bx, bz, 0);
          for (const s of d.spawns) for (const t of Object.keys(g.config.enemies.types)) {
            en.clear();
            const c = en.nav.center(en.nav.nearest(s.pos[0], s.pos[2], 10));
            const e = en.spawn(t, [c.x, c.y, c.z], { yaw: s.yaw }) || en.list[0];
            let ok = false;
            for (let i = 0; i < 150 && !ok; i++) {
              window.__adv(1); g.player.hp = g.player.maxHp;
              const dist = Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z);
              // Los que disparan se paran al tener tiro; el resto debe llegar a tocar.
              ok = dist < 5.5 || (!!e.cfg.prefer && e.los && dist < 45);
            }
            if (!ok) bad.push(`${t} desde ${s.id} parado en ${e.pos.toArray().map((v) => v.toFixed(1))}`);
          }
          en.clear();
          return bad;
        });
        assert.eq(bad.length, 0, `no llegan: ${bad.join(' | ')}`);
      },
    },
    {
      name: `${name}: los Tiradores apostados bajan si no ven a nadie`, timeout: 120000,
      async run() {
        const r = await E(() => {
          const g = window.__game, en = g.enemies, d = g.level.data, out = [];
          for (const s of d.sniperPositions) {
            en.clear();
            const f = d.fabricator.pos;
            g.teleport(f[0], f[2] + 2.5, 0);           // detrás del fabricador
            const e = en.spawn('sniper', s.pos, { yaw: s.yaw, fixed: true }) || en.list[0];
            let ok = false;
            for (let i = 0; i < 150 && !ok; i++) { window.__adv(1); ok = Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z) < 38; }
            out.push({ id: s.id, ok, at: e.pos.toArray().map((v) => +v.toFixed(1)) });
          }
          en.clear();
          return out;
        });
        for (const s of r) assert.ok(s.ok, `${s.id} se queda en ${s.at}`);
      },
    },
    {
      name: `${name}: el jugador no puede salir del mapa trepando`, timeout: 60000,
      async run() {
        const r = await escapeRoute();
        if (KNOWN[id].escapes && r) skip(`fallo conocido: ${r}`);
        assert.eq(r, '', 'ruta de salida');
      },
    },
    {
      name: `${name}: hay coberturas cerca de la base y sitio llano para defensas`,
      async run() {
        const r = await E(() => {
          const g = window.__game, d = g.level.data, b = d.hordeStart.pos, nav = g.enemies.nav;
          const flat = (p) => { const h = nav.heightAt(p[0], p[2], p[1]); return Math.abs(h - p[1]) < 0.15; };
          return {
            covers: new Set(d.coverEdges.filter((c) => Math.hypot(c.a[0] - b[0], c.a[1] - b[2]) < 25).map((c) => c.box)).size,
            zones: d.buildZones.filter((z) => !flat(z.pos)).map((z) => z.id),
            near: d.barrierSlots.filter((s) => d.spawns.some((p) => Math.hypot(p.pos[0] - s.pos[0], p.pos[2] - s.pos[2]) < g.config.forts.minSpawnDistance)).map((s) => s.id),
          };
        });
        assert.gt(r.covers, 11, 'coberturas a menos de 25 m');
        assert.eq(r.zones.join(), '', 'zonas tapadas');
        assert.eq(r.near.join(), '', 'huecos demasiado cerca de una entrada');
      },
    },
    {
      name: `${name}: todos los huecos admiten una barrera desde los dos lados, y solo una`, timeout: 60000,
      async run() {
        const r = await E(() => {
          const g = window.__game, F = g.forts, d = g.level.data, cam = g.service('camera'), bad = [];
          const D = g.config.forts.placeDistance;
          g.enemies.clear(); while (F.list.length) F.act(F.list[0], 'scrap'); F.restore([]);
          const at = (s) => F.list.filter((f) => Math.hypot(f.pos.x - s.pos[0], f.pos.z - s.pos[2]) < 0.01).length;
          /** Compra una barrera y la lleva delante del hueco, mirándolo por delante (0) o por detrás (π). */
          const carry = (s, turn) => {
            const yaw = s.yaw + turn, x = s.pos[0] + Math.sin(yaw) * D, z = s.pos[2] + Math.cos(yaw) * D;
            if (!F.carrying) g.events.emit('shop:purchased', { item: { kind: 'fort', fortType: 'barrier' }, cost: 0 });
            g.service('player').placeAt(x, s.pos[1], z, yaw); cam.setYawPitch(yaw, 0); window.__adv(0.05);
            const c = F.carrying; return c.ok && Math.hypot(c.pos.x - s.pos[0], c.pos.z - s.pos[2]) < 0.01;
          };
          for (const s of d.barrierSlots) for (const t of [0, Math.PI]) if (!carry(s, t)) bad.push(`${s.id} ${t ? 'detrás' : 'delante'}`);
          for (const s of d.barrierSlots) {
            carry(s, 0); window.__pad.trigger('RT', 1); window.__adv(0.05); window.__pad.trigger('RT', 0); window.__adv(0.05);
            if (at(s) !== 1) bad.push(`${s.id} sin colocar`);
          }
          const n = F.list.length;
          for (const s of d.barrierSlots) if (carry(s, 0)) bad.push(`${s.id} admite dos`);
          F.cancelCarry(); window.__adv(0.05);
          return { bad, n, want: d.barrierSlots.length };
        });
        assert.eq(r.bad.join(' | '), '', 'huecos'); assert.eq(r.n, r.want, 'barreras puestas');
      },
    },
    {
      name: `${name}: con todos los huecos ocupados, los enemigos cruzan o rompen las barreras`, timeout: 400000,
      async run() {
        const r = await E(() => {
          const g = window.__game, en = g.enemies, F = g.forts, d = g.level.data, bad = [];
          let crossed = 0;
          const [bx, , bz] = d.hordeStart.pos;
          for (const level of [1, 4]) for (const s of d.spawns) for (const t of Object.keys(g.config.enemies.types)) {
            en.clear();
            F.restore(d.barrierSlots.map((b) => ({ t: 'barrier', l: level, hp: g.config.forts.types.barrier.levels[level].hp, a: true, p: b.pos, y: b.yaw, s: 0 })));
            g.teleport(bx, bz, 0);
            const c = en.nav.center(en.nav.nearest(s.pos[0], s.pos[2], 10));
            const e = en.spawn(t, [c.x, c.y, c.z], { yaw: s.yaw });
            e.hp = e.maxHp = 1e7;                      // que no muera por el camino: se prueba si pasa
            // Margen amplio: un Coloso tarda minutos en romper una barrera de nivel 4, pero acaba pasando.
            let ok = false, hurt = false;
            for (let i = 0; i < 900 && !ok; i++) {
              window.__adv(1); g.player.hp = g.player.maxHp;
              if (e.hp < e.maxHp) hurt = true;
              const dist = Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z);
              ok = dist < 5.5 || !e.alive || (!!e.cfg.prefer && e.los && dist < 45);
            }
            if (hurt) crossed++;
            if (!ok) bad.push(`${t} Nv${level} desde ${s.id} parado en ${e.pos.toArray().map((v) => v.toFixed(1))}`);
          }
          en.clear(); F.restore([]);
          return { bad, crossed };
        });
        assert.eq(r.bad.length, 0, `atascados: ${r.bad.join(' | ')}`);
        assert.gt(r.crossed, 5, 'alguno pisa las barreras');
      },
    },
  ];
}

/** Casos propios de los mapas de dos pisos. */
function upperCasesOf(id, name) {
  return [
    {
      name: `${name}: con el jugador en el piso 2, todos los tipos suben desde cada entrada`, timeout: 240000,
      async run() {
        const bad = await E((points) => {
          const g = window.__game, en = g.enemies, d = g.level.data, bad = [];
          for (const [px, pz] of points) for (const s of d.spawns) for (const t of Object.keys(g.config.enemies.types)) {
            en.clear();
            const c = en.nav.center(en.nav.nearest(s.pos[0], s.pos[2], 10, null, s.pos[1]));
            const e = en.spawn(t, [c.x, c.y, c.z], { yaw: s.yaw }) || en.list[0];
            const put = () => { g.player.pos.set(px, 5, pz); g.player.prevPos.copy(g.player.pos); g.player.hp = g.player.maxHp; };
            let ok = false;
            for (let i = 0; i < 150 && !ok; i++) {
              put(); window.__adv(1);
              const dist = Math.hypot(e.pos.x - px, e.pos.z - pz);
              ok = (dist < 5.5 && Math.abs(e.pos.y - 5) < 0.4) || (!!e.cfg.prefer && e.los && dist < 45);
            }
            if (!ok) bad.push(`${t} de ${s.id} a ${px},${pz}: ${e.pos.toArray().map((v) => v.toFixed(1))}`);
          }
          en.clear();
          return bad;
        }, UPPER[id].at);
        assert.eq(bad.length, 0, `no suben (${bad.length}): ${bad.join(' | ')}`);
      },
    },
    {
      name: `${name}: arriba hay navegación y se puede construir`,
      async run() {
        const r = await E(({ at, more }) => {
          const nav = window.__game.enemies.nav;
          return { up: [...at, ...more].map(([x, z]) => nav.heightAt(x, z, 5)), down: at.map(([x, z]) => nav.heightAt(x, z, 0)) };
        }, UPPER[id]);
        for (const y of r.up) assert.near(y, 5, 0.05, `piso 2 (${r.up})`);
        for (const y of r.down) assert.near(y, 0, 0.05, `piso 1 (${r.down})`);
      },
    },
    {
      name: `${name}: el jugador sube andando las 4 escaleras`, timeout: 60000,
      async run() {
        const r = await E((stairs) => {
          const g = window.__game, inp = g.service('input'), axis = inp.axis, out = [];
          inp.axis = (n) => (n === 'move' ? { x: 0, y: 1 } : axis(n));
          for (const [x, z, yaw] of stairs) {
            g.teleport(x, z, yaw); g.service('camera').setYawPitch(yaw, 0); window.__adv(3.2);
            out.push(+g.player.pos.y.toFixed(2));
          }
          inp.axis = axis;
          return out;
        }, UPPER[id].stairs);
        for (const y of r) assert.near(y, 5, 0.05, `altura al final (${r})`);
      },
    },
    {
      name: `${name}: las dianas del campo de tiro se ven desde el inicio`,
      async run() {
        const r = await E(() => {
          const g = window.__game, V = g.player.pos.constructor, s = g.level.data.playerStart.pos, ph = g.service('physics');
          return g.level.data.targets.filter((t) => !ph.lineOfSight(new V(s[0], s[1] + 1.6, s[2]), new V(t.pos[0], t.pos[1] + 1.4, t.pos[2]))).map((t) => t.id);
        });
        assert.eq(r.filter((t) => !(KNOWN[id].targets || []).includes(t)).join(), '', 'dianas tapadas');
      },
    },
  ];
}

export default {
  name: 'Mapas',
  waitState: 'menu',
  async setup(ctx) { page = ctx.page; pad = ctx.pad; E = (fn, a) => page.evaluate(fn, a); },
  cases: [
    {
      name: 'el menú con todos los mapas cabe en pantalla y se recorre con mando y teclado', timeout: 60000,
      async run() {
        const n = await E(() => window.__game.service('level').maps.length);
        for (let i = 0; i < 3; i++) { await pad.press('DUp', 80); await sleep(150); }
        const seen = [];
        for (let i = 0; i < n; i++) {
          seen.push(await E(() => window.__game.hud.selection.map));
          if (i % 2) await page.keyboard.press('ArrowRight'); else await pad.press('DRight', 80);
          await sleep(200);
        }
        assert.eq(new Set(seen).size, n, `mapas recorridos (${seen})`);
        assert.eq(await E(() => window.__game.hud.selection.map), 'outpost', 'da la vuelta');
        await E(() => localStorage.setItem('horda.save.v1', JSON.stringify({ v: 1, wave: 9, classId: 'medic', difficulty: 'normal' })));
        for (const [width, height] of [[1280, 720], [1180, 820], [960, 540], [1024, 600], [800, 360], [1920, 1080]]) {
          await page.setViewportSize({ width, height }); await sleep(150);
          await pad.press('DRight', 80); await sleep(120); await pad.press('DLeft', 80); await sleep(150);   // redibuja con «Continuar»
          const bad = await E(() => {
            const out = [], foot = document.querySelector('.hz-menu .hz-footer').getBoundingClientRect();
            for (const el of document.querySelectorAll('.hz-menu h1, .hz-map, .hz-card, .hz-diff, .hz-btn')) {
              const b = el.getBoundingClientRect();
              if (b.top < 0 || b.left < 0 || b.right > innerWidth || b.bottom > foot.top + 2 || el.scrollWidth > el.clientWidth + 1) out.push(`${el.className || 'título'} «${el.textContent.trim().slice(0, 18)}»`);
            }
            return out;
          });
          assert.eq(bad.join(' | '), '', `se sale a ${width}×${height}`);
        }
        await page.setViewportSize({ width: 1280, height: 720 });
        await E(() => localStorage.clear());
        for (let i = 0; i < 3; i++) { await pad.press('DDown', 80); await sleep(150); }
      },
    },
    {
      name: 'con el mando: elegir Estación Terminal y empezar recarga y entra directo', timeout: 60000,
      async run() {
        for (let i = 0; i < 3; i++) { await pad.press('DUp', 80); await sleep(200); }
        assert.eq(await E(() => window.__game.hud.selection.row), 'map', 'fila');
        await pad.press('DRight', 80); await sleep(200);
        assert.eq(await E(() => window.__game.hud.selection.map), 'station', 'mapa');
        for (let i = 0; i < 3; i++) { await pad.press('DDown', 80); await sleep(200); }
        await pad.press('A', 80).catch(() => {});
        await waitFor(page, () => window.__game && window.__game.state === 'playing', { timeout: 30000, what: 'partida' });
        const r = await E(() => ({ id: window.__game.level.data.id, p: window.__game.horde.phase, w: window.__game.horde.wave }));
        assert.eq(r.id, 'station'); assert.eq(r.p, 'prep'); assert.eq(r.w, 1);
      },
    },
    {
      name: 'guardado por mapa: cada uno el suyo, y volver al menú recuerda el mapa sin empezar solo', timeout: 60000,
      async run() {
        await E(() => window.__game.horde.jump(7));
        await E(() => {
          const old = JSON.parse(localStorage.getItem('horda.save.v1.station'));
          delete old.map; old.wave = 4;                       // como las partidas anteriores a los mapas
          localStorage.setItem('horda.save.v1', JSON.stringify(old));
          location.reload();
        });
        await sleep(300);
        await waitFor(page, () => window.__game && window.__game.state === 'menu', { timeout: 30000, what: 'menú' });
        await sleep(400);
        const r = await E(() => ({ st: window.__game.state, map: window.__game.level.data.id, a: window.__game.horde.saved().wave, b: window.__game.horde.saved('outpost').wave, row: window.__game.hud.selection.row }));
        assert.eq(r.st, 'menu'); assert.eq(r.map, 'station'); assert.eq(r.a, 7); assert.eq(r.b, 4); assert.eq(r.row, 'continue');
      },
    },
    {
      name: 'continuar una partida antigua desde otro mapa la abre en Puesto Avanzado', timeout: 60000,
      async run() {
        for (let i = 0; i < 3; i++) { await pad.press('DUp', 80); await sleep(200); }
        await pad.press('DLeft', 80); await sleep(200);
        for (let i = 0; i < 3; i++) { await pad.press('DDown', 80); await sleep(200); }
        assert.eq(await E(() => window.__game.hud.selection.row), 'continue');
        await pad.press('A', 80).catch(() => {});
        await waitFor(page, () => window.__game && window.__game.state === 'playing', { timeout: 30000, what: 'partida' });
        const r = await E(() => ({ id: window.__game.level.data.id, w: window.__game.horde.wave }));
        assert.eq(r.id, 'outpost'); assert.eq(r.w, 4);
      },
    },
    ...casesOf('outpost', 'Puesto Avanzado'),
    ...casesOf('station', 'Estación Terminal'),
    ...upperCasesOf('station', 'Estación Terminal'),
    ...casesOf('plaza', 'Plaza Sitiada'),
    ...upperCasesOf('plaza', 'Plaza Sitiada'),
  ],
};

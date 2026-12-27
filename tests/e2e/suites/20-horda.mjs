// Suite 20 — Modo Horda: menú, tienda, colocar, mejorar, reparar, montar, oleada, muerte y reintento.
// El bucle se detiene y se avanza a mano (determinista). Dueño: qa-tester.
import { assert, waitFor } from '../lib.mjs';

let E, adv, pad;
/** En la página: centro de una zona llana y despejada de `r` m de radio → [x, y, z]. */
const installFlat = () => {
  window.__flat = (r) => {
    const n = window.__game.enemies.nav;
    for (let z = 10; z > -40; z -= 1) for (let x = -30; x < 30; x += 1) {
      const y = n.heightAt(x, z, 0);
      let ok = y === y;
      for (let a = -r; ok && a <= r; a += 0.5) for (let b = -r; ok && b <= r; b += 0.5) ok = Math.abs(n.heightAt(x + a, z + b, y) - y) < 0.05;
      if (ok && !window.__game.forts.list.some((f) => Math.hypot(f.pos.x - x, f.pos.z - z) < r + 2)) return [x, y, z];
    }
    return null;
  };
};
const press = async (b) => { await pad.down(b); await adv(40); await pad.up(b); await adv(60); };
const near = (x, z, yaw = 0) => E(([x, z, yaw]) => window.__game.teleport(x, z, yaw), [x, z, yaw]);

export default {
  name: 'Horda',
  waitState: 'menu',
  async setup(ctx) {
    const { page } = ctx;
    pad = ctx.pad;
    E = (fn, a) => page.evaluate(fn, a);
    adv = (ms) => E((ms) => window.__adv(ms), ms);
    assert.eq(await E(() => window.__game.config.difficultyOrder.join()), 'facil,normal,dificil,insano', 'dificultades');
    await pad.press('A', 80);
    await waitFor(page, () => window.__game.player && window.__game.state === 'playing', { timeout: 10000, what: 'partida' });
    await E(() => {
      const g = window.__game; g.loop.stop();
      const dt = g.loop.fixedDt;
      window.__adv = (ms) => {
        const n = Math.max(1, Math.round(ms / 1000 / dt));
        for (let i = 0; i < n; i++) { g.loop.stepN(1); for (const s of g.systems) if (s.update && (g.state === 'playing' || s.alwaysRun)) s.update(dt, 1); }
      };
    });
    await pad.reset(); await adv(200);
  },
  cases: [
    {
      name: 'empezar entra en la horda: preparación de la oleada 1 con puntos iniciales',
      async run() {
        const r = await E(() => ({ m: window.__game.session.mode, p: window.__game.horde.phase, w: window.__game.horde.wave, pts: window.__game.economy.points, walk: window.__game.enemies.nav.stats().walkable }));
        assert.eq(r.m, 'horde'); assert.eq(r.p, 'prep'); assert.eq(r.w, 1); assert.eq(r.pts, 1000); assert.gt(r.walk, 10000, 'celdas transitables');
      },
    },
    {
      name: 'las 3 entradas tienen camino hasta el jugador en la base',
      async run() {
        const r = await E(() => { const g = window.__game, n = g.enemies.nav; const f = n.field('t', 0, 21); return g.level.data.spawns.map((s) => ({ id: s.id, ...n.next(f, s.pos[0], s.pos[2]) })); });
        for (const s of r) { assert.ok(s.ok, `sin camino desde ${s.id}`); assert.lt(s.dist, 200, s.id); }
      },
    },
    {
      name: 'X abre el fabricador; comprar una barrera, girarla y colocarla en el cuello A',
      async run({ shot }) {
        await near(0, 24.8, Math.PI); await adv(100);
        await press('X');
        assert.eq(await E(() => window.__game.hud.panel), 'shop', 'panel');
        await E(() => window.__game.renderer.render(window.__game.scene, window.__game.camera));
        await shot('tienda');
        await press('A');
        assert.eq(await E(() => window.__game.forts.carrying && window.__game.forts.carrying.type), 'barrier', 'pieza en manos');
        assert.eq(await E(() => window.__game.economy.points), 700);
        await near(-10, -5.9, 0); await adv(100);
        assert.ok(await E(() => window.__game.forts.carrying.ok), 'fantasma válido');
        await pad.trigger('RT', 1); await adv(60); await pad.trigger('RT', 0); await adv(60);
        const f = await E(() => window.__game.forts.list.map((f) => ({ t: f.type, l: f.level, x: f.pos.x, z: f.pos.z })));
        assert.eq(f.length, 1); assert.near(f[0].x, -10, 0.01, 'ajuste al hueco'); assert.near(f[0].z, -8.5, 0.01);
        assert.eq(await E(() => window.__game.player.controlLock), null, 'control devuelto');
      },
    },
    {
      name: 'B cancela la pieza en manos y devuelve su coste',
      async run() {
        await near(0, 24.8, Math.PI); await adv(100);
        await press('X'); await press('A');
        assert.ok(await E(() => !!window.__game.forts.carrying), 'en manos'); assert.eq(await E(() => window.__game.economy.points), 400);
        await press('B');
        assert.eq(await E(() => window.__game.forts.carrying), null); assert.eq(await E(() => window.__game.economy.points), 700, 'reembolso');
        assert.eq(await E(() => window.__game.player.controlLock), null);
      },
    },
    {
      name: 'los niveles se desbloquean con puntos y la pieza se mejora hasta Nv4 en las 4 defensas',
      async run() {
        const r = await E(() => {
          const g = window.__game, E = g.economy, F = g.forts, out = {};
          const b = F.list[0];
          E.add(200000, 'test');
          out.locked = F.options(b).find((o) => o.id === 'upgrade').enabled;
          for (const t of g.config.forts.order) for (let i = 0; i < 3; i++) E.buy(`unlock:${t}`);
          out.over = E.buy('unlock:barrier');
          const list = [b, F.add('turret', 1, -3, 0, 4), F.add('sentry', 1, 3, 0, 4), F.add('decoy', 1, 0, 0, -3)];
          for (const f of list) for (let i = 0; i < 3; i++) F.act(f, 'upgrade');
          out.levels = list.map((f) => f.level);
          out.max = F.act(b, 'upgrade');
          return out;
        });
        assert.eq(r.locked, false, 'mejora sin desbloquear'); assert.eq(r.over, null); assert.eq(r.levels.join(), '4,4,4,4'); assert.eq(r.max, false);
      },
    },
    {
      name: 'mantener X repara cobrando puntos; toque abre el menú de la pieza',
      async run({ shot }) {
        await E(() => { const f = window.__game.forts.list[2]; f.hp = 100; });
        await near(3, 6, 0); await adv(100);
        const p0 = await E(() => window.__game.economy.points);
        await pad.down('X'); await adv(1500); await pad.up('X'); await adv(60);
        const r = await E(() => ({ hp: window.__game.forts.list[2].hp, p: window.__game.economy.points, panel: window.__game.hud.panel }));
        assert.gt(r.hp, 180, 'HP'); assert.lt(r.p, p0, 'cobra'); assert.eq(r.panel, null, 'mantener no abre el menú');
        await press('X');
        assert.eq(await E(() => window.__game.hud.panel), 'fort');
        await E(() => window.__game.renderer.render(window.__game.scene, window.__game.camera));
        await shot('menu-pieza');
        await press('B');
        assert.eq(await E(() => window.__game.hud.panel), null);
      },
    },
    {
      name: 'comprar armas: escopeta, francotirador, ametralladora y lanzacohetes disparan y dañan',
      async run() {
        await near(-10, 2, 0);
        for (const id of ['shotgun', 'sniper', 'hmg', 'launcher']) {
          const r = await E((id) => {
            const g = window.__game;
            g.economy.buy(`weapon:${id}`); window.__adv(1200);
            const e = g.enemies.spawn('brute', [-10, 0, -6]); window.__adv(700);
            const c = g.service('camera'); c.setYawPitch(0, 0); window.__adv(50);
            e.stunT = 99;
            const dx = e.pos.x - g.player.pos.x;
            c.setYawPitch(Math.atan2(-(e.pos.x - g.camera.position.x), -(e.pos.z - g.camera.position.z)), 0.0);
            return { w: g.player.weapon.id, hp: e.hp, dx };
          }, id);
          assert.eq(r.w, id, 'arma equipada');
          await pad.trigger('LT', 1); await adv(300); await pad.trigger('RT', 1); await adv(500); await pad.reset(); await adv(500);
          const hp = await E(() => { const e = window.__game.enemies.list.find((e) => e.type === 'brute'); const h = e ? e.hp : 0; window.__game.enemies.clear(); return h; });
          assert.lt(hp, r.hp, `${id} no hace daño`);
        }
      },
    },
    {
      name: 'LB lanza una granada que explota',
      async run() {
        const n0 = await E(() => { window.__boom = 0; window.__game.events.on('combat:explosion', () => window.__boom++); return window.__game.player.grenades; });
        await press('LB'); await adv(2200);
        assert.eq(await E(() => window.__game.player.grenades), n0 - 1); assert.gt(await E(() => window.__boom), 0);
      },
    },
    {
      name: 'torreta manual: montar (con retícula), disparar, calentar y bajar',
      async run({ shot }) {
        await near(-3, 6, 0);
        await E(() => { const g = window.__game; g.forts.act(g.forts.list[1], 'mount'); window.__adv(100); const e = g.enemies.spawn('grunt', [-3, 0, -5]); e.stunT = 99; window.__e = e; window.__h0 = e.hp; });
        await pad.trigger('RT', 1); await adv(1000);
        await E(() => window.__game.renderer.render(window.__game.scene, window.__game.camera)); await shot('torreta');
        const r = await E(() => ({ heat: window.__game.forts.list[1].heat, hp: window.__e.hp, h0: window.__h0, m: !!window.__game.forts.mounted, xh: !document.querySelector('.hz-xh').classList.contains('hide') }));
        await pad.trigger('RT', 0); await press('B');
        assert.ok(r.m); assert.ok(r.xh, 'retícula en torreta'); assert.gt(r.heat, 0.02); assert.lt(r.hp, r.h0);
        assert.eq(await E(() => window.__game.forts.mounted), null);
        await adv(100); assert.eq(await E(() => window.__game.player.controlLock), null);
        await E(() => window.__game.enemies.clear());
      },
    },
    {
      name: 'mantener ↑ empieza la oleada; los robots llegan, las defensas matan y se cobran puntos',
      async run({ shot }) {
        await near(0, 21.5, 0);
        await pad.down('Up'); await adv(900); await pad.up('Up');
        assert.eq(await E(() => window.__game.horde.phase), 'wave');
        const p0 = await E(() => window.__game.economy.points);
        await E(() => { window.__game.player.damageTaken = 0; });
        for (let i = 0; i < 24 && await E(() => window.__game.horde.phase === 'wave'); i++) await adv(5000);
        const r = await E(() => ({ ph: window.__game.horde.phase, w: window.__game.horde.wave, k: window.__game.horde.stats.kills, p: window.__game.economy.points, left: window.__game.enemies.list.map((e) => [e.type, e.mode, e.pos.x.toFixed(1), e.pos.y.toFixed(1), e.pos.z.toFixed(1)].join(' ')) }));
        assert.ok(r.ph !== 'wave', `la oleada no termina: ${r.left.join(' | ')}`);
        assert.gt(r.k, 5, 'bajas'); assert.gt(r.p, p0, 'puntos');
      },
    },
    {
      name: 'todos los tipos de robot aparecen y se dibujan (captura)',
      async run({ shot }) {
        await E(() => {
          const g = window.__game; g.enemies.clear(); g.teleport(0, 6, 0);
          ['grunt', 'runner', 'sniper', 'exploder', 'brute', 'coloso', 'matriarca'].forEach((t, i) => { const e = g.enemies.spawn(t, [-7.5 + i * 2.5, 0, i > 4 ? -6 : -2], { yaw: Math.PI }); e.stunT = 99; e.frozenT = 0; });
          g.service('camera').setYawPitch(0, 0.02); window.__adv(1000);
          g.renderer.render(g.scene, g.camera);
        });
        await shot('robots');
        await E(() => window.__game.enemies.clear());
      },
    },
    {
      name: 'nadie se queda atascado: el Tirador baja de la torre y el Coloso no pisotea a través de un muro',
      async run() {
        const r = await E(() => {
          const g = window.__game, o = {}; g.player.damageTaken = 0; g.enemies.clear();
          g.teleport(-5, 16.8, 0); window.__adv(100);
          const s = g.enemies.spawn('sniper', [29.5, 6, -34], { fixed: true });
          for (let i = 0; i < 60 && s.pos.y > 1; i++) window.__adv(1000);
          o.y = s.pos.y; const x = s.pos.x, z = s.pos.z; window.__adv(4000); o.moved = Math.hypot(s.pos.x - x, s.pos.z - z);
          g.enemies.clear();
          const c = g.enemies.spawn('coloso', [0, 0, -30]); c.hp = c.maxHp = 1e9;
          for (let i = 0; i < 40; i++) window.__adv(1000);
          const t = c.target; o.d = Math.hypot(c.pos.x - t.pos.x, c.pos.z - t.pos.z); o.los = c.los; o.k = `${t.kind || t.type} ${c.pos.toArray().map((v) => v.toFixed(1))}`;
          g.enemies.clear(); return o;
        });
        assert.lt(r.y, 1, 'el Tirador deja la torre'); assert.gt(r.moved, 2, 'y avanza');
        assert.lt(r.d, 8, `el Coloso llega a su objetivo (${r.k})`); assert.ok(r.los, 'y lo ve');
      },
    },
    {
      name: 'Tirador: cambia de sitio tras disparar y, si es de los últimos, va a por el jugador',
      async run() {
        const r = await E(() => {
          const g = window.__game, o = {}; g.player.damageTaken = 0; g.horde.jump(8); g.teleport(-5, 16.8, 0); g.horde.ready(); g.horde.skipSpawns();
          const s = g.enemies.spawn('sniper', [22, 0, 4]); s.hp = s.maxHp = 1e9;
          let shots = 0; const off = g.events.on('enemy:fired', () => { shots++; });
          for (let i = 0; i < 30 && !shots; i++) window.__adv(500);
          const x = s.pos.x, z = s.pos.z; o.moved = 0;
          for (let i = 0; i < 8; i++) { window.__adv(250); o.moved = Math.max(o.moved, Math.hypot(s.pos.x - x, s.pos.z - z)); }
          for (let i = 0; i < 50; i++) window.__adv(1000);
          o.shots = shots; o.kind = s.target.kind; o.d = s.pos.distanceTo(g.player.pos); if (off) off();
          g.enemies.clear(); return o;
        });
        assert.gt(r.shots, 2, 'dispara'); assert.gt(r.moved, 1, 'cambia de sitio'); assert.eq(r.kind, 'player'); assert.lt(r.d, 14, 'se acerca');
      },
    },
    {
      name: 'Escudero: de frente el escudo para las balas y las piernas no; por detrás es vulnerable',
      async run() {
        await E(installFlat);
        const r = await E(() => {
          const g = window.__game, o = {}, c = g.service('combat'), en = g.enemies; en.clear(); g.player.damageTaken = 0;
          const V = g.player.pos.constructor, src = g.player;
          const P = window.__flat(3.5); g.teleport(P[0] + 20, P[2], 0); window.__adv(100);
          const hit = (e, from, y) => { const a = new V(...from), d = new V(e.pos.x, e.pos.y + y, e.pos.z).sub(a); const hp = e.hp; const h = c.hitscan(src, a, d, 40, 10, 0); return { dmg: hp - e.hp, part: h && h.part }; };
          o.angles = [];
          for (const yaw of [0, 0.4, 0.785, 1.2, 1.57, 2.4, 3.1]) {
            const e = en.spawn('shielder', P, { yaw }); g.loop.stepN(1); e.yaw = yaw; e.vel.set(0, 0, 0);
            g.loop.stepN(1); const f = [-Math.sin(e.yaw), -Math.cos(e.yaw)], p = e.pos;
            const at = (k, y) => [p.x + f[0] * k, p.y + y, p.z + f[1] * k];
            o.angles.push({ yaw, front: hit(e, at(3, 1.3), 1.2), legs: hit(e, at(3, 0.6), 0.35), back: hit(e, at(-3, 1.3), 1.2), side: hit(e, [p.x + f[1] * 3, p.y + 1.3, p.z - f[0] * 3], 1.2) });
            en.clear();
          }
          return o;
        });
        for (const a of r.angles) {
          const w = `giro ${a.yaw}: ${JSON.stringify(a)}`;
          assert.eq(a.front.dmg, 0, `escudo ${w}`); assert.gt(a.legs.dmg, 0, `piernas ${w}`); assert.eq(a.legs.part, 'legs', w);
          assert.gt(a.back.dmg, 0, `espalda ${w}`); assert.gt(a.side.dmg, 0, `costado ${w}`);
        }
      },
    },
    {
      name: 'Escudero: granada, patada y daño en las piernas le bajan el escudo; avanza y ataca',
      async run({ shot }) {
        const r = await E(() => {
          const g = window.__game, o = {}, c = g.service('combat'), en = g.enemies; en.clear();
          const P = window.__flat(3.5); g.teleport(P[0], P[2] + 3, 0); window.__adv(100);
          const mk = () => { en.clear(); const e = en.spawn('shielder', [P[0], P[1], P[2] - 3], { yaw: Math.PI }); e.hp = e.maxHp = 1e9; window.__adv(700); return e; };   // aguanta a las centinelas
          let e = mk(); o.up = e.guard.alive;
          c.explode(e.pos.clone(), 4, 20, g.player, {}); window.__adv(50); o.blast = e.guard.alive; window.__adv(2600); o.again = e.guard.alive;
          e = mk(); en.stun(e, 1.5); window.__adv(50); o.kick = e.guard.alive;
          e = mk(); c.damage(g.player, e, e.maxHp * 0.2, 'legs', e.pos, 'x'); window.__adv(50); o.leg1 = e.guard.alive;
          c.damage(g.player, e, e.maxHp * 0.2, 'legs', e.pos, 'x'); window.__adv(50); o.leg2 = e.guard.alive;
          e = mk(); let shots = 0, bash = 0; const a = g.events.on('enemy:fired', () => { shots++; }), b = g.events.on('enemy:melee', () => { bash++; });
          for (let i = 0; i < 25; i++) window.__adv(1000);
          o.shots = shots; o.bash = bash; o.d = Math.hypot(e.pos.x - e.target.pos.x, e.pos.z - e.target.pos.z); if (a) a(); if (b) b();
          en.clear(); g.teleport(P[0], P[2] + 3, 0); window.__adv(100); const f = en.spawn('shielder', [P[0] + 0.7, P[1], P[2] - 2], { yaw: Math.PI }), q = en.spawn('shielder', [P[0] + 2.3, P[1], P[2] - 2], { yaw: 2.6 }); f.hp = q.hp = f.maxHp = q.maxHp = 1e6; window.__adv(650); en.stun(q, 5); window.__adv(300);
          g.renderer.render(g.scene, g.camera); return o;
        });
        await shot('escudero'); await E(() => window.__game.enemies.clear());
        assert.ok(r.up, 'arriba'); assert.ok(!r.blast, 'explosión'); assert.ok(r.again, 'lo vuelve a subir'); assert.ok(!r.kick, 'patada');
        assert.ok(r.leg1, 'poco daño no basta'); assert.ok(!r.leg2, 'piernas');
        assert.gt(r.shots, 0, 'dispara'); assert.gt(r.bash, 0, 'empuja'); assert.lt(r.d, 4, 'llega');
      },
    },
    {
      name: 'Topo: enterrado es invulnerable y deja rastro; sale con aviso, se puede esquivar y nunca se queda abajo',
      async run({ shot }) {
        await E(installFlat);
        const r = await E(() => {
          const g = window.__game, o = {}, c = g.service('combat'), en = g.enemies, T = g.config.enemies.types.mole, p = g.player; en.clear();
          const P = window.__flat(3.5), reset = () => { en.clear(); g.teleport(P[0], P[2] + 3, 0); p.hp = p.maxHp; p.damageTaken = 1; window.__adv(50); };
          const mk = (z = -3) => { const e = en.spawn('mole', [P[0], P[1], P[2] + z], {}); e.hp = e.maxHp = 1e5; return e; };
          const until = (e, m, s = 20) => { for (let i = 0; i < s * 20 && e.mode !== m; i++) window.__adv(50); return e.mode === m; };
          // Invulnerable y barreras/centinelas no lo ven
          reset(); let e = mk(); until(e, 'tunnel'); window.__adv(750);
          const h0 = e.hp; c.damage(p, e, 50, 'body', e.pos, 'x'); en.slow(e, 0.9, 5); en.stun(e, 5); o.immune = e.hp === h0 && e.slowT <= 0 && e.stunT <= 0; o.buried = e.buried;
          let puffs = 0, off = g.events.on('fx:spawn', (f) => { if (f.type === 'puff') puffs++; }); window.__adv(600); if (off) off(); o.puffs = puffs;
          // Quieto: recibe el golpe. Se mide el aviso.
          o.rise = until(e, 'rise'); const hp = p.hp; let warn = 0; while (e.mode === 'rise' && warn < 60) { window.__adv(50); warn++; }
          o.warn = warn * 0.05; o.hurt = hp - p.hp; o.up = !e.buried; o.dazed = e.mode;
          c.damage(p, e, 50, 'body', e.pos, 'x'); o.vuln = e.hp < h0;
          // Corriendo de lado al ver el aviso se esquiva
          reset(); e = mk(); until(e, 'rise'); g.teleport(P[0] + 0.95 * 3.7, P[2] + 3, 0);
          o.dodge = 0; const hit = p.applyDamage; p.applyDamage = (a, i) => { if (i.source === e) o.dodge += a; return hit.call(p, a, i); };   // solo lo del Topo: puede haber otros disparando
          while (e.mode === 'rise') window.__adv(50); p.applyDamage = hit;
          // Una explosión lo saca
          reset(); e = mk(); until(e, 'tunnel'); window.__adv(200); c.explode(e.pos.clone(), 4, 20, p, {}); o.out = !e.buried; o.stun = e.stunT;
          // Ciclo: vuelve a hundirse y a salir; aturdirlo cavando lo corta
          p.damageTaken = 0; window.__adv(2200); g.teleport(P[0], P[2] + 9, 0); o.dig = until(e, 'dig', 30); en.stun(e, 0.5); window.__adv(100); o.cut = e.mode; o.again = until(e, 'tunnel', 30);
          let maxBuried = 0, cur = 0; for (let i = 0; i < 1200; i++) { window.__adv(50); cur = e.buried ? cur + 0.05 : 0; maxBuried = Math.max(maxBuried, cur); } o.maxBuried = maxBuried; o.limit = T.tunnelMax + T.riseTime + 1.2;
          // Objetivo inalcanzable: sale igualmente
          reset(); p.damageTaken = 0; e = mk(); let up = false; for (let i = 0; i < 520 && !up; i++) { p.pos.y = P[1] + 12; p.prevPos.copy(p.pos); window.__adv(50); up = !e.buried && e.bornT > 1; } o.unreachable = up;
          // Captura: montículo con aviso, y fuera
          reset(); p.damageTaken = 0; g.teleport(P[0], P[2] + 3.4, 0);
          const a = en.spawn('mole', [P[0] + 1.2, P[1], P[2] - 0.6], {}), b = en.spawn('mole', [P[0] + 2.9, P[1], P[2] - 0.6], { yaw: Math.PI }); window.__adv(700);
          b.takeDamage && c.explode(b.pos.clone(), 0.6, 1, p, {}); window.__adv(500); void a;
          g.renderer.render(g.scene, g.camera); return o;
        });
        await shot('topo'); await E(() => { window.__game.enemies.clear(); window.__game.player.damageTaken = 0; });
        assert.ok(r.buried && r.immune, `invulnerable enterrado ${JSON.stringify(r)}`); assert.gt(r.puffs, 2, 'rastro');
        assert.ok(r.rise, 'llega y avisa'); assert.gt(r.warn, 0.85, 'aviso'); assert.gt(r.hurt, 10, 'golpea al salir'); assert.ok(r.up && r.vuln, 'fuera es vulnerable'); assert.eq(r.dazed, 'dazed');
        assert.eq(r.dodge, 0, 'se esquiva'); assert.ok(r.out, 'la explosión lo saca'); assert.gt(r.stun, 1);
        assert.ok(r.dig, 'vuelve a cavar'); assert.eq(r.cut, 'fight', 'aturdirlo corta la huida'); assert.ok(r.again, 'se hunde'); assert.lt(r.maxBuried, r.limit, 'nunca se queda abajo'); assert.ok(r.unreachable, 'sale aunque no llegue');
      },
    },
    {
      name: 'Ariete: avisa, embiste recto, se esquiva de lado y al chocar abre el núcleo',
      async run({ shot }) {
        await E(installFlat);
        const r = await E(() => {
          const g = window.__game, o = {}, c = g.service('combat'), en = g.enemies, T = g.config.enemies.types.ariete, p = g.player, ph = g.physics || g.service('physics'); en.clear();
          const until = (e, m, s = 15) => { for (let i = 0; i < s * 20 && e.mode !== m; i++) window.__adv(50); return e.mode === m; };
          const P = window.__flat(4.5), V = p.pos.constructor;
          const mk = () => { en.clear(); g.teleport(P[0], P[2] + 4, 0); p.hp = p.maxHp; p.damageTaken = 1; const e = en.spawn('ariete', [P[0], P[1], P[2] - 4], { yaw: Math.PI }); e.hp = e.maxHp = 1e6; e.cd2 = 0; return e; };
          let e = mk(); o.aim = until(e, 'aim'); let t = 0; while (e.mode === 'aim') { window.__adv(50); t += 0.05; } o.warn = t; o.lane = e.mode;
          const h0 = p.hp; const yaw = e.yaw; for (let i = 0; i < 14 && e.mode === 'charge'; i++) window.__adv(50); o.hurt = h0 - p.hp; o.straight = Math.abs(e.yaw - yaw);
          e = mk(); until(e, 'aim'); while (e.mode === 'aim' && e.windT > T.lockTime - 0.05) window.__adv(50);
          // Corre de lado a 4,6 m/s desde que se fija la dirección
          const h1 = p.hp; let x = P[0]; for (let i = 0; i < 60 && (e.mode === 'aim' || e.mode === 'charge'); i++) { x = Math.min(P[0] + 4.4, x + 4.6 * 0.05); p.pos.set(x, P[1], P[2] + 4); p.prevPos.copy(p.pos); window.__adv(50); } o.dodge = h1 - p.hp;
          // Choque: se le orienta a la pared más cercana desde la zona llana
          p.damageTaken = 0; e = mk(); p.damageTaken = 0; window.__adv(700);
          let best = null; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, d = new V(-Math.sin(a), 0, -Math.cos(a)), h = ph.raycast(new V(P[0], P[1] + 1, P[2]), d, 28, null); if (h && (!best || h.distance < best[1])) best = [a, h.distance]; }
          o.wall = best; e.pos.set(...P); e.prevPos.copy(e.pos); e.yaw = best[0]; e.hits.length = 0; e.mode = 'charge'; e.modeT = T.chargeMax;
          for (let i = 0; i < 60 && e.mode === 'charge'; i++) window.__adv(50); o.crash = e.mode;
          let hp = e.hp; c.damage(p, e, 100, 'body', e.pos, 'x'); o.open = hp - e.hp;
          for (let i = 0; i < 120 && e.mode === 'open'; i++) window.__adv(50); hp = e.hp; c.damage(p, e, 100, 'body', e.pos, 'x'); o.armored = hp - e.hp;
          // Capturas: aviso y estampado
          e = mk(); p.damageTaken = 0; until(e, 'aim'); e.pos.x += 1.6; e.prevPos.copy(e.pos); window.__adv(500); g.renderer.render(g.scene, g.camera); return o;
        });
        await shot('ariete-aviso');
        await E(() => { const g = window.__game, e = g.enemies.list[0]; e.laserOn = false; e.mode = 'open'; e.openT = 3; e.yaw = 2.4; window.__adv(150); g.renderer.render(g.scene, g.camera); });
        await shot('ariete-abierto'); await E(() => window.__game.enemies.clear());
        assert.ok(r.aim, 'avisa'); assert.gt(r.warn, 1.1, 'aviso'); assert.eq(r.lane, 'charge'); assert.gt(r.hurt, 10, 'atropella'); assert.lt(r.straight, 0.01, 'no gira');
        assert.eq(r.dodge, 0, 'se esquiva'); assert.eq(r.crash, 'open', `choca ${JSON.stringify(r)}`); assert.near(r.open, 200, 1, 'núcleo ×2'); assert.near(r.armored, 70, 1, 'blindado');
      },
    },
    {
      name: 'Enjambre: entra en grupo, vuela, dispara, pasa sobre barreras y no supera los límites',
      async run({ shot }) {
        await E(installFlat);
        const r = await E(() => {
          const g = window.__game, o = {}, c = g.service('combat'), en = g.enemies, T = g.config.enemies.types.drone, H = g.config.horde, p = g.player; en.clear();
          const P = window.__flat(4.5), V = p.pos.constructor; g.teleport(P[0], P[2] + 4, 0); p.hp = p.maxHp; p.damageTaken = 0; window.__adv(50);
          let e = en.spawn('drone', [P[0], P[1], P[2] - 3], { yaw: Math.PI }); e.hp = e.maxHp = 1e5; window.__adv(700);
          const ray = (y) => { const a = new V(e.pos.x, e.pos.y + y, e.pos.z + 3), h0 = e.hp; c.hitscan(p, a, new V(0, 0, -1), 10, 5, 0); return h0 - e.hp; };
          o.air = ray(T.alt); o.low = ray(0.5);
          const h = e.hp; c.damage(p, e, 40, 'body', e.pos, 'barrier'); en.slow(e, 0.9, 5); en.freeze(e, 5); o.barrier = h - e.hp; o.free = e.slowT <= 0 && e.frozenT <= 0;
          let shots = 0; const off = g.events.on('enemy:fired', () => { shots++; }); const hp = p.hp; let far = 0, last = null, since = 0;
          for (let i = 0; i < 300; i++) { p.hp = p.maxHp; window.__adv(50); if (e.target !== last) { last = e.target; since = i; } if (i - since > 100) far = Math.max(far, Math.hypot(e.pos.x - e.target.pos.x, e.pos.z - e.target.pos.z)); } if (off) off();
          o.alive = p.alive; o.shots = shots; o.far = far; o.fell = e.pos.y - P[1]; void hp;
          // Una oleada solo de drones: máximo vivos y termina
          p.damageTaken = 0; g.horde.jump(20); g.horde.ready(); en.clear();
          const keep = {}; for (const t in g.config.enemies.types) { const q = g.config.enemies.types[t]; keep[t] = q.weight; if (!q.boss) q.weight = t === 'drone' ? 1 : 0; }
          const sq = g.config.horde.squads; g.config.horde.squads = []; g.horde.jump(21); g.horde.ready(); g.config.horde.squads = sq; for (const t in keep) g.config.enemies.types[t].weight = keep[t];
          o.total = g.horde.remaining; let max = 0, seen = new Set(), steps = 0;
          while (g.horde.phase === 'wave' && steps++ < 2400) { window.__adv(100); let n = 0; for (const q of en.list) if (q.alive) { n++; seen.add(q.id); } max = Math.max(max, n); if (steps % 5 === 0) { const q = en.list.find((z) => z.alive); if (q) c.damage(p, q, 1e6, 'body', q.pos, 'x'); } }
          o.max = max; o.seen = seen.size; o.phase = g.horde.phase; o.lim = T.max; void H;
          en.clear(); g.horde.jump(12); g.teleport(P[0], P[2] + 4, 0); for (let i = 0; i < 4; i++) en.spawn('drone', [P[0] + 0.8 + (i % 2) * 1.4, P[1], P[2] - i * 1.1], { yaw: Math.PI }); window.__adv(700);
          g.renderer.render(g.scene, g.camera); return o;
        });
        await shot('enjambre'); await E(() => window.__game.enemies.clear());
        const j = JSON.stringify(r);
        assert.eq(r.air, 5, `se le da en el aire ${j}`); assert.eq(r.low, 0, 'por debajo no'); assert.eq(r.barrier, 0, 'barreras'); assert.ok(r.free, 'no se frena');
        assert.ok(r.alive, `jugador vivo ${j}`); assert.gt(r.shots, 2, 'dispara'); assert.lt(r.far, 17, 'ronda cerca'); assert.near(r.fell, 0, 3, 'no se cae');
        assert.lt(r.max, r.lim + 1, 'máximo vivos'); assert.eq(r.seen, r.total, 'entran todos'); assert.ok(r.phase !== 'wave', `la oleada termina ${j}`);
      },
    },
    {
      name: 'coberturas y muros protegen del Ariete y del Topo; subirse a una caja no; el Topo llega enterrado; los grupos no se parten',
      async run() {
        await E(installFlat);
        const r = await E(() => {
          const g = window.__game, o = {}, en = g.enemies, T = g.config.enemies.types, p = g.player, ph = g.service('physics'), c = g.service('combat'); en.clear();
          const P = window.__flat(4.5), put = (x, y, z) => { p.pos.set(x, y, z); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0); };
          g.horde.jump(9); p.damageTaken = 1;
          // El Topo llega enterrado
          let e = en.spawn('mole', [P[0], P[1], P[2]], {}); o.born = e.buried; window.__adv(300); o.born = o.born && e.buried && e.digK > 0.9; en.clear();
          const ram = (y) => {                                   // embiste contra una caja de 0,4 m de fondo con el jugador pegado detrás
            const id = ph.addBox({ min: [P[0] - 1.5, P[1], P[2]], max: [P[0] + 1.5, P[1] + y, P[2] + 0.4], tags: ['cover'] });
            en.clear(); const q = en.spawn('ariete', [P[0], P[1], P[2] - 3.5], { yaw: Math.PI }); q.hp = q.maxHp = 1e6; q.bornT = 1; q.mode = 'charge'; q.modeT = 2; q.hits.length = 0;
            p.hp = p.maxHp; for (let i = 0; i < 20 && q.mode === 'charge'; i++) { put(P[0], P[1], P[2] + 0.8); window.__adv(50); }
            const res = { mode: q.mode, hurt: p.maxHp - p.hp }; const b = ph.getBox(id); b.minY = b.maxY = -50; return res;
          };
          o.low = ram(1.1); o.high = ram(2.4);
          { en.clear(); const f = g.forts.add('decoy', 1, P[0], P[1], P[2], 0), q = en.spawn('ariete', [P[0], P[1], P[2] - 3.5], { yaw: Math.PI }), h = f.hp; q.bornT = 1; q.mode = 'charge'; q.modeT = 1; q.retargetT = 0; q.hits.length = 0; put(P[0] + 4, P[1], P[2] + 4); window.__adv(600); o.fort = h - f.hp; en.clear(); g.forts.act(f, 'scrap'); }
          const mole = (h, py) => {                              // Topo a un lado, jugador al otro (o encima)
            const id = ph.addBox({ min: [P[0] - 1.5, P[1], P[2]], max: [P[0] + 1.5, P[1] + h, P[2] + 0.4], tags: ['cover'] });
            en.clear(); const q = en.spawn('mole', [P[0], P[1], P[2] - 0.7], {}); q.hp = q.maxHp = 1e6; q.bornT = 1; q.mode = 'rise'; q.windT = 0.2; q.retargetT = 0;
            p.hp = p.maxHp; for (let i = 0; i < 12; i++) { put(P[0], P[1] + py, P[2] + (py ? 0.2 : 0.9)); window.__adv(50); }
            const res = q.buried ? 'no salió' : p.maxHp - p.hp; const b = ph.getBox(id); b.minY = b.maxY = -50; return res;
          };
          o.wall = mole(3, 0); o.top = mole(2.2, 2.2);
          // Subido a cada caja del mapa a la que se puede trepar: sale sin esperar a tunnelMax
          p.damageTaken = 0; o.climb = 0; o.boxes = 0;
          for (let i = 1, q; (q = ph.getBox(i)); i++) {
            if (q.minY < -1 || q.minY > 0.05 || q.maxY < 0.9 || q.maxY > 2.4 || Math.min(q.maxX - q.minX, q.maxZ - q.minZ) < 0.5) continue;
            const x = (q.minX + q.maxX) / 2, z = (q.minZ + q.maxZ) / 2, k = en.nav.center(en.nav.nearest(x + 6, z + 6, 20, null, 0));
            en.clear(); e = en.spawn('mole', [k.x, k.y, k.z], {}); e.hp = e.maxHp = 1e6; let t = 0;
            while (e.buried && t < 25) { put(x, q.maxY, z); g.loop.stepN(6); t += 0.1; }
            o.boxes++; o.climb = Math.max(o.climb, t);
          }
          en.clear();
          // Grupos (en la 28 salen 120: justo grupos de 4): con el cupo casi lleno, los 4 entran juntos y por la misma puerta
          const keep = {}; for (const k in T) { keep[k] = T[k].weight; if (!T[k].boss) T[k].weight = k === 'drone' ? 1 : 0; }
          const sq = g.config.horde.squads; g.config.horde.squads = []; g.horde.jump(28); g.horde.ready(); g.config.horde.squads = sq; for (const k in keep) T[k].weight = keep[k];
          const born = [], known = new Set(); let time = 0;
          for (let i = 0; i < 1500 && g.horde.phase === 'wave'; i++) { window.__adv(50); time += 0.05; for (const q of en.list) if (!known.has(q.id)) { known.add(q.id); born.push([time, q.pos.x, q.pos.z]); } if (i % 25 === 0) { const q = en.list.find((z) => z.alive); if (q) c.damage(p, q, 1e6, 'body', q.pos, 'x'); } }
          let split = 0; for (let i = 0; i + 3 < born.length; i += 4) if (born[i + 3][0] - born[i][0] > 1) split++;
          o.groups = Math.floor(born.length / 4); o.split = split; o.alive = p.alive; en.clear(); g.horde.jump(9); return o;
        });
        const j = JSON.stringify(r);
        assert.ok(r.alive, `el jugador sigue vivo (si no, nada de esto mide) ${j}`); assert.ok(r.born, `llega enterrado ${j}`); assert.eq(r.low.mode, 'open', `choca con la cobertura ${j}`); assert.eq(r.low.hurt, 0, `cobertura baja ${j}`); assert.eq(r.high.hurt, 0, 'cobertura alta'); assert.gt(r.fort, 10, `atropella defensas ${j}`);
        assert.eq(r.wall, 0, `muro ${j}`); assert.gt(r.top, 5, `encima de una caja ${j}`); assert.gt(r.boxes, 20); assert.lt(r.climb, 12, `sale sin esperar ${j}`); assert.gt(r.groups, 5); assert.eq(r.split, 0, `grupos partidos ${j}`);
      },
    },
    {
      name: 'zonas de impacto: el núcleo abierto del Ariete y la cabeza del Topo están donde se dibujan',
      async run() {
        await E(installFlat);
        const r = await E(() => {
          const g = window.__game, o = { core: [], shut: [], head: [], above: [] }, en = g.enemies, p = g.player, c = g.service('combat'), V = p.pos.constructor; en.clear();
          const P = window.__flat(4.5); g.teleport(P[0] + 20, P[2], 0); p.damageTaken = 0;
          // Disparo horizontal a la altura y, desde `side` rad respecto a su frente, apuntando a `fwd` m por delante del centro
          const ray = (e, y, side, fwd = 0) => { const f = (a) => [-Math.sin(a), -Math.cos(a)], F = f(e.yaw), S = f(e.yaw + side), to = new V(e.pos.x + F[0] * fwd, e.pos.y + y, e.pos.z + F[1] * fwd), from = to.clone(); from.x += S[0] * 4; from.z += S[1] * 4; const h0 = e.hp, h = c.hitscan(p, from, to.sub(from), 8, 10, 0); return { dmg: +(h0 - e.hp).toFixed(2), part: h && h.entity === e ? h.part : null }; };
          for (const yaw of [0, 0.785, 1.57, 2.6]) {
            en.clear(); let e = en.spawn('ariete', P, { yaw }); e.hp = e.maxHp = 1e6; e.mode = 'open'; e.openT = 3; g.loop.stepN(2);
            for (const s of [Math.PI / 2, -Math.PI / 2, Math.PI]) o.core.push(ray(e, 3.05, s, -0.1));
            e.mode = 'advance'; e.openT = 0; g.loop.stepN(2); o.shut.push(ray(e, 3.05, Math.PI / 2, -0.1));
            en.clear(); e = en.spawn('mole', P, { yaw }); e.hp = e.maxHp = 1e6; e.buried = false; e.applyDamage = e.takeDamage; e.mode = 'dazed'; e.modeT = 0; g.loop.stepN(2);
            o.head.push(ray(e, 0.98, 0, 0.5), ray(e, 0.98, Math.PI / 2, 0.55)); o.above.push(ray(e, 1.4, Math.PI / 2), ray(e, 1.4, 0));
          }
          en.clear(); return o;
        });
        const j = JSON.stringify(r);
        for (const q of r.core) assert.eq(q.dmg, 20, `núcleo abierto ×2 ${j}`);
        for (const q of r.shut) assert.eq(q.dmg, 0, `cerrado no hay núcleo ${j}`);
        for (const q of r.head) assert.eq(q.part, 'head', `cabeza del Topo ${j}`);
        for (const q of r.above) assert.eq(q.part, null, `aire sobre el Topo ${j}`);
      },
    },
    {
      name: 'movimiento: no vienen en fila (rutas y vaivén), todos llegan y esquivan al recibir un disparo',
      async run() {
        const r = await E(() => {
          const g = window.__game, en = g.enemies, p = g.player, s = g.level.data.spawns[0], o = {}; en.clear(); g.horde.jump(9); g.teleport(-5, 16.8, 0); p.damageTaken = 0;
          const cells = new Map(), es = []; let t = 0, share = 0; o.lanes = en.nav.lanes; o.arrived = 0;
          while (t < 40) {
            if (es.length < 16 && t >= es.length * 0.4) { const c = en.nav.center(en.nav.nearest(s.pos[0], s.pos[2], 10)); const e = en.spawn('runner', [c.x, c.y, c.z], {}); e.hp = e.maxHp = 1e6; es.push(e); }
            g.loop.stepN(6); t += 0.1;
            for (const e of es) { const d = Math.hypot(e.pos.x - e.target?.pos.x, e.pos.z - e.target?.pos.z); if (d < 4) e.done = true; if (!e.done) { const k = Math.floor(e.pos.x / 2) + ',' + Math.floor(e.pos.z / 2); if (!cells.has(k)) cells.set(k, new Set()); cells.get(k).add(e.id); } }
          }
          for (const v of cells.values()) share += v.size; o.share = share / cells.size; o.cells = cells.size; o.arrived = es.filter((e) => e.done).length; o.used = new Set(es.map((e) => e.lane)).size;
          en.clear(); const P = window.__flat(4.5); g.teleport(P[0], P[2] + 14, 0); const e = en.spawn('runner', [P[0], P[1], P[2]], {}); e.hp = e.maxHp = 1e6; window.__adv(1000);
          g.service('combat').damage(p, e, 1, 'body', e.pos, 'x'); o.dodge = e.dodgeT; window.__adv(100); g.service('combat').damage(p, e, 1, 'body', e.pos, 'x'); o.cd = e.dodgeCd; en.clear(); return o;
        });
        const j = JSON.stringify(r);
        assert.eq(r.arrived, 16, `llegan todos ${j}`); assert.gt(r.used, 1, `varias rutas ${j}`); assert.lt(r.share, 7, `en fila ${j}`); assert.gt(r.dodge, 0.3, `quiebro ${j}`); assert.gt(r.cd, 1, 'con pausa entre quiebros');
      },
    },
    {
      name: 'infantería: el Fusilero se cubre, se asoma y se esconde al recibir; el Asaltante flanquea y se mueve; turnos de ataque',
      async run({ shot }) {
        await E(installFlat);
        const r = await E(() => {
          const g = window.__game, en = g.enemies, p = g.player, c = g.service('combat'), T = g.config.enemies, o = {}; en.clear(); g.horde.jump(9); g.horde.ready(); g.horde.skipSpawns(); en.clear();
          const P = window.__flat(3.5), ph = g.service('physics'); g.teleport(-5, 16.8, 0); p.damageTaken = 0;
          const put = (type, n) => { en.clear(); const s = g.level.data.spawns, L = []; for (let i = 0; i < n; i++) { const d = s[i % s.length], q = en.nav.center(en.nav.nearest(d.pos[0] + i * 0.5, d.pos[2], 10)); const e = en.spawn(type, [q.x, q.y, q.z], {}); e.hp = e.maxHp = 1e6; L.push(e); } return L; };
          // Fusileros: 100 s
          let L = put('rifleman', 10), low = 0, peek = 0, both = 0, max = 0, still = 0, hidShot = 0; const seen = new Map();
          for (let i = 0; i < 1000; i++) {
            g.loop.stepN(6); let f = 0;
            for (const e of L) { const m = seen.get(e) || [0, 0]; if (e.mode === 'hold') { if (e.low) { low++; m[0] = 1; if (e.burst > 0) hidShot++; } if (e.peek) { peek++; m[1] = 1; } } seen.set(e, m); if (e.burst > 0 && e.target && e.target.kind === 'player') f++; }
            max = Math.max(max, f);
          }
          for (const m of seen.values()) if (m[0] && m[1]) both++;
          o.low = low; o.peek = peek; o.both = both; o.max = max; o.hidShot = hidShot; o.turns = Math.round(T.turns.base + T.turns.perWave * 9);
          o.far = Math.max(...L.map((e) => Math.hypot(e.pos.x - e.target.pos.x, e.pos.z - e.target.pos.z)));
          const h = L.find((e) => e.mode === 'hold') || (() => { for (let i = 0; i < 600; i++) { g.loop.stepN(6); const e = L.find((q) => q.mode === 'hold'); if (e) return e; } })();
          if (h) { for (let i = 0; i < 100 && !h.peek && h.mode === 'hold'; i++) g.loop.stepN(3); h.burst = 0; h.cdT = 9; if (h.peek) { c.damage(p, h, 1, 'body', h.pos, 'x'); g.loop.stepN(3); o.hide = !h.peek; } else o.hide = 'no se asomó'; }
          // Con una bala de verdad: se encoge (aturdido) y al volver en sí se esconde; muerto no se tambalea
          const v = h && (() => { for (let i = 0; i < 900; i++) { g.loop.stepN(3); const e = L.find((q) => q.mode === 'hold' && q.peek && !(q.burst > 0) && q.stunT <= 0); if (e) return e; } })();
          if (v) { v.maxHp = 60; v.cdT = 9; v.hp = 1e6; c.damage(p, v, 20, 'body', v.pos, 'x'); o.stun = v.stunT > 0; g.loop.stepN(27); o.duck = !v.peek; v.hp = 1; c.damage(p, v, 30, 'body', v.pos, 'x'); o.corpse = !v.alive && v.stunT === 0; }
          // Asaltantes
          L = put('assault', 8); o.lanes = L.every((e) => e.lane > 0); let moved = 0, n = 0;
          for (let i = 0; i < 300; i++) { const q = L.map((e) => [e.pos.x, e.pos.z]); g.loop.stepN(6); if (i > 200) L.forEach((e, k) => { n++; if (Math.hypot(e.pos.x - q[k][0], e.pos.z - q[k][1]) > 0.05) moved++; }); }
          o.moving = moved / n; o.close = L.filter((e) => Math.hypot(e.pos.x - e.target.pos.x, e.pos.z - e.target.pos.z) < 16).length;
          // Dibujo: escuadra delante del jugador
          en.clear(); g.teleport(P[0], P[2] + 3, 0); for (let i = 0; i < 5; i++) { const e = en.spawn(i % 2 ? 'assault' : 'rifleman', [P[0] + 0.7 + i * 0.75, P[1], P[2] - 2 - (i % 2)], { yaw: Math.PI }); e.hp = 1e6; } window.__adv(1100);
          void ph; void still; g.renderer.render(g.scene, g.camera); return o;
        });
        await shot('infanteria'); await E(() => window.__game.enemies.clear());
        const j = JSON.stringify(r);
        assert.gt(r.low, 20, `se agachan ${j}`); assert.gt(r.peek, 20, `se asoman ${j}`); assert.gt(r.both, 3, `cubrirse y asomarse ${j}`); assert.eq(r.hidShot, 0, 'agachados no disparan');
        assert.lt(r.max, r.turns + 1, `turnos ${j}`); assert.gt(r.max, 1, 'pero disparan varios'); assert.lt(r.far, 45, `todos avanzan ${j}`); assert.eq(r.hide, true, `herido se esconde ${j}`);
        assert.ok(r.stun && r.duck, `aturdido por una bala, se esconde ${j}`); assert.ok(r.corpse, `el cadáver no se tambalea ${j}`);
        assert.ok(r.lanes, 'el Asaltante no usa la ruta corta'); assert.gt(r.moving, 0.7, `no se para ${j}`); assert.gt(r.close, 6, `llega ${j}`);
      },
    },
    {
      name: 'oleada real: las escuadras entran juntas por la misma puerta, el Asaltante siempre flanquea y nadie dispara sin turno',
      async run() {
        const r = await E(() => {
          const g = window.__game, en = g.enemies, p = g.player, T = g.config.enemies, o = { bad: 0, squads: 0, short: 0, assaults: 0, over: 0 }; en.clear(); g.teleport(-5, 16.8, 0); p.damageTaken = 0;
          for (const f of g.forts.list) f.hp = f.maxHp;
          g.horde.jump(12); g.horde.ready(); const doors = g.level.data.spawns, seen = new Map(), order = []; let t = 0;
          const turns = Math.min(T.turns.max, Math.round(T.turns.base + T.turns.perWave * 12)); let shot = [];
          const off = g.events.on('enemy:fired', (e) => { if (!e.boss && e.type !== 'sniper' && e.type !== 'brute' && e.target && e.target.kind === 'player') shot.push(e.id); });
          for (let i = 0; i < 900 && g.horde.phase === 'wave'; i++) {
            shot = []; g.loop.stepN(3); t += 0.05;
            for (const e of en.list) if (!seen.has(e.id)) { seen.set(e.id, 1); let best = null, bd = 1e9; for (const d of doors) { const q = Math.hypot(d.pos[0] - e.pos.x, d.pos[2] - e.pos.z); if (q < bd) { bd = q; best = d.id; } } order.push([t, best, e.type]); if (e.type === 'assault') { o.assaults++; if (e.lane === 0) o.short++; } }
            if (new Set(shot).size > turns) o.over++;
            if (i % 8 === 0) { const e = en.list.find((q) => q.alive && q.bornT > 6); if (e) g.service('combat').damage(p, e, 1e6, 'body', e.pos, 'x'); }
          }
          if (off) off();
          // Entran seguidos (menos de packInterval + margen) = mismo grupo: misma puerta
          for (let i = 1; i < order.length; i++) if (order[i][0] - order[i - 1][0] < g.config.horde.packInterval + 0.08) { o.squads++; if (order[i][1] !== order[i - 1][1]) o.bad++; }
          o.total = order.length; en.clear(); g.horde.jump(9); return o;
        });
        const j = JSON.stringify(r);
        assert.gt(r.squads, 15, `escuadras ${j}`); assert.eq(r.bad, 0, `misma puerta ${j}`); assert.gt(r.assaults, 5); assert.eq(r.short, 0, `flanquea ${j}`); assert.eq(r.over, 0, `turnos ${j}`);
      },
    },
    {
      name: 'la partida se guarda al preparar cada oleada',
      async run() {
        const r = await E(() => { const g = window.__game; g.horde.jump(9); window.__adv(200); const s = JSON.parse(localStorage.getItem(g.config.horde.saveKey) || 'null'); return { s, n: g.forts.list.length, p: g.economy.points }; });
        assert.ok(r.s, 'guardado'); assert.eq(r.s.wave, 9); assert.ok(JSON.stringify(r.s).includes(String(r.p)), 'puntos');
      },
    },
    {
      name: 'morir → pantalla de fin → reintentar restaura puntos y defensas',
      async run({ shot }) {
        await E(() => { const g = window.__game; g.horde.jump(7); g.horde.ready(); window.__adv(500); g.economy.add(500, 'x'); g.player.damageTaken = 1; window.__snap = g.forts.list.length; g.player.applyDamage(1e6, { source: null }); });
        await adv(2500);
        assert.eq(await E(() => window.__game.hud.panel), 'end');
        await E(() => window.__game.renderer.render(window.__game.scene, window.__game.camera)); await shot('fin');
        await press('A'); await adv(100);
        const r = await E(() => ({ ph: window.__game.horde.phase, w: window.__game.horde.wave, alive: window.__game.player.alive, hp: window.__game.player.hp, n: window.__game.forts.list.length, s: window.__snap, panel: window.__game.hud.panel, mode: window.__game.player.move.mode }));
        assert.eq(r.ph, 'prep'); assert.eq(r.w, 7); assert.ok(r.alive); assert.gt(r.hp, 0); assert.eq(r.n, r.s); assert.eq(r.panel, null); assert.eq(r.mode, 'idle');
      },
    },
    {
      name: 'insano: vida ×3 y daño ×3 frente a normal; fácil ×0,5',
      async run() {
        const r = await E(() => { const g = window.__game, o = {}; for (const d of g.config.difficultyOrder) { g.session.difficulty = d; g.horde.jump(1); g.horde.ready(); const e = g.enemies.spawn('grunt', [0, 0, -30]); o[d] = [e.maxHp, g.enemies.scale.damage]; g.enemies.clear(); } g.session.difficulty = 'normal'; return o; });
        assert.near(r.insano[0] / r.normal[0], 3, 1e-6); assert.near(r.insano[1] / r.normal[1], 3, 1e-6); assert.near(r.facil[0] / r.normal[0], 0.5, 1e-6); assert.near(r.facil[1], 0.5, 1e-6);
      },
    },
    {
      name: 'victoria al superar la oleada 50',
      async run() {
        await E(() => { const g = window.__game; g.horde.jump(50); g.horde.ready(); window.__adv(100); g.horde.skipSpawns(); g.enemies.clear(); });
        await adv(2500);
        assert.eq(await E(() => window.__game.horde.phase), 'victory'); assert.eq(await E(() => window.__game.hud.panel), 'end');
      },
    },
  ],
};

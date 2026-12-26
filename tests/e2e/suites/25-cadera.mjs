// Suite 25 — Disparo desde la cadera (círculo de la mira), precisión según movimiento y patada al saltar.
import { assert, waitFor } from '../lib.mjs';

let E, pad;
/** Coloca enemigos quietos y devuelve a quién alcanza el arma `id` en `ms` de gatillo, sin apuntar. */
const shoot = (list, { id = 'assaultRifle', ms = 400, wall = false } = {}) => E(([list, id, ms]) => {
  const g = window.__game, p = g.player; g.enemies.clear(); g.teleport(0, 12, 0); p.damageTaken = 0;
  g.service('camera').setYawPitch(0, -0.05);
  if (p.weapon.id !== id) { p.inventory.slots[1] = id === 'assaultRifle' ? null : id; g.events.emit('weapon:switchRequest', { who: p, slot: id === 'assaultRifle' ? 0 : id === 'pistol' ? 2 : 1, weaponId: id }); }
  window.__adv(1500);
  g.service('combat').refill(p);
  const es = list.map(([x, z]) => { const e = g.enemies.spawn('brute', [x, 0, z], { yaw: Math.PI }); e.hp = e.maxHp = 1e6; e.stunT = 99; return e; });
  window.__adv(50); for (const e of es) e.stunT = 99;
  const target = p.hip.target ? es.indexOf(p.hip.target) : null;
  window.__pad.trigger('RT', 1); window.__adv(ms); window.__pad.trigger('RT', 0); window.__adv(30);
  const r = { target, dmg: es.map((e) => Math.round(e.maxHp - e.hp)) };
  g.enemies.clear(); return r;
}, [list, id, ms]);

export default {
  name: 'Disparo desde la cadera',
  waitState: 'menu',
  async setup(ctx) {
    const { page } = ctx; pad = ctx.pad; E = (fn, a) => page.evaluate(fn, a);
    await E(() => window.__game.events.emit('menu:start', { classId: 'medic', difficulty: 'normal', mode: 'horde' }));
    await waitFor(page, () => window.__game.player && window.__game.state === 'playing', { timeout: 10000, what: 'partida' });
    await E(() => {
      const g = window.__game; g.loop.stop(); const dt = g.loop.fixedDt;
      window.__adv = (ms) => { for (let i = Math.max(1, Math.round(ms / 1000 / dt)); i--;) { g.loop.stepN(1); for (const s of g.systems) if (s.update && (g.state === 'playing' || s.alwaysRun)) s.update(dt, 1); } };
    });
    await pad.reset();
  },
  cases: [
    {
      name: 'dentro del círculo: dispara al más cercano aunque no esté en el centro',
      async run() {
        const r = await shoot([[0.6, 0], [-1.8, 5]]);
        assert.eq(r.target, 1, 'objetivo'); assert.gt(r.dmg[1], 0, 'daño al cercano'); assert.eq(r.dmg[0], 0, 'el lejano no recibe');
      },
    },
    {
      name: 'fuera del círculo o del alcance del arma: no elige objetivo',
      async run() {
        const a = await shoot([[-8, 2]]); assert.eq(a.target, null, 'fuera del círculo'); assert.eq(a.dmg[0], 0);
        const b = await shoot([[1.8, -3]], { id: 'shotgun' }); assert.eq(b.target, null, 'escopeta a 15 m');
        const c = await shoot([[1.8, -3]]); assert.eq(c.target, 0, 'rifle a 15 m');
      },
    },
    {
      name: 'el círculo coincide con el 23,5 % de la altura de la pantalla',
      async run() {
        const r = await E(() => {
          const g = window.__game, p = g.player, k = g.config.hipfire.circleRadius; g.teleport(0, 12, 0); g.service('camera').setYawPitch(0, -0.05); window.__adv(1000);
          let bad = 0, n = 0;
          for (let x = -6; x <= 6; x += 0.25) {
            g.enemies.clear(); const e = g.enemies.spawn('grunt', [x, 0, 2]); e.stunT = 99; window.__adv(17); g.camera.updateMatrixWorld();
            const inside = e.hitboxes.map((h) => { const v = h.min.clone().add(h.max).multiplyScalar(0.5).project(g.camera); return Math.hypot(v.x * g.camera.aspect, v.y) / 2; });
            const d = Math.min(...inside); if (Math.abs(d - k) < 0.02) continue;
            n++; if ((d < k) !== !!p.hip.target) bad++;
          }
          g.enemies.clear(); return { bad, n };
        });
        assert.gt(r.n, 30); assert.eq(r.bad, 0, 'posiciones mal clasificadas');
      },
    },
    {
      name: 'menos preciso cuanto más lejos; corriendo peor y agachado mejor',
      async run() {
        const r = await E(() => {
          const g = window.__game, p = g.player, S = window.__game.combat.spread, o = {};
          const hip = p.hip, was = p.move.mode, sp = p.move.speed;
          hip.target = {}; p.move.mode = 'idle'; hip.dist = 4; o.near = S(); hip.dist = 20; o.far = S();
          hip.target = null; o.none = S(); hip.target = {}; p.move.mode = 'run'; o.run = S(); p.move.mode = 'air'; o.air = S(); p.move.mode = 'crouch'; p.move.speed = 0; o.crouch = S();
          hip.target = null; p.move.mode = was; p.move.speed = sp; return o;
        });
        assert.gt(r.far, r.near * 1.5); assert.ok(r.none >= r.far, 'fuera de alcance no es más preciso'); assert.near(r.run / r.far, 1.6, 1e-6); assert.near(r.air / r.far, 2, 1e-6); assert.near(r.crouch / r.far, 0.8, 1e-6);
      },
    },
    {
      name: 'no dispara a través de muros ni elige objetivo al apuntar con LT',
      async run() {
        const r = await E(() => {
          const g = window.__game, p = g.player, o = {}; g.enemies.clear();
          g.teleport(0, 12, 0); g.service('camera').setYawPitch(0, -0.05); window.__adv(500);
          const e = g.enemies.spawn('grunt', [1, 0, 4]); e.stunT = 99; window.__adv(50); o.free = p.hip.target === e;
          window.__pad.trigger('LT', 1); window.__adv(50); o.aim = p.hip.target; window.__pad.trigger('LT', 0); window.__adv(50);
          const ph = g.service('physics'), ray = ph.raycast; ph.raycast = (a, d, m, opt) => (opt && opt.entities === false ? { distance: 1, point: a, normal: a } : ray(a, d, m, opt));
          window.__adv(50); o.wall = p.hip.target; ph.raycast = ray; g.enemies.clear(); return o;
        });
        assert.ok(r.free, 'visible'); assert.eq(r.aim, null, 'con LT'); assert.eq(r.wall, null, 'tapado');
      },
    },
    {
      name: 'hit marker: sobre el enemigo, más chico cuanto más lejos, uno por enemigo y disparo',
      async run({ shot }) {
        const r = await E(() => {
          const g = window.__game, p = g.player, o = {};
          const vis = () => [...document.querySelectorAll('.hz-hit')].filter((e) => +e.style.opacity > 0);
          const go = (list, id, slot, type = 'brute') => {
            g.horde.jump(1); g.enemies.clear(); g.teleport(0, 12, 0); g.service('camera').setYawPitch(0, -0.05);
            p.inventory.slots[1] = 'shotgun'; g.events.emit('weapon:switchRequest', { who: p, slot, weaponId: id }); window.__adv(1500); g.service('combat').refill(p);
            const es = list.map(([x, z]) => { const e = g.enemies.spawn(type, [x, 0, z], { yaw: Math.PI }); e.hp = e.maxHp = 1e6; e.stunT = 9; return e; }); window.__adv(50);
            let hits = 0; const who = new Set(); const off = g.events.on('damage:dealt', (ev) => { if (ev.source === p) { hits++; who.add(ev.target); } });
            window.__pad.trigger('RT', 1); for (let i = 0; i < 60 && !hits; i++) window.__adv(17); window.__pad.trigger('RT', 0); off();
            g.camera.updateMatrixWorld();
            const m = vis().map((el) => { const b = el.getBoundingClientRect(), i = el.querySelectorAll('i'); const w = i[0].getBoundingClientRect(); return { x: b.left, y: b.top, w: w.width }; });
            const at = es.map((e) => { const h = e.hitboxes.find((q) => q.part === 'body'), a = h.min.clone().add(h.max).multiplyScalar(0.5).project(g.camera); return { x: (a.x + 1) / 2 * innerWidth, y: (1 - a.y) / 2 * innerHeight }; });
            return { hits, m, at, who: who.size };
          };
          o.near = go([[-1.5, 6]], 'assaultRifle', 0); o.far = go([[1.5, -6]], 'assaultRifle', 0);
          o.sg1 = go([[0.5, 8]], 'shotgun', 1); o.sg2 = go([[-0.45, 6], [0.45, 6]], 'shotgun', 1, 'grunt');
          g.renderer.render(g.scene, g.camera); return o;
        });
        await shot('hitmarker');
        for (const k of ['near', 'far', 'sg1']) { assert.eq(r[k].m.length, 1, `${k}: una marca`); assert.lt(Math.hypot(r[k].m[0].x - r[k].at[0].x, r[k].m[0].y - r[k].at[0].y), 90, `${k}: sobre el enemigo`); }
        assert.gt(r.near.m[0].w, r.far.m[0].w * 1.5, 'más grande de cerca');
        assert.gt(r.sg1.hits, 3, 'varios perdigones'); assert.gt(r.sg2.hits, 3); assert.eq(r.sg2.who, 2, 'el disparo alcanza a los dos'); assert.eq(r.sg2.m.length, 2, 'una marca por enemigo');
      },
    },
    {
      name: 'retícula: oculta desde la cadera, visible al apuntar',
      async run() {
        const hid = () => E(() => document.querySelector('.hz-xh').classList.contains('hide'));
        await E(() => window.__adv(100)); assert.eq(await hid(), true, 'cadera');
        await pad.trigger('LT', 1); await E(() => window.__adv(100)); assert.eq(await hid(), false, 'apuntando');
        await pad.trigger('LT', 0); await E(() => window.__adv(100)); assert.eq(await hid(), true, 'al soltar');
      },
    },
    {
      name: 'patada: pasar por encima de una cobertura golpea y aturde al que está detrás',
      async run() {
        const r = await E(() => {
          const g = window.__game, p = g.player, ph = g.service('physics'), out = {};
          // Busca en el mapa una cobertura baja que se pueda pasar por encima.
          const V = p.pos.constructor; let L = null, at = null;
          for (const c of g.level.data.coverEdges) {
            if (c.height !== 'low' || c.len < 1.2 || c.baseY > 0.1) continue;
            const x = (c.a[0] + c.b[0]) / 2 + c.normal[0] * 0.5, z = (c.a[1] + c.b[1]) / 2 + c.normal[1] * 0.5;
            const q = ph.queryLedge(new V(x, c.baseY, z), new V(-c.normal[0], 0, -c.normal[1]));
            if (q && q.kind === 'vault') { L = { x: q.landPos.x, y: q.landPos.y, z: q.landPos.z }; at = [x, z, Math.atan2(c.normal[0], c.normal[1])]; break; }
          }
          if (!L) return null;
          for (const t of ['grunt', 'brute']) {
            g.enemies.clear(); g.teleport(...at); window.__adv(100);
            const e = g.enemies.spawn(t, [L.x, L.y, L.z]); e.hp = e.maxHp = 1000; e.bornT = 9; e.target = null; e.retargetT = 9;
            window.__pad.down('Y'); window.__adv(34); window.__pad.up('Y'); out.mode = p.move.mode; window.__adv(260);
            out[t] = [e.maxHp - e.hp, +e.stunT.toFixed(1)]; window.__adv(600);
          }
          g.enemies.clear(); return out;
        });
        assert.ok(r, 'hay una cobertura saltable'); assert.eq(r.mode, 'vault');
        assert.eq(r.grunt[0], 50, 'daño'); assert.gt(r.grunt[1], 1, 'aturdido'); assert.eq(r.brute[0] > 0, true); assert.eq(r.brute[1], 0, 'el Bruto no se aturde');
      },
    },
    {
      name: 'Escudero: de frente prefiere a otro enemigo a tiro; solo, abierto o de lado cuenta como uno más',
      async run() {
        const r = await E(() => {
          const g = window.__game, p = g.player, o = {};
          const go = (id, list, prep) => {
            g.enemies.clear(); g.teleport(0, 12, 0); g.service('camera').setYawPitch(0, -0.05);
            const slot = id === 'assaultRifle' ? 0 : 1; if (slot) p.inventory.slots[1] = id;
            g.events.emit('weapon:switchRequest', { who: p, slot, weaponId: id }); window.__adv(1500);
            const es = list.map(([t, x, z, yaw = Math.PI]) => { const e = g.enemies.spawn(t, [x, 0, z], { yaw }); e.hp = e.maxHp = 1e6; e.bornT = -99; return e; });   // sin nacer del todo: quietos
            if (prep) prep(es); window.__adv(50);
            return es.indexOf(p.hip.target);
          };
          const S = ['shielder', 0, 7], far = ['grunt', 1.2, 2];
          o.other = go('assaultRifle', [S, far]);
          o.alone = go('assaultRifle', [S]);
          o.behind = go('assaultRifle', [S, ['grunt', 0, 4]]);
          o.open = go('assaultRifle', [S, far], ([e]) => { e.stunT = 9; });
          o.side = go('assaultRifle', [['shielder', 0, 7, Math.PI / 2], far]);
          o.back = go('assaultRifle', [['shielder', 0, 7, 0], far]);
          o.sniper = go('sniper', [S, ['grunt', 0.8, 5]]);
          g.enemies.clear(); g.events.emit('weapon:switchRequest', { who: p, slot: 0, weaponId: 'assaultRifle' }); p.inventory.slots[1] = null; window.__adv(1500);
          return o;
        });
        assert.eq(r.other, 1, 'con otro a tiro, va al otro'); assert.eq(r.alone, 0, 'solo: como siempre'); assert.eq(r.behind, 0, 'el de detrás también está tapado: gana el más cercano');
        assert.eq(r.open, 0, 'escudo caído'); assert.eq(r.side, 0, 'de costado'); assert.eq(r.back, 0, 'de espaldas'); assert.eq(r.sniper, 0, 'el francotirador lo atraviesa');
      },
    },
  ],
};

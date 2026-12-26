// Suite 26 — Poses que pide la mecánica (a ciegas, granada, cargar, torreta), trayectoria de la granada y retroceso.
import { assert, waitFor } from '../lib.mjs';

let E;
export default {
  name: 'Gestos, granada y retroceso',
  waitState: 'menu',
  async setup({ page, pad }) {
    E = (fn, a) => page.evaluate(fn, a);
    await E(() => window.__game.events.emit('menu:start', { classId: 'medic', difficulty: 'normal', mode: 'horde' }));
    await waitFor(page, () => window.__game.player && window.__game.state === 'playing', { timeout: 10000, what: 'partida' });
    await E(() => {
      const g = window.__game, P = window.__pad; g.loop.stop(); const dt = g.loop.fixedDt;
      window.__adv = (ms) => { for (let i = Math.max(1, Math.round(ms / 1000 / dt)); i--;) { g.loop.stepN(1); for (const s of g.systems) if (s.update && (g.state === 'playing' || s.alwaysRun)) s.update(dt, 1); } };
      window.__tap = (b) => { P.down(b); window.__adv(40); P.up(b); window.__adv(40); };
      window.__rig = () => g.player.rig.state + '/' + g.player.rig.upper;
      /** Pega al jugador a la primera cobertura de esa altura; at = 0..1 a lo largo de la cara. */
      window.__cover = (h, at) => {
        for (const c of g.level.data.coverEdges) {
          if (c.height !== h || c.len < 1.5 || c.baseY > 0.1) continue;
          g.teleport(c.a[0] + (c.b[0] - c.a[0]) * at + c.normal[0] * 0.7, c.a[1] + (c.b[1] - c.a[1]) * at + c.normal[1] * 0.7, Math.atan2(c.normal[0], c.normal[1]));
          window.__adv(100); window.__tap('A'); window.__adv(1200);
          if (g.player.cover && g.player.cover.height === h) return true;
        }
        return false;
      };
      window.__arc = () => g.scene.getObjectByName('grenadeArc');
      window.__weapon = (id) => {
        const p = g.player, slot = id === 'assaultRifle' ? 0 : id === 'pistol' ? 2 : 1;
        if (slot === 1) p.inventory.slots[1] = id;
        if (p.weapon.id !== id) g.events.emit('weapon:switchRequest', { who: p, slot, weaponId: id });
        window.__adv(1500); g.service('combat').refill(p);
      };
    });
    await pad.reset();
  },
  cases: [
    {
      name: 'cargar una pieza pide la pose carry (y al saltar, la del salto); al soltarla vuelve la normal',
      async run() {
        const r = await E(() => {
          const g = window.__game, o = {}; g.teleport(0, 6, 0);
          g.events.emit('shop:purchased', { item: { kind: 'fort', fortType: 'turret' }, cost: 0 });
          window.__pad.stick('LS', 0, 1); window.__adv(300); o.carry = window.__rig(); o.type = g.player.rig.body.params.type; o.speed = g.player.rig.body.params.speed;
          window.__pad.stick('LS', 0, 0); window.__pad.down('Y'); window.__adv(120); window.__pad.up('Y'); o.air = window.__rig(); window.__adv(1500);
          window.__pad.trigger('RT', 1); window.__adv(60); window.__pad.trigger('RT', 0); window.__adv(200); o.after = window.__rig(); o.n = g.forts.list.length;
          return o;
        });
        assert.eq(r.carry, 'carry/none'); assert.eq(r.type, 'turret'); assert.gt(r.speed, 1); assert.oneOf(r.air, ['jump/none', 'fall/none']); assert.eq(r.after, 'idle/none'); assert.eq(r.n, 1, 'colocada');
      },
    },
    {
      name: 'torreta: pose mounted, con aviso de disparo; al bajar vuelve la normal',
      async run() {
        const r = await E(() => {
          const g = window.__game, o = {}; g.forts.act(g.forts.list[0], 'mount'); window.__adv(200);
          o.on = window.__rig(); o.quiet = g.player.rig.body.params.firing;
          window.__pad.trigger('RT', 1); window.__adv(200); o.firing = g.player.rig.body.params.firing; window.__pad.trigger('RT', 0); window.__adv(50);
          window.__tap('B'); window.__adv(200); o.off = window.__rig(); g.forts.restore([]); return o;
        });
        assert.eq(r.on, 'mounted/aim'); assert.eq(r.quiet, false); assert.eq(r.firing, true); assert.eq(r.off, 'idle/none');
      },
    },
    {
      name: 'a ciegas: disparar sin LT desde cobertura baja y alta; asomado o en campo abierto, no',
      async run() {
        const r = await E(() => {
          const g = window.__game, o = {};
          for (const h of ['low', 'high']) {
            o[h] = window.__cover(h, h === 'high' ? 0.95 : 0.5); window.__weapon('assaultRifle');
            const n = g.player.weapon.shots;
            window.__pad.trigger('RT', 1); window.__adv(500); o[h + 'Up'] = window.__rig(); o[h + 'Shots'] = g.player.weapon.shots - n;
            window.__pad.trigger('RT', 0); window.__adv(700); o[h + 'Off'] = window.__rig();
          }
          window.__cover('low', 0.5); window.__pad.trigger('LT', 1); window.__adv(300); window.__pad.trigger('RT', 1); window.__adv(300); o.peek = window.__rig(); window.__pad.reset(); window.__adv(500);
          g.teleport(0, 6, 0); window.__adv(100); window.__pad.trigger('RT', 1); window.__adv(300); o.open = window.__rig(); window.__pad.reset(); window.__adv(500);
          return o;
        });
        assert.ok(r.low && r.high, 'coberturas'); assert.eq(r.lowUp, 'coverLow/blindfire'); assert.eq(r.highUp, 'coverHigh/blindfire');
        assert.gt(r.lowShots, 3); assert.gt(r.highShots, 3); assert.eq(r.lowOff, 'coverLow/none'); assert.eq(r.highOff, 'coverHigh/none');
        assert.eq(r.peek, 'peek/fire'); assert.eq(r.open, 'idle/fire');
      },
    },
  ],
};

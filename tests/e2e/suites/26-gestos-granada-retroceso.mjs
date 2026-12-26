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
    {
      name: 'a ciegas no se atraviesa el muro: en el centro de una cobertura alta da en ella; en el extremo y sobre una baja, sí se acierta',
      async run() {
        const r = await E(() => {
          const g = window.__game, p = g.player, ph = g.service('physics'), en = g.enemies, V = p.pos.constructor, o = { center: [], edge: [], noCover: [], low: [] };
          window.__weapon('assaultRifle'); const dt0 = p.damageTaken; p.damageTaken = 0;
          const S = g.config.weapons, k = S.spreadBlindFireMult; S.spreadBlindFireMult = 0;
          const shootAt = (x, z, n) => {                         // enemigo quieto al otro lado; daño recibido con 0,6 s de fuego
            en.clear(); const e = en.spawn('grunt', [x - n[0] * 3, 0, z - n[1] * 3]); e.hp = e.maxHp = 1e6;
            g.service('combat').refill(p); g.service('camera').setYawPitch(Math.atan2(n[0], n[1]), 0);
            window.__pad.trigger('RT', 1); for (let i = 0; i < 12; i++) { e.pos.set(x - n[0] * 3, 0, z - n[1] * 3); e.stunT = 1; window.__adv(50); } window.__pad.trigger('RT', 0); window.__adv(100);
            const d = e.maxHp - e.hp; en.clear(); return d;
          };
          const clear = (x, z, n) => { for (let d = 1.2; d < 3.4; d += 0.4) if (!ph.capsuleFree(x - n[0] * d, 0.4, z - n[1] * d, 0.3, 1.4)) return false; return true; };
          const go = (c, at) => {
            const x = c.a[0] + (c.b[0] - c.a[0]) * at, z = c.a[1] + (c.b[1] - c.a[1]) * at, n = c.normal;
            g.teleport(x + n[0] * 0.7, z + n[1] * 0.7, Math.atan2(n[0], n[1])); window.__adv(100); window.__tap('A'); window.__adv(1200);
            return !!(p.cover && p.cover.height === c.height);
          };
          for (const h of ['high', 'low']) for (const c of g.level.data.coverEdges) {
            const mx = (c.a[0] + c.b[0]) / 2, mz = (c.a[1] + c.b[1]) / 2, n = c.normal;
            if (c.height !== h || c.len < 1.8 || c.len > 8 || c.baseY > 0.1 || !clear(mx, mz, n) || (h === 'high' ? o.center : o.low).length >= 4) continue;
            if (!go(c, 0.5)) continue;
            const x = p.pos.x, z = p.pos.z; (h === 'high' ? o.center : o.low).push(shootAt(x, z, n));
            if (h === 'low') continue;
            window.__tap('B'); window.__pad.stick('LS', 0, -1); window.__adv(500); window.__pad.stick('LS', 0, 0); window.__adv(200);
            g.teleport(x, z, Math.atan2(n[0], n[1])); window.__adv(100); if (!p.cover) o.noCover.push(shootAt(x, z, n));
            if (!go(c, 0.8)) continue;
            // Hasta el extremo con el stick (la cámara mira al muro)
            g.service('camera').setYawPitch(Math.atan2(n[0], n[1]), 0);
            const T = p.cover.info.tangent, dir = Math.sign(T.x * (c.b[0] - c.a[0]) + T.z * (c.b[1] - c.a[1]));
            window.__pad.stick('LS', dir, 0); window.__adv(2500); window.__pad.stick('LS', 0, 0); window.__adv(100);
            if (!p.cover) continue;
            const t = p.cover.info.tangent, s = p.cover.info.atRightEdge ? 1 : p.cover.info.atLeftEdge ? -1 : 0;
            const ex = p.pos.x + t.x * s * 0.5, ez = p.pos.z + t.z * s * 0.5;   // enemigo delante, medio metro hacia fuera
            if (s && ph.lineOfSight(new V(ex, 1.42, ez), new V(ex - n[0] * 3, 1.2, ez - n[1] * 3))) for (const sh of [1, -1]) { p.shoulder = sh; o.edge.push(shootAt(ex, ez, n)); }
            p.shoulder = 1;
          }
          S.spreadBlindFireMult = k; p.damageTaken = dt0; g.teleport(0, 6, 0); window.__adv(200); return o;
        });
        const j = JSON.stringify(r);
        assert.gt(r.center.length, 1, `muros probados ${j}`); assert.ok(r.center.every((d) => d === 0), `el muro para las balas ${j}`);
        assert.ok(r.noCover.every((d) => d === 0), `también de pie junto al muro ${j}`);
        assert.gt(r.edge.length, 1, `extremos probados ${j}`); assert.ok(r.edge.every((d) => d > 0), `en el extremo se acierta ${j}`);
        assert.gt(r.low.length, 1, `bajas probadas ${j}`); assert.ok(r.low.every((d) => d > 0), `por encima de una baja se acierta ${j}`);
      },
    },
    {
      name: 'granada: un toque la lanza con su gesto y sin enseñar la trayectoria; recargando no corta la pose',
      async run() {
        const r = await E(() => {
          const g = window.__game, p = g.player, o = {}; g.teleport(0, 6, 0); p.grenades = 4; p.grenadeCd = 0; window.__adv(100);
          window.__pad.down('LB'); window.__adv(60); o.arc = window.__arc().visible; o.before = p.grenades; window.__pad.up('LB'); window.__adv(40); o.after = p.grenades; o.pose = window.__rig();
          window.__adv(1500); o.end = window.__rig();
          window.__game.combat.setAmmo(5); window.__tap('RB'); window.__tap('LB'); o.reload = window.__rig(); o.left = p.grenades; window.__adv(4000); return o;
        });
        assert.eq(r.arc, false, 'trayectoria con un toque'); assert.eq(r.before, 4, 'sale al soltar'); assert.eq(r.after, 3); assert.eq(r.pose, 'idle/grenade'); assert.eq(r.end, 'idle/none');
        assert.eq(r.reload, 'idle/reload'); assert.eq(r.left, 2);
      },
    },
    {
      name: 'granada: la trayectoria acaba justo donde explota (cadera, apuntando, contra un muro, rebotando y a un enemigo)',
      async run({ shot }) {
        const r = await E(() => {
          const g = window.__game, p = g.player, out = []; let boom = null;
          const off = g.events.on('combat:explosion', (e) => { if (e.source === p) boom = [e.pos.x, e.pos.y, e.pos.z]; });
          const go = (name, { yaw = 0, pitch = -0.1, aim = false, enemy = false, move = false }) => {
            g.enemies.clear(); g.teleport(0, 12, yaw); p.grenades = 4; p.grenadeCd = 0; g.service('camera').setYawPitch(yaw, pitch); window.__adv(300);
            if (enemy) { const e = g.enemies.spawn('brute', [0, 0, 2], { yaw: Math.PI }); e.stunT = 99; e.hp = e.maxHp = 1e6; }
            if (aim) window.__pad.trigger('LT', 1);
            if (move) window.__pad.stick('LS', 1, 0);
            window.__pad.down('LB'); window.__adv(700);
            const vis = window.__arc().visible;
            boom = null; window.__pad.up('LB');
            // La última trayectoria dibujada usa la cámara de este mismo paso: se compara con la del lanzamiento.
            const want = p.grenadeAim.end.toArray(); window.__adv(17); window.__pad.stick('LS', 0, 0); window.__pad.trigger('LT', 0); window.__adv(2000);
            out.push({ name, vis, thrown: p.grenades === 3, d: boom ? Math.hypot(boom[0] - want[0], boom[1] - want[1], boom[2] - want[2]) : 99, far: Math.hypot(want[0] - p.pos.x, want[2] - p.pos.z) });
          };
          go('cadera', {}); go('arriba', { pitch: 0.6 }); go('al suelo', { pitch: -0.7 }); go('apuntando', { aim: true, pitch: 0.1 });
          for (let i = 1; i < 8; i++) go(`giro ${i}`, { yaw: i * Math.PI / 4, pitch: 0.05 });
          go('enemigo', { enemy: true, pitch: -0.12 }); go('en marcha', { move: true });
          off(); g.enemies.clear();
          g.teleport(0, 12, 0); p.grenadeCd = 0; g.service('camera').setYawPitch(0, -0.05); window.__pad.down('LB'); window.__adv(600); g.renderer.render(g.scene, g.camera);
          return out;
        });
        await shot('trayectoria');
        await E(() => { window.__tap('B'); window.__pad.reset(); window.__adv(100); });
        for (const c of r) { assert.ok(c.vis, `${c.name}: se ve`); assert.ok(c.thrown, `${c.name}: se lanza`); assert.lt(c.d, c.name === 'en marcha' ? 0.25 : 0.02, `${c.name}: distancia a la explosión`); }
        assert.gt(Math.max(...r.map((c) => c.far)), 10, 'alcance');
      },
    },
    {
      name: 'granada: B la guarda sin golpear; sin granadas, cargando una pieza o muerto no hay trayectoria ni lanzamiento',
      async run() {
        const r = await E(() => {
          const g = window.__game, p = g.player, o = {}; let swings = 0; const off = g.events.on('melee:swing', () => swings++);
          const start = (n) => { window.__pad.reset(); g.teleport(0, 6, 0); p.grenades = n; p.grenadeCd = 0; window.__adv(800); window.__pad.down('LB'); window.__adv(300); };
          start(3); const on = [...document.querySelectorAll('*')].some((e) => !e.children.length && /Guardar la granada/.test(e.textContent)); o.prompt = on; o.vis = window.__arc().visible;
          window.__tap('B'); o.cancelled = window.__arc().visible; window.__pad.up('LB'); window.__adv(100); o.kept = p.grenades; o.swings = swings;
          window.__tap('B'); window.__adv(50); o.melee = swings; window.__adv(900);
          start(0); o.none = window.__arc().visible; window.__pad.up('LB'); window.__adv(50); o.zero = p.grenades;
          start(3); g.events.emit('shop:purchased', { item: { kind: 'fort', fortType: 'barrier' }, cost: 0 }); window.__adv(50); o.carry = window.__arc().visible; window.__pad.up('LB'); window.__adv(50); o.carryKept = p.grenades; g.forts.cancelCarry(); window.__adv(100);
          start(3); p.applyDamage(1e6, {}); window.__adv(50); o.dead = window.__arc().visible; window.__pad.up('LB'); window.__adv(50); o.deadKept = p.grenades;
          off(); window.__pad.reset(); return o;
        });
        assert.ok(r.vis); assert.ok(r.prompt, 'aviso de B'); assert.eq(r.cancelled, false); assert.eq(r.kept, 3); assert.eq(r.swings, 0, 'B no golpea'); assert.eq(r.melee, 1, 'B vuelve a golpear');
        assert.eq(r.none, false); assert.eq(r.zero, 0); assert.eq(r.carry, false); assert.eq(r.carryKept, 3); assert.eq(r.dead, false); assert.eq(r.deadKept, 3);
      },
    },
    {
      name: 'granada: sin granadas B golpea; perder el mando o el foco la guarda; cambiar de arma a la vez no deja el modelo equivocado',
      async run() {
        const r = await E(() => {
          const g = window.__game, p = g.player, P = window.__pad, o = {}; let swings = 0; const off = g.events.on('melee:swing', () => swings++);
          if (!p.alive) { g.horde.jump(1); g.service('player').restore(null); } p.damageTaken = 0; g.enemies.clear();
          const start = (n) => { P.reset(); window.__adv(50); g.teleport(0, 6, 0); p.grenades = n; p.grenadeCd = 0; window.__adv(1000); P.down('LB'); window.__adv(300); };
          start(0); window.__tap('B'); o.empty = swings;
          start(3); P.disconnect(); window.__adv(100); o.pad = p.grenades; o.arc = window.__arc().visible; P.connect(); P.reset(); window.__adv(200); o.back = p.grenades;
          P.reset(); window.__adv(200); const key = (t) => window.dispatchEvent(new KeyboardEvent(t, { code: 'KeyG' }));
          key('keydown'); window.__adv(300); o.keyArc = window.__arc().visible; window.dispatchEvent(new Event('blur')); window.__adv(100); o.blur = p.grenades;
          key('keydown'); window.__adv(300); key('keyup'); window.__adv(100); o.key = p.grenades;
          window.__weapon('assaultRifle'); p.grenadeCd = 0; window.__tap('Down'); window.__adv(150); window.__tap('Left'); window.__tap('LB'); window.__adv(1500);
          o.id = p.weapon.id; o.model = p.rig.weapon.id; o.shown = p.weaponProp.root === p.rig.weapon.root && p.rig.weapon.root.visible; o.left = p.grenades;
          off(); P.reset(); return o;
        });
        assert.eq(r.empty, 1, 'B golpea sin granadas'); assert.eq(r.pad, 3, 'mando perdido'); assert.eq(r.arc, false); assert.eq(r.back, 3, 'al volver');
        assert.ok(r.keyArc, 'con teclado'); assert.eq(r.blur, 3, 'foco perdido'); assert.eq(r.key, 2, 'soltar G lanza');
        assert.eq(r.left, 1, 'granada durante el cambio'); assert.eq(r.id, 'assaultRifle'); assert.eq(r.model, 'assaultRifle', 'modelo en la mano'); assert.ok(r.shown);
      },
    },
    {
      name: 'granada: soltar LB en pleno salto de cobertura la lanza al terminar (una sola vez); B antes de acabar la guarda',
      async run() {
        const r = await E(() => {
          const g = window.__game, p = g.player, P = window.__pad, o = {};
          const go = (cancel) => {
            P.reset(); window.__adv(50); o.cover = window.__cover('low', 0.5); p.grenades = 3; p.grenadeCd = 0; window.__adv(50);
            P.down('LB'); window.__adv(300); P.down('Y'); window.__adv(50); P.up('Y'); const mode = p.move.mode;
            window.__adv(50); P.up('LB'); window.__adv(50); const during = p.grenades, still = p.move.mode;
            if (cancel) window.__tap('B');
            window.__adv(900); const after = p.grenades; window.__adv(1500);
            return { mode, still, during, after, end: p.grenades, armed: p.grenadeAim.armed };
          };
          o.late = go(false); o.cancel = go(true); P.reset(); return o;
        });
        assert.ok(r.cover); assert.eq(r.late.mode, 'vault'); assert.eq(r.late.still, 'vault', 'se suelta durante el salto');
        assert.eq(r.late.during, 3, 'no sale a mitad'); assert.eq(r.late.after, 2, 'sale al acabar'); assert.eq(r.late.end, 2, 'solo una'); assert.eq(r.late.armed, false);
        assert.eq(r.cancel.end, 3, 'B la guarda'); assert.eq(r.cancel.armed, false);
      },
    },
    {
      name: 'retroceso: cada arma empuja distinto, vuelve solo salvo su parte fija, y desde la cadera apenas se nota',
      async run() {
        const r = await E(() => {
          const g = window.__game, p = g.player, cam = g.service('camera'), o = {};
          if (!p.alive) { g.horde.jump(1); g.service('player').restore(null); }
          p.damageTaken = 0; g.enemies.clear();
          const shot = (id, aim, ms = 17) => {
            g.teleport(0, 12, 0); window.__weapon(id); if (aim) window.__pad.trigger('LT', 1); window.__adv(400); cam.setYawPitch(0, 0);
            const n = p.weapon.shots; let peak = 0, side = 0;
            window.__pad.trigger('RT', 1); for (let i = 0; i < Math.max(1, Math.round(ms / 17)); i++) { window.__adv(17); peak = Math.max(peak, cam.pitch); side = Math.max(side, Math.abs(cam.yaw)); }
            window.__pad.trigger('RT', 0); for (let i = 0; i < 90; i++) { window.__adv(17); peak = Math.max(peak, cam.pitch); side = Math.max(side, Math.abs(cam.yaw)); }
            const res = { n: p.weapon.shots - n, peak, side, end: cam.pitch, yaw: cam.yaw }; window.__pad.reset(); window.__adv(200); return res;
          };
          o.one = {}; for (const id of ['assaultRifle', 'pistol', 'shotgun', 'sniper', 'hmg', 'launcher']) o.one[id] = shot(id, true);
          o.burst = shot('assaultRifle', true, 1000); o.hip = shot('assaultRifle', false, 1000); o.hipShotgun = shot('shotgun', false);
          // Tirar hacia abajo mientras dura: al soltar, la mira no cae por debajo de donde la dejó el jugador.
          g.teleport(0, 12, 0); window.__weapon('shotgun'); window.__pad.trigger('LT', 1); window.__adv(400); cam.setYawPitch(0, 0);
          window.__pad.trigger('RT', 1); window.__adv(100); window.__pad.trigger('RT', 0); window.__pad.stick('RS', 0, -1); window.__adv(120); window.__pad.stick('RS', 0, 0); window.__adv(17); const at = cam.pitch; window.__adv(1000);
          o.pull = [at, cam.pitch]; window.__pad.reset(); window.__weapon('assaultRifle');
          o.cfg = Object.fromEntries(Object.keys(o.one).map((id) => [id, g.config.weapons[id].kick])); return o;
        });
        const D = 180 / Math.PI;
        for (const id in r.one) { const s = r.one[id], k = r.cfg[id]; assert.eq(s.n, 1, `${id}: un disparo`); assert.gt(s.peak, k.up * 0.6, `${id}: sube`); assert.lt(s.peak, k.up * 1.01, id); assert.near(s.end, k.up * k.keep, 0.0006, `${id}: se queda su parte`); }
        const P = (id) => r.one[id].peak;
        assert.gt(P('launcher'), P('shotgun')); assert.gt(P('shotgun'), P('sniper')); assert.gt(P('sniper'), P('pistol')); assert.gt(P('pistol'), P('assaultRifle')); assert.gt(P('assaultRifle'), P('hmg'));
        assert.gt(r.burst.n, 8); assert.gt(r.burst.end * D, 0.5, 'la ráfaga sube'); assert.lt(r.burst.peak * D, 4, 'pero se controla');
        assert.lt(r.hip.peak, r.burst.peak * 0.35, 'cadera'); assert.near(r.hip.end, 0, 0.0006, 'cadera: vuelve entera');
        assert.gt(r.pull[1], r.pull[0] - 0.03, 'corregir no se paga dos veces');
      },
    },
  ],
};

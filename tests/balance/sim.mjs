// Bot que juega solo la Horda para medir el balance (no es una prueba de aprobado/suspenso). Antes: node build.js --debug
// node tests/balance/sim.mjs <facil|normal|dificil|insano> <hastaOleada> [precisión] [clase] [fracción de daño recibido] [mapa] [desdeOleada]
// Tras 3 muertes en una oleada, la salta con puntos de compensación.
import * as lib from '../e2e/lib.mjs';
const [,, diff='normal', upto='12', accArg='0.5', cls='support', tk='0.45', map='outpost', from='1'] = process.argv;
// Por mapa: defensas en orden de compra [tipo, x, z, giro, y] y puesto del jugador [x, z].
const PLANS = {
  outpost: { stand: [-5, 16.8], spots: [['sentry',-3,-1,0],['barrier',-10,-8.5,0],['sentry',9,4,-1.2],['barrier',20.5,6,-1.57],['barrier',-12.67,-8.5,0],['barrier',-7.33,-8.5,0],['decoy',-10,-1,0],['sentry',-6,4,0],['barrier',20.5,3.33,-1.57],['barrier',20.5,8.67,-1.57],['sentry',12,8,-1.2],['decoy',15,4,0],['sentry',0,7,0],['sentry',5,12,0]] },
  station2: { map: 'station', stand: [18, 14.5, 5], spots: [['sentry',14.5,15,0,5],['sentry',22,14.5,0,5],['sentry',18,37,0,5],['barrier',25.5,33,0,5],['decoy',8,14.5,0,5],['sentry',-18,14.5,0,5],['sentry',26,37,1.57,5]] },   // defendiendo desde la galería
  plaza: { stand: [0, -4, 0.3], spots: [['sentry',-5,-14.5,0],['barrier',0,-13.2,0],['sentry',5,-14.5,0],['barrier',15.5,0,-1.57],['sentry',15,6,-1.57],['barrier',-15.5,0,1.57],['sentry',-15,-6,1.57],['decoy',0,-24,0],['sentry',5,14.5,3.14],['barrier',0,13.2,3.14],['sentry',-5,14.5,3.14],['decoy',24,0,0],['sentry',15,-6,-1.57],['sentry',-15,6,1.57]] },
  plaza2: { map: 'plaza', stand: [42.5, -42.5, 5], spots: [['sentry',42,-46,0.8,5],['sentry',46,-42,0.8,5],['barrier',47,-60.5,-1.57,5],['sentry',30,-42.5,3.14,5],['sentry',42.5,-30,1.57,5],['decoy',20,-44,0,5],['sentry',50,-50,0,5]] },   // defendiendo desde la galería
  station: { stand: [0, 21, 0.3], spots: [['sentry',-4,16,0],['barrier',0,12,0],['sentry',4,16,0],['barrier',18,12,0],['barrier',-18,12,0],['barrier',2.8,12,0],['decoy',0,9.5,0],['sentry',18,16,-0.8],['barrier',-2.8,12,0],['sentry',-18,16,0.8],['barrier',30,39.4,-1.57],['sentry',19,33.5,-1.57],['decoy',14,10,0],['sentry',-19,33.5,1.57]] },
};
const plan = PLANS[map];
if (!plan) throw new Error('mapa sin plan de defensas: ' + map);
const b = await lib.launch();
const { page, logs } = await lib.openGame(b, {});
const mapId = plan.map || map;
if (mapId !== 'outpost') {
  await page.evaluate((m) => { location.hash = 'm=' + m; location.reload(); }, mapId); await lib.sleep(400);
  await lib.waitFor(page, (m) => window.__game && window.__game.state === 'menu' && window.__game.level.data.id === m, { arg: mapId, timeout: 30000 });
}
await page.evaluate(([d,c]) => { window.__game.events.emit('menu:start', { classId: c, difficulty: d, mode: 'horde' }); }, [diff,cls]);
await page.evaluate(([acc,TK,plan]) => {
  const g = window.__game; g.loop.stop(); const dt = g.loop.fixedDt; const T = {};
  const cam = g.service('camera'), ph = g.service('physics'), inp = g.service('input');
  let err = 0, errT = 0, rollT=0;
  const V = g.player.pos.constructor;
  const a = new V(), v = new V();
  window.__retries = 0; window.__log = [];
  const origDown = inp.down, origPressed = inp.pressed;
  const vk = { fire:false, aim:false, reload:false };
  inp.down = (k) => vk[k] || origDown(k); 
  inp.pressed = (k) => (k==='fire' ? vk.fire && g.time.tick%4===0 : k==='reload' ? vk.reload : origPressed(k));
  const spots = plan.spots;
  const origAxis = inp.axis; const mv={x:0,y:0}; let side=1, sideT=0;
  inp.axis = (n) => n==='move' ? mv : origAxis(n);
  function shop() {
    const E = g.economy, F = g.forts;
    for (const f of [...F.list]) { if (!f.alive) F.act(f,'rebuild'); else if (f.hp < f.maxHp*.6) F.act(f,'repair'); }
    E.buy('ammo');
    for (let i=0;i<60;i++) {
      const n = F.list.length;
      const cheap = [];
      if (n < spots.length) { const [t,x,z,yaw,y = 0] = spots[n]; const c = E.fortCost(t,1); if (E.points >= c) { E.spend(c,'x'); F.add(t,1,x,y,z,yaw); continue; } else if (n<4) break; }
      let did = false;
      for (const id of ['unlock:sentry','upgrade:damage','unlock:barrier','upgrade:vitality','unlock:decoy']) if (E.buy(id)) { did = true; break; }
      if (!did) for (const f of F.list) if (F.act(f,'upgrade')) { did = true; break; }
      if (!did) break;
    }
  }
  window.__playWave = (maxS) => {
    const H = g.horde;
    if (H.phase === 'prep') { shop(); g.player.hp = g.player.maxHp; g.teleport(plan.stand[0], plan.stand[1], 0); if (plan.stand[2] > 1) { g.player.pos.y = plan.stand[2]; g.player.prevPos.copy(g.player.pos); } g.events.emit('weapon:switchRequest', { who: g.player, slot: 0, weaponId: 'assaultRifle' }); H.ready(); }
    const n = H.wave, t0 = g.horde.stats.time; let minHp = 1e9, dmg = 0;
    const off = g.events.on('player:hurt', (e) => dmg += e.amount);
    let blind=0, hunts=0, lastHp=-1; let peak=0, simMs=performance.now(), steps=0;
    while (H.phase === 'wave' && g.horde.stats.time - t0 < maxS) {
      const p = g.player; let best = null, bd = 1e9;
      peak=Math.max(peak,g.enemies.count());
      if (steps % 6 === 0) { p.__t = null; for (const e of g.enemies.list) { if (!e.alive) continue; const d = e.pos.distanceTo(p.pos); if (d >= bd) continue; a.set(p.pos.x,p.pos.y+1.5,p.pos.z); v.set(e.pos.x,e.pos.y+e.height*.6,e.pos.z); if (ph.lineOfSight(a,v)) { best = e; bd = d; } } p.__t = best; }
      const t = p.__t && p.__t.alive ? p.__t : null;
      // 20 s sin que baje la vida enemiga (nadie a la vista, o las balas dan en una cobertura): sale a buscar al más cercano (los últimos van marcados en pantalla) y luego vuelve.
      if (steps % 30 === 0) { let hp = 0; for (const e of g.enemies.list) if (e.alive) hp += e.hp; if (hp !== lastHp) blind = 0; lastHp = hp; }
      blind += dt;
      if (steps % 60 === 0 && p.weapon.mag === 0 && p.weapon.reserve === 0 && !g.economy.buy('ammo')) g.economy.add(100, 'x');   // sin balas: pasa por el fabricador
      if (blind > 20) {
        blind = 0; hunts++;
        let q = null, qd = 1e9; for (const e of g.enemies.list) { if (!e.alive) continue; const d = e.pos.distanceTo(p.pos); if (d < qd) { q = e; qd = d; } }
        if (q && qd > 12) { const k = 12 / qd, c = g.enemies.nav.nearest(q.pos.x + (p.pos.x - q.pos.x) * k, q.pos.z + (p.pos.z - q.pos.z) * k, 20); if (c >= 0) { const o = g.enemies.nav.center(c); g.teleport(o.x, o.z, 0); } }
      }
      const w = p.weapon;
      if (w.mag===0 && w.reserve===0 && w.id==='assaultRifle' && w.swapT<=0) g.events.emit('weapon:switchRequest', { who: p, slot: 2, weaponId: 'pistol' });   // sin balas: pistola
      errT -= dt; if (errT <= 0) { errT = .15; err = Math.random() < acc ? 0 : (Math.random()<.5?-1:1)*0.06; }
      if (t) { const o = g.camera.position; const dx=t.pos.x-o.x,dz=t.pos.z-o.z,dy=t.pos.y+(t.guard&&t.guard.alive?.4:t.height*.6)-o.y;   // al Escudero, a las piernas
        cam.setYawPitch(Math.atan2(-dx,-dz)+err, Math.atan2(dy,Math.hypot(dx,dz))); }
      sideT-=dt; if (sideT<=0) { sideT=1.5+Math.random()*2; side=-side; }
      mv.x = mv.y = 0; if (t) { const d = t.pos.distanceTo(p.pos); if (d < 7 || t.type==='brute'&&d<14 || t.boss&&d<16) { mv.x = side*0.8; mv.y=-0.6; } }
      const hide = p.hp < p.maxHp*.35 && p.sinceHit < 5;  // agacharse tras el parapeto: simplificación: no dispara
      vk.aim = !!t; vk.fire = !!t && !hide; vk.reload = w.mag===0 && !w.reloading;
      p.damageTaken = hide ? 0.1 : TK;
      g.loop.stepN(1); for (const s of g.systems) if (s.name==='camera'||s.name==='player') s.update(dt,1);
      steps++;
    }
    off(); vk.fire=vk.aim=false;
    const r = { n, res: H.phase, t: Math.round(g.horde.stats.time - t0), dmg: Math.round(dmg), hunts, peak, k: H.stats.kills, pts: g.economy.points, forts: g.forts.list.filter(f=>f.alive).length+'/'+g.forts.list.length, ms: +((performance.now()-simMs)/steps).toFixed(3) };
    if (H.phase === 'wave') { const w = g.player.weapon; r.ammo = `${w.id} ${w.mag}/${w.reserve}`; r.at = g.player.pos.toArray().map((q) => +q.toFixed(1)).join(); }
    if (H.phase === 'wave') r.left = g.enemies.list.filter(e=>e.alive).map(e=>`${e.type}:${e.mode}${e.los ? ":con tiro" : ""}@${e.pos.x.toFixed(0)},${e.pos.y.toFixed(1)},${e.pos.z.toFixed(0)}`).slice(0,5);
    if (H.phase === 'dead') { H.retry(); }
    for (let i=0;i<400 && H.phase !== 'prep' && H.phase!=='victory' && H.phase!=='wave';i++) g.loop.stepN(1);
    return r;
  };
}, [+accArg,+tk,plan]);
if (+from > 1) await page.evaluate((n) => { const g = window.__game; g.loop.stepN(1); for (let k = 1; k < n; k++) g.economy.add(700 + k * 150, 'x'); g.horde.jump(n); }, +from);
let fails = 0;
for (let i = 0; i < 80; i++) {
  const r = await page.evaluate(() => window.__playWave(240));
  console.log(diff, JSON.stringify(r));
  if (r.res === 'dead') { if (++fails >= 3) { fails = 0; await page.evaluate((n) => { const g=window.__game; g.economy.add(g.config.enemies && 1500+n*150,'x'); g.horde.jump(n+1); }, r.n); } } else if (r.res==='wave') break; else fails = 0;
  if (r.n >= +upto && r.res !== 'dead') break;
}
console.log('errores', logs.errors.length, logs.errors.slice(0,3));
await b.close();

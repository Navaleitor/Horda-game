// Bot que juega solo la Horda para medir el balance (no es una prueba de aprobado/suspenso). Antes: node build.js --debug
// node tests/balance/sim.mjs <facil|normal|dificil|insano> <hastaOleada> [precisión] [clase] [fracción de daño recibido]
// Tras 3 muertes en una oleada, la salta con puntos de compensación.
import * as lib from '../e2e/lib.mjs';
const [,, diff='normal', upto='12', accArg='0.5', cls='support', tk='0.45'] = process.argv;
const b = await lib.launch();
const { page, logs } = await lib.openGame(b, {});
await page.evaluate(([d,c]) => { window.__game.events.emit('menu:start', { classId: c, difficulty: d, mode: 'horde' }); }, [diff,cls]);
await page.evaluate(([acc,TK]) => {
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
  const spots = [['sentry',-3,-1,0],['barrier',-10,-8.5,0],['sentry',9,4,-1.2],['barrier',20.5,6,-1.57],['barrier',-12.67,-8.5,0],['barrier',-7.33,-8.5,0],['decoy',-10,-1,0],['sentry',-6,4,0],['barrier',20.5,3.33,-1.57],['barrier',20.5,8.67,-1.57],['sentry',12,8,-1.2],['decoy',15,4,0],['sentry',0,7,0],['sentry',5,12,0]];
  const origAxis = inp.axis; const mv={x:0,y:0}; let side=1, sideT=0;
  inp.axis = (n) => n==='move' ? mv : origAxis(n);
  function shop() {
    const E = g.economy, F = g.forts;
    for (const f of [...F.list]) { if (!f.alive) F.act(f,'rebuild'); else if (f.hp < f.maxHp*.6) F.act(f,'repair'); }
    E.buy('ammo');
    for (let i=0;i<60;i++) {
      const n = F.list.length;
      const cheap = [];
      if (n < spots.length) { const [t,x,z,y] = spots[n]; const c = E.fortCost(t,1); if (E.points >= c) { E.spend(c,'x'); F.add(t,1,x,0,z,y); continue; } else if (n<4) break; }
      let did = false;
      for (const id of ['unlock:sentry','upgrade:damage','unlock:barrier','upgrade:vitality','unlock:decoy']) if (E.buy(id)) { did = true; break; }
      if (!did) for (const f of F.list) if (F.act(f,'upgrade')) { did = true; break; }
      if (!did) break;
    }
  }
  window.__playWave = (maxS) => {
    const H = g.horde;
    if (H.phase === 'prep') { shop(); g.player.hp = g.player.maxHp; g.teleport(-5, 15.6+1.2, 0); g.events.emit('weapon:switchRequest', { who: g.player, slot: 0, weaponId: 'assaultRifle' }); H.ready(); }
    const n = H.wave, t0 = g.horde.stats.time; let minHp = 1e9, dmg = 0;
    const off = g.events.on('player:hurt', (e) => dmg += e.amount);
    let peak=0, simMs=performance.now(), steps=0;
    while (H.phase === 'wave' && g.horde.stats.time - t0 < maxS) {
      const p = g.player; let best = null, bd = 1e9;
      peak=Math.max(peak,g.enemies.count());
      if (steps % 6 === 0) { p.__t = null; for (const e of g.enemies.list) { if (!e.alive) continue; const d = e.pos.distanceTo(p.pos); if (d >= bd) continue; a.set(p.pos.x,p.pos.y+1.5,p.pos.z); v.set(e.pos.x,e.pos.y+e.height*.6,e.pos.z); if (ph.lineOfSight(a,v)) { best = e; bd = d; } } p.__t = best; }
      const t = p.__t && p.__t.alive ? p.__t : null;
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
    const r = { n, res: H.phase, t: Math.round(g.horde.stats.time - t0), dmg: Math.round(dmg), peak, k: H.stats.kills, pts: g.economy.points, forts: g.forts.list.filter(f=>f.alive).length+'/'+g.forts.list.length, ms: +((performance.now()-simMs)/steps).toFixed(3) };
    if (H.phase === 'wave') r.left = g.enemies.list.filter(e=>e.alive).map(e=>`${e.type}:${e.mode}@${e.pos.x.toFixed(0)},${e.pos.y.toFixed(1)},${e.pos.z.toFixed(0)}`).slice(0,5);
    if (H.phase === 'dead') { H.retry(); }
    for (let i=0;i<400 && H.phase !== 'prep' && H.phase!=='victory' && H.phase!=='wave';i++) g.loop.stepN(1);
    return r;
  };
}, [+accArg,+tk]);
let fails = 0;
for (let i = 0; i < 80; i++) {
  const r = await page.evaluate(() => window.__playWave(240));
  console.log(diff, JSON.stringify(r));
  if (r.res === 'dead') { if (++fails >= 3) { fails = 0; await page.evaluate((n) => { const g=window.__game; g.economy.add(g.config.enemies && 1500+n*150,'x'); g.horde.jump(n+1); }, r.n); } } else if (r.res==='wave') break; else fails = 0;
  if (r.n >= +upto && r.res !== 'dead') break;
}
console.log('errores', logs.errors.length, logs.errors.slice(0,3));
await b.close();

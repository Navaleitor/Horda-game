// Infantería (Guardia Férrea). Dueño: ai-engineer. Cifras: types.rifleman / types.assault. Ficha: 4.7-infanteria.md
//
// - Fusilero: avanza de cobertura en cobertura; escondido se agacha o se pega a la esquina, se asoma, dispara una
//   ráfaga y vuelve. Si le dan asomado, se esconde.
// - Asaltante: entra por otra ruta, corre, casi no se cubre y pelea cerca dando vueltas alrededor de ti.
//
// Estados: advance → toSpot → hold (hide ⇄ peek) → advance … y open (a pecho descubierto, moviéndose).
// Todo estado caduca y cada espera acorta la distancia preferida: siempre acaban llegando.

const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

export function createSoldier({ cfg, rnd, range, coverSpots, canSee, isHunting, helpers: { walk, halt, turn, faceTarget, facing, advance, stepBurst, setMode, speedOf, releaseCover, clearWalk, sameFloor } }) {
  /** Mejor sitio donde cubrirse: cerca, que tape, que deje tiro al asomarse y que lo acerque. */
  function findSpot(e, dist) {
    const c = e.cfg, t = e.target;
    let best = null, bs = Infinity;
    for (let i = 0; i < coverSpots.length; i++) {
      const s = coverSpots[i];
      if (s.by || s === e.lastSpot || Math.abs(s.y - e.pos.y) > 0.6) continue;
      const d = Math.hypot(s.x - e.pos.x, s.z - e.pos.z);
      if (d > c.spotRange) continue;
      const tx = t.pos.x - s.x, tz = t.pos.z - s.z, td = Math.hypot(tx, tz);
      if (td < c.spotMin || td > dist - (dist > e.prefer ? c.spotGain : -4) || Math.abs(t.pos.y - s.y) > 6) continue;
      if ((tx * s.nx + tz * s.nz) / td > -0.5) continue;                 // la cobertura queda entre los dos
      const score = d + Math.abs(td - e.prefer) * 0.6 + rnd() * 4;
      if (score < bs) { bs = score; best = s; }
    }
    if (!best) return null;
    // Camino recto despejado y tiro al asomarse; si no, otro día (se reintenta con otro azar)
    return clearWalk(e, best) && canSee(best.px, best.y, best.pz, t) ? best : null;
  }

  function leave(e) {
    if (e.cover) e.lastSpot = e.cover;
    releaseCover(e);
    e.low = false; e.peek = false; e.burst = 0;
    e.prefer = Math.max(e.cfg.preferMin, e.prefer * e.cfg.push);
    e.thinkT = range(e.cfg.think);
    setMode(e, 'advance');
  }

  /** Vueltas alrededor del objetivo corrigiendo la distancia, disparando si hay turno. */
  function circle(e, dt, dist) {
    const c = e.cfg;
    faceTarget(e, dt);
    e.strafeT = (e.strafeT || 0) - dt;
    if (e.dodgeT > 0) { e.strafe = e.dodgeDir; e.strafeT = Math.max(e.strafeT, 0.2); }   // le han dado: quiebro
    if (e.strafeT <= 0) { e.strafeT = range(c.strafeEvery); if (rnd() < 0.55) e.strafe = -e.strafe; }
    const firing = e.los && facing(e) < 0.4 && stepBurst(e, dt);   // sin tiro no gasta un turno
    const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw), k = Math.max(-1, Math.min(1, (dist - e.prefer * 0.8) / 2.5));
    const dx = -fz * e.strafe + fx * k, dz = fx * e.strafe + fz * k, l = Math.hypot(dx, dz) || 1;
    if (sameFloor(e.pos.x + dx / l, e.pos.z + dz / l, e.pos.y)) walk(e, e.pos.x + (dx / l) * 2, e.pos.z + (dz / l) * 2, speedOf(e) * (e.dodgeT > 0 ? cfg.dodge.speed : firing ? c.fireMove : c.openMove), dt, false);
    else { e.strafe = -e.strafe; halt(e, dt); }
  }

  return function step(e, dt, dist) {
    const c = e.cfg, t = e.target, hunt = isHunting();
    e.modeT -= dt;
    if (e.mode === 'advance') {
      e.low = false;
      e.thinkT = (e.thinkT === undefined ? range(c.think) * 0.5 : e.thinkT) - dt;
      if (e.los && dist < c.engage) {
        if (e.thinkT <= 0) {
          e.thinkT = range(c.think);
          const s = !hunt && t.kind === 'player' && rnd() < c.coverChance ? findSpot(e, dist) : null;
          if (s) { s.by = e; e.cover = s; e.burst = 0; setMode(e, 'toSpot', 4.5); return; }
        }
        if (dist < e.prefer) { setMode(e, 'open', range(c.openTime)); return; }
        // Dispara avanzando si le toca turno
        if (dist < e.prefer * 1.6 && facing(e) < 0.4 && stepBurst(e, dt)) { faceTarget(e, dt); advance(e, dt, c.fireMove, false); return; }
      }
      e.aimK = Math.max(0.15, e.aimK - dt * 3);
      advance(e, dt, dist > c.engage ? 1.12 : 1);
      return;
    }
    if (e.mode === 'open') {
      if (!e.los) e.noLosT += dt; else e.noLosT = 0;
      if (e.modeT <= 0 || e.noLosT > 0.8 || dist > e.prefer * 1.7) { e.noLosT = 0; e.prefer = Math.max(c.preferMin, e.prefer * c.push); e.thinkT = 0; setMode(e, 'advance'); return; }
      circle(e, dt, dist);
      return;
    }
    const s = e.cover;
    if (!s || hunt || t.kind !== 'player') { leave(e); return; }
    if (e.mode === 'toSpot') {
      walk(e, s.x, s.z, speedOf(e) * 1.2, dt);
      if (Math.hypot(s.x - e.pos.x, s.z - e.pos.z) < 0.35) { setMode(e, 'hold', c.holdMax); e.peek = false; e.peekT = range(c.hide) * 0.6; e.peeks = 0; e.blind = 0; }
      else if (e.modeT <= 0) leave(e);
      return;
    }
    // hold: escondido ⇄ asomado
    const tx = t.pos.x - s.x, tz = t.pos.z - s.z, td = Math.hypot(tx, tz) || 1;
    if (e.modeT <= 0 || td < c.spotMin * 0.7 || td > c.engage || (tx * s.nx + tz * s.nz) / td > -0.25) { leave(e); return; }   // le han ganado el flanco
    e.peekT -= dt;
    const gx = e.peek ? s.px : s.x, gz = e.peek ? s.pz : s.z;
    if (Math.hypot(gx - e.pos.x, gz - e.pos.z) > 0.12) walk(e, gx, gz, speedOf(e) * 0.8, dt, false); else halt(e, dt);
    turn(e, Math.atan2(-(t.pos.x - e.pos.x), -(t.pos.z - e.pos.z)), dt);
    if (!e.peek) {
      e.low = s.low;
      e.aimK = Math.max(0.25, e.aimK - dt * 4);
      if (e.peekT <= 0) { e.peek = true; e.low = false; e.peekT = c.peekMax; e.fired = false; e.wasHit = false; e.cdT = Math.min(e.cdT, 0.15); }
      return;
    }
    e.low = false;
    const firing = e.los && facing(e) < 0.35 && stepBurst(e, dt);
    if (firing) e.fired = true; else e.aimK = Math.min(1, e.aimK + dt * 5);
    const hit = e.wasHit && !(e.burst > 0 && e.windT <= 0);          // recién herido: a esconderse
    if ((e.fired && !firing) || e.peekT <= 0 || hit) {
      e.blind = e.fired ? 0 : e.blind + 1;
      e.peek = false; e.burst = 0; e.peekT = range(c.hide) * (hit ? 1.4 : 1);
      if (++e.peeks >= c.peeks || e.blind >= 2) leave(e);
    }
  };
}

/** Piernas: velocidad y dirección de la marcha para el dibujo. */
export function stepGait(e, dt, sp, H) {
  const want = sp < 0.25 ? 0 : sp < H.walkSpeed ? 0.35 + 0.65 * (sp / H.walkSpeed) : Math.min(2, 1 + (sp - H.walkSpeed) / (H.runSpeed - H.walkSpeed));
  e.gaitK += (want - e.gaitK) * Math.min(1, dt * 9);
  let d = sp > 0.25 ? wrap(Math.atan2(-e.vel.x, -e.vel.z) - e.yaw) : 0, dir = 1;
  if (Math.abs(d) > 1.9) { d = wrap(d + Math.PI); dir = -1; }                // hacia atrás
  e.legYaw += wrap(d - e.legYaw) * Math.min(1, dt * 10);
  const k = Math.max(0, Math.min(1, e.gaitK - 1));
  e.gait += (dir * sp * dt) / (H.walkStride + (H.runStride - H.walkStride) * k);
  e.lowK += ((e.low ? 1 : 0) - e.lowK) * Math.min(1, dt * 8);
  if (e.kickT > 0) e.kickT -= dt;
}

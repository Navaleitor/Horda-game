// Composición y escalado de las 50 oleadas. Funciones puras (tests/unit/waves.test.mjs). Dueño: gameplay-programmer. GDD §14.

/** Jefes de la oleada n (lista de tipos; vacía si no toca). */
export function bossesOf(n, H) {
  if (n === H.waves) return H.bosses.final.slice();
  if (n % H.bosses.every !== 0) return [];
  return [H.bosses.order[(n / H.bosses.every - 1) % H.bosses.order.length]];
}

/** Multiplicadores de la oleada n en la dificultad d. */
export function scalingOf(n, H, d) {
  const k = n - 1;
  const B = H.bossRamp;
  const r = Math.max(0, Math.min(1, (n - B.rampFrom) / (B.rampTo - B.rampFrom)));
  return {
    bossHp: B.hp + (1 - B.hp) * r,
    bossDamage: B.damage + (1 - B.damage) * r,
    hp: (1 + H.hpPerWave * k) * d.enemyHp,
    damage: (1 + H.damagePerWave * k) * d.enemyDamage,
    speed: 1 + H.speedPerWave * k,
  };
}

export const maxAliveOf = (n, H) => Math.min(H.maxAliveCap, Math.round(H.maxAliveBase + H.maxAlivePerWave * n));
export const spawnIntervalOf = (n, H) => Math.max(H.spawnIntervalMin, H.spawnIntervalStart - H.spawnIntervalPerWave * n);

/** Enemigos normales de la oleada n (sin contar jefes): crece en todas las oleadas. */
export const sizeOf = (n, H) => Math.round(H.sizeBase + H.sizePerWave * n);

/** Con quién entra en grupo un tipo (null si va solo). */
export const groupOf = (types, t) => types[t].group || (types[t].pack ? t : null);

/** Lista ordenada de tipos a hacer aparecer. rng: { next() }. */
export function composeWave(n, H, types, rng) {
  const bosses = bossesOf(n, H);
  const pool = Object.keys(types).filter((t) => types[t].weight > 0 && !types[t].boss && types[t].from <= n && (!bosses.length || types[t].cost <= H.bossEscortMaxCost))
    .map((t) => ({ weight: types[t].weight, members: Array(types[t].pack || 1).fill(t) }));
  for (const s of H.squads || []) if (s.from <= n) pool.push(s);
  let total = 0;
  for (const g of pool) total += g.weight;
  const out = [], size = sizeOf(n, H);
  while (out.length < size) {
    let r = rng.next() * total, pick = pool[0];
    for (const g of pool) { r -= g.weight; if (r <= 0) { pick = g; break; } }
    // Los que llegan en grupo ocupan varios huecos seguidos: el total de la oleada no cambia.
    for (let k = 0; k < pick.members.length && out.length < size; k++) out.push(pick.members[k]);
  }
  // Los jefes entran tras el primer cuarto de la escolta.
  if (bosses.length) {
    let at = Math.floor(out.length / 4);
    while (at < out.length && at > 0 && groupOf(types, out[at]) && groupOf(types, out[at]) === groupOf(types, out[at - 1])) at++;   // sin partir un grupo
    out.splice(at, 0, ...bosses);
  }
  return out;
}

export const bonusOf = (n, H, noLoss) => Math.round((H.bonusBase + H.bonusPerWave * n) * (noLoss ? 1 + H.bonusNoLoss : 1));

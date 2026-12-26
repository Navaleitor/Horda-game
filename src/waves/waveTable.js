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

/** Lista ordenada de tipos a hacer aparecer. rng: { next() }. */
export function composeWave(n, H, types, rng) {
  const bosses = bossesOf(n, H);
  let budget = (H.budgetBase + H.budgetPerWave * n) * (bosses.length ? H.bossBudgetMult : 1);
  const pool = Object.keys(types).filter((t) => !types[t].boss && types[t].from <= n);
  const out = [];
  while (budget > 0) {
    let total = 0;
    for (const t of pool) if (types[t].cost <= budget + 0.5) total += types[t].weight;
    if (!total) break;
    let r = rng.next() * total, pick = pool[0];
    for (const t of pool) {
      if (types[t].cost > budget + 0.5) continue;
      r -= types[t].weight;
      if (r <= 0) { pick = t; break; }
    }
    out.push(pick);
    budget -= types[pick].cost;
  }
  // Los jefes entran tras el primer tercio de la escolta.
  if (bosses.length) out.splice(Math.floor(out.length / 4), 0, ...bosses);
  return out;
}

export const bonusOf = (n, H, noLoss) => Math.round((H.bonusBase + H.bonusPerWave * n) * (noLoss ? 1 + H.bonusNoLoss : 1));

// Tests de unidad de las oleadas y del balance pedido (50 oleadas, 4 dificultades).
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { default: config } = await import('../../src/core/config.js');
const { createRng } = await import('../../src/core/rng.js');
const W = await import('../../src/waves/waveTable.js');
const H = config.horde, T = config.enemies.types;

test('50 oleadas y 4 dificultades: Fácil ×0,5 … Insano ×3', () => {
  assert.equal(H.waves, 50);
  assert.deepEqual(config.difficultyOrder, ['facil', 'normal', 'dificil', 'insano']);
  const D = config.difficulties;
  assert.equal(D.facil.enemyDamage, 0.5); assert.equal(D.facil.enemyHp, 0.5);
  assert.equal(D.insano.enemyDamage, 3); assert.equal(D.insano.enemyHp, 3);
});

test('cada oleada escala vida y daño; cada oleada trae más enemigos que la anterior, también las de jefe', () => {
  let prev = null;
  for (let n = 1; n <= 50; n++) {
    const s = W.scalingOf(n, H, config.difficulties.normal);
    if (prev) { assert.ok(s.hp > prev.hp); assert.ok(s.damage > prev.damage); }
    prev = s;
  }
  let last = 0;
  for (let n = 1; n <= 50; n++) {
    const w = W.composeWave(n, H, T, createRng(n * 7)), size = w.filter((t) => !T[t].boss).length;
    assert.ok(size > last, `oleada ${n}: ${size} ≤ ${last}`);
    if (W.bossesOf(n, H).length) for (const t of w) assert.ok(T[t].boss || T[t].cost <= H.bossEscortMaxCost, `escolta pesada en la ${n}: ${t}`);
    last = size;
  }
});

test('jefes cada 5 oleadas y doble jefe en la 50', () => {
  for (let n = 1; n <= 50; n++) {
    const b = W.composeWave(n, H, T, createRng(n)).filter((t) => T[t].boss);
    assert.equal(b.length, n === 50 ? 2 : n % 5 === 0 ? 1 : 0, `oleada ${n}`);
  }
});

test('los 3 jefes se turnan y ninguno sale antes de su oleada', () => {
  const seen = new Set();
  for (let n = 5; n < 50; n += 5) for (const b of W.bossesOf(n, H)) { seen.add(b); assert.ok(T[b].from <= n, `${b} en la ${n}`); }
  assert.equal(seen.size, 3);
});

test('ningún tipo aparece antes de su oleada', () => {
  for (let n = 1; n <= 50; n++) for (const t of W.composeWave(n, H, T, createRng(n * 3))) if (!T[t].boss) assert.ok(T[t].from <= n);
});

test('toda fortificación tiene 4 niveles que mejoran', () => {
  const F = config.forts;
  for (const t of F.order) {
    const L = F.types[t].levels;
    assert.equal(L.length - 1, F.maxLevel);
    assert.equal(F.types[t].cost.length - 1, F.maxLevel);
    for (let i = 2; i <= F.maxLevel; i++) assert.ok(L[i].hp > L[i - 1].hp);
  }
});

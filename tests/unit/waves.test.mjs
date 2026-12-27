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

test('la infantería es la parte principal desde la primera oleada y los robots siguen', () => {
  for (let n = 1; n <= 50; n++) {
    const m = {}; let total = 0, inf = 0;
    for (let i = 0; i < 40; i++) for (const t of W.composeWave(n, H, T, createRng(i * 53 + n))) { if (T[t].boss) continue; total++; m[t] = 1; if (T[t].human) inf++; }
    assert.ok(inf / total > 0.45 && inf / total < 0.8, `oleada ${n}: ${(inf / total).toFixed(2)}`);
    for (const t in T) if (!T[t].boss && T[t].from <= n && (n % 5 || T[t].cost <= H.bossEscortMaxCost)) assert.ok(m[t], `${t} no sale en la ${n}`);
  }
});

test('los grupos entran enteros: `left` cuenta hacia atrás y ningún jefe los parte', () => {
  for (let n = 1; n <= 50; n++) for (let seed = 0; seed < 6; seed++) {
    const w = W.composeWave(n, H, T, createRng(n * 13 + seed));
    assert.equal(w.left.length, w.length);
    w.forEach((t, i) => { if (w.left[i] > 1) { assert.equal(w.left[i + 1], w.left[i] - 1, `oleada ${n}`); assert.ok(!T[w[i + 1]].boss, 'jefe en medio'); } });
    assert.ok(w.left.some((x) => x >= 3), `hay escuadras en la ${n}`);
  }
});

test('volumen: más enemigos y más vivos a la vez en cada tramo, sin pasar del tope', () => {
  assert.equal(H.maxAliveCap, 48);
  assert.ok(H.maxAliveCap + 8 <= config.enemies.maxPerType, 'caben en un lote de dibujo aunque sean todos iguales');
  for (let n = 2; n <= 50; n++) { assert.ok(W.sizeOf(n, H) > W.sizeOf(n - 1, H)); assert.ok(W.maxAliveOf(n, H) >= W.maxAliveOf(n - 1, H)); }
  assert.ok(W.sizeOf(1, H) >= 18 && W.sizeOf(50, H) >= 190);
});

test('los 3 jefes se turnan y ninguno sale antes de su oleada', () => {
  const seen = new Set();
  for (let n = 5; n < 50; n += 5) for (const b of W.bossesOf(n, H)) { seen.add(b); assert.ok(T[b].from <= n, `${b} en la ${n}`); }
  assert.equal(seen.size, 3);
});

test('el Enjambre entra en grupos seguidos y no cambia el número de enemigos', () => {
  let packs = 0;
  for (let n = 12; n <= 50; n++) {
    for (let seed = 0; seed < 12; seed++) {
    const w = W.composeWave(n, H, T, createRng(n * 5 + seed * 101));   // con jefes: tampoco parten un grupo
    assert.equal(w.filter((t) => !T[t].boss).length, W.sizeOf(n, H));
    w.forEach((t, i) => { if (t === 'drone' && w[i - 1] !== 'drone' && i + T.drone.pack <= w.length) { packs++; for (let k = 0; k < T.drone.pack; k++) assert.equal(w[i + k], 'drone', `grupo roto en la ${n}`); } });
    }
  }
  assert.ok(packs > 20, `${packs}`);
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

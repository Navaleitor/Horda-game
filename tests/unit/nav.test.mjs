// Tests de src/ai/navGrid.js: pisos superpuestos, escaleras, saltos y equivalencia en Puesto Avanzado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import config from '../../src/core/config.js';
import { createPhysicsWorld } from '../../src/physics/world.js';
import { createNavGrid } from '../../src/ai/navGrid.js';
import outpost from '../../src/level/maps/outpost.js';

// 40×30 m. Losa del piso 2 (arriba = 5) en x∈[-10,10], z∈[-10,0]; escalera ancha al este que sube hacia −X.
function twoFloors(extra = []) {
  const { api } = createPhysicsWorld(config);
  api.addBox({ min: [-20, -0.5, -15], max: [20, 0, 15], tags: ['floor'] });
  api.addBox({ min: [-10, 4.6, -10], max: [10, 5, 0], tags: ['floor'] });
  for (let i = 0; i < 15; i++) api.addBox({ min: [10 + i * 0.6, 0, -8], max: [10.6 + i * 0.6, 5 - (i + 1) * 0.3125, -4], tags: ['stairs'] });
  for (const b of extra) api.addBox(b);
  return createNavGrid(api, { min: [-20, 0, -15], max: [20, 0, 15] }, [[-15, 0, 10], [0, 5, -5]]);
}
/** Sigue el campo como lo hace un robot; devuelve los nodos pisados o null si no llega. */
function follow(nav, f, x, z, y, goal) {
  const path = [];
  for (let i = 0; i < 600; i++) {
    const n = nav.next(f, x, z, y, 1);
    if (!n.ok) return null;
    const ny = nav.heightAt(n.x, n.z, y);
    assert.ok(ny - y <= 0.37, `sube ${ny - y} m de golpe`);
    x = n.x; z = n.z; y = ny; path.push([x, y, z]);
    if (Math.hypot(x - goal[0], y - goal[1], z - goal[2]) < 0.8) return path;
  }
  return null;
}

test('dos pisos en la misma celda: cada altura elige el suyo', () => {
  const nav = twoFloors();
  assert.equal(nav.heightAt(0, -5, 0), 0);
  assert.equal(nav.heightAt(0, -5, 5), 5);
  assert.equal(nav.heightAt(0, -5, 1.2), 0, 'saltando abajo');
  assert.equal(nav.heightAt(0, -5, 6.2), 5, 'saltando arriba');
  assert.equal(nav.center(nav.nearest(0, -5, 8, null, 5)).y, 5);
  assert.ok(nav.stats().nodes > nav.stats().walkable, 'hay celdas con dos nodos');
});

test('sube por la escalera a quien está arriba y persigue abajo a quien está debajo', () => {
  const nav = twoFloors();
  const up = nav.field('arriba', 0, -5, 5);
  const p = follow(nav, up, 0, -5, 0, [0, 5, -5]);
  assert.ok(p, 'llega arriba desde justo debajo');
  assert.ok(Math.max(...p.map((q) => q[0])) > 17, 'rodea hasta el pie de la escalera');
  const down = nav.field('abajo', 0, -5, 0);
  const q = follow(nav, down, 0, -5, 5, [0, 0, -5]);
  assert.ok(q, 'baja desde arriba');
});

test('no hay salto de piso a piso ni bajada de más de 2,6 m', () => {
  const nav = twoFloors();
  const f = nav.field('abajo', -15, 10, 0);
  const q = follow(nav, f, -9, -5, 5, [-15, 0, 10]);
  assert.ok(q && Math.max(...q.map((v) => v[0])) > 10, 'baja por la escalera, no por el borde');
});

test('una defensa solo encarece su piso', () => {
  const nav = twoFloors();
  const run = () => { for (let i = 0; i < 40; i++) nav.update(1e5); };
  const f = nav.field('a', -15, 10, 0);
  const up = nav.nearest(0, -5, 8, null, 5), low = nav.nearest(0, -5, 8, null, 0);
  const d0 = [f.dist[up], f.dist[low]];
  nav.setObstacles([{ x: 0, y: 5, z: -5, r: 0.8, cost: 60 }]);
  nav.field('a', -15, 10, 0); run();
  assert.ok(f.dist[up] > d0[0]); assert.equal(f.dist[low], d0[1]);
});

test('no se cuela por huecos de menos de 2,5 m', () => {
  const nav = twoFloors([{ min: [-10, 2, -10], max: [10, 2.2, 0], tags: ['bridge'] }]);
  assert.ok(Number.isNaN(nav.heightAt(0, -5, 0)));
});

test('el recálculo por partes da lo mismo que de golpe', () => {
  const nav = twoFloors();
  const f = nav.field('p', -15, 10, 0);
  nav.field('p', 5, -5, 5);
  for (let i = 0; i < 500; i++) nav.update(300);
  assert.deepEqual(f.dist, nav.field('q', 5, -5, 5).dist);
});

test('Puesto Avanzado: todas las entradas llegan a la base', () => {
  const { api } = createPhysicsWorld(config);
  for (const b of outpost.boxes) api.addBox({ min: b.min, max: b.max, tags: b.tags });
  const nav = createNavGrid(api, outpost.bounds, [...outpost.spawns.slice().reverse().map((s) => s.pos), outpost.playerStart.pos]);
  const h = outpost.hordeStart.pos, f = nav.field('p', h[0], h[2], h[1]);
  for (const s of outpost.spawns) {
    const n = nav.center(nav.nearest(s.pos[0], s.pos[2], 10, null, s.pos[1]));
    assert.ok(nav.reaches(f, n.x, n.z, n.y), s.id);
  }
});

test('buildLanes: rutas alternativas distintas, siempre con camino', () => {
  // Sala de 40×40 con un muro central y dos huecos, el oeste más corto
  const { api } = createPhysicsWorld(config);
  api.addBox({ min: [-20, -1, -20], max: [20, 0, 20], tags: ['floor'] });
  api.addBox({ min: [-20, 0, -0.5], max: [-6, 3, 0.5] });
  api.addBox({ min: [-3, 0, -0.5], max: [8, 3, 0.5] });
  api.addBox({ min: [11, 0, -0.5], max: [20, 3, 0.5] });
  const nav = createNavGrid(api, { min: [-20, -1, -20], max: [20, 5, 20] }, [[0, 0, -15], [0, 0, 15]]);
  nav.buildLanes([[-2, 0, -15]], [-2, 0, 15], { count: 3, radius: 3, cost: 9, free: 5 });
  assert.equal(nav.lanes, 3);
  const cross = (lane) => {
    const f = nav.field(`t${lane}`, -2, 15, 0, lane);
    let x = -2, z = -15;
    for (let i = 0; i < 400; i++) {
      const n = nav.next(f, x, z, 0, 1);
      assert.ok(n.ok);
      if (z < 0 && n.z >= 0) return n.x;
      x = n.x; z = n.z;
    }
    return NaN;
  };
  assert.ok(cross(0) < 0, 'la 0 usa el hueco corto');
  assert.ok(cross(1) > 7, 'la 1 usa el otro');
});

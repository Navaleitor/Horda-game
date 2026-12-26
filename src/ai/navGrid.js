// Rejilla de navegación y campos de flujo (Dijkstra por cubos). Dueño: ai-engineer. GDD §9.
//
// - Celdas de 0,5 m con UNA altura (la primera alcanzada al inundar desde los puntos de aparición).
// - Transición a→b válida si sube ≤ 0,36 m y baja ≤ 2,6 m: se puede saltar de la base, no subir a ella.
// - field(id, x, y, z): distancias hasta el objetivo, en caché por id hasta que cambian la celda
//   objetivo o los costes (fortificaciones). next() da el punto hacia el que caminar.

export const CELL = 0.5;
const UP = 0.36, DOWN = 2.6;
const R = 0.4, H = 1.75;
const INF = 0xffff;
const NB = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];
const BUCKETS = 512;

export function createNavGrid(physics, bounds, seeds) {
  const x0 = bounds.min[0], z0 = bounds.min[2];
  const W = Math.ceil((bounds.max[0] - x0) / CELL), D = Math.ceil((bounds.max[2] - z0) / CELL);
  const N = W * D;
  const h = new Float32Array(N).fill(NaN);     // altura del suelo; NaN = no transitable
  const wall = new Uint8Array(N);              // coste extra junto a paredes
  const extra = new Uint8Array(N);             // coste extra de fortificaciones
  const fields = new Map();
  let version = 0;

  const idx = (x, z) => {
    const cx = Math.floor((x - x0) / CELL), cz = Math.floor((z - z0) / CELL);
    return cx < 0 || cz < 0 || cx >= W || cz >= D ? -1 : cz * W + cx;
  };
  const cxOf = (i) => x0 + ((i % W) + 0.5) * CELL;
  const czOf = (i) => z0 + (Math.floor(i / W) + 0.5) * CELL;
  const walkable = (i) => i >= 0 && h[i] === h[i];

  // ── Inundación ──────────────────────────────────────────────────────────
  const queue = [];
  for (const s of seeds) {
    const i = idx(s[0], s[2]);
    if (i >= 0 && !walkable(i)) { h[i] = s[1]; queue.push(i); }
    while (queue.length) {
      const c = queue.pop();
      const cx = c % W, cz = (c - cx) / W;
      for (let k = 0; k < 4; k++) {
        const nx = cx + NB[k][0], nz = cz + NB[k][1];
        if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue;
        const n = nz * W + nx;
        if (walkable(n)) continue;
        const px = cxOf(n), pz = czOf(n);
        const top = physics.supportTop(px, pz, 0.05, h[c] - DOWN, h[c] + UP);
        if (top === -Infinity || !freeAt(px, top, pz)) continue;
        h[n] = top;
        queue.push(n);
      }
    }
  }
  /** Cabe un robot aquí, tolerando escalones de hasta UP a su alrededor. */
  function freeAt(x, y, z) { return physics.capsuleFree(x, y + UP, z, R, H - UP); }

  for (let i = 0; i < N; i++) {
    if (!walkable(i)) continue;
    const cx = i % W, cz = (i - cx) / W;
    for (const [dx, dz] of NB) {
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= W || nz >= D || !walkable(nz * W + nx)) { wall[i] = 6; break; }
    }
  }

  const canStep = (a, b) => h[b] - h[a] <= UP && h[a] - h[b] <= DOWN;

  /** Celda transitable más cercana a (x, z) en anillos; -1 si no hay en maxRing. */
  function nearest(x, z, maxRing = 8, f = null) {
    const ok = f ? (n) => walkable(n) && f.dist[n] !== INF : walkable;   // con campo: solo celdas con camino al objetivo
    const i = idx(Math.max(x0 + 0.1, Math.min(x0 + W * CELL - 0.1, x)), Math.max(z0 + 0.1, Math.min(z0 + D * CELL - 0.1, z)));
    if (ok(i)) return i;
    const cx = i % W, cz = (i - cx) / W;
    for (let r = 1; r <= maxRing; r++) {
      let best = -1, bd = Infinity;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const nx = cx + dx, nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue;
        const n = nz * W + nx, d = dx * dx + dz * dz;
        if (ok(n) && d < bd) { bd = d; best = n; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  // ── Dijkstra con cubos circulares ───────────────────────────────────────
  const buckets = Array.from({ length: BUCKETS }, () => []);
  function compute(goal, dist) {
    dist.fill(INF);
    dist[goal] = 0;
    buckets[0].push(goal);
    let pending = 1;
    for (let d = 0; pending > 0; d++) {
      const b = buckets[d % BUCKETS];
      while (b.length) {
        const c = b.pop();
        pending--;
        if (dist[c] !== d) continue;
        const cx = c % W, cz = (c - cx) / W;
        for (let k = 0; k < 8; k++) {
          const dx = NB[k][0], dz = NB[k][1];
          const nx = cx + dx, nz = cz + dz;
          if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue;
          const n = nz * W + nx;
          if (!walkable(n) || !canStep(n, c)) continue;      // se camina de n hacia c
          if (k >= 4 && (!walkable(cz * W + nx) || !walkable(nz * W + cx))) continue;
          const nd = d + NB[k][2] + wall[n] + extra[n];
          if (nd < dist[n] && nd < INF) { dist[n] = nd; buckets[nd % BUCKETS].push(n); pending++; }
        }
      }
    }
  }

  function field(id, x, z) {
    const goal = nearest(x, z, 14);
    if (goal < 0) return null;
    let f = fields.get(id);
    if (!f) { f = { goal: -1, version: -1, dist: new Uint16Array(N) }; fields.set(id, f); }
    if (f.goal !== goal || f.version !== version) {
      f.goal = goal; f.version = version;
      compute(goal, f.dist);
    }
    return f;
  }

  const out = { x: 0, z: 0, dist: 0, ok: false };
  /** Punto al que caminar desde (x, z) siguiendo el campo (mira `look` celdas por delante). */
  function next(f, x, z, look = 3) {
    let c = idx(x, z);
    if (!walkable(c) || f.dist[c] === INF) c = nearest(x, z, 6, f);
    if (c < 0 || f.dist[c] === INF) { out.ok = false; return out; }
    out.dist = f.dist[c] / 20;       // ≈ metros
    for (let s = 0; s < look; s++) {
      const cx = c % W, cz = (c - cx) / W;
      let best = c, bd = f.dist[c];
      for (let k = 0; k < 8; k++) {
        const nx = cx + NB[k][0], nz = cz + NB[k][1];
        if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue;
        const n = nz * W + nx;
        if (f.dist[n] >= bd || !canStep(c, n)) continue;
        if (k >= 4 && (!walkable(cz * W + nx) || !walkable(nz * W + cx))) continue;
        bd = f.dist[n]; best = n;
      }
      if (best === c) break;
      c = best;
    }
    out.x = cxOf(c); out.z = czOf(c); out.ok = true;
    return out;
  }

  /** Costes extra por fortificaciones: list = [{ x, z, r, cost }]. */
  function setObstacles(list) {
    extra.fill(0);
    for (const o of list) {
      const n = Math.ceil(o.r / CELL);
      for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) {
        if (Math.hypot(dx, dz) * CELL > o.r) continue;
        const i = idx(o.x + dx * CELL, o.z + dz * CELL);
        if (i >= 0) extra[i] = Math.min(120, extra[i] + o.cost);
      }
    }
    version++;
  }

  return {
    field, next, nearest, setObstacles,
    drop(id) { fields.delete(id); },
    /** ¿Hay camino desde (x, z) hasta el objetivo del campo? */
    reaches(f, x, z) { const i = idx(x, z); return walkable(i) && f.dist[i] !== INF; },
    walkableAt(x, z) { return walkable(idx(x, z)); },
    heightAt(x, z) { const i = idx(x, z); return walkable(i) ? h[i] : NaN; },
    center(i) { return { x: cxOf(i), y: h[i], z: czOf(i) }; },
    stats() { let n = 0; for (let i = 0; i < N; i++) if (walkable(i)) n++; return { cells: N, walkable: n, fields: fields.size }; },
  };
}

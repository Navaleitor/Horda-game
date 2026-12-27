// Navegación por celdas con varios pisos y campos de flujo (Dijkstra por cubos). Dueño: ai-engineer. GDD §9.
//
// - Celdas de 0,5 m con uno o más NODOS: uno por piso pisable (suelo, galería encima, pasarela…).
// - Paso a→b válido si sube ≤ 0,36 m y baja ≤ 2,6 m: se puede saltar de la base, no subir a ella.
// - Un nodo exige 2,5 m libres encima (la cápsula más alta, la de los jefes, mide 2,4).
// - Las consultas aceptan `y` (altura de los pies) para elegir piso; sin ella usan el primero que se alcanzó.
// - field(id, x, z, y): distancias hasta el objetivo, en caché por id. La primera vez se calcula al
//   momento; si luego cambia el objetivo o los costes, se recalcula por partes en update() y mientras
//   tanto sirve el anterior (en mapas grandes, hacerlo de golpe daría tirones).
// - buildLanes() prepara rutas alternativas del mapa: cada una encarece los pasillos de las anteriores. Un campo
//   por ruta y objetivo, nunca por enemigo.

export const CELL = 0.5;
const UP = 0.36, DOWN = 2.6;
const R = 0.4, H = 2.5;
const FEET = 0.6;            // m: un nodo hasta esto por encima de los pies sigue siendo «mi piso»
const INF = 0xffff;
const NB = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];
const ORTH = [null, null, null, null, [0, 2], [0, 3], [1, 2], [1, 3]];   // laterales de cada diagonal
const BUCKETS = 512;

export function createNavGrid(physics, bounds, seeds) {
  const x0 = bounds.min[0], z0 = bounds.min[2];
  const W = Math.ceil((bounds.max[0] - x0) / CELL), D = Math.ceil((bounds.max[2] - z0) / CELL);
  const first = new Int32Array(W * D).fill(-1);     // celda → primer nodo
  const cell = [], hs = [], sib = [];               // nodo → celda, altura, siguiente nodo de la celda
  const fields = new Map();
  let version = 0;

  const idx = (x, z) => {
    const cx = Math.floor((x - x0) / CELL), cz = Math.floor((z - z0) / CELL);
    return cx < 0 || cz < 0 || cx >= W || cz >= D ? -1 : cz * W + cx;
  };
  const cxOf = (c) => x0 + ((c % W) + 0.5) * CELL;
  const czOf = (c) => z0 + (Math.floor(c / W) + 0.5) * CELL;
  const beside = (c, k) => {
    const nx = (c % W) + NB[k][0], nz = Math.floor(c / W) + NB[k][1];
    return nx < 0 || nz < 0 || nx >= W || nz >= D ? -1 : nz * W + nx;
  };
  /** Nodo más alto de la celda con altura en [lo, hi]; -1 si no hay. */
  function top(c, lo, hi) {
    let best = -1;
    if (c >= 0) for (let n = first[c]; n >= 0; n = sib[n]) if (hs[n] >= lo && hs[n] <= hi && (best < 0 || hs[n] > hs[best])) best = n;
    return best;
  }
  /** Nodo de la celda para unos pies a la altura y (sin y: el primero que se alcanzó). */
  const nodeIn = (c, y) => (c < 0 ? -1 : y === undefined ? first[c] : top(c, y - DOWN - UP, y + FEET));

  // ── Inundación ──────────────────────────────────────────────────────────
  const queue = [];
  function addNode(c, y) {
    const n = cell.length;
    cell.push(c); hs.push(y); sib.push(-1);
    if (first[c] < 0) first[c] = n;
    else { let k = first[c]; while (sib[k] >= 0) k = sib[k]; sib[k] = n; }
    queue.push(n);
  }
  for (const s of seeds) {
    const i = idx(s[0], s[2]);
    if (i >= 0 && top(i, s[1] - UP, s[1] + UP) < 0) addNode(i, s[1]);
    while (queue.length) {
      const a = queue.pop();
      for (let k = 0; k < 4; k++) {
        const c = beside(cell[a], k);
        if (c < 0 || top(c, hs[a] - UP, hs[a] + UP) >= 0) continue;
        const px = cxOf(c), pz = czOf(c);
        const y = physics.supportTop(px, pz, 0.05, hs[a] - DOWN, hs[a] + UP);
        // Cabe un robot aquí, tolerando escalones de hasta UP a su alrededor.
        if (y === -Infinity || top(c, y - 0.05, y + 0.05) >= 0 || !physics.capsuleFree(px, y + UP, pz, R, H - UP)) continue;
        addNode(c, y);
      }
    }
  }

  // ── Grafo ───────────────────────────────────────────────────────────────
  const N = cell.length;
  const h = Float32Array.from(hs);
  const wall = new Uint8Array(N);              // coste extra junto a paredes y bordes de un piso alto
  const extra = new Uint8Array(N);             // coste extra de fortificaciones
  const lanes = [new Uint8Array(N)];           // coste extra por ruta alternativa (la 0 es la más corta)
  const fwd = new Int32Array(N * 8).fill(-1);  // paso desde cada nodo en las 8 direcciones
  for (let n = 0; n < N; n++) {
    let open = 0;
    for (let k = 0; k < 8; k++) {
      const c = beside(cell[n], k);
      if (top(c, h[n] - DOWN, h[n] + DOWN) >= 0) open |= 1 << k;
      if (k >= 4 && !(open & (1 << ORTH[k][0]) && open & (1 << ORTH[k][1]))) continue;   // no cortar esquinas
      fwd[n * 8 + k] = top(c, h[n] - DOWN, h[n] + UP);
    }
    if (open !== 255) wall[n] = 6;
  }
  // Pasos al revés (el campo se propaga desde el objetivo): rev[revAt[n] .. revAt[n + 1]] = origen * 8 + dirección.
  const revAt = new Int32Array(N + 1);
  for (let i = 0; i < fwd.length; i++) if (fwd[i] >= 0) revAt[fwd[i] + 1]++;
  for (let n = 0; n < N; n++) revAt[n + 1] += revAt[n];
  const rev = new Int32Array(revAt[N]), fill = revAt.slice(0, N);
  for (let i = 0; i < fwd.length; i++) if (fwd[i] >= 0) rev[fill[fwd[i]]++] = i;

  /**
   * Nodo más cercano a (x, z) en anillos; -1 si no hay en maxRing. Con campo `f`, solo nodos con camino
   * al objetivo. Con `y`, primero en ese piso y, si no hay, en cualquiera.
   */
  function nearest(x, z, maxRing = 8, f = null, y = undefined) {
    const i = idx(Math.max(x0 + 0.1, Math.min(x0 + W * CELL - 0.1, x)), Math.max(z0 + 0.1, Math.min(z0 + D * CELL - 0.1, z)));
    const n = search(i, maxRing, f, y);
    return n >= 0 || y === undefined ? n : search(i, maxRing, f, undefined);
  }
  function pick(c, f, y) {
    const lo = y === undefined ? -Infinity : y - DOWN - UP, hi = y === undefined ? Infinity : y + FEET;
    let best = -1;
    for (let n = first[c]; n >= 0; n = sib[n]) {
      if (h[n] < lo || h[n] > hi || (f && f.dist[n] === INF)) continue;
      if (y === undefined) return n;
      if (best < 0 || h[n] > h[best]) best = n;
    }
    return best;
  }
  function search(i, maxRing, f, y) {
    const own = pick(i, f, y);
    if (own >= 0) return own;
    const cx = i % W, cz = (i - cx) / W;
    for (let r = 1; r <= maxRing; r++) {
      let best = -1, bd = Infinity;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const nx = cx + dx, nz = cz + dz, d = dx * dx + dz * dz;
        if (nx < 0 || nz < 0 || nx >= W || nz >= D || d >= bd) continue;
        const n = pick(nz * W + nx, f, y);
        if (n >= 0) { bd = d; best = n; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  // ── Dijkstra con cubos circulares, interrumpible ────────────────────────
  const buckets = Array.from({ length: BUCKETS }, () => []);
  let job = null;                              // { f, goal, version, dist, d, pending }
  let spare = null;                            // memoria del último campo sustituido
  const jobs = [];                             // campos a la espera de recálculo

  function begin(f) {
    const dist = spare || new Uint16Array(N);
    spare = null;
    dist.fill(INF);
    dist[f.want] = 0;
    buckets[0].push(f.want);
    job = { f, goal: f.want, version, dist, d: 0, pending: 1 };
  }
  /** Avanza el trabajo en curso hasta `budget` nodos; al acabar entrega el campo. */
  function run(budget) {
    const { dist } = job, lane = lanes[job.f.lane];
    while (job.pending > 0) {
      const b = buckets[job.d % BUCKETS];
      while (b.length) {
        if (budget-- <= 0) return 0;
        const c = b.pop();
        job.pending--;
        if (dist[c] !== job.d) continue;
        for (let i = revAt[c]; i < revAt[c + 1]; i++) {      // se camina de n hacia c
          const n = rev[i] >> 3;
          const nd = job.d + NB[rev[i] & 7][2] + wall[n] + extra[n] + lane[n];
          if (nd < dist[n] && nd < INF) { dist[n] = nd; buckets[nd % BUCKETS].push(n); job.pending++; }
        }
      }
      job.d++;
    }
    const f = job.f;
    spare = f.dist;
    f.dist = dist; f.goal = job.goal; f.version = job.version;
    job = null;
    return budget;
  }
  function abort() { for (const b of buckets) b.length = 0; spare = job.dist; job = null; }

  function field(id, x, z, y, lane = 0) {
    const goal = nearest(x, z, 14, null, y);
    if (goal < 0) return null;
    let f = fields.get(id);
    if (!f) {
      f = { goal: -1, want: goal, version: -1, dist: null, queued: false, lane: lane < lanes.length ? lane : 0 };
      fields.set(id, f);
      if (job) { const g = job.f; abort(); if (fields.has(g.id)) { g.queued = true; jobs.unshift(g); } }
      f.id = id;
      begin(f); run(Infinity);
      return f;
    }
    f.want = goal;
    if ((f.goal !== goal || f.version !== version) && !f.queued && !(job && job.f === f)) { f.queued = true; jobs.push(f); }
    return f;
  }

  /** Recalcula por partes los campos pendientes. Llamar una vez por paso fijo. */
  function update(budget) {
    while (budget > 0) {
      if (!job) {
        const f = jobs.shift();
        if (!f) return;
        f.queued = false;
        if (fields.get(f.id) !== f || (f.goal === f.want && f.version === version)) continue;
        begin(f);
      }
      budget = run(budget);
    }
  }

  /**
   * Rutas alternativas desde `starts` hasta `goal`: la ruta k evita los pasillos de las 0..k-1. Solo cambia el
   * coste, así que siempre hay camino. { count, radius (m), cost (por paso; un paso recto son 10), free (m) }.
   */
  function buildLanes(starts, goal, { count, radius, cost, free }) {
    const m = Math.ceil(radius / CELL);
    for (let k = 1; k < count; k++) {
      const f = field('lane', goal[0], goal[2], goal[1], k - 1), pen = lanes[k - 1].slice(), hit = new Uint8Array(N);
      for (const s of starts) {
        let n = nearest(s[0], s[2], 10, f, s[1]);
        for (let step = 0; n >= 0 && step < 2000 && f.dist[n] > 0; step++) {
          const x = cxOf(cell[n]), z = czOf(cell[n]);
          if (Math.hypot(x - goal[0], z - goal[2]) > free && Math.hypot(x - s[0], z - s[2]) > free * 0.6) {
            for (let dz = -m; dz <= m; dz++) for (let dx = -m; dx <= m; dx++) {
              const c = idx(x + dx * CELL, z + dz * CELL);
              if (c >= 0 && dx * dx + dz * dz <= m * m) for (let q = first[c]; q >= 0; q = sib[q]) if (Math.abs(h[q] - h[n]) < 1.5) hit[q] = 1;
            }
          }
          let best = n;
          for (let j = 0; j < 8; j++) { const q = fwd[n * 8 + j]; if (q >= 0 && f.dist[q] < f.dist[best]) best = q; }
          if (best === n) break;
          n = best;
        }
      }
      for (let n = 0; n < N; n++) if (hit[n]) pen[n] = Math.min(120, pen[n] + cost);
      lanes.push(pen);
      fields.delete('lane');
    }
  }

  const out = { x: 0, z: 0, dist: 0, ok: false };
  /** Punto al que caminar desde (x, y, z) siguiendo el campo (mira `look` celdas por delante). */
  function next(f, x, z, y, look = 3) {
    let c = nodeIn(idx(x, z), y);
    if (c < 0 || f.dist[c] === INF) c = nearest(x, z, 6, f, y);
    if (c < 0) { out.ok = false; return out; }
    out.dist = f.dist[c] / 20;       // ≈ metros
    for (let s = 0; s < look; s++) {
      let best = c, bd = f.dist[c];
      for (let k = 0; k < 8; k++) {
        const n = fwd[c * 8 + k];
        if (n >= 0 && f.dist[n] < bd) { bd = f.dist[n]; best = n; }
      }
      if (best === c) break;
      c = best;
    }
    out.x = cxOf(cell[c]); out.z = czOf(cell[c]); out.ok = true;
    return out;
  }

  /** Costes extra por fortificaciones: list = [{ x, y, z, r, cost }]. Solo afectan a su piso. */
  function setObstacles(list) {
    extra.fill(0);
    for (const o of list) {
      const m = Math.ceil(o.r / CELL);
      for (let dz = -m; dz <= m; dz++) for (let dx = -m; dx <= m; dx++) {
        if (Math.hypot(dx, dz) * CELL > o.r) continue;
        const c = idx(o.x + dx * CELL, o.z + dz * CELL);
        if (c < 0) continue;
        for (let n = first[c]; n >= 0; n = sib[n]) {
          if (o.y === undefined || Math.abs(h[n] - o.y) < 1.5) extra[n] = Math.min(120, extra[n] + o.cost);
        }
      }
    }
    version++;
  }

  return {
    field, next, nearest, setObstacles, update, buildLanes,
    get lanes() { return lanes.length; },
    drop(id) { fields.delete(id); },
    /** ¿Hay camino desde (x, y, z) hasta el objetivo del campo? */
    reaches(f, x, z, y) { const n = nodeIn(idx(x, z), y); return n >= 0 && f.dist[n] !== INF; },
    walkableAt(x, z, y) { return nodeIn(idx(x, z), y) >= 0; },
    heightAt(x, z, y) { const n = nodeIn(idx(x, z), y); return n >= 0 ? h[n] : NaN; },
    center(n) { return { x: cxOf(cell[n]), y: h[n], z: czOf(cell[n]) }; },
    stats() {
      let walkable = 0;
      for (let c = 0; c < first.length; c++) if (first[c] >= 0) walkable++;
      return { cells: W * D, walkable, nodes: N, fields: fields.size };
    },
  };
}

// Sistema 'economy': bolsa de puntos, desbloqueos por nivel, mejoras y catálogo del fabricador.
// Dueño: gameplay-programmer. Cifras: config.shop, config.forts, config.horde. GDD §5 y §10.
//
// Servicio 'economy': points, add, spend, unlocked{}, upgrades{}, fortCost(type, level), catalog(), buy(id),
// serialize/restore. Emite points:changed, unlock:bought y shop:purchased { item, cost }.

export default function create() {
  let game = null;
  const offs = [];
  let points = 0;
  let earned = 0;
  const unlocked = {};
  const upgrades = {};
  const pChanged = { total: 0, delta: 0, reason: '' };

  const perks = () => (game.config.classes[game.session.classId] || {}).perks || {};
  const diff = () => game.config.difficulties[game.session.difficulty];

  function change(delta, reason) {
    points += delta;
    if (delta > 0 && reason !== 'refund') earned += delta;
    pChanged.total = points; pChanged.delta = delta; pChanged.reason = reason;
    game.events.emit('points:changed', pChanged);
  }

  function reset() {
    points = 0; earned = 0;
    for (const t of game.config.forts.order) unlocked[t] = 1;
    for (const u in game.config.shop.upgrades) upgrades[u] = 0;
  }

  /** Coste de construir (level 1) o de subir al nivel dado, con el descuento de clase. */
  function fortCost(type, level) {
    return Math.round(game.config.forts.types[type].cost[level] * (perks().fortCost || 1));
  }

  // ── Catálogo ────────────────────────────────────────────────────────────
  function item(o) {
    const poor = points < o.cost;
    return { ...o, enabled: !o.blocked && !poor, reason: o.blocked || (poor ? 'Puntos insuficientes' : '') };
  }

  function levelLine(type, l) {
    const L = game.config.forts.types[type].levels[l];
    const p = [`${L.hp} HP`];
    if (L.dps) p.push(`${L.dps} daño/s`, `frena ${Math.round(L.slow * 100)} %`);
    if (L.freeze) p.push('congela');
    if (L.damage) p.push(`${L.damage} daño × ${L.rate}/s`);
    if (L.range) p.push(`alcance ${L.range} m`, `${L.arc}°`);
    if (L.shield) p.push('escudo');
    if (L.splash) p.push('munición explosiva');
    if (L.burn) p.push('incendia');
    if (L.aggro) p.push(`atrae a ${L.aggro} m`);
    if (L.blast) p.push('explota al caer');
    if (L.pulse) p.push('pulso aturdidor');
    return p.join(' · ');
  }

  function catalog() {
    const F = game.config.forts, S = game.config.shop, W = game.config.weapons;
    const pl = game.player;
    const forts = F.order.map((t) => item({
      id: `fort:${t}`, kind: 'fort', fortType: t, icon: t, name: F.types[t].name, tag: F.types[t].button, desc: levelLine(t, 1),
      cost: fortCost(t, 1), level: 1, unlocked: unlocked[t],
    }));
    const unlocks = F.order.map((t) => {
      const next = unlocked[t] + 1, max = next > F.maxLevel;
      return item({
        id: `unlock:${t}`, kind: 'unlock', fortType: t, icon: t, name: F.types[t].name, level: unlocked[t], unlocked: unlocked[t],
        tag: max ? 'Nivel máximo' : `Nivel ${next} · ${F.types[t].levels[next].name}`,
        desc: max ? levelLine(t, F.maxLevel) : levelLine(t, next), cost: max ? 0 : F.unlock[next], blocked: max ? 'Todo desbloqueado' : '',
      });
    });
    const weapons = Object.keys(S.weapons).map((id) => {
      const c = W[id], own = pl && pl.inventory.slots[1] === id;
      return item({ id: `weapon:${id}`, kind: 'weapon', weaponId: id, icon: 'weapon', name: c.name, tag: own ? 'Equipada' : 'Ocupa la 2.ª ranura',
        desc: `${c.damage}${c.pellets ? ` × ${c.pellets}` : ''} daño · ${c.fireRate}/s · cargador ${c.magSize}`, cost: S.weapons[id], blocked: own ? 'Ya la llevas' : '' });
    });
    const gear = Object.keys(S.upgrades).map((id) => {
      const u = S.upgrades[id], l = upgrades[id], max = l >= u.cost.length;
      return item({ id: `upgrade:${id}`, kind: 'upgrade', upgradeId: id, icon: id, name: u.name, tag: max ? 'Nivel máximo' : `Nivel ${l + 1} de ${u.cost.length}`, desc: u.desc,
        cost: max ? 0 : u.cost[l], blocked: max ? 'Al máximo' : '', level: l, levels: u.cost.length });
    });
    gear.push(item({ id: 'ammo', kind: 'ammo', icon: 'ammo', name: 'Rellenar munición', tag: 'Todas las armas', desc: 'Cargadores y reserva al máximo', cost: S.ammo }));
    const gfull = pl && pl.grenades >= pl.grenadeMax;
    gear.push(item({ id: 'grenade', kind: 'grenade', icon: 'grenade', name: 'Granada de fragmentación', tag: pl ? `Llevas ${pl.grenades} de ${pl.grenadeMax}` : '',
      desc: `${game.config.grenades.damage} de daño en ${game.config.grenades.radius} m`, cost: S.grenade, blocked: gfull ? 'No te caben más' : '' }));
    return [
      { id: 'forts', name: 'Defensas', items: forts },
      { id: 'unlocks', name: 'Niveles', items: unlocks },
      { id: 'weapons', name: 'Armas', items: weapons },
      { id: 'gear', name: 'Equipo', items: gear },
    ];
  }

  function buy(id) {
    for (const tab of catalog()) {
      const it = tab.items.find((x) => x.id === id);
      if (!it) continue;
      if (!it.enabled) return null;
      change(-it.cost, 'shop');
      if (it.kind === 'unlock') {
        unlocked[it.fortType]++;
        game.events.emit('unlock:bought', { fortType: it.fortType, level: unlocked[it.fortType] });
      } else if (it.kind === 'upgrade') upgrades[it.upgradeId]++;
      game.events.emit('shop:purchased', { item: it, cost: it.cost, buyer: game.player });
      return it;
    }
    return null;
  }

  const api = {
    get points() { return points; },
    get earned() { return earned; },
    unlocked, upgrades, fortCost, catalog, buy, levelLine, reset,
    add(n, reason) { if (n > 0) change(Math.round(n), reason); },
    spend(n, reason) { n = Math.round(n); if (n > points) return false; if (n > 0) change(-n, reason); return true; },
    serialize() { return { points, earned, unlocked: { ...unlocked }, upgrades: { ...upgrades } }; },
    restore(s) {
      reset();
      earned = s.earned;
      Object.assign(unlocked, s.unlocked); Object.assign(upgrades, s.upgrades);
      points = s.points;
      change(0, 'restore');
    },
  };

  return {
    name: 'economy',
    init(g) {
      game = g;
      reset();
      g.provide('economy', api);
      offs.push(g.events.on('enemy:killed', ({ enemy, killer, headshot, melee }) => {
        if (g.session.mode !== 'horde' || !enemy.cfg) return;
        const H = g.config.horde;
        const selfKill = killer && killer === enemy;
        if (selfKill || enemy.spent) return;      // se inmoló: sin recompensa
        let v = enemy.cfg.points * diff().points * (enemy.summoned ? 0.5 : 1);
        if (headshot) v *= 1 + H.headshotBonus; else if (melee) v *= 1 + H.meleeBonus;
        change(Math.round(v), headshot ? 'headshot' : 'kill');
      }));
      if (g.debug.enabled) g.debug.register('economy', api);
    },
    fixedUpdate() {}, update() {},
    dispose() { for (const o of offs) o(); },
  };
}

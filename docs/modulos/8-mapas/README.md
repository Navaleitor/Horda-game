# 8. Mapas

| Mapa | Tamaño | Pisos | Entradas | Estado |
|---|---|---|---|---|
| Puesto Avanzado (`outpost`) | 90×90 m | 1 | 3 | Hecho ([GDD §13](../../horda-gdd.md)) |
| [8.2 Estación Terminal](8.2-estacion-terminal.md) (`station`) | 170×90 m | 2 | 4 | Provisional |
| [8.3 Plaza Sitiada](8.3-plaza-sitiada.md) (`plaza`) | 130×130 m | 2 | 4 | Provisional |
| Planta de Fundición | 110×100 m | 2 | 4 | Propuesta |
| La Cantera | 150×150 m | 2 | 4 | Propuesta |

Planos: `python3 planos/planos.py` (dentro de `planos/`) genera un SVG por mapa con los dos pisos y comprueba los caminos.

## Elegir mapa
- Fila «Mapa» del menú de inicio: ↑ hasta ella, ←/→ para cambiar. El mapa se recuerda.
- El nivel y la malla de navegación se crean una vez al cargar: si el mapa elegido no es el cargado, al empezar se recarga la página y la partida arranca sola (`src/core/mapChoice.js`).
- Una partida guardada por mapa: `horda.save.v1` (Puesto Avanzado; las antiguas siguen ahí) y `horda.save.v1.<id>` para el resto.

## Añadir un mapa
1. `src/level/maps/<id>.js` (con las piezas de `src/level/mapKit.js`: muros, losas, escaleras, coberturas dobles) con los mismos campos que `outpost.js`, más `blurb` (texto del menú), `spawns[].area` (ancho X, Z de aparición) y, si hace falta, `settings` (se copia sobre `config.level`: niebla, alcance de sombras…).
2. Registrarlo en `MAPS` de `src/level/index.js`.
3. Entradas: `north`, `east`, `west`, `south`; la oleada en que se abre cada una está en `config.horde.spawnFrom`.
4. Añadirlo a `tests/e2e/suites/30-mapas.mjs` (y a `UPPER` si tiene dos pisos) y a `PLANS` de `tests/balance/sim.mjs`.
5. Añadirlo también, en el mismo orden que `MAPS`, a la lista de `briefing()` en `src/hud/styles.js`: de ahí sale la maqueta del menú.

## Medidas
El jugador trepa 2,4 m: entre una barandilla, un muro alto y el perímetro debe haber más que eso, o se sale del mapa (lo comprueba la suite 30). Con el piso 2 a 5 m: muros altos de 3,6 m y perímetro de 12 m.

Piso 2 a 5 m con losa de 0,4 m (libres 4,6 m; el jefe más alto mide 4,2 m). Escaleras: 16 peldaños de 0,3125 m en 10 m de largo y 5 m de ancho. El hueco de la escalera empieza 2 m antes del primer peldaño, para que los jefes no den con la cabeza.

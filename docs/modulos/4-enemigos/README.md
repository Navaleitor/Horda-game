# Módulo 4 — Enemigos

| Ficha | Contenido | Mecánica | Visto bueno |
|---|---|---|---|
| [4.1 Comportamiento](4.1-comportamiento.md) | A quién atacan, cómo se mueven, oleadas | Hecho | — |
| [4.2 Robots](4.2-robots.md) | Rasero, Corredor, Tirador, Bruto y Explosivo | Hecho | — |
| [4.3 Jefes](4.3-jefes.md) | Coloso, Matriarca y Ariete | Hecho | — |
| [4.4 Escudero](4.4-escudero.md) | Escudo frontal con las piernas al aire | Hecho | — |
| [4.5 Topo](4.5-topo.md) | Ataca desde bajo tierra | Hecho | — |
| [4.6 Enjambre](4.6-enjambre.md) | Grupos de drones voladores | Hecho | — |
| [4.7 Infantería](4.7-infanteria.md) | Fusilero y Asaltante, humanos en escuadra | Hecho | — |

Las figuras son geometría por código en `src/assets/props/enemies.js`; las dibuja y anima `src/ai/enemyRender.js`. Hasta 48 enemigos vivos: un solo dibujo por tipo (`rigBatch.js`) y nada de crear objetos en cada fotograma.

Captura de hoy, con todos los tipos: [referencia/todos.jpg](referencia/todos.jpg).

# QA — Horda de 50 oleadas

Rama `horda-50-oleadas`, 26-12-2026.

## Resultado
- `node build.js`: OK, `horda.html` 4,5 MB.
- Unitarias: 44/44. E2E: **65/65**, 0 errores de consola (suites 00, 05, 10, 15, 20 y 90). Resultados y capturas de la suite nueva en `docs/qa/horda/`.
- Rendimiento con 27 robots y defensas de Nv4 en la oleada 30: **89 draw calls, 64 k triángulos**; simulación ≈ 0,1 ms por paso. Aquí no hay GPU (4 FPS por software): **los FPS reales están sin medir**.

## Balance (bot automático, `tests/balance/sim.mjs`)
El bot es tosco: solo rifle (pistola si se queda sin balas), máximo 14 defensas, sin granadas, siempre apunta y no esquiva; recibe el 25 % del daño para imitar la cobertura. Sirve para detectar muros y atascos, no para sustituir a un jugador. Tras 3 muertes salta la oleada con puntos extra.

Medido el 26-12-2026 en la rama `enemigos` (Difícil ×1,5, más enemigos en las oleadas de jefe, Tirador móvil y Escudero):

| Dificultad | Resultado del bot |
|---|---|
| Fácil | 50/50 sin morir (1 partida, con el Escudero antes de aligerarlo) |
| Normal | 3 partidas: supera 49, 49 y 38 de 50; lo difícil está entre la 15 y la 33 |
| Difícil | Una partida supera 42 de 50, con muros entre la 15 y la 28; otra se quedó sin balas en la 8 |
| Insano | Casi no pasa ninguna (×3 es petición del dueño: no se toca) |

Límite conocido: si el bot gasta el rifle y la pistola, la oleada no acaba. No es un atasco: el enemigo está a la vista y a unos 10 m; un jugador puede rematarlo a golpes.

## Movimiento, infantería y volumen: antes y después (27-12-2026)
Antes = `19809ad`. Después = con los tres cambios y la revisión de código. Bot, 2 partidas por mapa y dificultad; % de intentos ganados por tramo:

| | 1–8 | 9–14 | 15–25 | 26–35 | 36–50 |
|---|---|---|---|---|---|
| Normal, Puesto Avanzado | 100 → 100 | 85 → 100 | 77 → 91 | 100 → 100 | 100 → 100 |
| Normal, Estación Terminal | 94 → 100 | 92 → 100 | 88 → 100 | 100 → 100 | 100 → 100 |
| Normal, Plaza Sitiada | 100 → 94 | 64 → 55 | 67 → 29 | 18 → 18 | 76 → 100 |
| Difícil, Puesto Avanzado | 94 → 100 | 63 → 47 | 25 → 74 | 35 → 75 | 83 → 80 |
| Difícil, Estación Terminal | 94 → 83 | 32 → 55 | 10 → 81 | 79 → 100 | 82 → 64 |
| Difícil, Plaza Sitiada | 94 → 60 | 20 → 17 | 8 → 0 | 0 (5) → 0 (1) | sin datos |

**Plaza Sitiada** es la que más aprieta: es abierta por los cuatro lados y el bot no se mueve, así que lo rodean. Es lo primero que hay que probar con un jugador.

| | Antes | Después |
|---|---|---|
| Enemigos en las oleadas 1 / 10 / 30 / 49 | 13 / 36 / 84 / 129 | 20 / 54 / 128 / 197 |
| Vivos a la vez, máximo (con lo que invoca la Matriarca) | 32 (35) | 48 (51) |
| Duración media en Normal, oleadas 1–5 / 11–20 / 41–50 | 32 / 69 / 71 s | 35 / 66 / 69 s |
| Daño recibido por segundo en Normal, 11–20 / 41–50 | 1,25 / 1,35 | 1,34 / 1,05 |
| Vida total por oleada | — | +2 a +21 % (antes del último ajuste de armas, que no la cambia) |

Ninguna oleada sin terminar. **Rendimiento** con el máximo de vivos (32 antes, 48 después), sombras activas, en este equipo sin GPU:

| Mapa | Draw calls | Triángulos | Simulación, ms por paso (mediana / p99) |
|---|---|---|---|
| Puesto Avanzado | 165 → 80 | 128 k → 181 k | 0,1 / 1,6 → 0,1 / 1,8 |
| Estación Terminal | 159 → 77 | 132 k → 184 k | 0,1 / 1,9 → 0,3 / 3,1 |
| Plaza Sitiada | 163 → 80 | 133 k → 186 k | 0,1 / 1,7 → 0,2 / 2,1 |

Falta medir en una tableta Android real: FPS y que las figuras se vean bien (el dibujo usa texturas de coma flotante, parte de WebGL2).

## Topo, Ariete y Enjambre: antes y después (bot, 26-12-2026)
Mismo bot, 2 partidas por casilla, antes (`5e22876`) y después (los tres). Porcentaje de intentos ganados por tramo:

| | 1–8 | 9–14 | 15–25 | 26–35 | 36–50 |
|---|---|---|---|---|---|
| Normal, Puesto Avanzado | 100 → 100 | 85 → 73 | 45 → 45 | 24 → 48 | 57 → 100 |
| Normal, Estación Terminal | 100 → 100 | 100 → 100 | 84 → 84 | 100 → 95 | 100 → 93 |
| Difícil, Puesto Avanzado | 84 → 78 | 37 → 16 | 4 → 10 | 60 → 50 | 90 → 87 |
| Difícil, Estación Terminal | 100 → 88 | 23 → 28 | 1 → 10 | 66 → 44 | 90 → sin datos |

La tabla es de la primera entrega (`65b9522`). Tras la revisión de código (golpes que atravesaban muros, grupos partidos, Topo visible al entrar) Difícil salía más fácil que antes, porque los drones ocupan el sitio de enemigos más duros; se bajó su peso de 0,8 a 0,45. Con eso, Difícil (2 partidas por mapa):

| | 1–8 | 9–14 | 15–25 | 26–35 | 36–50 |
|---|---|---|---|---|---|
| Puesto Avanzado | 71 | 40 | 31 | 62 | 94 |
| Estación Terminal | 94 | 33 | 54 | 100 | 100 (5 intentos) |

Normal en Puesto Avanzado: 50 de 50 sin morir (1 partida). El tramo 15–25 de Difícil queda algo más suave que antes de añadirlos. Las diferencias entre partidas iguales son grandes: falta la opinión de quien juega.
Ninguna oleada sin terminar en estas partidas. El número de enemigos por oleada no cambia. Los 32 vivos se pueden pasar por 3 cuando la Matriarca invoca, igual que antes.
Dibujo con 32 robots de todos los tipos y un jefe: 80 → 93 draw calls, 66 k → 69 k triángulos. FPS reales sin medir (aquí no hay GPU).

## Fallos encontrados por el bot y corregidos (con regresión en la suite 20)
- Un Tirador se quedaba arriba de la torre y la oleada no acababa nunca.
- El Coloso podía pisotear eternamente detrás de un muro.

## Falta probar con mando real
Sensación de apuntado y vibración, colocar piezas en plena oleada, volumen del audio.

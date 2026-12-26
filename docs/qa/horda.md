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

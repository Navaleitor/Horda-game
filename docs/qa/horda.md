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

## Fallos encontrados por el bot y corregidos (con regresión en la suite 20)
- Un Tirador se quedaba arriba de la torre y la oleada no acababa nunca.
- El Coloso podía pisotear eternamente detrás de un muro.

## Falta probar con mando real
Sensación de apuntado y vibración, colocar piezas en plena oleada, volumen del audio.

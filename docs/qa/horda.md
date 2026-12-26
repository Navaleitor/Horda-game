# QA — Horda de 50 oleadas

Rama `horda-50-oleadas`, 26-12-2026.

## Resultado
- `node build.js`: OK, `horda.html` 4,5 MB.
- Unitarias: 44/44. E2E: **65/65**, 0 errores de consola (suites 00, 05, 10, 15, 20 y 90). Resultados y capturas de la suite nueva en `docs/qa/horda/`.
- Rendimiento con 27 robots y defensas de Nv4 en la oleada 30: **89 draw calls, 64 k triángulos**; simulación ≈ 0,1 ms por paso. Aquí no hay GPU (4 FPS por software): **los FPS reales están sin medir**.

## Balance (bot automático, `tests/balance/sim.mjs`)
El bot es tosco: solo rifle, máximo 14 defensas, sin granadas, sin armas de tienda y sin esquivar; recibe el 25 % del daño para imitar la cobertura. Sirve para detectar muros y atascos, no para sustituir a un jugador.

| Dificultad | Resultado del bot |
|---|---|
| Fácil | 50/50 sin morir |
| Normal | 3 de 4 partidas completan las 50; la otra perdió 3 veces la 20 y la saltó. Muertes solo en 15, 20 y 21 |
| Difícil | Pasa 1–9; se atasca en 10–25; pasa casi todo de 26 a 44 |
| Insano | Pasa 1–4; casi no pasa ninguna de 5 a 26 |

A partir de la 10, Difícil e Insano se midieron saltando las oleadas perdidas con puntos extra: **no está demostrado que se puedan completar seguidas**.
El tramo 10–25 de Difícil es el primer candidato a ajustar tras jugarlo. Mandos: `config.difficulties`, `config.horde` (`hpPerWave`, `bonusPerWave`, `bossRamp`).

## Fallos encontrados por el bot y corregidos (con regresión en la suite 20)
- Un Tirador se quedaba arriba de la torre y la oleada no acababa nunca.
- El Coloso podía pisotear eternamente detrás de un muro.

## Falta probar con mando real
Sensación de apuntado y vibración, colocar piezas en plena oleada, volumen del audio.

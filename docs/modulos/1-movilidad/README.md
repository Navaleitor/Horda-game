# 1. Movilidad

Cómo se mueve el jugador. Objetivo: que pese como en Gears —cuerpo grande, frenadas y golpes contra la cobertura— sin que el mando se sienta lento.

| Ficha | Mecánica | Animación | Falta |
|---|---|---|---|
| [1.1 General](1.1-general.md) | Hecho | Provisional | Pasos con polvo y sonido |
| [1.2 Coberturas](1.2-coberturas.md) | Hecho | Provisional | Entrada con más impacto, pulir el disparo a ciegas |
| [1.3 Parkour](1.3-parkour.md) | Hecho | Provisional | Animación de la patada |
| [1.5 En combate](1.5-en-combate.md) | Hecho | Provisional | Pulir el gesto de la granada |
| [1.6 Cargando y en torreta](1.6-cargando-y-torreta.md) | Hecho | Provisional | Pieza en las manos y agarre de la torreta |

«Provisional» en animación significa que existe y funciona, pero tiene defectos anotados o cifras cambiadas desde su última revisión (`docs/qa/animacion/fase-1a2.md`).

## Decisiones tomadas
- **No** habrá carrera agachada.
- **Se quita la maroma** (era 1.4; el número queda libre). A solo sirve para cubrirse.
- **Sí** a la patada al pasar por encima de una cobertura (1.3).
- **Sí** a que la precisión dependa del movimiento (1.5), junto con el disparo desde la cadera ([2.1](../2-combate/2.1-disparo.md)).

## Orden propuesto
1. Claude: ~~conectar las poses de disparo a ciegas, granada, cargar y torreta~~ (hecho); avisar de pasos y golpes de cobertura para efectos y sonido.
2. ChatGPT, sin esperar a nada: **1.2 A1** y **1.1 A1**. Corrigen defectos de poses que ya se usan.
3. ChatGPT, ya se puede: **1.6 A1 y A2**, **1.5 A1**, **1.2 A3**.

## Reglas comunes
- Simulación a 60 pasos por segundo; el dibujo se interpola.
- El estado actual está en `player.move.mode`. Cada cambio emite `player:moveMode { who, mode, prev }`.
- Son **acciones** `vault`, `climb`, `swat` y `coverSlide`: mientras duran no se puede apuntar, disparar, golpear ni lanzar granadas.
- Altura del cuerpo 1,8 m; agachado 1,1 m; radio 0,35 m.
- Peso: la velocidad al andar, correr y agacharse se multiplica por clase (Reconocimiento ×1,12) y por arma (ametralladora pesada ×0,7, lanzacohetes ×0,85). No afecta al salto ni a las coberturas.

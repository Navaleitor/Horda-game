# 1. Movilidad

Cómo se mueve el jugador. Objetivo: que pese como en Gears —cuerpo grande, frenadas y golpes contra la cobertura— sin que el mando se sienta lento.

| Ficha | Mecánica | Animación | Falta |
|---|---|---|---|
| [1.1 General](1.1-general.md) | Hecho | Provisional | Carrera agachada (**propuesta**), pasos con polvo y sonido |
| [1.2 Coberturas](1.2-coberturas.md) | Hecho | Provisional | Pose de disparo a ciegas, entrada con más impacto |
| [1.3 Parkour](1.3-parkour.md) | Hecho | Provisional | Patada al saltar (**propuesta**) |
| [1.4 Maroma](1.4-maroma.md) | Hecho | Provisional | Tirón del brazo al terminar, polvo y sonido |
| [1.5 En combate](1.5-en-combate.md) | Hecho | Provisional | Precisión según movimiento (**propuesta**), pose de granada |
| [1.6 Cargando y en torreta](1.6-cargando-y-torreta.md) | Hecho | Pendiente | Las dos poses |

«Provisional» en animación significa que existe y funciona, pero tiene defectos anotados o cifras cambiadas desde su última revisión (`docs/qa/animacion/fase-1a2.md`).

## Decisiones por aprobar
1. **Carrera agachada con A mantenida** (1.1). Es la que más cambia el juego.
2. **Patada al saltar una cobertura** (1.3).
3. **Perder precisión al moverse y ganarla agachado** (1.5).

## Orden propuesto
1. Claude: conectar las poses que hoy nadie pide (disparo a ciegas, granada, cargar, torreta) y avisar de pasos, maroma y golpes de cobertura para efectos y sonido.
2. Claude: carrera agachada, si se aprueba.
3. ChatGPT, sin esperar a nada: **1.4 A1**, **1.2 A1** y **1.1 A1**. Corrigen defectos de poses que ya se usan.
4. ChatGPT, después del punto 1: **1.6 A1 y A2**, **1.5 A1**, **1.2 A3**.

## Reglas comunes
- Simulación a 60 pasos por segundo; el dibujo se interpola.
- El estado actual está en `player.move.mode`. Cada cambio emite `player:moveMode { who, mode, prev }`.
- Son **acciones** `evade`, `vault`, `climb`, `swat` y `coverSlide`: mientras duran no se puede apuntar, disparar, golpear ni lanzar granadas.
- Altura del cuerpo 1,8 m; agachado 1,1 m; radio 0,35 m.
- Peso: la velocidad al andar, correr y agacharse se multiplica por clase (Reconocimiento ×1,12) y por arma (ametralladora pesada ×0,7, lanzacohetes ×0,85). No afecta a la maroma, al salto ni a las coberturas.

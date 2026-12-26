# Módulos del juego

Cada módulo se divide en submódulos y cada submódulo tiene **una ficha**, que es el punto de encuentro entre quien programa la mecánica (Claude) y quien hace lo visual (ChatGPT). El dueño del proyecto juega el resultado y lo aprueba.

- Reglas del reparto visual: [guia-chatgpt.md](guia-chatgpt.md)
- Plantilla para fichas nuevas: [_plantilla.md](_plantilla.md)
- Visión general del juego: [../horda-gdd.md](../horda-gdd.md)

| Módulo | Submódulos | Fichas |
|---|---|---|
| **1. Movilidad** | General · Coberturas · Parkour · En combate · Cargando y en torreta | [Escritas](1-movilidad/README.md) |
| 2. Combate | Disparo y retroceso · Recarga activa · Cuerpo a cuerpo y ejecuciones · Granadas · Daño, vida y muerte | [2.1 Disparo y retroceso](2-combate/2.1-disparo.md) · [2.4 Granadas](2-combate/2.4-granadas.md); resto pendientes |
| 3. Defensas | Colocar · Niveles · Barreras · Torretas · Señuelos · Reparar | [3.1 Colocar](3-defensas/3.1-colocar.md); resto pendientes |
| 4. Enemigos | Comportamiento · Robots · Jefes · Escudero · Topo · Enjambre · Infantería | [Escritas](4-enemigos/README.md) |
| 5. Horda | Oleadas · Dificultad · Puntos y tienda · Guardado | Pendientes |
| 6. Progreso y escuadrón | Clases · Comodines · Compañeros bot · Derribado y revivir | Pendientes |
| 7. Cámara y controles | Cámara · Mando · Teclado | Pendientes |
| **8. Mapas** | Elegir mapa · Puesto Avanzado · Estación Terminal · Plaza Sitiada | [Escritas](8-mapas/README.md) |

Las fichas de un módulo se escriben cuando le toca, no antes.

## Reparto
| | Claude | ChatGPT |
|---|---|---|
| Hace | Mecánicas, física, IA, cámara, controles, balance, pruebas | Animaciones, modelos, efectos, luces, aspecto del HUD |
| Archivos | `src/` salvo lo de la derecha | `src/anim/`, `src/assets/`, `src/fx/`, `src/level/lighting.js`, `src/hud/styles.js`; en `src/core/config.js`, solo las secciones `anim` y `fx` |
| No toca | Poses, materiales, colores | Velocidades, duraciones, distancias, daño, botones |

El audio (`src/audio/`) sigue sin dueño: por ahora lo mantiene Claude.

## Flujo de un cambio
1. Claude escribe o actualiza la ficha y programa la mecánica con una pose provisional.
2. ChatGPT toma los encargos (`A1`, `A2`…) y los entrega como indica su guía.
3. ChatGPT sube a su rama `chatgpt`; Claude la integra en `horda-50-oleadas` y pasa las pruebas.
4. El dueño lo juega. Solo entonces la columna **Visto bueno** pasa a ✅.

Si el código y una ficha no coinciden, es un fallo: se corrige uno de los dos, no se ignora.

## Estados
`Pendiente` · `Provisional` (funciona, pero no es la versión final) · `Hecho` · `Propuesta` (falta aprobarla; no se programa todavía).

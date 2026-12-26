# GDD — Modo Horda

> Todas las cifras viven en `src/core/config.js`; este documento es la referencia de diseño. Valores marcados *(prov.)* son provisionales y se ajustan con pruebas/telemetría de QA.

> **Estado (rama `horda-50-oleadas`)**: la Horda de 50 oleadas es jugable en solitario. Hecho: §1, §2, §5 (Defensas, Niveles, Armas, Equipo), §7–§14. Pendiente, con el diseño conservado: pasivas por rangos (§3), comodines (§4), bots espejo y derribado (§6), Tac-Com, pistola de reparación, granadas incendiaria y aturdidora. Las cifras vigentes son las de `src/core/config.js`.

> **Detalle por mecánica**: las fichas de [`docs/modulos/`](modulos/README.md) mandan sobre este documento cuando un módulo ya tiene ficha.

## 1. Controles (E-Day Default adaptado, 3ª persona fija)
Índices de la API Gamepad (standard mapping) entre paréntesis.

| Botón | Combate | Cargando fortificación | Menús (fabricador, radiales) |
|---|---|---|---|
| LS (ejes 0,1) | Mover: caminar / trotar / correr según la inclinación (a fondo = **4,6 m/s**, máximo; no hay sprint; agachado ≤ 1,8 m/s) | Mover (más lento) | Navegar |
| RS (ejes 2,3) | Cámara | Cámara / apuntar el lugar | — (en el radial ↑: elegir) |
| L3 (10) | **Agacharse / levantarse** (alterna; fuera de cobertura; agachado ≤ 1,8 m/s, cápsula 1,1 m) | — | — |
| R3 (11) | Cambiar hombro | — | — |
| A (0) | Cobertura a tiro = entrar (corre a velocidad normal y se pega; sin slide) · sin cobertura a tiro: nada · A+dirección en cobertura = SWAT turn / deslizar a la cobertura contigua | — | Seleccionar / comprar |
| Y (3) | Saltar (+50 %: cima ≈ 1,3 m) · trepar · saltar sobre cobertura · **en el aire, se agarra solo** a un borde saltable/trepable delante (cima ≤ 2,4 m sobre el suelo) | — | — |
| B (1) | Golpe cuerpo a cuerpo · desmontar torreta · con LB mantenido, guardar la granada | **Cancelar**: pieza nueva = se devuelve su coste; pieza movida = vuelve a su sitio | Atrás / cerrar |
| X (2) | Interactuar: fabricador, montar torreta, recoger, *(futuro)* mantener sobre aliado derribado = revivir. **Toque sobre defensa** → menú de la pieza (§12) · **mantener sobre defensa = reparar** (1 punto por 4 HP, también en plena oleada) | — | — |
| RB (5) | Recargar (toque de nuevo = recarga activa) | Rotar +45° | Pestaña → |
| LB (4) | **Granada**: toque = lanzar · **mantener = ver la trayectoria**, soltar = lanzar, B = guardarla ([ficha 2.4](modulos/2-combate/2.4-granadas.md)) | Rotar −45° | Pestaña ← |
| LT (6) | Apuntar | — | — |
| RT (7) | Disparar · **sin LT, dispara solo al enemigo más cercano dentro del círculo de la mira** ([ficha 2.1](modulos/2-combate/2.1-disparo.md)) | **Colocar** (válido = fantasma verde) | — |
| D-pad ←/→ (14/15) | Armas principales: rifle de asalto / arma comprada (si la ranura está vacía, el arma **no cambia** y el HUD muestra "Vacía" un instante) | — | Navegar |
| D-pad ↓ (13) | Pistola | — | Navegar |
| D-pad ↑ (12) | En preparación, **mantener = empezar la oleada ya** · *(futuro)* en oleada, radial de comodines | — | Navegar |
| View (8) | Mantener = marcador | — | — |
| Menu (9) | Pausa | Pausa | Pausa |

- **A** toma la cobertura que esté a ≤ 2,5 m, corriendo a 4,6 m/s. Sin cobertura no hace nada: no existen maroma, deslizamiento (slide) ni sprint.
- **L3 agacharse**: alterna agachado/de pie fuera de cobertura (en cobertura manda su pose y L3 no hace nada; al salir sigue de pie). Y levanta y salta; A levanta al entrar en cobertura; correr a fondo no levanta. Sin hueco encima no se levanta. Agachado, la cámara baja 0,35 m (`camera.crouch`, transición suave). Si cae de un borde agachado, al aterrizar se pone de pie.
- **Trepar en el aire**: saltando o cayendo, si delante (stick, o dirección de movimiento, o cara) hay un borde de vault/trepar con la cima ≤ 2,4 m sobre el suelo bajo el jugador, se agarra y lo sube (vault si es bajo y estrecho). La subida dura en proporción a la altura que falta: entre 0,35 y 0,8 s.
- **A + dirección en el extremo de una cobertura**: si el hueco hasta la siguiente cobertura es de **≤1,5 m** → **SWAT turn**; si es **mayor** → **deslizar a la cobertura contigua**.
- **Tac-Com** *(futuro; botón por decidir: LB mantenido ya es la trayectoria de la granada; propuesta: View)*: resalta a través de paredes a aliados, fabricador y fortificaciones (con su salud), dibuja rutas de spawn, enemigos restantes y composición de la siguiente oleada.
- **Pistola de reparación** *(futuro)*: RT mantenido, haz sobre fortificación (≤6 m).
- **Torreta manual**: se monta desde el menú de la pieza (X → Montar); LT/RT apuntar/disparar; B o X desmontar. Usa calor en vez de munición; las balas de Nv4 explotan.

## 2. Flujo de partida
1. **Menú de inicio**: elegir **clase** y **dificultad** → *Empezar* (o *Continuar* si hay partida guardada). *Campo de tiro* es un modo aparte, con dianas.
2. `Preparación (45 s la primera, 30 s las demás; mantener D-pad ↑ para empezar ya)` → `Oleada N` → `Recompensa (+bono)` → repetir.
3. **50 oleadas**. Jefe cada 5 (Coloso, Matriarca y Ariete por turnos); en la 50, Coloso y Matriarca a la vez → **victoria**.
4. Cada oleada sube la cantidad y la fuerza de los enemigos (§14).

**Dificultad** (multiplica la vida y el daño de todos los enemigos)
| | Fácil | Normal | Difícil | Insano (extra) |
|---|---|---|---|---|
| HP enemigo | ×0.5 | ×1 | ×1.5 | **×3** |
| Daño enemigo | ×0.5 | ×1 | ×1.5 | **×3** |
| Puntos | ×1 | ×1 | ×1.5 | ×2 |

**Vida y muerte (en solitario)**
- La vida se regenera tras 4 s sin recibir daño.
- Vida a 0 → pantalla de derrota: **reintentar la misma oleada** con los puntos, defensas y mejoras que tenías al empezarla.
- La partida se guarda sola al empezar cada preparación (`localStorage`, clave `horda.save.v1`).
- *(Futuro, con bots)* Derribado 15 s, revivir con X y reaparición al final de la oleada.

## 3. Clases y pasivas
**Hecho** — cada clase tiene ventajas fijas: Médico (+25 % vida, regenera un 60 % más rápido) · Apoyo (+50 % munición de reserva, +2 granadas) · Ingeniero (defensas un 20 % más baratas, +25 % de vida y reparación un 50 % más rápida) · Reconocimiento (+12 % velocidad, +25 % daño a la cabeza).

**Futuro** — pasivas por rangos:

Clase obligatoria al inicio: **Médico, Apoyo, Ingeniero, Reconocimiento**. Las pasivas se compran en el fabricador (pestaña Clase), **rangos 1–5**, y son **permanentes** (no se pierden al morir). Coste por rango *(prov.)*: 300 / 600 / 1000 / 1500 / 2200.

Cada clase tiene 4 pasivas en ranuras P1–P4. La ranura sirve para el reflejo en los bots (§6).

| Ranura | Médico | Apoyo | Ingeniero | Reconocimiento |
|---|---|---|---|---|
| P1 | **Revivir rápido**: −10% tiempo de revivir/rango; R5 revive a 3 m | **+Munición**: +10% capacidad/rango | **Reparación experta**: +15% velocidad y −5% coste de reparar/rango | **Tiro a la cabeza**: +8% daño headshot/rango |
| P2 | **Vitalidad**: +5% salud máx. del escuadrón/rango | **Recarga incendiaria**: recarga activa perfecta prende balas (DoT 5/s × rango, 3 s) | **Blindaje**: +6% HP de fortificaciones/rango | **Ojo marcador**: apuntar marca enemigos 2 s × rango (visibles a través de paredes) |
| P3 | **Regeneración**: +10% velocidad de regeneración y −0.3 s de espera/rango | **Granadero**: +1 granada máx. en R1, R3, R5 | **Cargador**: +10% velocidad al cargar fortificaciones/rango | **Ágil**: +3% velocidad de movimiento/rango |
| P4 | **Dardos curativos**: la pistola cura a aliados 5 HP × rango por impacto | **Aura de daño**: +3% daño a aliados en 8 m/rango | **Descuento**: −4% coste de construir y mejorar/rango | **Cazarrecompensas**: +4% puntos por baja/rango |

## 4. Comodines místicos (radial D-pad ↑) — futuro
- Se compran **cargas** en el fabricador (pestaña Místicas), **máx. 2 por comodín**. Usar uno gasta una carga. **Cooldown global de 10 s** entre comodines.
- **Se pierden al morir** (los bots no los pierden).
- El radial muestra solo los comodines con carga; los que están en cooldown salen en gris.

| Comodín | Tipo | Efecto | Precio/carga *(prov.)* |
|---|---|---|---|
| **Llamado del Vínculo** | Compartido | Revive al instante a todos los aliados derribados y cura 30% al escuadrón | 1500 |
| **Escudo Espectral** | Compartido | Domo de 4 m que bloquea proyectiles enemigos 6 s; se puede disparar desde dentro | 1000 |
| **Granada Arcana** | Compartido | Te da 1 granada arcana (la siguiente que lanzas con LB): aturde 3 s en r5, **incluidos jefes** (2 s) | 800 |
| **Aura de Resurrección** | Exclusivo Médico | 10 s: los aliados que caigan a ≤8 m se levantan solos con 50% de vida | 1200 |
| **Lluvia de Suministros** | Exclusivo Apoyo | Rellena munición y granadas del escuadrón + munición infinita 10 s | 1000 |
| **Fortaleza Arcana** | Exclusivo Ingeniero | Todas las fortificaciones se reparan 40% y son invulnerables 8 s | 1500 |
| **Velo de Sombras** | Exclusivo Reconocimiento | Invisible para enemigos 8 s; el primer disparo al salir hace ×3 y revela a todos los enemigos 6 s | 1000 |

Solo puedes comprar el exclusivo de tu clase.

## 5. Fabricador y tienda
Único lugar donde se compra. X para abrir. Menú con pestañas (LB/RB); LS/D-pad navegan, A compra, B sale. Abierto en plena oleada, el juego sigue.

| Pestaña | Contenido |
|---|---|
| **Defensas** | Barrera 300 · torreta manual 700 · centinela 1000 · señuelo 400. **Siempre salen en Nv1**. Al comprar, la pieza pasa a tus manos. |
| **Niveles** | Por tipo de defensa: desbloquear Nv2 (1000), Nv3 (2500) y Nv4 (5000), en orden. Habilita mejorar las piezas de ese tipo hasta ese nivel. |
| **Armas** | Escopeta 800 · francotirador 1200 · ametralladora pesada 1800 · lanzacohetes 2200 (2ª ranura principal; comprar otra reemplaza). |
| **Equipo** | Munición 200 · granada 150 · **Munición perforante** (+20 % de daño por nivel, 5 niveles) · **Blindaje corporal** (+20 de vida por nivel, 5 niveles). |

*(Futuro)*: pestañas Clase y Místicas, pistola de reparación, granadas incendiarias y aturdidoras.

## 6. Escuadrón: bots espejo — futuro
- 3 bots con las 3 clases que no elegiste. **Progresan contigo**:
  - Compras rango N de tu pasiva en ranura Pk → cada bot sube a rango N la pasiva Pk de **su** clase.
  - Compras 1 carga de comodín **compartido** → cada bot recibe 1 carga del mismo.
  - Compras 1 carga de tu comodín **exclusivo** → cada bot recibe 1 carga del exclusivo de **su** clase.
  - La IA decide cuándo usarlos (p. ej. Llamado del Vínculo con ≥2 aliados derribados; Escudo Espectral bajo fuego intenso; Fortaleza Arcana con fortificaciones <40%).
- **No usan la tienda.** Armas fijas de clase:

| Clase del bot | Arma |
|---|---|
| Médico | Ametralladora básica |
| Apoyo | Ametralladora ligera |
| Ingeniero | Subfusil |
| Reconocimiento | Rifle de francotirador |

- Comportamiento: siguen al jugador o defienden la base, se cubren, reviven a derribados.
- **El bot Ingeniero repara fortificaciones por su cuenta** con una **herramienta de reparación de clase** (no se compra ni se pierde al morir):
  - Mismo haz y coste que la pistola de reparación (1 punto por cada 4 HP, de la bolsa común). Aplica sus pasivas de Ingeniero (Reparación experta), que suben en espejo con las tuyas.
  - Prioridad: piezas por debajo del 70% de HP, empezando por la más dañada en la ruta con enemigos activos. En preparación repara todo lo que esté por debajo del 100%.
  - No repara si está bajo fuego intenso ni si la bolsa quedaría por debajo de una **reserva mínima** (300 *(prov.)*) para no dejarte sin puntos.
  - No usa la reparación instantánea del radial (×1.5); eso solo lo decides tú.

## 7. Armas (stats base *(prov.)*)
| Arma | Daño | Cadencia | Cargador | Notas |
|---|---|---|---|---|
| Rifle de asalto (inicial) | 20 | 10/s | 60 | — |
| Pistola (inicial) | 35 | semi | 12 | — |
| Escopeta | 15 × 8 perdigones | 1.2/s | 6 | Daño cae >8 m |
| Rifle de francotirador | 150 (headshot ×2.5) | 0.8/s | 4 | Zoom con LT |
| Lanzacohetes | 300 en r3 | 0.5/s | 1 (4 de reserva) | Ideal contra jefes y Brutos |
| Ametralladora pesada | 18 | 15/s | 150 | −30% velocidad, sin cobertura |
| Pistola de reparación | 80 HP/s a fortificaciones | haz | — | 1 punto por cada 4 HP |
| *Bot* Ametralladora básica | 18 | 10/s | 60 | — |
| *Bot* Ametralladora ligera | 16 | 13/s | 100 | — |
| *Bot* Subfusil | 12 | 14/s | 40 | — |

- **Recarga activa** (segundo toque de RB durante la recarga; un solo intento), tres resultados:
  - **Buena** (zona ancha): solo acelera la recarga.
  - **Perfecta** (zona estrecha dentro de la buena): recarga rápida + **10% de daño durante 5 s** (con Recarga incendiaria, además DoT).
  - **Fallida** (fuera de la zona): arma **encasquillada 1.5 s**.
- **Fallida**: la recarga se queda encasquillada 1.5 s y luego termina sola.
- **Bonus de la perfecta** (+10% de daño 5 s): solo para **el arma recargada**. Si cambias de arma, la otra no lo tiene; si vuelves a la recargada antes de 5 s, el bonus sigue (el tiempo corre igual).
- **Melee (B) cancela la recarga** en curso (también durante la ventana de recarga activa): el golpe sale al instante, la recarga se pierde y hay que volver a recargar con RB.
- **Disparo a ciegas** desde cobertura (RT sin LT): permitido, con dispersión ×2.5.
- Cifras *(prov.)*: headshot **×2.0** (rifle de asalto y pistola), golpe cuerpo a cuerpo **50** de daño, munición de reserva inicial **240** (rifle) y **72** (pistola).
- **Granadas**: fragmentación 150 de daño en r4 · incendiaria con zona de fuego de 6 s (20/s) · aturdidora aturde 2 s en r5 (no a jefes).

## 8. Enemigos (robots procedurales, `src/assets/props/enemies.js`)
Cifras base en Normal, oleada 1; §14 las escala.
| Tipo | Desde | HP | Vel. | Daño | Rol / IA | Puntos |
|---|---|---|---|---|---|---|
| Fusilero (humano) | 1 | 60 | 3.9 | 3.5 por bala, ráfagas de 4 | Avanza de cobertura en cobertura, se asoma y dispara (ficha 4.7) | 28 |
| Asaltante (humano) | 1 | 46 | 4.9 | 2.5 por bala, ráfagas de 6 | Flanquea por otra ruta y pelea a 7–10 m sin parar de moverse (ficha 4.7) | 28 |
| Rasero | 1 | 110 | 3.4 m/s | 5 por bala, ráfagas de 5 | Avanza y se cubre tras cajas bajas | 50 |
| Corredor | 1 | 55 | 6.2 | 12 melee | Va directo; muy frenado por barreras | 30 |
| Tirador | 3 (máx. 3 vivos) | 95 | 3 | 28, láser de aviso de 1.6 s | Se queda lejos; el láser se fija 0.35 s antes de disparar: correr de lado entonces lo esquiva. Tras disparar cambia de sitio y se acerca. Desde la 5 puede apostarse en la torre o el puente (≤ 40 s) | 80 |
| Escudero | 6 (máx. 3 vivos) | 170 | 2.3 | 6 por bala, ráfagas de 3 / empujón 18 | Escudo frontal que para las balas; piernas, costados y espalda al descubierto (ficha 4.4) | 120 |
| Bruto | 7 | 620 | 2.6 | 30 melee / escopeta | Prioriza defensas; daño ×3 a ellas | 200 |
| Topo | 9 (máx. 3 vivos) | 150 | 5 enterrado / 3.2 | Salida 26 en r2.3 / zarpazo 13 | Bajo tierra es invulnerable y deja rastro; avisa 0.95 s con un círculo antes de salir (ficha 4.5) | 100 |
| Dron (Enjambre) | 12 (máx. 8 vivos) | 24 | 5 | 4 por disparo | Grupos de 4; vuela sobre las barreras y ronda a 6–10 m (ficha 4.6) | 15 |
| Explosivo | 8 | 45 | 5.2 | 65 en r3.6 | Busca defensas y se inmola | 40 |
| **Jefe: Coloso** (5, 20, 35, 50) | 5 | 4600 | 2.1 | Pisotón 38 + cañón 28 | Punto débil en la espalda (×2) | 1000 |
| **Jefe: Matriarca** (10, 25, 40, 50) | 10 | 3400 | 2.5 | Salvas de 3 × 15 | Escudo (recibe 45 %); vulnerable al invocar Corredores | 1000 |
| **Jefe: Ariete** (15, 30, 45) | 15 | 4000 | 2.7 / embiste a 13 | Embestida 42 / cornada 28 | Marca el carril 1.3 s y no gira; si choca, 4 s con el núcleo abierto (×2) | 1000 |

## 9. IA: selección de objetivo
Utilidad, re-evaluación cada 0.5 s, histéresis +20% al objetivo actual.
```
score(t) = base[tipoEnemigo][tipoObjetivo] × aggroWeight(t) × visibilidad(t)
           × 1/(1 + dist/10) × (1 + 0.5·meDañóRecientemente(t))
```
- Candidatos: jugador, bots, señuelos, torretas/centinelas, barreras. Objetivos invisibles (Velo de Sombras) se excluyen.
- **Señuelo**: dentro de su radio, `aggroWeight` alto (Nv1 ×3 … Nv4 ×6) → atrae a casi todos salvo Tirador (resiste) y quien recibió daño en los últimos 2 s.
- **Barreras** no son objetivo preferente salvo para Bruto/Explosivo; son **obstáculos** con costo alto en el navGrid. Si la ruta más barata cruza la barrera, el enemigo se detiene y la ataca (y sufre su daño/ralentización).
- Movimiento: rejilla de 0,5 m con campos de flujo (Dijkstra) por objetivo y separación local. Quien se atasca se recoloca en la celda más cercana **con camino al objetivo**: ninguna oleada puede quedarse sin terminar.
- **Varios pisos**: la rejilla guarda un nodo por piso y las consultas llevan la altura (`y`). Los robots suben por escalones de ≤ 0,36 m, bajan hasta 2,6 m y persiguen al jugador arriba o abajo. Un paso bajo techo necesita ≥ 2,5 m libres (4,4 m si se quiere que un jefe quepa a la vista). Las defensas solo encarecen y ocupan su piso.

## 10. Economía
- **Bolsa de equipo**: las bajas del jugador y de los bots suman a una bolsa común que gasta el jugador.
- Bajas: tabla §8; **headshot +50%**, **melee +25%**; × multiplicador de dificultad.
- Bono fin de oleada: `300 + 50·N`; +25% si ninguna defensa fue destruida. Puntos iniciales: **1000**.
- **Fortificaciones**: comprar (siempre Nv1) y mejorar **por pieza, en sitio** (X → Mejorar), solo hasta el nivel desbloqueado para su tipo en el fabricador.

| Fortificación | Comprar (Nv1) | Mejorar →Nv2 | →Nv3 | →Nv4 |
|---|---|---|---|---|
| Barrera | 300 | 450 | 800 | 1200 |
| Torreta manual | 700 | 600 | 1000 | 1500 |
| Centinela | 1000 | 800 | 1300 | 2000 |
| Señuelo | 400 | 400 | 700 | 1000 |

- **Reparar**: 1 punto por cada 4 HP manteniendo X junto a la pieza; en preparación también desde su menú (reparación instantánea a ×1.5).
- **Destruida**: queda un armazón; X → Reconstruir al 50% del coste acumulado, conserva nivel.
- **Mover**: gratis, solo en preparación, conserva nivel. **No se vende.** **Sin límite** de piezas.

## 11. Fortificaciones por nivel (máx. 4)
**Barreras** (frenan, dañan y se desgastan con el daño que hacen)
| Nv | Forma | HP | Ralentiza | DPS | Especial |
|---|---|---|---|---|---|
| 1 | Pinchos | 400 | 30% | 14 | — |
| 2 | Concertina | 750 | 50% | 30 | — |
| 3 | Láser rojo | 1200 | 40% | 85 | — |
| 4 | Láser azul | 2000 | 60% | 140 | Congela 1.5 s |

**Torreta manual** (sobrecalentamiento en vez de munición)
| Nv | Daño/bala | Cadencia | Calor máx | HP | Especial |
|---|---|---|---|---|---|
| 1 Ametralladora | 30 | 9/s | 4 s | 600 | — |
| 2 Blindada | 42 | 10/s | 6 s | 900 | Escudo frontal (−50% daño) |
| 3 Cañón pesado | 60 | 12/s | 8 s | 1400 | Ralentiza 15% |
| 4 Explosiva | 70 + 45 en r1.6 | 12/s | 10 s | 2000 | Escudo −60% |

**Centinela** (automática)
| Nv | Alcance | Arco | Daño | Cadencia | HP | Especial |
|---|---|---|---|---|---|---|
| 1 Básico | 15 m | 120° | 10 | 4/s | 400 | — |
| 2 Rastreador | 20 m | 180° | 16 | 5/s | 650 | — |
| 3 Blindado | 22 m | 360° | 24 | 6/s | 1000 | −25% daño recibido |
| 4 Incendiario | 26 m | 360° | 32 | 8/s | 1500 | −30% daño; quema 20/s, 3 s |

**Señuelo**
| Nv | HP | Radio aggro | Peso | Especial |
|---|---|---|---|---|
| 1 Maniquí | 500 | 8 m | ×3 | — |
| 2 Reforzado | 1000 | 12 m | ×4 | — |
| 3 Trampa | 1600 | 15 m | ×5 | Explota al destruirse (220, r4) |
| 4 Pulso | 2500 | 18 m | ×6 | Explota (350, r5) y aturde 1.2 s cada 8 s |

**Desgaste**: las barreras pierden HP al dañar/frenar (los láseres consumen "energía" = HP). Torretas, centinelas y señuelos solo pierden HP por daño enemigo.

## 12. Construcción con control
1. **Comprar** en el fabricador → pestaña Defensas → A. La pieza (Nv1) pasa a **tus manos**: caminas más lento y no puedes disparar.
2. **Fantasma**: colocación **libre** sobre cualquier suelo válido, con *snap* a los huecos de barrera cercanos (siempre la admiten si están libres; [ficha 3.1](modulos/3-defensas/3.1-colocar.md)). Verde = válido, rojo = inválido (choca, demasiado cerca de una entrada enemiga o del fabricador).
3. **Rotar** LB/RB ±45°. **Colocar** RT. **Cancelar** B.
4. **Menú de la pieza**: toque X sobre ella (≤ 2,6 m). A confirma, B cierra. El juego **no** se detiene.

| Opción | Disponible | Efecto |
|---|---|---|
| **Mejorar** | Si el siguiente nivel está desbloqueado para el tipo | Sube un nivel pagando el coste de §10 |
| **Reparar** | Solo en preparación | Al 100 % al instante, a ×1.5 del coste |
| **Mover** / **Rotar** | Solo en preparación | Conserva el nivel; gratis |
| **Montar** | Torreta manual | La disparas tú |
| **Reconstruir** | Solo si está destruida | 50 % del coste acumulado, conserva nivel |

5. **Reparar en oleada**: mantener X junto a la pieza.

## 13. Mapas
Se eligen en el menú y cada uno guarda su partida. Mapas nuevos y cómo añadirlos: [módulo 8](modulos/8-mapas/README.md).

### Puesto Avanzado (~90×90 m)
- Base central elevada con **fabricador**, 2 plataformas de torreta manual y 3 zonas de construcción.
- **3 entradas** enemigas (Norte: patio abierto; Este: callejón estrecho; Oeste: rampa/puente) con rutas que convergen en 2 cuellos de botella → 6 slots de barrera.
- Coberturas **medias (1 m)** y **altas (2.2 m)**, pilares, contenedores; una torre para Tiradores enemigos.
- Iluminación: HemisphereLight + DirectionalLight con sombras (mapa 2048), niebla, focos en el fabricador, emisivos en láseres. Atardecer industrial.
- Datos en `level/maps/outpost.js`: `boxes[]`, `coverEdges[]` (generado), `spawns[]`, `routes[]`, `barrierSlots[]`, `buildZones[]`, `turretPads[]`, `fabricator`, `playerStart`.

## 14. Tabla de oleadas (`src/waves/waveTable.js`, cifras en `config.horde`)
Enemigos de la oleada: `16 + 3,7·N` (+ jefes): de 20 a 201, **siempre más que en la anterior**. En las de jefe la escolta es igual de numerosa pero ligera (sin Tiradores, Brutos, Escuderos ni Topos). Simultáneos `13 + 0.9·N`, tope 48. Cuando quedan ≤ 4, los Tiradores van a por el jugador.

Escalado por oleada, además de la dificultad: **HP +5.5 %**, **daño +1.6 %**, velocidad +0.4 % (oleada 50: HP ×3.7, daño ×1.8). Los jefes llegan debilitados (40 % de vida y 50 % de daño en la 5) y alcanzan su fuerza plena en la 20.

| Oleada | Novedad |
|---|---|
| 1–2 | Fusilero, Asaltante, Rasero, Corredor; solo entrada Norte |
| 3–4 | + Tirador; + entrada Este |
| 5 | **Coloso** |
| 6–9 | + entrada Oeste; + Escudero (6), + Bruto (7), + Explosivo (8), + Topo (9) |
| 10 | **Matriarca** |
| 9 | + cuarta entrada, solo en los mapas que la tienen |
| 12 | + Enjambre |
| 15 | **Ariete** |
| 11–49 | Todos; jefe cada 5 |
| 50 | **Coloso + Matriarca** → victoria |

## 15. Personajes y modelos (ligeros, ejemplos de three.js)
- Jugador y bots: **`Xbot.glb`** (maniquí estilizado de los ejemplos de three.js, tag r170, esqueleto Mixamo `mixamorig`; clips idle/walk/run) + poses procedurales, IK de brazos; color por clase en el material/placas y accesorio por clase.
- Enemigos: robots **procedurales** instanciados (`src/ai/enemyRender.js`), con silueta y color propios por tipo.
- Armas, torretas, barreras (pinchos, concertina con TubeGeometry helicoidal), láseres (shader aditivo), señuelo (maniquí de cápsulas), fabricador: **geometría procedural**.

## Fuentes del esquema de control (E-Day)
Guías de terceros, no oficiales; verificar en Ajustes > Controles del juego:
- [Wikipedia — Gears of War: E-Day](https://en.wikipedia.org/wiki/Gears_of_War:_E-Day)
- [keymap.io — Controls: Default Layout & All 5 Schemes](https://keymap.io/controls/gears-of-war-e-day/)
- [Game8 — All Controls List](https://game8.co/games/Gears-of-War-E-Day/archives/630661)
- [G2A — Movement guide](https://www.g2a.com/news/features/guide/gears-of-war-e-day-movement-guide-jumping-sliding-cover-and-what-changed/)
- [Magic Game World — Controls](https://www.magicgameworld.com/gears-of-war-e-day-controls-for-pc-and-controller/)
- [The Games Wiki — Settings and Controls](https://thegameswiki.com/gears-of-war-e-day/wiki/settings-and-controls)

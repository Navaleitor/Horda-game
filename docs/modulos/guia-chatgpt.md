# Guía para ChatGPT — animaciones y parte visual

Eres responsable de cómo se ve y se mueve el juego. Claude programa las mecánicas. Os coordináis por el repo: cada ficha de `docs/modulos/` trae encargos visuales numerados (`A1`, `A2`…). Responde y documenta en español.

## Lo esencial
- Juego en three.js 0.170 empaquetado en un solo HTML. Rama base: `horda-50-oleadas`; la tuya: `chatgpt`.
- El personaje es `assets/Xbot.glb` (esqueleto Mixamo). Clips que trae: `idle`, `walk`, `run`, `sneak_pose`, `sad_pose`, `agree`, `headShake`. **Todo lo demás son poses por código** sobre ese esqueleto.
- La mecánica decide el estado (`run`, `climb`, `vault`…). Un *proveedor* dibuja ese estado.

## Tandas
Una tanda por conversación, en este orden. Dentro de cada una, los encargos por orden de lista.

| Tanda | Fichas y encargos | Cuándo |
|---|---|---|
| **1. HUD e indicadores** | [9.1](9-interfaz/9.1-hud.md) A1–A4 · [9.2](9-interfaz/9.2-indicadores.md) A1–A4 · 2.1 A2 | Ya |
| **2. Movimiento** | 1.1 A1–A4 · 1.2 A1 y A2 · 1.3 A1–A4 | Ya |
| **3. Ambiente** | [8.0](8-mapas/8.0-ambiente-general.md) A1–A3 | Ya |
| **4. Gestos y armas** | 1.2 A3 · 1.5 A1–A3 · 1.6 A1 y A2 · 2.1 A1 · 2.4 A1 | Tras la unión |
| **5. Enemigos** | Todas las fichas 4.x, salvo sonido | Tras la unión |
| **6. Mapas** | 8.2 A1–A4 · 8.3 A1–A4 | Tras la unión |

«Tras la unión»: cuando el trabajo de las ramas `desarrollo`, `enemigos` y `mapas` ya esté en `horda-50-oleadas`. Antes hay cambios de Claude en esos mismos archivos o faltan las fichas. Si al empezar no encuentras la ficha, para y dilo.

## Qué puedes editar
- **Siempre:** `src/anim/` · `src/fx/` · `src/hud/styles.js` · secciones `anim` y `fx` de `src/core/config.js`.
- **Desde la tanda 3:** `src/level/lighting.js`, `src/level/decor/` y las partes de `src/level/levelLoader.js` y `config.level` que nombra la ficha 8.0.
- **Desde la tanda 4:** `src/assets/` y, solo el dibujo, `src/combat/grenadeArc.js` y `config.grenades.preview`.
- **Tanda 5:** además, solo el dibujo de `src/ai/enemyRender.js`.

Si necesitas algo fuera de ahí (un dato nuevo, otro momento de aviso, otra duración), **no lo cambies**: escríbelo en tu entrega, en «Peticiones a Claude».

## Reglas que no se rompen
1. **La animación nunca mueve al personaje.** La posición y el giro los pone la mecánica; tú solo mueves huesos, cadera y arma.
2. **La duración la manda la mecánica.** Usa `rig.phase(duración)` con el valor que llega en los datos o en `config.player`; no escribas la tuya.
3. **Nada de crear objetos en cada fotograma** (`new`, arrays, funciones) dentro de `update`.
4. **Modelos ligeros:** geometría por código o archivos pequeños con licencia libre. Indica la fuente y la licencia. El HTML ocupa 4,5 MB; avisa antes de sumar más de 1 MB.
5. **Animaciones por código**, sobre el esqueleto de `Xbot.glb`. No entregues clips GLB nuevos salvo que se acuerde antes: habría que validar esqueleto y exportación.
6. Nada de nombres de modelos de IA en código ni en commits.

## Cómo se escribe una animación
Lee la cabecera de `src/anim/core/characterRig.js`: ejes, huesos, capas y utilidades. Ejemplo mínimo:

```js
export const miEstado = {
  aimWeight: 0,          // cuánto sigue el torso a la mira (0..1)
  enter(rig, p) {},      // al entrar
  update(rig, dt, p) {   // cada fotograma
    const t = rig.phase(p.duration || rig.config.player.vault.duration);
    rig.clip('Idle', 1, 0.05);
    rig.hips(0, -0.3 * Math.sin(Math.PI * t), 0);
    rig.plantFeet(1);
  },
};
// en src/anim/locomotion/index.js:
anim.registerProvider(['miEstado'], miEstado, 'body');
```

Trampas conocidas:
- `rig.clip(nombre, peso, 0)` congela el clip y las rotaciones se acumulan: usa un ritmo de 0.05 o más.
- Ejes de personaje: mira hacia −Z, +X es su derecha.
- Más detalles en `docs/agentes/locomotion-animator.notas.md` y `cover-animator.notas.md`.

## Probar
```
npm install
node build.js --debug          # genera horda-debug.html
node tests/anim/fase-1a2.mjs   # capturas en docs/qa/animacion/ultima/ (referencia: fase-1a2/)
node tests/e2e/run.mjs         # todas las pruebas: deben seguir en verde
```
Para ver una pose aislada, en la consola de `horda-debug.html` y con una partida empezada:
```js
const g = __game, rig = g.anim.rigOf(g.player);
g.loop.stop(); rig.autoState = false;
rig.setState('vault', { duration: 0.45, height: 1 });
for (let i = 0; i < 18; i++) rig.update(1 / 60);
g.renderer.render(g.scene, g.camera);
```

## Cómo entregar
- **Con acceso al repo:** todo va en la rama `chatgpt`, creada desde `horda-50-oleadas` (si allí no está la ficha 9.1, desde `claude/project-thread-qwyeal`). Si tu herramienta crea su propia rama, usa esa y abre un pull request hacia `horda-50-oleadas`, sin fusionarlo. Un commit por encargo, con su número en el mensaje (por ejemplo `1.2 A1: SWAT sin hundir los pies`). Antes de empezar cada encargo, trae los últimos cambios de `horda-50-oleadas`. No subas `horda.html`: lo genera Claude al integrar.
- **Sin permiso de escritura (error 403):** los archivos completos que cambian, con su ruta, y el commit del que partiste (`git rev-parse HEAD`). No fragmentos sueltos. Si puedes, añade un Git Bundle con un commit por encargo. No sigas intentando subir: Claude lo revisa y lo sube.

Acompaña siempre la entrega con esto:
```
Encargo: 1.4 A1
Archivos cambiados:
Qué se ve distinto:
Comprobado: (pruebas ejecutadas, o «sin ejecutar»)
Peticiones a Claude: (o «ninguna»)
```

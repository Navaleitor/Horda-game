# Guía para ChatGPT — animaciones y parte visual

Eres responsable de cómo se ve y se mueve el juego. Claude programa las mecánicas. Os coordináis por el repo: cada ficha de `docs/modulos/` trae encargos visuales numerados (`A1`, `A2`…). Responde y documenta en español.

## Lo esencial
- Juego en three.js 0.170 empaquetado en un solo HTML. Rama base: `horda-50-oleadas`; la tuya: `chatgpt`.
- El personaje es `assets/Xbot.glb` (esqueleto Mixamo). Clips que trae: `idle`, `walk`, `run`, `sneak_pose`, `sad_pose`, `agree`, `headShake`. **Todo lo demás son poses por código** sobre ese esqueleto.
- La mecánica decide el estado (`run`, `evade`, `vault`…). Un *proveedor* dibuja ese estado.

## Qué puedes editar
`src/anim/` · `src/assets/` · `src/fx/` · `src/level/lighting.js` · `src/hud/styles.js` · secciones `anim` y `fx` de `src/core/config.js`.

Si necesitas algo fuera de ahí (un dato nuevo, otro momento de aviso, otra duración), **no lo cambies**: escríbelo en tu entrega, en «Peticiones a Claude».

## Reglas que no se rompen
1. **La animación nunca mueve al personaje.** La posición y el giro los pone la mecánica; tú solo mueves huesos, cadera y arma.
2. **La duración la manda la mecánica.** Usa `rig.phase(duración)` con el valor que llega en los datos o en `config.player`; no escribas la tuya.
3. **Nada de crear objetos en cada fotograma** (`new`, arrays, funciones) dentro de `update`.
4. **Modelos ligeros:** geometría por código o archivos pequeños con licencia libre. Indica la fuente y la licencia. El HTML ocupa 4,5 MB; avisa antes de sumar más de 1 MB.
5. Nada de nombres de modelos de IA en código ni en commits.

## Cómo se escribe una animación
Lee la cabecera de `src/anim/core/characterRig.js`: ejes, huesos, capas y utilidades. Ejemplo mínimo:

```js
export const miEstado = {
  aimWeight: 0,          // cuánto sigue el torso a la mira (0..1)
  enter(rig, p) {},      // al entrar
  update(rig, dt, p) {   // cada fotograma
    const t = rig.phase(p.duration || rig.config.player.evade.duration);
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
rig.setState('evade', { duration: 0.6, dir: 0 });
for (let i = 0; i < 18; i++) rig.update(1 / 60);
g.renderer.render(g.scene, g.camera);
```

## Cómo entregar
- **Con acceso al repo:** todo va en la rama `chatgpt`, creada desde `horda-50-oleadas`. Un commit por encargo, con su número en el mensaje (por ejemplo `1.4 A1: brazo continuo al terminar la maroma`). Antes de empezar cada encargo, trae los últimos cambios de `horda-50-oleadas`. No subas `horda.html`: lo genera Claude al integrar.
- **Sin acceso:** los archivos completos que cambian, con su ruta. No fragmentos sueltos.

Acompaña siempre la entrega con esto:
```
Encargo: 1.4 A1
Archivos cambiados:
Qué se ve distinto:
Comprobado: (pruebas ejecutadas, o «sin ejecutar»)
Peticiones a Claude: (o «ninguna»)
```

// Mapa elegido y arranque tras recargar. El nivel, la malla de navegación y el fabricador se crean una sola
// vez al cargar, así que cambiar de mapa = apuntar la elección y recargar la página.
//
// La elección va en localStorage (se recuerda) y en el hash de la URL (sobrevive a la recarga aunque el
// navegador no deje guardar, p. ej. al abrir el HTML desde los archivos de Android).

const KEY = 'horda.map';

function hashParams() { return new URLSearchParams(location.hash.slice(1)); }

/** Id del mapa pedido, o `fallback` si no hay ninguno válido. */
export function chosenMap(valid, fallback) {
  let id = hashParams().get('m');
  if (!id) { try { id = localStorage.getItem(KEY); } catch (_) { /* sin almacenamiento */ } }
  return valid.includes(id) ? id : fallback;
}

/** Guarda el mapa y recarga; `start` = { classId, difficulty, mode, resume } se ejecuta al volver. */
export function reloadWithMap(id, start) {
  try { localStorage.setItem(KEY, id); } catch (_) { /* idem */ }
  const p = new URLSearchParams({ m: id });
  if (start) { p.set('c', start.classId); p.set('d', start.difficulty); p.set('go', start.resume ? 'resume' : start.mode); }
  location.hash = p.toString();
  location.reload();
}

/** Arranque pendiente (una sola vez), o null. Al leerlo se borra: salir al menú no vuelve a empezar solo. */
export function takePendingStart() {
  const p = hashParams();
  const go = p.get('go');
  if (!go) return null;
  location.hash = new URLSearchParams({ m: p.get('m') || '' }).toString();
  return { classId: p.get('c'), difficulty: p.get('d'), mode: go === 'range' ? 'range' : 'horde', resume: go === 'resume' };
}

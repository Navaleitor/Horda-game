// CSS del HUD, inyectado desde JS en <head>. Dueño: ui-hud-designer.
import outpost from '../level/maps/outpost.js';
import station from '../level/maps/station.js';
import plaza from '../level/maps/plaza.js';

function svgUrl(viewBox, body) {
  const data = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + viewBox + '">' + body + '</svg>';
  return 'url("data:image/svg+xml,' + encodeURIComponent(data) + '")';
}

// Proyección ortográfica por estratos. Se genera una vez por mapa con las cajas del nivel.
// Las caras horizontales giran en su plano, antes del escorzo y el desplazamiento vertical.
function plan(map) {
  const { min, max } = map.bounds;
  const size = Math.ceil(Math.hypot(max[0]-min[0], max[2]-min[2]) * 1.04);
  const depth = size * .003;
  const slices = [];
  const roofs = { floor:'#736654', platform:'#c3cbbe', pad:'#84ffd3', towerDeck:'#84ffd3',
    gate:'#c4fbe2', coverLow:'#c99761', container:'#ca925a', perimeter:'#9caaab', wall:'#cedada' };
  for (const box of map.boxes) {
    const [x,y,z] = box.min, [X,Y,Z] = box.max;
    const bottom = box.type === 'floor' ? -4 : Math.round(y/depth);
    const top = Math.max(bottom + 1, Math.round(Y/depth));
    const path = 'M' + x + ' ' + z + 'H' + X + 'V' + Z + 'H' + x + 'Z';
    for (let h = bottom; h <= top; h++) {
      const layer = slices[h+4] ||= {};
      const fill = h === top ? (roofs[box.type] || '#a9bbb9') :
        box.type === 'container' ? '#925534' : box.type === 'floor' ? '#443d39' : '#455c65';
      layer[fill] = (layer[fill] || '') + path;
    }
  }
  const angle = map === station ? 12 : 31;
  const rotate = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? '' :
    '<animateTransform attributeName="transform" type="rotate" from="' + angle + '" to="' + (360+angle) + '" dur="85s" repeatCount="indefinite"/>';
  const body = slices.map((layer,i) => {
    const paths = Object.entries(layer).map(([color,d]) =>
      '<path fill="' + color + '" stroke="' + color + '" stroke-width="' + depth + '" d="' + d + '"/>').join('');
    return '<g transform="translate(0 ' + ((4-i)*depth*1.15) + ') scale(1 .49)"><g transform="rotate(' + angle + ')">' + rotate + paths + '</g></g>';
  }).join('');
  return svgUrl([-size/2,-size*.31,size,size*.59].join(' '),body);
}

function briefing() {
  const icons = [
    'M8 2h8v6h6v8h-6v6H8v-6H2V8h6Z',
    'M2 7l2-5 2 5v11H2zm8 0 2-5 2 5v11h-4zm8 0 2-5 2 5v11h-4zM2 20h20v2H2z',
    'M3 2l4 1 9 10 3-1 4 5-5-1-2 2 1 5-5-4 1-3L3 6zM2 19l6-7 4 4-7 7zm11-11 4-6 5 1-6 9z',
    'M4 4h5v5h6V4h5l4 13H14v-5h-4v5H0zM0 18h10v3H0zm14 0h10v3H14z',
  ];
  const classes = icons.map((path,i) => '.hz-card[data-i="' + i + '"]{--badge:' +
    svgUrl('0 0 24 24','<path d="' + path + '"/>') + '}');
  const ranks = icons.map((_,i) => '.hz-diff[data-i="' + i + '"]{--badge:' +
    svgUrl('0 0 24 24','<path d="' + Array.from({length:i+1},(_,j) =>
      'M2 ' + (19-j*5) + 'l10-4 10 4v4l-10-4-10 4Z').join('') + '"/>') + '}');
  const plans = [outpost,station,plaza].map((map,i) =>
    '.hz-menu.on:has(.hz-map.sel[data-i="' + i + '"]) .hz-hazard{--plan:' + plan(map) + '}');
  return [...classes,...ranks,...plans].join('\n');
}

// Estética militar/industrial: acero oscuro, cian de señal, franjas de peligro.
// Todo en em respecto a .hz, cuyo tamaño escala con la altura de la ventana
// (≈14.5 px a 720p, ≈17.7 px a 1080p). Sin fuentes externas (system-ui).

const CSS = `
.hz { isolation:isolate; position:absolute; inset:0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  font-size: calc(0.9vh + 8px); color:#f5fbff; font-variant-numeric:tabular-nums; pointer-events:none;
  --plate:linear-gradient(112deg,#132a3afa,#081420f5); --amber:#65eaff; --steel:#081420;
  --steel2:#182e40; --line:rgba(101,234,255,.35); --red:#ff8079; --green:#72ffbf; --prompt-fade:.15s; }
.hz * { box-sizing:border-box; }
.hz-screen { position:absolute; inset:0; display:none; }
.hz-screen.on { display:block; }
.hz-hidden { display:none !important; }

/* ── Glifos ─────────────────────────────────────────────────────────── */
.hz-g { display:inline-flex; align-items:center; justify-content:center; vertical-align:middle; position:relative;
  height:1.6em; min-width:1.6em; font-weight:800; font-size:.85em; line-height:1; color:#fff;
  text-shadow:none; letter-spacing:0; flex:none; }
.hz-g-face { border-radius:50%; width:1.6em; box-shadow: inset 0 -.12em 0 rgba(0,0,0,.35), 0 0 0 .1em rgba(0,0,0,.45); }
.hz-g-a { background:#5aa82a; } .hz-g-b { background:#d8402c; } .hz-g-x { background:#2b6fd1; }
.hz-g-y { background:#e9b218; color:#2a2100; }
.hz-g-bumper { border-radius:.5em .5em .25em .25em; padding:0 .45em; background:#5d6466; font-size:.88em; height:1.7em;
  box-shadow: inset 0 -.12em 0 rgba(0,0,0,.35); }
.hz-g-trigger { border-radius:.75em .75em .2em .2em; padding:0 .4em; background:#5d6466; font-size:.88em; height:1.95em;
  box-shadow: inset 0 -.12em 0 rgba(0,0,0,.35); }
.hz-g-stick { border-radius:50%; width:1.7em; height:1.7em; background:#3d4345; border:.14em solid #7d8588; font-size:.7em; }
.hz-g-click::after { content:''; position:absolute; bottom:-.32em; left:50%; width:.35em; height:.35em; margin-left:-.175em;
  border-radius:50%; background:#cfd5d6; }
.hz-g-sys { border-radius:50%; width:1.6em; background:#5d6466; }
.hz-g-view { display:block; width:.75em; height:.55em; border:.12em solid #fff; border-radius:.1em; position:relative; }
.hz-g-view::before { content:''; position:absolute; left:-.32em; top:-.3em; width:.75em; height:.55em; border:.12em solid #fff;
  border-radius:.1em; background:#5d6466; }
.hz-g-menu { display:block; width:.8em; height:.12em; background:#fff; box-shadow:0 -.25em 0 #fff, 0 .25em 0 #fff; }
.hz-g-dpad { width:1.7em; height:1.7em; }
.hz-g-dpad i { position:absolute; background:#4a5052; border-radius:.12em; }
.hz-g-dpad i:first-child { left:.55em; top:0; width:.6em; height:1.7em; }
.hz-g-dpad i:nth-child(2) { top:.55em; left:0; width:1.7em; height:.6em; }
.hz-g-dpad b { position:absolute; background:#ffffff; box-shadow:0 0 .25em rgba(255,255,255,.8); border-radius:.1em; width:.6em; height:.6em; }
.hz-d-up b { left:.55em; top:0; } .hz-d-down b { left:.55em; bottom:0; }
.hz-d-left b { top:.55em; left:0; } .hz-d-right b { top:.55em; right:0; }
.hz-d-all b { display:none; }
.hz-k { padding:0 .45em; border-radius:.25em; background:#f5fbff; color:#16191a; font-size:.88em; height:1.7em;
  box-shadow: inset 0 -.15em 0 #9a968c; }
.hz-g-sep { margin:0 .15em; opacity:.6; }

/* ── Paneles comunes ────────────────────────────────────────────────── */
.hz-hazard { height:.45em; background: repeating-linear-gradient(-45deg, var(--amber) 0 .6em, #151515 .6em 1.2em); }
.hz-panel { background: var(--plate); border:1px solid #628297;
  box-shadow: 0 .3em 1.2em rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.06); }
.hz-label { font-size:.88em; font-weight:800; letter-spacing:.22em; text-transform:uppercase; color:var(--amber); }
.hz-footer { position:absolute; left:0; right:0; bottom:0; display:flex; gap:2em; justify-content:center; align-items:center;
  padding:.8em 1em; background:linear-gradient(0deg, rgba(0,0,0,.85), rgba(0,0,0,0)); font-size:1em; letter-spacing:.06em; }
.hz-footer span.hz-fi { display:inline-flex; align-items:center; gap:.45em; }

/* ── Menú de inicio ─────────────────────────────────────────────────── */
.hz-menu { pointer-events:auto; background:
  radial-gradient(ellipse at 50% 30%, #19374ad9, #040b13fa 75%),
  repeating-linear-gradient(0deg, rgba(255,255,255,.025) 0 2px, transparent 2px 4px); }
.hz-menu-inner { position:absolute; left:50%; top:46%; transform:translate(-50%,-50%); width:min(94vw, 72em); }
.hz-title { text-align:center; }
.hz-title h1 { margin:0; font-size:4.6em; font-weight:900; letter-spacing:.32em; padding-left:.32em; line-height:1;
  color:#f5fbff; text-shadow: 0 .06em 0 #176277, 0 .12em .4em rgba(0,0,0,.8); }
.hz-title .hz-hazard { width:16em; margin:.55em auto .4em; }
.hz-title p { margin:0; color:#d3e6ef; letter-spacing:.25em; text-transform:uppercase; font-size:.88em; }
.hz-row { margin-top:.8em; padding:.6em .9em .75em; border-left:.3em solid transparent; transition:opacity .12s; }
.hz-row.focus { border-left-color:var(--amber); background: linear-gradient(90deg, rgba(101,234,255,.12), rgba(101,234,255,0) 70%); }
.hz-row-head { display:flex; align-items:baseline; gap:.8em; margin-bottom:.55em; }
.hz-row-head .hz-num { font-weight:900; color:#16191a; background:var(--amber); padding:.05em .45em; font-size:.88em; }
.hz-row-head .hz-hint { margin-left:auto; display:flex; gap:.4em; align-items:center; font-size:.85em; color:#cbdeeb; opacity:0; }
.hz-row.focus .hz-hint { opacity:1; }
.hz-cards { display:grid; grid-template-columns: repeat(4, 1fr); gap:.8em; }
.hz-card:not(.sel) h3 { filter:saturate(.6); }
.hz-card { position:relative; padding:.75em .85em .8em; min-height:9.4em; background:linear-gradient(160deg,#193447,#0a1521);
  border:1px solid #496275; transition: transform .12s, opacity .12s; cursor:pointer; }
.hz-card::before { content:''; position:absolute; left:0; right:0; top:0; height:.35em; background:var(--cc); }
.hz-card.sel { opacity:1; border-color:var(--cc); box-shadow: 0 0 0 1px var(--cc), 0 0 1.2em -.2em var(--cc); transform:translateY(-.2em); }
.hz-row:not(.focus) .hz-card.sel { box-shadow: 0 0 0 1px var(--cc); transform:none; }
.hz-card h3 { margin:.25em 0 .1em; font-size:1.2em; letter-spacing:.06em; text-transform:uppercase;
  color: color-mix(in srgb, var(--cc) 48%, #ffffff); }
.hz-card .hz-role { font-size:.88em; color:#cbdeeb; letter-spacing:.1em; text-transform:uppercase; margin-bottom:.5em; }
.hz-card .hz-kv { font-size:.88em; line-height:1.35; margin-top:.25em; color:#e4f1ff; }
.hz-card .hz-kv b { color:#abc0cf; font-weight:700; letter-spacing:.06em; text-transform:uppercase; font-size:1em; margin-right:.3em; }
.hz-card .hz-tick { position:absolute; right:.6em; top:.75em; width:1.1em; height:1.1em; border-radius:50%; border:.15em solid var(--cc);
  opacity:0; } .hz-card.sel .hz-tick { opacity:1; background: radial-gradient(circle, var(--cc) 40%, transparent 45%); }
.hz-diffs { display:grid; grid-template-columns: repeat(4, 1fr); gap:.8em; }
.hz-diff { padding:.6em .9em; background:linear-gradient(160deg,#193447,#0a1521); border:1px solid #496275; cursor:pointer;
  transition: opacity .12s; }
.hz-diff.sel { opacity:1; border-color:var(--amber); box-shadow:0 0 0 1px var(--amber); }
.hz-diff h3 { margin:0 0 .2em; font-size:1.1em; letter-spacing:.12em; text-transform:uppercase; }
.hz-diff.sel h3 { color:var(--amber); }
.hz-diff .hz-mult { font-size:.88em; color:#cbdeeb; display:flex; gap:.2em .9em; flex-wrap:wrap; }
.hz-diff .hz-mult b { color:#fff; }
.hz-actions { display:flex; gap:1em; align-items:stretch; margin-top:1.1em; padding:0 .9em; }
.hz-btn { position:relative; padding:.65em 1.4em; font-size:1.05em; font-weight:900; letter-spacing:.25em; text-transform:uppercase;
  background:#162d40; border:1px solid #4a5254; color:#d3e6ef; cursor:pointer; display:flex; align-items:center; gap:.7em;
  transition: transform .12s; }
.hz-btn small { display:block; font-size:.8em; letter-spacing:.06em; font-weight:700; }
.hz-btn.primary { flex:1; justify-content:center; font-size:1.35em; }
.hz-btn.focus { background:var(--amber); color:#16191a; border-color:var(--amber); box-shadow:0 0 1.2em -.2em var(--amber); }
.hz-btn.focus .hz-g-face { box-shadow: 0 0 0 .1em rgba(0,0,0,.6); }
.hz-note { margin:.9em .9em 0; font-size:.88em; color:#bdcfda; letter-spacing:.04em; }
.hz-note b { color:var(--amber); }

/* ── Pausa / controles / confirmación ───────────────────────────────── */
.hz-pause { pointer-events:auto; background: rgba(6,7,8,.72); backdrop-filter: blur(2px); }
.hz-pause-box { position:absolute; left:8%; top:50%; transform:translateY(-55%); width:22em; }
.hz-pause-box h2 { margin:0; padding:.55em .9em .45em; font-size:1.9em; letter-spacing:.35em; font-weight:900; }
.hz-pause-list { padding:.5em; }
.hz-item { padding:.65em 1em; margin:.25em 0; font-size:1.1em; font-weight:700; letter-spacing:.14em; text-transform:uppercase;
  border-left:.3em solid transparent; color:#cbdeeb; cursor:pointer; display:flex; align-items:center; gap:.6em; }
.hz-item.focus { background:linear-gradient(90deg, rgba(101,234,255,.9), rgba(101,234,255,.85)); color:#16191a; border-left-color:#fff; }
.hz-pause-info { padding:.2em 1.2em .9em; font-size:.88em; color:#bdcfda; letter-spacing:.05em; }
.hz-modal { position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); }
.hz-confirm { width:26em; }
.hz-confirm h3 { margin:0; padding:.9em 1.1em .3em; font-size:1.25em; letter-spacing:.12em; text-transform:uppercase; }
.hz-confirm p { margin:0; padding:0 1.1em .6em; color:#cbdeeb; font-size:.9em; }
.hz-confirm .hz-pause-list { display:flex; gap:.5em; }
.hz-confirm .hz-item { flex:1; justify-content:center; }
.hz-ctrl { width:min(94vw, 62em); max-height:88vh; display:flex; flex-direction:column; }
.hz-ctrl h3 { margin:0; padding:.6em 1em .4em; font-size:1.25em; letter-spacing:.2em; text-transform:uppercase; display:flex; align-items:center; }
.hz-ctrl h3 small { margin-left:auto; font-size:.6em; color:#bdcfda; letter-spacing:.1em; }
.hz-ctrl table { width:100%; border-collapse:collapse; font-size:.88em; }
.hz-ctrl th { text-align:left; color:var(--amber); font-size:.88em; letter-spacing:.18em; text-transform:uppercase; padding:.3em .8em;
  border-bottom:1px solid var(--line); }
.hz-ctrl td { padding:.26em .8em; border-bottom:1px solid rgba(255,255,255,.05); vertical-align:middle; line-height:1.3; }
.hz-ctrl td:first-child { width:5.2em; white-space:nowrap; }
.hz-ctrl td:first-child .hz-g + .hz-g { margin-left:.2em; }
.hz-ctrl tr:nth-child(even) td { background:rgba(255,255,255,.025); }
.hz-ctrl td.hz-dim { color:#abc0cf; }
.hz-ctrl .hz-kb { padding:.55em 1em .8em; font-size:.88em; color:#bdcfda; }
.hz-ctrl-wrap { overflow:hidden; }

/* ── HUD en partida ─────────────────────────────────────────────────── */
.hz-game { text-shadow: 0 1px 2px rgba(0,0,0,.9); }
.hz-paused .hz-game * { animation-play-state: paused !important; }
.hz-vit { position:absolute; left:2.2em; top:2em; width:19em; }
.hz-vit-head { display:flex; align-items:center; gap:.6em; margin-bottom:.35em; }
.hz-classdot { width:.8em; height:.8em; transform:rotate(45deg); background:var(--cc,#888); box-shadow:0 0 .5em var(--cc,#888); }
.hz-vit-head .hz-cname { font-weight:800; letter-spacing:.2em; text-transform:uppercase; font-size:.85em; }
.hz-vit-head .hz-hpnum { margin-left:auto; font-size:1.55em; line-height:1.1; font-weight:800; font-variant-numeric: tabular-nums; }
.hz-hpbar { position:relative; height:.8em; background:rgba(0,0,0,.55); border:1px solid rgba(255,255,255,.18);
  clip-path: polygon(0 0, 100% 0, calc(100% - .5em) 100%, 0 100%); }
.hz-hpfill { position:absolute; left:0; top:0; bottom:0; width:100%; background:var(--segments);
  transform-origin:0 50%; transition: transform .18s ease-out; }
.hz-vit.low .hz-hpfill { background:linear-gradient(180deg,#ff6a5a,#b8261a); animation: hz-pulse .8s ease-in-out infinite; }
.hz-vit.low .hz-hpnum { color:#e5483a; }
.hz-stance { display:flex; align-items:center; gap:.45em; margin-top:.5em; font-size:.88em; font-weight:800; letter-spacing:.18em;
  text-transform:uppercase; color:var(--amber); }
.hz-stance-ico { width:.9em; height:.55em; border:.14em solid var(--amber); border-top:none; border-radius:0 0 .3em .3em; }
@keyframes hz-pulse { 50% { opacity:.55; } }

.hz-wpn { position:absolute; right:2.2em; bottom:2em; display:flex; align-items:flex-end; gap:1.2em; }
.hz-wbox { min-width:14em; padding:.55em .9em .65em; border-right:.3em solid var(--amber); }
.hz-wbox .hz-wname { font-size:.88em; font-weight:800; letter-spacing:.2em; text-transform:uppercase; color:#e4f1ff; text-align:right; }
.hz-ammo { display:flex; justify-content:flex-end; align-items:baseline; gap:.3em; font-variant-numeric: tabular-nums; }
.hz-ammo .hz-mag { font-size:2.6em; font-weight:900; line-height:1; }
.hz-ammo .hz-res { font-size:1.15em; color:#d3e6ef; font-weight:700; }
.hz-ammo .hz-res::before { content:'/ '; opacity:.6; }
.hz-wbox.low .hz-mag { color:var(--amber); } .hz-wbox.empty .hz-mag { color:var(--red); }
.hz-magbar { height:.42em; margin-top:.35em; background:rgba(0,0,0,.5); }
.hz-magfill { height:100%; width:100%; background:var(--segments); transform-origin:100% 50%; }
.hz-wbox.low .hz-magfill { background:var(--amber); } .hz-wbox.empty .hz-magfill { background:var(--red); }
.hz-wbox.buff { box-shadow: inset 0 0 0 2px #65eaff, inset 0 0 1.2em #65eaff88; }   /* inset: la placa recorta lo de fuera */
.hz-wbox .hz-buff { display:none; font-size:.85em; font-weight:800; color:#65eaff; letter-spacing:.04em; text-align:right; }
.hz-wbox.buff .hz-buff { display:block; }

.hz-slots { position:relative; width:12.4em; height:5.8em; }
.hz-slot { position:absolute; width:4.5em; height:1.65em; display:flex; align-items:center; justify-content:center;
  background:#101f2d; border:1px solid #628297; color:#d3e6ef; }
.hz-slot span { font-size:.85em; font-weight:800; letter-spacing:.02em; text-transform:uppercase; white-space:nowrap; }
.hz-slot.cur { background:rgba(101,234,255,.9); color:#16191a; border-color:#fff; text-shadow:none; }
.hz-slot.empty { color:#bbcfda; border-style:dashed; }
.hz-slot.flash { animation: hz-flash .5s ease-out 2; }
@keyframes hz-flash { 0%,100% { border-color:rgba(255,255,255,.22); } 50% { border-color:var(--red); background:rgba(229,72,58,.45); } }
.hz-slot.s0 { left:0; top:2.07em; } .hz-slot.s1 { right:0; top:2.07em; } .hz-slot.s2 { left:3.95em; bottom:0; }
.hz-slot.s3 { left:3.95em; top:0; opacity:1; }
.hz-slots .hz-g-dpad { position:absolute; left:5.45em; top:2.17em; }

.hz-toast { position:absolute; left:50%; top:62%; transform:translateX(-50%); padding:.35em 1.1em; font-weight:900;
  letter-spacing:.3em; text-transform:uppercase; background:rgba(0,0,0,.6); border-left:.25em solid var(--red);
  border-right:.25em solid var(--red); opacity:0; }
.hz-toast.show-a { animation: hz-toast-a 1.2s ease-out forwards; } .hz-toast.show-b { animation: hz-toast-b 1.2s ease-out forwards; }
@keyframes hz-toast-a { 0% { opacity:0; transform:translate(-50%,.4em); } 12%,75% { opacity:1; transform:translate(-50%,0); } 100% { opacity:0; } }
@keyframes hz-toast-b { 0% { opacity:0; transform:translate(-50%,.4em); } 12%,75% { opacity:1; transform:translate(-50%,0); } 100% { opacity:0; } }

/* Retícula */
.hz-xh { position:absolute; left:50%; top:50%; width:0; height:0; --gap:.9em; transition: opacity .1s; }
.hz-xh.aim { --gap:.35em; }
.hz-xh.hide { opacity:0; }
.hz-xh i { position:absolute; background:white; box-shadow:0 0 0 1.3px #03101a,0 0 3px #000; transition: transform .12s ease-out; }
.hz-xh i.t, .hz-xh i.b { width:2px; height:.65em; left:-1px; }
.hz-xh i.l, .hz-xh i.r { height:2px; width:.65em; top:-1px; }
.hz-xh i.t { bottom:0; transform:translateY(calc(-1 * var(--gap))); } .hz-xh i.b { top:0; transform:translateY(var(--gap)); }
.hz-xh i.l { right:0; transform:translateX(calc(-1 * var(--gap))); } .hz-xh i.r { left:0; transform:translateX(var(--gap)); }
.hz-xh .hz-dot { position:absolute; width:3px; height:3px; left:-1.5px; top:-1.5px; background:white; box-shadow:0 0 0 1.4px #03101a; border-radius:50%; opacity:0; transition:opacity .12s; }
.hz-xh.aim .hz-dot { opacity:1; }
.hz-hit { position:absolute; left:0; top:0; width:0; height:0; opacity:0; will-change:transform,opacity; }
.hz-hit i { position:absolute; width:.75em; height:2px; background:white; left:-.375em; top:-1px; box-shadow:0 0 0 1.2px #04101a,0 0 3px #000; }
.hz-hit i:nth-child(1) { transform: rotate(45deg) translateX(-.9em); } .hz-hit i:nth-child(2) { transform: rotate(135deg) translateX(-.9em); }
.hz-hit i:nth-child(3) { transform: rotate(225deg) translateX(-.9em); } .hz-hit i:nth-child(4) { transform: rotate(315deg) translateX(-.9em); }
.hz-hit.head i { background:var(--amber); height:3px; width:1em; left:-.5em; }
.hz-hit.kill i { background:linear-gradient(90deg,white 20%,#ff4747 20%); height:3px; width:1.15em; left:-.575em; }

/* Recarga activa */
.hz-rl { position:absolute; left:50%; top:calc(50% + 4.2em); transform:translateX(-50%); width:var(--rl-w,220px); opacity:0;
  transition: opacity .15s; }
.hz-rl.on { opacity:1; }
.hz-rl-track { position:relative; height:1em; background:#071422; border:1px solid white; box-shadow:0 0 0 2px #06121e; overflow:hidden; }
.hz-rl-good { position:absolute; top:0; bottom:0; background:repeating-linear-gradient(-60deg,#366f88 0 .25em,#265069 .25em .5em); }
.hz-rl-perf { position:absolute; top:0; bottom:0; background:var(--green); box-shadow:inset 0 0 0 2px white,0 0 0 2px #071422; }
.hz-rl-run { position:absolute; inset:0; }
.hz-rl-run.ra { animation: hz-rl-a linear forwards; } .hz-rl-run.rb { animation: hz-rl-b linear forwards; }
.hz-rl.done .hz-rl-run { animation-play-state: paused !important; }
@keyframes hz-rl-a { from { transform:translateX(0); } to { transform:translateX(100%); } }
@keyframes hz-rl-b { from { transform:translateX(0); } to { transform:translateX(100%); } }
.hz-rl-cur { position:absolute; left:-2px; top:-.2em; bottom:-.2em; width:4px; background:white; box-shadow:0 0 0 2px #03101a; }
.hz-rl-res { margin-top:.3em; text-align:center; font-weight:900; letter-spacing:.25em; text-transform:uppercase; font-size:.85em; height:1.2em; }
.hz-rl-hint { display:flex; justify-content:center; align-items:center; gap:.4em; font-size:.88em; margin-top:.25em; color:#d3e6ef; }
.hz-rl.done .hz-rl-hint { visibility:hidden; }
.hz-rl.perfect .hz-rl-res { color:#65eaff; } .hz-rl.perfect .hz-rl-track { border-color:#65eaff; box-shadow:0 0 .6em #65eaff; }
.hz-rl.good .hz-rl-res { color:var(--green); } .hz-rl.good .hz-rl-track { border-color:var(--green); }
.hz-rl.failed .hz-rl-res { color:var(--red); } .hz-rl.failed .hz-rl-track { border-color:var(--red); }
.hz-ammohint { position:absolute; left:50%; top:calc(50% + 2.6em); transform:translateX(-50%); display:flex; align-items:center; gap:.45em;
  font-weight:800; font-size:.85em; letter-spacing:.2em; text-transform:uppercase; color:var(--amber); }

/* Prompts */
.hz-prompts { position:absolute; left:50%; bottom:22%; transform:translateX(-50%); display:flex; flex-direction:column; align-items:center; gap:.4em; }
.hz-prompt { display:flex; align-items:center; gap:.55em; padding:.3em .9em .3em .4em; background:var(--plate);
  border:1px solid rgba(255,255,255,.12); border-left:.2em solid var(--amber); font-weight:700; letter-spacing:.05em; font-size:1.26em;
  opacity:0; transition: opacity var(--prompt-fade); }
.hz-prompt.on { opacity:1; }
.hz-prompt .hz-pg { display:inline-flex; align-items:center; }

/* ── Horda ──────────────────────────────────────────────────────────── */
.hz-horde { text-shadow:0 1px 3px rgba(0,0,0,.95); font-variant-numeric:tabular-nums; }
.hz-vig { z-index:-1; position:absolute; inset:0; opacity:0; background:radial-gradient(ellipse at center, rgba(120,0,0,0) 45%, rgba(170,12,4,.85) 100%); }
.hz-hurt { position:absolute; left:50%; top:50%; width:0; height:0; opacity:0; }
.hz-hurt i { position:absolute; left:-4em; top:-11.5em; width:8em; height:2.2em; border-top:.5em solid #ff3a28; border-radius:50%; filter:drop-shadow(0 0 .3em #f00); }
.hz-mark { position:absolute; left:0; top:0; display:none; }
.hz-mark b { position:absolute; left:-.5em; top:-1em; width:1em; height:1em; }
.hz-mark span { position:absolute; left:50%; transform:translateX(-50%); top:.25em; white-space:nowrap;
  padding:.13em .45em; background:#06121df5; font-size:.88em; font-weight:800; }
.hz-mark.foe b { width:1.5em; height:1.3em; left:-.75em; top:-1.3em; background:#140713;
  clip-path:polygon(0 0,100% 0,50% 100%); }
.hz-mark.fab b { background:var(--amber); transform:rotate(45deg) scale(.86); border:.19em solid var(--steel); outline:1px solid white; } .hz-mark.fab span { color:#9fe8ff; }
.hz-mark.fort b { left:-1.8em; width:3.6em; height:.56em; top:0; border:.13em solid #050c15; outline:1px solid white;
  background:linear-gradient(90deg,#6fe08a calc(var(--k)*100%), #182633 0); }
.hz-mark.fort.crit b { background:linear-gradient(90deg,#ff5a40 calc(var(--k)*100%), #182633 0); }
.hz-mark.fort.dead b { display:none; } .hz-mark.fort.dead span { color:#ff5a40; font-size:1.2em; }
.hz-wave { position:absolute; top:1.5em; left:50%; transform:translateX(-50%); text-align:center; min-width:16em; }
.hz-wave-n { font-size:1.5em; font-weight:900; letter-spacing:.08em; text-transform:uppercase; }
.hz-wave-n b { color:var(--amber); font-size:1.3em; } .hz-wave-n small { opacity:.6; font-size:.7em; }
.hz-wave-s { font-size:1em; font-weight:700; color:#e0dacb; }
.hz-ready { position:relative; display:none; margin:.5em auto 0; width:18em; padding:.3em .6em; background:rgba(0,0,0,.55); overflow:hidden; font-size:.85em; font-weight:700; }
.hz-ready.on { display:block; } .hz-ready > i { position:absolute; inset:0; background:rgba(101,234,255,.6); transform:scaleX(0); transform-origin:0 50%; }
.hz-ready span { position:relative; }
.hz-boss { position:absolute; top:8.6em; left:50%; transform:translateX(-50%); width:34em; max-width:60vw; display:none; text-align:center; font-weight:900; letter-spacing:.2em; text-transform:uppercase; }
.hz-boss.on { display:block; } .hz-boss div { height:.9em; margin-top:.3em; background:#091420; border:1px solid rgba(255,255,255,.3); }
.hz-boss i { display:block; height:100%; background:linear-gradient(180deg,#ff5a3a,#a81a0c); transform-origin:0 50%; }
.hz-boss.shield i { background:linear-gradient(180deg,#d070ff,#6a2090); }
.hz-pts { position:absolute; right:2.2em; top:1.6em; text-align:right; }
.hz-pts > b { font-size:2.1em; font-weight:900; color:#65eaff; line-height:1; } .hz-pts > small { display:block; font-size:.88em; letter-spacing:.14em; color:#d3e6ef; }
.hz-floats div { font-weight:800; font-size:.95em; animation:hz-float 1.5s ease-out forwards; color:var(--green); white-space:nowrap; }
.hz-floats .neg { color:#ff9a80; } .hz-floats .head { color:white; }
@keyframes hz-float { 0% { opacity:0; transform:translateY(.5em) scale(.85); } 10% { opacity:1; transform:translateY(-.12em) scale(1.12); } 20%,70% { opacity:1; transform:none; } 100% { opacity:0; } }
.hz-banner { position:absolute; left:0; right:0; top:24%; text-align:center; opacity:0; transform:translateY(-.75em) scale(.96); transition:opacity .25s, transform .25s; }
.hz-banner.on { opacity:1; transform:none; }
.hz-banner h2 { margin:0; font-size:min(2.6em,4vw); font-weight:900; letter-spacing:.12em; text-transform:uppercase; } .hz-banner p { margin:.1em 0 0; font-size:1.2em; font-weight:700; color:var(--amber); }
.hz-banner.boss h2 { color:var(--red); } .hz-banner.good h2 { color:var(--green); }
.hz-heat { position:absolute; left:50%; top:55%; width:14em; margin-left:-7em; display:none; font-size:.85em; font-weight:800; text-align:center; }
.hz-heat.on { display:block; } .hz-heat div { height:.55em; background:rgba(0,0,0,.6); border:1px solid rgba(255,255,255,.35); }
.hz-heat i { display:block; height:100%; background:linear-gradient(90deg,#65eaff,#ff4a20); transform-origin:0 50%; } .hz-heat.over { color:#ff5a40; }
.hz.hz-mounted .hz-ammohint, .hz.hz-mounted .hz-wpn { visibility:hidden; }
.hz-gren { position:absolute; left:2.2em; bottom:2em; font-weight:700; } .hz-gren b { font-size:1.6em; margin-left:.3em; } .hz-gren small { opacity:.75; }

.hz-shop, .hz-fort { pointer-events:auto; }
.hz-shop.on { background:linear-gradient(90deg, rgba(6,7,8,.55), rgba(6,7,8,.25)); }
.hz-shop-box { position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); width:min(94vw,62em); }
.hz-shop header, .hz-fort header { display:flex; align-items:baseline; padding:.7em 1.2em .3em; }
.hz-shop h2 { margin:0; font-size:1.7em; letter-spacing:.1em; text-transform:uppercase; }
.hz-shop-pts { margin-left:auto; color:#d3e6ef; } .hz-shop-pts b { color:#65eaff; font-size:1.5em; font-variant-numeric:tabular-nums; }
.hz-shop nav { display:flex; align-items:center; gap:.4em; padding:.3em 1.2em .6em; border-bottom:1px solid var(--line); }
.hz-shop nav span[data-tab] { padding:.4em 1.1em; font-weight:800; cursor:pointer; color:#b5afa2; } .hz-shop nav span.on { background:var(--amber); color:#16191a; }
.hz-shop-body { display:grid; grid-template-columns:1.25fr 1fr; min-height:21em; }
.hz-shop ul, .hz-fort ul { list-style:none; margin:0; padding:.6em; }
.hz-shop ul li, .hz-fort ul li { display:flex; align-items:center; gap:.8em; padding:.55em .8em; margin-bottom:.25em; cursor:pointer; border-left:.3em solid transparent; background:rgba(255,255,255,.035); }
.hz-shop ul li > div, .hz-fort ul li > div { flex:1; } .hz-shop li strong, .hz-fort li strong { display:block; font-size:1.05em; } .hz-shop li small, .hz-fort li small { color:#bcd0dd; font-size:.88em; }
.hz-shop li em, .hz-fort li em { font-style:normal; font-weight:900; color:#65eaff; font-variant-numeric:tabular-nums; }
.hz-shop ul li.off, .hz-fort ul li.off { color:#b0bfcd; background:#08131f; } .hz-shop li.off em { color:#ff8a70; }
.hz-shop ul li.focus, .hz-fort ul li.focus { border-left-color:var(--amber); background:rgba(101,234,255,.2); opacity:1; }
.hz-shop aside { padding:.8em 1.2em; border-left:1px solid var(--line); } .hz-shop aside h3 { margin:0; font-size:1.25em; } .hz-shop aside p { margin:.35em 0; font-size:.88em; line-height:1.4; }
.hz-shop aside ol { list-style:none; margin:.5em 0; padding:0; } .hz-shop aside ol li { padding:.35em .6em; margin-bottom:.2em; border-left:.2em solid #526477; color:#b7c8d8; }
.hz-shop aside ol li.on { opacity:1; border-color:var(--green); } .hz-shop aside ol b { font-size:.9em; } .hz-shop aside ol small { display:block; font-size:.88em; color:#cbdeeb; }
.hz-shop .hz-dim { color:#bcd0dd; }
.hz-shop footer, .hz-fort footer { display:flex; gap:1.6em; padding:.6em 1.2em .8em; border-top:1px solid var(--line); } .hz-fi { display:inline-flex; align-items:center; gap:.45em; }
.hz-shop-msg { margin-left:auto; color:#ff9a80; font-weight:700; }
.hz-pips { display:inline-flex; gap:.2em; vertical-align:middle; } .hz-pips i { width:.55em; height:.8em; background:#454c4e; } .hz-pips i.on { background:var(--amber); }
.hz-fort-box { position:absolute; right:5%; top:50%; transform:translateY(-50%); width:27em; }
.hz-fort h3 { margin:0; font-size:1.25em; } .hz-fort h3 b { color:var(--amber); } .hz-fort p { margin:.3em 1.2em; font-size:.88em; line-height:1.4; color:#e4f1ff; } .hz-fort .hz-next { color:#9fe0a8; }
.hz-fort-hp { position:relative; margin:.4em 1.2em; height:1.3em; background:rgba(0,0,0,.55); } .hz-fort-hp i { position:absolute; inset:0; background:#4f9a5c; transform-origin:0 50%; }
.hz-fort-hp span { position:relative; display:block; text-align:center; font-size:.88em; font-weight:800; line-height:1.6; }
.hz-end-box { width:34em; max-width:92vw; } .hz-end-box h2 { margin:0; padding:.6em .8em 0; font-size:2.2em; font-weight:900; color:#ff6a50; } .hz-end-box.won h2 { color:#c9f5b0; }
.hz-end-box p { margin:.3em 1.8em; color:#e4f1ff; } .hz-end-box dl { display:grid; grid-template-columns:repeat(4,1fr); margin:1em 1.6em; } .hz-end-box dt { font-size:.88em; color:#bcd0dd; } .hz-end-box dd { margin:0; font-size:1.4em; font-weight:900; }
/* Placas de lectura sobre el escenario. La puntuación puede crecer hacia abajo. */
.hz-vit, .hz-wbox, .hz-pts, .hz-gren, .hz-wave {
  background:var(--plate); border:1px solid #628297; border-left:.27em solid var(--amber);
  padding:.55em 1em .7em; text-shadow:none;
  clip-path:polygon(0 0,100% 0,100% calc(100% - .85em),calc(100% - .85em) 100%,0 100%);
}
.hz-vit, .hz-wave, .hz-pts { top:1.4em; }
.hz-pts, .hz-wbox { border-right:.27em solid var(--amber); border-left:1px solid #628297;
  clip-path:polygon(0 0,100% 0,100% 100%,.85em 100%,0 calc(100% - .85em)); }
.hz-vit, .hz-wbox { --segments:repeating-linear-gradient(90deg,var(--amber) 0 calc(10% - 2px),#184057 calc(10% - 2px) 10%); }
.hz-vit-head .hz-cname, .hz-wbox .hz-wname { font-size:1em; letter-spacing:.13em; }
.hz-gren { padding:.5em 1em; }
.hz-gren small { font-size:1em; opacity:1; }
.hz-wbox.empty { border-color:var(--red); background:linear-gradient(110deg,#46111e,#120b13); }
.hz-wbox.low .hz-mag { color:var(--red); }
.hz-wbox.low .hz-magfill { background:var(--red); }
.hz-wbox.empty .hz-magbar { background:repeating-linear-gradient(-55deg,#ff6863 0 .5em,#541324 .5em 1em); }
@media (max-aspect-ratio: 3/2) {
  .hz-wpn { flex-direction:column; gap:.45em; }
  .hz-vit { width:26vw; }
}
.hz-wave { padding:.2em 1.4em .5em; border-left:1px solid #628297; border-top:.2em solid var(--amber);
  clip-path:polygon(0 0,100% 0,100% 78%,94% 100%,6% 100%,0 78%); }
.hz-wave-n { font-size:1.25em; }
.hz-wave-n small, .hz-wave-s { opacity:1; color:#d3e6ef; }
.hz-ready { font-size:.96em; background:#254456; margin-top:.35em; }
.hz-ready > i { background:#096478; }
.hz-pts > small { text-transform:uppercase; font-weight:750; }
.hz-boss { padding:.35em .7em; background:var(--steel); border-top:.16em solid var(--red); }
.hz-boss i { background:repeating-linear-gradient(90deg,#ff595c 0 calc(10% - 2px),#851628 calc(10% - 2px) 10%); }
.hz-banner { top:max(25%,11.8em); background:linear-gradient(90deg,transparent 5%,#081420f7 26% 74%,transparent 95%); padding:.4em 0; }
.hz-banner.boss p, .hz-banner.good p { color:white; }
@media (max-height:740px) { .hz-banner { font-size:.94em; top:26%; } }
/* El contorno doble identifica el foco incluso sin color. */
.hz-row[data-row="0"] .hz-diffs { grid-template-columns:repeat(auto-fit,minmax(15em,1fr)); }
.hz-actions:has(.hz-btn:nth-child(4)) .hz-btn { padding:.36em .75em; font-size:1em; letter-spacing:.08em; }
.hz-actions:has(.hz-btn:nth-child(4)) small { font-size:.88em; }
.hz-row.focus .sel, .hz-btn.focus, .hz-item.focus, .hz-shop ul li.focus, .hz-fort ul li.focus {
  outline:.15em solid white; outline-offset:.1em; box-shadow:0 0 0 .4em #060e17;
}
.hz-row.focus .sel, .hz-shop ul li.focus, .hz-fort ul li.focus { background:linear-gradient(120deg,#184255,#102637); }
.hz-btn.focus, .hz-item.focus { background:var(--amber); color:var(--steel); }
.hz-label { font-size:1em; }
.hz-card .hz-role, .hz-card .hz-kv, .hz-diff .hz-mult { font-size:.93em; }
.hz-card .hz-kv b { letter-spacing:.025em; }
.hz-footer { background:#06111df5; border-top:1px solid var(--line); }
.hz-pause-box, .hz-shop-box, .hz-fort-box, .hz-end-box { border-top:.24em solid var(--amber); background:var(--plate); }
.hz-end-box dl { gap:.3em; padding:.7em; background:#071421; }
.hz-end-box dd { color:var(--amber); }
@media (max-height:760px), (max-aspect-ratio:3/2) {
  .hz-title .hz-hazard { margin:.24em auto; }
  .hz-row { margin-top:.58em; }
  .hz-menu-inner { top:46.5%; }
  .hz-actions { margin-top:.5em; }
  .hz-card { padding:.5em .75em; }
  .hz-btn { letter-spacing:.12em; padding:.55em .9em; }
  .hz-footer { gap:1em; }
}
.hz-mark.foe b::before { content:''; position:absolute; inset:.14em .23em .28em; background:#ff635f;
  clip-path:polygon(0 0,100% 0,50% 100%); }
.hz-mark span:empty { display:none; }
.hz-mark.fort.crit b::after { content:'!'; position:absolute; left:100%; top:-.55em; margin-left:.25em;
  background:var(--red); color:#0a111a; width:1.2em; text-align:center; font-weight:900; }
.hz-mark.fort.dead span { color:var(--red); }
.hz-rl-res:not(:empty), .hz-rl-hint, .hz-ammohint { background:#06121df7; text-shadow:none; }
.hz-rl-hint, .hz-ammohint { padding:.22em .55em; }
.hz-rl-res { height:auto; min-height:1.3em; }
.hz-rl.perfect .hz-rl-res { color:var(--green); }
.hz-rl.good .hz-rl-res { color:var(--amber); }
.hz-prompt { border-color:#65869e; border-left-color:var(--amber); box-shadow:0 .15em .5em #0008; }
.hz-prompt .hz-pg { font-size:1.14em; }
.hz-prompt .hz-g, .hz-ammohint .hz-g, .hz-gren .hz-g, .hz-ready .hz-g:not(.hz-g-dpad) {
  background:var(--amber); color:#06121d; font-weight:900; box-shadow:inset 0 -.14em #14778c;
}
.hz-ready .hz-g-dpad i { background:#91aeba; }
.hz-ready .hz-g-dpad b { background:white; outline:1px solid #06121d; }
/* Pulso · las barras originales siguen recibiendo los valores del HUD. */
.hz { --mint:#9dffc6; --shade:0 1px 2px #000,0 0 .32em #000; }
.hz-vit:not(.low), .hz-wbox, .hz-gren {
  background:#07131599; border:none; clip-path:none; border-radius:.65em;
  padding:.38em .7em; text-shadow:var(--shade); box-shadow:0 0 .7em .23em #07131599;
}
.hz-vit:not(.low) { width:auto; max-width:30vw; }
.hz-vit:not(.low) .hz-vit-head { margin:0; gap:.65em; }
.hz-vit:not(.low) .hz-classdot { background:var(--mint); box-shadow:none; transform:none;
  width:1.1em; height:1.1em; clip-path:polygon(32% 0,68% 0,68% 32%,100% 32%,100% 68%,68% 68%,68% 100%,32% 100%,32% 68%,0 68%,0 32%,32% 32%); }
.hz-vit:not(.low) .hz-cname { font-size:.98em; letter-spacing:.065em; }
.hz-vit:not(.low) .hz-hpnum { position:relative; display:grid; place-items:center; margin-left:0;
  width:2.7em; height:2.7em; font-size:1.08em; }
.hz-vit:not(.low) .hz-hpnum::before { content:''; position:absolute; inset:0; border-radius:50%;
  background:conic-gradient(var(--mint) var(--life,100%),#ffffff44 0);
  mask:radial-gradient(closest-side,transparent 82%,black 85%); }
.hz-vit:not(.low) .hz-hpbar, .hz-wbox .hz-magbar { display:none; }
.hz-wpn { flex-direction:column-reverse; align-items:center; gap:0; max-width:30vw;
  border-radius:.7em; background:#07131599; box-shadow:0 0 .75em .26em #07131599; padding:.25em; }
.hz-wbox { min-width:12em; background:none; box-shadow:none; padding:.3em .55em 0; }
.hz-wbox .hz-wname { text-align:center; letter-spacing:.07em; font-size:.92em; }
.hz-ammo { justify-content:center; position:relative; padding-top:1.38em; }
.hz-ammo::before { content:''; position:absolute; top:.26em; width:8em; height:1.8em;
  background:linear-gradient(90deg,var(--meter,var(--mint)) var(--rounds,100%),#ffffff50 0);
  mask:radial-gradient(ellipse 5.5em 4em at 50% 4.06em,transparent 82%,#000 84% 98%,transparent 100%),
    repeating-linear-gradient(90deg,#000 0 .13em,transparent .13em .26em); mask-composite:intersect; }
.hz-ammo .hz-mag { font-size:2em; font-weight:800; }
.hz-ammo .hz-res { font-size:1em; color:white; }
.hz-wbox.low, .hz-wbox.empty { --meter:var(--red); }
.hz-wbox.empty .hz-ammo::before { background:var(--red); animation:hz-pulse .7s infinite; }
.hz-wbox.buff { box-shadow:inset 0 0 0 .12em var(--mint),inset 0 0 .65em #65eaff77; }
.hz-wbox .hz-buff { text-align:center; }
.hz-slots { display:flex; justify-content:center; align-items:center; width:auto; height:auto; gap:.12em; margin:.22em 0; }
.hz-slots .hz-slot { position:static; width:auto; padding:0 .38em; border:none; border-radius:.24em; background:none; color:white; }
.hz-slots .hz-slot.cur { color:#071315; background:var(--mint); }
.hz-slots .s1 { order:2; }
.hz-slots .s2 { order:1; }
.hz-slots .hz-g-dpad { display:none; }
.hz-gren { padding:.42em .8em; font-size:.97em; }
.hz-gren b { font-size:1.18em; color:var(--mint); }
.hz-gren::before { content:''; display:inline-block; width:.64em; height:.86em; vertical-align:middle;
  border:.12em solid white; border-radius:45%; box-shadow:0 -.47em 0 -.27em white; margin-right:.5em; }
.hz-gren .hz-g { background:var(--mint); text-shadow:none; box-shadow:none; }
.hz-gren::after { content:''; display:block; margin:.25em auto 0; height:.6em;
  width:calc(var(--capacity,0) * 1em); background:linear-gradient(90deg,var(--mint) var(--stock,0%),#fff6 0);
  mask:radial-gradient(circle,#000 0 .25em,transparent .28em) 0 0/1em .6em; }
/* Vector · lectura central compacta y puntuación sin recorte. */
.hz-wave, .hz-pts, .hz-boss { border:0; clip-path:none; background:#07131599; padding:.33em .82em;
  box-shadow:0 0 .7em .23em #07131599; border-radius:.56em; text-shadow:var(--shade); }
.hz-wave { min-width:11em; }
.hz-wave-n { font-size:1.08em; font-weight:700; }
.hz-wave-n b { color:var(--mint); font-size:1.25em; }
.hz-wave-n small, .hz-wave-s { font-size:.9em; color:white; }
.hz-ready { margin:.32em auto .12em; background:#193538; border-radius:.25em; }
.hz-pts > b { font-size:1.22em; color:white; }
.hz-pts > small { display:inline; margin-left:.42em; text-transform:none; font-size:.95em; letter-spacing:0; }
.hz-floats { position:absolute; right:0; top:100%; margin-top:.38em; }
.hz-floats div { width:max-content; margin:.14em 0 .14em auto; padding:.12em .42em; background:#071315e6; border-radius:.26em; }
.hz-boss { top:6.12em; font-size:.95em; min-width:17em; width:max-content; max-width:42vw; font-weight:750; }
.hz-horde:has(.hz-ready.on) .hz-boss { top:8.3em; }
.hz-boss div { height:.42em; margin:.3em 0 .08em; background:#060d11; border:0; }
.hz-boss:not(.shield) i { background:linear-gradient(#ff8c89,#f23446); }
.hz-banner { top:25%; padding:.32em 0; background:linear-gradient(90deg,transparent 14%,#081315ed 38% 62%,transparent 86%); }
.hz-banner h2 { font-size:1.86em; letter-spacing:.08em; }
.hz-banner p { color:var(--mint); font-size:1em; }

/* Sala de despliegue. Se conserva el orden de acciones del mando. */
.hz-menu { --amber:var(--mint); --line:#a3dcbd55;
  background:radial-gradient(ellipse at 50% 42%,#243934de,#0a1316f9 58%,#050a0dfc); }
.hz-menu-inner { width:min(94vw,86em); display:grid; grid-template-columns:26% 48% 26%;
  grid-template-rows:3.6em 3.5em 24em auto auto; align-items:stretch; row-gap:.38em; }
.hz-title, .hz-row[data-row="0"], .hz-actions, .hz-note { grid-column:1 / -1; }
.hz-title { display:flex; align-items:center; justify-content:center; }
.hz-title h1 { font-weight:300; line-height:1; letter-spacing:.32em; color:white; text-shadow:none; }
.hz-title h1::before, .hz-title h1::after { content:''; display:inline-block; width:3.2em; height:1px;
  background:linear-gradient(90deg,transparent,#a1cabc); margin:0 .8em; vertical-align:middle; }
.hz-title h1::after { transform:rotate(180deg); }
.hz-title p { position:absolute; top:25.9em; left:28%; width:44%; font-size:1em; color:white; font-weight:700; letter-spacing:.09em; }
.hz-menu .hz-hazard { position:absolute; top:8.3em; left:26%; width:48%; height:17.5em; margin:0;
  background:radial-gradient(ellipse closest-side,#59766e50,transparent); pointer-events:none; }
.hz-menu .hz-hazard::before, .hz-menu .hz-hazard::after { content:''; position:absolute; inset:0; }
.hz-menu .hz-hazard::before { border:1px solid #a1ebbd66; border-radius:50%; inset:7% 3%;
  box-shadow:0 0 2em #8ffbc40d, inset 0 0 2em #8ffbc413; }
.hz-menu .hz-hazard::after { background:var(--plan) center/contain no-repeat; filter:drop-shadow(0 1em .6em #0009); }
.hz-menu .hz-row { margin:0 !important; padding:.45em .25em; background:none; border:0; min-width:0; }
.hz-row[data-row="0"] { display:flex; align-items:center; gap:1em; border-block:1px solid var(--line); }
.hz-row[data-row="0"] .hz-diffs { flex:1; grid-template-columns:repeat(3,1fr); }
.hz-row[data-row="0"] .hz-row-head { margin:0; }
.hz-row[data-row="0"] .hz-hint { display:none; }
.hz-row[data-row="1"] { grid-column:1; }
.hz-row[data-row="2"] { grid-column:3; }
.hz-menu .hz-row-head { align-items:center; font-size:1em; margin-bottom:.6em; min-height:2.1em; }
.hz-row-head .hz-num { display:none; }
.hz-menu .hz-label { font-weight:700; padding-left:.6em; border-left:.21em solid var(--mint); color:#fff; }
.hz-row-head .hz-hint { font-size:.88em; gap:.2em; }
.hz-menu .hz-diffs, .hz-menu .hz-cards { grid-template-columns:1fr; gap:.44em; }
.hz-menu .hz-card, .hz-menu .hz-diff { cursor:pointer; min-height:0; background:none; border:0;
  border-bottom:1px solid var(--line); padding:.5em .62em; color:white; min-width:0; }
.hz-menu .hz-row .sel, .hz-menu .hz-row:not(.focus) .hz-card.sel { background:linear-gradient(90deg,#8dfab32d,transparent); transform:none;
  box-shadow:inset .22em 0 var(--mint); border-color:var(--line); }
.hz-menu .hz-row.focus .sel { outline:.14em solid #f6fffa; outline-offset:.06em; background:#264e43; }
.hz-menu .hz-row h3 { display:flex; align-items:center; gap:.55em; min-height:1.5em; margin:0;
  font-size:1.08em; color:white; font-weight:580; text-transform:none; letter-spacing:0; }
.hz-menu .hz-row .sel h3 { font-weight:750; }
.hz-menu .hz-row h3::after { content:''; margin-left:auto; width:.72em; height:.72em; border:1px solid #c1d3cc; border-radius:.12em; }
.hz-menu .hz-row .sel h3::after { content:'✓'; border:0; width:auto; height:auto; color:var(--mint); font-weight:900; }
.hz-menu .hz-card::before, .hz-menu .hz-tick, .hz-menu .hz-card:not(.sel) :is(.hz-role,.hz-kv),
.hz-menu .hz-diff:not(.sel) .hz-mult { display:none; }
.hz-menu .hz-card .hz-role { color:var(--mint); margin:.25em 0; font-size:.85em; }
.hz-menu .hz-card .hz-kv, .hz-menu .hz-diff .hz-mult { font-size:.94em; line-height:1.32; color:#e3eee9; }
.hz-menu .hz-map .hz-mult { position:absolute; left:28%; width:44%; top:29.6em; justify-content:center; pointer-events:none; }
.hz-menu .hz-diff.sel:not(.hz-map) .hz-mult { display:grid; grid-template-columns:1fr; gap:.12em; margin-top:.35em; }
.hz-menu .hz-mult b { float:right; color:var(--mint); }
.hz-menu .hz-card h3::before, .hz-menu .hz-diff:not(.hz-map) h3::before { content:''; height:1.32em; width:1.32em;
  flex:none; background:currentColor; mask:var(--badge) center/contain no-repeat; }
.hz-menu .sel h3::before { color:var(--mint); }
.hz-menu .hz-note { grid-row:4; margin:0; text-align:center; padding:.65em .5em;
  color:#dfece6; font-size:.92em; letter-spacing:0; border-block:1px solid var(--line); }
.hz-menu .hz-actions { grid-row:5; justify-content:center; margin:.66em 0 .1em; gap:1em; }
.hz-menu .hz-btn { flex:1; justify-content:center; padding:.62em .45em; font-size:1em; color:white;
  font-weight:650; background:transparent; border:1px solid #9ddbc958; letter-spacing:.14em; }
.hz-menu .hz-btn.primary { flex:1.32; font-size:1.36em; }
.hz-menu .hz-btn.focus { background:var(--mint); outline:.13em solid var(--mint); outline-offset:.15em;
  border-color:#0f211a; box-shadow:none; color:#0c2018; font-weight:900; }
.hz-menu .hz-btn.focus .hz-g-face { background:transparent; color:inherit; box-shadow:inset 0 0 0 .14em; }
.hz-menu .hz-footer { background:none; border:0; font-size:.96em; }
@media (max-aspect-ratio:3/2) {
  .hz-menu .hz-row h3 { font-size:1em; gap:.36em; }
  .hz-menu .hz-card .hz-kv { font-size:.88em; }
  .hz-menu .hz-row-head .hz-hint span:last-child { display:none; }
}
`;

// Se leen las escalas y el contador existentes sin sondeo en update.
let gauges;
function connectGauges() {
  function read(bar) {
    const scale = /^scaleX\(([\d.]+)\)$/.exec(bar.style.transform);
    if (!scale) return;
    const value = Math.max(0, Math.min(1, Number(scale[1])));
    if (bar.matches('.hz-hpfill')) bar.closest('.hz-vit').style.setProperty('--life', value * 100 + '%');
    else bar.closest('.hz-wbox').style.setProperty('--rounds', value * 100 + '%');
  }
  const gren = document.querySelector('#ui-root .hz-gren');
  function dots() {
    const count = Number(gren.querySelector('b')?.textContent);
    const max = Number(gren.querySelector('small')?.textContent.match(/\d+/)?.[0]);
    if (!max || !Number.isFinite(count)) return;
    gren.style.setProperty('--capacity', max);
    gren.style.setProperty('--stock', count / max * 100 + '%');
  }
  gauges = new MutationObserver(records => {
    for (const record of records) {
      if (record.target === gren) dots();
      else read(record.target);
    }
  });
  if (gren) {
    dots();
    gauges.observe(gren, { childList:true });
  }
  for (const bar of document.querySelectorAll('#ui-root .hz-hpfill, #ui-root .hz-magfill')) {
    read(bar);
    gauges.observe(bar, { attributes:true, attributeFilter:['style'] });
  }
}

let injected = null;

export function injectStyles() {
  if (injected) return injected;
  injected = document.createElement('style');
  injected.id = 'hz-styles';
  injected.textContent = CSS + briefing();
  document.head.appendChild(injected);
  queueMicrotask(() => { if (injected && !gauges) connectGauges(); });
  return injected;
}

export function removeStyles() {
  gauges?.disconnect();
  gauges = null;
  if (injected) { injected.remove(); injected = null; }
}

// Esqueleto de los soldados: 14 piezas rígidas movidas con los clips del Xbot (Idle, Walk, Run), horneados una vez al
// cargar. Del jugador solo se LEE el modelo. Dueño: enemy-animator. Cifras: config.enemies.human.
//
// - Piernas y cadera: del clip, según la distancia recorrida; giran hacia donde camina aunque el torso mire a otro
//   lado, y van marcha atrás si retrocede.
// - Tronco, brazos y arma: siguen la mira. Los brazos se resuelven sobre el arma (dos huesos) en 9 pasos entre
//   «arma lista» y «apuntando», también horneados.
// - Agachado: pose de rodilla en tierra, mezclada con lo anterior.

import * as THREE from 'three';

export const SEGMENTS = ['hips', 'chest', 'head', 'armL', 'foreL', 'armR', 'foreR', 'gun', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
const LOWER = ['hips', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
const BONES = {
  hips: 'mixamorigHips', chest: 'mixamorigSpine1', head: 'mixamorigHead',
  armL: 'mixamorigLeftArm', foreL: 'mixamorigLeftForeArm', handL: 'mixamorigLeftHand',
  armR: 'mixamorigRightArm', foreR: 'mixamorigRightForeArm', handR: 'mixamorigRightHand',
  thighL: 'mixamorigLeftUpLeg', shinL: 'mixamorigLeftLeg', footL: 'mixamorigLeftFoot',
  thighR: 'mixamorigRightUpLeg', shinR: 'mixamorigRightLeg', footR: 'mixamorigRightFoot',
};
// Medidas de reserva (m), por si el modelo no carga
const REST = {
  hips: [0, 0.98, 0], chest: [0, 1.17, 0.01], head: [0, 1.52, 0],
  armL: [-0.18, 1.42, 0.02], foreL: [-0.45, 1.42, 0.02], handL: [-0.71, 1.42, 0.02], armR: [0.18, 1.42, 0.02], foreR: [0.45, 1.42, 0.02], handR: [0.71, 1.42, 0.02],
  thighL: [-0.09, 0.93, 0], shinL: [-0.09, 0.51, 0], footL: [-0.09, 0.09, 0.02], thighR: [0.09, 0.93, 0], shinR: [0.09, 0.51, 0], footR: [0.09, 0.09, 0.02],
};
const FRAMES = 24, AIM_STEPS = 9;
const UP = new THREE.Vector3(0, 1, 0);
const idx = Object.fromEntries(SEGMENTS.map((s, i) => [s, i]));

/** Dos huesos: codo o rodilla entre `a` y `c`, hacia `pole`. Acerca `c` si no alcanza. */
function joint(a, c, l1, l2, pole, out) {
  const dir = new THREE.Vector3().subVectors(c, a);
  const d = Math.min(dir.length(), (l1 + l2) * 0.999);
  dir.normalize();
  c.copy(a).addScaledVector(dir, d);
  const x = (d * d + l1 * l1 - l2 * l2) / (2 * d);
  const side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  return out.copy(a).addScaledVector(dir, x).addScaledVector(side, Math.sqrt(Math.max(0, l1 * l1 - x * x)));
}

export function createHumanRig(game) {
  const C = game.config.enemies.human;
  const rest = {};
  for (const k in REST) rest[k] = new THREE.Vector3(...REST[k]);
  const clips = { idle: null, walk: null, run: null };

  // ── Horneado de los clips ───────────────────────────────────────────────
  const models = game.hasService('models') ? game.service('models') : null;
  if (models && models.ok) {
    const s = models.createSoldier(game.config.classOrder[0]);
    s.root.updateMatrixWorld(true);
    const bind = {}, bone = {};
    for (const k in BONES) { bone[k] = s.bones.get(BONES[k]); bone[k].getWorldPosition(rest[k]); bind[k] = bone[k].getWorldQuaternion(new THREE.Quaternion()).invert(); }
    const mixer = new THREE.AnimationMixer(s.root), q = new THREE.Quaternion(), p = new THREE.Vector3();
    for (const name of ['idle', 'walk', 'run']) {
      const clip = s.animations.find((a) => a.name.toLowerCase() === name);
      if (!clip) continue;
      const action = mixer.clipAction(clip);
      mixer.stopAllAction(); action.reset().play();
      const pos = new Float32Array(FRAMES * LOWER.length * 3), rot = new Float32Array(FRAMES * LOWER.length * 4);
      for (let f = 0; f < FRAMES; f++) {
        mixer.setTime((f / FRAMES) * clip.duration);
        s.root.updateMatrixWorld(true);
        LOWER.forEach((k, i) => {
          bone[k].getWorldPosition(p).toArray(pos, (f * LOWER.length + i) * 3);
          bone[k].getWorldQuaternion(q).multiply(bind[k]).toArray(rot, (f * LOWER.length + i) * 4);
        });
      }
      clips[name] = { pos, rot };
    }
    mixer.stopAllAction();
  }
  const still = { pos: new Float32Array(FRAMES * LOWER.length * 3), rot: new Float32Array(FRAMES * LOWER.length * 4) };
  for (let f = 0; f < FRAMES; f++) LOWER.forEach((k, i) => { rest[k].toArray(still.pos, (f * LOWER.length + i) * 3); still.rot[(f * LOWER.length + i) * 4 + 3] = 1; });
  for (const k in clips) if (!clips[k]) clips[k] = still;

  const between = (from, to) => new THREE.Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
  const len = (a, b) => rest[a].distanceTo(rest[b]);

  // ── Rodilla en tierra ───────────────────────────────────────────────────
  const kneel = { pos: new Float32Array(LOWER.length * 3), rot: new Float32Array(LOWER.length * 4) };
  {
    const drop = C.kneelDrop, set = (k, p, q) => { const i = LOWER.indexOf(k); p.toArray(kneel.pos, i * 3); q.toArray(kneel.rot, i * 4); };
    const id = new THREE.Quaternion();
    set('hips', rest.hips.clone().setY(rest.hips.y - drop), id);
    for (const [s, foot, pole] of [['L', [-0.14, 0.09, -0.24], [-0.1, 0.35, -1]], ['R', [0.13, 0.16, 0.42], [0.1, -0.6, -1]]]) {
      const hip = rest[`thigh${s}`].clone(); hip.y -= drop;
      const ankle = new THREE.Vector3(...foot);
      const knee = joint(hip, ankle, len(`thigh${s}`, `shin${s}`), len(`shin${s}`, `foot${s}`), new THREE.Vector3(...pole), new THREE.Vector3());
      const down = new THREE.Vector3().subVectors(rest[`shin${s}`], rest[`thigh${s}`]), low = new THREE.Vector3().subVectors(rest[`foot${s}`], rest[`shin${s}`]);
      set(`thigh${s}`, hip, between(down, knee.clone().sub(hip)));
      set(`shin${s}`, knee, between(low, ankle.clone().sub(knee)));
      set(`foot${s}`, ankle, s === 'R' ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -1.0) : id);
    }
  }

  // ── Brazos y arma, respecto al pecho ────────────────────────────────────
  const upper = ['armL', 'foreL', 'armR', 'foreR', 'gun'];
  const arms = [];
  for (let a = 0; a < AIM_STEPS; a++) {
    const k = a / (AIM_STEPS - 1), G = C.gun, mix = (u, v) => u.map((x, i) => x + (v[i] - x) * k);
    const gp = new THREE.Vector3(...mix(G.ready, G.aim)), gr = mix(G.readyRot, G.aimRot);
    const gq = new THREE.Quaternion().setFromEuler(new THREE.Euler(gr[0], gr[1], gr[2], 'YXZ'));
    const rel = (n) => rest[n].clone().sub(rest.chest);
    const pose = { pos: {}, rot: {} };
    for (const [s, at, pole] of [['R', G.grip, [0.55, -1, 0.35]], ['L', G.support, [-0.6, -1, 0.1]]]) {
      const sh = rel(`arm${s}`), hand = new THREE.Vector3(...at).applyQuaternion(gq).add(gp);
      const elbow = joint(sh, hand, len(`arm${s}`, `fore${s}`), len(`fore${s}`, `hand${s}`), new THREE.Vector3(...pole), new THREE.Vector3());
      pose.pos[`arm${s}`] = sh; pose.pos[`fore${s}`] = elbow;
      pose.rot[`arm${s}`] = between(new THREE.Vector3().subVectors(rest[`fore${s}`], rest[`arm${s}`]), elbow.clone().sub(sh));
      pose.rot[`fore${s}`] = between(new THREE.Vector3().subVectors(rest[`hand${s}`], rest[`fore${s}`]), hand.clone().sub(elbow));
    }
    pose.pos.gun = gp; pose.rot.gun = gq;
    arms.push(pose);
  }

  // ── Evaluación por soldado (sin crear objetos) ──────────────────────────
  const _p = new THREE.Vector3(), _p2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
  const _leg = new THREE.Quaternion(), _hip = new THREE.Vector3(), _cq = new THREE.Quaternion(), _cp = new THREE.Vector3(), _e = new THREE.Euler();
  const _m = new THREE.Matrix4(), _one = new THREE.Vector3(1, 1, 1);
  const headRel = rest.head.clone().sub(rest.chest), chestRel = rest.chest.clone().sub(rest.hips);

  function sample(clip, phase, i, p, q) {
    const f = (((phase % 1) + 1) % 1) * FRAMES, a = Math.floor(f) % FRAMES, b = (a + 1) % FRAMES, k = f - Math.floor(f);
    p.fromArray(clip.pos, (a * LOWER.length + i) * 3).lerp(_p2.fromArray(clip.pos, (b * LOWER.length + i) * 3), k);
    q.fromArray(clip.rot, (a * LOWER.length + i) * 4).slerp(_q2.fromArray(clip.rot, (b * LOWER.length + i) * 4), k);
  }
  const _bp = new THREE.Vector3(), _bq = new THREE.Quaternion();

  /**
   * Coloca las 14 piezas de `e` y las entrega con write(indiceDePieza, matriz de mundo).
   * Lee: gait (vueltas de zancada), gaitK (0 quieto..1 andar..2 correr), legYaw, lowK, aimK, aimPitch, attackT, stunT.
   */
  function pose(e, now, root, write) {
    const A = e.gaitK < 1 ? clips.idle : clips.walk, B = e.gaitK < 1 ? clips.walk : clips.run, k = e.gaitK < 1 ? e.gaitK : e.gaitK - 1;
    const pa = e.gaitK < 1 ? now * 0.4 + e.swayP : e.gait, pb = e.gait;
    _leg.setFromAxisAngle(UP, e.legYaw);
    for (let i = 0; i < LOWER.length; i++) {
      sample(A, pa, i, _bp, _bq);
      sample(B, pb, i, _p, _q);
      _bp.lerp(_p, k); _bq.slerp(_q, k);
      if (e.lowK > 0) { _bp.lerp(_p.fromArray(kneel.pos, i * 3), e.lowK); _bq.slerp(_q.fromArray(kneel.rot, i * 4), e.lowK); }
      _bp.applyQuaternion(_leg); _bq.premultiply(_leg);
      if (i === 0) _hip.copy(_bp);
      write(idx[LOWER[i]], _m.compose(_bp, _bq, _one).premultiply(root));
    }
    // Pecho: erguido hacia la mira, inclinado al correr; tambaleo si está aturdido
    const stun = e.stunT > 0 ? 1 : 0, lean = C.lean * Math.max(0, e.gaitK - 1) * (1 - e.aimK);
    _e.set(e.aimPitch * 0.75 * e.aimK - lean - stun * 0.45, Math.sin(e.gait * Math.PI * 2) * 0.06 * Math.min(1, e.gaitK) * (1 - e.aimK) + stun * Math.sin(now * 9) * 0.2, stun * Math.sin(now * 7) * 0.15, 'YXZ');
    _cq.setFromEuler(_e);
    _cp.copy(chestRel).applyQuaternion(_cq).add(_hip);
    write(1, _m.compose(_cp, _cq, _one).premultiply(root));
    _p.copy(headRel).applyQuaternion(_cq).add(_cp);
    _e.set(e.aimPitch * 0.9 - stun * 0.4, 0, 0, 'YXZ');
    write(2, _m.compose(_p, _q.setFromEuler(_e), _one).premultiply(root));
    const f = Math.max(0, Math.min(1, e.aimK)) * (AIM_STEPS - 1), a = Math.min(AIM_STEPS - 2, Math.floor(f)), t = f - a, P0 = arms[a], P1 = arms[a + 1];
    const kick = e.kickT > 0 ? e.kickT / C.kickTime : 0;
    for (const s of upper) {
      _p.copy(P0.pos[s]).lerp(P1.pos[s], t); _q3.copy(P0.rot[s]).slerp(P1.rot[s], t);
      _p.z += kick * C.kick * (s === 'gun' ? 1 : 0.6);
      _p.applyQuaternion(_cq).add(_cp); _q3.premultiply(_cq);
      write(idx[s], _m.compose(_p, _q3, _one).premultiply(root));
    }
  }

  return { pose, rest, segments: SEGMENTS };
}

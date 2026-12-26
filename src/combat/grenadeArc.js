// Trayectoria de la granada mientras se mantiene LB: puntos del recorrido y, en el suelo, el lugar de la
// explosión con su alcance. Dueño: gameplay-programmer. Cifras: config.grenades.preview.
//
// No calcula nada del vuelo: projectiles.js le pasa los pasos de la MISMA simulación que mueve la granada real.

import * as THREE from 'three';

export function createGrenadeArc(scene, G) {
  const V = G.preview;
  const mat = (opacity, depthTest) => new THREE.MeshBasicMaterial({ color: V.color, transparent: true, opacity, depthTest, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const root = new THREE.Group();
  root.name = 'grenadeArc';
  root.visible = false;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), mat(0.9, true), V.maxDots);
  dots.frustumCulled = false;
  const flat = (geo) => { geo.rotateX(-Math.PI / 2); return geo; };
  const ring = new THREE.Mesh(flat(new THREE.RingGeometry(G.radius - V.ringWidth, G.radius, 48)), mat(0.55, true));
  // Borde con altura: en tercera persona el suelo se ve casi de canto y un círculo plano no se lee de lejos.
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(G.radius, G.radius, V.wall, 48, 1, true).translate(0, V.wall / 2, 0), mat(0.28, true));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), mat(0.95, false));
  ball.renderOrder = 5;
  // El centro se ve también detrás de una cobertura: es lo que hay que poder leer siempre.
  const spot = new THREE.Mesh(flat(new THREE.RingGeometry(V.spot * 0.55, V.spot, 24)), mat(0.95, false));
  spot.renderOrder = 5;
  root.add(dots, ring, wall, spot, ball);
  scene.add(root);

  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _prev = new THREE.Vector3();
  let walked = 0, next = 0, n = 0, eye = null;

  /** Tamaño según la distancia a la cámara, para que no desaparezcan de lejos. */
  const sizeAt = (p) => Math.min(V.dotMax, Math.max(V.dotMin, p.distanceTo(eye) * V.dotPerMeter));
  function dot(p) {
    if (n >= V.maxDots) return;
    const s = sizeAt(p);
    dots.setMatrixAt(n++, _m.makeScale(s, s, s).setPosition(p));
  }

  return {
    root,
    begin(start, cameraPos) { walked = 0; next = V.skip; n = 0; eye = cameraPos; _prev.copy(start); },
    /** Un paso más del vuelo; reparte los puntos cada `spacing` metros. */
    step(p) {
      const d = p.distanceTo(_prev);
      while (d > 0 && walked + d >= next) { dot(_p.lerpVectors(_prev, p, (next - walked) / d)); next += V.spacing; }
      walked += d;
      _prev.copy(p);
    },
    /** `end`: punto de la explosión; `floorY`: suelo que tiene debajo. */
    end(end, floorY) {
      dots.count = n;
      dots.instanceMatrix.needsUpdate = true;
      ring.position.set(end.x, floorY + 0.05, end.z);
      wall.position.copy(ring.position);
      ball.position.copy(end); ball.scale.setScalar(sizeAt(end) * 2);
      spot.position.set(end.x, floorY + 0.06, end.z);
      root.visible = true;
    },
    hide() { root.visible = false; },
  };
}

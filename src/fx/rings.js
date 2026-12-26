// Ondas de choque: anillos en el suelo que se expanden (InstancedMesh, pool fijo). Dueño: vfx-artist.
import * as THREE from 'three';

const N = 24;

export function createRings(scene) {
  const geo = new THREE.RingGeometry(0.78, 1, 40);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  const list = Array.from({ length: N }, () => ({ t: 0, life: 0, size: 1, pos: new THREE.Vector3(), color: new THREE.Color() }));
  const m = new THREE.Matrix4(), c = new THREE.Color();
  let head = 0;
  mesh.name = 'fx.rings';
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  for (let i = 0; i < N; i++) mesh.setColorAt(i, c);
  scene.add(mesh);
  return {
    spawn(pos, size, life, color) {
      const r = list[head];
      head = (head + 1) % N;
      r.pos.copy(pos); r.size = size; r.life = life; r.t = 0; r.color.copy(color);
    },
    update(dt) {
      let n = 0;
      for (const r of list) {
        if (r.life <= 0) continue;
        r.t += dt;
        const k = r.t / r.life;
        if (k >= 1) { r.life = 0; continue; }
        const s = r.size * (0.15 + 0.85 * Math.sqrt(k));
        m.makeScale(s, 1, s).setPosition(r.pos);
        mesh.setMatrixAt(n, m);
        mesh.setColorAt(n++, c.copy(r.color).multiplyScalar((1 - k) * 0.9));
      }
      mesh.count = n;
      mesh.visible = n > 0;
      if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
    },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); mesh.dispose(); },
  };
}

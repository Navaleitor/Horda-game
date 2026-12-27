// Lote de figuras articuladas por piezas rígidas: TODAS las piezas de un tipo en una sola geometría y una
// llamada de dibujo (más una para la luz y otra para la sombra), con hasta `cap` copias. Dueño: enemy-animator.
//
// Cada vértice lleva `aPart`; las matrices (copia × pieza) van en una textura de coma flotante que se rellena en la
// CPU cada fotograma y lee el sombreador de vértices (WebGL2, texelFetch). Sin esqueletos ni objetos por figura.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const HEAD = `
attribute float aPart;
uniform highp sampler2D uRig;
mat4 rigMatrix() {
  int x = int(aPart + 0.5) * 3;
  vec4 a = texelFetch(uRig, ivec2(x, gl_InstanceID), 0), b = texelFetch(uRig, ivec2(x + 1, gl_InstanceID), 0), c = texelFetch(uRig, ivec2(x + 2, gl_InstanceID), 0);
  return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
}`;

/** Material con las piezas movidas por la textura `tex`. */
function rigged(material, tex) {
  material.onBeforeCompile = (s) => {
    s.uniforms.uRig = { value: tex };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = mat3(rigMatrix()) * objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = (rigMatrix() * vec4(transformed, 1.0)).xyz;');
  };
  material.customProgramCacheKey = () => 'rigBatch';
  return material;
}

function mergeParts(list) {
  const geos = [];
  for (const [i, geo] of list) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(i), 1));
    if (g.attributes.uv) g.deleteAttribute('uv');
    geos.push(g);
  }
  const out = geos.length ? mergeGeometries(geos, false) : null;
  for (const g of geos) g.dispose();
  return out;
}

/**
 * @param {string} name
 * @param {{ geo, glow }[]} parts  una entrada por pieza, en el orden de setPart
 */
export function createRigBatch(name, parts, cap, group) {
  const width = parts.length * 3;
  const data = new Float32Array(width * cap * 4);
  const tex = new THREE.DataTexture(data, width, cap, THREE.RGBAFormat, THREE.FloatType);
  const meshes = [];
  const add = (geo, mat, shadow) => {
    if (!geo) { mat.dispose(); return null; }
    const im = new THREE.InstancedMesh(geo, rigged(mat, tex), cap);
    const id = new THREE.Matrix4();
    for (let i = 0; i < cap; i++) im.setMatrixAt(i, id);
    im.name = `enemy.${name}.${shadow ? 'body' : 'glow'}`;
    im.frustumCulled = false; im.count = 0; im.visible = false;
    im.castShadow = shadow; im.receiveShadow = shadow;
    if (shadow) im.customDepthMaterial = rigged(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), tex);
    group.add(im); meshes.push(im);
    return im;
  };
  const body = add(mergeParts(parts.map((p, i) => [i, p.geo])), new THREE.MeshStandardMaterial({ name: 'enemy.body', vertexColors: true, roughness: 0.55, metalness: 0.35 }), true);
  add(mergeParts(parts.map((p, i) => [i, p.glow]).filter((p) => p[1])), new THREE.MeshBasicMaterial({ name: 'enemy.glow', vertexColors: true, toneMapped: false }), false);
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < cap; i++) body.setColorAt(i, white);
  body.instanceColor.setUsage(THREE.DynamicDrawUsage);

  return {
    cap,
    /** Matriz de mundo de la pieza `part` en la copia `k`. */
    setPart(k, part, matrix) {
      const m = matrix.elements;
      let o = (k * width + part * 3) * 4;
      for (let r = 0; r < 3; r++) { data[o++] = m[r]; data[o++] = m[4 + r]; data[o++] = m[8 + r]; data[o++] = m[12 + r]; }
    },
    setColor(k, color) { body.setColorAt(k, color); },
    /** Dibuja las `n` primeras copias. */
    commit(n) {
      for (const m of meshes) { m.count = n; m.visible = n > 0; }
      if (n) { tex.needsUpdate = true; body.instanceColor.needsUpdate = true; }
    },
    dispose() { for (const m of meshes) { group.remove(m); m.geometry.dispose(); m.material.dispose(); if (m.customDepthMaterial) m.customDepthMaterial.dispose(); m.dispose(); } tex.dispose(); },
  };
}

import * as T from './vendor/three-0.183.2/three.module.min.js';

export function group(to, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  to.add(g);
  return g;
}

export const mat = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: .82, ...extra });

export function mesh(to, geometry, material, x, y, z, shadow = true) {
  const m = new T.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  to.add(m);
  return m;
}

const cube = new T.BoxGeometry();
export function box(to, material, x, y, z, w, h, d) {
  const m = mesh(to, cube, material, x, y, z);
  m.scale.set(w, h, d);
  return m;
}

export const round = (to, material, x, y, z, r, h, top = r) =>
  mesh(to, new T.CylinderGeometry(top, r, h, 16), material, x, y, z);

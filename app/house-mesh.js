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

// The UVs use metres in the part's coordinate system, so adjacent sections of
// a facade tile continuously instead of each receiving one stretched image.
export function skin(to, material, x, y, z, w, h, d, metres) {
  const geo = new T.BoxGeometry(w, h, d);
  const { position, normal, uv } = geo.attributes;
  for (let i = 0; i < uv.count; i++) {
    const vertical = Math.abs(normal.getY(i)) > .5;
    const side = Math.abs(normal.getX(i)) > .5;
    const u = side ? position.getZ(i) + z : position.getX(i) + x;
    const v = vertical ? -position.getZ(i) - z : position.getY(i) + y;
    uv.setXY(i, u / metres, v / metres);
  }
  return mesh(to, geo, material, x, y, z);
}

export function surface(to, material, x, y, z, w, d, metres, segments = [1, 1]) {
  const geo = new T.PlaneGeometry(w, d, ...segments);
  const { uv } = geo.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / metres, uv.getY(i) * d / metres);
  geo.rotateX(-Math.PI / 2);
  return mesh(to, geo, material, x, y, z);
}

export const round = (to, material, x, y, z, r, h, top = r) =>
  mesh(to, new T.CylinderGeometry(top, r, h, 24), material, x, y, z);

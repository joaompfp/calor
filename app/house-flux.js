import * as T from './vendor/three-0.183.2/three.module.min.js';
import { EL } from './house-geo.js?v=78c8d49654';
import { HOUSE } from './house-shell.js?v=78c8d49654';
import { fmt } from './shared.js?v=78c8d49654';

const { w, d, h, rise } = HOUSE;
const UP = new T.Vector3(0, 1, 0);
// One anchor per component. Both views share the same thermal balance; the
// cut removes walls for visibility, not from the calculation.
const FLOWS = [
  ['roof', 'Telhado', [-3.43, h + rise * .60, -d * .20], [0, 1, -.20]],
  ['walls', 'Paredes', [w / 2, .35, -1.43], [1, .38, 0]],
  ['win', 'Janelas', [0, 1.58, -d / 2], [0, .40, -1]],
  ['floor', 'Chão', [1.83, -.16, d / 2], [0, -.86, .65]],
  ['air', 'Renovação de ar', [.08, 1.10, d / 2], [.10, .26, 1]],
  ['tb', 'Pontes térmicas', [-w / 2, .06, d / 2], [-.66, .08, .80]],
];

export function makeFlux(layer, legend) {
  const root = new T.Group();
  const stemGeometry = new T.CylinderGeometry(1, 1, 1, 10);
  const tipGeometry = new T.ConeGeometry(1, 1, 14);
  const rows = FLOWS.map(([key, name, start, direction]) => {
    const num = EL[key].num;
    const axis = new T.Vector3(...direction).normalize();
    const anchor = new T.Vector3(...start);
    const labelPoint = new T.Vector3();
    const arrow = new T.Group();
    // Annotate the section even when the corresponding surface is cut away.
    const material = new T.MeshBasicMaterial({ depthTest: false, depthWrite: false, toneMapped: false });
    const stem = new T.Mesh(stemGeometry, material);
    const tip = new T.Mesh(tipGeometry, material);
    stem.renderOrder = tip.renderOrder = 10;
    arrow.add(stem, tip);
    root.add(arrow);
    const badge = document.createElement('span');
    badge.className = 'flux-badge';
    badge.textContent = num;
    layer.append(badge);
    const line = document.createElement('li');
    legend.append(line);
    return { key, name, num, axis, anchor, labelPoint, arrow, material, stem, tip, badge, line };
  });

  function update({ mode, losses }) {
    const maximum = Math.max(1, ...rows.map(({ key }) => Math.abs(losses[key])));
    for (const row of rows) {
      const { key, name, num, axis, anchor, arrow, material, stem, tip, badge, line } = row;
      const watts = mode === 'none' ? 0 : losses[key];
      const inward = mode === 'cool' && watts > 0;
      const fraction = Math.sqrt(Math.abs(watts) / maximum);
      const length = .65 + 1.18 * fraction, radius = .056 + .066 * fraction;
      const tipLength = .25 + .19 * fraction, shaft = length - tipLength * .88;
      const direction = inward ? 'in' : 'out';
      arrow.visible = Math.abs(watts) >= .5;
      line.hidden = badge.hidden = !arrow.visible;
      const outside = arrow.position.copy(anchor);
      if (inward) outside.addScaledVector(axis, length);
      arrow.quaternion.setFromUnitVectors(UP, axis.clone().multiplyScalar(inward ? -1 : 1));
      material.color.setHex(inward || mode === 'heat' ? 0xa72f21 : 0x176576);
      stem.scale.set(radius, shaft, radius);
      stem.position.y = shaft / 2;
      tip.scale.set(radius * 2.15, tipLength, radius * 2.15);
      tip.position.y = length - tipLength / 2;
      row.labelPoint.copy(anchor).addScaledVector(axis, length + .26);
      badge.dataset.flow = line.dataset.flow = key;
      badge.dataset.direction = line.dataset.direction = direction;
      line.textContent = `${num} · ${name}: ${fmt(Math.abs(watts), 0)} W ${inward ? 'entram' : 'saem'}`;
    }
    legend.dataset.empty = String(rows.every(({ line }) => line.hidden));
  }

  const points = () => rows.filter(({ arrow }) => arrow.visible).map(({ labelPoint }) => labelPoint);
  function positionBadges(camera, width, height) {
    root.updateWorldMatrix(true, false);
    for (const { badge, labelPoint } of rows) {
      if (badge.hidden) continue;
      const point = labelPoint.clone().applyMatrix4(root.matrixWorld).project(camera);
      badge.style.left = `${(1 + point.x) * width / 2}px`;
      badge.style.top = `${(1 - point.y) * height / 2}px`;
    }
  }

  return { root, update, points, positionBadges };
}

import * as T from './vendor/three-0.183.2/three.module.min.js';
import { EL } from './house-geo.js?v=21bb07ae4e';
import { placeMarker } from './house-render.js?v=21bb07ae4e';
import { fmt } from './shared.js?v=21bb07ae4e';

const UP = new T.Vector3(0, 1, 0);
// The section removes surfaces for visibility; the anchors follow the displaced layers.
const FLOWS = [
  ['roof', 'Telhado', [-.12, 1, -.16]],
  ['walls', 'Paredes', [1, .34, -.18]],
  ['win', 'Janelas', [0, .56, -1]],
  ['floor', 'Chão', [.16, -.89, .55]],
  ['air', 'Renovação de ar', [.12, .28, 1]],
  ['tb', 'Pontes térmicas', [-.75, .06, .78]],
];

export function makeFlux(layer, legend) {
  const root = new T.Group();
  const stemGeometry = new T.CylinderGeometry(1, 1, 1, 10);
  const tipGeometry = new T.ConeGeometry(1, 1, 14);
  const rows = FLOWS.map(([key, name, direction]) => {
    const num = EL[key].num;
    const axis = new T.Vector3();
    const anchor = new T.Vector3();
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
    return { key, name, num, direction, axis, anchor, labelPoint, arrow, material, stem, tip, badge, line };
  });

  function update({ mode, losses },view,flowAnchor,flat) {
    for (const row of rows) {
      const { key, name, num, axis, anchor, arrow, material, stem, tip, badge, line } = row;
      const watts = mode === 'none' ? 0 : losses[key];
      const inward = mode === 'cool' && watts > 0;
      const amount = Math.abs(watts);
      // One scale across settings: a smaller heat flow always gives a smaller arrow.
      const fraction = Math.sqrt(amount / (amount + 1000));
      const length = .42 + 1.62 * fraction, radius = .035 + .088 * fraction;
      const tipLength = .17 + .31 * fraction, shaft = length - tipLength * .88;
      const direction = inward ? 'in' : 'out';
      const start = flowAnchor(key,view);
      arrow.visible = Boolean(start) && amount >= .5;
      line.hidden = badge.hidden = !arrow.visible;
      if (!arrow.visible) continue;
      const out = flat && key === 'walls' ? [.28,.20,1] : row.direction;
      axis.set(...out).normalize();
      anchor.set(...start);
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
      placeMarker(badge,labelPoint.clone().applyMatrix4(root.matrixWorld),camera,width,height);
    }
  }

  return { root, update, points, positionBadges };
}

import { APARTMENT_PLANS, REFERENCE_PLAN, planName } from '../apartment-plan.js?v=60cc570ef9';
import { drawPlan } from '../plan-picker.js?v=60cc570ef9';
import { fmt } from '../shared.js?v=60cc570ef9';

const sideOnDrawing = { back: 'top', front: 'bottom', left: 'left', right: 'right' };
const svgNS = 'http://www.w3.org/2000/svg';

export function fillExamplePicker(picker) {
  for (const plan of APARTMENT_PLANS) {
    picker.add(new Option(`${planName(plan)} · ${fmt(plan.area)} m²`, plan.id));
  }
  picker.value = REFERENCE_PLAN.id;
}

// Draw the same catalogue the 3D page uses. No third-party or personal scans.
export async function makeExample(id) {
  const plan = APARTMENT_PLANS.find(p => p.id === id);
  if (!plan) throw new Error('Escolhe um exemplo da lista.');
  const svg = document.createElementNS(svgNS, 'svg');
  drawPlan(svg, plan, true);
  const { x, y, width: w, height: h } = svg.viewBox.baseVal;
  const pp = 1280 / Math.max(w, h);
  const width = Math.round(pp * w), height = Math.round(pp * h);
  svg.setAttribute('width', width);
  svg.setAttribute('height', height);
  const source = new XMLSerializer().serializeToString(svg);
  const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml;charset=utf-8' }));
  let bitmap;
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    bitmap = await createImageBitmap(image);
  } finally {
    URL.revokeObjectURL(url);
  }
  const scale = Math.min(width / w, height / h);
  const originX = (width - w * scale) / 2 - x * scale;
  const originY = (height - h * scale) / 2 - y * scale;
  const bounds = [originX, originY, originX + plan.size[0] * scale, originY + plan.size[1] * scale].map(Math.round);
  return { bitmap, plan, bounds, sides: plan.faces.map(side => sideOnDrawing[side]) };
}

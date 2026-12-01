import { compute, DEFAULTS } from '../model.js?v=60cc570ef9';
import { DEVICE_NAMES, autoDec, fmt } from '../shared.js?v=60cc570ef9';

// The drawing supplies area and façade length; the owner confirms the rest.
export function estimatedGlazing(area, facadeArea) {
  return Math.min(facadeArea, DEFAULTS.winFrac * area);
}

const boundaryOptions = { flat: 'Apartamento por cima', roof: 'Cobertura exposta' };
const label = (tag, text, className = '') => {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
};

export function drawEstimate(root, settings, facadeLength, mode, above, equipment) {
  const { area, height, winM2: winArea } = settings;
  const facadeArea = facadeLength * height;
  const cases = above === 'unknown' ? Object.keys(boundaryOptions) : [above];
  const summer = mode === 'cool';
  const unit = summer ? 'kWh a retirar/dia' : 'kWh de calor/dia';
  const rows = cases.map(key => {
    const geometry = { wallArea: facadeArea - winArea, winArea, roofArea: key === 'roof' ? area : 0,
      groundArea: 0, V: area * height };
    const r = compute(settings, { geometry, mode });
    const section = document.createElement('section');
    Object.assign(section.dataset, { exposure: key, kw: r.qNet / 1000, kwh: r.eDay });
    const range = document.createElement('dl');
    const ids = new Set([summer ? 'ac' : 'el', 'hp', equipment]);
    for (const id of ids) {
      const cost = r.costs.find(c => c.id === id);
      if (!cost) continue;
      const value = document.createElement('dd');
      Object.assign(value.dataset, { equipment: id, euros: cost.eurMonth });
      value.append(label('b', fmt(cost.eurMonth)), ' €/30 dias');
      range.append(label('dt', DEVICE_NAMES[id]), value);
    }
    section.append(label('h3', boundaryOptions[key]),
      label('p', `${fmt(r.qNet / 1000, 2)} kW em contínuo · ${fmt(r.eDay, 1)} ${unit}`), range);
    return section;
  });
  root.replaceChildren(...rows, label('p', `${fmt(settings.tIn, autoDec(settings.tIn))} °C dentro · ${fmt(settings.tOut, autoDec(settings.tOut))} °C fora · ${fmt(settings.heatHrs, autoDec(settings.heatHrs))} h/dia`, 'import-muted'));
}

// Estado, formato e endereco partilhados pelas tres paginas.
// A calculadora, o metodo e o investimento leem a mesma query string.

import { COOL_SOURCES, DEFAULTS, DWELLINGS, SOURCE_DEFS } from './model.js?v=f1f842838b';

import { planDefaults, planFor, planName } from './apartment-plan.js?v=f1f842838b';

export const $ = (s, root = document) => root.querySelector(s);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const fmt = (v, d = 0) =>
  new Intl.NumberFormat('pt-PT', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: true })
    .format(v)
    .replace(/\u202F/g, '\u00A0');

export const autoDec = (v) => {
  const a = Math.abs(v);
  if (Number.isInteger(a)) return 0;
  if (Math.abs(a * 10 - Math.round(a * 10)) < 1e-9) return 1;
  return 2;
};

export const DEVICE_NAMES = {
  el: 'Radiador eléctrico', hp: 'Bomba de calor', wood: 'Recuperador de lenha', pellet: 'Salamandra a pellets',
  gas: 'Caldeira a gás', but: 'Aquecedor a butano', fire: 'Lareira aberta',
  ac: 'Ar condicionado split', old: 'Ar condicionado de janela',
};

export const WORDS = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'];
export const word = (n) => (n <= 10 ? WORDS[n] : String(n));

export function hoursPhrase(h) {
  const total = Math.round(h * 60) / 60;
  let days = Math.floor(total / 24);
  let hours = Math.round(total - days * 24);
  if (hours === 24) { days += 1; hours = 0; }
  if (days === 0) return `${word(hours)} ${hours === 1 ? 'hora' : 'horas'}`;
  if (hours === 0) return `${word(days)} ${days === 1 ? 'dia' : 'dias'}`;
  return `${word(days)} ${days === 1 ? 'dia' : 'dias'} e ${word(hours)} ${hours === 1 ? 'hora' : 'horas'}`;
}

const PRICE_FIELDS = {
  el: ['pel', 0.01, 1], gas: ['pgas', 0.01, 1], wood: ['pwood', 0.01, 2],
  pellet: ['ppel', 0.01, 2], butane: ['pbut', 5, 150],
};

export function limitPrice(key, value) {
  const [, min, max] = PRICE_FIELDS[key];
  return clamp(value, min, max);
}

const num = (params, k, def) => {
  const v = parseFloat(String(params.get(k) ?? '').replace(',', '.'));
  return Number.isFinite(v) ? v : def;
};

export function parseState(search) {
  const params = new URLSearchParams(search ?? location.search);
  const dwelling = params.get('tipo') === 'house' ? 'house' : 'flat';
  const starting = dwelling === 'house' ? DEFAULTS : planDefaults(planFor(params.get('planta')));
  const state = {
    ...DEFAULTS, ...starting, dwelling,
    area: clamp(num(params, 'a', starting.area), 20, 200),
    winM2: clamp(num(params, 'aw', starting.winM2), 1, 60),
    tIn: clamp(num(params, 'ti', DEFAULTS.tIn), 10, 30),
    tOut: clamp(num(params, 'to', DEFAULTS.tOut), -10, 42),
    ach: clamp(num(params, 'ach', DEFAULTS.ach), 0, 3),
    tbShare: clamp(num(params, 'tb', DEFAULTS.tbShare), 0, 0.25),
    hdd18: clamp(num(params, 'hdd', DEFAULTS.hdd18), 400, 3000),
    occupants: clamp(num(params, 'occ', starting.occupants), 0, 6),
    heatHrs: clamp(num(params, 'h', DEFAULTS.heatHrs), 2, 24),
    uWall: clamp(num(params, 'uw', DEFAULTS.uWall), 0.1, 6),
    uRoof: clamp(num(params, 'ur', DEFAULTS.uRoof), 0.1, 6),
    uFloor: clamp(num(params, 'uf', DEFAULTS.uFloor), 0.1, 6),
    uWin: clamp(num(params, 'uwin', DEFAULTS.uWin), 0.5, 6),
    cop: clamp(num(params, 'cop', DEFAULTS.cop), 1.5, 7),
    shade: clamp(num(params, 'sh', DEFAULTS.shade), 0.15, 1),
    eer: clamp(num(params, 'eer', DEFAULTS.eer), 1.2, 6),
    eerHp: clamp(num(params, 'eerhp', DEFAULTS.eerHp), 1.2, 6),
    eerOld: clamp(num(params, 'eerold', DEFAULTS.eerOld), 1.2, 6),
    effGas: clamp(num(params, 'eg', DEFAULTS.effGas), 0.5, 1),
    effWood: clamp(num(params, 'ew', DEFAULTS.effWood), 0.3, 0.95),
    effPellet: clamp(num(params, 'ep', DEFAULTS.effPellet), 0.4, 0.98),
    effBut: clamp(num(params, 'eb', DEFAULTS.effBut), 0.4, 0.98),
    effFire: clamp(num(params, 'ef', DEFAULTS.effFire), 0.02, 0.4),
    prices: Object.fromEntries(Object.entries(PRICE_FIELDS).map(([key, [param]]) =>
      [key, limitPrice(key, num(params, param, DEFAULTS.prices[key]))])),
  };
  const sys = params.get('sys') || 'el';
  return { state, sys };
}

export function queryFor(state, sys) {
  const p = new URLSearchParams();
  p.set('tipo', state.dwelling);
  if (state.dwelling === 'flat') p.set('planta',planFor(state.plan).id);
  p.set('a', state.area);
  p.set('aw', state.winM2);
  p.set('ti', state.tIn);
  p.set('to', state.tOut);
  p.set('h', state.heatHrs);
  p.set('uw', state.uWall);
  p.set('ur', state.uRoof);
  p.set('uf', state.uFloor);
  p.set('uwin', state.uWin);
  p.set('ach', state.ach);
  p.set('tb', state.tbShare);
  p.set('hdd', state.hdd18);
  p.set('occ', state.occupants);
  p.set('cop', state.cop);
  p.set('sh', state.shade);
  p.set('eer', state.eer);
  p.set('eerhp', state.eerHp);
  p.set('eerold', state.eerOld);
  p.set('eg', state.effGas);
  p.set('ew', state.effWood);
  p.set('ep', state.effPellet);
  p.set('eb', state.effBut);
  p.set('ef', state.effFire);
  for (const [key, [param]] of Object.entries(PRICE_FIELDS)) p.set(param, state.prices[key]);
  p.set('sys', sys);
  return p.toString();
}

// Diferencas face ao caso de partida, em texto curto. Vazio se for o caso base.
export function changesFromBase(s) {
  const d = [];
  if (s.dwelling !== DEFAULTS.dwelling) d.push(DWELLINGS[s.dwelling]);
  else if (s.plan !== DEFAULTS.plan) d.push(planName(planFor(s.plan)));
  if (Math.abs(s.area - DEFAULTS.area) > 1e-9) d.push(`${fmt(s.area, 0)} m²`);
  if (Math.abs(s.tIn - DEFAULTS.tIn) > 1e-9) d.push(`${fmt(s.tIn, autoDec(s.tIn))} °C dentro`);
  if (Math.abs(s.tOut - DEFAULTS.tOut) > 1e-9) d.push(`${fmt(s.tOut, autoDec(s.tOut))} °C na rua`);
  if (Math.abs(s.heatHrs - DEFAULTS.heatHrs) > 1e-9) d.push(`${fmt(s.heatHrs, 0)} h por dia`);
  if (Math.abs(s.occupants - DEFAULTS.occupants) > 1e-9) d.push(`${fmt(s.occupants, autoDec(s.occupants))} ocupantes`);
  if (Math.abs(s.winM2 - DEFAULTS.winM2) > 1e-9) d.push(`${fmt(s.winM2, 1)} m² de janelas`);
  const env = s.uWall !== DEFAULTS.uWall || s.uRoof !== DEFAULTS.uRoof
    || s.uFloor !== DEFAULTS.uFloor || s.uWin !== DEFAULTS.uWin || s.ach !== DEFAULTS.ach
    || s.tbShare !== DEFAULTS.tbShare;
  if (env) d.push('outra envolvente');
  if (Math.abs(s.cop - DEFAULTS.cop) > 1e-9) d.push(`COP ${fmt(s.cop, 1)}`);
  if (Math.abs(s.shade - DEFAULTS.shade) > 1e-9) d.push(`sol a ${fmt(s.shade * 100, 0)}%`);
  const eers = ['eer', 'eerHp', 'eerOld'].filter((k) => Math.abs(s[k] - DEFAULTS[k]) > 1e-9);
  if (eers.length) d.push('outras máquinas');
  const effs = ['effGas', 'effWood', 'effPellet', 'effBut', 'effFire']
    .filter((k) => Math.abs(s[k] - DEFAULTS[k]) > 1e-9);
  if (effs.length) d.push('outros rendimentos');
  const pr = ['el', 'gas', 'wood', 'pellet', 'butane'].filter(
    (k) => Math.abs(s.prices[k] - DEFAULTS.prices[k]) > 1e-9,
  );
  if (pr.length) d.push('preços editados');
  return d;
}

// Escreve os valores de um mapa em todos os elementos com data-v="chave".
export function bind(host, values) {
  const root = host || document;
  root.querySelectorAll('[data-v]').forEach((el) => {
    const k = el.dataset.v;
    if (k in values) el.textContent = values[k];
  });
}

// Caixa que avisa quando a pagina segue uma casa diferente da de partida.
export function drawConfig(host, s, sys) {
  if (!host) return;
  const diff = changesFromBase(s);
  const sources = s.tOut - s.tIn > 0.05 ? COOL_SOURCES : SOURCE_DEFS;
  const selected = sources.find(({ id }) => id === sys);
  if (selected && sys !== 'el') diff.push(selected.name);
  host.hidden = diff.length === 0;
  if (!diff.length) return;
  const txt = host.querySelector('[data-cfg]');
  if (txt) txt.textContent = diff.join(' · ');
  const link = host.querySelector('a');
  if (link) link.href = `/calor/?${queryFor(s, sys)}`;
}

// Mantem a configuracao nos links entre as tres paginas.
export function carryLinks(state, sys, root) {
  (root || document).querySelectorAll('a[data-carry]').forEach((a) => {
    const base = a.getAttribute('href').split('?')[0];
    a.href = `${base}?${queryFor(state, sys)}`;
  });
}

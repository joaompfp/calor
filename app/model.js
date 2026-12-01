// Modelo de perdas e custo de aquecimento.
// Porta fiel de calc.py. Todos os numeros da app saem daqui.
// Conforto: ISO 7730 (20 a 24 C). Ganhos e inercia: ISO 13790.
//
// Casa de partida: T3 de 80 m2 uteis num apartamento de piso intermedio,
// construcao anterior a 1990, 2,5 ocupantes. Ver /calor/metodo/.

import { faceLength, planDefaults, planFor, REFERENCE_PLAN } from './apartment-plan.js?v=24fbd3c5ef';

export const ISO = { low: 20, high: 24, sLow: 23, sHigh: 26 };

// Arrefecimento. O sol pesa mais do que o ar: em Lisboa, a media das maximas
// de Agosto e 28,8 C, mas um plano vertical recebe 3,0 kWh/m2 por dia.
export const COOL = {
  tOutRef: 28.8,   // C, media das maximas de Agosto, Lisboa, IPMA 1991-2020
  solDay: 3.0,     // kWh/m2 por dia num plano vertical, media de 4 orientacoes
                   // e de Junho a Setembro, PVGIS (JRC)
  shgc: 0.85,      // fraccao da radiacao que atravessa vidro simples
  solRoof: 8.0,    // K de excesso sol-ar no telhado, media do dia
  days: 120,       // 1 de Junho a 30 de Setembro
  peakSol: 3.5,    // pico solar face a media das 24 h
  peakRoof: 1.5,   // pico do excesso sol-ar face a media do dia
};

export const DWELLINGS = Object.freeze({
  flat: 'Apartamento (piso intermédio)', house: 'Moradia isolada',
});

export const DEFAULTS = {
  dwelling: 'flat',
  ...planDefaults(REFERENCE_PLAN),
  floors: 1,         // pisos aquecidos
  height: 2.6,       // m, pe direito
  winFrac: 0.15,     // fraccao da area em vaos (so usada se winM2 faltar)
  tIn: 20,           // C
  tOut: 12.3,        // C, normal de referencia do IPMA (1991-2020)
  tGround: 14,       // C
  uWall: 1.5, uRoof: 2.0, uFloor: 1.0, uWin: 5.0,  // W/m2K
  ach: 0.7,          // renovacoes por hora
  achMech: 0,        // renovacoes/hora mecanicas (VMC)
  hrs: 0,            // eficiencia de recuperacao de calor da VMC
  tbShare: 0.10,     // pontes termicas, fraccao da transmissao
  occW: 72,          // W sensiveis por pessoa
  occHours: 15,      // h/dia em casa
  applWh: 2.5,       // kWh/dia de aparelhos e luz
  applToHeat: 0.75,
  cop: 3.5,
  effGas: 0.92, effWood: 0.70, effPellet: 0.85, effBut: 0.85, effFire: 0.15,
  hdd18: 1330,       // graus-dia base 18, perfil tipo Porto
  days: 212,         // dias de epoca
  heatHrs: 24,       // h/dia com o aquecimento ligado
  setback: 17,       // C, temperatura apos desligar
  cmSpec: 260,       // kJ/m2K, construcao pesada
  tau0: 15,          // h, ISO 13790
  a0: 1,
  prices: { el: 0.2105, gas: 0.09, wood: 0.20, pellet: 0.35, butane: 39.0 },
  eWood: 4.0, ePellet: 4.8, eButane: 13 * 13.7,
  // Arrefecimento
  shade: 1.0,        // fraccao do sol que entra pelos vaos, 1 = sem proteccao
  shgc: 0.85,        // fraccao da radiacao que atravessa o vidro
  eer: 3.0,          // kWh de frio por kWh electrico, ar condicionado comum
  eerHp: 3.5,        // bomba de calor reversivel
  eerOld: 2.2,       // unidade antiga
};

// Valores medidos no parque portugues. Nao entram no calculo: servem de
// termo de comparacao na pagina e sao citados no metodo.
export const LIT = {
  realKwhM2Low: 13,      // ICESD 2020 / ODYSSEE 2023
  realKwhM2High: 23,
  realKwhDwelling: 1430, // kWh/ano de energia final para aquecimento, ICESD 2020
  tempBedroom: 14.9,     // C, Magalhaes, Leal & Horta 2016 (141 alojamentos)
  tempLiving: 16.6,
  gap: 0.95,             // consumo real = 5% da necessidade teorica, Magalhaes & Leal 2014
  cold2023: 20.8,        // % sem capacidade de aquecer a casa, Eurostat
  cold2024: 15.7,
  acShare: 16.6,         // % dos alojamentos com ar condicionado, INE Censos 2021
};

export const PRESETS = {
  hoje:  { uWall: 1.5, uRoof: 2.0, uFloor: 1.0, uWin: 5.0, ach: 0.7 },
  meio:  { uWall: 1.5, uRoof: 0.25, uFloor: 1.0, uWin: 2.8, ach: 0.6 },
  reab:  { uWall: 0.5, uRoof: 0.25, uFloor: 0.5, uWin: 2.2, ach: 0.5 },
};

// Arquetipos do parque portugues: a casa e o aquecimento que lhe costuma
// corresponder. Todos avaliados a 20 C dentro e 12,3 C na rua.
const smallFlat = planFor('t2-passante');
export const TYPES = [
  {
    id: 't2', sys: 'el', name: 'T2 antigo',
    desc: `Apartamento passante de ${smallFlat.area} m², ${smallFlat.occupants} ocupantes, vidro simples`,
    s: planDefaults(smallFlat),
  },
  {
    id: 't3', sys: 'el', name: 'Apartamento T3 antigo',
    desc: '80 m², piso intermédio, 2,5 ocupantes, vidro simples',
    s: {},
  },
  {
    id: 't3gas', sys: 'gas', name: 'T3 com gás e vidro duplo',
    desc: '80 m², caldeira de condensação com radiadores, vidro duplo',
    s: { uWin: 2.8, ach: 0.6 },
  },
  {
    id: 't3wood', sys: 'wood', name: 'T3 com recuperador',
    desc: '80 m², recuperador de lenha, vidro simples',
    s: {},
  },
  {
    id: 't4', sys: 'el', name: 'Moradia T4 antiga',
    desc: '110 m², isolada, 4 ocupantes, vidro simples',
    s: { dwelling: 'house', area: 110, occupants: 4, winM2: 16.5 },
  },
  {
    id: 't3novo', sys: 'hp', name: 'T3 posterior a 2006',
    desc: '80 m², isolamento regulamentar, vidro duplo, bomba de calor',
    s: { uWall: 0.7, uRoof: 0.5, uFloor: 0.6, uWin: 2.8, ach: 0.5 },
  },
];

export const SOURCE_DEFS = [
  { id: 'hp',     name: 'Bomba de calor',   short: 'Bomba de calor' },
  { id: 'wood',   name: 'Lenha',            short: 'Lenha' },
  { id: 'pellet', name: 'Pellets',          short: 'Pellets' },
  { id: 'gas',    name: 'Gás natural',      short: 'Gás' },
  { id: 'el',     name: 'Electricidade',    short: 'Radiador' },
  { id: 'but',    name: 'Botija de butano', short: 'Butano' },
  { id: 'fire',   name: 'Lareira aberta',   short: 'Lareira' },
];

export function sources(s) {
  const p = s.prices;
  const eff = { hp: s.cop, wood: s.effWood, pellet: s.effPellet, gas: s.effGas, el: 1.0, but: s.effBut, fire: s.effFire };
  const price = {
    hp: p.el, wood: p.wood / s.eWood, pellet: p.pellet / s.ePellet,
    gas: p.gas, el: p.el, but: p.butane / s.eButane, fire: p.wood / s.eWood,
  };
  return SOURCE_DEFS.map((d) => ({ ...d, eff: eff[d.id], price: price[d.id] }));
}

// No Verao so ha uma energia a comprar: electricidade. Muda a maquina.
export const COOL_SOURCES = [
  { id: 'ac',  name: 'Ar condicionado', short: 'Ar condicionado' },
  { id: 'hp',  name: 'Bomba de calor',  short: 'Bomba de calor' },
  { id: 'old', name: 'A/C antigo',      short: 'A/C antigo' },
];

export function coolSources(s) {
  const eff = { ac: s.eer, hp: s.eerHp, old: s.eerOld };
  return COOL_SOURCES.map((d) => ({ ...d, eff: eff[d.id], price: s.prices.el }));
}

// Energia de um dia com o sistema ligado `hours` horas.
// Devolve [energia kWh, temperatura media, temperatura minima].
function dayEnergy(s, qGross, gains, hours) {
  if (s.tIn <= s.tOut) return [0, s.tIn, s.tIn];
  const UA = qGross / (s.tIn - s.tOut) / 1000;   // kW/K
  if (UA <= 0) return [0, s.tIn, s.tIn];
  const Cm = (s.cmSpec * 1000 * s.area) / 3.6e6; // kWh/K
  const tau = Cm / UA;
  if (hours >= 24) {
    return [Math.max(0, ((qGross - gains) * 24) / 1000), s.tIn, s.tIn];
  }
  const L = 24 - hours;
  const decay = Math.exp(-L / tau);
  const tMin = s.tOut + (s.tIn - s.tOut) * decay;
  const avgOff = s.tOut + (s.tIn - s.tOut) * (tau / L) * (1 - decay);
  const tAvg = (avgOff * L + s.tIn * hours) / 24;
  const e = (UA * (tAvg - s.tOut) * 24) - (gains / 1000) * 24;
  return [Math.max(0, e), tAvg, tMin];
}

// Geometry supplies opaque wall, glazing, roof and ground areas (m²) and V (m³).
// By default, use the catalogue and infer the mode as on the main calculator.
// A measured plan provides its envelope and can select a season explicitly.
export function compute(s, {
  geometry = dwellingGeometry(s),
  mode = s.tIn - s.tOut < -0.05 ? 'cool' : 'heat',
} = {}) {
  return mode === 'cool' ? computeCool(s, geometry) : computeHeat(s, geometry);
}

// A geometria e a mesma nas duas estacoes. No apartamento, as empenas
// e as lajes confinam com espacos vizinhos assumidos a temperatura igual.
export function dwellingGeometry(s) {
  const detached = s.dwelling === 'house';
  const floors = detached ? (s.floors || 1) : 1;
  const footprint = s.area / floors;
  const plan = planFor(s.plan);
  const [baseW,baseD] = detached ? [8,6.25] : plan.size;
  const w = Math.sqrt(footprint * baseW / baseD);
  const d = footprint / w;
  const perim = 2 * (w + d);
  const faces = detached ? ['front','back','left','right'] : plan.faces;
  const facadeLength = faces.reduce((sum,side) => sum + faceLength(side,w,d),0);
  const facadeArea = facadeLength * s.height * floors;
  const winArea = Math.min(facadeArea, s.winM2 ?? s.winFrac * s.area);
  const wallArea = facadeArea - winArea;
  const exposedSlab = detached ? footprint : 0;
  return { footprint, w, d, perim, faces, facadeLength, facadeArea, winArea, wallArea,
    roofArea: exposedSlab, groundArea: exposedSlab, V: s.area * s.height };
}

function computeHeat(s, geom) {
  const { winArea, wallArea, roofArea, groundArea, V } = geom;
  const area = s.area;

  const dT = s.tIn - s.tOut;
  const dTg = s.tIn - s.tGround;
  const heating = dT > 0;
  const achEff = s.ach + (s.achMech || 0) * (1 - (s.hrs || 0));

  // Perdas instantaneas [W]
  const l = {
    roof:  Math.max(0, roofArea * s.uRoof * dT),
    walls: Math.max(0, wallArea * s.uWall * dT),
    win:   Math.max(0, winArea * s.uWin * dT),
    floor: Math.max(0, groundArea * s.uFloor * dTg),
    air:   Math.max(0, 0.34 * achEff * V * dT),
  };
  const trans = l.roof + l.walls + l.win + l.floor;
  l.tb = heating ? s.tbShare * trans : 0;
  const qGross = heating ? trans + l.tb + l.air : 0;

  const gainsOcc = (s.occupants * s.occW * s.occHours) / 24;
  const gainsAppl = (s.applWh * s.applToHeat * 1000) / 24;
  const gains = gainsOcc + gainsAppl;
  const qNet = Math.max(0, qGross - gains);

  const hrs = Math.min(24, Math.max(0, s.heatHrs ?? 24));
  const [eDay, tAvg, tMin] = dayEnergy(s, qGross, gains, hrs);
  const eDayGross = hrs >= 24 ? (qGross * 24) / 1000 : eDay + (gains * 24) / 1000;
  // Potencia media a entregar durante as horas ligadas. Com 24 h e a de
  // regime continuo; com menos horas, inclui a reposicao da inercia.
  const qPeakW = hrs >= 24 ? qNet : (hrs > 0 ? (eDay * 1000) / hrs : qNet);
  const qPeak = qPeakW / 1000;

  // Inercia e constante de tempo
  const Cm = (s.cmSpec * 1000 * area) / 3.6e6; // kWh/K
  const UA = heating ? qGross / dT : 0;        // W/K
  const tau = UA > 0 ? Cm / (UA / 1000) : null; // h
  const aCoef = tau == null ? null : s.a0 + tau / s.tau0;
  const coastH = tau != null && s.tOut < s.setback
    ? tau * Math.log((s.tIn - s.tOut) / (s.setback - s.tOut))
    : null;

  // Epoca de aquecimento: graus-dia na temperatura media do dia
  const hdd = Math.max(0, s.hdd18 + (tAvg - 18) * s.days);
  const eSeasonGross = UA > 0 ? (UA / 1000) * hdd * 24 : 0;
  const eGains = (gains / 1000) * s.days * 24;
  const gamma = eSeasonGross > 0 ? eGains / eSeasonGross : 0;
  let eta = 0;
  if (aCoef != null && eSeasonGross > 0) {
    eta = Math.abs(gamma - 1) < 1e-9
      ? aCoef / (aCoef + 1)
      : (1 - Math.pow(gamma, aCoef)) / (1 - Math.pow(gamma, aCoef + 1));
  }
  const eSeason = Math.max(0, eSeasonGross - eta * eGains);
  const eSeasonM2 = area > 0 ? eSeason / area : 0;

  // Custos
  const costs = sources(s).map((src) => {
    const eurKwh = src.price / src.eff;
    return {
      ...src,
      eurKwh,
      eurDay: eDay * eurKwh,
      eurMonth: eDay * eurKwh * 30,
      eurSeason: (eSeason / src.eff) * src.price,
    };
  });

  // Quantidades fisicas
  const quantities = {
    woodKg: eDay / 0.70 / s.eWood,
    pelletKg: eDay / 0.85 / s.ePellet,
    fireKg: eDay / 0.15 / s.eWood,
    butaneDay: eDay / 0.85 / s.eButane,
    butaneEveryH: eDay > 0 ? 24 / (eDay / 0.85 / s.eButane) : null,
  };

  const equiv = {
    heaters: Math.ceil(qPeakW / 2000),   // aquecedores de 2 kW necessarios no periodo
    heaterH: eDay / 2,
    laundry: eDay / 0.9,
    km: (eDay / 18) * 100,
  };

  return {
    geom,
    dT, dTg, heating, mode: heating ? 'heat' : 'none', hrs,
    losses: l,
    qGross, gains, gainsOcc, gainsAppl, qNet, qPeak, qPeakW,
    eDay, eDayGross, tAvg, tMin,
    Cm, UA, tau, aCoef, coastH,
    hdd, eSeasonGross, eGains, gamma, eta, eSeason, eSeasonM2,
    costs, quantities, equiv,
  };
}

// Arrefecimento. O mesmo balanco, com o sinal trocado: o que entra e a carga.
//
//   Q_ac = H * (T_out - T_in) + sol + ganhos - Cg * (T_in - T_ground)
//
// H e a conductancia acoplada ao ar (envolvente, pontes e ventilacao); Cg a do
// chao para o solo. O chao e o unico elemento que ajuda: a 14 C, absorve calor
// da casa durante o Verao. O sol entra por dois caminhos: os vaos, que deixam
// passar 85% da radiacao, e o telhado, que a 50 C efectivos deixa de ser uma
// parede e passa a ser uma fonte.
function computeCool(s, geom) {
  const { winArea, wallArea, roofArea, groundArea, V } = geom;
  const area = s.area;

  const dOut = s.tOut - s.tIn;        // positivo: rua mais quente
  const dGround = s.tGround - s.tIn;  // negativo: solo mais frio
  const achEff = s.ach + (s.achMech || 0) * (1 - (s.hrs || 0));
  const shade = s.shade ?? 1;
  const shgc = s.shgc ?? COOL.shgc;

  // Conductancias [W/K]
  const cRoof = roofArea * s.uRoof;
  const cWall = wallArea * s.uWall;
  const cWin = winArea * s.uWin;
  const cGround = groundArea * s.uFloor;
  const cAir = 0.34 * achEff * V;
  const cTb = s.tbShare * (cRoof + cWall + cWin);
  const H = cRoof + cWall + cWin + cTb + cAir;
  const Cg = cGround;

  // Ganhos [W], medias do dia
  const solWin = (winArea * COOL.solDay * shgc * shade * 1000) / 24;
  const solRoof = cRoof * COOL.solRoof;
  const gainsOcc = (s.occupants * s.occW * s.occHours) / 24;
  const gainsAppl = (s.applWh * s.applToHeat * 1000) / 24;
  const gains = gainsOcc + gainsAppl;
  const S = solWin + solRoof + gains;

  const l = {
    roof: cRoof * dOut + solRoof,
    walls: cWall * dOut,
    win: cWin * dOut + solWin,
    floor: groundArea ? cGround * dGround : 0,
    air: cAir * dOut,
    tb: cTb * dOut,
    gains,                       // dentro de casa, sem seta
  };
  const inflow = l.roof + l.walls + l.win + l.air + l.tb + gains;
  const credit = -l.floor;
  const qGross = Math.max(0, inflow);
  const qNet = Math.max(0, inflow - credit);

  // Temperatura de equilibrio sem arrefecimento: onde a casa para sozinha.
  const tEq = (H * s.tOut + S + Cg * s.tGround) / (H + Cg);
  const Cm = (s.cmSpec * 1000 * area) / 3.6e6; // kWh/K
  const tau = Cm / ((H + Cg) / 1000);          // h

  const hrs = Math.min(24, Math.max(0, s.heatHrs ?? 24));
  let eDay, tAvg, tMax;
  if (hrs >= 24) {
    eDay = (qNet * 24) / 1000;
    tAvg = s.tIn;
    tMax = s.tIn;
  } else {
    const L = 24 - hrs;
    const decay = Math.exp(-L / tau);
    tMax = tEq - (tEq - s.tIn) * decay;
    const avgOff = tEq - (tEq - s.tIn) * (tau / L) * (1 - decay);
    tAvg = (avgOff * L + s.tIn * hrs) / 24;
    eDay = Math.max(0, ((H * (s.tOut - tAvg) + S - Cg * (tAvg - s.tGround)) * 24) / 1000);
  }

  // Pico: a hora pior, com o sol no maximo, para dimensionar o aparelho.
  const solPeak = solWin * COOL.peakSol;
  const roofPeak = solRoof * COOL.peakRoof;
  const qPeakW = Math.max(0, H * dOut + solPeak + roofPeak + gains - Cg * (s.tIn - s.tGround));
  const qPeak = qPeakW / 1000;

  const eSeason = eDay * COOL.days;
  const eSeasonM2 = area > 0 ? eSeason / area : 0;

  const costs = coolSources(s).map((src) => {
    const eurKwh = src.price / src.eff;
    return {
      ...src,
      eurKwh,
      eurDay: eDay * eurKwh,
      eurMonth: eDay * eurKwh * 30,
      eurSeason: (eSeason / src.eff) * src.price,
    };
  });

  return {
    geom,
    dT: s.tIn - s.tOut, dTg: s.tIn - s.tGround, heating: false, mode: 'cool', hrs,
    losses: l,
    qGross, gains, gainsOcc, gainsAppl, qNet, qPeak, qPeakW,
    eDay, eDayGross: (qGross * 24) / 1000, tAvg, tMax, tMin: s.tIn,
    Cm, UA: H, tau, aCoef: null, coastH: null,
    tEq, solWin, solRoof,
    hdd: 0, eSeasonGross: 0, eGains: 0, gamma: 0, eta: 0, eSeason, eSeasonM2,
    costs,
    quantities: { kwhEl: eDay / (s.eer || 3) },
    equiv: {
      heaters: Math.ceil(qPeakW / 2000),
      heaterH: qPeakW > 0 ? eDay / qPeak : 0,
      laundry: eDay / 0.9,
      km: (eDay / 18) * 100,
    },
  };
}

export function withPreset(s, key) {
  return { ...s, ...PRESETS[key] };
}

export function selectedCost(res, id) {
  return res.costs.find((c) => c.id === id) || res.costs[0];
}

export function presetKey(s) {
  for (const [k, p] of Object.entries(PRESETS)) {
    if (Math.abs(p.uWall - s.uWall) < 1e-9 && Math.abs(p.uRoof - s.uRoof) < 1e-9
      && Math.abs(p.uFloor - s.uFloor) < 1e-9 && Math.abs(p.uWin - s.uWin) < 1e-9
      && Math.abs(p.ach - s.ach) < 1e-9) return k;
  }
  return 'custom';
}

// Pagina de metodo. A estrutura e a prosa fixa estao no HTML; os numeros
// sao escritos aqui a partir do modelo e do estado da calculadora.

import { compute, flatLoss, COOL } from './model.js?v=53469ab929';
import { $, fmt, autoDec, parseState, drawConfig, carryLinks } from './shared.js?v=53469ab929';

const { state, sys } = parseState();
const r = compute(state);
const g = r.geom;
const cool = r.mode === 'cool';

// As seccoes 03 e 04 sao de Inverno; no Verao entra a seccao das equacoes C.
const show = (id, on) => { const el = document.getElementById(id); if (el) el.hidden = !on; };
show('sec-eq', !cool);
show('sec-season', !cool);
show('sec-cool', cool);
show('lim-sol', !cool);
show('lim-cool', cool);

const tIn = state.tIn;
const tOut = state.tOut;
const dT = r.dT;
const dTg = r.dTg;
const h = r.hrs;

const d1 = (v) => fmt(v, 1);
const d2 = (v) => fmt(v, 2);
const d3 = (v) => fmt(v, 3);
const d4 = (v) => fmt(v, 4);
const w = (v) => `${fmt(v, 0)} W`;
const kw = (v) => `${fmt(v / 1000, 2)} kW`;
const kwh = (v) => `${fmt(v, 1)} kWh`;

// ---------- tabela da casa ----------

const winPct = state.area > 0 ? (100 * g.winArea) / state.area : 0;
const values = {
  area: fmt(state.area, 0),
  occ: fmt(state.occupants, autoDec(state.occupants)),
  uWall: d2(state.uWall),
  uRoof: d2(state.uRoof),
  uFloor: d2(state.uFloor),
  winTxt: `${fmt(g.winArea, 1)} m² (${fmt(winPct, 0)}% da área), U ${d2(state.uWin)}`,
  ach: d1(state.ach),
  tOut: fmt(tOut, autoDec(tOut)),
  tGround: fmt(state.tGround, 0),
  hdd: fmt(state.hdd18, 0),
  days: fmt(state.days, 0),
};
document.querySelectorAll('[data-v]').forEach((el) => {
  const k = el.dataset.v;
  if (k in values) el.textContent = values[k];
});

// ---------- 01 ----------

const flat = flatLoss(state);
const flatPct = 100 * (1 - flat / (r.qGross || 1));
$('#p-flat').innerHTML = cool
  ? `A casa de partida é unifamiliar de um piso: 83,7% dos edifícios têm um ou dois pisos, 86,7% têm um só alojamento, ` +
    `e um T3 de ${fmt(state.area, 0)} m² ocupa um piso. No Verão isso significa telhado e chão expostos, que são os dois lados da questão: ` +
    `o telhado ao sol traz <b>${kw(r.losses.roof)}</b>, e o chão a 14 °C tira <b>${kw(-r.losses.floor)}</b>. ` +
    'Num apartamento de piso intermédio desaparecem os dois, e com eles quase todo o problema.'
  : `Duas escolhas precisam de justificação. A primeira é a casa unifamiliar de um piso: 83,7% dos edifícios têm um ou dois pisos, ` +
    `86,7% têm um só alojamento, e um T3 de ${fmt(state.area, 0)} m² ocupa um piso. É também o caso mais exigente, porque perde nas seis faces. ` +
    `Num apartamento de piso intermédio, com duas fachadas e sem telhado nem chão expostos, a perda bruta cai ` +
    `<b>${fmt(flatPct, 0)}%</b>, de ${kw(r.qGross)} para ${kw(flat)}.`;

const cold = compute({ ...state, tOut: 3 });
$('#p-cold').innerHTML = cool
  ? `A temperatura exterior não é uma média: é a hora que obriga o aparelho a trabalhar. ` +
    `${fmt(tOut, autoDec(tOut))} °C é a média das máximas de Agosto em Lisboa (IPMA, 1991-2020). ` +
    `Numa onda de calor, a 35 °C, a mesma casa passa a pedir <b>${kw(compute({ ...state, tOut: 35 }).qNet)}</b>.`
  : `A segunda é a temperatura exterior. ${fmt(tOut, autoDec(tOut))} °C é a normal de referência do IPMA (1991-2020) para Portugal continental, ` +
    `o ponto de partida da conta. A ponta de frio fica muito abaixo dele: a 3 °C, a mesma casa pede ` +
    `<b>${kw(cold.qNet)}</b> depois dos ganhos.`;

// ---------- 02 ----------

const airCap = (0.34 * g.V) / 1000;
$('#p-air').innerHTML = cool
  ? `O sistema é o ar dentro da casa. Atravessa a fronteira o calor que entra pela envolvente opaca, pelos vãos, pelas frinchas e pelo sol. ` +
    `Em regime periódico a energia que entra iguala a que o aparelho tira ao longo do dia. ` +
    `O ar guarda pouco: ${fmt(g.V, 0)} m³ valem <b>${fmt(airCap, 2)} kWh por kelvin</b>, ` +
    `cerca de ${fmt((airCap / Math.max(r.qNet / 1000, 0.01)) * 3600, 0)} segundos de arrefecimento a ${kw(r.qNet)}. ` +
    'Quem guarda calor é a massa das paredes, e é essa que decide quanto tempo a casa leva a aquecer com o aparelho desligado.'
  : `O sistema é o ar dentro da casa. Atravessa a fronteira o calor que sai pela envolvente opaca, pelos vãos e pelas frinchas. ` +
    `Em regime periódico a energia que entra iguala a que sai ao longo do dia, e a temperatura média mantém-se. ` +
    `O ar guarda pouco: ${fmt(g.V, 0)} m³ valem <b>${fmt(airCap, 2)} kWh por kelvin</b>, ` +
    `cerca de ${fmt((airCap / Math.max(r.qNet / 1000, 0.01)) * 3600, 0)} segundos de aquecimento a ${kw(r.qNet)}. ` +
    'Quem guarda calor é a massa das paredes, e é essa que entra na inércia.';

$('#p-units').innerHTML =
  `Φ é potência, em watts; Q é energia, em kWh. A distinção importa: <b>${kw(r.qNet)}</b> é a potência de um instante, ` +
  `<b>${kwh(r.eDay)}</b> é a energia de um dia e <b>${fmt(r.eSeason / 1000, 1)} MWh</b> é a de uma época.`;

// ---------- 03: notas das equacoes ----------

const elDay = r.eDay * state.prices.el;
const butKwh = state.prices.butane / state.eButane / 0.85;
const s24 = compute({ ...state, heatHrs: 24 });

if (!cool) {
const trans = r.losses.roof + r.losses.walls + r.losses.win + r.losses.floor;
const e8 = compute({ ...state, heatHrs: 8 });
const peak8 = (e8.eDay * 1000) / 8;
const eDayGains = (r.gains / 1000) * 24;

const notes = {
  E1: `${w(r.losses.roof)} + ${w(r.losses.walls)} + ${w(r.losses.win)} + ${w(r.losses.floor)} = ${w(trans)}. `
    + `O chão usa a diferença para o solo, ${d1(dTg)} K, e não para o ar.`,
  E2: `ρ = 1,2 kg/m³ e c<sub>p</sub> = 1 005 J/kgK dão 1 206 J/m³K, ou 0,335 Wh/m³K. O cálculo usa o valor convencional 0,34 Wh/m³K: `
    + `0,34 × ${d2(state.ach)} × ${fmt(g.V, 0)} × ${d1(dT)} = ${w(r.losses.air)}.`,
  E3: `${fmt(state.tbShare * 100, 0)}% da transmissão, provisão para juntas sem cálculo de psi-values: ${w(r.losses.tb)}.`,
  E4: `${w(r.qGross)}. É o que a casa perde com ${fmt(tOut, autoDec(tOut))} °C na rua.`,
  E5: `${fmt(state.occupants, autoDec(state.occupants))} ocupantes × 72 W × 15/24 = ${w(r.gainsOcc)}, com h<sub>oc</sub> = 15 h em casa. `
    + `Aparelhos: 2,5 kWh × 0,75 × 1 000/24 = ${w(r.gainsAppl)}. Total ${w(r.gains)}.`,
  E6: `${w(r.qGross)} − ${w(r.gains)} = <b>${w(r.qNet)}</b>, a potência que o aquecimento tem de fornecer.`,
  E7: `${w(r.qGross)} / ${d1(dT)} = ${fmt(r.UA, 1)} W/K. É a condutância global, com ventilação e pontes.`,
  E8: `c<sub>m</sub> = 260 kJ/m²K = 260 000 J/m²K para construção pesada (ISO 13790). `
    + `260 000 × ${fmt(state.area, 0)} / 3 600 000 = ${d2(r.Cm)} kWh/K.`,
  E9: `${d2(r.Cm)} / ${d3(r.UA / 1000)} = ${d1(r.tau)} h. É a constante de tempo do arrefecimento.`,
  E10: `Com o aquecimento desligado: ${d1(r.tau)} × ln(${d1(dT)}/${d1(state.setback - tOut)}) = ${r.coastH == null ? '—' : d1(r.coastH)} h `
    + `para descer de ${fmt(tIn, autoDec(tIn))} para ${fmt(state.setback, 0)} °C.`,
  E11: `Com h = 8 h de aquecimento, a casa está 16 h a arrefecer: ${d1(tOut)} + ${d1(dT)} × e<sup>−16/${d1(r.tau)}</sup> = ${d1(e8.tMin)} °C. `
    + 'É o mínimo antes de o sistema voltar.',
  E12: `Temperatura média do dia: média pesada das horas desligadas (a curva de descida) e das horas ligadas, a ${fmt(tIn, autoDec(tIn))} °C. `
    + `Com h = 8 e L = 16: ${d1(e8.tAvg)} °C. Com h = 24, é ${fmt(tIn, autoDec(tIn))} °C.`,
  E13: `H é a condutância de E7 e 24 são as horas do dia. Com h = 8: ${fmt(r.UA, 1)} × (${d1(e8.tAvg)} − ${d1(tOut)}) × 24 / 1 000 − ${d1(eDayGains)} = ${kwh(e8.eDay)}. `
    + `Durante as 8 h, são ${fmt(peak8 / 1000, 1)} kW médios, contra ${kw(r.qNet)} em contínuo. Com h = 24 reduz-se a Φ<sub>H</sub> × 24/1 000 = ${kwh(r.eDay)}.`,
  E14: `${fmt(r.eGains, 0)} kWh de ganhos contra ${fmt(r.eSeasonGross, 0)} kWh de perdas: γ = ${d4(r.gamma)}.`,
  E15: `Factor de utilização dos ganhos da ISO 13790. Com a = ${d2(r.aCoef)} e γ = ${d4(r.gamma)}, η = ${d3(r.eta)}: numa casa que perde tanto, quase todo o ganho conta.`,
  E16: `${fmt(r.UA, 1)} W/K × ${fmt(r.hdd, 0)} × 24 = ${fmt(r.eSeasonGross, 0)} kWh brutos. Ganhos utilizados: ${d3(r.eta)} × ${fmt(r.eGains, 0)} = ${fmt(r.eta * r.eGains, 0)} kWh. `
    + `Total ${fmt(r.eSeason, 0)} kWh = ${fmt(r.eSeasonM2, 0)} kWh/m².`,
  E17: `Com d = ${fmt(state.days, 0)} dias de época: ${fmt(state.hdd18, 0)} + (${fmt(tIn, autoDec(tIn))} − 18) × ${fmt(state.days, 0)} = ${fmt(s24.hdd, 0)} K·dia a 24 h. `
    + `A 8 h, a média de ${d1(e8.tAvg)} °C dá ${fmt(e8.hdd, 0)} K·dia.`,
  E18: `Q<sub>útil</sub> é a energia do período, η<sub>sist</sub> o rendimento do sistema e p o preço por unidade comprada. `
    + `Para um dia com electricidade: ${kwh(r.eDay)} × ${d4(state.prices.el)} = ${d2(elDay)} €. O preço por kWh útil é p / η<sub>sist</sub>.`,
};
Object.entries(notes).forEach(([id, html]) => {
  const el = document.getElementById(`note-${id}`);
  if (el) el.innerHTML = html;
});
} else {
  // Verao: cada nota substitui os simbolos pelos numeros desta casa.
  const solWin = (g.winArea * COOL.solDay * COOL.shgc * state.shade * 1000) / 24;
  const solRoof = g.footprint * state.uRoof * COOL.solRoof;
  const condRoof = r.losses.roof - solRoof;
  const condWin = r.losses.win - solWin;
  const cond = condRoof + r.losses.walls + condWin;
  const Cg = g.footprint * state.uFloor;
  const dOut = tOut - tIn;
  const notesC = {
    C1: `${w(condRoof)} no telhado + ${w(r.losses.walls)} nas paredes + ${w(condWin)} nos vidros = ${w(cond)} de condução. `
      + 'O sol entra à parte, em C3 e C4, e as pontes somam o mesmo 10% sobre esta parcela.',
    C2: `0,34 × ${d1(state.ach)} × ${fmt(g.V, 0)} × ${d1(dOut)} = ${w(r.losses.air)}. `
      + `É ar a entrar a ${fmt(tOut, autoDec(tOut))} °C, não a sair.`,
    C3: `${fmt(g.winArea, 1)} m² × ${d2(state.shgc)} × ${d1(COOL.solDay)} kWh/m² por dia × ${fmt(state.shade * 100, 0)}% × 1 000/24 = ${w(solWin)}. `
      + `O ${d2(state.shgc)} é a fracção da radiação que atravessa o vidro; num duplo com controlo solar desce a 0,45.`,
    C4: `${fmt(g.footprint, 0)} m² × ${d2(state.uRoof)} × ${d1(COOL.solRoof)} K = ${w(solRoof)}. `
      + `O telhado ao sol não está a ${fmt(tOut, autoDec(tOut))} °C: o excesso sol-ar põe-no perto dos ${fmt(tOut + COOL.solRoof, 0)}.`,
    C5: `${fmt(g.footprint, 0)} × ${d2(state.uFloor)} × (${fmt(tIn, autoDec(tIn))} − ${fmt(state.tGround, 0)}) = ${w(-r.losses.floor)}. `
      + 'É o único fluxo que ajuda: o solo a 14 °C absorve calor da casa todo o Verão.',
    C6: `H = ${fmt(r.UA, 1)} W/K. ${fmt(r.UA, 1)} × (${d1(dOut)}) + ${w(solWin + solRoof)} de sol + ${w(r.gains)} de ganhos `
      + `− ${fmt(Cg, 1)} × ${d1(tIn - state.tGround)} = <b>${w(r.qNet)}</b>.`,
    C7: `(${fmt(r.UA, 1)} × ${d1(tOut)} + ${w(solWin + solRoof + r.gains)} + ${fmt(Cg, 1)} × ${fmt(state.tGround, 0)}) `
      + `/ (${fmt(r.UA, 1)} + ${fmt(Cg, 1)}) = <b>${d1(r.tEq)} °C</b>. Sem aparelho, a casa para aqui.`,
    C8: `${w(r.qNet)} × 24 × ${COOL.days} / 1 000 = <b>${fmt(r.eSeason, 0)} kWh</b> por Verão, `
      + `${fmt(r.eSeasonM2, 0)} kWh/m².`,
    C9: `${fmt(r.eSeason, 0)} kWh / ${d2(r.costs[0].eff)} × ${d4(state.prices.el)} € = ${fmt(r.costs[0].eurSeason, 0)} €. `
      + 'O EER é o kWh de calor tirado por kWh comprado, o equivalente ao COP no Inverno.',
  };
  Object.entries(notesC).forEach(([id, html]) => {
    const el = document.getElementById(`note-${id}`);
    if (el) el.innerHTML = html;
  });
}

// ---------- 04: epoca ----------

$('#p-hdd1').innerHTML =
  `Os graus-dia somam, ao longo dos dias da época, quanto a temperatura média ficou abaixo da base. ` +
  `Base 18, <b>${fmt(state.hdd18, 0)} K·dia</b> em ${fmt(state.days, 0)} dias, de Outubro a Abril.`;

$('#p-hdd2').innerHTML = Math.abs(tIn - 18) < 0.05
  ? `Com o setpoint a 18 °C, a base dos graus-dia é o próprio setpoint: a época fica em <b>${fmt(s24.hdd, 0)} K·dia</b>.`
  : `Mudar o setpoint não acrescenta dias: muda os kelvin de cada dia. A ${fmt(tIn, autoDec(tIn))} °C ` +
    `${tIn > 18 ? 'somam-se' : 'tiram-se'} ${fmt(Math.abs(tIn - 18), autoDec(Math.abs(tIn - 18)))} ` +
    `${Math.abs(tIn - 18) === 1 ? 'grau' : 'graus'} à base de cada dia, e a época a 24 h passa a ` +
    `<b>${fmt(s24.hdd, 0)} K·dia</b>.`;

$('#p-hdd3').innerHTML = h >= 24
  ? `Com o aquecimento sempre ligado, a temperatura média do dia é o setpoint e a época fica em <b>${fmt(r.hdd, 0)} K·dia</b>. ` +
    'As equações E11 a E13 cobrem o caso de o sistema estar desligado parte do dia.'
  : `Aquecer só parte do dia baixa a temperatura média e, com ela, a base dos graus-dia. Com ${fmt(h, 0)} h por dia, ` +
    `a casa fica em média a <b>${d1(r.tAvg)} °C</b> e a época fica em <b>${fmt(r.hdd, 0)} K·dia</b>. ` +
    'As equações E11 a E13 dão a temperatura mínima, a média do dia e a energia correspondente.';

// ---------- 05: precos ----------

const priceRows = $('#priceRows');
const rows = [...r.costs].sort((a, b) => a.eurDay - b.eurDay);
rows.forEach((c) => {
  const tr = document.createElement('tr');
  tr.innerHTML = `<td>${c.name}</td><td class="r" data-label="Preço">${d4(c.price)} €</td>` +
    `<td class="r" data-label="Rendimento">${d2(c.eff)}</td>` +
    `<td class="r" data-label="€/kWh útil">${d4(c.eurKwh)} €</td>` +
    `<td class="r" data-label="€/dia">${d2(c.eurDay)} €</td>`;
  priceRows.appendChild(tr);
});

const elKwh = state.prices.el;
$('#p-price').innerHTML =
  `Todas as fontes são convertidas para euros por kWh de calor entregue. Sem essa conversão, uma botija de ${fmt(state.prices.butane, 0)} € ` +
  `parece barata ao lado de um kWh de electricidade, quando custa <b>${d4(butKwh)} €</b> por kWh útil contra ` +
  `<b>${d4(elKwh)} €</b> num radiador.`;

$('#p-butane').innerHTML =
  `A botija de 13 kg é contada pelo poder calorífico superior, 13,7 kWh/kg, como fazem os vendedores. ` +
  `Pelo poder calorífico inferior, 12,71 kWh/kg, o custo sobe a ${d4(state.prices.butane / (13 * 12.71) / 0.85)} €/kWh útil e a ordem não muda. ` +
  'A electricidade inclui 23% de IVA; o gás é o termo de energia.';

// ---------- 06: escada ----------

const low = compute({ ...state, tIn: 14.9, heatHrs: 24 });
const top = compute({ ...state, tIn, heatHrs: 24 });
const degrau = top.eSeason - low.eSeason;
const ladder = $('#ladderRows');
if (!cool) {
[
  [`Casa inteira a ${d1(14.9)} °C`, { q: low.qNet, eDay: low.eDay, eSeason: low.eSeason }],
  [`Casa inteira a ${fmt(tIn, autoDec(tIn))} °C`, { q: top.qNet, eDay: top.eDay, eSeason: top.eSeason }],
  ['Degrau', { q: top.qNet - low.qNet, eDay: top.eDay - low.eDay, eSeason: degrau }],
].forEach(([label, c]) => {
  const tr = document.createElement('tr');
  tr.innerHTML = `<td>${label}</td><td class="r" data-label="Potência">${fmt(c.q, 0)} W</td>` +
    `<td class="r" data-label="Por dia">${fmt(c.eDay, 1)} kWh</td>` +
    `<td class="r" data-label="Época">${fmt(c.eSeason / 1000, 1)} MWh</td>` +
    `<td class="r" data-label="Radiadores">${fmt(c.eDay * state.prices.el * 30, 0)} €</td>`;
  ladder.appendChild(tr);
});

const degrauM2 = state.area > 0 ? degrau / state.area : 0;
$('#p-ladder').innerHTML = degrau < 1
  ? `A casa toda a ${fmt(tIn, autoDec(tIn))} °C não pede mais do que a ${d1(14.9)} °C: não há degrau a somar.`
  : `A 14,9 °C a casa inteira custaria ${fmt(low.eDay * state.prices.el * 30, 0)} € por mês, acima da factura média. ` +
    `A média de 14,9 °C obtém-se aquecendo uma sala de cada vez e deixando os quartos perto da temperatura da rua, e é por isso que o consumo real fica em 1 430 kWh. ` +
    `O degrau de <b>${fmt(degrau / 1000, 1)} MWh</b> por época, <b>${fmt(degrauM2, 0)} kWh/m²</b>, mede o conforto que falta. ` +
    'A base de 14,9 °C usa a mesma convenção linear de graus-dia do resto do modelo, que aí conta como negativos os dias em que a rua esteve acima desse valor: ' +
    'a época de 14,9 °C fica subestimada e o degrau maior em poucos por cento.';

$('#p-bench').innerHTML =
  `O consumo médio de aquecimento em Portugal é 5% da necessidade teórica a 20 °C (Magalhães &amp; Leal, 2014). ` +
  `Os <b>${fmt(r.eSeasonM2, 0)} kWh/m²</b> desta página e os 192 kWh/m² que os autores calculam para o parque pertencem à mesma família de números. ` +
  'A diferença vem de a casa-tipo ser unifamiliar, com quatro fachadas e telhado próprio.';
} else {
  // Verao: a escada compara o conforto com a casa em queda livre.
  const cm = r.costs.find((c) => c.id === sys) || r.costs[0];
  [[`Casa inteira a ${fmt(tIn, autoDec(tIn))} °C`, { q: r.qNet, eDay: r.eDay, eSeason: r.eSeason }],
   [`Sem aparelho, a ${d1(r.tEq)} °C`, { q: 0, eDay: 0, eSeason: 0 }],
   ['Degrau', { q: r.qNet, eDay: r.eDay, eSeason: r.eSeason }],
  ].forEach(([label, c]) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${label}</td><td class="r" data-label="Potência">${fmt(c.q, 0)} W</td>` +
      `<td class="r" data-label="Por dia">${fmt(c.eDay, 1)} kWh</td>` +
      `<td class="r" data-label="Verão">${fmt(c.eSeason / 1000, 1)} MWh</td>` +
      `<td class="r" data-label="Ar condicionado">${fmt(c.eDay * cm.eurKwh * 30, 0)} €</td>`;
    ladder.appendChild(tr);
  });
  const thEpoca = document.getElementById('thEpoca');
  if (thEpoca) thEpoca.textContent = 'Verão';
  const thSis = document.getElementById('thSis');
  if (thSis) thSis.textContent = 'Ar condicionado';
  const lead = document.getElementById('p-ladder-lead');
  if (lead) lead.textContent = 'A temperatura de equilíbrio é a que resolve o balanço com o sol, os ocupantes e a envolvente. '
    + 'É onde a casa para sozinha, sem aparelho nenhum.';

  const heatRef = compute({ ...state, tIn: 20, tOut: 12.3 });
  const ratio = r.eSeason > 0 ? heatRef.eSeason / r.eSeason : 0;
  $('#p-ladder').innerHTML =
    `Baixar a casa de <b>${d1(r.tEq)} °C</b> para <b>${fmt(tIn, autoDec(tIn))} °C</b> custa ` +
    `<b>${fmt(r.eSeason / 1000, 1)} MWh</b> por Verão, <b>${fmt(r.eSeasonM2, 0)} kWh/m²</b>, ` +
    `e a electricidade correspondente é <b>${fmt(cm.eurSeason, 0)} €</b> à máquina escolhida. ` +
    'A época são 120 dias, de Junho a Setembro, todos com a temperatura de referência.';
  $('#p-bench').innerHTML =
    `A mesma casa, a 20 °C no Inverno, pede <b>${fmt(heatRef.eSeason / 1000, 1)} MWh</b> por época: ` +
    `<b>${fmt(ratio, 1)} vezes</b> o calor que precisa de perder no Verão. ` +
    'Em Portugal o frio é a conta grande; o calor é sobretudo um problema de conforto e de picos de potência, não de energia anual.';
}

drawConfig($('#cfg'), state, sys);
carryLinks(state, sys);

// Etiquetas do desenho do volume de controlo.
const svgIn = document.getElementById('tIn');
if (svgIn) svgIn.textContent = `${fmt(tIn, autoDec(tIn))} °C`;
const svgOut = document.getElementById('tOut');
if (svgOut) svgOut.textContent = `${fmt(tOut, autoDec(tOut))} °C na rua`;

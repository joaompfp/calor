// Pagina de investimento. Todos os numeros saem de model.js e do estado
// que vem da calculadora pela query string.

import { compute } from './model.js?v=e831f27531';
import { $, fmt, autoDec, parseState, drawConfig, carryLinks } from './shared.js?v=e831f27531';

const { state, sys } = parseState();

const H = 25;
const RATE = 0.03;
const P_EL = state.prices.el;
const COP = state.cop;

const base = compute(state);
const cool = base.mode === 'cool';
const area = state.area;
const footprint = area / (state.floors || 1);
const wallA = base.geom.wallArea;
const windows = Math.max(2, Math.round(state.winM2 / 1.35));
const eBase = base.eSeason;

const eur = (v) => `${fmt(Math.round(v), 0)} €`;
const kwh = (v) => `${fmt(Math.round(v), 0)} kWh`;
const yrs = (v) => (v == null || !isFinite(v) ? '—' : fmt(v, 1));

// Cada medida aplica-se sobre a anterior. Um alvo pior do que o valor atual
// nao conta como poupanca: o minimo deixa a casa como esta.
const MEASURES = [
  {
    id: 'seal', tab: 'Frinchas', name: 'Vedar as frinchas',
    what: `Fitas em ${windows} janelas e na porta.`,
    patch: { ach: 0.55 },
    capex: 45 * windows + 60, life: 10,
    detail: 'Custa pouco e corta a infiltração. Numa casa fechada o ar vicia, por isso a ventilação vem depois.',
  },
  {
    id: 'roof', tab: 'Telhado', name: 'Isolar o telhado',
    what: `Lã mineral de 10 cm nos ${fmt(footprint, 0)} m² de telhado. U de ${fmt(state.uRoof, 2)} para 0,25.`,
    patch: { ach: 0.55, uRoof: 0.25 },
    capex: 44 * footprint, life: 25,
    detail: 'Numa casa de um piso o telhado é a maior fuga e a obra mais barata por kWh poupado.',
  },
  {
    id: 'win', tab: 'Janelas', name: 'Substituir as janelas',
    what: `Janelas de PVC com vidro duplo nos ${fmt(state.winM2, 1)} m² de vãos. U de ${fmt(state.uWin, 1)} para 2,2.`,
    patch: { ach: 0.45, uRoof: 0.25, uWin: 2.2 },
    capex: 450 * state.winM2, life: 30,
    detail: 'O vidro simples perde cinco vezes mais do que a parede. O caixilho conta tanto como o vidro.',
  },
  {
    id: 'wall', tab: 'Paredes', name: 'Isolar as paredes',
    what: `ETICS de 8 cm nos ${fmt(wallA, 0)} m² de fachada. U de ${fmt(state.uWall, 2)} para 0,45.`,
    patch: { ach: 0.45, uRoof: 0.25, uWin: 2.2, uWall: 0.45 },
    capex: 70 * wallA, life: 25,
    detail: 'É a obra mais cara e a que muda mais o conforto de Verão. Paga-se devagar, ou nunca, conforme o sistema de aquecimento.',
  },
  {
    id: 'vmc', tab: 'Ventilação', name: 'Ventilar com recuperação',
    what: 'VMC de duplo fluxo a 85%: 0,15 renovações de infiltração e 0,45 mecânicas.',
    patch: { ach: 0.15, achMech: 0.45, hrs: 0.85, uRoof: 0.25, uWin: 2.2, uWall: 0.45 },
    capex: 3800, life: 15,
    detail: 'Depois de fechar as frinchas, é o que mantém o ar são sem gastar o calor que se pagou. Paga-se pela saúde do ar, não pela energia.',
  },
];

let cum = { ...state, prices: { ...state.prices } };
let prevE = eBase;
const rows = MEASURES.map((m) => {
  const patch = {};
  for (const [k, v] of Object.entries(m.patch)) {
    patch[k] = k === 'achMech' || k === 'hrs' ? v : Math.min(cum[k], v);
  }
  cum = { ...cum, ...patch };
  const r = compute(cum);
  const saved = Math.max(0, prevE - r.eSeason);
  prevE = r.eSeason;
  const eurMwh = saved > 0 ? m.capex / ((saved * m.life) / 1000) : null;
  const payEl = saved > 0 ? m.capex / (saved * P_EL) : null;
  const payHp = saved > 0 ? m.capex / ((saved * P_EL) / COP) : null;
  return { ...m, e: r.eSeason, saved, eurMwh, payEl, payHp, patch };
});

const hpCapex = 60 * area;
const hpSaved = eBase * P_EL - (eBase / COP) * P_EL;
const hpPay = hpSaved > 0 ? hpCapex / hpSaved : null;

const last = rows[rows.length - 1];
const eAll = last.e;

// ---------- cabecalho ----------

const tTxt = fmt(state.tIn, autoDec(state.tIn));
$('#invH1').textContent = cool
  ? `Quanto custa melhorar a casa para ter ${tTxt} °C no Verão`
  : `Quanto custa melhorar a casa para ter ${tTxt} °C no Inverno`;
const cheapest = rows.reduce((a, b) => (a.eurMwh != null && (b.eurMwh == null || a.eurMwh < b.eurMwh) ? a : b));
const dearest = rows.reduce((a, b) => (b.eurMwh != null && (a.eurMwh == null || b.eurMwh > a.eurMwh) ? b : a));
$('#invDeck').innerHTML = cool
  ? `Três obras que cortam o calor que entra: sombrear os vãos, isolar o telhado e trocar os vidros. `
    + `Com as três, a factura de Verão desta casa a ${tTxt} °C cai de ${eur(eBase * P_EL / base.costs[0].eff)} para menos de metade.`
  : `Cinco obras, do vedante de ${eur(rows[0].capex)} ao ETICS de ${eur(rows[3].capex)}, mais a bomba de calor de ${eur(hpCapex)}. ` +
    `Com todas, a factura desta casa a ${tTxt} °C cai de ${eur(eBase * P_EL)} para ${eur((eAll / COP) * P_EL)} por época.`;

drawConfig($('#cfg'), state, sys);
carryLinks(state, sys);

// ---------- 01 ----------

$('#p01').innerHTML =
  `O preço do calor depende do que está do lado de dentro. Um MWh útil custa <b>${eur(P_EL * 1000)}</b> ` +
  `num radiador eléctrico e <b>${eur((P_EL / COP) * 1000)}</b> numa bomba de calor com COP ${fmt(COP, 1)}. ` +
  'É por isso que a mesma obra vale coisas diferentes conforme o sistema.';

// ---------- 02: tabs ----------

const tabs = $('#tabs');
const panel = $('#tpanel');
let current = rows[0].id;

function renderPanel(id) {
  const m = rows.find((x) => x.id === id);
  panel.innerHTML = `
    <h3>${m.name}</h3>
    <p class="tp-what">${m.what}</p>
    <div class="tp-figs">
      <span><b>${eur(m.capex)}</b>obra, ${m.life} anos</span>
      <span><b>${m.saved > 0 ? kwh(m.saved) : '0 kWh'}</b>poupados por época</span>
      <span><b>${m.eurMwh != null ? eur(m.eurMwh) : '—'}</b>por MWh poupado</span>
      <span><b>${yrs(m.payEl)} / ${yrs(m.payHp)}</b>anos a pagar, com radiador / bomba</span>
    </div>
    <p>${m.detail}</p>
    <p class="small">${sentenceFor(m)}</p>`;
  [...tabs.children].forEach((b) => {
    const on = b.dataset.tab === id;
    b.setAttribute('aria-selected', on ? 'true' : 'false');
    b.tabIndex = on ? 0 : -1;
  });
}

function sentenceFor(m) {
  if (m.saved <= 0) {
    return `Nesta casa esta obra já não poupa nada: o valor de partida é igual ou melhor do que o da medida.`;
  }
  const savedEur = m.saved * P_EL;
  return `Nesta casa de ${fmt(area, 0)} m² a ${tTxt} °C, poupa ${kwh(m.saved)} por época, ` +
    `${eur(savedEur)} com radiador e ${eur((m.saved / COP) * P_EL)} com bomba de calor. ` +
    `Ao longo de ${m.life} anos, cada MWh poupado custa ${eur(m.eurMwh)}.`;
}

rows.forEach((m) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.role = 'tab';
  b.dataset.tab = m.id;
  b.id = `tab-${m.id}`;
  b.textContent = m.tab;
  b.setAttribute('aria-controls', 'tpanel');
  b.addEventListener('click', () => { current = m.id; renderPanel(current); });
  b.addEventListener('keydown', (e) => {
    const i = rows.findIndex((x) => x.id === current);
    if (e.key === 'ArrowRight') { e.preventDefault(); const n = rows[(i + 1) % rows.length]; current = n.id; renderPanel(current); document.getElementById(`tab-${n.id}`).focus(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); const n = rows[(i - 1 + rows.length) % rows.length]; current = n.id; renderPanel(current); document.getElementById(`tab-${n.id}`).focus(); }
  });
  tabs.appendChild(b);
});
renderPanel(current);

// ---------- 02: grafico ----------

const maxMwh = Math.max(...rows.map((r) => r.eurMwh || 0), 100);
const escala = Math.max(300, Math.ceil(maxMwh / 100) * 100);
const refEl = (P_EL * 1000) / escala * 100;
const refHp = ((P_EL / COP) * 1000) / escala * 100;

$('#mheadBar').innerHTML =
  `<i style="left:${refHp.toFixed(2)}%">${eur((P_EL / COP) * 1000)}/MWh · bomba de calor</i>` +
  `<i style="left:${refEl.toFixed(2)}%">${eur(P_EL * 1000)}/MWh · radiador</i>`;

const measHost = $('#measRows');
measHost.replaceChildren();
rows.forEach((m) => {
  const el = document.createElement('div');
  el.className = 'mrow';
  const w = m.eurMwh != null ? (100 * m.eurMwh) / escala : 0;
  el.innerHTML = `
    <span class="mk"><b>${m.name}</b><small>${m.what}</small><i>${eur(m.capex)} · ${m.life} anos</i></span>
    <span class="mbar" role="img" aria-label="${m.eurMwh != null ? `${Math.round(m.eurMwh)} euros por MWh poupado` : 'sem poupança'}">
      <i style="width:${w.toFixed(1)}%"></i>
      <b class="ref ref-hp" style="left:${refHp.toFixed(2)}%"></b>
      <b class="ref ref-el" style="left:${refEl.toFixed(2)}%"></b>
    </span>
    <span class="mv">${m.eurMwh != null ? eur(m.eurMwh) : '—'}</span>
    <span class="ma">${yrs(m.payEl)} <s>/</s> ${yrs(m.payHp)}</span>`;
  measHost.appendChild(el);
});

const axis = $('#measAxis');
axis.replaceChildren();
for (let v = 0; v <= escala; v += 100) {
  const i = document.createElement('i');
  i.style.left = `${(100 * v) / escala}%`;
  i.textContent = v === escala ? `${v} €/MWh` : String(v);
  axis.appendChild(i);
}

$('#measNote').innerHTML =
  `A barra é o custo do calor poupado, em euros por MWh, ao longo da vida útil. As duas linhas verticais são o preço de comprar 1 MWh de calor: ` +
  `<b>${eur(P_EL * 1000)}</b> num radiador eléctrico (${fmt(P_EL, 4)} €/kWh) e <b>${eur((P_EL / COP) * 1000)}</b> numa bomba de calor com COP ${fmt(COP, 1)} ` +
  `(${fmt(P_EL, 4)} ÷ ${fmt(COP, 1)}). Uma medida à esquerda da linha custa menos do que o calor que evita. A coluna dos anos mostra o retorno com radiador e com bomba de calor, nessa ordem.`;
$('#priceSource').textContent =
  `Preços de mercado de 2026, com IVA e montagem, aplicados à área desta casa: 44 €/m² de telhado, 450 €/m² de vão, 70 €/m² de fachada, ` +
  `45 € por janela vedada e ${eur(60)} por m² para a bomba de calor. A ventilação é uma estimativa de 3 000 a 5 000 €: não há preço publicado para uma instalação completa.`;

// bomba de calor
$('#hpBlockText').innerHTML =
  `Não poupa calor: entrega o mesmo calor com ${fmt(COP, 1)} vezes menos electricidade. ` +
  `Custa <b>${eur(hpCapex)}</b>, dura 15 anos, e nesta casa corta a factura de ${eur(eBase * P_EL)} para ${eur((eBase / COP) * P_EL)} por época. ` +
  'Não entra no gráfico de cima porque não se mede em MWh poupados: muda o preço do kWh.';
$('#hpBlockFigs').innerHTML =
  `<span><b>${yrs(hpPay)}</b>anos a pagar-se</span>` +
  `<span><b>${eur(hpSaved)}</b>poupados por época</span>` +
  `<span><b>8 500 a 15 000 €</b>se for ar-água com radiadores</span>`;

// ---------- 03: 25 anos ----------

const capTotal = (items) => items.reduce((s, [c, l]) => s + c * (1 + Math.floor((H - 1) / l)), 0);
const npv = (items, yearly) => {
  let v = items.reduce((s, [c]) => s + c, 0);
  for (const [c, l] of items) {
    for (let t = l; t < H; t += l) v += c / (1 + RATE) ** t;
  }
  for (let t = 1; t <= H; t++) v += yearly / (1 + RATE) ** t;
  return v;
};

const allItems = rows.map((r) => [r.capex, r.life]);
const PACKS = [
  { name: 'Não fazer nada', note: `${tTxt} °C com radiadores eléctricos, 25 anos`, items: [], yearly: eBase * P_EL },
  { name: 'Só bomba de calor', note: 'multi-split, mais nada na casa', items: [[hpCapex, 15]], yearly: (eBase / COP) * P_EL },
  { name: 'Só a envolvente', note: 'as cinco medidas, com radiadores', items: allItems, yearly: eAll * P_EL },
  { name: 'Telhado, janelas e bomba de calor', note: 'o pacote mais barato', items: [[rows[1].capex, rows[1].life], [rows[2].capex, rows[2].life], [hpCapex, 15]], yearly: (rows[2].e / COP) * P_EL },
  { name: 'Até às paredes, e bomba de calor', note: 'sem vedantes nem ventilação', items: [[rows[1].capex, rows[1].life], [rows[2].capex, rows[2].life], [rows[3].capex, rows[3].life], [hpCapex, 15]], yearly: (rows[3].e / COP) * P_EL },
  { name: 'Tudo, e bomba de calor', note: 'a casa fechada e ventilada', items: [...allItems, [hpCapex, 15]], yearly: (eAll / COP) * P_EL },
].map((p) => {
  const cap = capTotal(p.items);
  const opex = p.yearly * H;
  return { ...p, cap, opex, total: cap + opex, npv: npv(p.items, p.yearly) };
});

const maxTotal = Math.max(...PACKS.map((p) => p.total));
const pacHost = $('#pacRows');
pacHost.replaceChildren();
PACKS.forEach((p) => {
  const el = document.createElement('div');
  el.className = 'prow' + (p.name.startsWith('Telhado') ? ' on' : '');
  const cw = (100 * p.cap) / maxTotal;
  const ow = (100 * p.opex) / maxTotal;
  el.innerHTML = `
    <span class="pk"><b>${p.name}</b><small>${p.note}</small></span>
    <span class="pbar" role="img" aria-label="${Math.round(p.total)} euros em 25 anos">
      <i class="cap" style="width:${cw.toFixed(1)}%"></i>
      <i class="op" style="left:${cw.toFixed(1)}%;width:${ow.toFixed(1)}%"></i>
    </span>
    <span class="pt"><b>${eur(p.total)}</b><small>${eur(p.cap)} obra<br>${eur(p.opex)} energia</small></span>`;
  pacHost.appendChild(el);
});

const env = PACKS[2];
const downTotal = 100 * (1 - env.total / PACKS[0].total);
$('#p03a').innerHTML =
  `O pacote com obra mais caro fica em <b>${eur(env.total)}</b> em 25 anos, ${fmt(downTotal, 0)}% abaixo de não fazer nada, ` +
  `que mantém os ${tTxt} °C com radiadores a ${eur(P_EL * 1000)} por MWh.`;

const extraWall = rows[3].capex;
const savedWall25 = ((rows[2].e - rows[3].e) / COP) * P_EL * H;
$('#p03b').innerHTML =
  `A obra completa sai mais cara do que os outros pacotes. Chegar às paredes acrescenta <b>${eur(extraWall)}</b> e poupa ` +
  `<b>${eur(Math.max(0, savedWall25))}</b> de energia em 25 anos com bomba de calor: ao preço de hoje, ` +
  `${savedWall25 > extraWall ? 'compensa' : 'empata ou perde'}. Com radiadores, paga-se em <b>${yrs(rows[3].payEl)}</b> anos. ` +
  'É uma compra de conforto, e o Verão faz parte do que se compra.';
$('#p03c').textContent =
  `A linha de não fazer nada supõe ${tTxt} °C em todos os anos, o que quase ninguém faz: a página anterior mostra o país a 14,9 °C. ` +
  `A comparação é entre duas formas de ter os mesmos ${tTxt} °C, não entre a conta e a factura real. ` +
  'As substituições entram no CAPEX: bomba de calor e ventilação duram 15 anos, os vedantes 10, o ETICS e o telhado 25.';

$('#npvNote').innerHTML =
  `A ${fmt(RATE * 100, 0)}% real, o pacote com obra fica em ${fmt(Math.round(PACKS[3].npv), 0)} € e a bomba de calor sozinha em ${fmt(Math.round(PACKS[1].npv), 0)} €: ` +
  `${Math.abs(PACKS[3].npv - PACKS[1].npv) < 1500 ? 'praticamente empatados' : PACKS[3].npv < PACKS[1].npv ? 'o pacote com obra ganha' : 'a bomba sozinha ganha'}. ` +
  `Com obra e paredes, ${fmt(Math.round(PACKS[4].npv), 0)} €.`;

document.querySelector('[data-v="vmcSave"]').textContent =
  `a poupança de ${eur(rows[4].saved * P_EL)} por época`;

// ---------- verao: outra lista de obras ----------
// No Verao nao se poupa calor: corta-se o que entra. As obras certas sao
// outras, e o custo por MWh poupado compara-se com o preco do frio.
if (cool) {
  ['invSec1', 'invSec2', 'invSec3', 'invSec5'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  });
  const box = document.getElementById('invCool');
  if (box) box.hidden = false;

  const cm = base.costs.find((c) => c.id === sys) || base.costs[0];
  const COOLM = [
    {
      name: 'Sombrear os vãos',
      what: `Toldo ou estore exterior nos ${fmt(state.winM2, 1)} m² de vidro. O sol que entra desce de 100% para 35%.`,
      patch: { shade: 0.35 }, capex: 70 * state.winM2, life: 10,
      detail: 'É a obra mais barata por MWh poupado, e a única que actua na hora em que o sol bate. Não precisa de obra: um toldo ou um estore exterior resolve.',
    },
    {
      name: 'Isolar o telhado',
      what: `Lã mineral de 10 cm nos ${fmt(footprint, 0)} m² de cobertura. U de ${fmt(state.uRoof, 2)} para 0,25.`,
      patch: { shade: 0.35, uRoof: 0.25 }, capex: 44 * footprint, life: 25,
      detail: 'O telhado ao sol é a maior entrada de calor numa casa de um piso. Isolá-lo corta o Verão e o Inverno ao mesmo tempo.',
    },
    {
      name: 'Substituir os vidros',
      what: `Vidro duplo com controlo solar nos ${fmt(state.winM2, 1)} m² de vãos. U de ${fmt(state.uWin, 1)} para 2,2 e factor solar de ${fmt(state.shgc, 2)} para 0,45.`,
      patch: { shade: 0.35, uRoof: 0.25, uWin: 2.2, shgc: 0.45 }, capex: 450 * state.winM2, life: 30,
      detail: 'Vem por último porque é a obra mais cara por MWh poupado: o vidro duplo corta a condução e a radiação, mas ao preço de 450 € por m².' ,
    },
  ];

  let cum2 = { ...state, prices: { ...state.prices } };
  let prev = base.eSeason;
  const rs = COOLM.map((m) => {
    cum2 = { ...cum2, ...m.patch };
    const rr = compute(cum2);
    const saved = Math.max(0, prev - rr.eSeason);
    prev = rr.eSeason;
    return {
      ...m, e: rr.eSeason, saved,
      eurMwh: saved > 0 ? m.capex / ((saved * m.life) / 1000) : null,
      pay: saved > 0 ? m.capex / (saved * cm.eurKwh) : null,
    };
  });

  const host = document.getElementById('coolRows');
  if (host) {
    host.replaceChildren();
    rs.forEach((m) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td><b>${m.name}</b><br><span class="small">${m.what}</span></td>` +
        `<td class="r" data-label="Custo">${eur(m.capex)}</td>` +
        `<td class="r" data-label="Poupados">${fmt(m.saved, 0)} kWh</td>` +
        `<td class="r" data-label="€/MWh">${m.eurMwh != null ? eur(m.eurMwh) : '—'}</td>` +
        `<td class="r" data-label="Anos">${yrs(m.pay)}</td>`;
      host.appendChild(tr);
    });
  }

  const finalEur = rs[2].e * cm.eurKwh;
  const firstEur = base.eSeason * cm.eurKwh;
  const lead = document.getElementById('coolLead');
  if (lead) {
    lead.innerHTML = `Com as três, a factura de Verão cai de <b>${eur(firstEur)}</b> para <b>${eur(finalEur)}</b> por época, ` +
      `com ${cm.name.toLowerCase()}. O sombreamento sozinho vale <b>${eur(rs[0].saved * cm.eurKwh)}</b> por Verão e paga-se em ` +
      `<b>${yrs(rs[0].pay)}</b> anos; o telhado é o que também conta no Inverno. ` +
      'O custo por MWh poupado compara-se com o preço do frio: ' +
      `${eur(cm.eurKwh * 1000)} por MWh com ${cm.name.toLowerCase()}.`;
  }
  $('#invDeck').innerHTML = `Três obras que cortam o calor que entra. Com todas, a factura de Verão desta casa a ${tTxt} °C ` +
    `cai de ${eur(firstEur)} para ${eur(finalEur)} por época.`;
  $('#priceSource').textContent =
    'Preços de mercado de 2026, com IVA e montagem, aplicados à área desta casa: 70 €/m² de toldo ou estore exterior, ' +
    '44 €/m² de telhado isolado e 450 €/m² de vão substituído.';
}

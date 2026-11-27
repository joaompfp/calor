import { DEFAULTS, LIT, ISO, COOL, PRESETS, TYPES, compute, presetKey, flatLoss } from './model.js?v=7bc8ee2bc1';
import { EL } from './house-geo.js?v=7bc8ee2bc1';
import { $, clamp, fmt, autoDec, word, parseState, queryFor } from './shared.js?v=7bc8ee2bc1';

/* ---------- estado ---------- */
const parsed = parseState();
let state = parsed.state;

// A fonte escolhida depende da estacao: no Inverno queima-se alguma coisa,
// no Verao so ha electricidade e muda a maquina. Cada estacao guarda a sua.
const HEAT_IDS = ['hp', 'wood', 'pellet', 'gas', 'el', 'but', 'fire'];
const COOL_IDS = ['ac', 'hp', 'old'];
let sysHeat = HEAT_IDS.includes(parsed.sys) ? parsed.sys : 'el';
let sysCool = COOL_IDS.includes(parsed.sys) ? parsed.sys : 'ac';
const modeOf = (s) => (s.tIn - s.tOut < -0.05 ? 'cool' : s.tIn - s.tOut > 0.05 ? 'heat' : 'none');
const sysFor = (m) => (m === 'cool' ? sysCool : sysHeat);


/* ---------- controlos ---------- */
const SEASON = {
  heat: { tIn: 20, tOut: 12.3, heatHrs: 24 },
  cool: { tIn: 26, tOut: 28.8, heatHrs: 24 },
};

const CASA = (m) => {
  const cool = m === 'cool';
  return [
    { id: 'area', label: 'Área útil', min: 20, max: 200, step: 5, unit: 'm²',
      hint: 'Soma dos pisos. A casa de partida tem 80 m².' },
    { id: 'tIn', label: 'Temperatura em casa', min: 14, max: 30, step: 0.5, unit: '°C',
      band: cool ? [ISO.sLow, ISO.sHigh] : [ISO.low, ISO.high],
      hint: cool
        ? `Zona de conforto de Verão da ISO 7730, classe B: ${ISO.sLow} a ${ISO.sHigh} °C. O topo da banda é o que gasta menos.`
        : `Zona de conforto de Inverno da ISO 7730, classe B: ${ISO.low} a ${ISO.high} °C.` },
    { id: 'tOut', label: 'Temperatura na rua', min: -10, max: 42, step: 0.5, unit: '°C',
      hint: cool
        ? '28,8 °C é a média das máximas de Agosto em Lisboa (IPMA, 1991-2020). Numa onda de calor, sobe aos 35.'
        : '12,3 °C é a normal de referência do IPMA para Portugal continental (1991-2020).' },
    { id: 'heatHrs', label: cool ? 'Horas de ar condicionado' : 'Horas de aquecimento', min: 2, max: 24, step: 1, unit: 'h/dia',
      hint: cool
        ? 'Horas por dia com o aparelho ligado. Nas restantes a casa sobe até à temperatura de equilíbrio.'
        : 'Horas por dia com o sistema ligado. Nas restantes a casa arrefece; a inércia decide quanto.' },
    { id: 'winM2', label: 'Área de janelas', min: 1, max: 60, step: 0.5, unit: 'm²',
      hint: cool
        ? 'Soma dos vidros. Cada m² deixa entrar o sol de 3 m² de parede.'
        : 'Soma dos vidros. Vidro simples perde 5,0 W por m² e por grau; a parede perde 1,5.' },
    { id: 'occupants', label: 'Ocupantes', min: 0, max: 6, step: 0.5, unit: 'pessoas',
      hint: cool ? 'Cada pessoa liberta 72 W de calor, que no Verão é carga a tirar.' : '' },
  ];
};

const ENV = (m) => {
  const cool = m === 'cool';
  const list = [
  { id: 'uWall', label: 'Paredes (U)', min: 0.1, max: 4, step: 0.05, unit: 'W/m²K',
    hint: 'Tijolo duplo sem isolamento: 1,5. Com ETICS de 8 cm: 0,45. Quanto mais baixo, menos calor atravessa.' },
  { id: 'uRoof', label: 'Telhado (U)', min: 0.1, max: 4, step: 0.05, unit: 'W/m²K',
    hint: 'Laje sem isolamento: 2,0. Com 10 cm de lã mineral: 0,25.' },
  { id: 'uFloor', label: 'Chão (U)', min: 0.1, max: 4, step: 0.05, unit: 'W/m²K',
    hint: 'Chão sobre o solo sem isolamento: 1,0. Perde para o solo, que está a 14 °C.' },
  { id: 'uWin', label: 'Vidros (U)', min: 0.5, max: 6, step: 0.1, unit: 'W/m²K',
    hint: 'Vidro simples: 5,0. Vidro duplo com argon: 2,2. O caixilho conta tanto como o vidro.' },
  { id: 'ach', label: 'Renovações de ar', min: 0, max: 2, step: 0.1, unit: '/h',
    hint: 'Quantas vezes o volume da casa troca de ar por hora. Caixilharia antiga: 0,7. Com VMC: 0,3.' },
  { id: 'hdd18', label: 'Graus-dia da época', min: 400, max: 3000, step: 10, unit: '°C·dia',
    hint: 'Porto 1 330, Lisboa 1 100, Bragança 2 000. Mede o frio do Inverno inteiro.' },
  { id: 'tbShare', label: 'Pontes térmicas', min: 0, max: 0.25, step: 0.01, unit: '%', pct: true,
    hint: 'Pilares, vigas e topos de laje, que não têm isolamento. Somam 10% das perdas de transmissão.' },
  ];
  if (cool) {
    list.push({
      id: 'shade', label: 'Sol que entra', min: 0.15, max: 1, step: 0.05, unit: '%', pct: true,
      hint: 'Fracção da radiação que chega aos vidros. Sem protecção é 100%. Com estores exteriores ou toldo desce aos 20 a 40%.',
    });
  }
  return list;
};

const EFF = [
  { id: 'cop', label: 'Bomba de calor', min: 1.5, max: 7, step: 0.1, unit: 'kWh/kWh',
    hint: 'Cada kWh eléctrico entrega esta energia em calor.' },
  { id: 'effGas', label: 'Caldeira a gás', min: 0.5, max: 1, step: 0.01, unit: '%', pct: true },
  { id: 'effWood', label: 'Recuperador de lenha', min: 0.3, max: 0.95, step: 0.01, unit: '%', pct: true },
  { id: 'effPellet', label: 'Salamandra de pellets', min: 0.4, max: 0.98, step: 0.01, unit: '%', pct: true },
  { id: 'effBut', label: 'Esquentador a butano', min: 0.4, max: 0.98, step: 0.01, unit: '%', pct: true },
  { id: 'effFire', label: 'Lareira aberta', min: 0.02, max: 0.4, step: 0.01, unit: '%', pct: true },
];

// No Verao a maquina muda, a energia e sempre electricidade.
const EFFC = [
  { id: 'eer', label: 'Ar condicionado', min: 1.5, max: 6, step: 0.1, unit: 'kWh/kWh',
    hint: 'Cada kWh eléctrico tira esta energia de calor da casa. Um split recente anda nos 3,0 a 3,5; a etiqueta SEER, que é sazonal, dá mais.' },
  { id: 'eerHp', label: 'Bomba de calor', min: 1.5, max: 6, step: 0.1, unit: 'kWh/kWh',
    hint: 'A mesma máquina do Inverno, a funcionar ao contrário: tira calor à casa e atira-o para a rua.' },
  { id: 'eerOld', label: 'A/C antigo', min: 1.2, max: 4, step: 0.1, unit: 'kWh/kWh',
    hint: 'Unidade de janela ou aparelho com muitos anos. Faz o mesmo com mais electricidade.' },
];

const PRICES = [
  { key: 'el', label: 'Electricidade', unit: '€/kWh', dec: 4 },
  { key: 'gas', label: 'Gás natural', unit: '€/kWh', dec: 3 },
  { key: 'wood', label: 'Lenha', unit: '€/kg', dec: 2 },
  { key: 'pellet', label: 'Pellets', unit: '€/kg', dec: 2 },
  { key: 'butane', label: 'Botija de butano', unit: '€/botija', dec: 2 },
];

const inputs = {};

function ctlText(c, v) {
  if (c.pct) return fmt(v * 100, 0);
  return fmt(v, autoDec(v));
}

function makeCtl(c, host) {
  const row = document.createElement('div');
  row.className = 'ctl';
  row.innerHTML = `
    <div class="ctl-top">
      <label class="ctl-label" for="c-${c.id}">${c.label}</label>
      <span class="ctl-val"><span data-v></span><em>${c.unit || ''}</em></span>
    </div>
    <div class="range">
      ${c.band ? '<div class="iso-band"></div>' : ''}
      <input type="range" id="c-${c.id}" min="${c.min}" max="${c.max}" step="${c.step}" value="${state[c.id]}">
    </div>
    ${c.hint ? `<p class="ctl-hint">${c.hint}</p>` : ''}`;
  const input = $('input', row);
  const out = $('[data-v]', row);
  const band = $('.iso-band', row);
  if (band) {
    const left = ((c.band[0] - c.min) / (c.max - c.min)) * 100;
    const width = ((c.band[1] - c.band[0]) / (c.max - c.min)) * 100;
    band.style.left = left + '%';
    band.style.width = width + '%';
  }
  inputs[c.id] = { input, out, c };
  syncCtl(c.id);
  input.addEventListener('input', () => {
    state[c.id] = parseFloat(input.value);
    syncCtl(c.id);
    render();
  });
  // Se a temperatura da rua passar a interior, o modo muda. Reconstroi o
  // painel no fim do arrasto, nao a meio, para nao matar o proprio slider.
  input.addEventListener('change', () => {
    const m = modeOf(state);
    if (m !== uiMode) { buildControls(m); render(); }
  });
  host.appendChild(row);
}

function syncCtl(id) {
  const ref = inputs[id];
  if (!ref) return;
  const { input, out, c } = ref;
  const v = state[id];
  input.value = v;
  const p = ((v - c.min) / (c.max - c.min)) * 100;
  input.style.setProperty('--p', p + '%');
  out.textContent = ctlText(c, v);
}

function makePrice(p, host) {
  const row = document.createElement('div');
  row.className = 'price';
  row.innerHTML = `
    <label for="p-${p.key}">${p.label}</label>
    <span class="in"><input id="p-${p.key}" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" value="${String(state.prices[p.key]).replace('.', ',')}"><span class="u">${p.unit}</span></span>`;
  const input = $('input', row);
  inputs['p-' + p.key] = { input };
  const commit = () => {
    const v = parseFloat(input.value.replace(/\s/g, '').replace(',', '.'));
    if (Number.isFinite(v)) {
      state.prices[p.key] = clamp(v, 0.0001, 1000);
      input.value = String(state.prices[p.key]).replace('.', ',');
      render();
    } else {
      input.value = String(state.prices[p.key]).replace('.', ',');
    }
  };
  input.addEventListener('change', commit);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { commit(); input.blur(); } });
  host.appendChild(row);
}

// Barra de estacao no topo do painel: muda o par de temperaturas de referencia.
function setSeason(target) {
  Object.assign(state, SEASON[target]);
  if (target === 'cool') state.shade = 1;
  buildControls(target);
  render();
}

function seasonBar(mode) {
  const wrap = document.createElement('div');
  wrap.className = 'season';
  wrap.setAttribute('role', 'group');
  wrap.setAttribute('aria-label', 'Estação do ano');
  wrap.innerHTML = '<button type="button" data-season="heat">Inverno</button><button type="button" data-season="cool">Verão</button>';
  wrap.querySelectorAll('button').forEach((b) => {
    b.setAttribute('aria-pressed', b.dataset.season === mode ? 'true' : 'false');
    b.addEventListener('click', () => setSeason(b.dataset.season));
  });
  return wrap;
}

// Reconstroi os controlos quando a estacao muda: no Verao o painel dos
// aparelhos nao tem caldeiras nem lareiras, tem EER.
let uiMode = null;

function buildControls(mode) {
  uiMode = mode;
  ['ctls-casa', 'ctls-env', 'ctls-eff'].forEach((id) => {
    const h = document.getElementById(id);
    if (h) h.replaceChildren();
  });
  Object.keys(inputs).forEach((k) => { if (!k.startsWith('p-')) delete inputs[k]; });
  const casa = $('#ctls-casa');
  if (casa) {
    casa.appendChild(seasonBar(mode));
    CASA(mode).forEach((c) => makeCtl(c, casa));
  }
  ENV(mode).forEach((c) => makeCtl(c, $('#ctls-env')));
  (mode === 'cool' ? EFFC : EFF).forEach((c) => makeCtl(c, $('#ctls-eff')));
}

buildControls(modeOf(state));
PRICES.forEach((p) => makePrice(p, $('#prices')));

// O interruptor da capa e o do painel fazem o mesmo.
const seasonTop = $('#seasonTop');
if (seasonTop) {
  seasonTop.querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', () => setSeason(b.dataset.season));
  });
}

/* ---------- caixa fixa das variaveis ---------- */
const dock = $('#dock');
const dockBody = $('#dockBody');
const dockToggle = $('#dockToggle');
const scrim = $('#scrim');
const setDock = (open) => {
  dock.dataset.open = open ? 'true' : 'false';
  dockToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  dockBody.hidden = !open;
  if (scrim) scrim.hidden = !open;
};
setDock(false);
dockToggle.addEventListener('click', () => setDock(dockBody.hidden));
if (scrim) scrim.addEventListener('click', () => setDock(false));
document.addEventListener('pointerdown', (e) => {
  if (!dockBody.hidden && !dock.contains(e.target)) setDock(false);
});
const panes = [...document.querySelectorAll('.dock-tabs [data-pane]')];
panes.forEach((b) => b.addEventListener('click', () => {
  panes.forEach((x) => x.setAttribute('aria-selected', x === b ? 'true' : 'false'));
  document.querySelectorAll('.dock-pane').forEach((p) => { p.hidden = p.id !== `pane-${b.dataset.pane}`; });
}));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !dockBody.hidden) { setDock(false); dockToggle.focus(); }
});
const mbUp = document.querySelector('.mb-up');
if (mbUp) mbUp.addEventListener('click', (e) => { e.preventDefault(); setDock(true); dockToggle.focus(); });

/* ---------- chips ---------- */
const chipHost = $('#chips');
const SYS_NAMES = {
  hp: 'Bomba de calor', wood: 'Lenha', pellet: 'Pellets', gas: 'Gás natural',
  el: 'Electricidade', but: 'Butano', fire: 'Lareira',
  ac: 'Ar condicionado', old: 'A/C antigo',
};
const CHIPS = {
  heat: ['hp', 'wood', 'pellet', 'gas', 'el', 'but', 'fire'],
  cool: ['ac', 'hp', 'old'],
};
let chipsMode = null;

function buildChips(mode) {
  if (chipsMode === mode) return;
  chipHost.replaceChildren();
  CHIPS[mode].forEach((id) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.sys = id;
    b.textContent = SYS_NAMES[id];
    b.addEventListener('click', () => {
      if (mode === 'cool') sysCool = id;
      else sysHeat = id;
      render();
    });
    chipHost.appendChild(b);
  });
  chipHost.setAttribute('aria-label', mode === 'cool' ? 'Aparelho de arrefecimento' : 'Fonte de calor');
  chipsMode = mode;
}

function syncAll() {
  const m = modeOf(state);
  [...CASA(m), ...ENV(m), ...(m === 'cool' ? EFFC : EFF)].forEach((c) => syncCtl(c.id));
}

/* ---------- presets ---------- */
const presetButtons = [...document.querySelectorAll('[data-preset]')];
presetButtons.forEach((b) => b.addEventListener('click', () => {
  Object.assign(state, PRESETS[b.dataset.preset]);
  syncAll();
  render();
}));

$('#reset').addEventListener('click', () => {
  state = { ...DEFAULTS, prices: { ...DEFAULTS.prices } };
  sysHeat = 'el';
  sysCool = 'ac';
  buildControls(modeOf(state));
  PRICES.forEach((p) => { inputs['p-' + p.key].input.value = String(state.prices[p.key]).replace('.', ','); });
  render();
});

/* ---------- ligacao e barra fixa ---------- */
const shareBtn = $('#share');
shareBtn.addEventListener('click', async () => {
  const url = location.href;
  let ok = true;
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ok = document.execCommand('copy');
    ta.remove();
  }
  if (!ok) return;
  shareBtn.textContent = 'Link copiado';
  shareBtn.classList.add('done');
  setTimeout(() => { shareBtn.textContent = 'Copiar link'; shareBtn.classList.remove('done'); }, 1800);
});

const minibar = $('#minibar');
const capa = $('#capa');
if ('IntersectionObserver' in window && capa) {
  new IntersectionObserver(([e]) => {
    const past = !e.isIntersecting;
    document.body.classList.toggle('past', past);
    minibar.setAttribute('aria-hidden', past ? 'false' : 'true');
  }, { threshold: 0 }).observe(capa);
}

/* ---------- desenho ---------- */
const NS = 'http://www.w3.org/2000/svg';
function svgEl(name, attrs) {
  const el = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

function arrow(g, x1, y1, x2, y2, w) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const head = 14 + w * 0.5;
  const bx = x2 - ux * head, by = y2 - uy * head;
  if (len > head) {
    g.appendChild(svgEl('line', {
      x1, y1, x2: bx, y2: by, stroke: '#b3312d', 'stroke-width': w, 'stroke-linecap': 'butt',
    }));
  }
  const px = -uy, py = ux;
  const hh = Math.max(w * 0.62, 4.5);
  g.appendChild(svgEl('polygon', {
    points: `${x2},${y2} ${bx + px * hh},${by + py * hh} ${bx - px * hh},${by - py * hh}`,
    fill: '#b3312d',
  }));
}

function wave(g, x1, y1, x2, y2, w) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len, px = -uy, py = ux;
  const head = 16 + w * 0.5, end = Math.max(len - head, 1);
  const amp = 6 + w * 0.3, n = 3, seg = end / n;
  let d = `M${x1},${y1}`;
  for (let k = 0; k < n; k++) {
    const ax = x1 + ux * k * seg, ay = y1 + uy * k * seg;
    const bx2 = x1 + ux * (k + 1) * seg, by2 = y1 + uy * (k + 1) * seg;
    const sgn = k % 2 === 0 ? 1 : -1;
    d += ` Q${(ax + bx2) / 2 + px * amp * sgn},${(ay + by2) / 2 + py * amp * sgn} ${bx2},${by2}`;
  }
  g.appendChild(svgEl('path', { d, fill: 'none', stroke: '#b3312d', 'stroke-width': w, 'stroke-linecap': 'round' }));
  const hh = Math.max(w * 0.62, 4.5);
  const tx = x1 + ux * end, ty = y1 + uy * end;
  g.appendChild(svgEl('polygon', {
    points: `${x2},${y2} ${tx + px * hh},${ty + py * hh} ${tx - px * hh},${ty - py * hh}`,
    fill: '#b3312d',
  }));
}

function drawHouse(r) {
  const g = $('#arrows');
  const labels = $('#labels');
  g.replaceChildren();
  labels.replaceChildren();

  const cool = r.mode === 'cool';
  const ids = Object.keys(EL);
  const maxW = Math.max(...ids.map((k) => Math.abs(r.losses[k])), 1);

  for (const k of ids) {
    const def = EL[k];
    const v = r.losses[k];
    const w = Math.max(2.5, (22 * Math.abs(v)) / maxW);
    // No Inverno o calor sai, e a seta vai de dentro para fora. No Verao entra,
    // e a seta inverte; o chao continua a ser uma saida e mantem o sentido.
    const inward = cool && v > 0;
    const [x1, y1, x2, y2] = inward
      ? [def.b[0], def.b[1], def.a[0], def.a[1]]
      : [def.a[0], def.a[1], def.b[0], def.b[1]];
    if (def.wave) wave(g, x1, y1, x2, y2, w);
    else arrow(g, x1, y1, x2, y2, w);

    labels.appendChild(svgEl('circle', { cx: def.badge[0], cy: def.badge[1], r: 19, fill: '#1a1a1a', class: 'lbl-dot' }));
    const n = svgEl('text', {
      x: def.badge[0], y: def.badge[1] + 1, 'text-anchor': 'middle', 'dominant-baseline': 'middle',
      'font-family': 'Inter, sans-serif', 'font-size': 19, 'font-weight': 700, fill: '#F6F4F1', class: 'lbl-num',
    });
    n.textContent = def.num;
    labels.appendChild(n);
  }

  $('#tOut').textContent = `${fmt(state.tOut, autoDec(state.tOut))} °C na rua`;
  $('#tIn').textContent = `${fmt(state.tIn, autoDec(state.tIn))} °C`;
  $('#houseCap').innerHTML = cool
    ? `<b>${fmt(r.qGross / 1000, 2)} kW</b> de calor entram, o chão absorve <b>${fmt(-r.losses.floor / 1000, 2)} kW</b> e ficam <b>${fmt(r.qNet / 1000, 2)} kW</b> a tirar.`
    : `<b>${fmt(r.qGross / 1000, 2)} kW</b> brutos, <b>${fmt(r.qNet / 1000, 2)} kW</b> a fornecer depois dos ganhos internos.`;
}

/* ---------- tabelas ---------- */
const LOSS_NAMES = {
  roof: 'Telhado', walls: 'Paredes', win: 'Janelas',
  floor: 'Chão', air: 'Ar que entra', tb: 'Pontes térmicas', gains: 'Ocupantes e aparelhos',
};

const LEAK_TINT = ['#B3312D', '#C24A45', '#D06A63', '#DC8A82', '#E7AAA2', '#F0C7C0', '#F7DCD6'];

function drawLosses(r) {
  const host = $('#lossList');
  host.replaceChildren();
  const bar = $('#leakBar');
  bar.replaceChildren();
  const cool = r.mode === 'cool';

  const entries = Object.keys(r.losses)
    .map((k) => [k, r.losses[k]])
    .sort((a, b) => (EL[a[0]] ? EL[a[0]].num : 99) - (EL[b[0]] ? EL[b[0]].num : 99));

  // No Verao as percentagens sao sobre o que entra, e o chao desconta-se a parte.
  const pos = entries.map(([, w]) => (cool && w < 0 ? 0 : w));
  const total = pos.reduce((s, w) => s + w, 0);

  // percentagens inteiras que somam 100 (maior resto)
  const raw = pos.map((w) => (total > 0 ? (100 * w) / total : 0));
  const pct = raw.map(Math.floor);
  const rem = total > 0 ? 100 - pct.reduce((a, b) => a + b, 0) : 0;
  raw
    .map((v, i) => [v - Math.floor(v), i])
    .filter(([, i]) => pos[i] > 0)
    .sort((a, b) => b[0] - a[0])
    .slice(0, Math.max(0, rem))
    .forEach(([, i]) => { pct[i] += 1; });

  entries.forEach(([k, w], i) => {
    if (pos[i] > 0) {
      const seg = document.createElement('div');
      seg.className = 'seg ' + (i < 2 ? 'on-dark' : 'on-light');
      seg.style.flex = `${Math.max(pct[i], 0.4)} 1 0`;
      seg.style.background = LEAK_TINT[i] || LEAK_TINT[6];
      if (pct[i] >= 8) {
        const s = document.createElement('span');
        s.textContent = `${pct[i]}%`;
        seg.appendChild(s);
      }
      bar.appendChild(seg);
    }

    const li = document.createElement('li');
    const num = EL[k] ? EL[k].num : '·';
    li.innerHTML = `
      <span class="n">${num}</span>
      <span class="nm">${LOSS_NAMES[k]}</span>
      <span class="w">${fmt(w, 0)} W</span>
      <span class="pc">${cool && w < 0 ? '—' : `${pct[i]}%`}</span>`;
    host.appendChild(li);
  });

  $('#leakSum').innerHTML = cool
    ? `<b>${fmt(r.qGross / 1000, 2)} kW</b> entram, o chão absorve <b>${fmt(-r.losses.floor / 1000, 2)} kW</b>: ficam <b>${fmt(r.qNet / 1000, 2)} kW</b> para o aparelho tirar.`
    : `<b>${fmt(r.qGross / 1000, 2)} kW</b> brutos, menos <b>${fmt(r.gains, 0)} W</b> de ganhos internos: <b>${fmt(r.qNet / 1000, 2)} kW</b> a fornecer.`;
}

// O que e esta fonte, em duas linhas. Para quem nunca ouviu falar de COP.
function srcNoteText(id) {
  switch (id) {
    case 'hp': return state.tIn - state.tOut < 0
      ? `É a mesma bomba de calor do Inverno, com o ciclo invertido: em vez de trazer calor da rua, tira-o da casa e entrega-o ao ar de fora. Cada kWh de electricidade move ${fmt(state.eerHp, 1)} kWh de calor.`
      : `Não queima nada: tira calor ao ar de fora e entrega-o dentro de casa. Cada kWh de electricidade põe ${fmt(state.cop, 1)} kWh de calor na sala, e é por isso que o rendimento passa dos 100%.`;
    case 'ac': return `Tira calor à casa e atira-o para a rua. Cada kWh de electricidade tira ${fmt(state.eer, 1)} kWh de calor, e é por isso que o rendimento passa dos 100%.`;
    case 'old': return `Unidade antiga, de janela ou sem inverter: faz o mesmo com ${fmt(state.eerOld, 1)} kWh de frio por kWh, quase metade do que um split recente consegue.`;
    case 'el': return 'Toda a electricidade se transforma em calor, por isso rende 100%. É o sistema mais barato de instalar e o mais caro de usar.';
    case 'gas': return `Queima gás numa caldeira. ${fmt((1 - state.effGas) * 100, 0)}% do combustível sai pela chaminé sem aquecer a casa.`;
    case 'wood': return `Lenha num recuperador fechado, que aproveita ${fmt(state.effWood * 100, 0)}% do que arde. Numa lareira aberta sobra ${fmt(state.effFire * 100, 0)}%.`;
    case 'pellet': return `Pellets prensados, queimados numa salamandra fechada com ${fmt(state.effPellet * 100, 0)}% de aproveitamento.`;
    case 'but': return `Gás em botija, queimado num esquentador ou num aquecedor com ${fmt(state.effBut * 100, 0)}% de aproveitamento.`;
    case 'fire': return `Lareira sem porta: ${fmt((1 - state.effFire) * 100, 0)}% do calor sobe pela chaminé.`;
    default: return '';
  }
}

/* ---------- equivalencias ---------- */
function drawEquiv(r) {
  const n = r.equiv.heaters;
  const host = $('#heaterUnits');
  host.replaceChildren();
  for (let i = 0; i < Math.min(n, 8); i++) {
    const u = document.createElement('i');
    u.textContent = '2 kW';
    host.appendChild(u);
  }
  $('#heaters').textContent = fmt(n, 0);
  $('#heatersUnit').textContent = r.mode === 'cool'
    ? 'para a hora de ponta'
    : n <= 1 ? 'ligado de cada vez' : 'ao mesmo tempo';
  const eqK = $('#eqK');
  if (eqK) eqK.textContent = r.mode === 'cool' ? 'Aparelhos de 2 kW' : 'Aquecedores de 2 kW';
  $('#heatText').textContent = r.mode === 'cool'
    ? r.qNet <= 0
      ? 'Com esta temperatura na rua, não é preciso arrefecer.'
      : `Em média a casa recebe ${fmt(r.qNet / 1000, 2)} kW, mas à hora de maior calor são ${fmt(r.qPeak, 2)} kW. Cada aparelho de 2 kW tira 2,00 kW, por isso são precisos ${word(n)}.`
    : !r.heating || r.qNet <= 0
      ? 'Com esta temperatura na rua, não é preciso aquecer.'
      : r.hrs >= 24
        ? `A casa perde ${fmt(r.qNet / 1000, 2)} kW contínuos. Cada aquecedor entrega 2,00 kW, por isso são precisos ${word(n)} ligados ao mesmo tempo.`
        : `A casa perde ${fmt(r.qNet / 1000, 2)} kW contínuos, mas com ${fmt(r.hrs, 0)} h por dia o sistema tem de entregar, em média, ${fmt(r.qPeak, 2)} kW durante essas horas: são ${word(n)} aquecedores de 2 kW.`;

  const count = Math.max(0, Math.round(r.equiv.laundry));
  const grid = $('#laundryGrid');
  grid.replaceChildren();
  const shown = Math.min(count, 240);
  for (let i = 0; i < shown; i++) grid.appendChild(document.createElement('i'));
  $('#laundry').textContent = fmt(count, 0);

  const km = r.equiv.km;
  const scaleMax = Math.max(km, 300);
  const kline = $('#kmLine');
  kline.replaceChildren();
  const addDot = (frac, cls) => {
    const d = document.createElement('span');
    d.className = 'dot' + (cls ? ' ' + cls : '');
    d.style.left = `${100 * frac}%`;
    kline.appendChild(d);
  };
  addDot(0, '');
  addDot(Math.min(1, 275 / scaleMax), 'far');
  addDot(Math.min(1, km / scaleMax), 'end');

  const labels = $('#kmLabels');
  labels.replaceChildren();
  const put = (frac, text, cls) => {
    const s = document.createElement('span');
    s.textContent = text;
    s.style.left = `${100 * frac}%`;
    if (cls) s.className = cls;
    labels.appendChild(s);
  };
  put(0, 'Lisboa');
  put(Math.min(1, 275 / scaleMax), 'Faro · 275 km');
  if (km / scaleMax > 0.12 && km > 275) put(Math.min(1, km / scaleMax), `+${fmt(km - 275, 0)} km`);

  $('#kmText').textContent = km >= 275
    ? `Lisboa-Faro são 275 km. Sobram ${fmt(km - 275, 0)} km, a 18 kWh por 100 km.`
    : `Lisboa-Faro são 275 km. Esta energia dá ${fmt(km, 0)} km, sem chegar a Faro.`;
  $('#km').textContent = fmt(km, 0);

  $('#equivNote').textContent = `${fmt(r.eDay, 1)} kWh por dia`;
}

/* ---------- hipoteses ---------- */
function drawHyps(r) {
  if (r.mode === 'cool') { drawCoolHyps(r); return; }
  const n = state.occupants;
  const occ = fmt(n, autoDec(n));
  const pct = fmt((100 * r.gains) / (r.qGross || 1), 1);
  const partida = Math.abs(state.area - DEFAULTS.area) < 1e-9 && Math.abs(n - 2.5) < 1e-9
    && Math.abs(state.heatHrs - 24) < 1e-9;

  $('#hyp1').innerHTML = partida
    ? 'T3 de 80 m² num piso, construção anterior a 1990, 2,5 ocupantes. É o limite de baixo do escalão mais frequente do parque, 80 a 99 m² (19,6%, INE Censos 2021); 40,1% dos alojamentos têm entre 50 e 99 m².'
    : `Casa de <b>${fmt(state.area, 0)} m²</b> num piso, <b>${occ}</b> ocupantes e <b>${fmt(state.heatHrs, 0)} h</b> de aquecimento por dia. A casa de partida é um T3 de 80 m² com 2,5 ocupantes e 24 h.`;

  const gainSentence = n === 0
    ? `Sem ocupantes, os aparelhos e a luz (2,5 kWh por dia) somam <b>${fmt(r.gains, 0)} W</b>, ${pct}% das perdas.`
    : `${occ} ocupantes durante 15 h por dia e 2,5 kWh de aparelhos somam <b>${fmt(r.gains, 0)} W</b>, ${pct}% das perdas.`;
  const inertia = r.coastH != null && r.coastH >= 0.05
    ? `A construção guarda <b>${fmt(r.Cm, 2)} kWh por grau</b>: com o aquecimento desligado e ${fmt(state.tOut, autoDec(state.tOut))} °C na rua, a casa desce de ${fmt(state.tIn, autoDec(state.tIn))} para 17 °C em <b>${fmt(r.coastH, 1)} h</b>.`
    : `A construção guarda <b>${fmt(r.Cm, 2)} kWh por grau</b>. A ${fmt(state.tIn, autoDec(state.tIn))} °C dentro e ${fmt(state.tOut, autoDec(state.tOut))} °C na rua, não há descida até aos 17 °C para medir.`;
  const horas = state.heatHrs < 24
    ? ` Com ${fmt(state.heatHrs, 0)} h por dia, fica em média a <b>${fmt(r.tAvg, 1)} °C</b> e desce a <b>${fmt(r.tMin, 1)} °C</b> antes de o aquecimento voltar.`
    : ' A inércia atrasa o arrefecimento, não reduz a energia em regime contínuo.';
  $('#hyp2').innerHTML = `${gainSentence} ${inertia}${horas}`;

  $('#hyp3').innerHTML = `Temperatura do solo a 14 °C, <b>${fmt(state.ach, 1)}</b> renovações de ar por hora e pontes térmicas a <b>${fmt(state.tbShare * 100, 0)}%</b> da transmissão. Valores U de construção sem isolamento, estimados e não medidos.`;
}

// No Verao a hipotese que manda e o sol, nao a diferenca de temperatura.
function drawCoolHyps(r) {
  const n = state.occupants;
  const occ = fmt(n, autoDec(n));
  const partida = Math.abs(state.area - DEFAULTS.area) < 1e-9 && Math.abs(n - 2.5) < 1e-9
    && Math.abs(state.heatHrs - 24) < 1e-9;

  $('#hyp1').innerHTML = partida
    ? 'T3 de 80 m² num piso, construção anterior a 1990, 2,5 ocupantes. É o limite de baixo do escalão mais frequente do parque, 80 a 99 m² (19,6%, INE Censos 2021); 40,1% dos alojamentos têm entre 50 e 99 m².'
    : `Casa de <b>${fmt(state.area, 0)} m²</b> num piso, <b>${occ}</b> ocupantes e <b>${fmt(state.heatHrs, 0)} h</b> de aparelho por dia. A casa de partida é um T3 de 80 m² com 2,5 ocupantes.`;

  const total = r.solWin + r.solRoof + r.gains;
  $('#hyp2').innerHTML =
    `O sol entra com <b>${fmt(r.solWin, 0)} W</b> médios pelos <b>${fmt(r.geom.winArea, 1)} m²</b> de vidro. `
    + `O telhado, ao sol, conta como uma fonte de <b>${fmt(r.solRoof, 0)} W</b>. `
    + `Ocupantes e aparelhos somam <b>${fmt(r.gains, 0)} W</b>: ao todo, <b>${fmt(total, 0)} W</b> de calor a tirar. `
    + `Sem aparelho, a casa estabiliza a <b>${fmt(r.tEq, 1)} °C</b>.`;

  $('#hyp3').innerHTML =
    `Solo a 14 °C: o chão absorve <b>${fmt(-r.losses.floor, 0)} W</b> e é o único elemento que ajuda. `
    + `<b>${fmt(state.ach, 1)}</b> renovações de ar por hora e pontes térmicas a <b>${fmt(state.tbShare * 100, 0)}%</b>. `
    + `Sem protecção solar, entra <b>${fmt(state.shade * 100, 0)}%</b> da radiação que chega aos vidros. `
    + `Média de ${fmt(COOL.solDay, 1)} kWh/m² por dia num plano vertical (PVGIS), com ${fmt(state.tOut, autoDec(state.tOut))} °C na rua.`;
}

/* ---------- casas-tipo ---------- */
const SYS_LABEL = {
  el: 'Radiador eléctrico',
  gas: 'Caldeira a gás',
  wood: 'Recuperador a lenha',
  hp: 'Bomba de calor',
  ac: 'Ar condicionado',
  old: 'A/C antigo',
};

function drawTypes() {
  const host = $('#typeList');
  if (!host) return;
  const cool = modeOf(state) === 'cool';
  host.replaceChildren();
  TYPES.forEach((t) => {
    // No Verao a casa com bomba de calor ja tem maquina reversivel; as outras
    // precisam de comprar um split.
    const id = cool ? (t.sys === 'hp' ? 'hp' : 'ac') : t.sys;
    const r = compute({ ...DEFAULTS, ...t.s, tIn: state.tIn, tOut: state.tOut, heatHrs: state.heatHrs, shade: state.shade });
    const c = r.costs.find((x) => x.id === id) || r.costs[0];
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'trow';
    row.dataset.type = t.id;
    row.innerHTML = `
      <span class="nm"><b>${t.name}</b><small>${t.desc}</small></span>
      <span class="sys">${SYS_LABEL[id] || c.name}</span>
      <span class="kw">${fmt(r.qPeak, 2)} kW</span>
      <span class="d">${fmt(c.eurDay, 2)} €</span>
      <span class="m">${fmt(c.eurMonth, 0)} €</span>
      <span class="go">usar</span>`;
    row.addEventListener('click', () => {
      const keep = { tIn: state.tIn, tOut: state.tOut, heatHrs: state.heatHrs, shade: state.shade };
      state = { ...DEFAULTS, ...t.s, ...keep, prices: { ...DEFAULTS.prices } };
      if (cool) sysCool = id;
      else sysHeat = t.sys;
      buildControls(modeOf(state));
      PRICES.forEach((p) => { inputs['p-' + p.key].input.value = String(state.prices[p.key]).replace('.', ','); });
      render();
      document.getElementById('capa').scrollIntoView({ behavior: 'smooth' });
    });
    host.appendChild(row);
  });
}

/* ---------- escada 14,9 para a temperatura escolhida ---------- */
function drawLadder(r, c) {
  const host = $('#ladder');
  if (!host) return;
  if (r.mode === 'cool') { drawCoolLadder(r, c, host); return; }
  const tTop = state.tIn;
  const hi = compute({ ...state, tIn: tTop, heatHrs: 24 });
  const lo = compute({ ...state, tIn: LIT.tempBedroom, heatHrs: 24 });
  const real = LIT.realKwhDwelling;
  const pct = (e) => (hi.eSeason > 0 ? (100 * e) / hi.eSeason : 0);

  const row = (x) => {
    const el = document.createElement('div');
    el.className = `lrow ${x.cls}`;
    el.innerHTML = `<span class="lk"><b>${x.k}</b>${x.s}</span>
      <span class="lbar"><i style="width:${(100 * x.e) / Math.max(hi.eSeason, 1)}%"></i></span>
      <span class="lv">${fmt(x.e / 1000, 1)} MWh</span>
      <span class="lp">${fmt(pct(x.e), 0)}%</span>
      <span class="lc">${fmt(x.eur, 0)} €</span>`;
    return el;
  };
  const hiEur = hi.costs.find((x) => x.id === c.id).eurSeason;
  const loEur = lo.costs.find((x) => x.id === c.id).eurSeason;
  const realEur = (real / c.eff) * c.price;
  const tTopTxt = fmt(tTop, autoDec(tTop));
  const rows = [
    { k: `Casa toda a ${tTopTxt}\u00A0°C`,
      s: Math.abs(tTop - ISO.low) < 1e-9 ? 'mínimo de conforto, ISO 7730, 24 h por dia' : 'a temperatura que escolheste, 24 h por dia',
      e: hi.eSeason, eur: hiEur, cls: 'is-top' },
    { k: `Casa toda a ${fmt(LIT.tempBedroom, 1)}\u00A0°C`, s: 'temperatura média medida nos quartos', e: lo.eSeason, eur: loEur, cls: '' },
    { k: 'Consumo real medido', s: '1 430 kWh por ano, energia final', e: real, eur: realEur, cls: 'is-real' },
  ];

  const head = document.createElement('div');
  head.className = 'lhead';
  head.innerHTML = '<span></span><span></span><span>MWh por época</span><span>%</span><span>€ por época</span>';

  host.replaceChildren(head, ...rows.map(row));

  const dE = hi.eSeason - lo.eSeason;
  const dEur = hiEur - loEur;
  $('#ldelta').innerHTML = dE < 1
    ? `A casa toda a ${tTopTxt} °C pede o mesmo ou menos do que a ${fmt(LIT.tempBedroom, 1)} °C: não há degrau a somar.`
    : `Para subir a casa toda de ${fmt(LIT.tempBedroom, 1)} para ${tTopTxt} °C faltam <b>${fmt(dE / 1000, 1)} MWh</b> e <b>${fmt(dEur, 0)} €</b> por época.`;
  $('#lnote').textContent = 'O consumo real é energia final, cobrado ao preço da fonte escolhida. As duas primeiras linhas supõem a casa inteira à mesma temperatura, 24 h por dia. '
    + 'Uma média de 14,9 °C obtém-se aquecendo uma sala de cada vez e deixando os quartos perto da temperatura da rua. O consumo médio é anual e acontece todo na época de aquecimento.';
}

// No Verao a escada nao tem consumo real: o que existe e a casa sem aparelho.
function drawCoolLadder(r, c, host) {
  const tIn = state.tIn;
  const tInTxt = fmt(tIn, autoDec(tIn));
  const tEqTxt = fmt(r.tEq, 1);
  const eurHi = c.eurSeason;

  const row = (x) => {
    const el = document.createElement('div');
    el.className = `lrow ${x.cls}`;
    el.innerHTML = `<span class="lk"><b>${x.k}</b>${x.s}</span>
      <span class="lbar"><i style="width:${r.eSeason > 0 ? (100 * x.e) / r.eSeason : 0}%"></i></span>
      <span class="lv">${fmt(x.e / 1000, 1)} MWh</span>
      <span class="lp">${fmt(r.eSeason > 0 ? (100 * x.e) / r.eSeason : 0, 0)}%</span>
      <span class="lc">${fmt(x.eur, 0)} €</span>`;
    return el;
  };

  const head = document.createElement('div');
  head.className = 'lhead';
  head.innerHTML = '<span></span><span></span><span>MWh por Verão</span><span>%</span><span>€ por Verão</span>';

  host.replaceChildren(head,
    row({
      k: `Casa toda a ${tInTxt}\u00A0°C`,
      s: Math.abs(tIn - ISO.sHigh) < 1e-9 ? 'topo da banda de conforto, ISO 7730, 24 h por dia' : 'a temperatura que escolheste, 24 h por dia',
      e: r.eSeason, eur: eurHi, cls: 'is-top',
    }),
    row({
      k: `Casa sem aparelho, a ${tEqTxt}\u00A0°C`,
      s: 'onde a casa para sozinha com o sol e os ganhos internos',
      e: 0, eur: 0, cls: 'is-real',
    }));

  $('#ldelta').innerHTML =
    `Baixar a casa de <b>${tEqTxt} °C</b>, onde ela fica sem aparelho, para <b>${tInTxt} °C</b> custa <b>${fmt(r.eSeason / 1000, 1)} MWh</b> e <b>${fmt(eurHi, 0)} €</b> por Verão.`;
  $('#lnote').textContent = `A temperatura de equilíbrio é a que resolve o balanço com o sol, os ocupantes e a envolvente: com ${fmt(state.tOut, autoDec(state.tOut))} °C na rua, a casa sem ar condicionado estabiliza aí. `
    + 'Um aparelho arrefece a divisão onde está montado. Manter a casa toda exige um aparelho por divisão ou condutas.';
}

/* ---------- o deficit ---------- */
function setLedger(o) {
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('lgK1', o.k1); set('lgNeed', o.v1); set('lgU1', o.u1); set('lgNeedEur', o.s1 || '');
  set('lgK2', o.k2); set('lgReal', o.v2); set('lgU2', o.u2); set('lgRealEur', o.s2 || '');
  set('lgK3', o.k3); set('lgGap', o.v3); set('lgU3', o.u3); set('lgGapEur', o.s3 || '');
  ['lgNeedEur', 'lgRealEur', 'lgGapEur'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.style.display = el.textContent ? '' : 'none';
  });
  const ops = o.ops !== false;
  ['lgOp1', 'lgOp2'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.style.display = ops ? '' : 'none';
  });
}

function setFigs(cool) {
  const host = $('#realFigs');
  if (!host) return;
  host.innerHTML = cool
    ? `<li><b>${fmt(LIT.acShare, 1)}%</b><span>dos alojamentos têm ar condicionado (INE, Censos 2021)</span></li>
       <li><b>${fmt(100 - LIT.acShare, 1)}%</b><span>não têm. Nesses, o aparelho que aquece no Inverno não arrefece no Verão</span></li>
       <li><b>${fmt(COOL.tOutRef, 1)} °C</b><span>média das máximas de Agosto em Lisboa (IPMA, 1991-2020). É o dia de referência desta conta</span></li>`
    : `<li><b>5%</b><span>da necessidade teórica, estimativa para o parque português (Magalhães &amp; Leal, 2014)</span></li>
       <li><b>${fmt(LIT.tempBedroom, 1)} °C</b><span>temperatura média dos quartos no inverno, medida em 141 alojamentos do Norte (Magalhães, Leal &amp; Horta, 2016)</span></li>
       <li><b>${fmt(LIT.cold2024, 1)}%</b><span>das pessoas não conseguiram manter a casa quente em 2024. Em 2023 eram ${fmt(LIT.cold2023, 1)}%, o valor mais alto da UE (Eurostat)</span></li>`;
}

function drawDeficit(r, c) {
  if (r.mode === 'cool') { drawCoolDeficit(r, c); return; }
  $('#realK').textContent = 'O défice';
  setFigs(false);
  const need = r.eSeason;
  const needR = Math.round(need / 100) * 100;
  const needEur = Math.round(need * c.eurKwh);
  const real = LIT.realKwhDwelling;
  const realEur = Math.round(real * c.eurKwh);
  const gap = Math.max(0, needR - real);
  const gapEur = Math.max(0, needEur - realEur);
  const tTxt = fmt(state.tIn, autoDec(state.tIn));
  const hTxt = fmt(state.heatHrs, 0);
  const pct = need > 0 ? (100 * real) / need : 0;

  const h2 = $('#real-h');
  const lede = $('#defLede');
  const regime = r.hrs >= 24
    ? `A casa toda a <b>${tTxt} °C</b>, <b>${hTxt} h</b> por dia`
    : `A casa a <b>${tTxt} °C</b> durante <b>${hTxt} h</b> por dia, <b>${fmt(r.tAvg, 1)} °C</b> em média`;

  if (need <= 0) {
    h2.textContent = `A rua está acima de ${tTxt} °C: a casa não perde calor`;
    lede.innerHTML = `Com ${fmt(state.tOut, autoDec(state.tOut))} °C na rua e ${tTxt} °C dentro, não há calor a pedir. ` +
      `O consumo médio de ${fmt(real, 0)} kWh por ano mede-se num país onde os quartos passam o Inverno a ${fmt(LIT.tempBedroom, 1)} °C.`;
  } else if (gap <= 0) {
    h2.textContent = `A esta temperatura a casa pede ${fmt(needR, 0)} kWh, menos do que o país gasta`;
    lede.innerHTML = `${regime}: <b>${fmt(needR, 0)} kWh</b> por época, contra os <b>${fmt(real, 0)} kWh</b> do consumo médio. Não há défice com estas variáveis.`;
  } else {
    h2.innerHTML = `Faltam <span id="defKwh">${fmt(gap, 0)}</span> kWh, ou <span id="defEur">${fmt(gapEur, 0)}</span> €, para esta casa ter conforto`;
    lede.innerHTML = `${regime}: <b>${fmt(needR, 0)} kWh</b> por época. ` +
      `O consumo médio por alojamento, medido em Portugal, é <b>${fmt(real, 0)} kWh</b>. O que falta é o défice.`;
  }

  setLedger({
    k1: 'A casa pede', v1: fmt(needR, 0), u1: 'kWh por época', s1: `${fmt(needEur, 0)} €`,
    k2: 'A casa média gasta', v2: fmt(real, 0), u2: 'kWh por época', s2: `${fmt(realEur, 0)} €`,
    k3: 'Défice', v3: fmt(gap, 0), u3: 'kWh por época', s3: `${fmt(gapEur, 0)} €`,
    ops: true,
  });

  $('#defNote').innerHTML =
    `Euros à fonte escolhida: <b>${c.name}</b>, ${fmt(c.eurKwh, 4)} € por kWh útil. ` +
    `O consumo médio por alojamento cobre <b>${fmt(pct, 1)}%</b> do que a casa pede; o resto é o défice. ` +
    `Aquecer uma sala de cada vez, como faz a maioria, é o que dá os ${fmt(LIT.tempBedroom, 1)} °C medidos nos quartos.`;
}

// No Verao o deficit nao se mede contra um consumo: mede-se contra quem tem
// aparelho. A comparacao que interessa e com o Inverno da mesma casa.
function drawCoolDeficit(r, c) {
  $('#realK').textContent = 'Sem ar condicionado';
  setFigs(true);
  const needR = Math.round(r.eSeason / 100) * 100;
  const needEur = Math.round(r.eSeason * c.eurKwh);
  const tTxt = fmt(state.tIn, autoDec(state.tIn));
  const tOutTxt = fmt(state.tOut, autoDec(state.tOut));
  const hTxt = fmt(r.hrs, 0);

  $('#real-h').textContent =
    `Arrefecer esta casa pede ${fmt(needR, 0)} kWh e ${fmt(needEur, 0)} € por Verão`;
  $('#defLede').innerHTML =
    `A casa toda a <b>${tTxt} °C</b> com <b>${tOutTxt} °C</b> na rua, <b>${hTxt} h</b> por dia: <b>${fmt(needR, 0)} kWh</b> de calor a tirar. ` +
    `Sem aparelho, a casa estabiliza a <b>${fmt(r.tEq, 1)} °C</b>. Só <b>${fmt(LIT.acShare, 1)}%</b> dos alojamentos têm ar condicionado.`;

  setLedger({
    k1: 'Sem aparelho, a casa estabiliza a', v1: fmt(r.tEq, 1), u1: '°C',
    s1: '',
    k2: 'Conforto, topo da ISO 7730', v2: fmt(state.tIn, autoDec(state.tIn)), u2: '°C', s2: '',
    k3: 'Falta baixar', v3: fmt(r.tEq - state.tIn, 1), u3: '°C',
    s3: `${fmt(needR, 0)} kWh · ${fmt(needEur, 0)} €`,
    ops: true,
  });

  const heatRef = compute({ ...state, tIn: ISO.low, tOut: DEFAULTS.tOut });
  const ratio = r.eSeason > 0 ? heatRef.eSeason / r.eSeason : 0;
  $('#defNote').innerHTML =
    `Euros à máquina escolhida: <b>${c.name}</b>, ${fmt(c.eurKwh, 4)} € por kWh de frio, ` +
    `que são ${fmt(c.price, 4)} € de electricidade a dividir por ${fmt(c.eff, 1)}. ` +
    `No Inverno, a esta mesma casa a 20 °C, o modelo pede <b>${fmt(heatRef.eSeason / 1000, 1)} MWh</b> por época, ` +
    `<b>${fmt(ratio, 1)} vezes</b> o calor que ela precisa de perder no Verão.`;
}

/* ---------- render principal ---------- */
function render() {
  const r = compute(state);
  const mode = r.mode;
  const cool = mode === 'cool';
  buildChips(cool ? 'cool' : 'heat');
  const c = r.costs.find((x) => x.id === sysFor(mode)) || r.costs[0];

  const hrs = state.heatHrs;
  const tTxt = fmt(state.tIn, autoDec(state.tIn));
  const oTxt = fmt(state.tOut, autoDec(state.tOut));
  $('#h1Verb').textContent = cool ? 'Arrefecer' : hrs >= 24 ? 'Manter' : 'Aquecer';
  $('#h1Ti').textContent = tTxt;
  $('#h1Hrs').textContent = fmt(hrs, 0);
  $('#h1HrsWrap').hidden = false;
  $('#eurMonth').textContent = fmt(c.eurMonth, 0);

  const base = `Moradia de ${fmt(state.area, 0)} m² úteis num piso, construção anterior a 1990, ${tTxt} °C dentro e ${oTxt} °C na rua.`;
  $('#deck').textContent = cool
    ? `${base} A rua está mais quente do que a casa, por isso o calor entra e há que o tirar. A conta supõe a casa toda à mesma temperatura, ${fmt(hrs, 0)} h por dia.`
    : hrs >= 24
      ? `${base} O valor de partida. A conta supõe a casa toda à mesma temperatura, 24 h por dia.`
      : `${base} A conta supõe a casa toda à mesma temperatura, ${fmt(hrs, 0)} h por dia; nas restantes, arrefece.`;

  const note = $('#avgNote');
  if (hrs < 24 && (r.heating || cool)) {
    note.hidden = false;
    note.innerHTML = cool
      ? `Com ${fmt(hrs, 0)} h por dia, a casa fica em média a <b>${fmt(r.tAvg, 1)} °C</b> e sobe a <b>${fmt(r.tMax, 1)} °C</b> antes de o aparelho voltar.`
      : `Com ${fmt(hrs, 0)} h por dia, a casa fica em média a <b>${fmt(r.tAvg, 1)} °C</b> e desce a <b>${fmt(r.tMin, 1)} °C</b> antes de o aquecimento voltar.`;
  } else {
    note.hidden = true;
  }

  $('#fonteK').textContent = cool ? 'Aparelho' : 'Fonte de calor';
  $('#fonteNote').textContent = cool
    ? 'No Verão só há uma energia a comprar, a electricidade. O que muda é a máquina que a usa para tirar calor de casa.'
    : 'Os kWh de calor são os mesmos em qualquer fonte. Muda quanto custa cada kWh útil, e com ele a factura.';
  $('#heroSys').textContent = c.name;
  const sn = $('#srcNote');
  if (sn) sn.textContent = srcNoteText(c.id);
  $('#dockSum').textContent = `${fmt(state.area, 0)} m² · ${tTxt} °C · ${SYS_NAMES[c.id]}`;
  $('#heroSysRate').textContent = `${fmt(c.eurKwh, 4)} € por kWh ${cool ? 'de frio' : 'útil'}`;
  $('#eurDay').textContent = fmt(c.eurDay, 2);
  $('#eurSeason').textContent = fmt(c.eurSeason, 0);
  $('#mbSys').textContent = c.name;
  $('#mbDay').textContent = fmt(c.eurDay, 2);
  $('#mbMonth').textContent = fmt(c.eurMonth, 0);
  $('#qLabel').textContent = cool
    ? 'Potência a tirar'
    : hrs >= 24 ? 'Potência a fornecer' : 'Potência média no período';
  $('#qNet').textContent = fmt(hrs >= 24 ? r.qNet / 1000 : r.eDay / hrs, 2);
  $('#eDay').textContent = fmt(r.eDay, 1);
  $('#eSeason').textContent = fmt(r.eSeason / 1000, 1);
  $('#eM2').textContent = fmt(r.eSeasonM2, 0);
  $('#sDayK').textContent = cool ? 'Por dia de Verão' : 'Por dia';
  $('#sSeasonK').textContent = cool ? 'Verão de 120 dias' : 'Época de aquecimento';
  $('#sM2K').textContent = cool ? 'Por m² no Verão' : 'Por m² na época';
  $('#lossH').textContent = cool ? 'Por onde entra o calor' : 'Por onde sai o calor';
  $('#lossNote').textContent = cool
    ? `${fmt(r.qNet / 1000, 2)} kW a tirar`
    : `${fmt(r.qGross / 1000, 2)} kW antes dos ganhos`;

  // O défice: necessidade às variáveis escolhidas menos o consumo médio medido.
  drawDeficit(r, c);
  drawLadder(r, c);

  // nota do U, com os valores do momento
  const dT = state.tIn - state.tOut;
  $('#uNote').innerHTML = cool
    ? `O U mede o calor que atravessa cada m² por cada grau de diferença. Com <b>${tTxt} °C</b> dentro e <b>${oTxt} °C</b> fora, cada metro quadrado de parede a U ${fmt(state.uWall, 2)} deixa entrar <b>${fmt(state.uWall * -dT, 1)} W</b>, e o telhado entra mais quente do que o ar: o sol aquece a cobertura.`
    : `O U mede o calor que foge por cada m² e por cada grau de diferença. Com <b>${tTxt} °C</b> dentro e <b>${oTxt} °C</b> fora, um metro quadrado de parede a U ${fmt(state.uWall, 2)} perde <b>${fmt(state.uWall * dT, 1)} W</b>. Mais baixo é melhor.`;

  $('#typesLead').textContent = cool
    ? `As mesmas casas, todas a ${tTxt} °C dentro e ${oTxt} °C na rua. As que têm bomba de calor arrefecem com ela; as outras precisam de um split. Clica numa linha para a carregar na calculadora.`
    : `A casa e o aquecimento que lhe costuma corresponder, todas a ${tTxt} °C dentro, ${oTxt} °C na rua e ${fmt(hrs, 0)} h de aquecimento por dia. Clica numa linha para a carregar na calculadora.`;
  $('#typesH2').textContent = cool ? 'Arrefecimento' : 'Aquecimento';
  $('#typesNote').innerHTML = cool
    ? `Num apartamento de piso intermédio, sem telhado exposto, a carga solar e de condução cai <span id="flatNote">${fmt(100 * (1 - flatLoss({ ...state, tOut: state.tIn + (state.tIn - state.tOut) }) / (r.qGross || 1)), 0)}</span>%, mas o chão também desaparece como sorvedouro. `
      + 'Num último piso sem isolamento, o telhado ao sol é a maior entrada de calor de todas.'
    : `30,2% dos alojamentos não usam aquecimento (Censos 2021; mede o uso declarado, não o equipamento). Nesses, a conta é zero e a casa fica pelos 15 a 17 °C medidos. Num apartamento de piso intermédio, com duas fachadas e sem telhado nem chão expostos, a perda cai <span id="flatNote">${fmt(100 * (1 - flatLoss(state) / (r.qGross || 1)), 0)}</span>%.`;

  [...chipHost.children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.sys === c.id ? 'true' : 'false'));
  document.querySelectorAll('[data-season]').forEach((b) => {
    b.setAttribute('aria-pressed', b.dataset.season === (cool ? 'cool' : 'heat') ? 'true' : 'false');
  });

  const priceNote = $('#priceNote');
  if (priceNote) {
    priceNote.textContent = cool
      ? 'O preço que conta é o do kWh de calor tirado de casa, não o do kWh comprado.'
      : 'O preço que conta não é o do kWh comprado, mas o do kWh que chega a casa como calor.';
  }
  const effNote = $('#effNote');
  if (effNote) {
    effNote.textContent = cool
      ? 'No Verão a bomba de calor trabalha ao contrário: em vez de trazer calor da rua, tira-o de casa e atira-o para fora. Gasta electricidade para mover calor, não para o produzir, e por isso tira mais de um kWh por cada kWh que compra.'
      : 'Uma bomba de calor não queima nada: tira calor ao ar de fora e entrega-o dentro de casa. Por isso dá mais de um kWh de calor por cada kWh de electricidade, e o rendimento passa dos 100%.';
  }

  const footExcl = $('#footExcl');
  if (footExcl) {
    footExcl.innerHTML = cool
      ? '<b>Não inclui</b> águas quentes, termos fixos nem custo dos equipamentos. Inclui o sol pelos vidros e o excesso de calor do telhado.'
      : '<b>Não inclui</b> águas quentes, termos fixos, custo dos equipamentos nem ganhos solares.';
  }
  const footNorm = $('#footNorm');
  if (footNorm) {
    footNorm.innerHTML = cool
      ? `<b>Normas.</b> ISO 7730 para a zona de conforto de Verão (${ISO.sLow} a ${ISO.sHigh} °C, topo usado), ISO 13790 para os ganhos e a inércia. `
        + `Verão de referência: ${fmt(COOL.tOutRef, 1)} °C, a média das máximas de Agosto em Lisboa, ${COOL.days} dias, e 3,0 kWh/m² por dia de sol num plano vertical (PVGIS).`
      : `<b>Normas.</b> ISO 7730 para a zona de conforto (${ISO.low} a ${ISO.high} °C, limite inferior usado), ISO 13790 para os ganhos internos e a inércia. Inverno de referência: <span id="ftHdd">${fmt(state.hdd18, 0)}</span> graus-dia base 18 em <span id="ftDays">${fmt(DEFAULTS.days, 0)}</span> dias, um Inverno como o do Porto.`;
  }
  const footMethod = $('#footMethod');
  if (footMethod) {
    footMethod.textContent = cool
      ? 'Condução (U · A · Δθ) e ventilação (0,34 · n · V · Δθ) a favor, sol pelos vidros e telhado contra, menos o chão, que a 14 °C arrefece a casa. Regime periódico com H horas de aparelho por dia.'
      : 'Transmissão (U · A · Δθ) mais ventilação (0,34 · n · V · Δθ), com pontes térmicas a 10% da transmissão. Regime periódico com H horas de aquecimento por dia.';
  }

  const key = presetKey(state);
  presetButtons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.preset === key ? 'true' : 'false'));
  const uTxt = key === 'custom' ? 'personalizado' : '';
  $('#presetNote').innerHTML = (uTxt ? `<span class="custom">${uTxt}</span>` : '') + `
    <span><b>Paredes</b><i>${fmt(state.uWall, 2)}</i></span>
    <span><b>Telhado</b><i>${fmt(state.uRoof, 2)}</i></span>
    <span><b>Chão</b><i>${fmt(state.uFloor, 2)}</i></span>
    <span><b>Vidros</b><i>${fmt(state.winM2, 1)} m² · U ${fmt(state.uWin, 2)}</i></span>
    <span><b>Ar</b><i>${fmt(state.ach, 1)} ren/h</i></span>
    <span><b>Pontes</b><i>${fmt(state.tbShare * 100, 0)}%</i></span>
    <span><b>Solo</b><i>${fmt(state.tGround, 0)} °C</i></span>
    ${cool
      ? `<span><b>Sol</b><i>${fmt(state.shade * 100, 0)}%</i></span>`
      : `<span><b>Época</b><i>${fmt(state.hdd18, 0)} GD</i></span>`}`;

  drawHouse(r);
  drawLosses(r);
  drawEquiv(r);
  drawTypes();
  drawHyps(r);

  syncURL();
}

function syncURL() {
  const base = location.pathname.endsWith('/') ? location.pathname : `${location.pathname}/`;
  history.replaceState(null, '', `${base}?${queryFor(state, sysFor(modeOf(state)))}`);
}

render();

import { COOL, DEFAULTS, ISO, PRESETS, presetKey } from '../model.js?v=cc39560690';
import { carryLinks, fmt, parseState } from '../shared.js?v=cc39560690';
import { mountEditor } from './editor.js?v=cc39560690';
import { drawEstimate, estimatedGlazing } from './estimate.js?v=cc39560690';
import { fillExamplePicker, makeExample } from './examples.js?v=cc39560690';
import { decodePlan } from './scan-view.js?v=cc39560690';

const $ = id => document.getElementById(id);
const { state: starting, sys } = parseState();
const result = $('result'), readout = $('measurements'), picker = $('example'), file = $('file'), work = $('work');
const editor = mountEditor(work, render), estimateLink = $('estimate-link');
const presetChoice = presetKey(starting);
const SOLAR_FACTORS = { hoje: DEFAULTS.shgc, meio: 0.70, reab: 0.45 };
let loadId = 0;

function number(id) {
  const field = $(id);
  return field.validity.valid ? field.valueAsNumber : NaN;
}
function render() {
  estimateLink.hidden = true;
  const { error, area, knownArea, facadeLength, omittedArea, partitionShare } = editor.measure();
  readout.textContent = '';
  delete readout.dataset.area;
  delete readout.dataset.facade;
  if (error) { result.textContent = error; return; }

  const facade = $('facade').value === '' ? facadeLength : number('facade');
  const height = number('ceiling'), facadeArea = facade * height;
  const knownWindows = $('windows').value !== '';
  const winArea = knownWindows ? number('windows') : estimatedGlazing(area, facadeArea);
  const areaLabel = knownArea ? 'Área útil indicada' : 'Área útil estimada';
  const info = [`${areaLabel}: ${fmt(area, 1)} m²`];
  if (Number.isFinite(facade)) info.push(`Fachada exposta: ${fmt(facade, 1)} m`);
  if (omittedArea) info.push(`Área excluída: ${fmt(omittedArea, 1)} m²`);
  readout.textContent = info.join(' · ');
  Object.assign(readout.dataset, { area, facade });
  const tIn = number('target'), tOut = number('outdoor'), occupants = number('people');
  const el = number('price'), heatHrs = number('hours');
  if (![facade, height, winArea, tIn, tOut, occupants, el, heatHrs].every(Number.isFinite)) {
    result.textContent = 'Confirma os valores introduzidos.'; return;
  }
  if (facade === 0) { result.textContent = 'Indica que lados dão para a rua.'; return; }
  if (winArea > facadeArea) { result.textContent = 'A área dos vãos tem de caber na fachada exposta.'; return; }

  const preset = $('preset').value;
  const settings = { ...starting, ...PRESETS[preset], area, height, winM2: winArea, tIn, tOut, occupants, heatHrs,
    prices: { ...starting.prices, el }, shgc: SOLAR_FACTORS[preset] ?? starting.shgc };
  const glazing = knownWindows ? 'valor indicado' : 'estimativa pela área útil';
  $('assumptions').textContent = `Vãos: ${fmt(winArea, 1)} m² (${glazing}).${partitionShare ? ` Desconto de ${fmt(100 * partitionShare)}% para divisórias.` : ''}`;
  drawEstimate(result, settings, facade, $('season').value, $('above').value, sys);
  estimateLink.hidden = false;
}

async function open(load) {
  const ticket = ++loadId, status = $('status');
  delete work.dataset.plan;
  work.hidden = true;
  estimateLink.hidden = true;
  status.hidden = false;
  status.textContent = 'A abrir a planta…';
  try {
    const { bitmap, ...example } = await load();
    if (ticket !== loadId) { bitmap.close(); return; }
    const isExample = Boolean(example.plan);
    $('windows').value = example.plan?.winM2 ?? '';
    $('people').value = example.plan?.occupants ?? starting.occupants;
    $('ceiling').value = starting.height;
    $('facade').value = '';
    $('above').value = isExample ? 'flat' : 'unknown';
    work.hidden = false;
    editor.load(bitmap, isExample ? example : null);
    work.dataset.plan = example.plan?.id ?? 'local';
    status.hidden = true;
  } catch (error) {
    if (ticket !== loadId) return;
    work.hidden = true;
    status.textContent = error instanceof Error ? error.message : 'Não foi possível abrir a planta.';
  }
}
function openExample() {
  const id = picker.value;
  file.value = '';
  $('file-name').textContent = '';
  open(() => makeExample(id));
}
file.addEventListener('change', () => {
  const selected = file.files[0];
  if (!selected) return;
  picker.value = '';
  $('file-name').textContent = selected.name;
  open(async () => ({ bitmap: await decodePlan(selected) }));
});
picker.addEventListener('change', openExample);
$('season').addEventListener('change', () => {
  const summer = $('season').value === 'cool';
  $('target').value = summer ? ISO.sHigh : DEFAULTS.tIn;
  $('outdoor').value = summer ? COOL.tOutRef : DEFAULTS.tOut;
  render();
});
for (const id of ['above', 'target', 'outdoor', 'preset', 'windows', 'ceiling', 'facade', 'people', 'price', 'hours']) {
  $(id).addEventListener('input', render);
}
// Inherit calculator settings when arriving from another tab. The image and its
// measurements are transient and never become URL, storage or network data.
carryLinks(starting, sys);
if (presetChoice === 'custom') $('preset').add(new Option('Valores da calculadora', 'custom'));
$('preset').value = presetChoice;
$('season').value = starting.tOut - starting.tIn > 0.05 ? 'cool' : 'heat';
$('target').value = starting.tIn;
$('outdoor').value = starting.tOut;
$('price').value = starting.prices.el;
$('hours').value = starting.heatHrs;
fillExamplePicker(picker);
$('plan-inputs').disabled = false;
openExample();

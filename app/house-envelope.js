import { compute } from './model.js?v=21bb07ae4e';
import { fmt } from './shared.js?v=21bb07ae4e';

const ENVELOPE = [
  ['roof','Telhado','uRoof','1'], ['walls','Paredes','uWall','2'],
  ['floor','Chão','uFloor','3'], ['win','Janelas','uWin','4'],
  ['shade','Sol nos vidros','shade'],
];

export const LAYER_LABELS = Object.fromEntries(ENVELOPE
  .filter(([, , , number]) => number).map(([key, , , number]) => [key,number]));

const display = (key,value) => key === 'shade' ? `${fmt(value * 100)}%` : fmt(value,2);
const isDifferent = (a,b) => Math.abs(a-b) > .001;

function layerKey(list) {
  return ENVELOPE.map(([key,name,field,number]) => {
    const row = document.createElement('div'), title = document.createElement('dt'), value = document.createElement('dd');
    const original = document.createElement('s'), current = document.createElement('b');
    row.dataset.part = key;
    if (number) {
      const mark = document.createElement('span');
      mark.className = 'model-pin';
      mark.setAttribute('aria-hidden','true');
      mark.textContent = number;
      title.append(mark,' ');
    }
    title.append(name);
    original.title = 'Valor de referência';
    value.append(original,' ',current);
    row.append(title,value);
    list.append(row);
    return { key, field, row, original, current };
  });
}

export function makeEnvelope(figure,onChange) {
  const rows = layerKey(figure.querySelector('#modelEnvelope'));
  const buttons = [...figure.querySelectorAll('[data-envelope]')];
  const referenceCost = figure.querySelector('#modelReferenceCost');
  const selectedCost = figure.querySelector('#modelSelectedCost');
  let latest, referenceResult, selection = 'chosen';
  const applies = (key,{ geom,mode }) => key === 'roof' ? geom.roofArea > 0
    : key === 'floor' ? geom.groundArea > 0 : key !== 'shade' || mode === 'cool';
  buttons.forEach((b) => b.addEventListener('click',() => {
    selection = b.dataset.envelope;
    onChange();
  }));

  function update(data) {
    const { state, baseline, result, system } = data;
    const fields = rows.filter(({ key }) => applies(key,result)).map(({ field }) => field);
    if (latest && (latest.state.dwelling !== state.dwelling || latest.result.mode !== result.mode
      || fields.some((field) => isDifferent(latest.state[field],state[field])))) {
      selection = 'chosen';
    }
    const reference = Object.fromEntries(fields.map((field) => [field,baseline[field]]));
    const changed = fields.some((field) => isDifferent(state[field],reference[field]));
    referenceResult = changed ? compute({ ...state, ...reference }) : result;
    referenceCost.textContent = fmt(referenceResult.costs.find(({ id }) => id === system.id).eurMonth);
    selectedCost.textContent = fmt(system.eurMonth);
    latest = data;
  }

  function present(view) {
    const usingReference = view === 'layers' && selection === 'reference';
    const { state, baseline, result } = latest;
    const values = usingReference ? baseline : state;
    buttons.forEach((b) => b.setAttribute('aria-pressed',String(b.dataset.envelope === selection)));
    const materials = Object.fromEntries(rows.map(({ key,field,row,original,current }) => {
      const visible = applies(key,result);
      const ref = baseline[field], val = visible ? values[field] : ref;
      const indicator = isDifferent(val,ref) ? (val < ref ? 'lower' : 'higher') : 'base';
      row.dataset.change = indicator;
      row.hidden = !visible;
      original.hidden = indicator === 'base';
      original.textContent = display(key,ref);
      current.textContent = display(key,val);
      return [key, key === 'shade' ? val : indicator];
    }));
    return { materials, result: usingReference ? referenceResult : result };
  }

  return { update, present };
}

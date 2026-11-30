import { fmt } from './shared.js';

const ENVELOPE = [
  ['roof','Telhado','uRoof'], ['walls','Paredes','uWall'], ['floor','Chão','uFloor'],
  ['win','Janelas','uWin'], ['shade','Sol pelos vidros','shade'],
];

export function layerKey(list) {
  const rows = ENVELOPE.map(([key, name, field]) => {
    const row = document.createElement('div'), title = document.createElement('dt'), value = document.createElement('dd');
    const original = document.createElement('s'), current = document.createElement('b');
    row.dataset.part = key;
    title.textContent = name;
    original.title = 'Valor de referência';
    value.append(original,' ',current);
    row.append(title,value);
    list.append(row);
    return { key, field, row, original, current };
  });
  return (state,baseline,summer) => {
    const display = (key, value) => key === 'shade' ? `${fmt(value*100,0)}%` : fmt(value,2);
    return Object.fromEntries(rows.map(({ key, field, row, original, current }) => {
      const val = key === 'shade' && !summer ? baseline[field] : state[field];
      const ref = baseline[field], delta = val-ref;
      const indicator = delta < -.001 ? 'lower' : delta > .001 ? 'higher' : 'base';
      row.dataset.change = indicator;
      row.hidden = key === 'shade' && !summer;
      original.hidden = indicator === 'base';
      original.textContent = display(key,ref);
      current.textContent = display(key,val);
      return [key, key === 'shade' ? val : indicator];
    }));
  };
}

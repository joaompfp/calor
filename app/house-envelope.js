import { DEFAULTS } from './model.js?v=24fbd3c5ef';

export function envelopeAppearance(state) {
  const improved=field=>state[field]<DEFAULTS[field]-.001;
  const house=state.dwelling==='house';
  return {walls:improved('uWall'),win:improved('uWin'),roof:house && improved('uRoof'),
    floor:house && improved('uFloor'),shade:state.shade};
}

const works=new Intl.ListFormat('pt-PT',{type:'conjunction'});
export function envelopeCaption({walls,win,roof,floor}) {
  const items=[];
  if (win) items.push('vidro duplo com caixilhos novos');
  if (walls) items.push('isolamento exterior das paredes');
  if (roof) items.push('isolamento sob as telhas');
  if (floor) items.push('isolamento do pavimento');
  return items.length ? `Na maquete: ${works.format(items)}.` : 'Envolvente de referência da maquete.';
}

import { DEFAULTS } from './model.js?v=f1f842838b';

const fields = {roof:'uRoof',walls:'uWall',floor:'uFloor',win:'uWin'};

export function envelopeMaterials(state) {
  const quality = Object.fromEntries(Object.entries(fields).map(([part,field]) => {
    const delta = state[field] - DEFAULTS[field];
    return [part,Math.abs(delta) < .001 ? 'base' : delta < 0 ? 'lower' : 'higher'];
  }));
  return {...quality,shade:state.shade};
}

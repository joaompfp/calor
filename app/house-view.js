import { buildHouse, HOUSE } from './house-shell.js?v=53469ab929';
import { buildEquipment } from './house-objects.js?v=53469ab929';
import { makeStage } from './house-render.js?v=53469ab929';
import { makeFlux } from './house-flux.js?v=53469ab929';
import { fmt } from './shared.js?v=53469ab929';

const START = { azimuth: .60, tilt: .58 };
const ENVELOPE = [
  ['roof','Telhado','uRoof'], ['walls','Paredes','uWall'], ['floor','Chão','uFloor'],
  ['win','Janelas','uWin'], ['shade','Sol pelos vidros','shade'],
];

function layerKey(list) {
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

function cycleText(mode,{ id,eff }) {
  if (mode === 'cool') return `Retira ${fmt(eff,1)} kWh de calor por kWh eléctrico.`;
  if (id === 'hp') return `Entrega ${fmt(eff,1)} kWh de calor por kWh eléctrico.`;
  return `Rendimento: ${fmt(100*eff,0)}%.`;
}

export function mountHouse(figure) {
  const find = (selector) => figure.querySelector(selector);
  const frame = find('#modelFrame'), host = find('#modelCanvas'), fallback = find('#house');
  const tools = find('#modelTools'), fluxKey = find('#modelFlux'), fluxLegend = find('#modelLegend');
  const equipment = find('#modelEquipment'), detail = find('#modelDetail');
  const device = find('#modelDevice'), cycle = find('#modelCycle');
  const layers = find('#modelLayers'), layerValues = layerKey(find('#modelEnvelope'));
  const fluxBadges = find('#modelBadges');
  const canvas = document.createElement('canvas'), close = document.createElement('canvas');
  const stage = makeStage(canvas);
  if (!stage) return null;
  const house = buildHouse(stage.scene);
  const devices = buildEquipment(house.plot,stage.inspection,HOUSE);
  const flux = makeFlux(fluxBadges,fluxLegend);
  house.plot.add(flux.root);
  canvas.setAttribute('aria-hidden','true');
  host.append(canvas); detail.append(close);

  const buttons = [...tools.querySelectorAll('[data-view]')];
  let latest, view = 'cut', { azimuth, tilt } = START;
  let showFlux = false, queued = false, lost = false, painted = false;
  let detailKey;
  function display3D(on) {
    host.hidden = tools.hidden = equipment.hidden = !on;
    fallback.toggleAttribute('hidden',on);
    layers.hidden = !on || view !== 'layers';
    fluxLegend.hidden = fluxBadges.hidden = !on || !showFlux;
    figure.dataset.view = on ? view : '2d';
  }
  function paint() {
    queued = false;
    if (!latest || lost || !frame.clientWidth || !frame.clientHeight) return;
    const { clientWidth:w, clientHeight:h } = frame;
    const { clientWidth:dw, clientHeight:dh } = detail;
    const key = `${latest.system.id}/${dw}/${dh}`;
    try {
      if (dw && dh && detailKey !== key) {
        stage.drawDetail(devices.bench,close,dw,dh);
        detailKey = key;
      }
      const pitch = view === 'whole' ? Math.min(.49,tilt) : tilt;
      const camera = stage.draw(house.plot,w,h,azimuth,pitch,showFlux ? flux.points() : []);
      if (showFlux) flux.positionBadges(camera,w,h);
      if (!painted) {
        painted = true;
        display3D(true);
      }
    } catch (error) {
      showFallback();
      console.info('Vista 2D disponível:',error.message);
    }
  }
  function requestPaint() {
    if (!queued && !lost) { queued = true; requestAnimationFrame(paint); }
  }
  function setView(next) {
    view = next;
    house.setView(view);
    if (latest) flux.update(latest.result,view);
    if (painted && !lost) display3D(true);
    buttons.forEach((b) => b.setAttribute('aria-pressed',String(b.dataset.view===view)));
    requestPaint();
  }
  function choose(next) {
    ({ azimuth, tilt } = START);
    setView(next);
  }
  function update(data) {
    if (lost) return;
    latest = data;
    const { state, result, system, baseline } = data;
    const summer = result.mode === 'cool';
    frame.dataset.light = summer ? 'sun' : 'winter';
    stage.lighting(summer);
    house.plot.scale.set(result.geom.w/HOUSE.w,1,result.geom.d/HOUSE.d);
    house.update(layerValues(state,baseline,summer));
    device.textContent = devices.select(system.id);
    equipment.dataset.system = system.id;
    cycle.textContent = cycleText(result.mode,system);
    flux.update(result,view);
    requestPaint();
  }

  buttons.forEach((b) => b.addEventListener('click',() => choose(b.dataset.view)));
  fluxKey.addEventListener('click',() => {
    showFlux = !showFlux;
    flux.root.visible = showFlux;
    fluxKey.setAttribute('aria-pressed',String(showFlux));
    display3D(true);
    requestPaint();
  });
  find('#modelRotate').addEventListener('click',() => { azimuth += Math.PI/8; requestPaint(); });
  let drag;
  canvas.addEventListener('pointerdown',(e) => {
    if (!e.isPrimary || e.button !== 0) return;
    drag = { id:e.pointerId,x:e.clientX,y:e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',(e) => {
    if (drag?.id !== e.pointerId) return;
    azimuth -= (e.clientX-drag.x)*.009;
    if (e.pointerType === 'mouse') tilt = Math.min(1.06,Math.max(.29,tilt+(e.clientY-drag.y)*.005));
    drag.x=e.clientX; drag.y=e.clientY;
    requestPaint();
  });
  canvas.addEventListener('lostpointercapture',() => { drag = undefined; });
  const observer = new ResizeObserver(requestPaint);
  function showFallback() {
    lost = true;
    observer.disconnect();
    display3D(false);
  }
  canvas.addEventListener('webglcontextlost',showFallback);
  flux.root.visible = false;
  display3D(false);
  setView(view);
  observer.observe(frame); observer.observe(detail);
  return { update, inspectLayers: () => { if (!lost && view !== 'layers') choose('layers'); } };
}

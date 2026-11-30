import { buildHouse, HOUSE } from './house-shell.js?v=e831f27531';
import { buildEquipment } from './house-objects.js?v=e831f27531';
import { makeMarkers, makeStage } from './house-render.js?v=e831f27531';
import { makeFlux } from './house-flux.js?v=e831f27531';
import { LAYER_LABELS, makeEnvelope } from './house-envelope.js?v=e831f27531';
import { fmt } from './shared.js?v=e831f27531';

const START = { azimuth: .60, tilt: .58 };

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
  const devicePins = find('#modelDevicePins'), layerPins = find('#modelLayerPins');
  const locationA = find('#modelLocationA'), locationB = find('#modelLocationB');
  const layers = find('#modelLayers'), compare = find('#modelCompare');
  const fluxBadges = find('#modelBadges');
  const canvas = document.createElement('canvas'), close = document.createElement('canvas');
  const stage = makeStage(canvas);
  if (!stage) return null;
  const positionDevicePins = makeMarkers(devicePins,{ A:'A', B:'B' });
  const positionLayerPins = makeMarkers(layerPins,LAYER_LABELS);
  const envelope = makeEnvelope(figure,refreshEnvelope);
  const house = buildHouse(stage.scene);
  const devices = buildEquipment(house.plot,stage.inspection,HOUSE);
  const flux = makeFlux(fluxBadges,fluxLegend);
  house.plot.add(flux.root);
  canvas.setAttribute('aria-hidden','true');
  host.append(canvas); detail.append(close);

  const buttons = [...tools.querySelectorAll('[data-view]')];
  let latest, view = 'cut', { azimuth, tilt } = START;
  let showFlux = false, queued = false, lost = false, painted = false;
  let detailKey, installed;
  function display3D(on) {
    host.hidden = tools.hidden = equipment.hidden = !on;
    fallback.toggleAttribute('hidden',on);
    layers.hidden = compare.hidden = !on || view !== 'layers';
    fluxLegend.hidden = fluxBadges.hidden = !on || !showFlux;
    if (!on) devicePins.hidden = layerPins.hidden = true;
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
      const annotate = !showFlux && Math.cos(azimuth) >= 0 && Math.sin(azimuth) >= 0;
      devicePins.hidden = !annotate || view !== 'cut';
      layerPins.hidden = !annotate || view !== 'layers';
      if (!devicePins.hidden) positionDevicePins(installed.anchors,camera,w,h);
      if (!layerPins.hidden) positionLayerPins(house.layerAnchors,camera,w,h);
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
  function refreshEnvelope() {
    if (!latest) return;
    const { materials, result } = envelope.present(view);
    house.update(materials);
    flux.update(result,view);
    requestPaint();
  }
  function setView(next) {
    view = next;
    house.setView(view);
    if (painted && !lost) display3D(true);
    buttons.forEach((b) => b.setAttribute('aria-pressed',String(b.dataset.view===view)));
    refreshEnvelope();
  }
  function choose(next) {
    ({ azimuth, tilt } = START);
    setView(next);
  }
  function update(data) {
    if (lost) return;
    latest = data;
    const { result, system } = data;
    const summer = result.mode === 'cool';
    frame.dataset.light = summer ? 'sun' : 'winter';
    stage.lighting(summer);
    house.plot.scale.set(result.geom.w/HOUSE.w,1,result.geom.d/HOUSE.d);
    installed = devices.select(system.id);
    device.textContent = installed.name;
    locationB.hidden = !installed.anchors.B;
    locationA.textContent = installed.anchors.B ? 'Unidade interior' : system.id === 'old' ? 'Na janela' : 'Na casa';
    equipment.dataset.system = system.id;
    cycle.textContent = cycleText(result.mode,system);
    envelope.update(data);
    refreshEnvelope();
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

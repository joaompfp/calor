import * as T from './vendor/three-0.183.2/three.module.min.js';
import { GLTFLoader } from './vendor/three-0.183.2/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshoptimizer-1.2.0/decoder.js';
import { buildApartment, apartmentFlow, APARTMENT_DEVICES } from './apartment-building.js?v=21bb07ae4e';
import { PLAN, ROOMS } from './apartment-plan.js?v=21bb07ae4e';
import { buildHouse, flowAnchor, HOUSE } from './house-shell.js?v=21bb07ae4e';
import { buildEquipment } from './house-objects.js?v=21bb07ae4e';
import { makeMarkers, makeStage } from './house-render.js?v=21bb07ae4e';
import { makeFlux } from './house-flux.js?v=21bb07ae4e';
import { LAYER_LABELS, makeEnvelope } from './house-envelope.js?v=21bb07ae4e';
import { makeMaterials } from './house-materials.js?v=21bb07ae4e';
import { buildSite } from './house-site.js?v=21bb07ae4e';
import { fmt } from './shared.js?v=21bb07ae4e';

const CAMERAS = {
  house: { whole:[.34,.205], cut:[.51,.55], layers:[.54,.53], device:[.25,.15] },
  flat: { whole:[.43,.23], cut:[.24,.91], layers:[.32,.77], device:[.25,.15] },
};
const ROOM_NAMES = Object.fromEntries(ROOMS.filter(r => r.label).map(r => [r.key,r.name]));
ROOM_NAMES.entry = 'Patamar';

function cycleText(mode,{ id,eff }) {
  if (mode === 'cool') return `Retira ${fmt(eff,1)} kWh de calor por kWh eléctrico.`;
  if (id === 'hp') return `Entrega ${fmt(eff,1)} kWh de calor por kWh eléctrico.`;
  return `Rendimento: ${fmt(100*eff,0)}%.`;
}

function composition(frame, dock, view, flux) {
  const w=frame.clientWidth, h=frame.clientHeight;
  const compact=w<760, studio=view==='device', layers=view==='layers';
  const flatCut = frame.closest('figure').dataset.dwelling === 'flat' && view === 'cut';
  const panel=dock && !dock.hidden ? dock.getBoundingClientRect() : null;
  const stage=frame.getBoundingClientRect();
  const open=panel && panel.top < stage.bottom;
  if (compact) {
    const top = w < 360 ? .22 : .235;
    const bottom = open ? Math.max(.41,Math.min(.82,(panel.top-stage.top)/h-.018)) : flatCut ? .72 : .79;
    return {x:.50,y:(top+bottom)/2,w:studio?.83:flux?.86:.96,h:Math.max(.18,bottom-top)};
  }
  if (open) {
    const free = 1-(panel.width+35)/w;
    return {x:free*.54,y:.53,w:free*(flux?.83:.91),h:layers?.57:.62};
  }
  return {x:.565,y:studio?.51:.535,w:studio?.67:flux?.75:.82,h:layers?.54:.68};
}

export function mountHouse(figure) {
  const find = (selector) => figure.querySelector(selector);
  const frame = find('#modelFrame'), host = find('#modelCanvas'), fallback = find('#house');
  const tools = find('#modelTools'), fluxKey = find('#modelFlux'), fluxLegend = find('#modelLegend');
  const equipment = find('#modelEquipment'), device = find('#modelDevice'), cycle = find('#modelCycle');
  const devicePins = find('#modelDevicePins'), layerPins = find('#modelLayerPins');
  const locationA = find('#modelLocationA'), locationB = find('#modelLocationB');
  const layers = find('#modelLayers'), compare = find('#modelCompare');
  const fluxBadges = find('#modelBadges'), dock = document.querySelector('#dock');
  const canvas = document.createElement('canvas');
  const manager = new T.LoadingManager(() => {
    figure.dataset.materials = 'ready';
    stage.invalidate();
    requestPaint();
  });
  const stage = makeStage(canvas,manager);
  if (!stage) return null;
  const materials = makeMaterials(manager);
  const positionDevicePins = makeMarkers(devicePins,{ A:'A', B:'B' });
  const positionLayerPins = makeMarkers(layerPins,LAYER_LABELS);
  const roomPins = find('#modelRoomPins');
  const positionRooms = makeMarkers(roomPins,{...ROOM_NAMES,flat:'1.º andar'},'model-room');
  const envelope = makeEnvelope(figure,refreshEnvelope);
  const models = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
  const all = {};
  const flux = makeFlux(fluxBadges,fluxLegend);
  function sceneFor(kind) {
    if (!all[kind]) {
      const flat = kind === 'flat';
      const house = flat ? buildApartment(stage.scene,materials,models) : buildHouse(stage.scene,materials,models);
      const site = flat ? { root:house.site } : buildSite(stage.scene,materials,HOUSE,models);
      const devices = buildEquipment(house.plot,stage.inspection,flat ? PLAN : HOUSE,flat ? APARTMENT_DEVICES : null);
      all[kind] = { house, site, devices, flow:flat ? apartmentFlow : flowAnchor };
    }
    return all[kind];
  }
  canvas.setAttribute('aria-hidden','true');
  host.append(canvas);

  const buttons = [...tools.querySelectorAll('[data-view]')];
  let latest, active, kind, view, azimuth, tilt;
  let showFlux = false, queued = false, lost = false, painted = false;
  let installed, layoutKey, envelopeKey;
  function display3D(on) {
    const studio = view === 'device';
    host.hidden = tools.hidden = !on;
    equipment.hidden = !on || (view !== 'cut' && !studio);
    fallback.toggleAttribute('hidden',on);
    layers.hidden = compare.hidden = !on || view !== 'layers';
    fluxLegend.hidden = fluxBadges.hidden = !on || !showFlux || studio;
    fluxKey.disabled = studio;
    if (!on) devicePins.hidden = layerPins.hidden = roomPins.hidden = true;
    figure.dataset.view = on ? view : '2d';
  }
  function paint() {
    queued = false;
    if (!latest || figure.dataset.materials !== 'ready' || lost || !frame.clientWidth || !frame.clientHeight) return;
    const { clientWidth:w, clientHeight:h } = frame;
    const studio = view === 'device';
    const { house,devices } = active;
    try {
      const rect = composition(frame,dock,view,showFlux && !studio);
      const camera = stage.draw(studio ? devices.bench : house.plot,{
        w,h,rect,studio,azimuth,tilt,points:showFlux && !studio ? flux.points() : [],
      });
      if (showFlux && !studio) flux.positionBadges(camera,w,h);
      const annotate = !showFlux && Math.cos(azimuth) >= 0 && Math.sin(azimuth) >= 0;
      devicePins.hidden = !annotate || view !== 'cut';
      layerPins.hidden = !annotate || view !== 'layers';
      roomPins.hidden = !annotate || !['cut','whole'].includes(view) || kind !== 'flat';
      if (!roomPins.hidden) positionRooms(view === 'cut' ? house.rooms : { flat:house.flatAnchor },camera,w,h);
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
    if (!latest || lost) return;
    const { materials, result } = envelope.present(view);
    const key = Object.values(materials).join('/');
    if (key !== envelopeKey) {
      active.house.update(materials);
      stage.invalidate();
      requestPaint();
      envelopeKey = key;
    }
    flux.update(result,view,active.flow,kind === 'flat');
    if (showFlux) requestPaint();
  }
  function choose(next) {
    view = next;
    [azimuth,tilt] = CAMERAS[kind][view];
    active.house.setView(view);
    active.site.setView?.(view);
    flux.root.visible = showFlux && view !== 'device';
    if (painted && !lost) display3D(true);
    buttons.forEach(button => button.setAttribute('aria-pressed',String(button.dataset.view===view)));
    envelopeKey = undefined;
    stage.invalidate();
    refreshEnvelope();
  }
  function update(data) {
    if (lost) return;
    latest = data;
    const { result, system, state } = data;
    const change = state.dwelling !== kind;
    if (change) {
      if (active) active.house.plot.visible = active.site.root.visible = active.devices.bench.visible = false;
      kind = state.dwelling;
      active = sceneFor(kind);
      active.house.plot.visible = active.site.root.visible = active.devices.bench.visible = true;
      active.house.plot.add(flux.root);
      figure.dataset.dwelling = kind;
      host.setAttribute('aria-label',kind === 'flat'
        ? 'Apartamento T3 em 3D: três quartos, sala, cozinha, casa de banho e patamar comum. Arrasta para rodar.'
        : 'Moradia isolada em 3D. Arrasta para rodar.');
      layoutKey = envelopeKey = undefined;
    }
    const { house,site,devices } = active;
    const summer = result.mode === 'cool';
    const x=result.geom.w/HOUSE.w, z=result.geom.d/HOUSE.d;
    const geometry = `${x}/${z}/${summer}/${system.id}`;
    if (layoutKey !== geometry) {
      frame.dataset.light = summer ? 'sun' : 'winter';
      stage.lighting(summer);
      site.lighting?.(summer);
      if (kind === 'house') {
        house.plot.scale.set(x,1,z);
        site.resize(x,z);
      }
      requestPaint();
      layoutKey = geometry;
    }
    installed = devices.select(system.id);
    device.textContent = installed.name;
    locationB.hidden = !installed.anchors.B;
    locationA.textContent = installed.anchors.B ? 'Unidade interior' : system.id === 'old' ? 'Na janela' : 'Na casa';
    equipment.dataset.system = system.id;
    cycle.textContent = cycleText(result.mode,system);
    envelope.update(data);
    if (change) choose(kind === 'flat' ? 'cut' : 'whole');
    else refreshEnvelope();
  }

  buttons.forEach(button => button.addEventListener('click',() => choose(button.dataset.view)));
  fluxKey.addEventListener('click',() => {
    showFlux = !showFlux;
    flux.root.visible = showFlux && view !== 'device';
    fluxKey.setAttribute('aria-pressed',String(showFlux));
    display3D(true);
    requestPaint();
  });
  find('#modelRotate').addEventListener('click',() => { azimuth += Math.PI/8; requestPaint(); });
  let drag;
  canvas.addEventListener('pointerdown',(event) => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id:event.pointerId,x:event.clientX,y:event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',(event) => {
    if (drag?.id !== event.pointerId) return;
    azimuth -= (event.clientX-drag.x)*.009;
    if (event.pointerType === 'mouse') tilt = Math.min(1.05,Math.max(.12,tilt+(event.clientY-drag.y)*.005));
    drag.x=event.clientX; drag.y=event.clientY;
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
  display3D(false);
  observer.observe(frame);
  if (dock) observer.observe(dock);
  return {
    update,
    reframe: requestPaint,
    inspectLayers: () => { if (!lost && view !== 'layers') choose('layers'); },
    inspectDevice: () => { if (!lost && view !== 'device') choose('device'); },
  };
}

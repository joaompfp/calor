import * as T from './vendor/three-0.183.2/three.module.min.js';
import { GLTFLoader } from './vendor/three-0.183.2/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshoptimizer-1.2.0/decoder.js';
import { buildApartment } from './apartment-building.js?v=f1f842838b';
import { planFor, planName } from './apartment-plan.js?v=f1f842838b';
import { buildHouse, flowAnchor, HOUSE } from './house-shell.js?v=f1f842838b';
import { buildEquipment } from './house-objects.js?v=f1f842838b';
import { makeMarkers, makeStage } from './house-render.js?v=f1f842838b';
import { makeFlux } from './house-flux.js?v=f1f842838b';
import { envelopeMaterials } from './house-envelope.js?v=f1f842838b';
import { makeMaterials } from './house-materials.js?v=f1f842838b';
import { buildSite } from './house-site.js?v=f1f842838b';

const CAMERAS = {
  house: { whole:[.51,.24],cut:[.51,.62] },
  flat: { whole:[.48,.23],cut:[.29,.92] },
};

function composition(frame,dock,view,flux) {
  const w=frame.clientWidth,h=frame.clientHeight;
  const panel=dock && !dock.hidden ? dock.getBoundingClientRect() : null;
  const stage=frame.getBoundingClientRect();
  const open=panel && panel.top<stage.bottom;
  if (w<760) {
    const masthead=document.querySelector('.stage-header').getBoundingClientRect();
    const top=(masthead.bottom-stage.top+8)/h;
    const clear=1-(flux ? 224 : 194)/h;
    const bottom=open ? Math.min(clear,(panel.top-stage.top-10)/h) : clear;
    return {x:.5,y:(top+Math.max(bottom,top+.09))/2,w:flux?.86:.95,h:Math.max(.12,bottom-top)};
  }
  if (open) {
    const free=1-(panel.width+52)/w;
    return {x:free*.56,y:.56,w:free*(flux?.84:.92),h:.55};
  }
  return {x:.566,y:.533,w:flux?.74:.82,h:view==='whole'?.68:.65};
}

export function mountHouse(figure) {
  const find=selector=>figure.querySelector(selector);
  const frame=find('#modelFrame'), host=find('#modelCanvas'), fallback=find('#modelFallback');
  const tools=find('#modelTools'), fluxKey=find('#modelFlux'), fluxLegend=find('#modelLegend');
  const roomPins=find('#modelRoomPins'), devicePins=find('#modelDevicePins'), fluxBadges=find('#modelBadges');
  const dock=document.querySelector('#dock'), canvas=document.createElement('canvas');
  const manager=new T.LoadingManager(() => {
    figure.dataset.materials='ready';
    stage.invalidate();
    requestPaint();
  });
  const stage=makeStage(canvas,manager);
  if (!stage) return null;
  const materials=makeMaterials(manager), models=new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
  const positionRooms=makeMarkers(roomPins,'model-room'), positionDevices=makeMarkers(devicePins,'model-device-pin');
  const all=new Map(), flux=makeFlux(fluxBadges,fluxLegend);
  const buttons=[...tools.querySelectorAll('[data-view]')];
  let active, key, kind, view, azimuth, tilt, systemId, installed=[], materialKey, geometryKey;
  let showFlux=false, queued=false, lost=false, painted=false;
  canvas.setAttribute('aria-hidden','true');
  host.append(canvas);

  function sceneFor(modelKey,plan,height) {
    if (!all.has(modelKey)) {
      if (plan) {
        const house=buildApartment(stage.scene,materials,models,plan,height);
        const [w,d]=plan.size;
        all.set(modelKey,{house,site:{root:house.site},size:[w,d],flow:house.flow,
          devices:buildEquipment(house.plot,{w,d,h:height},house.devices)});
      } else {
        const house=buildHouse(stage.scene,materials,models);
        all.set(modelKey,{house,site:buildSite(stage.scene,materials,HOUSE,models),size:[HOUSE.w,HOUSE.d],
          flow:(part,view)=>({position:flowAnchor(part,view)}),devices:buildEquipment(house.plot,HOUSE)});
      }
    }
    return all.get(modelKey);
  }
  function display3D(on) {
    host.hidden=tools.hidden=!on;
    fallback.toggleAttribute('hidden',on);
    fluxLegend.hidden=fluxBadges.hidden=!on || !showFlux;
    if (!on) devicePins.hidden=roomPins.hidden=true;
    figure.dataset.view=on ? view : '2d';
  }
  function paint() {
    queued=false;
    if (!active || figure.dataset.materials!=='ready' || lost || !frame.clientWidth || !frame.clientHeight) return;
    const { clientWidth:w,clientHeight:h }=frame;
    try {
      const rect=composition(frame,dock,view,showFlux);
      const camera=stage.draw(active.house.plot,{w,h,rect,azimuth,tilt,points:showFlux?flux.points():[]});
      if (!painted) {
        painted=true;
        display3D(true);
      }
      if (showFlux) flux.positionBadges(camera,w,h);
      const front=Math.cos(azimuth)>.18;
      const flatMarker=view==='whole' && kind==='flat' && front
        ? {anchor:active.house.flatAnchor.clone(),label:'Piso intermédio'} : null;
      const cut=view==='cut';
      const parts=cut ? installed : [];
      devicePins.hidden=false;
      roomPins.hidden=showFlux || !(cut || flatMarker);
      const occupied=positionDevices(parts.map(part=>({...part,anchor:part.anchor})),camera,w,h);
      if (!roomPins.hidden) positionRooms(cut ? (active.house.rooms ?? []) : [flatMarker],camera,w,h,occupied);
    } catch (error) {
      showFallback();
      console.info('Vista 2D disponível:',error.message);
    }
  }
  function requestPaint() {
    if (!queued && !lost) { queued=true; requestAnimationFrame(paint); }
  }
  let result;
  function updateFlows() { flux.update(result,view,active.flow); }
  function choose(next) {
    view=next;
    [azimuth,tilt]=CAMERAS[kind][view];
    active.house.setView(view);
    installed=active.devices.show(view);
    buttons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.view===view)));
    if (painted) display3D(true);
    stage.invalidate();
    updateFlows();
    requestPaint();
  }
  function update(data) {
    if (lost) return;
    const {result:nextResult,system,state}=data;
    result=nextResult;
    const plan=state.dwelling==='flat'?planFor(state.plan):null;
    const nextKey=plan ? plan.id : 'house';
    const change=nextKey!==key;
    if (change) {
      if (active) active.house.plot.visible=active.site.root.visible=false;
      kind=state.dwelling;
      key=nextKey;
      active=sceneFor(key,plan,state.height);
      active.house.plot.visible=active.site.root.visible=true;
      active.house.plot.add(flux.root);
      figure.dataset.dwelling=kind;
      figure.dataset.plan=key;
      host.setAttribute('aria-label',`${plan ? `${planName(plan)} em 3D` : 'Moradia isolada em 3D'}. Arrasta para rodar.`);
      systemId=materialKey=geometryKey=undefined;
    }
    const {house,site,devices,size:[w,d]}=active;
    const summer=result.mode==='cool', x=result.geom.w/w, z=result.geom.d/d;
    const geometry=`${x}/${z}/${summer}`;
    if (geometry!==geometryKey) {
      frame.dataset.light=summer?'sun':'winter';
      stage.lighting(summer);
      site.lighting?.(summer);
      house.plot.scale.set(x,1,z);
      site.resize?.(x,z);
      requestPaint();
      geometryKey=geometry;
    }
    if (system.id!==systemId) {
      devices.select(system.id);
      installed=devices.show(view ?? (plan?'cut':'whole'));
      const support=house.plot.userData.condenserSupport;
      if (support) support.visible=['ac','hp'].includes(system.id);
      figure.dataset.appliance=system.id;
      stage.invalidate();
      requestPaint();
      systemId=system.id;
    }
    const appearance=envelopeMaterials(state), appearanceKey=Object.values(appearance).join('/');
    if (appearanceKey!==materialKey) {
      house.update(appearance);
      stage.invalidate();
      requestPaint();
      materialKey=appearanceKey;
    }
    if (change) choose(plan ? 'cut' : 'whole');
    else if (showFlux) { updateFlows(); requestPaint(); }
  }

  buttons.forEach(button=>button.addEventListener('click',()=>choose(button.dataset.view)));
  fluxKey.addEventListener('click',()=> {
    showFlux=!showFlux;
    flux.root.visible=showFlux;
    fluxKey.setAttribute('aria-pressed',String(showFlux));
    display3D(true);
    updateFlows();
    requestPaint();
  });
  flux.root.visible=false;
  find('#modelRotate').addEventListener('click',()=>{azimuth+=Math.PI/8;requestPaint();});
  let drag;
  canvas.addEventListener('pointerdown',event=>{
    if (!event.isPrimary || event.button!==0) return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    if (drag?.id!==event.pointerId) return;
    azimuth-=(event.clientX-drag.x)*.009;
    if (event.pointerType==='mouse') tilt=Math.min(1.18,Math.max(.12,tilt+(event.clientY-drag.y)*.005));
    drag.x=event.clientX;
    drag.y=event.clientY;
    requestPaint();
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=undefined;});
  const observer=new ResizeObserver(requestPaint);
  function showFallback() {
    lost=true;
    observer.disconnect();
    display3D(false);
  }
  canvas.addEventListener('webglcontextlost',showFallback);
  display3D(false);
  observer.observe(frame);
  if (dock) observer.observe(dock);
  return {update,reframe:requestPaint};
}

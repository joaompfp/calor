import * as T from './vendor/three-0.183.2/three.module.min.js';
import { buildHouse, HOUSE } from './house-shell.js?v=78c8d49654';
import { makeFlux } from './house-flux.js?v=78c8d49654';
import { fmt } from './shared.js?v=78c8d49654';

const INITIAL_AZIMUTH = .58;
export function mountHouse(figure) {
  const find = (selector) => figure.querySelector(selector);
  const frame = find('#modelFrame'), host = find('#modelCanvas'), fallback = find('#house');
  const tools = find('#modelTools'), fluxKey = find('#modelFlux'), fluxLegend = find('#modelLegend');
  const description = find('#modelStatus'), fluxBadges = find('#modelBadges');
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2',{alpha:true,antialias:true});
  if (!context) return null;
  const renderer = new T.WebGLRenderer({ canvas,context,alpha:true,antialias:true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1,1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene();
  const sky = new T.HemisphereLight(0xf0f6fc,0x9c8873,2.25);
  const sun = new T.DirectionalLight(0xfff1df,2.75);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-12,right:12,top:11,bottom:-11,near:1,far:37});
  sun.shadow.normalBias = .035;
  sun.shadow.bias = -.00025;
  scene.add(sky,sun);
  const fill = new T.DirectionalLight(0xfff5ea,.72);
  fill.position.set(3,5,13);
  scene.add(fill);
  const house = buildHouse(scene);
  const flux = makeFlux(fluxBadges,fluxLegend);
  house.plot.add(flux.root);
  const camera = new T.OrthographicCamera(-1,1,1,-1,.1,100);
  let latest, view = 'cut', azimuth = INITIAL_AZIMUTH, tilt = .63, showFlux = false, queued = false, lost = false;
  function display3D(on) {
    host.hidden = tools.hidden = description.hidden = !on;
    fallback.toggleAttribute('hidden',on);
    fluxLegend.hidden = fluxBadges.hidden = !on || !showFlux;
    figure.dataset.view = on ? view : '2d';
  }

  function paint() {
    queued = false;
    if (!latest || lost || !frame.clientWidth || !frame.clientHeight) return;
    const { result, state } = latest;
    const sx = result.geom.w / HOUSE.w, sz = result.geom.d / HOUSE.d;
    house.plot.scale.set(sx,1,sz);
    const {clientWidth:w,clientHeight:h} = frame;
    renderer.setSize(w,h,false);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    // Fit the plot projected onto the viewing plane; the weather labels have their own inset.
    const pitch = view === 'whole' ? Math.min(.48,tilt) : tilt;
    camera.position.set(Math.sin(azimuth)*24*Math.cos(pitch),1.20+24*Math.sin(pitch),Math.cos(azimuth)*24*Math.cos(pitch));
    camera.lookAt(0,1.20,0);
    camera.updateMatrixWorld();
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    const project = (x,y,z) => {
      const p = new T.Vector3(x*sx,y,z*sz).applyMatrix4(camera.matrixWorldInverse);
      minX=Math.min(minX,p.x); maxX=Math.max(maxX,p.x); minY=Math.min(minY,p.y); maxY=Math.max(maxY,p.y);
    };
    for (const x of [-6.98,6.98]) for (const z of [-5.49,5.49]) for (const y of [-.9,0]) project(x,y,z);
    for (const x of [-5.4,5.4]) for (const z of [-4.3,4.3]) {
      project(x,view==='whole'?4.65:3.95,z);
    }
    if (showFlux) flux.points().forEach(({ x,y,z }) => project(x,y,z));
    const aspect = w/h, room = showFlux ? .90 : .97;
    const span = Math.max((maxX-minX)/aspect, (maxY-minY)/(w<520?.76:.80))/room;
    const cx=(minX+maxX)/2, cy=(minY+maxY)/2+span*.045;
    Object.assign(camera,{left:cx-span*aspect/2,right:cx+span*aspect/2,top:cy+span/2,bottom:cy-span/2});
    camera.updateProjectionMatrix();
    house.solar.position.set((w<520?-.28:.35)*span*aspect,4.6+Math.sqrt(state.area/80)*.35,-3.7);
    renderer.shadowMap.needsUpdate = true;
    try {
      renderer.render(scene,camera);
      if (showFlux) flux.positionBadges(camera,w,h);
      if (host.hidden && !lost) display3D(true);
    } catch (error) {
      showFallback();
      console.info('Vista 2D disponível:', error.message);
    }
  }
  function requestPaint() {
    if (!queued && !lost) { queued = true; requestAnimationFrame(paint); }
  }
  function setView(next) {
    view = next;
    house.whole.visible = next === 'whole';
    house.cut.visible = next === 'cut';
    if (!host.hidden && !lost) figure.dataset.view = view;
    tools.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed',String(b.dataset.view===view)));
    requestPaint();
  }
  function update(data) {
    latest = data;
    const { state, result, system, baseline } = data;
    const summer = result.mode === 'cool';
    sun.position.set(-7,summer?13:8,summer?3:6);
    sun.color.setHex(summer?0xffe4a3:0xe5edfb);
    sun.intensity = summer?3.0:2.65;
    sky.color.setHex(summer?0xf5edce:0xe6f2ff);
    house.solar.visible = summer;
    frame.dataset.light = summer ? 'sun' : 'winter';
    const systems = { el:['heater'],hp:['split','compressor'],ac:['split','compressor'],old:['old'],wood:['stove'],pellet:['stove'],gas:['gas'],but:['butane'],fire:['hearth'] };
    const on = systems[system.id] || [];
    for (const [key,object] of Object.entries(house.appliances)) object.visible = on.includes(key);
    const changes = [];
    const walls = state.uWall < baseline.uWall-.001;
    const roof = state.uRoof < baseline.uRoof-.001;
    const floor = state.uFloor < baseline.uFloor-.001;
    const windows = state.uWin < baseline.uWin-.001;
    house.cutWall.visible = house.frontWall.visible = house.outerWall.visible = walls;
    house.roofFill.visible = house.roofEdge.visible = roof;
    house.floorFill.visible = floor;
    for (const { shades, glazing } of house.openings) {
      for (const pane of glazing) pane.visible = windows;
      for (const [blind,h] of shades) {
        blind.visible = summer && state.shade < .995;
        blind.scale.y = h*(1-state.shade);
      }
    }
    if (walls) changes.push('paredes');
    if (roof) changes.push('telhado');
    if (floor) changes.push('chão');
    if (windows) changes.push('vidros');
    let status = `Equipamento: ${system.name}.`;
    if (changes.length) status += ` Melhoria térmica: ${changes.join(', ')}.`;
    if (summer && state.shade < .995) status += ` Protecção solar: ${fmt(state.shade*100,0)}% da radiação de referência.`;
    description.textContent = status;
    flux.update(result);
    requestPaint();
  }

  tools.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click',() => {
    azimuth = INITIAL_AZIMUTH; tilt = .63; setView(b.dataset.view);
  }));
  fluxKey.addEventListener('click',() => {
    showFlux = !showFlux;
    fluxLegend.hidden = fluxBadges.hidden = !showFlux;
    flux.root.visible = showFlux;
    fluxKey.setAttribute('aria-pressed',String(showFlux));
    requestPaint();
  });
  find('#modelRotate').addEventListener('click',() => { azimuth += Math.PI/6; requestPaint(); });
  let drag;
  canvas.addEventListener('pointerdown',(e) => {
    if (!e.isPrimary || e.button !== 0) return;
    drag = { id:e.pointerId,x:e.clientX,y:e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',(e) => {
    if (drag?.id !== e.pointerId) return;
    azimuth -= (e.clientX-drag.x)*.009;
    if (e.pointerType === 'mouse') tilt = T.MathUtils.clamp(tilt+(e.clientY-drag.y)*.005,.26,1.15);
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
  canvas.setAttribute('aria-hidden','true');
  host.append(canvas);
  flux.root.visible = false;
  display3D(false);
  setView('cut');
  observer.observe(frame);
  return { update };
}

import * as T from './vendor/three-0.183.2/three.module.min.js';
import { HDRLoader } from './vendor/three-0.183.2/HDRLoader.js';
import { media } from './house-materials.js?v=21bb07ae4e';

export function placeMarker(marker, point, camera, width, height) {
  const p = point.project(camera);
  marker.style.left = `${(1 + p.x) * width / 2}px`;
  marker.style.top = `${(1 - p.y) * height / 2}px`;
}

export function makeMarkers(layer, labels, className = 'model-pin') {
  const markers = Object.entries(labels).map(([key,label]) => {
    const element = document.createElement('span');
    element.className = className;
    element.textContent = label;
    layer.append(element);
    return { key, element };
  });
  const point = new T.Vector3();
  return (anchors, camera, width, height) => {
    for (const { key, element } of markers) {
      const anchor = anchors[key];
      element.hidden = !anchor;
      if (anchor) placeMarker(element,anchor.getWorldPosition(point),camera,width,height);
    }
  };
}

// Fit visible geometry in an off-centre rectangle to leave room for the interface.
function frame(camera, root, width, height, azimuth, tilt, rect, points) {
  const centre = new T.Vector3(), eye = new T.Vector3(), p = new T.Vector3();
  const world = [];
  root.updateWorldMatrix(true,true);
  root.traverseVisible((object) => {
    if (!object.isMesh) return;
    if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
    const { min, max } = object.geometry.boundingBox;
    for (const x of [min.x,max.x]) for (const y of [min.y,max.y]) for (const z of [min.z,max.z]) {
      world.push(new T.Vector3(x,y,z).applyMatrix4(object.matrixWorld));
    }
  });
  points.forEach(point => world.push(point.clone().applyMatrix4(root.matrixWorld)));
  new T.Box3().setFromPoints(world).getCenter(centre);
  eye.set(Math.sin(azimuth)*Math.cos(tilt),Math.sin(tilt),Math.cos(azimuth)*Math.cos(tilt));
  camera.position.copy(centre).add(eye);
  camera.lookAt(centre);
  const inverse = camera.quaternion.clone().invert();
  const vertical = Math.tan(T.MathUtils.degToRad(camera.fov/2)), horizontal = vertical*width/height;
  let distance = .24;
  for (const point of world) {
    p.copy(point).sub(centre).applyQuaternion(inverse);
    distance = Math.max(distance,p.z+Math.abs(p.x)/(horizontal*rect.w),p.z+Math.abs(p.y)/(vertical*rect.h));
  }
  camera.position.copy(centre).addScaledVector(eye,distance);
  camera.setViewOffset(width,height,width*(.5-rect.x),height*(.5-rect.y),width,height);
  camera.updateMatrixWorld();
}

function lights(scene, position, intensity, limit, mapSize) {
  const ambient = new T.HemisphereLight(0xddeaf4,0xb9a991,.72);
  const sun = new T.DirectionalLight(0xffedda,intensity);
  sun.position.set(...position);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mapSize,mapSize);
  Object.assign(sun.shadow.camera,{left:-limit,right:limit,top:limit,bottom:-limit,near:.25,far:68});
  sun.shadow.normalBias = limit > 5 ? .037 : .003;
  sun.shadow.bias = -.00019;
  scene.add(ambient,sun);
  return { ambient, sun };
}

export function makeStage(canvas, manager) {
  const context = canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
  if (!context) return null;
  const renderer = new T.WebGLRenderer({canvas,context,antialias:true});
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), inspection = new T.Scene();
  scene.background = new T.Color(0xb3bfc3);
  scene.fog = new T.Fog(0xb5beb4,34,136);
  inspection.background = new T.Color(0xd6d3cb);
  inspection.fog = new T.FogExp2(0xd6d3cb,.086);
  const ground = new T.Mesh(new T.PlaneGeometry(72,72),new T.MeshStandardMaterial({color:0xc7c5bb,roughness:.91}));
  ground.rotation.x = -Math.PI/2;
  ground.position.y = -.037;
  ground.receiveShadow = true;
  inspection.add(ground);
  const { ambient, sun } = lights(scene,[-7,11,9],2.55,17,1536);
  lights(inspection,[-3,6,5],2.65,3.7,1024);
  const rim = new T.DirectionalLight(0xe0efff,.55);
  rim.position.set(2,2,-4);
  inspection.add(rim);
  new HDRLoader(manager).load(media('paisagem.hdr'), (sky) => {
    sky.mapping = T.EquirectangularReflectionMapping;
    scene.background = scene.environment = inspection.environment = sky;
    scene.backgroundRotation.y = scene.environmentRotation.y = .64;
    scene.environmentIntensity = .49;
    inspection.environmentIntensity = .63;
  }, undefined, () => {});
  const camera = new T.PerspectiveCamera(37,1,.035,730);
  let renderW = 0, renderH = 0, studioBefore, needsShadow = true;
  function size(w,h) {
    if (w === renderW && h === renderH) return;
    // Keep the full-viewport canvas within a fixed pixel budget on high-DPI screens.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.65,Math.sqrt(2400000/(w*h))));
    renderer.setSize(w,h,false);
    renderW = w; renderH = h;
  }
  function lighting(summer) {
    ambient.color.setHex(summer ? 0xf7ebd9 : 0xe2edf8);
    ambient.intensity = summer ? .82 : .69;
    sun.position.set(summer ? -6 : -8,summer ? 15 : 10,summer ? 5 : 9);
    sun.color.setHex(summer ? 0xffe4be : 0xffefdd);
    sun.intensity = summer ? 3.25 : 2.55;
    scene.backgroundIntensity = summer ? 1 : .92;
    needsShadow = true;
  }
  function draw(root,{ w,h,azimuth,tilt,rect,studio,points }) {
    camera.fov = studio ? 31 : 37;
    frame(camera,root,w,h,azimuth,tilt,rect,points);
    size(w,h);
    renderer.shadowMap.needsUpdate = needsShadow || studio !== studioBefore;
    renderer.render(studio ? inspection : scene,camera);
    needsShadow = false;
    studioBefore = studio;
    return camera;
  }
  return { scene, inspection, lighting, draw, invalidate() { needsShadow = true; } };
}

import * as T from './vendor/three-0.183.2/three.module.min.js';

export function placeMarker(marker, point, camera, width, height) {
  const p = point.project(camera);
  marker.style.left = `${(1 + p.x) * width / 2}px`;
  marker.style.top = `${(1 - p.y) * height / 2}px`;
}

export function makeMarkers(layer, labels) {
  const markers = Object.entries(labels).map(([key,label]) => {
    const element = document.createElement('span');
    element.className = 'model-pin';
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

function frame(camera, root, width, height, { fillX, fillY, topInset = 0, points = [] }) {
  camera.updateMatrixWorld();
  root.updateWorldMatrix(true,true);
  const projected = new T.Box2(), p = new T.Vector3(), matrix = new T.Matrix4();
  const include = (p) => {
    p.applyMatrix4(matrix);
    projected.expandByPoint(p);
  };
  root.traverseVisible((object) => {
    if (!object.isMesh) return;
    if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
    matrix.multiplyMatrices(camera.matrixWorldInverse,object.matrixWorld);
    const { min, max } = object.geometry.boundingBox;
    for (const x of [min.x,max.x]) for (const y of [min.y,max.y]) for (const z of [min.z,max.z]) {
      include(p.set(x,y,z));
    }
  });
  matrix.multiplyMatrices(camera.matrixWorldInverse,root.matrixWorld);
  points.forEach((point) => include(p.copy(point)));
  const aspect = width/height, size = projected.getSize(new T.Vector2());
  const span = Math.max(size.x / aspect / fillX, size.y / fillY);
  const center = projected.getCenter(new T.Vector2());
  const dx = span*aspect/2, dy = span/2, cy = center.y + span*topInset;
  Object.assign(camera,{left:center.x-dx,right:center.x+dx,top:cy+dy,bottom:cy-dy});
  camera.updateProjectionMatrix();
}

function directional(scene, color, intensity, position) {
  const light = new T.DirectionalLight(color,intensity);
  light.position.set(...position);
  scene.add(light);
  return light;
}

// Both cameras reuse one WebGL context. The small view stays in a 2D canvas
// between changes of equipment or size; orbiting the house only paints the house.
export function makeStage(canvas) {
  const context = canvas.getContext('webgl2',{alpha:true,antialias:true});
  if (!context) return null;
  const renderer = new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  const ratio = Math.min(window.devicePixelRatio || 1,1.6);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), inspection = new T.Scene();
  const sky = new T.HemisphereLight(0xeaf0f2,0xa59b8e,2.6);
  scene.add(sky);
  const sun = directional(scene,0xffefdc,2.55,[-8,12,8]);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.5,far:40});
  sun.shadow.normalBias = .028;
  sun.shadow.bias = -.0002;
  directional(scene,0xe0f4f6,.64,[8,4,12]);
  inspection.add(new T.HemisphereLight(0xe7f6fb,0xa3b7ad,2.4));
  directional(inspection,0xfff4e7,2.65,[-2,5,6]);
  directional(inspection,0xdff6ff,.85,[4,2,-3]);
  const camera = new T.OrthographicCamera(-1,1,1,-1,.1,100);
  const closeCamera = new T.OrthographicCamera(-1,1,1,-1,.1,30);
  closeCamera.position.set(3.15,2.35,7);
  closeCamera.lookAt(0,.5,0);
  let renderW = 0, renderH = 0;
  function size(w,h) {
    if (w !== renderW || h !== renderH) {
      renderer.setSize(w,h,false);
      renderW = w; renderH = h;
    }
  }
  function lighting(summer) {
    sky.color.setHex(summer ? 0xf7edda : 0xe6f1f8);
    sun.position.set(-7,summer ? 13 : 9,summer ? 4 : 9);
    sun.color.setHex(summer ? 0xffe3b6 : 0xfff1e0);
  }
  function draw(root,w,h,azimuth,pitch,points) {
    camera.position.set(27*Math.sin(azimuth)*Math.cos(pitch),1.1+27*Math.sin(pitch),27*Math.cos(azimuth)*Math.cos(pitch));
    camera.lookAt(0,1.1,0);
    frame(camera,root,w,h,{fillX:points.length ? .87 : .92,fillY:.76,topInset:.065,points});
    size(w,h);
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene,camera);
    return camera;
  }
  function drawDetail(root,target,w,h) {
    frame(closeCamera,root,w,h,{fillX:.94,fillY:.91});
    size(w,h);
    renderer.render(inspection,closeCamera);
    if (target.width !== canvas.width || target.height !== canvas.height) {
      target.width = canvas.width; target.height = canvas.height;
    }
    const ctx = target.getContext('2d');
    ctx.clearRect(0,0,target.width,target.height);
    ctx.drawImage(canvas,0,0);
  }
  return { scene, inspection, lighting, draw, drawDetail };
}

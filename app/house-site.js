import * as T from './vendor/three-0.183.2/three.module.min.js';
import { group, mat, mesh, skin } from './house-mesh.js?v=21bb07ae4e';
import { media } from './house-materials.js?v=21bb07ae4e';

function randomSource() {
  let seed = 21741;
  return () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
}

function scatterGrass(parent) {
  const random = randomSource();
  const leaves = new T.BufferGeometry();
  const positions = [];
  for (let i=0; i<9; i++) {
    const a = i*2.4, spread = .15*random(), y = .12+.29*random();
    const dx = Math.cos(a), dz = Math.sin(a);
    positions.push(dx*.018,0,dz*.018, -dx*.018,0,-dz*.018, -dz*spread,y,dx*spread);
  }
  leaves.setAttribute('position', new T.Float32BufferAttribute(positions,3));
  leaves.computeVertexNormals();
  const tufts = new T.InstancedMesh(leaves, mat(0xffffff, { side:T.DoubleSide }), 1150);
  const pose = new T.Object3D(), colour = new T.Color();
  let count = 0;
  for (let i=0; i<tufts.instanceMatrix.count; i++) {
    const x = (random()-.5)*72, z = (random()-.39)*64;
    if (Math.abs(x) < 6.6 && z > -5.4 && z < 7.9) continue;
    if (Math.abs(x) < 1.15 && z > 4) continue;
    const size = .35+random()*.9;
    pose.position.set(x,-.55,z);
    pose.rotation.y = random()*2*Math.PI;
    pose.scale.set(size,size,size);
    pose.updateMatrix();
    tufts.setMatrixAt(count,pose.matrix);
    tufts.setColorAt(count,colour.setHSL(.157+random()*.07,.23+random()*.15,.28+random()*.18,T.SRGBColorSpace));
    count++;
  }
  tufts.count = count;
  tufts.receiveShadow = true;
  parent.add(tufts);
}

function terrain(parent, grass) {
  // A low horizon gives depth behind the building without putting scenery in the camera fit.
  const geo = new T.PlaneGeometry(540, 420, 86, 68);
  geo.rotateX(-Math.PI/2);
  const { position:p, uv } = geo.attributes, cc = [], c = new T.Color();
  grass.vertexColors = true;
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i), z=p.getZ(i), far=Math.max(0,Math.hypot(x,z)-43);
    const ridge=.46+.26*Math.cos(x*.035+z*.033)+.12*Math.sin(z*.073-x*.028)+.11*Math.sin(x*.11+z*.08);
    p.setY(i,-.55 - Math.min(7,far*.040)*ridge);
    uv.setXY(i,x/2.51,-z/2.51);
    c.setHSL(.16+ridge*.031,.16,.87+ridge*.065);
    cc.push(c.r,c.g,c.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(cc,3));
  geo.computeVertexNormals();
  mesh(parent,geo,grass,0,0,0,false);
}

function contactShade(parent, w, d) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'), fade=ctx.createRadialGradient(32,32,9,32,32,31);
  fade.addColorStop(0,'#2522147a');
  fade.addColorStop(.65,'#25221428');
  fade.addColorStop(1,'#25221400');
  ctx.fillStyle=fade;
  ctx.fillRect(0,0,64,64);
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  const p=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
  p.rotation.x=-Math.PI/2;
  p.position.y=-.446;
  parent.add(p);
}

function plantTrees(site, models) {
  models.load(media('tree.glb'), ({scene}) => {
    const bounds = new T.Box3().setFromObject(scene);
    const center = bounds.getCenter(new T.Vector3());
    scene.position.set(-center.x,-bounds.min.y,-center.z);
    scene.traverse(object => {
      if (!object.isMesh) return;
      object.castShadow = object.receiveShadow = true;
      const leaf = object.material;
      if (leaf.transparent) {
        leaf.transparent = false;
        leaf.alphaTest = .50;
        leaf.color.setHex(0xd1d6b7);
      }
    });
    const left = group(site,-7.1,-.55,-4.1), right = group(site,7.1,-.55,-3.0);
    left.scale.setScalar(.70);
    right.scale.setScalar(.79);
    right.rotation.y = -1.53;
    left.add(scene);
    right.add(scene.clone(true));
  }, undefined, () => {});
}

export function buildSite(scene, m, {w,d}, models) {
  const ground=group(scene);
  terrain(ground,m.grass);
  scatterGrass(ground);
  const porch=group(ground);
  skin(porch,m.paving,0,-.50,0,w+2.16,.105,d+2.15,2.24).castShadow=false;
  skin(porch,m.paving,.01,-.516,d/2+3.6,1.74,.080,5.8,2.24).castShadow=false;
  skin(porch,m.paving,.02,-.36,d/2+.59,1.56,.17,.99,2.24);
  skin(porch,m.paving,.02,-.198,d/2+.32,1.50,.166,.64,2.24);
  contactShade(porch,w+1.04,d+1.04);
  const surroundings=group(ground);
  const wall = group(surroundings, -5.4,-.52,-6.73);
  for (const [dx,length] of [[-5.13,7.6],[3.22,8.2]]) {
    skin(wall,m.stone,dx,.39,0,length,.78,.46,1.5);
    skin(wall,m.stone,dx,.81,0,length,.10,.53,1.5);
  }
  plantTrees(surroundings,models);
  return {
    root: ground,
    setView(view) { surroundings.visible = view !== 'layers'; },
    resize(x,z) { porch.scale.set(x,1,z); surroundings.scale.set(Math.max(1,x),1,Math.max(1,z)); },
    lighting(summer) { m.grass.color.setHex(summer ? 0xf1d69a : 0xb8c6a3); },
  };
}

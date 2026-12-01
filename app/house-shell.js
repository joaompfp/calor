import * as T from './vendor/three-0.183.2/three.module.min.js';
import { box, group, mat, mesh, round, skin, surface } from './house-mesh.js?v=60cc570ef9';
import { media } from './house-materials.js?v=60cc570ef9';
import { cladWall, COAT, windowFrames } from './house-fabric.js?v=60cc570ef9';

export const HOUSE = Object.freeze({ w: 10.12, d: 7.91, h: 2.6, rise: 1.48 });
const { w, d, h, rise } = HOUSE;
// Façades and opening details use the same local axes (z faces outdoors).
function facade(to, m, x, z, yaw, length, openings) {
  const wall = group(to, x, 0, z);
  wall.rotation.y = yaw;
  const sections=[];
  const solid = (a, b, y1, y2) => {
    if (b <= a || y2 <= y1) return;
    skin(wall, m.plaster, (a+b)/2, (y1+y2)/2, 0, b-a, y2-y1, .30, 1.8);
    // One facade takes the corner return, avoiding coincident render faces.
    const corner=z!==0 ? .15+COAT : .15;
    const start=a===-length/2 ? a-corner : a, end=b===length/2 ? b+corner : b;
    sections.push(cladWall(wall,m,start,end,y1,y2));
  };
  const windows = [];
  const pilaster = (a,b) => {
    if (b > a) skin(wall,m.stone,(a+b)/2,.10,.012,b-a,.20,.343,1.5);
  };
  let last = -length/2;
  for (const [u, width, bottom, top] of openings) {
    const a = u-width/2, b = u+width/2, height = top-bottom, y = (bottom+top)/2;
    solid(last,a,0,h); solid(a,b,0,bottom); solid(a,b,top,h);
    pilaster(last,a);
    if (bottom) pilaster(a,b);
    last = b;
    if (!bottom) {
      box(wall,m.frame,u,y,0,width,height,.17);
      box(wall,m.wood,u,y-.035,.10,width-.11,height-.07,.14);
      for (const dx of [-.33,.33]) box(wall,m.clay,u+dx,y,.176,.016,height-.08,.017);
      for (const level of [.44,1.25,1.83]) box(wall,m.wood,u,level,.181,width-.15,.052,.026);
      round(wall,mat(0xa57c46,{ metalness:.61,roughness:.29 }),u+.30,1.02,.214,.047,.053).rotation.x=Math.PI/2;
      skin(wall,m.paving,u,.035,.147,width+.21,.079,.37,2.24);
      for (const dx of [-.83,.83]) {
        box(wall,m.seal,u+dx,1.92,.172,.092,.27,.076);
        box(wall,mat(0xdac8a1),u+dx,1.92,.228,.071,.19,.045);
        box(wall,m.seal,u+dx,2.034,.234,.13,.038,.147);
      }
      continue;
    }
    const glazing=windowFrames(wall,m,u,width,bottom,top);
    const sill=skin(wall,m.paving,u,bottom-.045,.039,width+.18,.09,.46,2.24);
    const trim=group(wall);
    for (const xx of [a-.042,b+.042]) box(trim,m.slab,xx,y,.148,.105,height,.061);
    box(trim,m.slab,u,top+.037,.145,width+.18,.105,.079);
    const curtain = new T.PlaneGeometry(width-.13,height-.10,24,1);
    const attr = curtain.attributes.position;
    for (let i=0; i<attr.count; i++) attr.setZ(i,.052*Math.cos(attr.getX(i)*33));
    curtain.computeVertexNormals();
    mesh(wall,curtain,m.curtain,u,y,-.182,false);
    // Fixed side shutters leave the glass visible. Roll-down exterior shade is adjustable.
    for (const sign of [-1,1]) {
      const shutter = group(trim,u+sign*(width/2+.226),y,.177);
      shutter.rotation.y=sign*.10;
      box(shutter,m.frame,0,0,0,.35,height+.055,.031);
      for (let j=0;j<12;j++) {
        box(shutter,m.slats,0,(j/11-.5)*height*.87,.021,.294,.018,.021).rotation.x=.36;
      }
      for (const pad of [-.161,.161]) box(shutter,m.shade,pad,0,.027,.026,height+.055,.021);
    }
    const blind = group(trim,u,top+.10,.23);
    box(blind,m.shade,0,-.49,0,width+.05,.98,.054);
    for (let j=1;j<=8;j++) box(blind,m.slats,0,-j/9,.034,width+.05,.017,.018);
    windows.push((improved,clad,shade) => {
      glazing(improved);
      trim.position.z=clad?COAT:0;
      sill.position.z=.039+trim.position.z/2;
      sill.scale.z=1+trim.position.z/.46;
      blind.visible=shade<.995;
      blind.scale.y=(height+.11)*(1-shade);
    });
  }
  solid(last,length/2,0,h);
  pilaster(last,length/2);
  return ({walls,win,shade}) => {
    for (const section of sections) section.visible=walls;
    for (const update of windows) update(win,walls,shade);
  };
}

function gable(to, m, x) {
  const outline = new T.Shape().moveTo(-d/2,0).lineTo(d/2,0).lineTo(0,rise).closePath();
  mesh(to,new T.ExtrudeGeometry(outline,{depth:.30,bevelEnabled:false}),m.plaster,x-.15,h,0).rotation.y = Math.PI/2;
}

function roof(to, m, x, width, complete = false) {
  const run=d/2+.34,pitch=Math.atan2(rise,run),length=Math.hypot(rise,run),extra=.155;
  const top=group(to,x,h+rise,0), ridge=group(top), layers=[], covers=[];
  for (const sign of [-1,1]) {
    const slope=group(top);
    slope.rotation.x=sign*pitch;
    const z=sign*length/2, cover=group(slope), layer=group(slope);
    layers.push(layer); covers.push(cover);
    box(slope,m.roof,0,-.14,z,width-.13,.22,length-.15);
    box(slope,m.section,0,-.27,z,width-.08,.08,length-.17);
    box(layer,m.insulation,0,extra/2-.035,z,width-.065,extra,length-.075);
    box(layer,m.fascia,0,extra/2-.035,sign*(length-.033),width,extra,.048);
    for (const end of complete?[-1,1]:[-1]) {
      box(layer,m.fascia,end*(width/2-.021),extra/2-.035,z,.043,extra,length);
    }
    surface(cover,m.roofTile,0,.015,z,width,length,4,[Math.ceil(width*18),78]);
    box(cover,m.clay,0,-.025,sign*(length-.063),width,.068,.122);
    for (const end of complete?[-1,1]:[-1]) {
      round(cover,m.clay,end*(width/2-.038),.041,z,.075,length).rotation.x=Math.PI/2;
    }
    if (complete) {
      round(cover,m.frame,0,-.099,sign*(length+.047),.079,width+.047).rotation.z=Math.PI/2;
      for (const end of [-1,1]) box(cover,m.frame,end*(width*.46),-.071,sign*(length-.035),.045,.16,.17);
    }
  }
  const n=Math.ceil(width/.34);
  for (let i=0;i<n;i++) {
    round(ridge,m.clay,((i+.5)/n-.5)*width,.071,0,.118,width/n+.012).rotation.z=Math.PI/2;
  }
  if (complete) {
    const pole=group(to,x-width*.24,h+rise-.43,-1.36);
    skin(pole,m.brick,0,.34,0,.59,.85,.53,1.39);
    box(pole,m.slab,0,.72,0,.69,.09,.66);
    for (const dx of [-.235,.235]) box(pole,m.brick,dx,.83,0,.114,.18,.41);
    box(pole,m.clay,0,.96,0,.72,.10,.66);
  }
  return (improved) => {
    for (const cover of covers) cover.position.y=improved?extra:0;
    for (const layer of layers) layer.visible=improved;
    ridge.position.y=improved?extra/Math.cos(pitch):0;
  };
}

function cutEdge(to, m, x, z, yaw, length) {
  const edge = group(to,x,0,z);
  edge.rotation.y = yaw;
  box(edge,m.wallCore,0,.21,.01,length,.42,.34);
  box(edge,m.plaster,0,.18,-.16,length,.36,.045);
  box(edge,m.plaster,0,.16,.19,length,.32,.05);
  // The cut exposes a separate strip outside the wall core when U is lower.
  box(edge,m.section,0,.422,.172,length,.024,.051);
  const lining=cladWall(edge,m,-length/2,length/2,0,.42,{expose:true,wallFace:.215});
  return lining;
}

function furnish(room, m, models) {
  const cloth = mat(0x7b8a78), linen = mat(0xece3cd), blanket = mat(0xa67e69);
  box(room,mat(0xb9a17e),-2.17,.024,1.10,3.48,.034,2.62);
  const sofa = group(room,-2.42,0,.24);
  box(sofa,cloth,0,.27,0,2.57,.54,.86);
  box(sofa,cloth,0,.56,-.37,2.57,.47,.23);
  for (const x of [-1.16,1.16]) box(sofa,cloth,x,.48,.033,.26,.42,.82);
  for (const x of [-.65,0,.65]) box(sofa,linen,x,.56,.106,.61,.10,.61);
  models.load(media('sofa/sofa_02.gltf'),({scene}) => {
    scene.scale.setScalar(1.37);
    const bounds=new T.Box3().setFromObject(scene), center=bounds.getCenter(new T.Vector3());
    scene.position.set(-center.x,-bounds.min.y,-center.z);
    scene.traverse((object) => { if (object.isMesh) object.castShadow=object.receiveShadow=true; });
    const scanned = group(room,-2.42,0,.24);
    scanned.add(scene);
    sofa.visible=false;
  },undefined,() => {});
  round(room,m.wood,-2.38,.37,1.63,.46,.080);
  round(room,m.section,-2.38,.17,1.63,.15,.34);
  box(room,mat(0x654f34),-2.38,.424,1.59,.28,.022,.18).rotation.y=.23;
  round(room,mat(0xe0c3a5),-2.04,.448,1.65,.038,.073);
  const console = group(room,-3.85,0,-2.40);
  box(console,m.wood,0,.43,0,1.55,.72,.47);
  for (const x of [-.55,0,.55]) box(console,m.seal,x,.49,.247,.12,.023,.019);
  round(console,m.slab,-.51,.846,-.015,.113,.14,.154);
  round(console,m.seal,.43,.885,-.015,.10,.025);
  round(console,m.seal,.43,1.05,-.015,.022,.35);
  round(console,mat(0xd0b396),.43,1.28,-.015,.177,.22,.102);
  const art = group(room,-2.23,1.83,-d/2+.159);
  box(art,m.wood,0,0,0,.55,.72,.029);
  box(art,mat(0xddc8ae),0,0,.02,.493,.66,.007);
  box(art,mat(0x726f55),-.053,.102,.028,.203,.135,.007).rotation.z=.27;
  box(art,mat(0xa76947),.053,-.115,.027,.312,.121,.007).rotation.z=-.25;
  // Low sections preserve the view of the room and its back-wall equipment.
  box(room,m.plaster,.14,.36,-1.63,.15,.72,3.73);
  box(room,m.wood,-1.21,.23,-2.61,1.43,.46,1.96);
  box(room,linen,-1.21,.53,-2.61,1.39,.17,1.91);
  box(room,blanket,-1.21,.64,-2.26,1.40,.06,1.10);
  for (const x of [-1.55,-.87]) box(room,linen,x,.68,-3.28,.56,.14,.37);
  box(room,cloth,3.82,.43,-.46,.83,.84,2.01);
  box(room,linen,3.82,.88,-.46,.89,.08,2.08);
  box(room,m.slab,3.82,.927,-.19,.47,.015,.57);
}

export function buildHouse(scene, m, models) {
  const plot = group(scene), whole = group(plot), cut = group(plot), rear = group(plot);
  const facades = [
    facade(rear,m,0,-d/2,Math.PI,w,[[-3.26,1.55,.82,1.88],[2.45,1.82,.85,1.94]]),
    facade(rear,m,-w/2,0,-Math.PI/2,d,[[-.38,1.76,.95,2.07]]),
    facade(whole,m,w/2,0,Math.PI/2,d,[[1.47,1.59,.83,1.99]]),
    facade(whole,m,0,d/2,0,w,[[-2.81,1.92,.85,2.03],[.02,1.05,0,2.16],[2.86,1.53,.91,2.04]]),
  ];
  gable(rear,m,-w/2); gable(whole,m,w/2);
  const roofOutside=roof(whole,m,0,w+.67,true);
  const roofCut=roof(cut,m,-w/2+.23,.99);
  for (const x of [-w/2+.20,w/2-.20]) {
    for (const sign of [-1,1]) {
      round(whole,m.frame,x,1.14,sign*(d/2+.187),.038,2.54);
      for (const y of [.35,1.19,2.04]) round(whole,m.seal,x,y,sign*(d/2+.187),.047,.034);
    }
  }
  const front=cutEdge(cut,m,0,d/2,0,w+.32);
  const side=cutEdge(cut,m,w/2,0,Math.PI/2,d-.34);
  skin(plot,m.floor,0,-.068,0,w+.05,.136,d+.05,1.70);
  const base = group(plot);
  const coreY = -.456, coreHeight = .197, insulationHeight = .109;
  skin(base,m.stone,0,-.246,0,w+.31,.225,d+.31,1.5);
  const floorCore = box(base,m.floorCore,0,coreY,0,w+.31,coreHeight,d+.31);
  const floorInsulation = box(cut,m.insulation,0,coreY+(coreHeight-insulationHeight)/2,0,w+.31,insulationHeight,d+.31);
  box(base,m.section,0,-.607,0,w+.43,.12,d+.43);
  furnish(cut,m,models);

  function showFloor() {
    const liningHeight=cut.visible && floorInsulation.visible ? insulationHeight : 0;
    floorCore.position.y=coreY-liningHeight/2;
    floorCore.scale.y=coreHeight-liningHeight;
  }
  function setView(view) {
    cut.visible=view==='cut';
    whole.visible=!cut.visible;
    showFloor();
  }
  function update(appearance) {
    const {roof,walls,floor}=appearance;
    for (const facade of facades) facade(appearance);
    roofOutside(roof);
    roofCut(roof);
    front.visible=side.visible=walls;
    floorInsulation.visible=floor;
    showFloor();
  }
  return { plot, setView, update };
}

export function flowAnchor(key, view) {
  return {
    roof: [-w*.16, view === 'cut' ? h : h+rise,0],
    walls: [w/2,view === 'whole' ? 1.1 : .34, -d*.22],
    win: [3.2,1.42,view === 'whole' ? d/2 : -d/2],
    floor: [1.37,-.31,d/2],
    air: [-.39,view === 'whole' ? 1.03 : .58,d/2],
    tb: [-w/2,.075,d/2],
  }[key];
}

import * as T from './vendor/three-0.183.2/three.module.min.js';
import { box, group, mat, mesh, round, skin, surface } from './house-mesh.js?v=2f0b58436a';
import { BRICK, OCHRE, media } from './house-materials.js?v=2f0b58436a';

export const HOUSE = Object.freeze({ w: 10.12, d: 7.91, h: 2.6, rise: 1.48 });
const { w, d, h, rise } = HOUSE;
const ROOF_SLICE = { x: -3.62, width: 3.38 };
const LAYER_RISE = 1.18, LAYER_GAP = .69;
// Façades and opening details use the same local axes (z faces outdoors).
function facade(to, m, x, z, yaw, length, openings) {
  const wall = group(to, x, 0, z);
  wall.rotation.y = yaw;
  const solid = (a, b, y1, y2) => {
    if (b > a && y2 > y1) skin(wall, m.plaster, (a+b)/2, (y1+y2)/2, 0, b-a, y2-y1, .30, 1.8);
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
    const trim = [];
    for (const edge of [a+.048,b-.048]) trim.push(box(wall,m.frame,edge,y,0,.096,height,.28));
    for (const edge of [bottom+.044,top-.044]) trim.push(box(wall,m.frame,u,edge,0,width,.088,.28));
    trim.push(box(wall,m.frame,u,y,0,.057,height,.29));
    skin(wall,m.paving,u,bottom-.045,.039,width+.18,.09,.46,2.24);
    for (const xx of [a-.042,b+.042]) box(wall,m.slab,xx,y,.148,.105,height,.061);
    box(wall,m.slab,u,top+.037,.145,width+.18,.105,.079);
    box(wall,m.frame,u,y+.19,.028,width-.12,.032,.29);
    box(wall,m.glass,u,y,-.052,width-.13,height-.12,.014).castShadow = false;
    const curtain = new T.PlaneGeometry(width-.13,height-.10,24,1);
    const attr = curtain.attributes.position;
    for (let i=0; i<attr.count; i++) attr.setZ(i,.052*Math.cos(attr.getX(i)*33));
    curtain.computeVertexNormals();
    mesh(wall,curtain,m.curtain,u,y,-.182,false);
    // Fixed side shutters leave the glass visible. Roll-down exterior shade is adjustable.
    for (const sign of [-1,1]) {
      const shutter = group(wall,u+sign*(width/2+.226),y,.177);
      shutter.rotation.y=sign*.10;
      box(shutter,m.frame,0,0,0,.35,height+.055,.031);
      for (let j=0;j<12;j++) {
        box(shutter,m.slats,0,(j/11-.5)*height*.87,.021,.294,.018,.021).rotation.x=.36;
      }
      for (const pad of [-.161,.161]) box(shutter,m.shade,pad,0,.027,.026,height+.055,.021);
    }
    const pane = box(wall,m.outerPane,u,y,.070,width-.11,height-.10,.024);
    pane.castShadow = false;
    const blind = group(wall,u,top+.10,.23);
    box(blind,m.shade,0,-.49,0,width+.05,.98,.054);
    for (let j=1;j<=8;j++) box(blind,m.slats,0,-j/9,.034,width+.05,.017,.018);
    windows.push({ trim, pane, blind, height });
  }
  solid(last,length/2,0,h);
  pilaster(last,length/2);
  return windows;
}

function gable(to, m, x) {
  const outline = new T.Shape().moveTo(-d/2,0).lineTo(d/2,0).lineTo(0,rise).closePath();
  mesh(to,new T.ExtrudeGeometry(outline,{depth:.30,bevelEnabled:false}),m.plaster,x-.15,h,0).rotation.y = Math.PI/2;
}

function roof(to, m, x, width, complete = false) {
  const run = d/2+.34, pitch = Math.atan2(rise,run), length = Math.hypot(rise,run);
  const top = group(to,x,h+rise,0);
  for (const sign of [-1,1]) {
    const slope = group(top);
    slope.rotation.x = sign*pitch;
    const z = sign*length/2;
    box(slope,m.roof,0,-.14,z,width-.13,.22,length-.15);
    box(slope,m.section,0,-.27,z,width-.08,.08,length-.17);
    surface(slope,m.roofTile,0,.015,z,width,length,4,[Math.ceil(width*18),78]);
    box(slope,m.clay,0,-.025,sign*(length-.063),width,.068,.122);
    for (const end of [-1,1]) round(slope,m.clay,end*(width/2-.038),.041,z,.075,length).rotation.x=Math.PI/2;
    if (complete) {
      const gutter = round(slope,m.frame,0,-.131,sign*(length+.047),.079,width+.047);
      gutter.rotation.z=Math.PI/2;
      for (const end of [-1,1]) box(slope,m.frame,end*(width*.46),-.071,sign*(length-.035),.045,.16,.17);
    }
  }
  const n=Math.ceil(width/.34);
  for (let i=0; i<n; i++) {
    round(top,m.clay,((i+.5)/n-.5)*width,.071,0,.118,width/n+.012).rotation.z=Math.PI/2;
  }
  const pole = group(to,x-width*.24,h+rise-.43,-1.36);
  skin(pole,m.brick,0,.34,0,.59,.85,.53,1.39);
  box(pole,m.slab,0,.72,0,.69,.09,.66);
  for (const dx of [-.235,.235]) box(pole,m.brick,dx,.83,0,.114,.18,.41);
  box(pole,m.clay,0,.96,0,.72,.10,.66);
}

function cutEdge(to, m, x, z, yaw, length) {
  const edge = group(to,x,0,z);
  edge.rotation.y = yaw;
  box(edge,m.wallCore,0,.21,.01,length,.42,.34);
  box(edge,m.plaster,0,.18,-.16,length,.36,.045);
  box(edge,m.plaster,0,.16,.19,length,.32,.05);
  // The cut exposes a separate strip outside the wall core when U is lower.
  box(edge,m.section,0,.422,.172,length,.024,.051);
  const lining = box(edge,m.insulation,0,.226,.277,length,.458,.148);
  return { edge, lining };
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
  const windows = [
    ...facade(rear,m,0,-d/2,Math.PI,w,[[-3.26,1.55,.82,1.88],[2.45,1.82,.85,1.94]]),
    ...facade(rear,m,-w/2,0,-Math.PI/2,d,[[-.38,1.76,.95,2.07]]),
    ...facade(whole,m,w/2,0,Math.PI/2,d,[[1.47,1.59,.83,1.99]]),
    ...facade(whole,m,0,d/2,0,w,[[-2.81,1.92,.85,2.03],[.02,1.05,0,2.16],[2.86,1.53,.91,2.04]]),
  ];
  gable(rear,m,-w/2); gable(whole,m,w/2);
  const roofSample = group(cut);
  roof(roofSample,m,ROOF_SLICE.x,ROOF_SLICE.width);
  roof(whole,m,0,w+.67,true);
  for (const x of [-w/2+.20,w/2-.20]) {
    for (const sign of [-1,1]) {
      round(whole,m.frame,x,1.14,sign*(d/2+.187),.038,2.54);
      for (const y of [.35,1.19,2.04]) round(whole,m.seal,x,y,sign*(d/2+.187),.047,.034);
    }
  }
  const front = cutEdge(cut,m,0,d/2,0,w+.32);
  const side = cutEdge(cut,m,w/2,0,Math.PI/2,d-.34);
  const wallSample = group(side.edge,1.45,.42,0);
  box(wallSample,m.wallCore,0,.34,.01,1.48,.68,.34);
  box(wallSample,m.plaster,0,.33,-.17,1.48,.66,.045);
  const wallLining = box(wallSample,m.insulation,0,.34,.277,1.48,.68,.148);
  const ceiling = group(cut,ROOF_SLICE.x+.39,h+.22,.21);
  box(ceiling,m.insulation,0,.07,0,ROOF_SLICE.width+.17,.236,d-.06);
  box(ceiling,m.slab,0,-.094,0,ROOF_SLICE.width+.23,.086,d+.01);
  skin(plot,m.floor,0,-.068,0,w+.05,.136,d+.05,1.70);
  const base = group(plot);
  const coreY = -.456, coreHeight = .197, insulationHeight = .109;
  skin(base,m.stone,0,-.246,0,w+.31,.225,d+.31,1.5);
  const floorCore = box(base,m.floorCore,0,coreY,0,w+.31,coreHeight,d+.31);
  const floorInsulation = box(base,m.insulation,0,coreY+(coreHeight-insulationHeight)/2,0,w+.31,insulationHeight,d+.31);
  box(base,m.section,0,-.607,0,w+.43,.12,d+.43);
  furnish(cut,m,models);

  const layerAnchors = {
    roof: group(roofSample,ROOF_SLICE.x,h+rise+.30,0),
    walls: group(wallSample,0,.41,.37),
    floor: group(base,.35,-.41,d/2+.35),
    win: group(rear,3.26,1.35,-d/2+.18),
  };

  let layers, roofUpgrade;
  function setView(view) {
    layers = view === 'layers';
    cut.visible = view !== 'whole';
    whole.visible = !cut.visible;
    roofSample.visible = layers;
    roofSample.position.y = LAYER_RISE;
    front.edge.position.z = d/2 + (layers ? LAYER_GAP : 0);
    side.edge.position.x = w/2 + (layers ? LAYER_GAP : 0);
    base.position.y = layers ? -.52 : 0;
    wallSample.visible = layers;
    ceiling.visible = layers && roofUpgrade;
  }
  function update({ roof, walls, floor, win, shade }) {
    const colour = (state, baseColour) => state === 'lower' ? OCHRE : state === 'higher' ? BRICK : baseColour;
    roofUpgrade = roof === 'lower';
    ceiling.visible = layers && roofUpgrade;
    front.lining.visible = side.lining.visible = wallLining.visible = walls === 'lower';
    m.roof.color.setHex(colour(roof,0x996854));
    m.wallCore.color.setHex(walls === 'higher' ? BRICK : 0xb48268);
    floorInsulation.visible = floor === 'lower';
    const liningHeight = floorInsulation.visible ? insulationHeight : 0;
    floorCore.position.y = coreY - liningHeight/2;
    floorCore.scale.y = coreHeight - liningHeight;
    m.floorCore.color.setHex(floor === 'higher' ? BRICK : 0xa09583);
    m.glass.color.setHex(win === 'higher' ? 0xb9978c : 0x94b7c4);
    for (const { trim, pane, blind, height } of windows) {
      pane.visible = win === 'lower';
      for (const member of trim) member.material = pane.visible ? m.upgradedFrame : m.frame;
      blind.visible = shade < .995;
      blind.scale.y = (height+.11)*(1-shade);
    }
  }
  return { plot, layerAnchors, setView, update };
}

export function flowAnchor(key, view) {
  const layers = view === 'layers';
  return {
    roof: [view === 'whole' ? -w*.16 : ROOF_SLICE.x, view === 'cut' ? h : h+rise+(layers ? LAYER_RISE : 0),0],
    walls: [w/2+(layers ? LAYER_GAP : 0),view === 'whole' ? 1.1 : .34, -d*.22],
    win: [3.2,1.42,view === 'whole' ? d/2 : -d/2],
    floor: [1.37,layers ? -.72 : -.31,d/2],
    air: [-.39,view === 'whole' ? 1.03 : .58,d/2+(layers ? LAYER_GAP : 0)],
    tb: [-w/2,.075,d/2],
  }[key];
}
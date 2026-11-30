import * as T from './vendor/three-0.183.2/three.module.min.js';
import { box, group, mat, mesh, round } from './house-mesh.js?v=54f58d1327';

export const HOUSE = Object.freeze({ w: 10.12, d: 7.91, h: 2.6, rise: 1.48 });
const { w, d, h, rise } = HOUSE;
const ROOF_SLICE = { x: -3.62, width: 3.38 };
const LAYER_RISE = 1.18, LAYER_GAP = .69;
const OCHRE = 0xbf801c, BRICK = 0x9a5748;

function finishes() {
  return {
    plaster: mat(0xeadfce), section: mat(0x8d7265), seal: mat(0x28363a),
    wood: mat(0xa07a51), tile: mat(0xa34c31), ridge: mat(0xc97350), roof: mat(0x996854),
    slab: mat(0x8f8376), floor: mat(0xccb89f), wallCore: mat(0xb48268), floorCore: mat(0xa09583), insulation: mat(OCHRE),
    glass: mat(0x94b7c4, { transparent: true, opacity: .76, roughness: .30, depthWrite: false }),
    outerPane: mat(0x2c8997, { transparent: true, opacity: .66, roughness: .25, depthWrite: false }),
    frame: mat(0x424b48), upgradedFrame: mat(0x1c6876), shade: mat(0x49685e), slats: mat(0xadc0a1),
  };
}

// Façades and opening details use the same local axes (z faces outdoors).
function facade(to, m, x, z, yaw, length, openings) {
  const wall = group(to, x, 0, z);
  wall.rotation.y = yaw;
  const solid = (a, b, y1, y2) => {
    if (b > a && y2 > y1) box(wall, m.plaster, (a+b)/2, (y1+y2)/2, 0, b-a, y2-y1, .30);
  };
  const windows = [];
  let last = -length/2;
  for (const [u, width, bottom, top] of openings) {
    const a = u-width/2, b = u+width/2, height = top-bottom, y = (bottom+top)/2;
    solid(last,a,0,h); solid(a,b,0,bottom); solid(a,b,top,h);
    last = b;
    if (!bottom) {
      box(wall,m.frame,u,y,0,width,height,.17);
      box(wall,m.wood,u,y-.035,.10,width-.11,height-.07,.14);
      box(wall,m.seal,u+.31,1,.192,.11,.035,.037);
      continue;
    }
    const trim = [];
    for (const edge of [a+.048,b-.048]) trim.push(box(wall,m.frame,edge,y,0,.096,height,.28));
    for (const edge of [bottom+.044,top-.044]) trim.push(box(wall,m.frame,u,edge,0,width,.088,.28));
    trim.push(box(wall,m.frame,u,y,0,.057,height,.29));
    box(wall,m.slab,u,bottom-.041,.023,width+.16,.082,.44);
    box(wall,m.glass,u,y,-.052,width-.13,height-.12,.022).castShadow = false;
    const pane = box(wall,m.outerPane,u,y,.070,width-.11,height-.10,.024);
    pane.castShadow = false;
    const blind = group(wall,u,top+.10,.23);
    box(blind,m.shade,0,-.49,0,width+.05,.98,.054);
    for (let j=1;j<=8;j++) box(blind,m.slats,0,-j/9,.034,width+.05,.017,.018);
    windows.push({ trim, pane, blind, height });
  }
  solid(last,length/2,0,h);
  return windows;
}

function gable(to, m, x) {
  const outline = new T.Shape().moveTo(-d/2,0).lineTo(d/2,0).lineTo(0,rise).closePath();
  mesh(to,new T.ExtrudeGeometry(outline,{depth:.30,bevelEnabled:false}),m.plaster,x-.15,h,0).rotation.y = Math.PI/2;
}

function roof(to, m, x, width) {
  const run = d/2+.28, pitch = Math.atan2(rise,run), length = Math.hypot(rise,run);
  const top = group(to,x,h+rise,0);
  for (const sign of [-1,1]) {
    const slope = group(top);
    slope.rotation.x = sign*pitch;
    const z = sign*length/2;
    box(slope,m.roof,0,-.18,z,width-.10,.26,length-.06);
    box(slope,m.section,0,-.33,z,width-.12,.06,length-.12);
    box(slope,m.tile,0,-.012,z,width,.13,length);
    const n = Math.floor(width/.32);
    for (let i=0;i<n;i++) box(slope,m.ridge,((i+.5)/n-.5)*width,.061,z,.115,.074,length);
    for (let i=1;i<6;i++) box(slope,m.tile,0,.046,(i/6)*sign*length,width,.034,.024);
  }
  round(top,m.ridge,0,.047,0,.095,width).rotation.z = Math.PI/2;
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

function furnish(room, m) {
  const cloth = mat(0x7b8a78), linen = mat(0xece3cd), blanket = mat(0xa67e69);
  box(room,mat(0xb9a17e),-2.17,.024,1.10,3.48,.034,2.62);
  const sofa = group(room,-2.42,0,.24);
  box(sofa,cloth,0,.27,0,2.57,.54,.86);
  box(sofa,cloth,0,.56,-.37,2.57,.47,.23);
  for (const x of [-1.16,1.16]) box(sofa,cloth,x,.48,.033,.26,.42,.82);
  for (const x of [-.65,0,.65]) box(sofa,linen,x,.56,.106,.61,.10,.61);
  round(room,m.wood,-2.38,.37,1.63,.46,.080);
  round(room,m.section,-2.38,.17,1.63,.15,.34);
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

export function buildHouse(scene) {
  const plot = group(scene), whole = group(plot), cut = group(plot);
  const m = finishes(), rear = group(plot);
  const windows = [
    ...facade(rear,m,0,-d/2,Math.PI,w,[[-3.26,1.55,.82,1.88],[2.45,1.82,.85,1.94]]),
    ...facade(rear,m,-w/2,0,-Math.PI/2,d,[[-.38,1.76,.95,2.07]]),
    ...facade(whole,m,w/2,0,Math.PI/2,d,[[1.47,1.59,.83,1.99]]),
    ...facade(whole,m,0,d/2,0,w,[[-2.81,1.92,.85,2.03],[.02,1.05,0,2.16],[2.86,1.53,.91,2.04]]),
  ];
  gable(rear,m,-w/2); gable(whole,m,w/2);
  const roofSample = group(cut);
  roof(roofSample,m,ROOF_SLICE.x,ROOF_SLICE.width);
  roof(whole,m,0,w+.56);
  const front = cutEdge(cut,m,0,d/2,0,w+.32);
  const side = cutEdge(cut,m,w/2,0,Math.PI/2,d-.34);
  const wallSample = group(side.edge,1.45,.42,0);
  box(wallSample,m.wallCore,0,.34,.01,1.48,.68,.34);
  box(wallSample,m.plaster,0,.33,-.17,1.48,.66,.045);
  const wallLining = box(wallSample,m.insulation,0,.34,.277,1.48,.68,.148);
  const ceiling = group(cut,ROOF_SLICE.x+.39,h+.22,.21);
  box(ceiling,m.insulation,0,.07,0,ROOF_SLICE.width+.17,.236,d-.06);
  box(ceiling,m.slab,0,-.094,0,ROOF_SLICE.width+.23,.086,d+.01);
  box(plot,m.floor,0,-.068,0,w+.05,.136,d+.05);
  const base = group(plot);
  const coreY = -.456, coreHeight = .197, insulationHeight = .109;
  box(base,m.slab,0,-.246,0,w+.31,.225,d+.31);
  const floorCore = box(base,m.floorCore,0,coreY,0,w+.31,coreHeight,d+.31);
  const floorInsulation = box(base,m.insulation,0,coreY+(coreHeight-insulationHeight)/2,0,w+.31,insulationHeight,d+.31);
  box(base,m.section,0,-.607,0,w+.43,.12,d+.43);
  furnish(cut,m);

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
    roofSample.position.y = layers ? LAYER_RISE : 0;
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
    roof: [view === 'whole' ? -w*.16 : ROOF_SLICE.x, h+rise+(layers ? LAYER_RISE : 0),0],
    walls: [w/2+(layers ? LAYER_GAP : 0),view === 'whole' ? 1.1 : .34, -d*.22],
    win: [3.2,1.42,view === 'whole' ? d/2 : -d/2],
    floor: [1.37,layers ? -.72 : -.31,d/2],
    air: [-.39,view === 'whole' ? 1.03 : .58,d/2+(layers ? LAYER_GAP : 0)],
    tb: [-w/2,.075,d/2],
  }[key];
}

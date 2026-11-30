import { box, group, mat, skin, surface } from './house-mesh.js?v=21bb07ae4e';
import { BALCONY, ENTRY, FRONT, PLAN, REAR, X, Z } from './apartment-plan.js?v=21bb07ae4e';
import { furnishApartment } from './apartment-interior.js?v=21bb07ae4e';

const { w,d,h,storey,stair } = PLAN;
const STREET = -storey-.06;
const BACK = REAR.map(([x,...v])=>[-x,...v]).reverse();

// Real openings in the wall. The cut keeps the lower edge of the front facade.
function facade(to,m,back,openings,height=h) {
  const wall=group(to,0,0,back?-Z:Z);
  wall.rotation.y=back?Math.PI:0;
  function solid(a,b,bottom,top,limit=height) {
    top=Math.min(top,limit);
    if (b-a<.01 || top<=bottom) return;
    skin(wall,m.plaster,(a+b)/2,(bottom+top)/2,0,b-a,top-bottom,.30,2.4);
  }
  const windows=[];
  let edge=-X;
  for (const [x,width,bottom,top] of openings) {
    const a=x-width/2,b=x+width/2,y=(top+bottom)/2,tall=top-bottom;
    solid(edge,a,0,h);
    solid(a,b,0,bottom,height<h && bottom>.1 ? bottom : height);
    solid(a,b,top,h);
    edge=b;
    const sill = bottom > .1 ? m.stone : m.steel;
    skin(wall,sill,x,bottom-.036,.039,width+.13,.067,.38,1.4);
    if (height<h) {
      for (const u of [a+.037,b-.037,x]) box(wall,m.steel,u,bottom+.17,.016,.043,.34,.092);
      box(wall,m.glass,x,bottom+.158,.032,width-.085,.30,.017).castShadow=false;
      continue;
    }
    const details=[];
    for (const u of [a+.035,x,b-.035]) details.push(box(wall,m.steel,u,y,.026,.062,tall,.155));
    for (const yy of [bottom+.035,top-.035]) details.push(box(wall,m.steel,x,yy,.026,width,.063,.155));
    box(wall,m.glass,x,y,.021,width-.11,tall-.093,.017).castShadow=false;
    const second=box(wall,m.outerPane,x,y,.067,width-.11,tall-.093,.012);
    second.castShadow=false;
    box(wall,m.stone,x,top+.048,.134,width+.135,.098,.066);
    const blind=group(wall,x,top-.076,.130);
    box(blind,m.roller,0,-.5,0,width-.12,1,.035);
    for (let i=1;i<15;i++) box(blind,m.slats,0,-i/15,.021,width-.13,.009,.012);
    windows.push({details,second,blind,tall});
  }
  solid(edge,X,0,h);
  return windows;
}

function slab(to,m,y) {
  skin(to,m.concrete,stair/2,y-.115,0,w+stair+.31,.23,d+.29,2.4);
}

function balcony(to,m,rail=true) {
  const {x,width,depth}=BALCONY;
  const b=group(to,x,0,Z+depth/2+.09);
  skin(b,m.concrete,0,-.107,0,width,.208,depth+.04,1.25);
  surface(b,m.paving,0,.005,0,width,depth,1.0);
  if (!rail) return;
  const z=depth/2-.035;
  box(b,m.steel,0,1.004,z,width,.056,.048);
  box(b,m.steel,0,.145,z,width,.032,.027);
  for (let i=0;i<=24;i++) box(b,m.steel,(i/24-.5)*(width-.085),.53,z,.018,.938,.022);
  for (const side of [-1,1]) {
    box(b,m.steel,side*(width/2-.032),1.004,.03,.047,.056,depth-.11);
    for (const t of [0,.31,.59]) box(b,m.steel,side*(width/2-.032),.52,z-t,.022,1.01,.022);
  }
}

function stairwell(to,m) {
  const block=group(to,X,0,0);
  skin(block,m.concrete,stair/2,-.11,-.08,stair,.22,2.06,1.3);
  const step=.256,rise=storey/16;
  for (let i=0;i<8;i++) {
    box(block,m.paving,.63,-(i+1)*rise-.08,.92+(i+.5)*step,1.12,.16,step+.025);
    box(block,m.paving,1.89,-(i+9)*rise-.08,.92+(7.5-i)*step,1.12,.16,step+.025);
  }
  box(block,m.concrete,stair/2,-storey/2-.086,3.39,stair,.172,.83);
  const hand=box(block,m.steel,1.25,.93-storey/4,1.94,.039,.045,Math.hypot(step*8,storey/2));
  hand.rotation.x=Math.atan2(storey/2,step*8);
  for (const i of [0,4,8]) box(block,m.steel,1.25,.44-i*rise,.92+i*step,.022,.92,.022);
  skin(block,m.stone,stair/2,.76,-1.14,stair,1.51,.19,1.2);
  box(block,m.steel,stair-.06,.44,-.14,.051,.88,1.95);
}

function closedStorey(to,m,y,ground) {
  const level=group(to,0,y,0);
  slab(level,m,0);
  const windows=[...facade(level,m,false,FRONT),...facade(level,m,true,BACK)];
  if (!ground) balcony(level,m);
  const stairX=X+stair/2;
  for (const z of [-Z,Z]) {
    skin(level,m.terracotta,stairX,h/2,z,stair+.14,h,.27,1.5);
    if (ground && z>0) {
      box(level,m.steel,stairX,1.06,z+.169,1.23,2.12,.08);
      box(level,m.glass,stairX,1.16,z+.216,1.03,1.76,.014).castShadow=false;
      box(level,m.steel,stairX-.30,1.05,z+.233,.021,.32,.026);
    } else {
      box(level,m.steel,stairX,h/2,z+Math.sign(z)*.167,.76,1.83,.082);
      box(level,m.glass,stairX,h/2,z+Math.sign(z)*.212,.65,1.71,.014).castShadow=false;
      for (const y of [.83,1.38,1.93]) box(level,m.steel,stairX,y,z+Math.sign(z)*.237,.70,.043,.027);
    }
  }
  skin(level,m.plaster,X+stair,h/2,0,.25,h,d+.29,2.5);
  skin(level,m.concrete,-X-.07,h/2,0,.22,h,d+.29,2.1);
  // Party wall at the edge of the shown building bay.
  skin(level,m.plaster,-X-.79,h/2,-Z,1.24,h,.28,2.4);
  skin(level,m.plaster,-X-.79,h/2,Z,1.24,h,.28,2.4);
  skin(level,m.plaster,-X-1.44,h/2,0,.22,h,d+.29,2.5);
  return windows;
}

function street(scene,m) {
  const root=group(scene);
  const pavement=mat(0x7b7d73,{map:m.paving.map,normalMap:m.paving.normalMap,roughness:.96});
  const asphalt=mat(0x545957,{map:m.stone.map,normalMap:m.stone.normalMap,roughness:.99});
  surface(root,asphalt,0,STREET-.13,3,210,190,3.4);
  surface(root,pavement,0,STREET,0,150,15.9,1.29);
  for (const z of [-7.95,7.95]) skin(root,m.concrete,0,STREET-.067,z,150,.14,.24,1.3);
  for (let x=-65; x<=65;x+=7) box(root,m.marking,x,STREET-.121,11.15,3.82,.004,.079);
  return root;
}

export function buildApartment(scene,common,models) {
  const m={...common,glass:common.glass.clone(),steel:mat(0x514e42,{metalness:.36,roughness:.37}), roller:mat(0xa59c84),
    concrete:mat(0xb9af9c,{normalMap:common.plaster.normalMap,roughness:.95}),
    terracotta:mat(0xbe937c,{map:common.plaster.map,normalMap:common.plaster.normalMap,roughness:.90}),
    marking:mat(0xaaa491)};
  const plot=group(scene), outside=group(plot), interior=group(plot);
  const context=group(plot), site=street(scene,m);
  closedStorey(context,m,-storey,true);
  const exteriorWindows=closedStorey(outside,m,0,false);
  closedStorey(outside,m,storey,false);
  slab(outside,m,storey*2);
  skin(outside,m.paving,stair/2,storey*2+.05,0,w+stair+.34,.17,d+.33,2.8);
  for (const z of [-Z,Z]) box(outside,m.concrete,stair/2,storey*2+.24,z,w+stair+.34,.48,.29);
  for (const x of [-X,X+stair]) box(outside,m.concrete,x,storey*2+.24,0,.29,.48,d+.32);
  skin(outside,m.plaster,0,storey*2+.43,-2.25,1.28,.83,.90,1.6);
  box(outside,m.concrete,0,storey*2+.87,-2.25,1.45,.098,1.01);

  slab(interior,m,0);
  const windows=facade(interior,m,true,BACK);
  facade(interior,m,false,FRONT,.31);
  balcony(interior,m);
  skin(interior,m.plaster,-X,.66,0,.29,1.32,d+.13,2.1);
  // A short full-height return shows where the split's indoor unit is mounted.
  skin(interior,m.plaster,-X,1.93,2.25,.29,1.34,1.37,2.1);
  stairwell(interior,m);
  const rooms=furnishApartment(interior,m,models);
  rooms.entry = group(interior,X+1.07,.34,ENTRY.z-.18);
  const flatAnchor=group(outside,-2.35,1.24,Z+BALCONY.depth+.09);
  const edges=[-1,1].map(sign=>box(interior,m.insulation,0,.159,sign*(Z+.198),w,.314,.123));
  const sample=group(interior,3.0,0,-Z-.35);
  box(sample,m.concrete,0,.49,0,2.10,.91,.12);
  box(sample,m.insulation,0,.49,-.097,2.10,.91,.065);
  box(sample,m.plaster,0,.49,-.163,2.10,.91,.049);
  const layerAnchors={walls:group(interior,.72,.49,Z+.28),win:group(interior,REAR[2][0],1.87,-Z+.12)};
  let active='cut';
  function setView(view) {
    active=view;
    outside.visible=view==='whole';
    interior.visible=!outside.visible;
    context.visible=true;
    sample.visible=active==='layers' && edges[0].visible;
  }
  function update({walls,win,shade}) {
    for (const edge of edges) edge.visible=walls==='lower';
    sample.visible=active==='layers' && walls==='lower';
    for (const {details,second,blind,tall} of [...windows,...exteriorWindows]) {
      second.visible=win==='lower';
      for (const item of details) item.material=second.visible?m.upgradedFrame:m.steel;
      blind.scale.y=(tall-.12)*(1-shade);
      blind.visible=shade<.995;
    }
  }
  return { plot,site,rooms,flatAnchor,layerAnchors,setView,update };
}

export function apartmentFlow(key) {
  return {
    walls: [.88,.68,Z], win: [3.38,1.47,-Z],
    air: [-3.04,.60,Z], tb: [4.68,-.14,Z],
  }[key];
}

export const APARTMENT_DEVICES = {
  freestanding: [-3.94,0,3.14], hearth: [-.48,0,3.25],
  boiler: [4.70,1.06,2.53], boilerYaw: -Math.PI/2,
  split: [-4.78,h-.62,2.25], splitYaw: Math.PI/2,
  outdoor: [-3.94,.012,Z+BALCONY.depth*.55], outdoorYaw: 0,
  window: [-2.14,1.33,Z-.05], windowYaw: 0,
};

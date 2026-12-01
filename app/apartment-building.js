import { box, group, mat, skin, surface } from './house-mesh.js?v=ad861ca528';
import { facadePoint, faceLength, sideFrame, STAIR, STOREY } from './apartment-plan.js?v=ad861ca528';
import { appliancePositions, furnishApartment } from './apartment-interior.js?v=ad861ca528';
import { cladWall, COAT, windowFrames } from './house-fabric.js?v=ad861ca528';

const stair=STAIR, storey=STOREY, STREET=-storey-.06;

function facadeWindow(wall,m,x,width,bottom,top,cut) {
  const sill=skin(wall,bottom>.16?m.stone:m.steel,x,bottom-.036,.039,width+.13,.067,.38,1.4);
  const glazing=windowFrames(wall,m,x,width,bottom,top,{original:m.steel,cut});
  const blind=cut?null:group(wall,x,top-.076,.13);
  let slats;
  if (blind) {
    box(blind,m.stone,0,.124,.004,width+.135,.098,.066);
    slats=group(blind);
    box(slats,m.roller,0,-.5,0,width-.12,1,.035);
    for (let i=1;i<15;i++) box(slats,m.slats,0,-i/15,.021,width-.13,.009,.012);
  }
  return (improved,coat,shade) => {
    glazing(improved);
    const extension=coat?COAT:0;
    sill.position.z=.039+extension/2;
    sill.scale.z=1+extension/.38;
    if (slats) {
      blind.position.z=.13+extension;
      slats.scale.y=(top-bottom-.12)*(1-shade);
      slats.visible=shade<.995;
    }
  };
}

export function buildApartment(scene,common,models,plan,h) {
  const [w,d]=plan.size;
  const X=w/2, Z=d/2, stairX=-X-stair/2;
  const devices=appliancePositions(plan,h);

  function facade(to,m,side,height=h) {
    const {x,z,yaw,sign}=sideFrame(side,w,d), half=faceLength(side,w,d)/2;
    const wall=group(to,x,0,z), exposed=plan.faces.includes(side), cut=height<h;
    const openings=(plan.windows[side] ?? []).map(([u,...v])=>[sign*(u-half),...v]).sort(([a],[b])=>a-b);
    wall.rotation.y=yaw;
    function insulation(a,b,bottom,top,section=false) {
      const corner=plan.faces.includes('right');
      const start=corner && side==='right' && a===-half ? a-.15 : a;
      const end=corner && side==='front' && b===half ? b+.15+COAT : b;
      jackets.push(cladWall(wall,m,start,end,bottom,top,{expose:section}));
    }
    function solid(a,b,bottom,top) {
      top=Math.min(top,height);
      if (b-a<.01 || top<=bottom) return;
      skin(wall,exposed?m.plaster:m.concrete,(a+b)/2,(bottom+top)/2,0,b-a,top-bottom,.30,2.4);
      if (!exposed) return;
      const section=cut && top===height;
      if (section) skin(wall,m.brick,(a+b)/2,top+.002,0,b-a,.009,.27,1.3);
      insulation(a,b,bottom,top,section);
    }
    if (exposed) insulation(-half,half,Math.min(h-storey,-.23),0);
    const windows=[];
    let edge=-half;
    for (const [x,width,bottom,top] of openings) {
      const a=x-width/2,b=x+width/2;
      solid(edge,a,0,h);
      solid(a,b,0,bottom);
      solid(a,b,top,h);
      edge=b;
      // A low cut through the balcony door keeps the glazing visible even on
      // a single-aspect plan, without hiding the rooms behind the front wall.
      if (height-bottom>.30) windows.push(facadeWindow(wall,m,x,width,bottom,Math.min(top,height),cut));
    }
    solid(edge,half,0,h);
    return windows;
  }

  function slab(to,m,y) {
    skin(to,m.concrete,-stair/2,y-.115,0,w+stair+.31,.23,d+.29,2.4);
  }

  function balcony(to,m) {
    if (!plan.balcony) return;
    const [x,width,depth]=plan.balcony;
    const b=group(to,x-X,0,Z+depth/2+.09);
    skin(b,m.concrete,0,-.107,0,width,.208,depth+.04,1.25);
    surface(b,m.paving,0,.005,0,width,depth,1.0);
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
    const block=group(to,-X-stair,0,0);
    const doorZ=plan.entry[0]-Z;
    skin(block,m.concrete,stair/2,-.11,doorZ-.42,stair,.22,2.21,1.3);
    const step=.256,rise=storey/16, start=doorZ+.675;
    for (let i=0;i<8;i++) {
      box(block,m.paving,.63,-(i+1)*rise-.08,start+(i+.5)*step,1.12,.16,step+.025);
      box(block,m.paving,1.89,-(i+9)*rise-.08,start+(7.5-i)*step,1.12,.16,step+.025);
    }
    box(block,m.concrete,stair/2,-storey/2-.086,start+2.44,stair,.172,.83);
    const hand=box(block,m.steel,1.25,.93-storey/4,start+1.02,.039,.045,Math.hypot(step*8,storey/2));
    hand.rotation.x=Math.atan2(storey/2,step*8);
    for (const i of [0,4,8]) box(block,m.steel,1.25,.44-i*rise,start+i*step,.022,.92,.022);
    skin(block,m.stone,stair/2,.76,doorZ-1.45,stair,1.51,.19,1.2);
    box(block,m.steel,stair-.06,.44,doorZ-.54,.051,.88,1.95);
  }

  function closedStorey(to,m,y,ground) {
    const level=group(to,0,y,0);
    slab(level,m,0);
    const windows=['front','back','right']
      .flatMap(side=>facade(level,m,side));
    if (!ground) balcony(level,m);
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
    skin(level,m.plaster,-X-stair,h/2,0,.25,h,d+.29,2.5);
    if (!plan.faces.includes('right')) {
      for (const z of [-Z,Z]) skin(level,m.plaster,X+.72,h/2,z,1.33,h,.28,2.4);
      skin(level,m.plaster,X+1.43,h/2,0,.22,h,d+.29,2.5);
    }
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

  const m={...common,glass:common.glass.clone(),steel:mat(0x514e42,{metalness:.36,roughness:.37}), roller:mat(0xa59c84),
    concrete:mat(0xb9af9c,{normalMap:common.plaster.normalMap,roughness:.95}),
    terracotta:mat(0xbe937c,{map:common.plaster.map,normalMap:common.plaster.normalMap,roughness:.90}),
    marking:mat(0xaaa491)};
  const plot=group(scene), outside=group(plot), interior=group(plot);
  const context=group(plot), site=street(scene,m), jackets=[];
  const groundWindows=closedStorey(context,m,-storey,true);
  const exteriorWindows=closedStorey(outside,m,0,false);
  const upperWindows=closedStorey(outside,m,storey,false);
  slab(outside,m,storey*2);
  skin(outside,m.paving,-stair/2,storey*2+.05,0,w+stair+.34,.17,d+.33,2.8);
  for (const z of [-Z,Z]) box(outside,m.concrete,-stair/2,storey*2+.24,z,w+stair+.34,.48,.29);
  for (const x of [-X-stair,X]) box(outside,m.concrete,x,storey*2+.24,0,.29,.48,d+.32);
  skin(outside,m.plaster,0,storey*2+.43,-2.25,1.28,.83,.90,1.6);
  box(outside,m.concrete,0,storey*2+.87,-2.25,1.45,.098,1.01);

  slab(interior,m,0);
  const windows=[...facade(interior,m,'front',.63),
    ...facade(interior,m,'back',plan.windows.back?h:.93),
    ...facade(interior,m,'right',plan.faces.includes('right')?h:.31),
    ...facade(interior,m,'left',.31)];
  balcony(interior,m);
  // The cut tears down shared walls; wall units on them keep a pilaster.
  const {mount}=devices;
  if (!mount.exposed) {
    if (mount.side==='back') box(interior,m.plaster,mount.at,h/2,-Z+.145,1.48,h,.29);
    else if (mount.side==='right') box(interior,m.plaster,w/2-.145,h/2,mount.at,.29,h,1.48);
    else box(interior,m.plaster,-w/2+.145,h/2,mount.at,.29,h,1.48);
  }
  stairwell(interior,m);
  const rooms=furnishApartment(interior,m,models,plan);
  const flatAnchor=group(outside,0,1.53,Z+(plan.balcony?.[2] ?? .04));
  if (devices.bracket) {
    const [x,y,z]=devices.outdoor, support=group(plot,x,y-.06,z);
    for (const offset of [-.39,.39]) {
      box(support,m.steel,offset,0,-.13,.056,.05,.67);
      box(support,m.steel,offset,-.17,-.43,.055,.34,.045);
    }
    support.visible=false;
    plot.userData.condenserSupport=support;
  }
  function setView(view) {
    outside.visible=view==='whole';
    interior.visible=!outside.visible;
  }
  function update({walls,win,shade}) {
    for (const edge of jackets) edge.visible=walls;
    for (const setWindow of [...windows,...exteriorWindows]) setWindow(win,walls,shade);
    // The frontage is continuous; the selected windows are only on our floor.
    for (const setWindow of [...groundWindows,...upperWindows]) setWindow(false,walls,.74);
  }
  function flow(key,view) {
    const primary=plan.windows.right?'right':'front';
    const side=key==='walls' ? primary : key==='win' && plan.windows.back && view==='cut' ? 'back' : 'front';
    const length=faceLength(side,w,d);
    const opening=plan.windows[side]?.[0];
    const positions={walls:[length*.76,view==='whole'?1.17:.23], win:[opening?.[0]??length*.46,view==='whole'?1.35:side==='back'?1.33:.27],
      air:[length*.18,view==='whole'?1.27:.45], tb:[length*.91,.03]};
    if (!positions[key]) return;
    const [u,y]=positions[key], {yaw}=sideFrame(side,w,d);
    return {position:facadePoint(side,w,d,u,y,.2),direction:[Math.sin(yaw),key==='win'?.55:.20,Math.cos(yaw)]};
  }
  return { plot,site,rooms,flatAnchor,devices,setView,update,flow };
}

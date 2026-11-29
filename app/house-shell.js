import * as T from './vendor/three-0.183.2/three.module.min.js';
import { box, finish, furnish, group, mat, mesh, random } from './house-objects.js?v=78c8d49654';

export const HOUSE = { w: 10.12, d: 7.91, h: 2.6, rise: 1.53 };

function facade(host, x, z, yaw, length, openings, height, m) {
  const g = group(host, x, 0, z);
  g.rotation.y = yaw;
  const span = (a, b, y1, y2) => {
    if (b - a > .001 && y2 > y1) box(g, m.wall, (a+b)/2, (y1+y2)/2, 0, b-a, y2-y1, .26);
  };
  const trim = (a, b) => box(g, m.base, (a+b)/2, .15, .13, b-a, .30, .046);
  const shades = [], glazing = [];
  let from = -length/2;
  for (const [u, w, bottom, top] of openings) {
    const a = u-w/2, b = u+w/2, mid = (bottom+top)/2;
    span(from,a,0,height); trim(from,a);
    span(a,b,0,bottom); span(a,b,top,height);
    if (bottom) {
      trim(a,b);
      box(g,m.stone,u,bottom-.028,.04,w+.18,.056,.34);
      box(g,m.frame,u,mid,0,w,top-bottom,.085);
      box(g,m.glass,u,mid,.053,w-.11,top-bottom-.11,.034);
      const upgraded = box(g,m.double,u,mid,.077,w-.11,top-bottom-.11,.018);
      glazing.push(upgraded);
      box(g,m.frame,u,mid,.098,.035,top-bottom-.08,.045);
      const blind = group(g,u,top,.13);
      box(blind,m.shade,0,-.5,.035,w-.055,1,.033);
      for(let j=1;j<9;j++) box(blind,m.frame,0,-j/9,.056,w-.055,.009,.009);
      shades.push([blind,top-bottom]);
    } else {
      box(g,m.stone,u,top+.02,.08,w+.12,.08,.22);
      box(g,m.frame,u,mid,0,w,top,.12);
      box(g,m.door,u,mid,.071,w-.11,top-.07,.058);
      for (const offset of [-.26,0,.26]) box(g,m.wood,u+offset,mid,.103,.014,top-.16,.011);
      box(g,m.stone,u+.34,1.01,.13,.10,.035,.035);
    }
    from = b;
  }
  span(from,length/2,0,height); trim(from,length/2);
  return { shades, glazing };
}

function roof(host, x, width, side, m) {
  const { d,h,rise } = HOUSE;
  const run = d/2+.29, pitch = Math.atan2(rise,run), length = Math.hypot(run,rise);
  const g = group(host,x,h+rise,0);
  g.rotation.x = side*pitch;
  box(g,m.roof,0,-.04,side*length/2,width,.12,length);
  box(g,m.wood,0,-.10,side*length,width+.04,.13,.10);
  const tiles = new T.CylinderGeometry(.075,.092,.46,8,1,true,Math.PI/2,Math.PI);
  const cols = Math.floor(width/.173), rows = Math.ceil(length/.33);
  const many = new T.InstancedMesh(tiles,m.tile,cols*rows);
  const rng = random(451), dummy = new T.Object3D();
  dummy.rotation.x = Math.PI/2;
  for(let row=0,i=0;row<rows;row++) for(let col=0;col<cols;col++,i++) {
    dummy.position.set((col+.5)*width/cols-width/2,.023,side*(row+.5)*length/rows);
    dummy.updateMatrix();
    many.setMatrixAt(i,dummy.matrix);
    many.setColorAt(i,new T.Color().setHSL(.038+rng()*.034,.43+rng()*.10,.38+rng()*.16));
  }
  many.castShadow = many.receiveShadow = true;
  g.add(many);
}

function gable(host, x, material) {
  const { h,d,rise } = HOUSE;
  const s = new T.Shape();
  s.moveTo(-d/2,0); s.lineTo(d/2,0); s.lineTo(0,rise); s.closePath();
  const wall = mesh(host,new T.ExtrudeGeometry(s,{depth:.26,bevelEnabled:false}),material,x-.13,h,0);
  wall.rotation.y = Math.PI/2;
}

function ridge(host, x, width, m) {
  const cap = mesh(host,new T.CylinderGeometry(.12,.12,width,12),m.roof,x,HOUSE.h+HOUSE.rise+.053,0);
  cap.rotation.z=Math.PI/2;
}

export function buildHouse(scene) {
  const { w,d,h } = HOUSE;
  const plot = group(scene);
  const house = group(plot), cut = group(house), whole = group(house);
  const m = {
    wall:mat(0xf3ede0,{map:finish('wall',3,2)}), base:mat(0x8d9686), stone:mat(0xc5baa6),
    frame:mat(0x354847), glass:mat(0x9eb9bd,{roughness:.25,metalness:.13}),
    double:mat(0x65989b,{roughness:.19,metalness:.22}), door:mat(0x597064),
    shade:mat(0xd2c8aa), roof:mat(0x995438), tile:mat(0xffffff), wood:mat(0x7a5542),
    slab:mat(0xaaa193), floor:mat(0xffffff,{map:finish('tile',5,4)}), insulation:mat(0xd8ac54),
  };
  box(house,m.slab,0,-.175,0,w+.15,.34,d+.15);
  box(house,m.floor,0,-.026,0,w,.057,d);
  const openings = [
    facade(house,0,-d/2,Math.PI,w,[[-3.15,1.52,1,2.12],[0,1.25,1.04,2.12],[3.25,1.46,1,2.12]],h,m),
    facade(house,-w/2,0,-Math.PI/2,d,[[1.05,1.38,.91,2.10]],h,m),
    facade(whole,w/2,0,Math.PI/2,d,[[-.74,1.48,1.03,2.14]],h,m),
    facade(whole,0,d/2,0,w,[[-2.8,2.13,.85,2.17],[.08,1.03,0,2.2],[2.97,1.64,1.02,2.12]],h,m),
  ];
  gable(house,-w/2,m.wall); gable(whole,w/2,m.wall);
  for (const side of [-1,1]) roof(whole,0,w+.63,side,m);
  ridge(whole,0,w+.63,m);
  roof(cut,-3.43,3.83,-1,m); ridge(cut,-3.43,3.83,m);
  box(cut,m.slab,-3.43,h-.077,-d/4,3.72,.15,d/2+.14);
  for (const px of [-4.62,-2.18]) {
    const rafter = box(cut,m.wood,px,h+HOUSE.rise/2-.16,-d/4,.15,.19,Math.hypot(d/2,HOUSE.rise));
    rafter.rotation.x = -Math.atan2(HOUSE.rise,d/2);
  }
  for (const [z,dir,len] of [[d/2,0,w],[0,Math.PI/2,d]]) {
    const side = group(cut,dir ? w/2 : 0,0,z); side.rotation.y = dir;
    box(side,m.wall,0,.185,0,len,.37,.26);
    box(side,m.base,0,.125,.13,len,.25,.046);
  }
  box(cut,m.wall,-.27,.65,1.84,.17,1.30,3.69);
  for (const [x,width] of [[-3.6,2.8],[-.35,1.45],[2.65,2.8],[4.74,.52]]) {
    box(cut,m.wall,x,h/2,-.57,width,h,.14);
  }
  for(const x of [-1.45,1.10]) box(cut,m.wall,x,.67,-2.26,.15,1.34,3.25);
  const bed = mat(0xd0b99a), cover = mat(0xa05d42), oak = mat(0x997458);
  box(cut,oak,-.57,.23,-2.76,1.10,.46,1.92);
  box(cut,bed,-.57,.50,-2.76,1.08,.16,1.91);
  box(cut,cover,-.57,.60,-2.56,1.10,.09,1.39);
  box(cut,mat(0xf5edda),-.57,.61,-3.52,.70,.14,.32);
  box(cut,oak,.73,.44,-3.31,.35,.87,.77);
  const appliances = furnish(house,h);
  const chimney = group(whole,-3.1,3.32,-1.92);
  box(chimney,m.wall,0,.52,0,.61,1.18,.56);
  box(chimney,m.roof,0,1.15,0,.77,.13,.73);

  // Cor em corte para indicar melhorias de U, sem inferir materiais ou espessuras reais.
  const cutWall = box(cut,m.insulation,w/2,.38,0,.22,.045,d);
  const frontWall = box(cut,m.insulation,0,.38,d/2,w,.045,.22);
  const outerWall = box(whole,mat(0xe0d8bc),w/2+.135,.16,0,.046,.31,d);
  const roofFill = box(cut,m.insulation,-3.43,h+.018,-d/4,3.79,.11,d/2+.19);
  const roofEdge = box(whole,m.insulation,0,h-.033,d/2+.161,w+.23,.065,.12);
  const floorFill = box(house,m.insulation,0,-.21,d/2+.079,w+.12,.10,.025);

  // Base da maquete, passeio e unidade exterior fora da parede.
  const garden = mat(0xa9ac86), earth = mat(0xbdb39a), path = mat(0xd4cab3);
  box(plot,earth,0,-.63,0,13.8,.46,10.85);
  box(plot,garden,0,-.39,0,13.82,.085,10.87);
  box(plot,path,0,-.346,0,w+.73,.07,d+.72);
  box(plot,path,.08,-.304,4.89,1.62,.08,1.10);
  box(plot,m.stone,.08,-.215,d/2+.31,1.47,.17,.66);
  box(plot,m.stone,5.85,-.196,.22,1.15,.26,.69);

  const solar = group(scene);
  mesh(solar,new T.SphereGeometry(.52,20,12),new T.MeshBasicMaterial({color:0xf6c85b}),0,0,0,false);
  return { plot, house, cut, whole, solar, appliances, openings, cutWall, frontWall,
    outerWall, roofFill, roofEdge, floorFill };
}

import * as T from './vendor/three-0.183.2/three.module.min.js';
import { box, group, mat, mesh, round, skin, surface } from './house-mesh.js?v=ad861ca528';
import { media } from './house-materials.js?v=ad861ca528';
import { planPartitions, roomName } from './apartment-plan.js?v=ad861ca528';
import { RoundedBoxGeometry } from './vendor/three-0.183.2/RoundedBoxGeometry.js';

const soft = (to,m,x,y,z,w,h,d) => mesh(to,new RoundedBoxGeometry(w,h,d,2,.05),m,x,y,z);

// Low wall sections and open leaves preserve the plan and the route through the hall.
function partition(to, { x, z, yaw, a, b, doors, entry }, m) {
  const wall = group(to,x,0,z);
  wall.rotation.y = yaw;
  const skirting = m.wood;
  function stretch(from,end) {
    if (end-from < .02) return;
    const u = (end+from)/2, width = end-from;
    skin(wall,m.paint,u,.435,0,width,.87,.13,1.8);
    box(wall,m.cut,u,.874,0,width,.008,.126);
    for (const s of [-1,1]) box(wall,skirting,u,.038,s*.069,width,.071,.012);
  }
  let cursor = a;
  for (const [u,width,side] of doors) {
    const half = width/2;
    stretch(cursor,u-half-.029);
    cursor = u+half+.029;
    for (const j of [-1,1]) box(wall,m.floor,u+j*(half+.017),.438,0,.043,.87,.173);
    const pivot = group(wall,u-half+.017,0,side*.056);
    pivot.rotation.y = -side * 1.44;
    const height = entry ? 1.09 : .78;
    skin(pivot,entry?m.wood:m.door,half-.021,height/2+.022,0,width-.053,height,.038,1.4);
    for (const s of [-1,1]) box(pivot,m.metal,width-.115,height*.80,s*.035,.10,.026,.035);
  }
  stretch(cursor,b);
}

function bed(to,m,x,z,w,d,colour) {
  const bed = group(to,x,0,z);
  const fabric = mat(colour), offset = d*.17;
  for (const i of [-1,1]) for (const j of [-1,1]) box(bed,m.wood,i*(w/2-.09),.076,j*(d/2-.11),.071,.15,.071);
  soft(bed,m.wood,0,.23,0,w,.22,d);
  soft(bed,m.linen,0,.406,0,w-.033,.22,d-.039);
  soft(bed,fabric,0,.541,offset,w+.066,.081,d*.63);
  box(bed,fabric,0,.434,d/2-.008,w+.045,.165,.043);
  const count=w>1.2?2:1;
  for (let i=0;i<count;i++) soft(bed,m.linen,((i+.5)/count-.5)*w,.574,-d*.30,w/count*.84,.133,.43);
  soft(bed,m.wood,0,.46,-d/2-.025,w+.096,.84,.072);
}

function cupboard(to,m,x,z,w,d,h,yaw=0) {
  const cabinet = group(to,x,0,z);
  cabinet.rotation.y = yaw;
  skin(cabinet,m.floor,0,h/2,0,w,h,d,1.6);
  const panels = w > 1.15 ? 3 : 2;
  const step = w/panels;
  for (let i=0;i<panels;i++) {
    const u=(i+.5)*step-w/2;
    box(cabinet,m.board,u,h/2+.025,d/2,step-.011,h-.072,.032);
    box(cabinet,m.metal,u+step*.34,h*.49,d/2+.026,.020,.175,.025);
  }
}

function dining(to,m,x,z) {
  const set=group(to,x,0,z);
  const tabletop = (host,x,y,z,w,h,d) => soft(host,m.wood,x,y,z,w,h,d);
  tabletop(set,0,.74,0,1.06,.066,.73);
  for (const x of [-.45,.45]) for (const z of [-.29,.29]) box(set,m.wood,x,.35,z,.062,.72,.062);
  for (const s of [-1,1]) {
    const chair=group(set,0,0,s*.64);
    chair.rotation.y = s > 0 ? 0 : Math.PI;
    tabletop(chair,0,.425,0,.38,.074,.405);
    for (const x of [-.163,.163]) {
      box(chair,m.wood,x,.206,-.164,.042,.40,.041);
      box(chair,m.wood,x,.415,.169,.042,.83,.041);
    }
    tabletop(chair,0,.714,.17,.375,.23,.045);
  }
  round(set,m.pottery,.27,.802,.06,.123,.06,.159);
  for (const [x,z] of [[.193,.052],[.312,.112],[.270,-.022]]) round(set,m.fruit,x,.853,z,.050,.073);
}

const extent = ([,l,r,b,f],w,d) => [l-w/2,r-w/2,b-d/2,f-d/2];

function living(to,m,models,[l,r,b,f],kind) {
  const width=r-l, depth=f-b, studio=kind==='studio', open=kind==='open';
  const x=l+width*(studio?.34:.46), z=b+(open?1.25:.71);
  surface(to,m.rug,x,.018,z+1.07,Math.min(width*.76,2.68),1.42,1.35);
  const couch=group(to,x,0,z);
  couch.scale.x=Math.min(1,width*(studio?.45:.64)/2.33);
  const substitute=group(couch);
  soft(substitute,m.cloth,0,.26,0,2.28,.40,.78);
  soft(substitute,m.cloth,0,.56,-.28,2.31,.52,.22);
  for (const x of [-1.03,1.03]) soft(substitute,m.cloth,x,.44,0,.24,.42,.79);
  for (const x of [-.65,0,.65]) soft(substitute,m.linen,x,.47,.087,.59,.126,.53);
  models.load(media('sofa/sofa_02.gltf'),({scene}) => {
    const span=new T.Box3().setFromObject(scene).getSize(new T.Vector3());
    scene.scale.setScalar(2.27/span.x);
    const bounds=new T.Box3().setFromObject(scene), center=bounds.getCenter(new T.Vector3());
    scene.position.set(-center.x,-bounds.min.y,-center.z);
    scene.traverse(o => { if (o.isMesh) o.castShadow=o.receiveShadow=true; });
    couch.add(scene);
    substitute.visible=false;
  },undefined,() => {});
  round(to,m.wood,x,.322,z+1.08,.34,.059);
  round(to,m.black,x,.156,z+1.08,.11,.31);
  box(to,m.book,x+.04,.368,z+1.12,.24,.033,.13).rotation.y=.23;
  if (studio) {
    bed(to,m,r-.91,f-1.33,1.32,1.95,0xb58b74);
    kitchen(to,m,[r-2.26,r,b,b+2.65],true);
  } else if (open) {
    kitchen(to,m,[l,r,b,b+1.02],true);
  } else if (width>3.5 && depth>2.8) {
    dining(to,m,r-.77,f-1.1);
  }
}

function kitchen(to,m,[l,r,b,f],linear=false) {
  const x=(l+r)/2, z=(b+f)/2;
  const counter=linear ? group(to,x,0,b+.39) : group(to,r-.40,0,z+.18);
  counter.rotation.y=linear ? 0 : -Math.PI/2;
  const length=Math.min(linear?r-l-.18:f-b-.62,2.9);
  cupboard(counter,m,0,0,length,.60,.88);
  skin(counter,m.paving,0,.912,0,length+.03,.064,.64,.64);
  const hob=length*.28;
  box(counter,m.black,-hob,.951,0,.48,.019,.43);
  for (const x of [-hob-.12,-hob+.12]) for (const z of [-.105,.105]) round(counter,m.metal,x,.965,z,.067,.009);
  box(counter,m.metal,hob,.95,0,.47,.028,.34);
  box(counter,m.black,hob,.967,0,.33,.011,.22);
  round(counter,m.metal,hob+.17,1.047,-.19,.027,.17);
  if (!linear) {
    const fridge=group(to,l+.34,0,f-.36);
    soft(fridge,m.linen,0,.87,0,.58,1.74,.59);
    box(fridge,m.metal,.14,1.11,-.302,.022,.29,.028);
  }
}

function bathroom(to,m,[l,r,b,f]) {
  const z=b+.45, x=l+.43;
  const shower=group(to,x,0,z);
  soft(shower,m.linen,0,.064,0,.72,.12,.74);
  box(shower,m.ceramic,0,.12,0,.62,.015,.64);
  box(shower,m.metal,0,.16,.36,.74,.025,.027);
  const toilet=group(to,r-.34,0,b+.30);
  soft(toilet,m.linen,0,.206,.15,.28,.39,.39);
  soft(toilet,m.linen,0,.442,0,.34,.56,.20);
  round(toilet,m.linen,0,.399,.204,.181,.126,.238).scale.z=1.35;
  round(toilet,m.ceramic,0,.465,.207,.127,.012).scale.z=1.4;
  const basin=group(to,r-.32,0,f-.27);
  cupboard(basin,m,0,0,.46,.35,.72);
  soft(basin,m.linen,0,.766,0,.44,.13,.35);
  round(basin,m.metal,0,.856,.109,.016,.10);
}

// Wall units need a full-height surface in the cut. Choose the exposed side
// that the cut keeps standing: back, then right, else the shared wall,
// which gets a pilaster drawn behind the unit.
export function appliancePositions(plan,h) {
  const [w,d]=plan.size, X=w/2, Z=d/2, front=d;
  const living=plan.rooms.find(([key])=>['studio','open','living'].includes(key));
  const [l,r,b,f]=extent(living,w,d);
  const kitchen=plan.rooms.find(([key])=>key==='kitchen');
  const [kl,kr,kb,kf]=kitchen ? extent(kitchen,w,d) : [l,r,b,f];
  const window=plan.windows.front.find(([u])=>u>=l+w/2 && u<=r+w/2) ?? plan.windows.front[0];
  const [centre,width,sill]=window;
  const balcony=plan.balcony;
  const mount=plan.windows.back ? 'back' : plan.faces.includes('right') ? 'right' : 'left';
  const zx=(l+r)/2-w/2, zz=(b+f)/2-d/2;
  const splitAt={back:[zx,h-.54,-Z+.30,0],right:[w/2-.30,h-.54,zz,-Math.PI/2],
    left:[-w/2+.30,h-.54,zz,Math.PI/2]}[mount];
  const boilerAt={back:[(kl+kr)/2-w/2,1.25,-Z+.30,0],right:[w/2-.30,1.25,(kb+kf)/2-d/2,-Math.PI/2],
    left:[-w/2+.30,1.25,(kb+kf)/2-d/2,Math.PI/2]}[mount];
  return {
    freestanding:[l+.82-w/2,0,f-.91-d/2],
    hearth:[l+.42-w/2,0,f-1.53-d/2], hearthYaw:Math.PI/2,
    boiler:boilerAt.slice(0,3), boilerYaw:boilerAt[3],
    split:splitAt.slice(0,3), splitYaw:splitAt[3],
    outdoor:[balcony ? balcony[0]-w/2-balcony[1]/2+.67 : l+.62,balcony ? .009 : 1.02,d/2+(balcony ? balcony[2]*.68 : .43)],
    outdoorYaw:0, bracket:!balcony,
    mount:{side:mount,at:mount==='back' ? zx : zz,exposed:mount!=='left'},
    window:[centre-w/2+Math.max(0,width/2-.55),Math.max(sill+.32,.77),d/2-.13],windowYaw:0,
  };
}

export function furnishApartment(to,m,models,plan) {
  const [w,d]=plan.size;
  const fitting={...m,paint:mat(0xd5cec0),cut:mat(0xe2cbb0),door:mat(0xaf8466,{map:m.floor.map,roughness:.62}),board:mat(0xafa899),
    linen:mat(0xe7dfd2),cloth:mat(0x746856),ceramic:mat(0xb4baa9),metal:mat(0xada395,{metalness:.70,roughness:.36}),
    rug:mat(0x9d7b6a,{roughness:.97}),black:mat(0x252927),pottery:mat(0x848e72),fruit:mat(0xb1733d),book:mat(0x647c79)};
  const labels=[];
  for (const room of plan.rooms) {
    const [key]=room, rect=extent(room,w,d), [l,r,b,f]=rect;
    const x=(l+r)/2, z=(b+f)/2, tile=['bath','bath2','kitchen','utility'].includes(key);
    surface(to,tile?m.paving:m.floor,x,.009,z,r-l,f-b,tile?.81:1.75);
    if (key.startsWith('bed')) {
      const first=key==='bed1', colour=first?0xb58b74:key==='bed2'?0x7e9186:0xabb199;
      bed(to,fitting,l+(r-l)*.40,b+1.13,first?1.46:.94,first?1.98:1.90,colour);
      cupboard(to,fitting,r-.31,b+(f-b)*.34,Math.min(1.22,(f-b)*.55),.49,1.75,-Math.PI/2);
    } else if (key==='bath' || key==='bath2') bathroom(to,fitting,rect);
    else if (key==='kitchen') kitchen(to,fitting,rect);
    else if (['studio','open','living'].includes(key)) living(to,fitting,models,rect,key);
    const name=roomName(key);
    if (name) labels.push({label:name,anchor:group(to,x,.50,z+.23)});
  }
  for (const run of planPartitions(plan)) {
    const horizontal=run.axis==='z', advance=horizontal?w/2:d/2;
    partition(to,{x:horizontal?0:run.at-w/2,z:horizontal?run.at-d/2:0,yaw:horizontal?0:-Math.PI/2,
      a:run.a-advance,b:run.b-advance,doors:run.doors.map(([u,width,side])=>[u-advance,width,horizontal?side:-side])},fitting);
  }
  const [entry,width]=plan.entry;
  partition(to,{x:-w/2,z:0,yaw:-Math.PI/2,a:-d/2,b:d/2,doors:[[entry-d/2,width,-1]],entry:true},fitting);
  return labels;
}

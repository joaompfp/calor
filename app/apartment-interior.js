import * as T from './vendor/three-0.183.2/three.module.min.js';
import { box, group, mat, mesh, round, skin, surface } from './house-mesh.js?v=21bb07ae4e';
import { media } from './house-materials.js?v=21bb07ae4e';
import { ENTRY, PARTITIONS, ROOMS, X, Z } from './apartment-plan.js?v=21bb07ae4e';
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

function dining(to,m) {
  const set=group(to,-.93,0,2.52);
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

function living(to,m,models) {
  surface(to,m.rug,-3.28,.018,2.29,2.92,1.55,1.35);
  const couch = group(to,-3.32,0,1.39);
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
  round(to,m.wood,-3.55,.322,2.48,.39,.059);
  round(to,m.black,-3.55,.156,2.48,.12,.31);
  box(to,m.book,-3.47,.368,2.56,.28,.035,.17).rotation.y=.23;
  const tv=group(to,-4.62,0,2.92);
  tv.rotation.y=Math.PI/2;
  cupboard(tv,m,0,0,1.04,.30,.41);
  box(tv,m.black,0,.66,0,.88,.48,.042);
  box(tv,m.metal,0,.443,.04,.31,.052,.20);
  dining(to,m);
}

function kitchen(to,m) {
  const counter = group(to,4.54,0,2.28);
  counter.rotation.y = -Math.PI/2;
  cupboard(counter,m,0,0,2.72,.59,.87);
  skin(counter,m.paving,0,.901,0,2.79,.067,.64,.63);
  box(counter,m.black,-.83,.941,0,.56,.019,.433);
  for (const [x,z] of [[-.98,-.113],[-.69,.106],[-.98,.09],[-.685,-.111]]) round(counter,m.metal,x,.951,z,.080,.009);
  cupboard(to,m,3.16,3.49,1.59,.60,.87,Math.PI);
  skin(to,m.paving,3.16,.901,3.49,1.61,.064,.64,.65);
  box(to,m.metal,3.07,.939,3.50,.52,.023,.37);
  box(to,m.black,3.07,.953,3.49,.428,.009,.266);
  round(to,m.metal,3.25,1.032,3.70,.029,.21);
  round(to,m.metal,3.25,1.142,3.62,.022,.18).rotation.x=Math.PI/2;
  const laundry=group(to,1.09,0,3.49);
  box(laundry,m.linen,0,.424,0,.60,.842,.591);
  round(laundry,m.metal,0,.413,-.311,.218,.045).rotation.x=Math.PI/2;
  round(laundry,m.black,0,.413,-.338,.178,.015).rotation.x=Math.PI/2;
  box(laundry,m.metal,.101,.762,-.303,.28,.076,.03);
  box(to,m.linen,3.65,.862,1.153,.60,1.72,.60);
  box(to,m.metal,3.41,1.28,1.465,.019,.30,.031);
  box(to,m.metal,3.65,.68,1.456,.55,.017,.025);
}

function bathroom(to,m) {
  const shower=group(to,.55,0,2.30);
  soft(shower,m.linen,0,.064,0,.80,.122,.80);
  box(shower,m.ceramic,0,.12,0,.69,.015,.68);
  box(shower,m.metal,0,.17,.39,.82,.026,.030);
  const toilet=group(to,1.53,0,2.17);
  soft(toilet,m.linen,0,.206,.15,.29,.399,.39);
  soft(toilet,m.linen,0,.442,.435,.365,.56,.20);
  const bowl=round(toilet,m.linen,0,.399,.097,.213,.126,.238);
  bowl.scale.z=1.31;
  round(toilet,m.ceramic,0,.465,.083,.145,.011).scale.z=1.37;
  cupboard(to,m,1.51,1.19,.48,.36,.72);
  soft(to,m.linen,1.51,.766,1.19,.46,.13,.36);
  round(to,m.metal,1.49,.856,1.06,.016,.10);
}

export function furnishApartment(to, m, models) {
  const fitting={...m, paint:mat(0xd5cec0), cut:mat(0xe2cbb0), door:mat(0xaf8466,{map:m.floor.map,roughness:.62}), board:mat(0xafa899),
    linen:mat(0xe7dfd2), cloth:mat(0x746856), ceramic:mat(0xb4baa9), metal:mat(0xada395,{metalness:.70,roughness:.36}),
    rug:mat(0x9d7b6a,{roughness:.97}), black:mat(0x252927), pottery:mat(0x848e72), fruit:mat(0xb1733d), book:mat(0x647c79)};
  for (const {rect:[a,b,c,d],tile} of ROOMS) {
    surface(to,tile?m.paving:m.floor,(a+b)/2,.009,(c+d)/2,b-a,d-c,tile?.81:1.75);
  }
  for (const run of PARTITIONS) partition(to,run,fitting);
  partition(to,{x:X,z:0,yaw:-Math.PI/2,a:-Z+.15,b:Z-.15,doors:[[ENTRY.z,ENTRY.width,1]],entry:true},fitting);
  bed(to,fitting,-3.18,-2.66,1.53,1.97,0xb58b74);
  bed(to,fitting,-.63,-2.63,.97,1.89,0x7e9186);
  bed(to,fitting,4.12,-2.62,.96,1.90,0xabb199);
  cupboard(to,fitting,-4.57,-1.31,1.04,.51,1.98,Math.PI/2);
  cupboard(to,fitting,1.37,-2.18,1.22,.49,1.90,-Math.PI/2);
  cupboard(to,fitting,1.98,-2.45,1.23,.46,1.90,Math.PI/2);
  cupboard(to,fitting,-4.52,-.04,.68,.41,1.12,Math.PI/2);
  surface(to,fitting.rug,3.68,.018,.18,1.55,.57,1.4);
  living(to,fitting,models);
  kitchen(to,fitting);
  bathroom(to,fitting);
  return Object.fromEntries(ROOMS.filter(room => room.label).map(({key,label:[x,z]}) => [key,group(to,x,1.0,z)]));
}

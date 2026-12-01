import * as T from './vendor/three-0.183.2/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/three-0.183.2/RoundedBoxGeometry.js';
import { box, group, mat, mesh, round } from './house-mesh.js?v=cc39560690';

function finishes() {
  return {
    enamel: mat(0xe8e7e1,{roughness:.36}), blue: mat(0xc6c5b9,{roughness:.32}), ink: mat(0x202221), grille: mat(0x626664,{roughness:.66}),
    light: mat(0xd0e9d8,{emissive:0x7bbd92,emissiveIntensity:.45}), steel: mat(0x627674,{metalness:.38}), lime: mat(0xbab19d),
    coal: mat(0x2a2722), wood: mat(0x6a4836), ochre: mat(0xe68b34,{emissive:0x7b340e,emissiveIntensity:.36}),
    flame: mat(0xffca70,{emissive:0xad4219,emissiveIntensity:.48}), red: mat(0xb85a42),
  };
}

function shell(to,m,x,y,z,w,h,d,r=.033) {
  return mesh(to,new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z);
}

function disk(parent, m, x,y,z, r,depth) {
  const front = round(parent,m,x,y,z,r,depth);
  front.rotation.x = Math.PI/2;
  return front;
}

function radiator(to, m) {
  for (let j=0;j<8;j++) {
    const x = (j-3.5)*.133;
    shell(to,m.enamel,x,.42,0,.095,.65,.28,.029);
    shell(to,m.blue,x,.43,.146,.063,.54,.019,.009);
  }
  for (const y of [.24,.61]) box(to,m.blue,0,y,0,1.05,.075,.18);
  shell(to,m.enamel,.556,.42,.025,.146,.65,.31,.030);
  disk(to,m.ink,.556,.59,.184,.042,.032);
  disk(to,m.red,.556,.46,.177,.024,.017);
  for (const x of [-.38,.43]) {
    box(to,m.ink,x,.081,0,.105,.059,.40);
    for (const z of [-.139,.139]) round(to,m.ink,x,.033,z,.047,.069);
  }
}

function panelRadiator(to,m) {
  shell(to,m.enamel,0,.46,0,.98,.54,.128,.021);
  for (let i=0;i<10;i++) box(to,m.blue,(i-4.5)*.084,.46,.068,.011,.448,.008);
  for (const x of [-.40,.40]) round(to,m.steel,x,.132,-.023,.014,.194);
  round(to,m.enamel,.479,.623,.009,.038,.086).rotation.z=Math.PI/2;
}

function split(to,m,modern) {
  shell(to,m.blue,0,.19,0,1.29,.33,.318,.046);
  shell(to,m.enamel,0,.216,.107,1.288,.265,.199,.054);
  box(to,m.ink,0,.075,.159,1.17,.073,.100).rotation.x=-.12;
  for (let i=0;i<17;i++) box(to,m.grille,(i-8)*.066,.075,.20,.007,.060,.028).rotation.y=.18;
  for (const y of [.063,.088]) shell(to,m.blue,0,y,.214,1.14,.014,.032,.006).rotation.x=-.28;
  if (modern) {
    box(to,m.grille,.443,.236,.209,.091,.039,.008);
    for (const x of [.42,.45,.472]) box(to,m.light,x,.236,.217,.009,.012,.005);
  } else box(to,m.light,.478,.232,.211,.024,.009,.006);
}

function condenser(to,m) {
  shell(to,m.enamel,0,.465,0,1.105,.775,.464,.027);
  shell(to,m.blue,0,.465,.227,1.056,.727,.056,.028);
  disk(to,m.ink,-.103,.471,.259,.302,.032);
  for (let j=0;j<6;j++) {
    const blade=group(to,-.103,.471,.278);
    blade.rotation.z=2*Math.PI*j/6;
    shell(blade,m.grille,0,.142,0,.100,.23,.023,.009).rotation.z=.37;
  }
  disk(to,m.steel,-.103,.471,.299,.069,.022);
  for (const r of [.091,.119,.147,.175,.203,.231,.259,.288,.304]) {
    mesh(to,new T.TorusGeometry(r,.0038,6,42),m.enamel,-.103,.471,.309);
  }
  for (let j=0;j<6;j++) {
    const bar=box(to,m.enamel,-.103,.471,.316,.008,.601,.008);
    bar.rotation.z=j*Math.PI/6;
  }
  for (let j=0;j<12;j++) box(to,m.grille,.384,.259+j*.035,.264,.116,.009,.013);
  for (const x of [-.405,.411]) shell(to,m.ink,x,.041,0,.085,.083,.56,.012);
}

function windowUnit(to,m) {
  shell(to,m.enamel,0,.34,-.10,.96,.65,.82,.038);
  shell(to,m.blue,0,.347,.327,.97,.62,.103,.024);
  box(to,m.ink,-.08,.459,.387,.66,.226,.022);
  for (let j=0;j<5;j++) box(to,m.grille,-.08,.374+j*.044,.402,.623,.017,.02);
  for (let j=0;j<7;j++) box(to,m.enamel,-.353+j*.09,.194,.397,.014,.101,.024);
  for (const y of [.38,.54]) disk(to,m.enamel,.352,y,.408,.043,.03);
}

function boiler(to,m) {
  shell(to,m.blue,0,.556,0,.76,1.07,.39,.038);
  shell(to,m.enamel,0,.58,.169,.71,.97,.125,.028);
  box(to,m.ink,0,.303,.24,.39,.135,.030);
  box(to,m.light,-.042,.32,.259,.148,.046,.015);
  disk(to,m.grille,.108,.287,.259,.038,.022);
  round(to,m.steel,0,1.223,-.04,.104,.275);
  for (const x of [-.27,-.096,.096,.27]) round(to,m.steel,x,-.069,.035,.026,.165);
}

function coals(to,m,z,y) {
  for (const [x,dx] of [[-.19,.5],[.02,-.4],[.19,.2]]) {
    const log = round(to,m.wood,x,y,z,.057,.28);
    log.rotation.set(Math.PI*.38,0,dx);
    mesh(to,new T.SphereGeometry(.081,12,8),m.ochre,x,y+.05,z+.019).scale.set(1.3,.68,.8);
    const flame = mesh(to,new T.ConeGeometry(.081,.24,12),m.flame,x*.62,y+.142,z-.026);
    flame.rotation.z = .16;
  }
}

function woodInsert(to,m) {
  box(to,m.lime,0,.476,-.013,1.30,.86,.64);
  box(to,m.coal,0,.478,.321,1.04,.72,.097);
  box(to,m.ink,0,.488,.373,.85,.50,.018);
  coals(to,m,.391,.339);
  box(to,m.steel,.463,.49,.392,.035,.16,.042);
  box(to,m.steel,0,.048,.046,1.40,.103,.78);
  round(to,m.coal,0,.999,-.04,.108,.204);
}

function pelletStove(to,m) {
  shell(to,m.red,0,.61,0,.65,1.08,.59,.05);
  box(to,m.coal,0,.60,.286,.53,1.02,.075);
  box(to,m.ink,0,.62,.33,.39,.40,.022);
  for (const x of [-.090,.091]) mesh(to,new T.ConeGeometry(.057,.27,9),m.ochre,x,.579,.35);
  for (const y of [.274,.321,.953]) box(to,m.steel,0,y,.333,.39,.025,.018);
  box(to,m.light,0,1.078,.317,.148,.041,.013);
  round(to,m.coal,0,1.306,-.109,.070,.315);
}

function butane(to,m) {
  shell(to,m.blue,-.25,.501,0,.66,.89,.37,.036);
  box(to,m.ochre,-.25,.501,.19,.54,.56,.027);
  for (let j=0;j<7;j++) box(to,m.ink,-.25,.24+.085*j,.217,.562,.019,.031);
  for (const x of [-.46,-.065]) box(to,m.ink,x,.056,0,.084,.103,.33);
  round(to,m.red,.40,.337,0,.204,.64);
  round(to,m.red,.40,.676,0,.205,.064,.123);
  round(to,m.red,.40,.750,0,.122,.088);
  round(to,m.steel,.40,.801,0,.044,.05);
}

function hearth(to,m) {
  box(to,m.coal,0,.512,-.254,1.22,.86,.18);
  box(to,m.lime,0,.046,.025,1.64,.092,.81);
  for (const x of [-.68,.68]) box(to,m.lime,x,.459,0,.22,.82,.60);
  box(to,m.lime,0,.963,-.053,1.55,.255,.61);
  box(to,m.lime,0,1.31,-.12,.90,.45,.49);
  coals(to,m,.09,.19);
}

// Installed positions are shared by both views. Only equipment with an outdoor
// component is visible on a closed facade.
export function buildEquipment(plot, { w, d, h }, positions = null) {
  const m=finishes(), room=group(plot), built=new Map();
  const alongWall=Math.PI/2;
  const freestanding=positions?.freestanding ?? [-w/2+.67,0,1.78];
  const freestandingYaw=positions?.freestandingYaw ?? 1;
  const combustion=positions?.hearth ?? [-w/2+.56,0,1.75];
  const mounted=positions?.split ?? [-w/2+.314,h-.54,1.75];
  const outdoor=positions?.outdoor ?? [w/2+.61,-.09,1.37];
  const old=positions?.window ?? [w/2-.10,1.46,-1.47];
  const splitParts = modern => [
    [(to) => split(to,m,modern), mounted,positions?.splitYaw ?? alongWall,'Unidade interior'],
    [condenser,outdoor,positions?.outdoorYaw ?? .30,'Unidade exterior',true],
  ];
  const combustionYaw=positions?.hearthYaw ?? alongWall;
  const panels=positions?.radiators ?? [[[-w/2+.228,0,1.78],alongWall,'Radiador']];
  const layout = {
    el: [[radiator,freestanding,freestandingYaw,'Radiador']],
    gas: [[boiler,positions?.boiler ?? [2.04,1.02,-d/2+.30],positions?.boilerYaw ?? 0,'Caldeira'],
      ...panels.map(panel=>[panelRadiator,...panel])],
    wood: [[woodInsert,combustion,combustionYaw,'Recuperador']],
    pellet: [[pelletStove,freestanding,freestandingYaw,'Salamandra']],
    but: [[butane,freestanding,freestandingYaw,'Aquecedor']],
    fire: [[hearth,combustion,combustionYaw,'Lareira']],
    hp: splitParts(true), ac: splitParts(false),
    old: [[windowUnit,old,positions?.windowYaw ?? Math.PI/2,'A/C de janela',true]],
  };
  let current;
  function select(id) {
    if (!built.has(id)) {
      const root=group(room);
      const parts=layout[id].map(([build,place,yaw,label,outside=false]) => {
        const part=group(root);
        build(part,m);
        const bounds=new T.Box3().setFromObject(part);
        const centre=bounds.getCenter(new T.Vector3());
        const anchor=group(part,centre.x,bounds.max.y,centre.z);
        part.position.set(...place);
        part.rotation.y=yaw;
        if (!positions && place===outdoor) box(part,m.lime,0,-.08,0,1.47,.16,.90);
        return {part,anchor,label,outside};
      });
      built.set(id,{root,parts});
    }
    if (current) current.root.visible=false;
    current=built.get(id);
    current.root.visible=true;
  }
  function show(view) {
    for (const item of current.parts) item.part.visible = view==='cut' || item.outside;
    return current.parts.filter(item => item.part.visible);
  }
  return {select,show};
}

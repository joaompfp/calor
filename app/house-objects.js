import * as T from './vendor/three-0.183.2/three.module.min.js';
import { box, group, mat, mesh, round } from './house-mesh.js?v=53469ab929';

function finishes() {
  return {
    enamel: mat(0xe1e7db), blue: mat(0x2a6268), ink: mat(0x13292b), grille: mat(0x779894),
    light: mat(0xb8d7bd), steel: mat(0x627674,{metalness:.38}), lime: mat(0xbab19d),
    coal: mat(0x2a2722), wood: mat(0x6a4836), ochre: mat(0xe68b34,{emissive:0x7b340e,emissiveIntensity:.36}),
    flame: mat(0xffca70,{emissive:0xad4219,emissiveIntensity:.48}), red: mat(0xb85a42),
  };
}

function disk(parent, m, x,y,z, r,depth) {
  const front = round(parent,m,x,y,z,r,depth);
  front.rotation.x = Math.PI/2;
  return front;
}

function radiator(to, m) {
  for (let j=0;j<8;j++) {
    const x = (j-3.5)*.133;
    box(to,m.blue,x,.42,0,.089,.65,.28);
    box(to,m.enamel,x,.43,.136,.064,.54,.037);
  }
  for (const y of [.24,.61]) box(to,m.blue,0,y,0,1.05,.075,.18);
  box(to,m.blue,.556,.42,.025,.106,.61,.29);
  disk(to,m.ink,.556,.59,.184,.042,.032);
  disk(to,m.red,.556,.46,.177,.024,.017);
  for (const x of [-.38,.43]) {
    box(to,m.ink,x,.081,0,.105,.059,.40);
    for (const z of [-.139,.139]) round(to,m.ink,x,.033,z,.047,.069);
  }
}

function split(to, m, modern) {
  box(to,m.blue,0,.191,0,1.30,.34,.33);
  box(to,m.enamel,0,.221,.123,1.27,.26,.115);
  box(to,m.ink,0,.074,.148,1.13,.106,.06);
  for (const y of [.058,.100]) box(to,m.grille,0,y,.18,1.09,.019,.025).rotation.x = -.21;
  box(to,modern ? m.light : m.blue,.486,.237,.186,.125,.048,.014);
}

function condenser(to,m) {
  box(to,m.enamel,0,.465,0,1.08,.77,.46);
  box(to,m.blue,0,.465,.233,1.02,.71,.07);
  disk(to,m.ink,-.108,.471,.278,.302,.038);
  for (let j=0;j<5;j++) {
    const blade = group(to,-.108,.471,.304);
    blade.rotation.z = 2*Math.PI*j/5;
    box(blade,m.grille,0,.143,0,.104,.224,.020).rotation.z = .36;
  }
  disk(to,m.enamel,-.108,.471,.325,.065,.026);
  for (const y of [.284,.42,.55,.67]) box(to,m.grille,.385,y,.282,.11,.023,.022);
  for (const x of [-.38,.38]) box(to,m.ink,x,.047,0,.096,.092,.53);
}

function windowUnit(to,m) {
  box(to,m.enamel,0,.34,-.10,.96,.65,.82);
  box(to,m.blue,0,.347,.327,.97,.62,.103);
  box(to,m.ink,-.08,.459,.387,.66,.226,.022);
  for (let j=0;j<5;j++) box(to,m.grille,-.08,.374+j*.044,.402,.623,.017,.02);
  for (let j=0;j<7;j++) box(to,m.enamel,-.353+j*.09,.194,.397,.014,.101,.024);
  for (const y of [.38,.54]) disk(to,m.enamel,.352,y,.408,.043,.03);
}

function boiler(to,m) {
  box(to,m.blue,0,.556,0,.76,1.07,.39);
  box(to,m.enamel,0,.58,.169,.71,.97,.125);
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
  box(to,m.red,0,.61,0,.65,1.08,.59);
  box(to,m.coal,0,.60,.286,.53,1.02,.075);
  box(to,m.ink,0,.62,.33,.39,.40,.022);
  for (const x of [-.090,.091]) mesh(to,new T.ConeGeometry(.057,.27,9),m.ochre,x,.579,.35);
  for (const y of [.274,.321,.953]) box(to,m.steel,0,y,.333,.39,.025,.018);
  box(to,m.light,0,1.078,.317,.148,.041,.013);
  round(to,m.coal,0,1.306,-.109,.070,.315);
}

function butane(to,m) {
  box(to,m.blue,-.25,.501,0,.66,.89,.37);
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

// Each part is drawn once and instanced in its installed position and in the close-up.
export function buildEquipment(plot, inspection, { w, d, h }) {
  const m = finishes();
  const room = group(plot), bench = group(inspection);
  const front = [.76,0,1.25], rear = [1.53,0,-d/2+.52];
  const mounted = [1.10,h-.49,-d/2+.30];
  const outdoor = [w/2+.61,-.09,1.37];
  const oldPosition = [w/2-.10,1.46,-1.47];
  const splitParts = (modern) => [
    [(part) => split(part,m,modern), mounted, [-.53,.85,0], 0],
    [(part) => condenser(part,m), outdoor, [.78,.05,.22], .36],
  ];
  const catalog = {
    el: ['Radiador eléctrico', [[(p) => radiator(p,m),front]]],
    gas: ['Caldeira a gás', [[(p) => boiler(p,m),[2.04,1.02,-d/2+.30]]]],
    wood: ['Recuperador de lenha', [[(p) => woodInsert(p,m),rear]]],
    pellet: ['Salamandra a pellets', [[(p) => pelletStove(p,m),front]]],
    but: ['Aquecedor a butano', [[(p) => butane(p,m),front]]],
    fire: ['Lareira aberta', [[(p) => hearth(p,m),rear]]],
    hp: ['Bomba de calor', splitParts(true)],
    ac: ['Ar condicionado split', splitParts(false)],
    old: ['Ar condicionado de janela', [[(p) => windowUnit(p,m),oldPosition,[0,0,0],Math.PI/2]]],
  };
  const views = {};
  for (const [id, [name, parts]] of Object.entries(catalog)) {
    const installed = group(room), close = group(bench);
    const anchors = {};
    for (const [index, [build, place, sample = [0,0,0], yaw = 0]] of parts.entries()) {
      const part = group(installed);
      build(part);
      const copy = part.clone(true);
      const bounds = new T.Box3().setFromObject(part);
      const center = bounds.getCenter(new T.Vector3());
      anchors[index ? 'B' : 'A'] = group(part,center.x,bounds.max.y + .19,center.z);
      if (place === outdoor) box(installed,m.lime,place[0]-.19,place[1]-.081,place[2],1.47,.16,.90);
      part.position.set(...place);
      part.rotation.y = yaw;
      copy.position.set(...sample);
      close.add(copy);
    }
    installed.visible = close.visible = false;
    views[id] = { name, anchors, installed, close };
  }
  let active;
  function select(id) {
    const next = views[id];
    if (next !== active) {
      if (active) active.installed.visible = active.close.visible = false;
      next.installed.visible = next.close.visible = true;
      active = next;
    }
    return active;
  }
  return { select, bench, room };
}

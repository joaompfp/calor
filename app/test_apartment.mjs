import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import raw from './plan-data.js';
import { APARTMENT_PLANS, faceLength, planPartitions, REFERENCE_PLAN } from './apartment-plan.js';
import { appliancePositions } from './apartment-equipment.js';
import { buildEquipment } from './house-objects.js';
import { Box3, Group } from './vendor/three-0.183.2/three.module.min.js';
import { compute, DEFAULTS } from './model.js';
import { parseState, queryFor } from './shared.js';

const json = (path) => JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const expected = json('./expected.json').plantas;
assert.deepEqual(raw,json('../plans.json'),'catálogo JS igual à fonte');
assert.deepEqual(Object.keys(expected).sort(),APARTMENT_PLANS.map(({id})=>id).sort());
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const keyAt = (rooms,x,z) => rooms.findIndex(([,l,r,b,f])=>l<x && x<r && b<z && z<f);
function checkPlan(plan) {
  const { id, type, size:[w,d], area, rooms, doors, windows, faces }=plan;
  close(w*d,area);
  assert.equal(rooms.filter(([key])=>key.startsWith('bed')).length,+type.slice(1),type);
  assert.equal(rooms.filter(([key])=>['studio','open','living'].includes(key)).length,1);
  close(rooms.reduce((a,[,l,r,b,f])=>a+(r-l)*(f-b),0),area);
  const lit = new Set();
  for (const [side,openings] of Object.entries(windows)) {
    const across = side==='front'||side==='back', max = faceLength(side,w,d);
    let previous=0;
    for (const [u,width,bottom,top] of openings) {
      const lo=u-width/2, hi=u+width/2;
      assert.ok(lo>previous && hi<max && bottom>=0 && top>bottom && top<DEFAULTS.height,`${id} janela`);
      previous=hi;
      const sample=pos=>across ? keyAt(rooms,pos,side==='front'?d-.01:.01)
        : keyAt(rooms,side==='right'?w-.01:.01,pos);
      const room=sample(lo);
      assert.ok(room>=0 && room===sample(hi),`${id}: vão atravessa uma parede`);
      lit.add(room);
      if (side==='front' && bottom<.05) {
        assert.ok(plan.balcony && Math.abs(u-plan.balcony[0])+width/2<plan.balcony[1]/2,`${id} varanda`);
      }
    }
  }
  const graph=rooms.map(()=>new Set());
  function connect(i,j) { graph[i].add(j); graph[j].add(i); }
  for (const [i,[key,l,r,b,f]] of rooms.entries()) {
    assert.ok(0<=l && l<r && r<=w && 0<=b && b<f && f<=d,`${id} ${key}`);
    for (const [j,[other,ll,rr,bb,ff]] of rooms.slice(i+1).entries()) {
      const lapX=Math.min(r,rr)-Math.max(l,ll), lapZ=Math.min(f,ff)-Math.max(b,bb);
      assert.ok(lapX<=0 || lapZ<=0,`${id}: ${key} toca em ${other}`);
      if (key===other && (lapX===0 && lapZ>0 || lapZ===0 && lapX>0)) connect(i,i+j+1);
    }
    if (key.startsWith('bed') || ['studio','open','living','kitchen'].includes(key)) assert.ok(lit.has(i),`${id}: ${key} sem janela`);
  }
  assert.equal(planPartitions(plan).flatMap(r=>r.doors).length,doors.length,id);
  for (const [axis,at,u,width] of doors) {
    const room=(p,side)=>axis==='z'?keyAt(rooms,p,at+side*.01):keyAt(rooms,at+side*.01,p);
    const a=room(u,-1), b=room(u,1);
    assert.ok(a>=0 && b>=0 && a!==b,`${id} porta`);
    for (const delta of [-width/2,+width/2]) assert.ok(room(u+delta,-1)===a&&room(u+delta,1)===b,id);
    connect(a,b);
  }
  const [entry,width]=plan.entry, start=keyAt(rooms,.01,entry);
  assert.equal(rooms[start][0],'hall',id);
  for (const delta of [-width/2,+width/2]) assert.equal(keyAt(rooms,.01,entry+delta),start,id);
  const visited=new Set([start]);
  for (const i of visited) for (const neighbour of graph[i]) visited.add(neighbour);
  assert.equal(visited.size,rooms.length,`${id}: compartimento inacessível`);

  const {state}=parseState(`?planta=${id}`);
  const heat=compute(state), cool=compute({...state,tIn:26,tOut:28.8});
  assert.equal(state.area,area);
  assert.equal(state.occupants,plan.occupants);
  assert.equal(heat.geom.winArea,plan.winM2);
  assert.deepEqual(heat.geom.faces,faces);
  assert.equal(heat.geom.roofArea+heat.geom.groundArea,0);
  close(heat.geom.facadeArea,expected[id].facadeArea);
  close(heat.qGross,expected[id].qGross);
  close(cool.qNet,expected[id].veraoQNet);
  const resized=compute({...state,area:state.area*1.25});
  close(resized.geom.facadeLength,heat.geom.facadeLength*Math.sqrt(1.25));
  assert.ok(resized.qNet>heat.qNet);
  console.log(`${id}: ${area} m², ${faces.length} fachada(s), vãos e acessos verificados; ${heat.qNet.toFixed(0)} W / ${(heat.costs.find(c=>c.id==='el').eurMonth).toFixed(2)} €/mês`);
}
function checkEquipment(plan) {
  const [w,d]=plan.size, h=DEFAULTS.height;
  const living=plan.rooms.find(([key])=>['studio','open','living'].includes(key));
  const kitchen=plan.rooms.find(([key])=>key==='kitchen') ?? living;
  const equipment=buildEquipment(new Group(),{w,d,h},appliancePositions(plan,h));
  const inside = (part,[key,l,r,b,f],name) => {
    const {min,max}=new Box3().setFromObject(part);
    assert.ok(l<min.x+w/2 && max.x+w/2<r && b<min.z+d/2 && max.z+d/2<f,
      `${plan.id}: ${name} deve caber em ${key}`);
    assert.ok(min.y>-.01 && max.y<h,`${plan.id}: ${name} fora do pé-direito`);
  };
  for (const id of ['el','wood','pellet','but','fire']) {
    equipment.select(id);
    const [item]=equipment.show('cut');
    inside(item.part,living,item.label);
    assert.equal(equipment.show('whole').length,0,id);
  }
  for (const id of ['hp','ac']) {
    equipment.select(id);
    const [indoor,outdoor]=equipment.show('cut');
    inside(indoor.part,living,indoor.label);
    assert.ok(new Box3().setFromObject(outdoor.part).min.z>d/2,`${plan.id}: condensador fora da fracção`);
    assert.deepEqual(equipment.show('whole'),[outdoor]);
  }
  equipment.select('gas');
  const [boiler,...panels]=equipment.show('cut');
  inside(boiler.part,kitchen,'Caldeira');
  const occupied=[living,...plan.rooms.filter(([key])=>key.startsWith('bed'))];
  assert.equal(panels.length,occupied.length,`${plan.id}: um emissor por divisão habitável`);
  panels.forEach(({part},i)=>inside(part,occupied[i],'Radiador de água'));
  assert.equal(equipment.show('whole').length,0,'gas');
}
APARTMENT_PLANS.forEach(checkPlan);
APARTMENT_PLANS.forEach(checkEquipment);
console.log('Equipamento: aquecedores, splits e radiadores de água verificados nas divisões de cada planta.');
const h = id => compute(parseState('?planta='+id).state);
assert.equal(h('t2-esquina').geom.winArea,h('t2-passante').geom.winArea);
assert.ok(h('t2-esquina').qNet>h('t2-passante').qNet);
for (const search of ['?a=97&aw=15', '?planta=missing', '?tipo=house&planta=t2-esquina']) {
  assert.equal(parseState(search).state.plan,REFERENCE_PLAN.id);
}
const input = parseState('?planta=t2-esquina&ti=17&aw=10&occ=3&sys=hp');
assert.deepEqual(parseState(queryFor(input.state,input.sys)),input);
console.log('Plantas: modelo em Python/JS e cenário partilhável verificados.');

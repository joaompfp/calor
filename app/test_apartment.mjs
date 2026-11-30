import assert from 'node:assert/strict';
import { BALCONY, ENTRY, FRONT, PARTITIONS, PLAN, REAR, ROOMS, X, Z } from './apartment-plan.js';
import { DEFAULTS } from './model.js';

assert.ok(Math.abs(PLAN.w*PLAN.d-DEFAULTS.area) < 1e-9);
const area = [...FRONT,...REAR].reduce((sum,[,w,b,t]) => sum + w*(t-b),0);
assert.ok(Math.abs(area-DEFAULTS.winM2) < .01);
const [bedroomWall, serviceWall] = PARTITIONS;
const hall = ROOMS.find(r => r.key === 'hall').rect;
assert.ok(hall[3]-hall[2] > 1.20);
assert.ok(ENTRY.z-ENTRY.width/2 > hall[2] && ENTRY.z+ENTRY.width/2 < hall[3]);
function connectsToHall(room,wall) {
  const [left,right] = room.rect;
  const [x,w] = wall.doors.find(([x]) => x===room.door);
  assert.ok(x-w/2 > left && x+w/2 < right);
}
function windowIn(room,facade) {
  const [left,right] = room.rect;
  return facade.filter(([x,w])=>x-w/2>left && x+w/2<right);
}
for (const bedroom of ROOMS.filter(r=>r.key.startsWith('bed'))) {
  assert.equal(windowIn(bedroom,REAR).length,1);
  connectsToHall(bedroom,bedroomWall);
}
for (const room of ROOMS.filter(r=>['bath','living','kitchen'].includes(r.key))) connectsToHall(room,serviceWall);
assert.equal(windowIn(ROOMS.find(r=>r.key === 'kitchen'),FRONT).length,1);
const [slider] = windowIn(ROOMS.find(r=>r.key === 'living'),FRONT);
assert.ok(slider[2] < .05 && Math.abs(slider[0]-BALCONY.x)+slider[1]/2 < BALCONY.width/2);
assert.ok([...FRONT,...REAR].every(([x,w,b,t])=>Math.abs(x)+w/2<X && b<t && t<PLAN.h));
assert.ok(ROOMS.every(({rect:[l,r,b,f]})=>l<r && b<f && l>=-X && r<=X && b>=-Z && f<=Z));
console.log('Planta T3: área de referência, vãos, circulação e varanda verificados');

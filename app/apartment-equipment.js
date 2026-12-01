import { FACADE_DEPTH, isLivingRoom, PARTITION_CUT, PARTITION_DEPTH, PARTY_CUT } from './apartment-plan.js?v=24fbd3c5ef';

// Choose positions in floor-plan metres. Convert once, at the scene boundary.
export function appliancePositions(plan,h) {
  const [w,d]=plan.size;
  const at=(x,y,z)=>[x-w/2,y,z-d/2];
  const [,l,r,b,f]=plan.rooms.find(([key])=>isLivingRoom(key));
  const kitchen=plan.rooms.find(([key])=>key==='kitchen');
  const edgeDepth=x=>x===0 || x===w ? FACADE_DEPTH : PARTITION_DEPTH;
  const yaw=Math.PI/2;
  const wallSections=[];
  function mounted(edge,z,y,side,back,width,when) {
    const depth=edgeDepth(edge), low=depth===FACADE_DEPTH ? PARTY_CUT : PARTITION_CUT;
    wallSections.push({centre:at(edge,(h+low)/2,z),size:[depth,h-low,width],when});
    return at(edge+side*(depth/2+back),y,z);
  }
  const split=mounted(l,f-1.04,h-.54,1,.164,1.54,['hp','ac']);
  const boiler=mounted(kitchen?.[2] ?? r,kitchen ? (kitchen[3]+kitchen[4])/2+.20 : b+1.07,
    h-1.42,-1,.20,1.10,['gas']);
  const panel = (left,z,label) => [at(left+edgeDepth(left)/2+.078,0,z),yaw,label];
  const radiators=[panel(l,f-.99,'Radiador')];
  for (const [key,left,,back,front] of plan.rooms) {
    if (!key.startsWith('bed')) continue;
    // Face into the room from the visible side of the cut. In the corner
    // plan a bedroom has its door on this wall; pick the other end.
    const middle=(back+front)/2;
    const doorAtFront=plan.doors.some(([axis,wall,u])=>axis==='x' && wall===left && u>middle && u<front);
    radiators.push(panel(left,back+(front-back)*(doorAtFront?.34:.67)));
  }

  const balcony=plan.balcony;
  const front=plan.windows.front;
  const [centre,width,sill]=front.find(([u])=>u>l && u<r);
  // With no balcony, the bracket attaches to the pier between the studio's openings.
  const outdoor=balcony ? at(balcony[0]-balcony[1]/2+.67,.009,d+balcony[2]*.68)
    : at((front[0][0]+front[0][1]/2+front[1][0]-front[1][1]/2)/2,.73,d+.43);
  return {
    freestanding:at(l+.75,0,f-.98), freestandingYaw:1,
    hearth:at(l+.56,0,f-.99), hearthYaw:yaw,
    boiler, boilerYaw:-yaw, radiators,
    split, splitYaw:yaw, wallSections,
    outdoor, outdoorYaw:0, bracket:!balcony,
    window:at(centre+Math.max(0,width/2-.55),Math.max(sill+.32,.77),d-.13), windowYaw:0,
  };
}

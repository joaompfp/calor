import raw from './plan-data.js?v=24fbd3c5ef';

// Coordinates in plans.json are in metres, [x,z] from the back-left corner.
// Exposed sides are exactly those with openings in this catalogue.
const TYPES = { studio:'Sala e quarto', open:'Sala e cozinha', living:'Sala', kitchen:'Cozinha',
  bath:'WC', bath2:'WC 2' };
export const STOREY = 2.88;
export const STAIR = 2.54;
export const PARTY_CUT = .31;
export const FACADE_DEPTH = .30;
export const PARTITION_CUT = .87;
export const PARTITION_DEPTH = .13;
export const isLivingRoom = key => ['studio','open','living'].includes(key);
const windowArea = openings => Math.round(10 * Object.values(openings).flat()
  .reduce((a,[,width,low,high]) => a+width*(high-low),0)) / 10;
export const APARTMENT_PLANS = raw.plans.map(plan => Object.freeze({
  ...plan, winM2:windowArea(plan.windows), faces:Object.keys(plan.windows),
}));
const lookup = new Map(APARTMENT_PLANS.map(plan => [plan.id,plan]));
export const REFERENCE_PLAN = lookup.get(raw.default);
export const planFor = id => lookup.get(id) ?? REFERENCE_PLAN;
export const planName = plan => `${plan.type} · ${plan.name}`;
export const planDefaults = ({id,area,winM2,occupants}) => ({plan:id,area,winM2,occupants});
export const faceLength = (side,w,d) => side==='front' || side==='back' ? w : d;

export function roomName(key) {
  return key.startsWith('bed') ? `Quarto ${key.slice(3)}` : TYPES[key];
}

// Only shared edges between different rooms get partitions. Repeated hall
// rectangles make a continuous L-shaped hall without a seam.
export function planPartitions(plan) {
  const { rooms,doors } = plan;
  return rooms.flatMap(([key,l,r,b,f],i) => rooms.slice(i+1).flatMap(([other,ll,rr,bb,ff]) => {
    if (key === other) return [];
    const alongX = f===bb || ff===b;
    const alongZ = r===ll || rr===l;
    const candidates = [];
    if (alongX) candidates.push(['z',f===bb ? f : b,Math.max(l,ll),Math.min(r,rr)]);
    if (alongZ) candidates.push(['x',r===ll ? r : l,Math.max(b,bb),Math.min(f,ff)]);
    return candidates.filter(([, ,a,b]) => b-a > .001).map(([axis,at,a,b]) => ({axis,at,a,b,
      doors:doors.filter(([on,coord,u,width]) => on===axis && coord===at && u-width/2>=a && u+width/2<=b)
        .map(([, ,u,width,side]) => [u,width,side]).sort(([a],[b]) => a-b),
    }));
  }));
}

// Local facade axes match a Three group with its +z side facing outdoors.
export function sideFrame(side,w,d) {
  switch(side) {
    case 'front': return {x:0,z:d/2,yaw:0,sign:1};
    case 'back': return {x:0,z:-d/2,yaw:Math.PI,sign:-1};
    case 'right': return {x:w/2,z:0,yaw:Math.PI/2,sign:-1};
    case 'left': return {x:-w/2,z:0,yaw:-Math.PI/2,sign:1};
  }
}

export function facadePoint(side,w,d,at,y,offset=0) {
  const f=sideFrame(side,w,d), run=(at-faceLength(side,w,d)/2)*f.sign;
  return [f.x+Math.cos(f.yaw)*run+Math.sin(f.yaw)*offset,y,
    f.z-Math.sin(f.yaw)*run+Math.cos(f.yaw)*offset];
}

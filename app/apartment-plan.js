import { DEFAULTS, dwellingGeometry } from './model.js?v=21bb07ae4e';

const { w, d } = dwellingGeometry(DEFAULTS);
export const PLAN = Object.freeze({ w, d, h: DEFAULTS.height, storey: 2.88, stair: 2.54 });
export const X = w / 2, Z = d / 2;
const left = -X + .15, right = X - .15, rear = -Z + .15, front = Z - .15;
const corridor = [-.43, .85];
const bath = [.10, 1.98, 2.73];
const beds = [-1.39, 1.67];
export const ENTRY = { z:.23, width:.90 };

// Plan coordinates in metres. Each bedroom and the kitchen have their own window;
// the living room opens onto the balcony. Doors lead into the same hall.
export const ROOMS = [
  { key:'bed1', name:'Quarto 1', rect:[left, beds[0], rear, corridor[0]], door:-2.10, label:[-3.0,-1.07] },
  { key:'bed2', name:'Quarto 2', rect:[...beds, rear, corridor[0]], door:.14, label:[.27,-1.09] },
  { key:'bed3', name:'Quarto 3', rect:[beds[1], right, rear, corridor[0]], door:2.43, label:[3.86,-1.18] },
  { key:'living', name:'Sala', rect:[left, bath[0], corridor[1], front], door:-1.20, label:[-3.15,2.45] },
  { key:'bath', name:'WC', rect:[bath[0], bath[1], corridor[1], bath[2]], door:1.04, label:[1.14,1.47], tile:true },
  { key:'kitchen', name:'Cozinha', rect:[bath[1], right, corridor[1], front], door:2.73, label:[3.43,2.45], tile:true },
  { key:'utility', rect:[bath[0], bath[1], bath[2], front], tile:true },
  { key:'hall', rect:[left, right, ...corridor] },
];

const horizontal = (z, a, b, doors = []) => ({ x:0, z, yaw:0, a, b, doors });
const vertical = (x, a, b, doors = []) => ({ x, z:0, yaw:-Math.PI/2, a, b, doors });
export const PARTITIONS = [
  horizontal(corridor[0],left,right,ROOMS.slice(0,3).map(({door}) => [door,.79,-1])),
  horizontal(corridor[1],left,right,ROOMS.slice(3,6).map(({door}) => [door,.79,1])),
  ...beds.map(x => vertical(x,rear,corridor[0])),
  vertical(bath[0],corridor[1],front),
  vertical(bath[1],corridor[1],bath[2]),
  horizontal(bath[2],bath[0],bath[1]),
];

// [position along facade, clear width, sill height, lintel height].
export const FRONT = [[-2.65,2.05,.026,2.16], [3.16,1.35,1,2.22]];
export const REAR = [[-3.25,1.66,.96,2.18], [.12,1.62,.96,2.18], [3.37,1.62,.96,2.18]];
export const BALCONY = { x:-2.41, width:4.80, depth:1.16 };

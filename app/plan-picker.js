import { APARTMENT_PLANS, planFor, planName, planPartitions, roomName } from './apartment-plan.js?v=60cc570ef9';
import { fmt } from './shared.js?v=60cc570ef9';

const NS='http://www.w3.org/2000/svg';
function node(tag,attrs={},label) {
  const element=document.createElementNS(NS,tag);
  for (const [k,v] of Object.entries(attrs)) element.setAttribute(k,v);
  if (label) element.textContent=label;
  return element;
}
const fills={bath:'#dbe5e5',bath2:'#dbe5e5',kitchen:'#e0e7db',utility:'#e6e4d8',hall:'#f5f0e3',
  studio:'#f0d9c4',living:'#f0d9c4',open:'#f0d9c4'};

function line(axis,at,a,b,color,width) {
  return node('line',axis==='z' ? {x1:a,x2:b,y1:at,y2:at,stroke:color,'stroke-width':width}
    : {x1:at,x2:at,y1:a,y2:b,stroke:color,'stroke-width':width});
}

export function drawPlan(svg,plan,annotate=false) {
  const [w,d]=plan.size, margin=.40;
  svg.setAttribute('viewBox',`${-margin} ${-margin} ${w+2*margin} ${d+(plan.balcony?.[2] ?? 0)+2*margin}`);
  const wall='#435850', glass='#398185';
  const floor=plan.rooms.map(([key,l,r,b,f])=>node('rect',{x:l,y:b,width:r-l,height:f-b,fill:fills[key] ?? '#e9d9c1'}));
  const partitionLines=planPartitions(plan).flatMap(({axis,at,a,b,doors})=> {
    const parts=[];
    for (const [u,width] of doors) {
      parts.push(line(axis,at,a,u-width/2,wall,.11));
      a=u+width/2;
    }
    return [...parts,line(axis,at,a,b,wall,.11)];
  });
  const [entry,entryWidth]=plan.entry;
  const outline=[line('z',0,0,w,wall,.135),line('z',d,0,w,wall,.135),line('x',w,0,d,wall,.135),
    line('x',0,0,entry-entryWidth/2,wall,.135),line('x',0,entry+entryWidth/2,d,wall,.135)];
  if (plan.balcony) {
    const [x,width,depth]=plan.balcony;
    outline.push(node('rect',{x:x-width/2,y:d+.04,width,height:depth,fill:'#dfdfd3',stroke:'#7c8779','stroke-width':.05}));
  }
  const windows=Object.entries(plan.windows).flatMap(([side,win])=>win.map(([u,width])=> {
    const across=side==='front' || side==='back', at={front:d,back:0,left:0,right:w}[side];
    return line(across?'z':'x',at,u-width/2,u+width/2,glass,.21);
  }));
  const labels=annotate ? plan.rooms.flatMap(([key,l,r,b,f])=> {
    const name=roomName(key);
    if (!name) return [];
    return [node('text',{x:(l+r)/2,y:(b+f)/2,'text-anchor':'middle','dominant-baseline':'middle',
      'font-family':'Inter,system-ui,sans-serif','font-size':Math.min(.35,(r-l)*.138),'font-weight':600,fill:'#253c35'},name)];
  }) : [];
  svg.replaceChildren(...floor,...partitionLines,...outline,...windows,...labels);
  if (annotate) svg.setAttribute('aria-label',`Planta esquemática: ${planName(plan)}`);
}

export function mountPlanPicker(root,onSelect) {
  const options=[...APARTMENT_PLANS,null];
  const buttons=options.map(plan=> {
    const button=document.createElement('button');
    button.type='button';
    button.dataset.planChoice=plan?.id ?? 'house';
    button.setAttribute('aria-pressed','false');
    const thumbnail=node('svg',{'aria-hidden':'true'});
    if (plan) drawPlan(thumbnail,plan);
    else {
      thumbnail.setAttribute('viewBox','0 0 42 32');
      thumbnail.append(node('path',{d:'M4 15 21 4l17 11M9 13v15h24V13M19 28V18h6v10',
        fill:'#e9d9c1',stroke:'#435850','stroke-width':1.3,'stroke-linejoin':'round'}));
    }
    const label=document.createElement('span'), name=document.createElement('strong'), area=document.createElement('small');
    name.textContent=plan?planName(plan):'Moradia isolada';
    if (plan) area.textContent=`${fmt(plan.area)} m²`;
    label.append(name);
    if (plan) label.append(area);
    button.append(thumbnail,label);
    button.addEventListener('click',()=>onSelect(plan));
    return button;
  });
  root.replaceChildren(...buttons);
  return state=> {
    const key=state.dwelling==='house'?'house':planFor(state.plan).id;
    for (const button of buttons) button.setAttribute('aria-pressed',String(button.dataset.planChoice===key));
  };
}

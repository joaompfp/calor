import { box, group, skin } from './house-mesh.js?v=cc39560690';

// Modelled construction details. Dimensions are illustrative, independent of U.
export const COAT = .135;
const HALF_WALL = .15;

// Local +z faces outdoors. A cut face exposes the insulation behind the render.
export function cladWall(wall,m,left,right,bottom,top,{ expose=false, wallFace=HALF_WALL }={}) {
  const x=(left+right)/2,y=(bottom+top)/2,w=right-left,h=top-bottom;
  const wrap=group(wall,x,y,wallFace);
  skin(wrap,m.retrofitRender,0,0,(COAT+.007)/2,w,h,COAT+.007,2.4);
  if (expose) {
    skin(wrap,m.insulation,0,h/2+.001,COAT*.49,w,.012,COAT*.94,.65);
    skin(wrap,m.retrofitRender,0,h/2+.001,COAT-.004,w,.014,.013,2.4);
  }
  wrap.visible=false;
  return wrap;
}

// The original aluminium frame stays slim. The replacement is a deeper profile
// with a gasket, two separate panes and a wider centre rail. A sliced window
// keeps both glass edges visible instead of closing the cut with a top rail.
export function windowFrames(wall,m,x,width,bottom,top,{original=m.frame,cut=false}={}) {
  const height=top-bottom,y=(bottom+top)/2;
  const single=group(wall,x,y,.016), double=group(wall,x,y,-.002);
  for (const [root,finish,face,depth] of [[single,original,.055,.107],[double,m.upgradedFrame,.123,.202]]) {
    for (const u of [-width/2+face/2,width/2-face/2]) box(root,finish,u,0,0,face,height,depth);
    box(root,finish,0,0,0,face,height,depth);
    box(root,finish,0,-height/2+face/2,0,width,face,depth);
    if (!cut) box(root,finish,0,height/2-face/2,0,width,face,depth);
    const light=width/2-face*1.5, glassHeight=height-face*(cut?1:2);
    for (const side of [-1,1]) {
      const cx=side*(width/4-face/4), cy=cut?face/2:0;
      if (root===double) {
        box(root,m.seal,cx,-height/2+face+.006,0,light,.012,.061);
        for (const edge of [-1,1]) box(root,m.seal,cx+edge*(light/2-.006),cy,0,.012,glassHeight,.061);
      }
      box(root,m.glass,cx,cy,root===double?-.017:0,light,glassHeight,.009).castShadow=false;
      if (root===double) box(root,m.outerPane,cx,cy,.016,light,glassHeight,.009).castShadow=false;
    }
  }
  double.visible=false;
  return (improved) => { single.visible=!improved; double.visible=improved; };
}

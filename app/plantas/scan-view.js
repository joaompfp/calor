// Local image decoding, coordinate mapping and overlay paint. No network or storage.
export async function decodePlan(file) {
  if (file.size < 8 || file.size > 15 * 1024 * 1024) throw new Error('Escolhe um JPG ou PNG até 15 MB.');
  const b = new Uint8Array(await file.slice(0,8).arrayBuffer());
  const jpeg = b[0]===255 && b[1]===216 && b[2]===255;
  const png = [137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v);
  if (!jpeg && !png) throw new Error('Formato inválido. Escolhe um JPG ou PNG.');
  let bitmap;
  try { bitmap = await createImageBitmap(file); }
  catch { throw new Error('Não foi possível ler a imagem. Experimenta outra cópia.'); }
  if (Math.min(bitmap.width,bitmap.height)<120 || bitmap.width*bitmap.height>36e6) {
    bitmap.close();
    throw new Error('A imagem é demasiado pequena ou grande. Experimenta um recorte com maior nitidez.');
  }
  return bitmap;
}

export const rectangle = ([x0,y0],[x1,y1]) => [Math.min(x0,x1),Math.min(y0,y1),Math.max(x0,x1),Math.max(y0,y1)];
export const inside = (p,b) => p[0]>=b[0] && p[0]<=b[2] && p[1]>=b[1] && p[1]<=b[3];

export class ScanView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d',{alpha:false});
    this.source = document.createElement('canvas');
    this.src = this.source.getContext('2d',{willReadFrequently:true});
  }
  load(bitmap) {
    const scale = Math.min(1,2400/Math.max(bitmap.width,bitmap.height));
    this.source.width = Math.round(bitmap.width*scale);
    this.source.height = Math.round(bitmap.height*scale);
    this.src.fillStyle = '#fff';
    this.src.fillRect(0,0,this.source.width,this.source.height);
    this.src.drawImage(bitmap,0,0,this.source.width,this.source.height);
    bitmap.close();
    this.zoom(null);
  }
  padded(bounds, margin=0) {
    if (!bounds) return [0,0,this.source.width,this.source.height];
    const [l,t,r,b] = bounds;
    return [Math.max(0,l-margin),Math.max(0,t-margin),Math.min(this.source.width,r+margin),Math.min(this.source.height,b+margin)];
  }
  zoom(bounds, margin=0) {
    this.frame = this.padded(bounds,margin);
    const [l,t,r,b] = this.frame;
    this.canvas.width = r-l;
    this.canvas.height = b-t;
    this.canvas.dataset.origin = `${l},${t}`;
  }
  raster() {
    const [l,t,r,b] = this.frame;
    return { origin:[l,t], pixels:this.src.getImageData(l,t,r-l,b-t) };
  }
  point(event) {
    const c = this.canvas, r = c.getBoundingClientRect();
    const x = Math.round((event.clientX - r.left - c.clientLeft) * c.width / c.clientWidth);
    const y = Math.round((event.clientY - r.top - c.clientTop) * c.height / c.clientHeight);
    return [this.frame[0]+Math.max(0,Math.min(c.width-1,x)),this.frame[1]+Math.max(0,Math.min(c.height-1,y))];
  }
  roomOverlay(detection, room) {
    const { labels,width,origin:[l,t] } = detection;
    const w=room.x1-room.x0+1, h=room.y1-room.y0+1;
    const mask = document.createElement('canvas');
    mask.width=w; mask.height=h;
    const ctx = mask.getContext('2d'), data = ctx.createImageData(w,h);
    for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
      if (labels[(room.y0+y)*width+room.x0+x] !== room.id) continue;
      data.data.set([26,125,83,86], 4*(y*w+x));
    }
    ctx.putImageData(data,0,0);
    return { mask, x:l+room.x0, y:t+room.y0 };
  }
  paint({ bounds, exclusions, sides, calibration, point, draft, matched, cursor }) {
    const [l,t,r,b] = this.frame, ctx=this.ctx;
    const scale=this.canvas.width/Math.max(1,this.canvas.clientWidth);
    ctx.save();
    ctx.translate(-l,-t);
    ctx.drawImage(this.source,l,t,r-l,b-t,l,t,r-l,b-t);
    if (calibration?.mask) ctx.drawImage(calibration.mask,calibration.x,calibration.y);
    if (bounds) {
      const [x0,y0,x1,y1] = bounds;
      const edges = {top:[x0,y0,x1,y0],right:[x1,y0,x1,y1],bottom:[x1,y1,x0,y1],left:[x0,y1,x0,y0]};
      const match = {left:matched[0],top:matched[1],right:matched[2],bottom:matched[3]};
      for (const [side,[x,y,u,v]] of Object.entries(edges)) {
        ctx.setLineDash(match[side] ? [] : [7*scale,4*scale]);
        ctx.strokeStyle = sides.includes(side) ? '#842d38' : '#355457';
        ctx.lineWidth = (sides.includes(side) ? 3.5 : 2) * scale;
        ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(u,v); ctx.stroke();
      }
      for (const [a,b,c,d] of exclusions) {
        ctx.fillStyle = '#5b484863';
        ctx.fillRect(a,b,c-a,d-b);
        ctx.setLineDash([5*scale,4*scale]); ctx.lineWidth=2*scale; ctx.strokeStyle='#4a3737';
        ctx.strokeRect(a,b,c-a,d-b);
      }
    }
    if (calibration?.points) {
      const [a, b] = calibration.points;
      ctx.setLineDash([]); ctx.strokeStyle='#13633e'; ctx.lineWidth=2*scale;
      ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
    }
    if (point) {
      ctx.fillStyle='#13633e';ctx.beginPath();ctx.arc(...point,4*scale,0,2*Math.PI);ctx.fill();
    }
    if (cursor) {
      ctx.setLineDash([]); ctx.strokeStyle='#13633e'; ctx.fillStyle='#fff'; ctx.lineWidth=2*scale;
      ctx.beginPath(); ctx.arc(...cursor,5*scale,0,2*Math.PI); ctx.fill(); ctx.stroke();
    }
    if (draft) {
      const [a,b,c,d] = draft;
      ctx.setLineDash([5*scale,3*scale]);ctx.strokeStyle='#13633e';ctx.lineWidth=2*scale;
      ctx.strokeRect(a,b,c-a,d-b);
    }
    ctx.restore();
  }
}

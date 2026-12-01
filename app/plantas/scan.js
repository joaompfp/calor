// Raster measurements. Independent of the plan source, UI and Calor's thermal model.
function inkMask(rgba, width, height) {
  const gray = new Uint8Array(width * height), histogram = new Uint32Array(256);
  let total = 0;
  for (let i = 0; i < gray.length; i++) {
    const p = i * 4;
    const y = (77 * rgba[p] + 150 * rgba[p + 1] + 29 * rgba[p + 2]) >> 8;
    const v = Math.round(255 + (y - 255) * rgba[p + 3] / 255);
    gray[i] = v;
    histogram[v]++;
    total += v;
  }
  let w = 0, sum = 0, split = 128, best = -1;
  for (let t = 0; t < 255; t++) {
    w += histogram[t];
    sum += histogram[t] * t;
    const n = gray.length - w;
    if (!w || !n) continue;
    const score = w * n * (sum / w - (total - sum) / n) ** 2;
    if (score > best) { best = score; split = t; }
  }
  const threshold = Math.min(205, Math.max(75, split + 12));
  return gray.map(v => Number(v < threshold));
}

// A narrow dilation closes scan scratches and thin gaps without inventing long walls.
function thicken(ink, width, height, radius) {
  if (!radius) return ink;
  const horizontal = new Uint8Array(ink.length), solid = new Uint8Array(ink.length);
  for (let y = 0; y < height; y++) {
    let last = -Infinity;
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      if (ink[p]) last = x;
      horizontal[p] = Number(x - last <= radius);
    }
    last = Infinity;
    for (let x = width - 1; x >= 0; x--) {
      const p = y * width + x;
      if (ink[p]) last = x;
      if (last - x <= radius) horizontal[p] = 1;
    }
  }
  for (let x = 0; x < width; x++) {
    let last = -Infinity;
    for (let y = 0; y < height; y++) {
      const p = y * width + x;
      if (horizontal[p]) last = y;
      solid[p] = Number(y - last <= radius);
    }
    last = Infinity;
    for (let y = height - 1; y >= 0; y--) {
      const p = y * width + x;
      if (horizontal[p]) last = y;
      if (last - y <= radius) solid[p] = 1;
    }
  }
  return solid;
}

export function detectRooms({ data, width, height }, radius = Math.max(1, Math.min(2, Math.round(Math.min(width, height) / 400)))) {
  const ink = thicken(inkMask(data, width, height), width, height, radius);
  const labels = new Int32Array(ink.length), queue = new Int32Array(ink.length), rooms = [];
  let next = 1;
  for (let seed = 0; seed < labels.length; seed++) {
    if (ink[seed] || labels[seed]) continue;
    let first = 0, end = 0;
    const id = next++;
    const put = p => { if (!ink[p] && !labels[p]) { labels[p] = id; queue[end++] = p; } };
    put(seed);
    let x0 = width, y0 = height, x1 = -1, y1 = -1;
    while (first < end) {
      const p = queue[first++], x = p % width, y = (p / width) | 0;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      if (x > 0) put(p - 1);
      if (x + 1 < width) put(p + 1);
      if (y > 0) put(p - width);
      if (y + 1 < height) put(p + width);
    }
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (x0 > 0 && y0 > 0 && x1 < width - 1 && y1 < height - 1 &&
        end >= Math.max(225, width * height * 0.005) && w >= width * 0.035 && h >= height * 0.035 &&
        end >= w * h * 0.28) {
      // Printed room names are holes in the mask; count enclosed holes as floor.
      let floor = 0;
      for (let y = y0; y <= y1; y++) {
        let a = x0, b = x1;
        while (a <= b && labels[y * width + a] !== id) a++;
        while (b > a && labels[y * width + b] !== id) b--;
        floor += Math.max(0, b - a + 1);
      }
      rooms.push({ id, pixels: end, floor, x0, y0, x1, y1 });
    }
  }
  return { rooms, labels, width, height };
}

// Search near each side of the crop for long lines. The crop locates the
// dwelling; isolated labels, furniture and tiles do not define its footprint.
function findWall(ink, width, height, vertical, hint, from, to, perpendicular) {
  const span = vertical ? width : height, length = to - from;
  const band = Math.max(2, Math.min(7, Math.round(length * 0.006)));
  const search = Math.max(band, Math.round(perpendicular * 0.032));
  const start = Math.round(from + length * 0.12), end = Math.round(to - length * 0.12);
  let best = -Infinity, pos = hint, match = false;
  for (let v = Math.max(band, hint - search); v <= Math.min(span - band - 1, hint + search); v++) {
    let hit = 0, continuous = 0, current = 0, density = 0;
    for (let u = start; u < end; u += 2) {
      let black = 0;
      for (let delta = -band; delta <= band; delta++) {
        black += vertical ? ink[u * width + v + delta] : ink[(v + delta) * width + u];
      }
      if (black) { hit++; continuous = Math.max(continuous, ++current); }
      else current = 0;
      density += black;
    }
    const samples = Math.ceil((end - start) / 2);
    const cover = hit / samples, run = continuous / samples;
    if (cover < 0.58 || run < 0.30) continue;
    const score = cover + 0.25 * run + 0.6 * density / samples / (2 * band + 1) - 0.65 * Math.abs(v-hint) / search;
    if (score > best) { best = score; pos = v; match = true; }
  }
  return { pos, match };
}

export function detectEnvelope({ data, width, height }, hint) {
  const [l,t,r,b] = hint;
  const ink = inkMask(data, width, height);
  const walls = [findWall(ink,width,height,true,l,t,b,r-l), findWall(ink,width,height,false,t,l,r,b-t),
    findWall(ink,width,height,true,r,t,b,r-l), findWall(ink,width,height,false,b,l,r,b-t)];
  return { bounds: walls.map(w => w.pos), matched: walls.map(w => w.match) };
}

export function roomAt({ rooms, labels, width, height }, x, y) {
  const byId = new Map(rooms.map(r => [r.id, r]));
  let best = null, distance = 145;
  const x0 = Math.floor(x), y0 = Math.floor(y);
  // Allow a tap on a printed label inside the room.
  for (let a = Math.max(0,x0-12); a < Math.min(width,x0+13); a++) {
    for (let b = Math.max(0,y0-12); b < Math.min(height,y0+13); b++) {
      const d = (a-x)**2 + (b-y)**2;
      const r = byId.get(labels[b*width+a]);
      if (r && d < distance) { best = r; distance = d; }
    }
  }
  return best;
}

export const SIDES = ['top', 'right', 'bottom', 'left'];
const rectangleArea = ([x0, y0, x1, y1]) => Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
export function measurements(bounds, exclusions, metresPerPixel, sides, partitionShare) {
  const [x0, y0, x1, y1] = bounds;
  const width = (x1 - x0) * metresPerPixel, depth = (y1 - y0) * metresPerPixel;
  const excluded = exclusions.map(([a, b, c, d]) => [Math.max(a,x0), Math.max(b,y0), Math.min(c,x1), Math.min(d,y1)]);
  // Union of exclusions: split the bounded rectangle at all exclusion endpoints.
  const xs = [...new Set([x0, x1, ...excluded.flatMap(([a, , c]) => [a,c])])].sort((a,b) => a-b);
  const ys = [...new Set([y0, y1, ...excluded.flatMap(([,b,,d]) => [b,d])])].sort((a,b) => a-b);
  let omitted = 0;
  for (let i=1;i<xs.length;i++) for (let j=1;j<ys.length;j++) {
    const midX = (xs[i-1]+xs[i])/2, midY = (ys[j-1]+ys[j])/2;
    if (excluded.some(([a,b,c,d]) => midX>=a && midY>=b && midX<=c && midY<=d)) {
      omitted += (xs[i]-xs[i-1])*(ys[j]-ys[j-1]);
    }
  }
  const area = (rectangleArea(bounds) - omitted) * metresPerPixel ** 2 * (1 - partitionShare);
  const facadeLength = sides.reduce((n, side) => n + (side === 'top' || side === 'bottom' ? width : depth), 0);
  return { area, facadeLength, omittedArea: omitted * metresPerPixel ** 2 };
}

import * as T from './vendor/three-0.183.2/three.module.min.js';

export const group = (to, x = 0, y = 0, z = 0) => {
  const g = new T.Group();
  g.position.set(x, y, z);
  to.add(g);
  return g;
};
export const mat = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: .82, ...extra });
export function mesh(to, geometry, material, x, y, z, shadow = true) {
  const m = new T.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  to.add(m);
  return m;
}
const cube = new T.BoxGeometry();
export function box(to, material, x, y, z, w, h, d) {
  const m = mesh(to, cube, material, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
export const round = (to, material, x, y, z, r, h, top = r) =>
  mesh(to, new T.CylinderGeometry(top, r, h, 16), material, x, y, z);

// Procedural finishes: no texture downloads. A seeded PRNG keeps the same house on reload.
export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function finish(kind, repeatX, repeatY) {
  const cn = document.createElement('canvas');
  cn.width = cn.height = 256;
  const c = cn.getContext('2d');
  const rng = random(113);
  c.fillStyle = '#e9e6de';
  c.fillRect(0, 0, 256, 256);
  if (kind === 'tile') {
    for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) {
      const tone = Math.floor(216 + 24 * rng());
      c.fillStyle = `rgb(${tone},${tone - 4},${tone - 11})`;
      c.fillRect(x + 1, y + 1, 62, 62);
    }
    c.globalAlpha = .25;
    for (let i = 0; i < 80; i++) {
      const x = 16 + 32 * Math.floor(rng() * 8);
      const y = 16 + 32 * Math.floor(rng() * 8);
      if (kind && (x + y) % 64 === 32) {
        c.fillStyle = '#aaa296';
        c.fillRect(x, y, 2, 2);
      }
    }
    c.globalAlpha = 1;
  } else {
    for (let i = 0; i < 6000; i++) {
      c.fillStyle = rng() > .55 ? 'rgba(110,101,82,.10)' : 'rgba(255,255,255,.16)';
      c.fillRect(rng() * 256, rng() * 256, 2, 1);
    }
  }
  const map = new T.CanvasTexture(cn);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = 4;
  return map;
}

export function furnish(to, wallY) {
  const oak = mat(0x956f4d), walnut = mat(0x543c30), fabric = mat(0x64776a), pale = mat(0xeee1ca);
  const stripe = mat(0xc69b76), dark = mat(0x333737), enamel = mat(0xf8f5e9), steel = mat(0xa5abaa, { metalness: .27 });
  const terracotta = mat(0xa75c44), counter = mat(0xd0c3b5), cabinet = mat(0xb2af92);
  const jade = mat(0x48634b), rug = mat(0xa85542), screen = mat(0x151a1b, { roughness: .27 });
  const b = (m, x, y, z, w, h, d) => box(to, m, x, y, z, w, h, d);

  // Sala: tapete, sofá modular, mesa baixa e móvel da televisão.
  b(rug,-2.6,.028,1.72,3.55,.04,3.15);
  for (let j = 0; j < 5; j++) b(stripe,-4.06+j*.72,.053,1.72,.022,.005,2.99);
  b(fabric,-2.7,.32,.23,2.78,.52,.96);
  b(fabric,-2.7,.68,-.18,2.78,.49,.24);
  for (const x of [-3.87,-1.53]) b(fabric,x,.58,.25,.27,.37,1.05);
  for (const x of [-3.43,-2.70,-1.97]) b(fabric,x,.58,.34,.68,.16,.70);
  b(pale,-3.15,.82,.05,.45,.33,.16).rotation.z = -.18;
  b(terracotta,-2.12,.82,.065,.42,.32,.15).rotation.z = .16;
  round(to,oak,-2.77,.40,1.50,.52,.08);
  round(to,walnut,-2.77,.21,1.50,.10,.36);
  b(pale,-2.88,.454,1.48,.27,.025,.36).rotation.y = .42;
  b(walnut,-2.82,.22,3.1,1.72,.36,.44);
  b(dark,-2.82,.69,3.1,1.35,.74,.09);
  b(screen,-2.82,.69,3.048,1.28,.66,.015);

  // Cozinha: bancada, portas, forno, lava-loiça e frigorífico.
  for (const z of [.06,.67,1.28,1.89]) {
    b(cabinet,4.38,.42,z,.61,.78,.59);
    b(walnut,4.053,.72,z,.028,.018,.22);
  }
  b(counter,4.36,.855,.97,.71,.09,2.54);
  b(dark,4.34,.91,.24,.46,.025,.52);
  for (const dz of [-.13,.13]) for (const dx of [-.095,.095]) round(to,steel,4.34+dx,.929,.24+dz,.062,.013);
  b(steel,4.36,.91,1.65,.43,.017,.57);
  b(dark,4.34,.919,1.65,.31,.013,.40);
  round(to,steel,4.58,1.015,1.65,.023,.21);
  b(steel,4.48,1.111,1.65,.21,.033,.042);
  b(enamel,4.33,.91,2.72,.67,1.80,.71);
  b(steel,3.983,1.19,2.73,.022,.014,.67);
  b(dark,3.977,1.05,2.48,.033,.22,.026);
  b(oak,2.29,.75,1.62,1.45,.10,.85);
  for (const dx of [-.60,.60]) for (const dz of [-.31,.31]) b(walnut,2.29+dx,.37,1.62+dz,.072,.71,.072);
  for (const side of [-1,1]) for (const dx of [-.38,.38]) {
    const z = 1.62+side*.72, x = 2.29+dx;
    b(oak,x,.44,z,.40,.08,.41);
    b(oak,x,.72,z+side*.18,.39,.37,.07);
    for (const ox of [-.15,.15]) b(walnut,x+ox,.21,z,.044,.40,.34);
  }
  round(to,terracotta,2.31,.83,1.60,.16,.085,.23);
  for (const [x,z,c] of [[2.24,1.58,0xd5a740],[2.36,1.55,0xb27a3e],[2.33,1.67,0xb66240]]) {
    mesh(to,new T.SphereGeometry(.073,10,7),mat(c),x,.90,z);
  }

  for (const x of [-2.86, 2.65]) {
    b(walnut,x,.24,-2.57,1.65,.44,2.07);
    b(pale,x,.50,-2.56,1.60,.17,2.00);
    b(oak,x,.59,-3.58,1.69,.80,.13);
    b(x < 0 ? jade : stripe,x,.61,-2.21,1.64,.13,1.25);
    for (const dx of [-.39,.39]) b(enamel,x+dx,.63,-3.22,.64,.14,.42);
    b(oak,x+1.16,.23,-3.24,.47,.45,.46);
    round(to,terracotta,x+1.16,.57,-3.24,.13,.22,.20);
  }

  // Equipamentos alternativos: apenas o seleccionado aparece na maquete.
  const heater = group(to,-.85,.04,1.10);
  box(heater,enamel,0,.29,0,.71,.54,.15);
  for (let i=0;i<8;i++) box(heater,steel,(i-3.5)*.083,.29,.081,.042,.43,.033);
  for (const x of [-.24,.24]) box(heater,dark,x,.037,0,.095,.075,.30);

  const split = group(to,-2.5,wallY-.32,-.52);
  box(split,enamel,0,0,0,1.07,.27,.23);
  box(split,steel,0,-.097,.12,1.00,.046,.023);
  box(split,dark,0,-.101,.135,.97,.016,.017);
  box(split,jade,.41,.010,.122,.043,.019,.014);
  const compressor = group(to,5.86,.31,.23);
  box(compressor,steel,0,0,0,.77,.57,.37);
  const fan=round(compressor,dark,-.09,0,.197,.217,.025);
  fan.rotation.x=Math.PI/2;
  for (let i=0;i<6;i++) box(compressor,steel,-.09,(i-2.5)*.064,.215,.32,.018,.016);
  for (const x of [-.25,.25]) box(compressor,dark,x,-.304,0,.10,.048,.50);
  const old = group(to,5.02,1.59,.82);
  box(old,enamel,0,0,0,.60,.43,.70);
  for (let j=0;j<5;j++) box(old,dark,.31,(j-2)*.065,0,.027,.021,.58);

  const stove = group(to,-1.02,.015,.20);
  box(stove, dark,0,.38,0,.68,.73,.49);
  box(stove, screen,0,.46,.25,.51,.38,.027);
  box(stove,mat(0xd88d4d,{emissive:0x801b0b,emissiveIntensity:.43}),-.02,.36,.27,.24,.09,.013);
  box(stove, steel,.30,.46,.267,.065,.021,.023);
  round(stove,dark,.07,1.45,-.12,.071,1.45);
  const gas = group(to,3.42,1.86,-.56);
  box(gas,enamel,0,0,0,.53,.72,.25);
  box(gas,steel,0,-.19,.13,.32,.07,.016);
  round(gas,steel,0,.59,-.025,.052,.44);
  const butane=group(to,-.91,.02,1.05);
  box(butane,dark,0,.31,0,.46,.60,.33);
  box(butane,terracotta,0,.38,.174,.38,.28,.023);
  for(let j=0;j<4;j++) box(butane,steel,0,.25+j*.072,.19,.41,.015,.026);
  const hearth=group(to,-.98,.02,-.37);
  box(hearth,dark,0,.43,0,.68,.67,.27);
  for(const x of [-.39,.39]) box(hearth,counter,x,.43,.035,.17,.84,.40);
  box(hearth,counter,0,.83,.035,1.01,.17,.46);
  box(hearth,terracotta,0,.22,.144,.34,.12,.031);
  return { heater, split, compressor, old, stove, gas, butane, hearth };
}

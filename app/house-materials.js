import * as T from './vendor/three-0.183.2/three.module.min.js';
import { mat } from './house-mesh.js?v=60cc570ef9';

export const media = (name) => new URL(`./media/casa/${name}`, import.meta.url).href;
const OCHRE = 0xc6933f;

export function makeMaterials(manager) {
  const loader = new T.TextureLoader(manager);
  function map(name, colour = false) {
    const tex = loader.load(media(name + '.webp'));
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = colour ? T.SRGBColorSpace : T.NoColorSpace;
    tex.anisotropy = 8;
    return tex;
  }
  function scanned(name, colour, normal, extra = {}) {
    return mat(colour, {
      map: map(`${name}-color`, true),
      ...(normal ? { normalMap: map(`${name}-normal`), normalScale: new T.Vector2(normal, normal) } : {}),
      ...extra,
    });
  }
  const plaster = scanned('stucco', 0xfff6e6, .33, { roughness: .92 });
  const stone = scanned('stone', 0xd5c7b0, .8, { roughness: .94 });
  const floor = scanned('wood', 0xe3cbad, .32, { roughness: .53 });
  const paving = scanned('paving', 0xf8eee3, .56, { roughness: .93 });
  return {
    plaster, stone, floor, paving,
    roofTile: scanned('clay', 0xffe4cf, .86, {
      displacementMap: map('clay-depth'), displacementScale: .12, displacementBias: -.045, roughness: .89,
    }),
    clay: mat(0x99503a, { roughness: .88 }),
    grass: scanned('grass', 0xb5ae88, .40, { roughness: .99 }),
    brick: scanned('brick', 0xdfbdab, 0),
    section: mat(0x6f6253), seal: mat(0x242927), wood: mat(0x634936, { roughness: .58 }),
    roof: mat(0x8d6b58), fascia: mat(0xa9744d), slab: mat(0xa59a86), wallCore: mat(0xb48268), floorCore: mat(0x938677),
    insulation: mat(OCHRE, { roughness: .96 }),
    retrofitRender: mat(0xa6ae8f, { map:plaster.map, normalMap:plaster.normalMap, roughness:.91 }),
    glass: new T.MeshPhysicalMaterial({ color: 0x7b8a90, metalness: .58, roughness: .18, clearcoat: .88,
      transparent: true, opacity: .6, depthWrite: false, side: T.DoubleSide }),
    outerPane: new T.MeshPhysicalMaterial({ color: 0x91aab1, roughness: .13, metalness: .65, clearcoat: .85,
      transparent: true, opacity: .4, depthWrite: false, side: T.DoubleSide }),
    frame: mat(0x304139, { roughness: .54 }), upgradedFrame: mat(0xe4e1d3, { roughness: .42 }),
    shade: mat(0x394b3c), slats: mat(0x728576), curtain: mat(0xf1e8d7, { roughness: .99, side: T.DoubleSide }),
  };
}

// A small, reusable Building Kit assembly. Assets and their originals remain separate.
import { T } from './core.js';
import { loadModels, model, STUDS_PER_M as S } from './models.js';

const id = name => `kenney-building-kit-${name}`;
export const KENNEY_BUILDING_PARTS = ['floor', 'wall', 'wall-half', 'wall-doorway-square', 'wall-doorway-wide-square', 'wall-window-square-detailed', 'roof-flat-center', 'roof-flat-side', 'roof-flat-corner'];
export const loadKenneyBuilding = () => loadModels(KENNEY_BUILDING_PARTS.map(id));

/** Verified Building Kit 1.0 atlas strips: exterior +x, interior -x; frame trim stays untouched.
 * Target hue/saturation is applied while retaining each source strip's light/shadow gradient.
 */
export const kenneyWallPalette = (exterior, interior = exterior) => ({ regions: [
  { rect: [0.25, 0.75, 0.375, 1], color: exterior },
  { rect: [0.5, 0.75, 0.625, 1], color: interior },
] });

/** width/depth count 2 m modules. cutaway exposes the front and roof for an interior view.
 * recolor uses the model() selective atlas API; floor/roof keep their own original colors.
 * Front is +z. The doorway remains a real opening, without a fake panel behind it.
 */
export function kenneyBuilding({ width = 3, depth = 3, cutaway = false, recolor } = {}) {
  if (![width, depth].every(n => Number.isInteger(n) && n >= 1 && n <= 12) || width % 2 !== 1) throw new Error('kenneyBuilding: odd width 1–11 and depth 1–12 module counts required');
  const root = new T.Group();
  root.userData.noBatch = true;
  root.userData.kenneyBuilding = { width, depth, moduleMetres: 2, cutaway };
  const put = (name, x, y, z, rotation = 0, paint = false) => {
    const part = model(id(name), paint && recolor ? { recolor } : {});
    part.position.set(x * S, y * S, z * S);
    part.rotation.y = rotation;
    root.add(part);
    return part;
  };
  for (let x = 0; x < width; x++) for (let z = 0; z < depth; z++) {
    const px = (x - (width - 1) / 2) * 2, pz = (z - (depth - 1) / 2) * 2;
    put('floor', px, 0, pz);
    if (!cutaway) {
      const edgeX = x === 0 ? -1 : x === width - 1 ? 1 : 0;
      const edgeZ = z === 0 ? -1 : z === depth - 1 ? 1 : 0;
      if (width === 1 || depth === 1) put('roof-flat-center', px, 2.5, pz);
      else if (edgeX && edgeZ) put('roof-flat-corner', px, 2.5, pz, edgeX > 0 ? (edgeZ > 0 ? 0 : Math.PI / 2) : (edgeZ > 0 ? -Math.PI / 2 : Math.PI));
      else if (edgeX || edgeZ) put('roof-flat-side', px, 2.5, pz, edgeX > 0 ? 0 : edgeX < 0 ? Math.PI : edgeZ > 0 ? -Math.PI / 2 : Math.PI / 2);
      else put('roof-flat-center', px, 2.5, pz);
    }
  }
  for (let x = 0; x < width; x++) {
    const px = (x - (width - 1) / 2) * 2;
    put(x % 2 ? 'wall' : 'wall-window-square-detailed', px, 0.1, -depth, Math.PI / 2, true);
  }
  if (!cutaway) {
    if (width === 1) put('wall-doorway-square', 0, 0.1, depth, -Math.PI / 2, true);
    else {
      // The wide module gives blocky characters shoulder clearance; fill the side gaps with real half panels.
      put('wall-doorway-wide-square', 0, 0.1, depth, -Math.PI / 2, true);
      const sideLength = width - 2, fullPanels = Math.floor(sideLength / 2);
      for (const side of [-1, 1]) {
        for (let panel = 0; panel < fullPanels; panel++) put('wall-window-square-detailed', side * (3 + panel * 2), 0.1, depth, -Math.PI / 2, true);
        if (sideLength % 2) put('wall-half', side * (2.5 + fullPanels * 2), 0.1, depth, -Math.PI / 2, true);
      }
    }
  }
  for (let z = 0; z < depth; z++) {
    const pz = (z - (depth - 1) / 2) * 2;
    put(z % 2 ? 'wall-window-square-detailed' : 'wall', -width, 0.1, pz, Math.PI, true);
    put(z % 2 ? 'wall-window-square-detailed' : 'wall', width, 0.1, pz, 0, true);
  }
  return root;
}

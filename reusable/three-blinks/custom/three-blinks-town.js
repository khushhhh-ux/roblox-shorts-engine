import { townMaterials } from './shared/town-primitives.js';
import { buildSchool, buildHouse, buildShop } from './shared/town-architecture.js';
import { buildGround, buildStreetFixtures, buildTrees } from './shared/town-streets.js';
import { buildNightSky } from './shared/night-sky.js';

// Supported custom place, used as "build": "world:three-blinks-town".
// The animated hub, portal panels, Jax, warning vignette and creature belong to
// their own components. This file supplies only the permanent neighborhood.
export default {
  kind: 'place', theme: 'night', texture: false, people: 0,
  // The engine multiplies this map by its dark blue night tint. A lighter
  // source gradient keeps the resulting sky blue rather than double-darkened.
  sky: ['#8faac8', '#b1c0cf'], fog: '#243853',
  sun: ['#a7bce0', 0.42], hemi: ['#8babc9', 0.85],
  build({ T, seed, rng, theme, box, mat }) {
    const root = new T.Group(); root.name = 'three-blinks-town';
    const materials = townMaterials(T);
    // Non-row layout: two street banks, deep setbacks, varied silhouettes and
    // a clear center route from the south sidewalk to the school threshold.
    const houses = [
      { name: 'town-house-west-porch', x: -25.3, z: 0.7, w: 11.2, d: 11.4, h: 8.2, wall: 'slate', roof: 'roofAlt', porch: true, lit: 1 },
      { name: 'town-house-west-tall', x: -62, z: 1.2, w: 12.2, d: 12.8, h: 12.8, wall: 'clay', roof: 'roof', lit: 0, rise: 3.4 },
      // Its front is z=-2: warning component owns x[17,29], z[3,12].
      { name: 'town-house-east-setback', x: 26.7, z: -7.7, w: 11.8, d: 11.4, h: 11.8, wall: 'pale', roof: 'roof', lit: 2 },
      { name: 'town-house-east-cottage', x: 63.6, z: 0.2, w: 10.6, d: 10.8, h: 8.6, wall: 'sage', roof: 'roofAlt', porch: true, lit: 1 },
      { name: 'town-house-southwest', x: -28, z: 36.8, w: 12.4, d: 11.6, h: 10.9, wall: 'brick', roof: 'roofAlt', turn: Math.PI, lit: 0 },
      { name: 'town-house-southeast', x: 28.5, z: 39.8, w: 11.2, d: 12.4, h: 8.1, wall: 'plaster', roof: 'roof', turn: Math.PI, porch: true, lit: 2 },
    ];
    root.add(buildGround(T, materials, houses));
    root.add(buildSchool(T, materials));
    // One neighborhood group preserves the connected street under the normal
    // custom-place stage-clearing pass; the individual buildings stay named.
    const neighborhood = new T.Group(); neighborhood.name = 'town-neighborhood';
    for (const house of houses) neighborhood.add(buildHouse(T, materials, house));
    neighborhood.add(buildShop(T, materials, { name: 'town-pine-market', x: -43.2, z: 3.7, wall: 'brick', sign: 'PINE MARKET', accent: 'sign' }));
    neighborhood.add(buildShop(T, materials, { name: 'town-radio-repair', x: 44.8, z: 2.7, wall: 'plaster', sign: 'RADIO REPAIR', accent: 'signAlt' }));
    root.add(neighborhood);
    root.add(buildStreetFixtures(T, materials));
    root.add(buildTrees(T, materials, rng));
    root.add(buildNightSky(T, seed));

    const depth = new T.PointLight('#6c8ba9', 32, 16, 1.5);
    depth.name = 'town-school-interior-depth-fill'; depth.position.set(0, 8.8, -13.8);
    depth.userData.dramaRig = true; root.add(depth);
    const moon = new T.DirectionalLight('#a7bfdc', 0.9);
    moon.name = 'town-fixed-moon-fill'; moon.position.set(-32, 36, -28);
    moon.target.position.set(0, 0, 4); moon.userData.dramaRig = true;
    root.add(moon, moon.target);
    const ambient = new T.HemisphereLight('#9bb6d2', '#536474', 0.95);
    ambient.name = 'town-fixed-sky-bounce'; ambient.userData.dramaRig = true; root.add(ambient);
    // Soft front sky bounce reveals street-facing plaster and roof edges;
    // warm windows and localized practical pools still carry the night scene.
    const streetFill = new T.DirectionalLight('#b5c8df', 0.65);
    streetFill.name = 'town-street-front-bounce'; streetFill.position.set(12, 24, 48);
    streetFill.target.position.set(0, 3, 5); streetFill.userData.dramaRig = true;
    root.add(streetFill, streetFill.target);
    // Dedicated front-side practical spill keeps the radio grille, working
    // hands, faces and cutoff readable without relying on the warning red.
    const benchFill = new T.PointLight('#ffe5c3', 72, 18, 2);
    benchFill.name = 'town-bench-practical-fill'; benchFill.position.set(-7, 7.2, 8);
    benchFill.userData.dramaRig = true; root.add(benchFill);
    const cutoffFill = new T.PointLight('#d7e7f6', 68, 18, 2);
    cutoffFill.name = 'town-cutoff-practical-fill'; cutoffFill.position.set(7, 7.2, 8);
    cutoffFill.userData.dramaRig = true; root.add(cutoffFill);

    root.userData.townLayout = {
      schoolFront: -8.5, opening: { x: [-3, 3], y: [0, 12.4] },
      retreatFloor: { x: [-3, 3], z: [-15.8, -8.5], y: 0 },
      shadowBackWall: -16, hubClear: { x: [-12, 12], z: [-7.8, 10] },
      warningReserved: { x: [17, 29], z: [3, 12] },
      road: { x: [-90, 90], z: [14, 25] },
      northSidewalk: { z: [11.3, 14] }, southSidewalk: { z: [25, 27.7] },
      groundY: 0, seed,
    };
    return root;
  },
};

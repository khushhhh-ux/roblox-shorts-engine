import { staticBatch } from './town-primitives.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function buildGround(T, materials, houses) {
  const root = new T.Group(); root.name = 'town-ground-and-streets'; root.userData.terrain = true;
  const ground = new T.Mesh(new T.PlaneGeometry(210, 180), materials.grass);
  ground.name = 'town-ground-y0'; ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.04, 14); ground.receiveShadow = true;
  ground.userData.terrain = true; ground.userData.tex = 'none'; root.add(ground);
  const groundBatch = staticBatch(T, materials, 'town-walkable-slabs', { terrain: true });
  // Tops are y=0. Markings are only 0.004 studs above the real road.
  groundBatch.box('asphalt', 180, 0.12, 11, 0, -0.06, 19.5);
  for (const z of [12.65, 26.35]) {
    groundBatch.box('pavement', 180, 0.16, 2.7, 0, -0.08, z);
    for (let x = -89; x < 90; x += 2.2) groundBatch.box('pavementAlt', 0.028, 0.006, 2.66, x, 0.003, z);
  }
  for (const z of [14.03, 24.97]) groundBatch.box('curb', 180, 0.2, 0.25, 0, -0.04, z);
  for (let x = -87; x < 88; x += 7.5) {
    groundBatch.box('roadPaint', 3.8, 0.009, 0.12, x, 0.0045, 19.38);
    groundBatch.box('roadPaint', 3.8, 0.009, 0.12, x, 0.0045, 19.68);
  }
  // The hub is an actual thin paved ground surface, clear of furniture.
  groundBatch.box('yard', 28.3, 0.1, 19.8, 0, -0.05, 1.5);
  for (let x = -12; x <= 12; x += 3) for (let z = -6; z <= 9; z += 3) {
    if ((Math.round(x / 3) + Math.round(z / 3)) % 3 === 0) groundBatch.box('yardAlt', 2.96, 0.006, 2.96, x, -0.003, z);
  }
  for (const x of [-14, 14]) groundBatch.box('curb', 0.18, 0.12, 19.8, x, -0.035, 1.5);
  // A broad flush connection takes the yard all the way to the north sidewalk.
  groundBatch.box('pavementAlt', 10, 0.1, 3.1, 0, -0.05, 10.85);
  for (const h of houses) {
    const facingSouth = h.turn === Math.PI, front = h.z + (facingSouth ? -1 : 1) * h.d / 2;
    const end = facingSouth ? 27.7 : 11.4, length = Math.abs(front - end);
    groundBatch.box('pavementAlt', 2.9, 0.1, length, h.x, -0.05, (front + end) / 2);
    groundBatch.box('stone', 3.7, 0.16, 0.9, h.x, 0, front + (facingSouth ? -0.3 : 0.3));
  }
  root.add(groundBatch.finish());
  return root;
}

export function buildStreetFixtures(T, materials) {
  const root = new T.Group(); root.name = 'town-street-fixtures';
  const spots = [
    { x: -16.5, z: 5.8, side: 1, main: 'key' }, { x: 16.5, z: 5.8, side: -1, main: 'fill' },
    { x: -36, z: 12.3, side: 1 }, { x: 34, z: 12.3, side: -1 },
    { x: -42, z: 26.8, side: 1 }, { x: 43, z: 26.8, side: -1 },
  ];
  for (const [index, s] of spots.entries()) {
    const b = staticBatch(T, materials, `town-streetlamp-${index + 1}`);
    b.box('metal', 0.52, 0.28, 0.52, s.x, 0.14, s.z);
    b.box('metal', 0.18, 10.65, 0.18, s.x, 5.5, s.z);
    b.box('metal', 1.75, 0.16, 0.2, s.x + s.side * 0.77, 10.7, s.z);
    const lampX = s.x + s.side * 1.48;
    b.box('metal', 0.82, 0.22, 0.8, lampX, 10.61, s.z);
    b.box(s.main === 'fill' ? 'lampCool' : 'lamp', 0.62, 0.13, 0.64, lampX, 10.45, s.z);
    root.add(b.finish());
    if (s.main) {
      const key = s.main === 'key';
      const light = new T.SpotLight(key ? '#f2d2a8' : '#b5d4f6', key ? 430 : 250, 52, 0.88, 0.85, 1.6);
      light.name = key ? 'town-hub-amber-key' : 'town-hub-cool-fill';
      light.position.set(lampX, 10.35, s.z); light.target.position.set(key ? -1 : 1, 3.8, -2.5);
      light.userData.dramaRig = true;
      if (key) {
        light.castShadow = true; light.shadow.mapSize.set(1024, 1024);
        light.shadow.camera.near = 1; light.shadow.camera.far = 60;
        light.shadow.bias = -0.0003; light.shadow.normalBias = 0.035; light.shadow.radius = 2;
      }
      root.add(light, light.target);
    } else if (index === 2 || index === 3) {
      const light = new T.PointLight('#e9c392', 135, 34, 1.6);
      light.name = `town-road-practical-${index}`; light.position.set(lampX, 10.25, s.z);
      light.userData.dramaRig = true; root.add(light);
    }
  }
  // Low fences flank the yard. Nothing reaches into the shared actor area.
  for (const side of [-1, 1]) {
    const b = staticBatch(T, materials, side < 0 ? 'town-west-yard-fence' : 'town-east-yard-fence');
    const x = side * 15.3;
    for (let z = -7; z < 9; z += 1.7) b.box('metal', 0.1, 3.4, 0.1, x, 1.7, z);
    for (const y of [0.6, 2.65]) b.box('metal', 0.12, 0.12, 16.2, x, y, 0.6);
    root.add(b.finish());
  }
  // Permanent walk gates are already swung toward the road. Separate hinge
  // roots preserve the actual leaf construction; the place has no animation.
  const gates = new T.Group(); gates.name = 'town-school-open-gates';
  for (const side of [-1, 1]) {
    const label = side < 0 ? 'west' : 'east', x = side * 10.8;
    const post = staticBatch(T, materials, `town-gate-${label}-post`);
    post.box('stone', 0.6, 0.2, 0.6, x, 0.1, 10.5);
    post.box('metal', 0.38, 4.4, 0.38, x, 2.3, 10.5);
    post.box('trim', 0.62, 0.16, 0.62, x, 4.58, 10.5);
    // Short fence returns meet the existing side fences, beyond the hub.
    for (const y of [0.6, 2.65]) post.box('metal', 4.5, 0.12, 0.12, side * 13.05, y, 10.5);
    for (let offset = 0.7; offset < 4.5; offset += 0.8) post.box('metal', 0.1, 3.4, 0.1, side * (10.8 + offset), 1.7, 10.5);
    const barrel = new T.CylinderGeometry(0.12, 0.12, 0.36, 8);
    for (const y of [1.05, 3.2]) post.addGeometry('metal', barrel, new T.Matrix4().makeTranslation(x, y, 10.5));
    barrel.dispose();
    // A gate post is one physical obstruction. Keep its stone foot, metal and
    // cap together so the normal camera cut cannot leave a loose base under
    // the actor after hiding only the tall metal. Retain all triangles/materials.
    const postParts = post.finish().children;
    const postGeometry = mergeGeometries(postParts.map(part => part.geometry), true);
    postGeometry.computeBoundingBox(); postGeometry.computeBoundingSphere();
    const completePost = new T.Mesh(postGeometry, postParts.map(part => part.material));
    completePost.name = `town-gate-${label}-complete-post`;
    completePost.castShadow = completePost.receiveShadow = true;
    completePost.userData.tex = 'none'; gates.add(completePost);
    for (const part of postParts) part.geometry.dispose();
    const leaf = staticBatch(T, materials, `town-gate-${label}-leaf`), inward = -side;
    for (const y of [0.8, 3.6]) leaf.box('metal', 2.9, 0.14, 0.12, inward * 1.55, y, 0);
    for (const offset of [0.18, 0.72, 1.27, 1.82, 2.37, 2.94]) leaf.box('metal', 0.1, 2.9, 0.1, inward * offset, 2.2, 0);
    leaf.box('trimDark', 0.25, 0.48, 0.16, inward * 2.85, 2.2, 0);
    const hinge = leaf.finish(); hinge.position.set(x, 0, 10.5);
    hinge.rotation.y = side * Math.PI / 2;
    hinge.userData.gateLeaf = true; hinge.userData.openAngle = side * Math.PI / 2;
    gates.add(hinge);
  }
  root.add(gates);
  return root;
}

export function buildTrees(T, materials, rng) {
  const root = new T.Group(); root.name = 'town-wooded-boundary';
  const positions = [
    [-20,-23],[-30,-27],[-41,-24],[-54,-28],[-67,-25],[-80,-23],
    [20,-24],[31,-28],[43,-25],[56,-27],[68,-24],[80,-25],
    [-78,3],[-82,34],[-63,47],[-44,51],[-75,55],[75,59],[46,55],[68,47],[81,30],
    [-40,40],[40,40],[-52,34],[55,35],
  ];
  for (const [index, [x, z]] of positions.entries()) {
    const h = 10 + rng() * 7, radius = 2.7 + rng() * 1.6;
    const group = new T.Group(); group.name = `town-tree-${index + 1}`;
    group.position.set(x, 0, z); group.userData.tree = true;
    const trunk = new T.Mesh(new T.CylinderGeometry(0.28, 0.46, h * 0.6, 6), materials.bark);
    trunk.position.y = h * 0.3; trunk.castShadow = true; trunk.receiveShadow = true; trunk.userData.tex = 'none'; group.add(trunk);
    const pine = index % 3 !== 0;
    for (let tier = 0; tier < (pine ? 3 : 2); tier++) {
      const geo = pine ? new T.ConeGeometry(radius * (1 - tier * 0.19), h * 0.42, 7) : new T.IcosahedronGeometry(radius * (tier ? 0.9 : 1.1), 0);
      const crown = new T.Mesh(geo, materials[index % 2 ? 'leaves' : 'leavesAlt']);
      crown.position.set(pine ? 0 : (tier ? 0.7 : -0.4), h * (pine ? 0.48 + tier * 0.17 : 0.67 + tier * 0.14), 0);
      crown.scale.y = pine ? 1 : 1.15; crown.castShadow = true; crown.receiveShadow = true; crown.userData.tex = 'none'; group.add(crown);
    }
    root.add(group);
  }
  return root;
}

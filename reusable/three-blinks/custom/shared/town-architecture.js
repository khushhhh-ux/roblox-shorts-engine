import { staticBatch, facade, windowFrame, gable, signLetters } from './town-primitives.js';

export function buildSchool(T, materials) {
  const root = new T.Group(); root.name = 'town-school';
  root.userData.building = { rooms: [] }; // exterior shell; no engine-managed rooms
  // Exact coordination surface: front face z=-8.5; gap x[-3,3], y[0,12.4].
  root.userData.opening = { x: [-3, 3], y: [0, 12.4], z: -8.5 };
  for (const side of [-1, 1]) {
    const wing = staticBatch(T, materials, side < 0 ? 'school-west-wing' : 'school-east-wing');
    const center = side * 8.5;
    const holes = [-2.6, 2.6].map(x => ({ x, y: 7.75, w: 2.7, h: 3.6 }));
    facade(wing, 'brick', 11, 13, 0.48, -8.74, holes, center);
    // Side walls and rear corner returns belong to this same side only.
    wing.box('brickDark', 0.48, 13, 7.5, side * 13.76, 6.5, -12.49);
    wing.box('stone', 11, 0.55, 0.64, center, 0.275, -8.68);
    wing.box('stone', 11, 0.25, 0.58, center, 4.8, -8.66);
    wing.box('trimDark', 11, 0.2, 0.58, center, 11.05, -8.65);
    for (const dx of [-5.2, 5.2]) wing.box('stone', 0.5, 12.4, 0.63, center + dx, 6.2, -8.65);
    holes.forEach((h, i) => windowFrame(wing, { ...h, x: center + h.x, z: -8.5, lit: i === (side < 0 ? 0 : 1), curtain: false, trim: 'trimDark' }));
    // Sparse real brick courses/quoin blocks give the school a material scale.
    for (let row = 0; row < 10; row++) for (const dx of [-4.9, 4.9]) wing.box('mortar', 0.64, 0.17, 0.09, center + dx, 0.9 + row * 1.14, -8.445);
    for (const x of [side * 13.5, side * 7.9]) wing.box('interiorTrim', 0.22, 12, 0.2, x, 6, -15.64);
    root.add(wing.finish());
  }
  const header = staticBatch(T, materials, 'school-header-and-roof');
  header.box('brick', 28, 0.6, 0.48, 0, 12.7, -8.74);
  header.box('stone', 28.6, 0.24, 0.82, 0, 12.64, -8.68);
  header.box('roof', 29.1, 0.3, 8.55, 0, 13.15, -12.2);
  header.box('trimDark', 28.6, 0.48, 0.35, 0, 13.47, -8.3);
  header.box('trimDark', 0.34, 0.48, 8.15, -14.35, 13.47, -12.3);
  header.box('trimDark', 0.34, 0.48, 8.15, 14.35, 13.47, -12.3);
  header.box('stone', 20.4, 1.6, 0.28, 0, 14.26, -8.58);
  header.box('sign', 19.9, 1.26, 0.12, 0, 14.26, -8.38);
  signLetters(header, 'NORTH HOLLOW SCHOOL', { y: 14.26, z: -8.295, width: 18.7 });
  for (const x of [-8.5, 8.5]) {
    header.box('metal', 2.3, 0.8, 1.6, x, 13.75, -12.5);
    header.box('trimDark', 2.6, 0.16, 1.85, x, 14.21, -12.5);
  }
  root.add(header.finish());
  const back = staticBatch(T, materials, 'school-shadow-back-wall');
  back.box('interior', 28, 13, 0.5, 0, 6.5, -16.25);
  back.box('interiorTrim', 28, 0.14, 0.18, 0, 2.15, -15.94);
  back.box('interiorTrim', 28, 0.2, 0.18, 0, 9.6, -15.94);
  for (const x of [-11, -7, 7, 11]) {
    back.box('interiorTrim', 0.3, 12.4, 0.2, x, 6.2, -15.94);
    back.box('recess', 2.4, 3.8, 0.09, x, 6.4, -15.93);
    for (let row = 0; row < 5; row++) back.box('interiorTrim', 2.2, 0.08, 0.08, x, 5 + row * 0.66, -15.85);
  }
  root.add(back.finish());
  const floor = staticBatch(T, materials, 'school-floor', { terrain: true });
  floor.box('interior', 27.5, 0.1, 7.5, 0, -0.05, -12.25);
  for (let z = -15.4; z <= -9; z += 1.6) floor.box('interiorTrim', 5.8, 0.012, 0.035, 0, -0.006, z);
  root.add(floor.finish());
  return root;
}

export function buildHouse(T, materials, spec) {
  const { name, x, z, w = 11, d = 11, h = 8.1, wall = 'plaster', roof = 'roof', turn = 0, porch = false, lit = 0 } = spec;
  const batch = staticBatch(T, materials, name), F = d / 2;
  const windows = [-1, 1].map((side, i) => ({ x: side * (w / 2 - 2.05), y: 4.1, w: 2.2, h: 2.75, lit: (i + lit) % 3 !== 0 }));
  if (h > 10) for (const side of [-1, 1]) windows.push({ x: side * (w / 2 - 2.05), y: h - 2.65, w: 2.1, h: 2.6, lit: true });
  facade(batch, wall, w, h, 0.32, F - 0.16, [{ x: 0, y: 3.3, w: 2.55, h: 6.6 }, ...windows]);
  for (const side of [-1, 1]) batch.box(wall, 0.32, h, d, side * (w / 2 - 0.16), h / 2, 0);
  batch.box(wall, w, h, 0.32, 0, h / 2, -F + 0.16);
  batch.box('stone', w - 0.4, 0.3, d - 0.4, 0, 0.15, 0);
  for (const side of [-1, 1]) for (const end of [-1, 1]) batch.box('trim', 0.24, h, 0.24, side * (w / 2 + 0.01), h / 2, end * (F + 0.01));
  batch.box('trim', w + 0.3, 0.23, d + 0.3, 0, h - 0.08, 0);
  windows.forEach(win => windowFrame(batch, { ...win, z: F, curtain: true }));
  // A real recessed doorway, transom, door panels and a visible handle.
  batch.box('recess', 2.6, 6.65, 0.1, 0, 3.325, F - 0.45);
  batch.box('door', 2.25, 6.2, 0.16, 0, 3.25, F - 0.3);
  for (const side of [-1, 1]) batch.box('trim', 0.19, 6.7, 0.48, side * 1.37, 3.35, F - 0.08);
  batch.box('trim', 2.93, 0.2, 0.48, 0, 6.8, F - 0.08);
  batch.box('warmDim', 1.45, 1.3, 0.06, 0, 5.12, F - 0.19);
  for (const yy of [1.7, 3.4]) batch.box('trimDark', 1.6, 1.1, 0.06, 0, yy, F - 0.19);
  batch.box('brass', 0.14, 0.46, 0.2, 0.82, 2.7, F - 0.05);
  batch.box('lamp', 0.26, 0.5, 0.22, 1.95, 5.5, F + 0.18);
  batch.box('metal', 0.48, 0.11, 0.42, 1.95, 5.8, F + 0.16);
  batch.box('metal', 0.18, h - 0.3, 0.18, -w / 2 - 0.25, (h - 0.3) / 2, F + 0.2);
  if (wall === 'brick' || wall === 'clay') {
    for (let row = 0; row < 7; row++) for (const side of [-1, 1]) batch.box('mortar', 0.55, 0.07, 0.06, side * (w / 2 - 0.7), 0.9 + row * 0.85, F + 0.035);
  } else {
    for (let yy = 1; yy < h; yy += 0.8) for (const side of [-1, 1]) batch.box('trimDark', 0.44, 0.035, 0.035, side * (w / 2 - 0.48), yy, F + 0.03);
  }
  gable(T, batch, { w, d, y: h, rise: spec.rise || 2.8, wall, roof });
  batch.box('brickDark', 1.1, 2.6, 1.1, -w * 0.27, h + 1.8, -d * 0.19);
  batch.box('stone', 1.4, 0.2, 1.4, -w * 0.27, h + 3.2, -d * 0.19);
  if (porch) {
    batch.box(roof, 6.4, 0.22, 2.5, 0, 6.9, F + 0.95, 0.08);
    for (const side of [-1, 1]) batch.box('trim', 0.22, 6.55, 0.22, side * 2.8, 3.4, F + 1.9);
    batch.box('trim', 6.25, 0.22, 0.22, 0, 6.64, F + 1.9);
  }
  const root = batch.finish(); root.position.set(x, 0, z); root.rotation.y = turn;
  root.userData.townBuilding = 'house';
  return root;
}

export function buildShop(T, materials, spec) {
  const { name, x, z, w = 14.6, d = 12.8, wall = 'brick', sign = 'PINE MARKET', accent = 'sign' } = spec;
  const batch = staticBatch(T, materials, name), F = d / 2, h = 10.2;
  const windows = [{ x: -2.9, y: 3.8, w: 5.8, h: 4.55 }, { x: 4.4, y: 8.35, w: 2.4, h: 1.5 }];
  facade(batch, wall, w, h, 0.38, F - 0.19, [...windows, { x: 3.6, y: 3.25, w: 2.65, h: 6.5 }]);
  for (const side of [-1, 1]) batch.box(wall, 0.38, h, d, side * (w / 2 - 0.19), h / 2, 0);
  batch.box(wall, w, h, 0.38, 0, h / 2, -F + 0.19);
  batch.box('roofAlt', w + 0.8, 0.35, d + 0.8, 0, h + 0.15, 0);
  batch.box('trimDark', w + 0.45, 0.75, 0.45, 0, h + 0.38, F + 0.06);
  batch.box('stone', w, 0.7, 0.46, 0, 0.35, F + 0.04);
  windowFrame(batch, { ...windows[0], z: F, lit: true, trim: 'trimDark', glass: 'shopGlass' });
  windowFrame(batch, { ...windows[1], z: F, lit: false, trim: 'trim' });
  batch.box('recess', 2.65, 6.5, 0.1, 3.6, 3.25, F - 0.65);
  batch.box('door', 2.3, 6.2, 0.16, 3.6, 3.2, F - 0.45);
  batch.box('warmDim', 1.7, 3.5, 0.05, 3.6, 4.1, F - 0.34);
  for (const side of [-1, 1]) batch.box('trim', 0.2, 6.5, 0.7, 3.6 + side * 1.43, 3.25, F - 0.12);
  batch.box('trim', 3.06, 0.2, 0.7, 3.6, 6.6, F - 0.12);
  batch.box('brass', 0.15, 0.9, 0.18, 4.4, 2.85, F - 0.2);
  batch.box(accent, w - 1, 1.35, 0.22, 0, 8.3, F + 0.2);
  signLetters(batch, sign, { x: -0.2, y: 8.3, z: F + 0.34, width: w - 2.6 });
  for (let i = 0; i < 10; i++) batch.box(i % 2 ? 'trim' : accent, (w - 0.4) / 10, 0.16, 2.05, -(w - 0.4) / 2 + (i + 0.5) * (w - 0.4) / 10, 6.7, F + 0.8, -0.12);
  // Stock silhouettes behind the luminous display glazing keep it inhabited.
  for (let row = 0; row < 2; row++) for (let col = 0; col < 5; col++) {
    batch.box((row + col) % 2 ? 'stock' : 'stockAlt', 0.55, 0.72 + col % 2 * 0.18, 0.42, -5.1 + col * 1.06, 2.3 + row * 1.7, F - 0.4);
  }
  for (const side of [-1, 1]) batch.box('stone', 0.52, 9.7, 0.56, side * (w / 2 - 0.2), 4.85, F + 0.05);
  // The visible stock is in front of a dim inner plane, not an open sky void.
  batch.box('warmDim', 5.6, 4.3, 0.07, -2.9, 3.8, F - 0.85);
  const root = batch.finish(); root.position.set(x, 0, z);
  root.userData.townBuilding = 'shop';
  return root;
}

// Static, texture-free building pieces. Batches stay local to one solid region:
// in particular, the two sides of the school opening are never merged together.
export function townMaterials(T) {
  const standard = (color, options = {}) => new T.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, ...options });
  return {
    plaster: standard('#86939d'), pale: standard('#a7b1b8'), brick: standard('#79636b'),
    brickDark: standard('#55545f'), mortar: standard('#696d78'), trim: standard('#aeb9c1'),
    trimDark: standard('#455568'), roof: standard('#303d50'), roofAlt: standard('#424b5b'),
    slate: standard('#596c7b'), sage: standard('#778d88'), clay: standard('#8b7074'),
    door: standard('#344b5c'), wood: standard('#75635d'), brass: standard('#ad9872', { metalness: 0.35, roughness: 0.55 }),
    metal: standard('#36475a', { metalness: 0.35, roughness: 0.65 }),
    stone: standard('#727e8d'), pavement: standard('#727e8d'), pavementAlt: standard('#667382'),
    curb: standard('#9199a4'), yard: standard('#586677'), yardAlt: standard('#526171', { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    asphalt: standard('#303e50', { roughness: 0.81 }), roadPaint: standard('#acb4b6'),
    grass: standard('#344d50'), soil: standard('#303c46'), bark: standard('#4b4955'),
    leaves: standard('#304b51'), leavesAlt: standard('#3b575a'), leavesDeep: standard('#293d49'),
    interior: standard('#343f50'), interiorTrim: standard('#48586a', { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), recess: standard('#263546'),
    warm: standard('#d6b682', { emissive: '#ffc078', emissiveIntensity: 0.9, roughness: 0.55 }),
    warmDim: standard('#ad9b82', { emissive: '#e5b67c', emissiveIntensity: 0.45, roughness: 0.6 }),
    coolGlass: standard('#50677d', { emissive: '#527b9c', emissiveIntensity: 0.12, roughness: 0.35 }),
    shopGlass: standard('#a5b8c6', { emissive: '#d5b58c', emissiveIntensity: 0.15, roughness: 0.25, transparent: true, opacity: 0.24, depthWrite: false }),
    curtain: standard('#a49b8d', { emissive: '#d6b17f', emissiveIntensity: 0.18 }),
    lamp: standard('#f5ddab', { emissive: '#ffcf8a', emissiveIntensity: 2.6, roughness: 0.4 }),
    lampCool: standard('#c3d5e1', { emissive: '#b0d3fc', emissiveIntensity: 1.8, roughness: 0.4 }),
    sign: standard('#344e59'), signAlt: standard('#67525a'), signInk: standard('#d6d7ca', { emissive: '#c8c5a6', emissiveIntensity: 0.12 }),
    stock: standard('#9c8778'), stockAlt: standard('#697e88'),
  };
}

export function staticBatch(T, materials, name, flags = {}) {
  const root = new T.Group();
  root.name = name;
  Object.assign(root.userData, flags);
  const buckets = new Map();
  const matrix = new T.Matrix4(), quat = new T.Quaternion(), euler = new T.Euler();
  const position = new T.Vector3(), scale = new T.Vector3();
  const unit = new T.BoxGeometry(1, 1, 1).toNonIndexed();
  const addGeometry = (key, geometry, transform) => {
    let b = buckets.get(key);
    if (!b) buckets.set(key, b = { positions: [], normals: [], uvs: [] });
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (transform) g.applyMatrix4(transform);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      b.positions.push(p.getX(i), p.getY(i), p.getZ(i));
      b.normals.push(n.getX(i), n.getY(i), n.getZ(i));
      b.uvs.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    g.dispose();
  };
  const box = (key, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    if (!(w > 0 && h > 0 && d > 0)) return;
    position.set(x, y, z); scale.set(w, h, d);
    quat.setFromEuler(euler.set(rx, ry, rz));
    matrix.compose(position, quat, scale);
    addGeometry(key, unit, matrix);
  };
  const finish = () => {
    for (const [key, b] of buckets) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(b.positions, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(b.normals, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(b.uvs, 2));
      g.computeBoundingBox(); g.computeBoundingSphere();
      const mesh = new T.Mesh(g, materials[key]);
      mesh.name = `${name}:${key}`;
      mesh.castShadow = !flags.terrain;
      mesh.receiveShadow = true;
      mesh.userData.tex = 'none';
      Object.assign(mesh.userData, flags);
      root.add(mesh);
    }
    unit.dispose();
    return root;
  };
  return { root, box, addGeometry, finish };
}

// A facade with actual rectangular holes, rather than windows pasted on a box.
export function facade(batch, material, width, height, depth, z, holes, x = 0) {
  const xs = [-width / 2, width / 2], ys = [0, height];
  for (const h of holes) { xs.push(h.x - h.w / 2, h.x + h.w / 2); ys.push(h.y - h.h / 2, h.y + h.h / 2); }
  const unique = (values, lo, hi) => [...new Set(values.filter(v => v >= lo && v <= hi))].sort((a, b) => a - b);
  const xx = unique(xs, -width / 2, width / 2), yy = unique(ys, 0, height);
  for (let i = 0; i < xx.length - 1; i++) for (let j = 0; j < yy.length - 1; j++) {
    const cx = (xx[i] + xx[i + 1]) / 2, cy = (yy[j] + yy[j + 1]) / 2;
    if (holes.some(h => Math.abs(cx - h.x) < h.w / 2 && Math.abs(cy - h.y) < h.h / 2)) continue;
    batch.box(material, xx[i + 1] - xx[i], yy[j + 1] - yy[j], depth, x + cx, cy, z);
  }
}

export function windowFrame(batch, { x, y, z, w = 2.3, h = 2.8, lit = true, curtain = false, trim = 'trim', glass }) {
  const t = 0.15;
  // The pane is recessed behind the wall's outside face, with a thick reveal.
  batch.box(glass || (lit ? 'warm' : 'coolGlass'), w, h, 0.06, x, y, z - 0.18);
  for (const side of [-1, 1]) {
    batch.box(trim, t, h + 2 * t, 0.34, x + side * (w + t) / 2, y, z - 0.035);
    batch.box(trim, w, t, 0.34, x, y + side * (h + t) / 2, z - 0.035);
  }
  batch.box(trim, 0.085, h, 0.12, x, y, z + 0.1);
  batch.box(trim, w, 0.085, 0.12, x, y - h * 0.08, z + 0.1);
  batch.box(trim, w + 0.6, 0.16, 0.62, x, y - h / 2 - 0.19, z + 0.12);
  if (curtain) for (const side of [-1, 1]) batch.box('curtain', w * 0.2, h * 0.92, 0.025, x + side * w * 0.39, y, z - 0.125);
}

export function gable(T, batch, { w, d, y, rise = 2.7, roof = 'roof', wall = 'plaster' }) {
  const half = w / 2 + 0.55, length = Math.hypot(half, rise), angle = Math.atan2(rise, half);
  for (const side of [-1, 1]) {
    batch.box(roof, length, 0.24, d + 1.1, side * half / 2, y + rise / 2 + 0.06, 0, 0, 0, -side * angle);
    for (const end of [-1, 1]) batch.box('trimDark', length + 0.15, 0.2, 0.19, side * half / 2, y + rise / 2 - 0.06, end * (d / 2 + 0.6), 0, 0, -side * angle);
    batch.box('trimDark', 0.2, 0.25, d + 1.3, side * half, y - 0.04, 0);
  }
  batch.box(roof, 0.32, 0.24, d + 1.3, 0, y + rise + 0.08, 0);
  for (const end of [-1, 1]) {
    const shape = new T.Shape();
    shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(0, rise * w / (w + 1.1)); shape.closePath();
    const geometry = new T.ShapeGeometry(shape);
    const transform = new T.Matrix4().makeRotationY(end < 0 ? Math.PI : 0);
    transform.setPosition(0, y, end * d / 2);
    batch.addGeometry(wall, geometry, transform); geometry.dispose();
  }
}

// Small signs need no canvas, external fonts or asynchronous asset loading.
const LETTERS = {
  A: ['01110','10001','10001','11111','10001','10001','10001'], B: ['11110','10001','10001','11110','10001','10001','11110'],
  C: ['01111','10000','10000','10000','10000','10000','01111'], D: ['11110','10001','10001','10001','10001','10001','11110'],
  E: ['11111','10000','10000','11110','10000','10000','11111'], H: ['10001','10001','10001','11111','10001','10001','10001'],
  I: ['111','010','010','010','010','010','111'], K: ['10001','10010','10100','11000','10100','10010','10001'],
  L: ['10000','10000','10000','10000','10000','10000','11111'], M: ['10001','11011','10101','10101','10001','10001','10001'],
  N: ['10001','11001','10101','10011','10001','10001','10001'], O: ['01110','10001','10001','10001','10001','10001','01110'],
  P: ['11110','10001','10001','11110','10000','10000','10000'], R: ['11110','10001','10001','11110','10100','10010','10001'],
  S: ['01111','10000','10000','01110','00001','00001','11110'], T: ['11111','00100','00100','00100','00100','00100','00100'],
  U: ['10001','10001','10001','10001','10001','10001','01110'], W: ['10001','10001','10001','10101','10101','10101','01010'],
};
export function signLetters(batch, text, { x = 0, y, z, width, material = 'signInk' }) {
  const glyphs = [...text.toUpperCase()].map(c => c === ' ' ? ['000'] : LETTERS[c] || LETTERS.I);
  const units = glyphs.reduce((sum, g) => sum + g[0].length + 1, -1), pixel = width / units;
  let cursor = x - width / 2;
  for (const glyph of glyphs) {
    for (let row = 0; row < glyph.length; row++) for (let col = 0; col < glyph[row].length; col++) {
      if (glyph[row][col] === '1') batch.box(material, pixel * 0.9, pixel * 0.9, 0.035, cursor + (col + 0.5) * pixel, y + (3 - row) * pixel, z);
    }
    cursor += (glyph[0].length + 1) * pixel;
  }
}

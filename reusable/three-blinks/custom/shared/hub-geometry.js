// All returned surfaces are actual geometry. No camera proxy/focus boxes.
export function material(T, color, extra = {}) { return new T.MeshStandardMaterial({ color, roughness: 0.82, ...extra }); }
export function solid(mesh, label) {
  mesh.name = label; mesh.userData.storyThing = label; mesh.userData.tex = 'none';
  mesh.castShadow = mesh.receiveShadow = true; return mesh;
}
export function block(T, parent, name, size, at, color, extra = {}) {
  const mesh = solid(new T.Mesh(new T.BoxGeometry(...size), material(T, color, extra)), name); mesh.position.set(...at); parent.add(mesh); return mesh;
}
export function cylinder(T, parent, name, radius, length, at, color, rotation = [0, 0, 0], extra = {}) {
  const mesh = solid(new T.Mesh(new T.CylinderGeometry(radius, radius, length, 20), material(T, color, extra)), name);
  mesh.position.set(...at); mesh.rotation.set(...rotation); parent.add(mesh); return mesh;
}
export function wire(T, parent, name, points, radius = 0.055, color = '#222730') {
  // A real routed cable with explicit supported bends. Interpolating a steep
  // descent into a near-floor run can overshoot BELOW the floor between knots.
  const curve = new T.CurvePath();
  for(let i=1;i<points.length;i++)curve.add(new T.LineCurve3(new T.Vector3(...points[i-1]),new T.Vector3(...points[i])));
  const mesh = solid(new T.Mesh(new T.TubeGeometry(curve, Math.max(20, points.length * 6), radius, 8, false), material(T, color)), name); parent.add(mesh); return mesh;
}
export function sign(T, parent, text, size, at, { bg = '#eee4c8', ink = '#17212a', font = 112 } = {}) {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = Math.max(96, Math.round(1024 * size[1] / size[0]));
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('hub signs require the native canvas');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineWidth = 10; ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
  const lines = text.split('\n');
  while (font > 20) { ctx.font = `700 ${font}px Montserrat,sans-serif`; if (lines.every(s => ctx.measureText(s).width < 930) && font * 1.15 * lines.length < canvas.height * 0.86) break; font -= 2; }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  lines.forEach((line, i) => ctx.fillText(line, 512, canvas.height / 2 + (i - (lines.length - 1) / 2) * font * 1.15));
  const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(new T.PlaneGeometry(...size), new T.MeshBasicMaterial({ map, side: T.DoubleSide }));
  mesh.name = `hub-sign-${text.replace(/\n/g, '-')}`; mesh.position.set(...at); mesh.userData.text = true; mesh.userData.hubText = text; parent.add(mesh); return mesh;
}
export function node(T, parent, name, at = [0, 0, 0]) { const g = new T.Group(); g.name = name; g.position.set(...at); parent.add(g); return g; }
export function nativeRecord(mesh) { return { mesh, parent: mesh.parent, position: mesh.position.clone(), quaternion: mesh.quaternion.clone(), scale: mesh.scale.clone(), visible: mesh.visible }; }
export function restore(record) {
  const { mesh, parent } = record; if (mesh.parent !== parent) parent.add(mesh);
  mesh.position.copy(record.position); mesh.quaternion.copy(record.quaternion); mesh.scale.copy(record.scale); mesh.visible = record.visible;
  mesh.userData.carried = false; mesh.userData.path = null; mesh.userData.spin = 0;
}
export function actorRecords(actor) {
  // Native +Z neck pivot. The actual head mesh has a PI UV rotation.
  const head = actor.joints.neck;
  if (head !== actor.parts.head.parent || !head.isGroup) throw new Error('hub requires the native Classic head pivot');
  const meshes = new Set([head, ...Object.values(actor.parts), ...Object.values(actor.joints.sh), ...Object.values(actor.joints.hip), actor.joints.body]);
  return [...meshes].map(nativeRecord);
}

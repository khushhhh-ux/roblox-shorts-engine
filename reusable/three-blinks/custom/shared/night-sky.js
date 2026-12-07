// Local atmosphere drawn by the installed Three renderer. No downloaded art.
export function buildNightSky(T, seed = 1) {
  const root = new T.Group(); root.name = 'north-hollow-star-sky';
  root.userData.skyDome = true; root.userData.backdrop = true;
  let state = (Number(seed) ^ 0x49b6e32f) >>> 0;
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  const canvas = document.createElement('canvas'); canvas.width = 2048; canvas.height = 1024;
  const c = canvas.getContext('2d');
  const gradient = c.createLinearGradient(0, 0, 0, 1024);
  gradient.addColorStop(0, '#050b20'); gradient.addColorStop(0.34, '#101d3b');
  gradient.addColorStop(0.51, '#233c58'); gradient.addColorStop(0.65, '#101b2d'); gradient.addColorStop(1, '#080e1a');
  c.fillStyle = gradient; c.fillRect(0, 0, 2048, 1024);
  // Broad, faint cloud bands give the sky depth without obscuring the stars.
  for (let i = 0; i < 46; i++) {
    const x = random() * 2048, y = 220 + random() * 280, rx = 75 + random() * 175, ry = 12 + random() * 28;
    c.save(); c.translate(x, y); c.scale(rx, ry);
    const cloud = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    cloud.addColorStop(0, 'rgba(125,153,190,0.055)'); cloud.addColorStop(1, 'rgba(125,153,190,0)');
    c.fillStyle = cloud; c.fillRect(-1, -1, 2, 2); c.restore();
  }
  const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace;
  // Inward geometry leaves the normal world camera's sky handling intact.
  const geometry = new T.SphereGeometry(420, 48, 32); geometry.scale(-1, 1, 1);
  const dome = new T.Mesh(geometry, new T.MeshBasicMaterial({ map: texture, fog: false, depthWrite: true, toneMapped: false }));
  dome.name = 'layered-indigo-night-atmosphere'; dome.userData.skyDome = true; dome.userData.backdrop = true;
  dome.renderOrder = -100; root.add(dome);
  for (const [count, size, brightness] of [[950, 1.8, 0.65], [150, 2.8, 1]]) {
    const positions = [], colors = [];
    for (let i = 0; i < count; i++) {
      const azimuth = random() * Math.PI * 2, elevation = Math.asin(0.025 + random() * 0.97), radius = 400;
      positions.push(Math.cos(azimuth) * Math.cos(elevation) * radius, Math.sin(elevation) * radius, Math.sin(azimuth) * Math.cos(elevation) * radius);
      const tint = new T.Color().setRGB((0.72 + random() * 0.28) * brightness, (0.83 + random() * 0.17) * brightness, brightness);
      colors.push(tint.r, tint.g, tint.b);
    }
    const starsGeometry = new T.BufferGeometry(); starsGeometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    starsGeometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const stars = new T.Points(starsGeometry, new T.PointsMaterial({ size, sizeAttenuation: false, vertexColors: true, fog: false, toneMapped: false, depthWrite: true }));
    stars.name = size > 2 ? 'bright-distant-stars' : 'fine-distant-stars'; stars.userData.backdrop = true; root.add(stars);
  }
  return root;
}

// A neutral review stage. This is a creature design preview, not a story set.
export default {
  kind: 'place', theme: 'night', texture: false, people: 0,
  sky: ['#121b28', '#192737'], fog: '#192737',
  build({ T }) {
    const root = new T.Group();
    const ground = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshStandardMaterial({ color: '#263645', roughness: 0.95, metalness: 0 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.025;
    ground.userData.terrain = true; ground.receiveShadow = true; root.add(ground);
    const back = new T.Mesh(new T.BoxGeometry(180, 55, 0.4), new T.MeshStandardMaterial({ color: '#1d2b3b', roughness: 0.98 }));
    back.position.set(0, 26, -20); back.userData.backdrop = true; root.add(back);
    const key = new T.DirectionalLight('#fff4e8', 3.3);
    key.position.set(6, 15, 13); key.target.position.set(-1, 5, 0);
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -16, right: 16, top: 18, bottom: -8, near: 0.5, far: 65 });
    key.shadow.bias = -0.0002; key.shadow.normalBias = 0.025; key.userData.dramaRig = true;
    root.add(key, key.target);
    const fill = new T.DirectionalLight('#c4d9ee', 1.6);
    fill.position.set(-9, 8, 10); fill.userData.dramaRig = true; root.add(fill);
    const rim = new T.DirectionalLight('#56aac9', 2.5);
    rim.position.set(-7, 11, -9); rim.userData.dramaRig = true; root.add(rim);
    const edge = new T.DirectionalLight('#b7615b', 0.55);
    edge.position.set(8, 9, -5); edge.userData.dramaRig = true; root.add(edge);
    const ambient = new T.HemisphereLight('#b6c8da', '#384050', 0.8);
    ambient.userData.dramaRig = true; root.add(ambient);
    return root;
  },
};

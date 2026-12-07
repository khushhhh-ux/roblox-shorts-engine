// Intangible light around the existing real aperture. Its floor, wall panels
// and clear creature route are unchanged; the vortex sits at the rear wall.
export function buildPortalLight(T, portal) {
  const root = new T.Group(); root.name = 'school-supernatural-portal-light';
  root.userData.prop = 'portal energy'; portal.add(root);
  const uniforms = { uTime: { value: 0 }, uOpen: { value: 0 } };
  const vortex = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform float uOpen;
      void main(){vec2 p=(vUv-.5)*2.; float r=length(p); float a=atan(p.y,p.x);
        float spiral=sin(19.*r-5.*a-uTime*1.15+sin(a*3.+r*8.)*.65);
        float filaments=pow(max(0.,spiral),10.);
        float cloud=.5+.5*sin(a*6.-r*13.+uTime*.35)*sin(r*9.+a*2.);
        float edge=smoothstep(1.15,.62,r); float heart=smoothstep(.02,.35,r);
        vec3 col=vec3(.026,.004,.018)+vec3(.8,.013,.027)*(filaments*.42+cloud*.08)*heart;
        gl_FragColor=vec4(col,edge*uOpen*.96);}`,
  }));
  vortex.name = 'deep-red-rotating-portal-vortex'; vortex.position.z = -6.95; vortex.renderOrder = 1; root.add(vortex);
  const rims = [];
  for (let i = 0; i < 3; i++) {
    const rim = new T.Mesh(new T.TorusGeometry(1, i ? 0.007 : 0.018, 6, 112), new T.MeshBasicMaterial({ color: i === 0 ? '#ff2515' : '#e73153', transparent: true, opacity: i === 0 ? 0.92 : 0.32, depthWrite: false, fog: false, blending: T.AdditiveBlending, toneMapped: false }));
    rim.name = `uneven-red-portal-rim-${i}`; rim.position.z = 0.32 + i * 0.035; root.add(rim); rims.push(rim);
  }
  const spill = new T.SpotLight('#ff1008', 0, 30, 1.15, 0.85, 1.5);
  spill.position.set(0, 7, 1.2); spill.target.position.set(0, 0.05, 7.5); spill.userData.dramaRig = true;
  spill.name = 'portal-red-spill-on-yard'; root.add(spill, spill.target);
  return { root, vortex, uniforms, rims, spill };
}

export function posePortalLight(effect, sample) {
  const opening = sample.opening, w = sample.portalWidth, h = sample.portalHeight;
  effect.root.visible = opening > 0.002;
  effect.uniforms.uTime.value = sample.t; effect.uniforms.uOpen.value = Math.min(1, opening * 3);
  effect.vortex.position.y = h / 2; effect.vortex.scale.set(w * 1.02, h * 1.02, 1);
  effect.rims.forEach((rim, i) => {
    const pulse = 1 + Math.sin(sample.t * 1.3 + i * 2.2) * 0.009;
    rim.position.y = h / 2; rim.scale.set((w / 2 + i * 0.035) * pulse, (h / 2 + i * 0.04) * pulse, 1);
    rim.material.opacity = (i === 0 ? 0.94 : 0.25) * Math.min(1, opening * 4);
  });
  effect.spill.intensity = 85 * opening;
}

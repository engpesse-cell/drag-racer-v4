window.Post = (function () {
  var comp = null, bloom = null, grade = null, desligado = false;
  var VIN = {
    uniforms: { tDiffuse: { value: null }, forca: { value: 0.38 }, contraste: { value: 1.02 }, sat: { value: 1.05 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: [
      "uniform sampler2D tDiffuse; uniform float forca; uniform float contraste; uniform float sat;",
      "varying vec2 vUv;",
      "void main(){",
      "  vec4 c = texture2D(tDiffuse, vUv);",
      "  float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));",
      "  c.rgb = mix(vec3(l), c.rgb, sat);",
      "  c.rgb = (c.rgb - 0.5) * contraste + 0.5;",
      "  float d = distance(vUv, vec2(0.5));",
      "  c.rgb *= 1.0 - smoothstep(0.32, 0.95, d) * forca;",
      "  gl_FragColor = vec4(c.rgb, c.a);",
      "}"
    ].join("\n")
  };

  function liga(renderer, scene, camera) {
    if (comp) return true;
    if (!window.THREE || !THREE.EffectComposer || !THREE.UnrealBloomPass) return false;
    try {
      comp = new THREE.EffectComposer(renderer);
      // EXPOSICAO (21/11): 1.12 estourava o piso do deserto (lia como concreto branco).
      try { renderer.toneMappingExposure = 0.95; } catch (e) {}
      comp.addPass(new THREE.RenderPass(scene, camera));
      bloom = new THREE.UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.12, 0.45, 0.98);
      comp.addPass(bloom);
      grade = new THREE.ShaderPass(VIN);
      comp.addPass(grade);
      comp.setSize(window.innerWidth, window.innerHeight);
      addEventListener('resize', function () { if (comp) comp.setSize(window.innerWidth, window.innerHeight); });
      return true;
    } catch (e) {
      window.__postErro = String(e && e.message || e);
      comp = null;
      return false;
    }
  }

  function desenha(renderer, scene, camera) {
    if (desligado) { renderer.render(scene, camera); return; }
    if (!comp && !liga(renderer, scene, camera)) { renderer.render(scene, camera); return; }
    comp.render();
  }

  return {
    desenha: desenha,
    // tecla L no jogo liga/desliga na hora, para o dono comparar sem recarregar
    alterna: function () { desligado = !desligado; return !desligado; },
    desligado: function () { return desligado; },
    ajustes: function () {
      return bloom ? { forca: bloom.strength, raio: bloom.radius, corte: bloom.threshold,
        vinheta: 0.45, contraste: 1.06, sat: 1.12 } : null;
    },
    ligado: function () { return !!comp; },
    bloom: function (s, r, t) { if (bloom) { bloom.strength = s; bloom.radius = r; bloom.threshold = t; } },
    forca: function (v) { if (grade) grade.uniforms.forca.value = v; }
  };
})();

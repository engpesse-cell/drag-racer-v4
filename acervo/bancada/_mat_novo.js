  // ================================================================ MATERIAIS DO CARRO
  // DEFEITO QUE ISTO CONSERTA (dono, 14/11: "banco transparente sem ser modo raio-x,
  // ai ativa o raio-x a carroceria fica transparente e o banco solido... ta todo
  // bugado a interna"). Duas causas medidas no ferrari.glb:
  //  1) todo material vindo do glTF era RECRIADO branco (a cor do arquivo era
  //     jogada fora), entao carpete, carbono e cromado apareciam como manchas
  //     brancas e a carroceria era, na verdade, um material branco repintado;
  //  2) material marcado transparent:true sem opacidade controlada entra na fila
  //     de transparencia (ordenada por distancia) e o interior se desenha um por
  //     cima do outro — e literalmente o "banco transparente".
  // REGRA NOVA: o material NASCE do glTF (cor, metal, rugosidade, mapa, normal).
  // O UNICO material transparente do carro e o vidro. O raio-x apaga SO o casco
  // (pintura) e o vidro; banco, painel, volante, carpete e carbono continuam
  // solidos — que e exatamente o que se quer ver no raio-x.
  var RE_INTERNO = /interior|carpet|carpete|leather|couro|seat|banco|steering|volante|dash|painel|console|cinto|belt/;
  var RE_LUZ     = /light|lamp|farol|lantern|\bleds?\b|pisca/;
  var RE_VIDRO   = /glass|window|vidro|windshield|windscreen|parabrisa/;
  var RE_PNEU    = /tyre|tire|pneu/;
  var RE_RODA    = /rim|wheel|alloy|jante|rotor|brake|caliper|disc|disco|hub|\baro\b/;
  var RE_CASCO   = /body|paint|exterior|carrosserie|shell|panel|door|hood|fender|quarter|bumper|roof|teto/;
  var RE_ESCONDE = /^(brakes?|rotor|disc|caliper|hub)$/;   // trocados pelas nossas rodas

  function papelDaPeca(nome) {
    if (RE_INTERNO.test(nome)) return 'interno';   // ganha de tudo: 'interior_light' nao e farol
    if (RE_LUZ.test(nome)) return 'luz';
    if (RE_VIDRO.test(nome)) return 'vidro';
    if (RE_PNEU.test(nome)) return 'pneu';
    if (RE_RODA.test(nome)) return 'roda';
    if (RE_CASCO.test(nome)) return 'casco';
    return 'interno';
  }

  function materialDoPapel(src, papel, nome, cache) {
    var chave = papel + '|' + (src.uuid || src.name || 'x');
    if (cache.has(chave)) return cache.get(chave);
    var map = src.map || null;
    if (map) { map.encoding = THREE.sRGBEncoding; map.anisotropy = 4; map.needsUpdate = true; }

    // ---- VIDRO: um material so para todos os vidros do carro
    if (papel === 'vidro') {
      var g = new THREE.MeshPhysicalMaterial({ color: 0x0a1016, metalness: 0.0, roughness: 0.20,
        clearcoat: 0.30, clearcoatRoughness: 0.18, envMapIntensity: 0.45,
        transparent: true, opacity: 0.30, depthWrite: false, side: THREE.DoubleSide,
        name: 'vidro' });
      cache.set(chave, g);
      GLB.glassMat = g; GLB.glassMats.push(g);
      return g;
    }

    // ---- BASE: o material do arquivo. Sem isto o carro sem textura (a Ferrari
    // nao tem nenhuma imagem) ficava branco em tudo que nao era carroceria.
    var cor = src.color ? src.color.clone() : new THREE.Color(0x2a2d31);
    var props = {
      color: cor, map: map,
      normalMap: src.normalMap || null,
      roughnessMap: src.roughnessMap || null,
      metalnessMap: src.metalnessMap || null,
      aoMap: src.aoMap || null,
      side: src.side !== undefined ? src.side : THREE.FrontSide,
      roughness: src.roughness != null ? src.roughness : 0.55,
      metalness: src.metalness != null ? src.metalness : 0.25,
      envMapIntensity: 0.8,
      name: src.name || ''
    };
    var m = new THREE.MeshStandardMaterial(props);
    m.transparent = false; m.opacity = 1; m.depthWrite = true;

    if (papel === 'casco') {
      // carroceria pintada: o verniz e o que faz o carro parecer caro
      m = new THREE.MeshPhysicalMaterial(props);
      m.clearcoat = 0.9; m.clearcoatRoughness = 0.10; m.metalness = 0.55;
      m.roughness = 0.28; m.envMapIntensity = 1.0;
      m.transparent = false; m.opacity = 1; m.depthWrite = true;
    } else if (papel === 'pneu') {
      m.color.setHex(0x0e1012); m.metalness = 0.04; m.roughness = 0.90; m.envMapIntensity = 0.30;
    } else if (papel === 'roda') {
      m.metalness = Math.max(m.metalness, 0.78); m.roughness = Math.min(m.roughness, 0.40);
      m.envMapIntensity = 0.9;
    } else if (papel === 'luz') {
      m.emissive = (m.color || cor).clone();
      m.emissiveIntensity = 1.15; m.metalness = 0.30; m.roughness = 0.18;
    } else {
      // interno/trim: brilho contido, sem estourar branco no reflexo do estudio
      m.metalness = Math.min(m.metalness, 0.35);
      m.roughness = Math.max(m.roughness, 0.50);
      m.envMapIntensity = 0.35;
      // CORRECAO DE PLACEHOLDER: o export do modelo perdeu as texturas e deixou
      // carpet e carbono no branco 0.8. Carpet e carbono de 458 sao escuros.
      if (/carbon/.test(nome)) { m.color.setHex(0x171a1e); m.metalness = 0.45; m.roughness = 0.34; }
      else if (/carpet|carpete|floor/.test(nome)) { m.color.setHex(0x0d0f11); m.metalness = 0.05; m.roughness = 0.95; }
      else if (/chrome/.test(nome)) { m.metalness = 0.95; m.roughness = 0.16; m.envMapIntensity = 1.0; }
    }
    if (src.aoMap) m.aoMapIntensity = 1;
    cache.set(chave, m);
    return m;
  }

  // A COR DO CARRO VEM DO CATALOGO — mas so no CASCO. (Antes a regra pintava
  // qualquer material claro, e o cromado do 458 virava vermelho.)
  function pinturaDoCarro() {
    var c = st.car && st.car.paint;
    return (c != null) ? c : 0x3a4249;
  }

  function upgradeCarMaterials(root) {
    var cache = new Map();
    GLB.shellMats = []; GLB.glassMats = []; GLB.interiorMats = [];
    GLB.bodyMats = GLB.shellMats; GLB.cabinMats = GLB.glassMats;   // compatibilidade
    GLB.glassMat = null; GLB.windBox = null;
    var maiorMesh = null, maiorTri = -1;

    root.traverse(function (o) {
      if (!o.isMesh) return;
      o.castShadow = !isMobile; o.receiveShadow = !isMobile;
      var g = o.geometry;
      var tri = g ? (g.index ? g.index.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0)) : 0;
      var ehArr = Array.isArray(o.material);
      var srcs = ehArr ? o.material : [o.material];
      var out = [], papelPrincipal = null;

      for (var i = 0; i < srcs.length; i++) {
        var src = srcs[i] || {};
        var nome = ((src.name || '') + ' ' + (o.name || '')).toLowerCase();
        var papel = papelDaPeca(nome);
        var m = materialDoPapel(src, papel, nome, cache);
        out.push(m);
        if (i === 0) papelPrincipal = papel;
        if (papel === 'casco') { if (GLB.shellMats.indexOf(m) < 0) GLB.shellMats.push(m); }
        else if (papel !== 'vidro') { if (GLB.interiorMats.indexOf(m) < 0) GLB.interiorMats.push(m); }
      }
      o.material = ehArr ? out : out[0];

      // disco/pinca do modelo: trocados pelas nossas rodas
      if (RE_ESCONDE.test((o.name || '').toLowerCase())) o.visible = false;

      // vidro: guarda a janela mais a frente do carro (fallback do POV antigo)
      if (papelPrincipal === 'vidro') {
        var gb = new THREE.Box3().setFromObject(o);
        if (isFinite(gb.min.x)) {
          var gc = gb.getCenter(new THREE.Vector3());
          if (!GLB.windBox || gc.x > GLB.windBox.x) GLB.windBox = { x: gc.x, y: gc.y, z: gc.z };
        }
      }
      // a maior malha do carro e a carroceria (nao existe carro sem pele de fora):
      // serve de reserva para modelo cujo material nao tem nome reconhecivel
      if (papelPrincipal !== 'vidro' && papelPrincipal !== 'pneu' && tri > maiorTri) {
        maiorTri = tri; maiorMesh = o;
      }
    });

    if (!GLB.shellMats.length && maiorMesh && maiorMesh.material) {
      var mats = Array.isArray(maiorMesh.material) ? maiorMesh.material : [maiorMesh.material];
      mats.forEach(function (m) {
        if (!m || !m.color) return;
        if ('clearcoat' in m) { m.clearcoat = 0.9; m.clearcoatRoughness = 0.10; }
        m.metalness = 0.55; m.roughness = 0.28;
        GLB.shellMats.push(m);
      });
      console.log('[3d] carroceria por volume: ' + (maiorMesh.name || '?'));
    }
    // pintura do catalogo no casco (e SO nele)
    var alvo = pinturaDoCarro();
    GLB.shellMats.forEach(function (m) { if (m.color) { m.color.setHex(alvo); m.needsUpdate = true; } });
    console.log('[3d] materiais: ' + GLB.shellMats.length + ' casco / ' +
      GLB.glassMats.length + ' vidro / ' + GLB.interiorMats.length + ' interno');

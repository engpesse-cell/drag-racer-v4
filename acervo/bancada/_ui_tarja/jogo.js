// jogo.js — a arrancada: estado, regra da corrida, laco, direcao de camera e HUD.
//
// Formato (herdado do Drag Racer V3, que o dono apontou como referencia):
//   garagem -> largada com arvore -> corrida em camera lateral -> resultado
// O 3D e' de verdade (pista, dois carros, publico, torres), mas a camera de jogo e'
// lateral de lente longa: e' ela que da' a leitura do jogo 2D com profundidade real.
//
// Controles (identicos em espirito ao V3): ESPACO = acelerador, ↑/↓ = marcha,
// N = nitro, C = camera, R = recomecar, G = garagem.

window.JOGO = { carro: { x: 0 }, rival: { x: 0 }, pronto: false };

(function () {
  var T = THREE;
  var scene, renderer, camera, luzDir, sombraJog, sombraAdv;
  var carroJog = null, carroAdv = null, modeloJog = null, modeloAdv = null;
  var fis = null, fisAdv = null;
  var CATALOGO = [], porId = {};
  var estado = 'carregando';
  var DISTANCIAS = [201, 402, 804];
  var dist = 402;
  var relogio = 0, tEstado = 0, tVerde = null, tFim = null;
  var dirAuto = true, planoFixado = null, tDir = 0, cortes = {};
  var pedal = 0, pedalAlvo = 0, teclasGas = 0;
  var arv = { fase: 'apagada', t: 0 };
  var resultado = null;
  var ultimoErro = '';
  var acc = 0, ULT_MS = 0, FPS = { n: 0, t: 0, v: 0 };
  var carroAtualId = null;
  var modeloDeId = null;      // de qual carro e' o 3D que esta em cena
  var CARROS = [], PREMIOS = {}, PRECO_MAX = 1, pagoNestaCorrida = null;

  // ---------------------------------------------------------------- modelos
  // MEDIDO (16/11): a carroceria de cada carro NAO mora mais no codigo — mora em
  // carros.json, junto com caixa, corte, peso e cor. Antes existiam dois mapas
  // paralelos (MODELO/TINTA) e o ej25 e o ej22b caíam no mesmo corpo verde: o bug
  // que o dono viu. Agora carro X = linha X de carros.json.
  var cacheTinta = {};

  // ---------------------------------------------------------------- save
  // Persistencia local: carteira, carro escolhido, carros comprados e recorde.
  // Chave versionada (v2). Se o formato mudar, o antigo e' ignorado, nunca lido torto.
  var CHAVE_SAVE = 'arrancada.save.v2';
  var save = { v: 2, cr: 0, carro: null, tem: [], vitorias: 0, corridas: 0, recorde: {}, ts: 0 };

  function carregaSave() {
    var lido = null;
    try { lido = JSON.parse(localStorage.getItem(CHAVE_SAVE) || 'null'); } catch (e) { lido = null; }
    if (lido && lido.v === 2) {
      save.cr = Math.max(0, Math.round(+lido.cr || 0));
      save.carro = lido.carro || null;
      save.tem = Array.isArray(lido.tem) ? lido.tem.slice() : [];
      save.vitorias = Math.max(0, +lido.vitorias || 0);
      save.corridas = Math.max(0, +lido.corridas || 0);
      save.recorde = (lido.recorde && typeof lido.recorde === 'object') ? lido.recorde : {};
      save.ts = +lido.ts || 0;
    }
    var gratis = CARROS.filter(function (c) { return !c.preco; }).map(function (c) { return c.id; });
    gratis.forEach(function (id) { if (save.tem.indexOf(id) < 0) save.tem.push(id); });
    if (!save.tem.length) save.tem = gratis.slice();
    if (save.carro && save.tem.indexOf(save.carro) < 0) save.carro = null;
    if (!save.carro) save.carro = save.tem[0] || null;
    gravaSave();
  }

  function gravaSave() {
    save.ts = Date.now();
    try { localStorage.setItem(CHAVE_SAVE, JSON.stringify(save)); } catch (e) { /* modo privado */ }
    if (window.__logSave) window.__logSave.push([save.ts, save.cr, save.carro]);
  }

  function temCarro(id) { return save.tem.indexOf(id) >= 0; }

  function compra(id) {
    var c = porId[id];
    if (!c || temCarro(id)) return false;
    if (save.cr < c.preco) return false;
    save.cr -= c.preco;
    save.tem.push(id);
    save.carro = id;
    gravaSave();
    return true;
  }

  function premioCorrida(carro, venceu, dif) {
    var p = PREMIOS[String(dist)] || PREMIOS['402'] || { vitoria: 1000, derrota: 200, bonusMargem: 400 };
    var base = venceu ? p.vitoria : p.derrota;
    var fator = 1 + 2 * (carro ? carro.preco : 0) / PRECO_MAX;
    var bonus = venceu ? Math.round((p.bonusMargem || 0) * Math.min(1, Math.max(0, dif || 0))) : 0;
    return Math.round(base * fator) + bonus;
  }

  // ---------------------------------------------------------------- boot
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, pai, txt) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (txt !== undefined) d.textContent = txt;
    (pai || document.body).appendChild(d);
    return d;
  }

  async function inicia() {
    var curvas, motores, dados;
    try {
      curvas = await (await fetch('curvas.json?v=' + Date.now())).json();
      motores = await (await fetch('engines.json?v=' + Date.now())).json();
      dados = await (await fetch('carros.json?v=' + Date.now())).json();
    } catch (e) { falhaFatal('nao consegui ler curvas.json/engines.json/carros.json: ' + e); return; }

    // carros.json = a identidade do carro (quem e' quem). engines.json = como o motor
    // e' carregado no som. curvas.json = a curva medida. O catalogo nasce do PRIMEIRO.
    CARROS = (dados.carros || []).slice().sort(function (a, b) { return (a.ordem || 99) - (b.ordem || 99); });
    PREMIOS = dados.premios || {};
    if (!CARROS.length) { falhaFatal('carros.json sem carros'); return; }

    var porMotor = {};
    motores.forEach(function (m) { porMotor[m.id] = m; });

    CARROS.forEach(function (car) {
      var c = curvas[car.motor];
      var m = porMotor[car.motor] || {};
      if (!c || !c.curva || !c.curva.length) return;      // sem curva medida nao entra
      var cc = car.carroceria || {};
      var item = {
        id: car.id, nome: car.nome || m.nome || c.nome, motor: car.motor,
        mr: m.mr, node: m.node,
        kg: car.kg || m.kg || 1300,
        preco: Math.max(0, car.preco || 0),
        ordem: car.ordem || 99,
        redline: car.corte || Math.round(c.redline || m.redline),
        marchas: (car.marchas && car.marchas.length >= 4) ? car.marchas.slice() : null,
        carroceria: {
          arquivo: cc.arquivo || 'sedan-sports',
          comprimento: cc.comprimento || 4.5,
          cor: cc.cor || '',
          chip: cc.chip || '',
          rotulo: cc.rotulo || 'carroceria do kit'
        },
        ficha: car.ficha || '',
        cyls: c.cyl || m.cyl || 4,
        curva: c.curva
      };
      var pk = Fisica.pico(item.curva), pw = Fisica.potPico(item.curva);
      item.tqNm = Math.round(pk.tq);
      item.tqRpm = pk.rpm;
      item.potHp = Math.round(pw.w / 745.7);
      item.potRpm = pw.rpm;
      item.potPorKg = item.potHp / item.kg;
      CATALOGO.push(item);
      porId[item.id] = item;
    });
    if (!CATALOGO.length) { falhaFatal('nenhum carro de carros.json tem curva medida'); return; }
    PRECO_MAX = Math.max(1, CATALOGO.reduce(function (a, c) { return Math.max(a, c.preco); }, 0));
    carregaSave();

    montaCena();
    if (window.SFX) { SFX.ligaUI(); }
    HUD.monta(document.body);
    pintaGaragem();
    estado = 'garagem';
    $('garagem').classList.add('on');
    $('carregando').classList.add('some');
    window.__jogo = api();
    loop(performance.now());
  }

  function falhaFatal(msg) {
    ultimoErro = msg;
    var b = $('carregando');
    if (b) { b.classList.remove('some'); b.innerHTML = '<div class="boot-err">' + msg + '</div>'; }
  }

  // ---------------------------------------------------------------- cena
  function montaCena() {
    var cv = $('pista3d');
    renderer = new T.WebGLRenderer({ canvas: cv, antialias: !/Mobi/i.test(navigator.userAgent), powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (T.sRGBEncoding !== undefined) renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;

    scene = new T.Scene();
    camera = new T.PerspectiveCamera(24, window.innerWidth / window.innerHeight, 0.08, 900);

    // luz: noite de pista — luar frio, luz quente dos refletores
    scene.add(new T.HemisphereLight(0x9fb4c8, 0x14100c, 0.42));
    luzDir = new T.DirectionalLight(0xdfe8f2, 0.95);
    luzDir.position.set(-16, 22, 14);
    luzDir.castShadow = true;
    luzDir.shadow.mapSize.set(2048, 2048);
    var c0 = luzDir.shadow.camera;
    c0.left = -22; c0.right = 22; c0.top = 16; c0.bottom = -16; c0.near = 1; c0.far = 90;
    scene.add(luzDir);
    var quente = new T.DirectionalLight(0xffbf7a, 0.5);
    quente.position.set(20, 10, -8); scene.add(quente);

    Pista.monta(scene);

    addEventListener('resize', function () {
      renderer.setSize(window.innerWidth, window.innerHeight);
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
    });
  }

  // ---------------------------------------------------------------- caixa
  // A fisica escolhe a caixa so pela FAIXA DE GIRO (4/5/6 marchas iguais para todos os
  // motores da mesma faixa). Aqui entra a caixa do CARRO, de carros.json.
  //
  // O diferencial e' derivado, nao chutado: mantenho a relacao total da 1a marcha
  // (final x 1a) igual a que a fisica dimensionou pela tracao — a largada continua
  // aderente — e o escalonamento passa a ser o do carro. MEDIDO na bancada
  // (bancada/sist_caixas.js): o ET muda menos de 0,1 s; o que muda de verdade e' o
  // ponto de troca e a velocidade em cada marcha (identidade, nao milagre).
  function aplicaCaixa(fis, carro) {
    if (!fis || !carro || !carro.marchas) return;
    var cfg = fis.cfg, base = cfg.marchas.slice(), m = carro.marchas.slice();
    if (!base.length) return;
    cfg.marchas = m;
    cfg.final = Math.max(2.2, Math.min(9.0, cfg.final * (base[0] / m[0])));
    var tr = [], g, rpm, a, b, melhor;
    for (g = 0; g < m.length - 1; g++) {
      melhor = cfg.redline * 0.95;
      for (rpm = cfg.redline * 0.55; rpm <= cfg.redline; rpm += 100) {
        a = Fisica.interp(cfg.curva, rpm) * m[g];
        b = Fisica.interp(cfg.curva, rpm * m[g + 1] / m[g]) * m[g + 1];
        if (b >= a) { melhor = rpm; break; }
      }
      tr.push(Math.min(cfg.redline * 0.97, Math.max(cfg.redline * 0.6, melhor)));
    }
    tr.push(cfg.redline * 0.97);
    cfg.trocaEm = tr;
  }

  // ---------------------------------------------------------------- garagem
  function fmt(n) { return Math.round(n).toLocaleString('pt-BR'); }
  var avisoGaragem = '';        // sobrevive ao repintar da garagem (o no' antigo e' descartado)

  function pintaGaragem() {
    var box = $('garagem');
    if (!box) return;
    box.innerHTML = '';
    var h = el('div', 'gar-topo', box);
    el('h1', '', h, 'ARRANCADA');
    el('p', 'gar-sub', h, 'Escolha o carro. O tempo é medido; o som é o motor calculando cada explosão.');
    var filtro = el('div', 'gar-filtro', h);
    el('span', 'gar-chip on', filtro, fmt(save.cr) + ' Cr');
    el('span', 'gar-chip', filtro, save.vitorias + (save.vitorias === 1 ? ' VITÓRIA' : ' VITÓRIAS'));
    el('button', 'gar-dist', filtro, 'DISTÂNCIA: ' + dist + ' m').onclick = function () {
      dist = DISTANCIAS[(DISTANCIAS.indexOf(dist) + 1) % DISTANCIAS.length];
      this.textContent = 'DISTÂNCIA: ' + dist + ' m';
      gravaSave();
    };
    var aviso = el('div', '', box, avisoGaragem);
    aviso.id = 'gar-aviso';
    aviso.style.cssText = 'max-width:var(--larg-palco);margin:0 auto 12px;font-size:12px;letter-spacing:.04em;' +
      'color:var(--ambar);min-height:14px';
    avisoGaragem = '';

    var grade = el('div', 'gar-grade', box);
    CATALOGO.forEach(function (c) {
      var tem = temCarro(c.id);
      var sel = save.carro === c.id;
      var pode = tem || save.cr >= c.preco;
      var card = el('button', 'gar-card', grade);
      if (!tem) card.style.opacity = pode ? '0.88' : '0.55';
      if (sel) card.style.borderColor = 'rgba(232,228,218,.72)';
      if (sel) card.style.background = 'var(--tinta3)';
      card.innerHTML =
        '<div class="gc-hd"><span class="gc-badge">' + (c.cyls + 'CIL') + '</span>' +
        '<span class="gc-nome">' + c.nome + '</span>' +
        '<span style="margin-left:auto;width:14px;height:14px;border-radius:3px;flex:0 0 auto;' +
        'border:1px solid rgba(232,228,218,.35);background:' + (c.carroceria.chip || c.carroceria.cor ? '#' + (c.carroceria.chip || c.carroceria.cor) : 'var(--tinta3)') + '"></span></div>' +
        '<div class="gc-num">' +
        '<div><b>' + c.potHp + '</b><span>hp</span></div>' +
        '<div><b>' + c.tqNm + '</b><span>Nm</span></div>' +
        '<div><b>' + c.redline + '</b><span>corte</span></div>' +
        '<div><b>' + Math.round(c.kg) + '</b><span>kg</span></div>' +
        '</div>' +
        '<div class="gc-ft">' + c.potPorKg.toFixed(2) + ' hp/kg · ' + c.carroceria.rotulo +
        ' · ' + (c.marchas ? c.marchas.length : '?') + 'M</div>' +
        '<div class="gc-ft" style="margin-top:8px;color:' + (tem ? 'var(--verde)' : 'var(--ambar)') + '">' +
        (tem ? (sel ? 'SELECIONADO' : 'seu carro · clique para correr')
             : ('COMPRAR · ' + fmt(c.preco) + ' Cr' + (pode ? '' : ' (faltam ' + fmt(c.preco - save.cr) + ')'))) +
        '</div>';
      card.onclick = function () {
        if (temCarro(c.id)) { save.carro = c.id; gravaSave(); prepara(c.id); return; }
        if (save.cr >= c.preco) {
          if (compra(c.id)) { avisoGaragem = c.nome + ' na garagem. Boa arrancada.'; pintaGaragem(); }
          return;
        }
        aviso.textContent = 'Faltam ' + fmt(c.preco - save.cr) + ' Cr para o ' + c.nome +
          '. Vença corridas para juntar.';
      };
    });
  }

  // ---------------------------------------------------------------- rival
  function escolheRival(alvo) {
    var lista = CATALOGO.filter(function (c) { return c.id !== alvo.id; });
    var melhor = null, melhorD = 1e9;
    lista.forEach(function (c) {
      var d = Math.abs(c.potPorKg - alvo.potPorKg) / Math.max(0.01, alvo.potPorKg);
      if (d < melhorD) { melhorD = d; melhor = c; }
    });
    return melhor || lista[0];
  }

  // ---------------------------------------------------------------- corrida
  function prepara(id) {
    var c = porId[id];
    if (!c) return;
    if (!temCarro(id)) { pintaGaragem(); return; }      // carro trancado nao corre
    carroAtualId = id;
    save.carro = id; gravaSave();                       // carro escolhido persiste
    pagoNestaCorrida = null;
    var r = escolheRival(c);
    $('garagem').classList.remove('on');
    $('hud').classList.add('on');

    fis = Fisica.cria({
      curva: c.curva, redline: c.redline, massa: c.kg, cilindros: c.cyls,
      mu: 1.20, nitroHp: Math.round(c.potHp * 0.28), nitroKg: 2.4, nome: c.nome
    });
    fisAdv = Fisica.cria({
      curva: r.curva, redline: r.redline, massa: r.kg, cilindros: r.cyls,
      mu: 1.20, nitroHp: Math.round(r.potHp * 0.28), nitroKg: 2.4, nome: r.nome
    });
    aplicaCaixa(fis, c);
    aplicaCaixa(fisAdv, r);
    fis.reinicia(); fisAdv.reinicia();
    fimDeCorrida = false; resultado = null;
    HUD.resultado(null);
    HUD.mensagem('', '', 0);

    carregaCarros(c, r);
    arv = { fase: 'pre', t: 0, nAmbar: 0 }; tVerde = null; window.__logArv = [];
    estado = 'largada'; tEstado = 0;
    pedal = 0; pedalAlvo = 0; teclasGas = 0;
    dirAuto = true; planoFixado = null; cortes = {};
    Cameras.usa('lado', true);

    // som: o motor que esta correndo (do .mr real). Se falhar, a tela mostra o MOTIVO
    // (o resolve antigo perdia o segundo argumento e sobrava "?").
    Som.carrega(c.mr, c.node, c.redline).then(function (r) {
      if (!r || r.ok) return;
      falhou('som:carrega', new Error(r.erro || 'motivo não informado'));
      HUD.mensagem('som indisponível: ' + (r.erro || 'motivo não informado'), 'aviso', 4000);
    });
  }

  var fimDeCorrida = false;

  var cacheModelo = {};
  function urlCarroceria(arquivo) {
    return (arquivo.charAt(0) === '/') ? arquivo : ('/models/' + arquivo + '.glb');
  }

  function carregaCarros(c, r) {
    var cn = c.carroceria, rn = r.carroceria;
    if (carroJog) { scene.remove(carroJog.grupo); carroJog = null; }
    if (carroAdv) { scene.remove(carroAdv.grupo); carroAdv = null; }

    carroJog = Pista.montaCarro(scene, urlCarroceria(cn.arquivo), {
      comprimento: cn.comprimento,
      ao: function (info) { pintaCarro(info, cn.cor); }
    });
    carroAdv = Pista.montaCarro(scene, urlCarroceria(rn.arquivo), {
      comprimento: rn.comprimento,
      ao: function (info) { pintaCarro(info, rn.cor); }
    });
    if (!sombraJog) sombraJog = Pista.sombra(scene, 2.6);
    if (!sombraAdv) sombraAdv = Pista.sombra(scene, 2.6);
    modeloDeId = c.id;
  }

  // ---------------------------------------------------------------- tinta
  // MEDIDO (16/11): o kit Kenney usa UM material ("colormap") para as 5 malhas do carro
  // (carroceria + 4 rodas). Pintar `material.color` pintava as rodas junto e quase nao
  // mudava o tom (a celula da paleta ja e' saturada): todo carro saía verde. E nao da'
  // para fixar "a celula verde" nem ler a celula pelo UV — cada carroceria do kit aponta
  // para uma celula diferente e o loader do three ignora o KHR_texture_transform
  // (ele avisa no console). MEDIDO em bancada/sist_tinta.js.
  //
  // Correcao: a carroceria ganha MATERIAL PROPRIO (clone) com uma copia da colormap onde
  // toda superficie PINTADA (pixel saturado) vira a cor do carro, preservando o brilho de
  // cada pixel. Vidro (quase branco), pneu/carpete (quase preto) e cromado (quase cinza)
  // ficam intactos — o filtro e' por pixel, nao por coordenada.
  var pxCache = [];
  var SAT_MIN = 0.25, VAL_MIN = 0.10;

  function pixelsDe(img) {
    for (var k = 0; k < pxCache.length; k++) if (pxCache[k].img === img) return pxCache[k];
    var w = img.width || img.videoWidth, h = img.height || img.videoHeight;
    if (!w || !h) return null;
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var g = cv.getContext('2d'); g.drawImage(img, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h);
    var o = { img: img, w: w, h: h, px: d.data, cv: cv, ctx: g, dados: d };
    pxCache.push(o);
    return o;
  }

  function texturaTinta(map, hex) {
    if (!map || !map.image) return null;
    if (cacheTinta[hex] !== undefined) return cacheTinta[hex];
    var mapa = pixelsDe(map.image);
    if (!mapa) return (cacheTinta[hex] = null);

    var R = (hex >> 16) & 255, G = (hex >> 8) & 255, B = hex & 255;
    var px0 = mapa.px, i, r, gg, b, mx, mn, lum, soma = 0, n = 0;

    // 1) brilho medio das superficies pintadas = referencia do degrade
    for (i = 0; i < px0.length; i += 4) {
      r = px0[i]; gg = px0[i + 1]; b = px0[i + 2];
      mx = Math.max(r, gg, b); mn = Math.min(r, gg, b);
      if (mx < 255 * VAL_MIN) continue;
      if (mx <= 0 || (mx - mn) / mx < SAT_MIN) continue;
      soma += 0.299 * r + 0.587 * gg + 0.114 * b; n++;
    }
    var lumRef = n ? soma / n : 0;

    var cv = document.createElement('canvas'); cv.width = mapa.w; cv.height = mapa.h;
    var g = cv.getContext('2d');
    g.putImageData(mapa.dados, 0, 0);
    var d = g.getImageData(0, 0, mapa.w, mapa.h), px = d.data;

    // 2) repinta as superficies pintadas com a cor do carro, mantendo claro/escuro
    for (i = 0; i < px.length; i += 4) {
      r = px[i]; gg = px[i + 1]; b = px[i + 2];
      mx = Math.max(r, gg, b); mn = Math.min(r, gg, b);
      if (mx < 255 * VAL_MIN) continue;
      if (mx <= 0 || (mx - mn) / mx < SAT_MIN) continue;
      lum = 0.299 * r + 0.587 * gg + 0.114 * b;
      var k = lumRef > 1 ? lum / lumRef : 1;
      px[i]     = Math.max(0, Math.min(255, Math.round(R * k)));
      px[i + 1] = Math.max(0, Math.min(255, Math.round(G * k)));
      px[i + 2] = Math.max(0, Math.min(255, Math.round(B * k)));
    }
    g.putImageData(d, 0, 0);

    var t = new T.CanvasTexture(cv);
    t.flipY = map.flipY;
    t.wrapS = map.wrapS; t.wrapT = map.wrapT;
    if (map.colorSpace) t.colorSpace = map.colorSpace;
    else if (map.encoding !== undefined) t.encoding = map.encoding;
    t.anisotropy = 4;
    t.needsUpdate = true;
    cacheTinta[hex] = t;
    return t;
  }

  function pintaCarro(info, cor) {
    var hex = cor ? parseInt(cor, 16) : 0;
    if (!hex || isNaN(hex)) return;     // modelo com pintura propria (GLTF real): nao tinge
    info.grupo.traverse(function (n) {
      if (!n.isMesh || !n.material) return;
      if (!/body|spoiler/i.test(n.name)) return;      // roda/vidro/farol ficam como estao
      var mats = Array.isArray(n.material) ? n.material : [n.material];
      var novos = mats.map(function (m) {
        var novo = m.clone();                          // material PROPRIO desta malha
        var tex = texturaTinta(m.map, hex);
        if (tex) { novo.map = tex; novo.color.setHex(0xffffff); }
        else novo.color.setHex(hex);
        novo.needsUpdate = true;
        return novo;
      });
      n.material = Array.isArray(n.material) ? novos : novos[0];
    });
  }

  // ---------------------------------------------------------------- entrada
  function tecla(e, baixo) {
    var k = e.key;
    if (k === ' ' || k === 'Spacebar') {
      e.preventDefault();
      teclasGas = baixo ? 1 : 0;
      if (baixo) ligaSomUmaVez();
      return;
    }
    if (!baixo) return;
    if (k === 'ArrowUp') { shift(1); e.preventDefault(); }
    else if (k === 'ArrowDown') { shift(-1); e.preventDefault(); }
    else if (k === 'n' || k === 'N') { nitro = !nitro; }
    else if (k === 'c' || k === 'C') {
      var nomes = Cameras.nomes();
      var i = nomes.indexOf(Cameras.atual);
      planoFixado = nomes[(i + 1) % nomes.length];
      dirAuto = false;
      Cameras.usa(planoFixado);
      if (window.SFX) SFX.toca('camera');
      HUD.mensagem('câmera: ' + planoFixado, 'info', 1200);
    }
    else if (k === 'r' || k === 'R') { if (carroAtualId) prepara(carroAtualId); }
    else if (k === 'e' || k === 'E') {
      if (estado === 'exposicao') fechaExposicao();
      else abreExposicao();
    }
    else if (k === 'g' || k === 'G') { vaiGaragem(); }
  }

  var nitro = false, nitroAnt = false;

  function shift(d) {
    if (!fis || estado !== 'corrida') return;
    var alvo = fis.s.marcha + d;
    if (alvo < 1 || alvo > fis.cfg.marchas.length) return;
    pedidoMarcha = alvo;
  }
  var pedidoMarcha = null;

  var somLigado = false;
  function ligaSomUmaVez() {
    if (somLigado) return;
    somLigado = true;
    Som.ligaAudio().then(function (ok) {
      if (ok) return;
      var motivo = Som.falha || 'motivo não informado';
      falhou('som:ligaAudio', new Error(motivo));
      HUD.mensagem('som indisponível: ' + motivo, 'aviso', 4000);
    });
  }

  // ---- EXPOSIÇÃO: o carro escolhido vai para o palco ganhar crédito
  function abreExposicao(idPedido) {
    if (estado === 'corrida' || estado === 'largada') return false;
    var id = idPedido || carroAtualId || save.carro || (CATALOGO[0] && CATALOGO[0].id);
    if (!id || !porId[id]) return false;
    // o palco tem de mostrar o carro PEDIDO: se o 3D em cena e' de outro carro, recarrega
    if (!carroJog || !carroJog.pronto || modeloDeId !== id) {
      var c = porId[id], r = escolheRival(c);
      carregaCarros(c, r);
    }
    carroAtualId = id;
    save.carro = id; gravaSave();
    // carteira de entrada: 250 Cr para poder pagar uma seção de verdade
    var car = Exposicao.carteira();
    if (!car.cr && !car.expo) Exposicao.saldo = 250;

    estado = 'exposicao';
    $('garagem').classList.remove('on');
    $('hud').classList.remove('on');
    HUD.resultado(null);
    Exposicao.abre(scene);
    return true;
  }

  function fechaExposicao() {
    if (estado !== 'exposicao') return;
    Exposicao.fecha(true);
    if (carroAdv) carroAdv.grupo.visible = true;
    if (sombraAdv) sombraAdv.visible = true;
    estado = 'garagem';
    $('garagem').classList.add('on');
    pintaGaragem();
  }

  function vaiGaragem() {
    estado = 'garagem';
    pintaGaragem();                 // carteira e vitorias atualizadas na volta
    $('garagem').classList.add('on');
    $('hud').classList.remove('on');
    HUD.resultado(null);
  }

  // ---------------------------------------------------------------- direcao
  // Corta nos momentos que importam. Nao e' aleatorio: largada, patinacao, troca
  // de marcha e chegada. Assim o take cinematografico e' narrativa, nao enfeite.
  function direcao(dt) {
    if (!dirAuto || !fis) return;
    tDir += dt;
    var s = fis.s;
    if (!cortes.largada && estado === 'corrida' && s.t > 0.15) {
      cortes.largada = 1;
      Cameras.usa('ladoBaixo'); Cameras.sacode(1.0);
      setTimeout(function () { if (dirAuto) Cameras.usa('lado'); }, 1100);
    }
    if (!cortes.patinou && s.patinando && s.v > 2 && s.v < 22) {
      cortes.patinou = 1;
      Cameras.usa('rodas');
      setTimeout(function () { if (dirAuto) Cameras.usa('lado'); }, 1700);
    }
    if (!cortes.troca && s.marcha >= 3 && s.emTroca <= 0) {
      cortes.troca = 1;
      Cameras.usa('rasante');
      Cameras.sacode(0.35);
      setTimeout(function () { if (dirAuto) Cameras.usa('lado'); }, 2600);
    }
    if (!cortes.troca2 && s.marcha >= 5) {
      cortes.troca2 = 1;
      Cameras.usa('paralela');
      setTimeout(function () { if (dirAuto) Cameras.usa('lado'); }, 2200);
    }
    if (!cortes.chegada && s.x > dist - 55) {
      cortes.chegada = 1;
      Cameras.usa('chegada');
    }
    if (fimDeCorrida && !cortes.fim) {
      cortes.fim = 1;
      setTimeout(function () { if (dirAuto) Cameras.usa('paralela'); }, 900);
    }
  }

  // ---------------------------------------------------------------- fisica + cena
  var PASSO = 0.002;      // 2 ms: o modelo de pneu precisa de passo pequeno
  function simula(dt) {
    if (!fis) return;
    // pedal com tempo de resposta (nao e' interruptor)
    pedalAlvo = teclasGas ? 1 : 0;
    var taxa = teclasGas ? 1 / 0.12 : 1 / 0.22;
    pedal += Math.max(-taxa * dt, Math.min(taxa * dt, pedalAlvo - pedal));
    pedal = Math.max(0, Math.min(1, pedal));

    if (estado === 'largada') {
      // GUARDA CONTRA NaN: se arv.t virasse NaN, toda comparacao dava falso e a arvore
      // nunca abria — o jogo ficava preso em 'largada' para sempre. Agora o contador e'
      // sempre um numero valido, e a fase tem histerese propria.
      var dts = (dt > 0 && dt < 1) ? dt : 0.002;
      if (!(arv.t >= 0)) arv.t = 0;
      arv.t += dts;
      var faseAnt = arv.fase;
      if (arv.t > 0.9 && arv.fase === 'pre') { arv.fase = 'ambar'; arv.nAmbar = 0; SFX.toca('arvore'); }
      if (arv.t > 0.9) {
        var nA = Math.min(3, 1 + Math.floor((arv.t - 0.9) / 0.5));
        if (nA > (arv.nAmbar || 0)) { arv.nAmbar = nA; SFX.toca('arvore'); }
      }
      if (arv.t > 2.4 && arv.fase !== 'verde') { arv.fase = 'verde'; estado = 'corrida'; tVerde = 0; SFX.toca('verde'); }
      if (arv.fase !== faseAnt && window.__logArv) window.__logArv.push([arv.t, arv.fase]);
      HUD.arvore(arv.fase, arv.t - 0.9);
    } else if (estado === 'corrida') {
      tVerde += dt;
      if (tVerde > 2.0 && arv.fase !== 'apagada') { arv.fase = 'apagada'; Pista.arvoreEstado('apagada'); }
    } else {
      HUD.arvore('apagada');
    }

    var embreagem = (estado === 'largada') ? 0 : 'auto';   // largada: pe no fundo, motor solto
    var corrida = (estado === 'corrida' || estado === 'fim');

    // ---- jogador
    var ent = { pedal: corrida || estado === 'largada' ? pedal : 0, nitro: nitro && corrida, emb: embreagem };
    if (pedidoMarcha !== null && corrida) { ent.marchaAlvo = pedidoMarcha; pedidoMarcha = null; if (window.SFX) SFX.toca('marcha'); }
    if (nitro && !nitroAnt && corrida && window.SFX) SFX.toca('nitro');
    nitroAnt = nitro;
    var antes = { marcha: fis.s.marcha, patinando: fis.s.patinando };
    fis.passo(dt, ent);
    if (fis.s.marcha !== antes.marcha) Cameras.sacode(0.22);
    if (fis.s.patinando) Pista.soltaFumaca(fis.s.x - 1.4, Pista.P.ZJOG, Math.min(1, fis.s.slip * 2.2));

    // ---- adversario (piloto automatico: larga no verde, corta no ponto de troca)
    if (fisAdv) {
      if (estado === 'largada') {
        fisAdv.passo(dt, { pedal: 0.9, emb: 0 });
      } else if (estado === 'corrida' || estado === 'fim') {
        var sA = fisAdv.s;
        var marchaA = sA.marcha;
        // troca quando passa do ponto de troca da marcha atual
        if (sA.emTroca <= 0 && sA.rpm > fisAdv.cfg.trocaEm[sA.marcha - 1] && sA.marcha < fisAdv.cfg.marchas.length) {
          marchaA = sA.marcha + 1;
        }
        fisAdv.passo(dt, {
          pedal: tVerde > 0.16 ? 1 : 0, emb: tVerde > 0.16 ? 'auto' : 0,
          marchaAlvo: marchaA !== sA.marcha ? marchaA : null,
          nitro: sA.x > dist * 0.55 && sA.nitroKg > 0.4
        });
        if (sA.patinando) Pista.soltaFumaca(sA.x - 1.4, Pista.P.ZADV, Math.min(1, sA.slip * 2));
      }
    }

    // reacao: tempo do verde ate o carro sair de verdade
    if (estado === 'corrida' && reacao === null && fis.s.v > 0.6) reacao = tVerde;

    // chegada
    if (estado === 'corrida' && fis.s.x >= dist) {
      estado = 'fim';
      fimDeCorrida = true;
      tFim = tVerde;
      termina();
    }
    // o rival chegando depois nao muda nosso tempo, mas fecha a corrida
    if (estado === 'corrida' && fisAdv && fisAdv.s.x >= dist) { /* rival ja chegou */ }
  }

  var reacao = null;

  // paga uma vez por corrida. So entra dinheiro quando o resultado e' FINAL
  // (rival ja cruzou ou o tempo dele foi medido por extrapolacao).
  function fecharCorrida() {
    if (pagoNestaCorrida !== null || !resultado) return;
    var carro = porId[carroAtualId];
    if (!carro) return;
    var venceu = !!resultado.venceu;
    var premio = premioCorrida(carro, venceu, resultado.dif);
    save.cr += premio;
    save.corridas++;
    if (venceu) save.vitorias++;
    if (resultado.et > 0) {
      var chave = carro.id + '|' + dist;
      var rec = save.recorde[chave];
      if (rec === undefined || resultado.et < rec) save.recorde[chave] = +resultado.et.toFixed(3);
    }
    gravaSave();
    pagoNestaCorrida = premio;
    HUD.mensagem('+' + fmt(premio) + ' Cr · ' + fmt(save.cr) + ' Cr na carteira',
      venceu ? 'ganho' : 'aviso', 5000);
  }

  function termina() {
    var et = tVerde;
    var trap = fis.s.v * 3.6;
    var etAdv = fisAdv ? (fisAdv.s.x >= dist ? estimaET(fisAdv) : null) : null;
    var venceu = etAdv === null ? true : et <= etAdv;
    resultado = {
      et: et, trap: trap, reacao: reacao, etRival: etAdv,
      dif: etAdv === null ? 0 : (etAdv - et),
      venceu: venceu, empate: false
    };
    var meuId = carroAtualId, minhaDist = dist;
    // se o rival ainda nao chegou, espera 1,2 s para medir o tempo dele de verdade
    if (etAdv === null) {
      setTimeout(function () {
        if (!fisAdv || !resultado || carroAtualId !== meuId || dist !== minhaDist) return;
        var e2 = estimaET(fisAdv);
        resultado.etRival = e2;
        resultado.dif = e2 - resultado.et;
        resultado.venceu = resultado.et <= e2;
        HUD.resultado(resultado);
        fecharCorrida();
      }, 2200);
    } else {
      fecharCorrida();
    }
    HUD.resultado(resultado);
    HUD.arvore('apagada');
    if (fis.s.quebrado) { HUD.mensagem('MOTOR QUEBROU', 'ruim', 3000); if (window.SFX) SFX.toca('quebrou'); }
  }

  // tempo estimado do rival por extrapolacao do movimento (nao inventa numero: mede a
  // velocidade atual e projeta o que falta com a aceleracao medida agora)
  function estimaET(carro) {
    var falta = dist - carro.s.x;
    if (falta <= 0) return carro.s.t;
    var v = Math.max(1, carro.s.v);
    var a = Math.max(0.05, carro.s.ax);
    // t = (-v + sqrt(v^2 + 2*a*falta)) / a
    var tRest = (-v + Math.sqrt(v * v + 2 * a * falta)) / Math.max(0.05, a);
    return carro.s.t + Math.min(20, tRest);
  }

  // ---------------------------------------------------------------- 3D
  function atualizaCena(dt) {
    var P = Pista.P;
    JOGO.carro.x = fis ? fis.s.x : 0;
    JOGO.rival.x = fisAdv ? fisAdv.s.x : 0;

    if (carroJog && carroJog.pronto) {
      var g = carroJog.grupo;
      g.position.set(fis.s.x, 0, P.ZJOG);
      // assenta/empina: transferencia de peso vista de lado
      var pitch = Math.max(-0.09, Math.min(0.075, -fis.s.ax * 0.006));
      g.rotation.set(0, 0, 0);
      g.rotateZ(pitch);
      // trepidacao do motor
      g.position.y += Math.sin(relogio * 62) * 0.0016 * Math.min(1, fis.s.rpm / 5000);
      Pista.giraRodas(carroJog, fis.s.wRoda * dt);
      if (sombraJog) sombraJog.position.set(fis.s.x, 0.02, P.ZJOG);
    }
    if (carroAdv && carroAdv.pronto) {
      var g2 = carroAdv.grupo;
      g2.position.set(fisAdv.s.x, 0, P.ZADV);
      var p2 = Math.max(-0.09, Math.min(0.075, -fisAdv.s.ax * 0.006));
      g2.rotation.set(0, 0, 0); g2.rotateZ(p2);
      Pista.giraRodas(carroAdv, fisAdv.s.wRoda * dt);
      if (sombraAdv) sombraAdv.position.set(fisAdv.s.x, 0.02, P.ZADV);
    }
    Pista.atualizaFumaca(dt);

    // a sombra do sol acompanha os carros (senao some no meio da pista)
    if (luzDir) {
      var cx = (JOGO.carro.x + JOGO.rival.x) / 2;
      luzDir.position.set(cx - 16, 22, 14);
      luzDir.target.position.set(cx, 0, -2);
      luzDir.target.updateMatrixWorld();
    }
  }

  // ---------------------------------------------------------------- laco
  function loop(agora) {
    requestAnimationFrame(loop);
    var dt = ULT_MS ? (agora - ULT_MS) / 1000 : 0.016;
    ULT_MS = agora;
    dt = Math.min(0.25, dt);   // teto alto: em maquina fraca o jogo mantem o tempo real
    relogio += dt;
    FPS.n++; FPS.t += dt;
    if (FPS.t > 0.5) { FPS.v = FPS.n / FPS.t; FPS.n = 0; FPS.t = 0; }

    if (estado === 'garagem' || estado === 'carregando') {
      if (renderer && scene) { renderer.render(scene, camera); }
      return;
    }

    // ---- EXPOSIÇÃO (Car Show): carro no palco ganhando crédito + slot patrocinado
    if (estado === 'exposicao') {
      Exposicao.passo(dt);
      var P0 = Exposicao.PALCO;
      if (carroJog && carroJog.pronto) {
        carroJog.grupo.visible = true;
        carroJog.grupo.position.set(P0.x, 0.16, P0.z);
        carroJog.grupo.rotation.set(0, relogio * 0.22, 0);
      }
      if (carroAdv) carroAdv.grupo.visible = false;
      if (sombraJog) { sombraJog.visible = true; sombraJog.position.set(P0.x, 0.18, P0.z); }
      if (sombraAdv) sombraAdv.visible = false;
      if (luzDir) {
        luzDir.position.set(P0.x - 9, 15, P0.z + 9);
        luzDir.target.position.set(P0.x, 0, P0.z);
        luzDir.target.updateMatrixWorld();
      }
      var qe = Exposicao.cameraPose(relogio, carroJog && carroJog.comp ? carroJog.comp : 4.5);
      camera.position.set(qe.pos[0], qe.pos[1], qe.pos[2]);
      camera.lookAt(qe.alvo[0], qe.alvo[1], qe.alvo[2]);
      if (Math.abs(camera.fov - qe.fov) > 0.05) { camera.fov = qe.fov; camera.updateProjectionMatrix(); }
      window.__expo3d = {
        cam: [+camera.position.x.toFixed(2), +camera.position.y.toFixed(2), +camera.position.z.toFixed(2)],
        carro: carroJog && carroJog.pronto ? [+carroJog.grupo.position.x.toFixed(2), +carroJog.grupo.position.y.toFixed(2), +carroJog.grupo.position.z.toFixed(2)] : null,
        comp: carroJog ? +(carroJog.comp || 0).toFixed(2) : 0,
        dist: +camera.position.distanceTo(new T.Vector3(P0.x, 0.78, P0.z)).toFixed(2),
        fov: +camera.fov.toFixed(1)
      };
      renderer.render(scene, camera);
      return;
    }

    // fisica em passo fixo
    acc += dt;
    var passos = 0;
    while (acc >= PASSO && passos < 160) { simula(PASSO); acc -= PASSO; passos++; }
    if (passos >= 160) acc = 0;

    atualizaCena(dt);
    direcao(dt);

    // camera
    var q = Cameras.passo(dt, relogio);
    camera.position.set(q.pos[0], q.pos[1], q.pos[2]);
    camera.lookAt(q.alvo[0], q.alvo[1], q.alvo[2]);
    if (q.roll) camera.rotateZ(q.roll * Math.PI / 180);
    if (Math.abs(camera.fov - q.fov) > 0.02) { camera.fov = q.fov; camera.updateProjectionMatrix(); }

    // HUD
    if (fis) {
      HUD.desenha({
        carro: fis.s, cfg: fis.cfg,
        tempo: estado === 'corrida' ? tVerde : (estado === 'fim' && tFim ? tFim : 0),
        distancia: dist, reacao: reacao,
        plano: dirAuto ? '' : ('câmera ' + Cameras.atual),
        kmhMax: Math.round(Math.max(60, fis.s.v * 3.6))
      }, agora);
    }

    // som do motor do jogador
    if (fis) Som.tick(fis.s.rpm, pedal, fis.cfg.redline);

    renderer.render(scene, camera);
  }

  // ---------------------------------------------------------------- api de teste
  function api() {
    return {
      estado: function () {
        return {
          estado: estado, fps: +FPS.v.toFixed(1), dist: dist,
          carro: fis ? { x: +fis.s.x.toFixed(2), v: +fis.s.v.toFixed(2), rpm: Math.round(fis.s.rpm),
                         marcha: fis.s.marcha, patinando: fis.s.patinando, cortou: fis.s.cortou,
                         temp: +fis.s.temp.toFixed(1), quebrado: fis.s.quebrado, slip: +fis.s.slip.toFixed(3) } : null,
          rival: fisAdv ? { x: +fisAdv.s.x.toFixed(2), v: +fisAdv.s.v.toFixed(2), marcha: fisAdv.s.marcha } : null,
          reacao: reacao, resultado: resultado, camera: Cameras.atual,
          cfg: fis ? { redline: fis.cfg.redline, marchas: fis.cfg.marchas, final: +fis.cfg.final.toFixed(2),
                       picoTq: Math.round(fis.cfg.picoTq), picoPotHp: Math.round(fis.cfg.picoPotW / 745.7),
                       trocaEm: fis.cfg.trocaEm.map(function (v) { return Math.round(v); }) } : null,
          som: Som.estado(), erro: ultimoErro,
          arvore: { t: +(arv.t || 0).toFixed(3), fase: arv.fase, km: arv.nAmbar || 0, log: window.__logArv || [] },
          sfx: window.SFX ? SFX.nomes().length : 0
        };
      },
      escolhe: function (id) { prepara(id); },
      gas: function (on) { teclasGas = on ? 1 : 0; },
      marcha: function (n) { if (fis) pedidoMarcha = Math.max(1, Math.min(fis.cfg.marchas.length, n)); },
      nitro: function (on) { nitro = !!on; },
      camera: function (n) { dirAuto = false; Cameras.usa(n, true); },
      cameraAuto: function () { dirAuto = true; },
      distancia: function (m) { dist = m; },
      catalogo: function () { return CATALOGO.map(function (c) {
        return { id: c.id, nome: c.nome, motor: c.motor, hp: c.potHp, tq: c.tqNm, kg: c.kg,
                 redline: c.redline, potPorKg: +c.potPorKg.toFixed(3),
                 preco: c.preco, ordem: c.ordem, marchas: c.marchas,
                 carroceria: c.carroceria, tem: temCarro(c.id), selecionado: save.carro === c.id }; }); },
      // ---- sistemas: save, carteira, compra (prova por leitura, nao por promessa)
      sistemas: function () {
        return {
          cr: save.cr, carro: save.carro, tem: save.tem.slice(),
          vitorias: save.vitorias, corridas: save.corridas, recorde: save.recorde,
          salvo: (function () { try { return JSON.parse(localStorage.getItem(CHAVE_SAVE) || 'null'); } catch (e) { return null; } })(),
          caixa: fis ? { marchas: fis.cfg.marchas.slice(), final: +fis.cfg.final.toFixed(2),
                         trocaEm: fis.cfg.trocaEm.map(function (v) { return Math.round(v); }) } : null,
          premio: resultado ? premioCorrida(porId[carroAtualId], !!resultado.venceu, resultado.dif) : null,
          pago: pagoNestaCorrida
        };
      },
      credito: function (v) { save.cr = Math.max(0, Math.round(v)); gravaSave(); pintaGaragem(); return save.cr; },
      compra: function (id) { var ok = compra(id); pintaGaragem(); return { ok: ok, cr: save.cr, tem: save.tem.slice() }; },
      carros: function () { return CARROS; },
      resetaSave: function () {
        try { localStorage.removeItem(CHAVE_SAVE); }
        catch (e) { falhou('save:apagar', e); }
        location.reload();
      },
      garagem: vaiGaragem,
      reinicia: function () { if (carroAtualId) prepara(carroAtualId); },
      exposicao: function (id) {
        abreExposicao(id);
        return { estado: estado, secao: Exposicao.secao, saldo: Exposicao.carteira().cr, carro: carroAtualId };
      },
      expoFechar: function () { fechaExposicao(); return Exposicao.carteira(); },
      expo: function () {
        return { aberto: Exposicao.aberto, secao: Exposicao.secao,
                 total: +Exposicao.total.toFixed(1), bonus: Exposicao.bonus,
                 saldo: Exposicao.carteira().cr, expo: Exposicao.carteira().expo };
      },
      expoSaldo: function (v) { Exposicao.saldo = v; return Exposicao.carteira(); }
    };
  }

  // ---------------------------------------------------------------- eventos
  addEventListener('keydown', function (e) { tecla(e, true); });
  addEventListener('keyup', function (e) { tecla(e, false); });
  addEventListener('blur', function () { teclasGas = 0; });

  // toque: qualquer dedo no canvas acelera (mobile)
  document.addEventListener('touchstart', function (e) {
    if (e.target.tagName === 'CANVAS' || e.target.id === 'pista3d') { teclasGas = 1; ligaSomUmaVez(); }
  }, { passive: true });
  document.addEventListener('touchend', function () { teclasGas = 0; }, { passive: true });

  var iniciado = false;
  function iniciaUmaVez() { if (iniciado) return; iniciado = true; inicia(); }
  addEventListener('DOMContentLoaded', iniciaUmaVez);
  if (document.readyState !== 'loading') iniciaUmaVez();
})();

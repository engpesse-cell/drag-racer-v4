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
  var arvPista = null;        // ultima fase entregue a arvore 3D (evita repetir por quadro)
  var resultado = null;
  var ultimoErro = '';
  var acc = 0, ULT_MS = 0, FPS = { n: 0, t: 0, v: 0 };
  var carroAtualId = null;
  var modeloDeId = null;      // de qual carro e' o 3D que esta em cena
  var CARROS = [], PREMIOS = {}, PRECO_MAX = 1, pagoNestaCorrida = null;
  var registroCarros = null;   // carros/index.js — um carro = um arquivo
  var PECAS = null;            // pecas/index.js — instalar, precificar, vender

  // ---------------------------------------------------------------- modelos
  // MEDIDO (16/11): a carroceria de cada carro NAO mora mais no codigo — mora em
  // carros.json, junto com caixa, corte, peso e cor. Antes existiam dois mapas
  // paralelos (MODELO/TINTA) e o ej25 e o ej22b caíam no mesmo corpo verde: o bug
  // que o dono viu. Agora carro X = linha X de carros.json.
  var cacheTinta = {};

  // ---------------------------------------------------------------- save
  // Persistencia local: carteira, carro escolhido, carros comprados e recorde.
  // Chave versionada (v2). Se o formato mudar, o antigo e' ignorado, nunca lido torto.
  // MEDIDO (16/11): o save subiu para v3 (telemetria por corrida + peças). A chave v2 é
  // LIDA na migração: quem já jogou não perde carteira, carros nem recorde.
  var CHAVE_SAVE = 'arrancada.save.v3';
  var CHAVE_ANTIGA = 'arrancada.save.v2';
  // `pecas`: { carroId: { slot: { id, condicao } } } — preparação por carro, dentro do
  // MESMO save v2 (save antigo não tem a chave: nasce vazia, nada se perde).
  var save = { v: 3, cr: 0, carro: null, tem: [], vitorias: 0, corridas: 0, recorde: {}, pecas: {}, tele: [], ts: 0 };

  function carregaSave() {
    var lido = null, migrado = 0;
    try { lido = JSON.parse(localStorage.getItem(CHAVE_SAVE) || 'null'); } catch (e) { lido = null; }
    if (!lido) {
      // MIGRAÇÃO v2 -> v3: carteira, carros, vitórias, corridas e recorde vêm junto.
      var antigo = null;
      try { antigo = JSON.parse(localStorage.getItem('arrancada.save.v2') || 'null'); } catch (e) { antigo = null; }
      if (antigo && antigo.v === 2) { lido = antigo; migrado = 2; }
    }
    if (lido && (lido.v === 3 || lido.v === 2)) {
      save.cr = Math.max(0, Math.round(+lido.cr || 0));
      save.carro = lido.carro || null;
      save.tem = Array.isArray(lido.tem) ? lido.tem.slice() : [];
      save.vitorias = Math.max(0, +lido.vitorias || 0);
      save.corridas = Math.max(0, +lido.corridas || 0);
      save.recorde = (lido.recorde && typeof lido.recorde === 'object') ? lido.recorde : {};
      save.pecas = (lido.pecas && typeof lido.pecas === 'object' && !Array.isArray(lido.pecas)) ? lido.pecas : {};
      save.tele = Array.isArray(lido.tele) ? lido.tele.slice(-TETO_TELE) : [];
      save.ts = +lido.ts || 0;
    }
    // ESCOPO 16/11/26 (ordem do dono: um carro só). Grátis = carro jogável que é `inicial`
    // ou sem preço. Carro de vitrine que um save antigo lista em `tem` NÃO vira jogável:
    // fica registrado (a compra não se perde), mas travado — temCarro() reprova.
    var gratis = CARROS.filter(function (c) {
      return c.jogavel !== false && (c.inicial === true || !c.preco);
    }).map(function (c) { return c.id; });
    gratis.forEach(function (id) { if (save.tem.indexOf(id) < 0) save.tem.push(id); });
    if (!save.tem.length) save.tem = gratis.slice();
    if (save.carro && save.tem.indexOf(save.carro) < 0) save.carro = null;
    if (save.carro) {
      var escolhido = null;
      for (var i = 0; i < CARROS.length; i++) if (CARROS[i].id === save.carro) escolhido = CARROS[i];
      if (!escolhido || escolhido.jogavel === false) save.carro = null;   // carro de vitrine não é selecionável
    }
    if (!save.carro) {
      for (var j = 0; j < gratis.length; j++) if (save.tem.indexOf(gratis[j]) >= 0) { save.carro = gratis[j]; break; }
    }
    if (!save.carro) save.carro = save.tem[0] || null;
    gravaSave();
  }

  var TETO_TELE = 50;   // últimas 50 corridas: ET, 60 ft, reação, marcha de largada, foul
  var teleAtual = null;

  function gravaSave() {
    save.ts = Date.now();
    try { localStorage.setItem(CHAVE_SAVE, JSON.stringify(save)); } catch (e) { /* modo privado */ }
    if (window.__logSave) window.__logSave.push([save.ts, save.cr, save.carro]);
  }

  // ESCOPO 16/11/26: posse não basta — o carro tem de ser JOGÁVEL. Os 7 de vitrine
  // continuam podendo estar em `tem` (save antigo), mas nunca correm.
  function temCarro(id) {
    var c = porId[id];
    return !!c && c.jogavel !== false && save.tem.indexOf(id) >= 0;
  }

  function compra(id) {
    var c = porId[id];
    if (!c || c.jogavel === false) return false;        // vitrine: não há compra no escopo de 1 carro
    if (temCarro(id)) return false;
    if (save.cr < c.preco) return false;
    save.cr -= c.preco;
    save.tem.push(id);
    save.carro = id;
    gravaSave();
    return true;
  }

  // ESCOPO 16/11/26: carro não tem preço (todos 0) — o fator por preço saiu da conta.
  // O prêmio paga POR SEGUNDO JOGADO: 43,3 / 50 / 60 Cr/s de vitória em 201/402/804 m,
  // mais o bônus de margem com teto de 1,0 s. O que se persegue é ET e recorde.
  function premioCorrida(carro, venceu, dif) {
    var p = PREMIOS[String(dist)] || PREMIOS['402'] || { vitoria: 1000, derrota: 200, bonusMargem: 400 };
    var base = venceu ? p.vitoria : p.derrota;
    var bonus = venceu ? Math.round((p.bonusMargem || 0) * Math.min(1, Math.max(0, dif || 0))) : 0;
    return base + bonus;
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
    // MEDIDO (16/11): `?v=Date.now()` em cada load impedia qualquer cache — os 3 JSON
    // voltavam 200 com corpo cheio a cada abertura. O nginx já manda `no-cache,
    // must-revalidate` + ETag: sem o cache-buster o servidor devolve 304 (sem corpo) quando
    // o arquivo não mudou, e 200 quando mudou. Cache de verdade sem servir dado velho.
    var motores, dados, registro;
    try {
      dados = await (await fetch('carros.json')).json();        // VITRINE (quem aparece)
      motores = await (await fetch('engines.json')).json();      // som por motor
      registro = await import('./carros/index.js');               // UM CARRO = UM ARQUIVO
    } catch (e) { falhaFatal('nao consegui ler carros.json/engines.json/carros/: ' + e); return; }

    PREMIOS = dados.premios || {};
    var porMotor = {};
    (motores || []).forEach(function (m) { porMotor[m.id] = m; });

    // ---- OS CARROS DE VERDADE: ficha, caixa e curva vem do arquivo do carro
    // (carros/<id>.js, registrado em carros/index.js). Ordem do dono 16/11/26:
    // "já temos a Ferrari 458 e a Corvette alinhadas — usa eles pra estruturar o jogo".
    // jogo.js não sabe massa nem curva de ninguém: recebe número pronto. curvas.json
    // deixa de ser fonte do carro; o que manda é o arquivo.
    var comCarro = {};
    var ids = registro.ORDEM || Object.keys(registro.CARROS || {});
    ids.forEach(function (id) { if (registro.CARROS && registro.CARROS[id]) comCarro[id] = registro.CARROS[id]; });
    if (!Object.keys(comCarro).length) { falhaFatal('carros/index.js sem nenhum carro'); return; }
    registroCarros = registro;
    try { PECAS = await import('./pecas/index.js'); }
    catch (e) { falhaFatal('nao consegui carregar pecas/: ' + e); return; }

    // ---- A GARAGEM = a vitrine de carros.json: todos aparecem, só quem tem arquivo corre.
    var vit = (dados.vitrine || []).slice().sort(function (a, b) { return (a.ordem || 99) - (b.ordem || 99); });
    Object.keys(comCarro).forEach(function (id) {
      if (!vit.some(function (v) { return v.id === id; })) {
        vit.push({ id: id, nome: comCarro[id].nome, motor: '', temCarro: true, ordem: 90 });
      }
    });

    vit.forEach(function (v) {
      var def = comCarro[v.id] || null;
      var m = porMotor[v.motor] || {};
      var item = {
        id: v.id, nome: v.nome || (def && def.nome) || v.id, motor: v.motor,
        mr: m.mr, node: m.node,
        ordem: v.ordem || 99,
        carroceria: {
          arquivo: v.carro3d || '', comprimento: v.comprimento || 4.5,
          cor: v.cor || '', chip: '', rotulo: v.rotulo || 'vitrine · sem carro'
        },
        ficha: v.ficha || '',
        cyls: v.cyls || 0,          // cilindros do MOTOR (0 = desconhecido: o card nao chuta)
        preco: 0,                          // escopo do dono: carro não tem preço
        // DADOS REAIS (ordem 17/11): sem `fonte` no arquivo do carro, ele NÃO é jogável —
        // aparece na vitrine com "FICHA EM FALTA". Número sem fonte não vira corrida.
        semFonte: !!def && !def.fonte,
        jogavel: !!def && !!def.fonte,
        inicial: !!def && !!def.fonte,
        semCarro: !def
      };
      if (def) {
        item.kg = def.massa;
        item.tracao = def.tracao || null;     // eixo motriz declarado no arquivo do carro
        item.redline = def.corte;
        item.marchas = def.marchas.slice();
        item.final = def.final;                        // diferencial da ficha, sem recalcular
        item.curva = def.curva;
        item.fisica = {
          mu: def.mu, cd: def.cd, area: def.area, roda: def.roda,
          dist_peso: def.dist_peso, h_cg: def.h_cg, entre_eixos: def.entre_eixos,
          mu_liso: def.mu_liso, slip_pico: def.slip_pico
        };
        var pk = Fisica.pico(item.curva), pw = Fisica.potPico(item.curva);
        item.tqNm = Math.round(pk.tq); item.tqRpm = pk.rpm;
        item.potHp = Math.round(pw.w / 745.7); item.potRpm = pw.rpm;
        item.potPorKg = +(item.potHp / item.kg).toFixed(3);
      } else {
        // vitrine: só o que EXISTE (engines.json + curvas medidas do acervo). hp/Nm vêm
        // de `vitrine[]` do carros.json, preenchidos com o pico da CURVA MEDIDA; onde não
        // há curva o campo fica 0 e o card omite a célula (nada de '—', ordem do regente).
        item.redline = v.redline || 0;
        item.kg = v.kg || 0;
        item.potHp = v.potHp || 0;
        item.tqNm = v.tqNm || 0;
        item.potPorKg = (item.potHp && item.kg) ? +(item.potHp / item.kg).toFixed(3) : 0;
      }
      CATALOGO.push(item);
      porId[item.id] = item;
    });
    CARROS = CATALOGO.slice();   // a lista global do save/carregaSave: quem aparece na vitrine
    if (!CATALOGO.length) { falhaFatal('vitrine vazia em carros.json'); return; }
    if (!Object.keys(comCarro).length) { falhaFatal('nenhum carro com arquivo em carros/'); return; }
    PRECO_MAX = Math.max(1, CATALOGO.reduce(function (a, c) { return Math.max(a, c.preco || 0); }, 0));
    carregaSave();
    CATALOGO.forEach(function (c) { aplicaFichaDoCarro(c); });   // ficha + peças do save

    if (window.SFX) { SFX.ligaUI(); }
    HUD.monta(document.body);
    pintaGaragem();
    estado = 'garagem';
    $('garagem').classList.add('on');
    $('carregando').classList.add('some');   // some ANTES do 3D: a tela responde de imediato
    window.__jogo = api();

    // ORDEM DO REGENTE (17/11): o 3D não pode travar a interface. O cenário entra num
    // segundo momento; sombra e resolução cheia só depois do primeiro quadro do laço.
    setTimeout(function () {
      montaCena();
      window.__renderer = renderer;   // orçamento de quadro/memória (QA e painel medem daqui)
      setTimeout(function () {
        try {
          renderer.shadowMap.enabled = true;
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
        } catch (e) {}
      }, 2500);
      carregaParticulas().then(function () { loop(performance.now()); },
                              function () { loop(performance.now()); });
    }, 80);
  }

  // ---------------------------------------------------------------- partículas
  // O dono perguntou da fumaça; a regra combinada é que ela NASÇA DO DADO da física — o
  // desenho é do Diretor de Arte (particulas.js). Aqui só existem duas coisas: carregar o
  // módulo depois do three.min.js e antes do laço, e repassar o estado do carro do jogador
  // em UM ponto por quadro. Se o arquivo não existir ou não expuser `atualiza`, o jogo roda.
  function carregaParticulas() {
    if (window.Particulas) return Promise.resolve(true);
    return new Promise(function (pronto) {
      var sc = document.createElement('script');
      sc.src = 'particulas.js';
      sc.onload = function () { pronto(!!window.Particulas); };
      sc.onerror = function () { pronto(false); };     // módulo ainda não publicado: segue sem
      document.head.appendChild(sc);
    });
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
    renderer.setPixelRatio(1);   // dpr cheio só depois do primeiro quadro (boot leve)
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (T.sRGBEncoding !== undefined) renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = false;   // caro no boot: liga depois do primeiro quadro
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

  // ---------------------------------------------------------------- loja / ranking
  // O MÓDULO manda (pecas/index.js): aqui só entram crédito, save e repintura.
  function compraPeca(carroId, slot, idPeca, condicao) {
    if (!PECAS) return { ok: false, motivo: 'loja não carregada' };
    var c = porId[carroId];
    if (!c || c.semCarro) return { ok: false, motivo: 'carro sem carro montado' };
    var cond = condicao === undefined ? 1 : condicao;
    var preco = PECAS.precoDaPeca(slot, idPeca, cond);
    if (preco === null) return { ok: false, motivo: 'peça inexistente: ' + slot + '/' + idPeca };
    if (save.cr < preco) return { ok: false, motivo: 'faltam créditos', faltam: preco - save.cr };
    save.cr -= preco;
    save.pecas = save.pecas || {};
    save.pecas[carroId] = save.pecas[carroId] || {};
    save.pecas[carroId][slot] = { id: idPeca, condicao: cond };
    gravaSave();
    aplicaFichaDoCarro(c);
    pintaGaragem();
    return { ok: true, pago: preco, cr: save.cr, ficha: ficha(carroId) };
  }

  function vendePeca(carroId, slot) {
    if (!PECAS) return { ok: false, motivo: 'loja não carregada' };
    var c = porId[carroId];
    var atual = save.pecas && save.pecas[carroId] && save.pecas[carroId][slot];
    if (!c || !atual) return { ok: false, motivo: 'não há peça instalada nesse slot' };
    var pago = PECAS.precoDeVenda(slot, atual.id, atual.condicao);
    delete save.pecas[carroId][slot];
    save.cr += pago;
    gravaSave();
    aplicaFichaDoCarro(c);
    pintaGaragem();
    return { ok: true, recebido: pago, cr: save.cr };
  }

  // ficha para o painel/dinamômetro: curva medida, corte, marchas, potência e peças
  function ficha(carroId) {
    var c = porId[carroId || save.carro];
    if (!c || c.semCarro) return null;
    return {
      id: c.id, nome: c.nome, kg: c.kg, corte: c.redline,
      marchas: c.marchas ? c.marchas.slice() : null, final: c.final,
      curva: c.curva, picoTqNm: c.tqNm, picoTqRpm: c.tqRpm, picoHp: c.potHp, picoHpRpm: c.potRpm,
      mu: c.fisica ? c.fisica.mu : null, cd: c.fisica ? c.fisica.cd : null, area: c.fisica ? c.fisica.area : null,
      pecas: c.pecaInstalada || {}
    };
  }

  // ranking: melhor ET por carro e distância (é o que sobrou para perseguir)
  function ranking() {
    var linhas = [];
    Object.keys(save.recorde || {}).forEach(function (k) {
      var p = String(k).split('|');
      var carro = porId[p[0]];
      linhas.push({ carro: p[0], nome: carro ? carro.nome : p[0], dist: +p[1], et: save.recorde[k] });
    });
    return linhas.sort(function (a, b) { return a.dist - b.dist || a.et - b.et; });
  }

  function pintaPreparacao(painel) {
    painel.style.display = 'block';
    painel.innerHTML = '';
    var c = porId[save.carro];
    el('div', 'gc-nome', painel, 'PREPARAÇÃO · ' + (c ? c.nome : 'sem carro') + ' · ' + fmt(save.cr) + ' Cr');
    if (!c || c.semCarro) { el('div', 'gc-ft', painel, 'Escolha um carro para preparar.'); return; }
    PECAS.vitrine().forEach(function (g) {
      var linha = el('div', '', painel);
      linha.style.cssText = 'padding:8px 0;border-bottom:1px solid rgba(232,228,218,.12)';
      var atual = (c.pecaInstalada && c.pecaInstalada[g.slot]) ? c.pecaInstalada[g.slot].id : '';
      el('div', 'gc-ft', linha, g.slot.toUpperCase() + ' · agora: ' + (atual || 'fábrica'));
      g.pecas.forEach(function (p) {
        var bt = el('button', 'gar-dist', linha, p.nome + ' · ' + (p.preco ? fmt(p.preco) + ' Cr' : 'grátis'));
        bt.style.cssText = 'margin:6px 6px 0 0';
        if (p.id === atual) bt.style.borderColor = 'var(--verde)';
        bt.onclick = function () {
          var r = compraPeca(c.id, g.slot, p.id);
          if (!r.ok) { avisoGaragem = 'não instalou: ' + r.motivo + (r.faltam ? ' (faltam ' + fmt(r.faltam) + ' Cr)' : ''); pintaGaragem(); }
        };
      });
      if (atual) {
        var btV = el('button', 'gar-dist', linha, 'VENDER ' + atual);
        btV.style.cssText = 'margin:6px 6px 0 0;border-color:rgba(232,228,218,.25)';
        btV.onclick = function () { vendePeca(c.id, g.slot); };
      }
    });
  }

  function pintaRanking(painel) {
    painel.style.display = 'block';
    painel.innerHTML = '';
    el('div', 'gc-nome', painel, 'RANKING · melhor ET por carro e distância');
    var linhas = ranking();
    if (!linhas.length) {
      el('div', 'gc-ft', painel, 'Nenhum tempo ainda: corra uma vez e o recorde entra aqui.');
      return;
    }
    linhas.forEach(function (l) {
      el('div', 'gc-ft', painel, l.nome + ' · ' + l.dist + ' m · ' + l.et.toFixed(3) + ' s');
    });
  }

  function pintaGaragem() {
    var box = $('garagem');
    if (!box) return;
    box.innerHTML = '';
    var h = el('div', 'gar-topo', box);
    el('h1', '', h, 'DRAG RACER V4');
    var comCarro = CATALOGO.filter(function (c) { return !c.semCarro; });
    el('p', 'gar-sub', h, comCarro.length && comCarro.length < CATALOGO.length
      ? 'Correm ' + comCarro.map(function (c) { return c.nome; }).join(' e ') +
        '. Os demais aparecem na vitrine: som e ficha, carro ainda não montado.'
      : 'Escolha o carro. O tempo é medido; o som é o motor calculando cada explosão.');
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
      var semCarro = !!c.semCarro;      // vitrine: aparece, não corre, não se compra
      var tem = temCarro(c.id);
      var sel = save.carro === c.id;
      var card = el('button', 'gar-card', grade);
      function n(v) { return (v === undefined || v === null || !isFinite(v) || v === 0) ? '—' : v; }
      if (!tem) card.style.opacity = semCarro ? '0.40' : '0.88';
      if (semCarro) { card.style.cursor = 'default'; card.setAttribute('aria-disabled', 'true'); }
      if (sel) card.style.borderColor = 'rgba(232,228,218,.72)';
      if (sel) card.style.background = 'var(--tinta3)';
      // célula só entra se o dado existir (nada de '—' fingindo dado)
      function celula(v, rot) {
        if (v === undefined || v === null || !isFinite(v) || v === 0) return '';
        return '<div><b>' + v + '</b><span>' + rot + '</span></div>';
      }
      var rodape = [];
      if (c.potPorKg) rodape.push(c.potPorKg.toFixed(2) + ' hp/kg');
      if (c.carroceria.rotulo) rodape.push(c.carroceria.rotulo);
      if (c.marchas && c.marchas.length) rodape.push(c.marchas.length + 'M');
      card.innerHTML =
        '<div class="gc-hd"><span class="gc-badge">' + (c.cyls ? c.cyls + 'CIL' : c.motor ? c.motor.toUpperCase() : 'MOTOR') + '</span>' +
        '<span class="gc-nome">' + c.nome + '</span>' +
        '<span style="margin-left:auto;width:14px;height:14px;border-radius:3px;flex:0 0 auto;' +
        'border:1px solid rgba(232,228,218,.35);background:' + (c.carroceria.chip || c.carroceria.cor ? '#' + (c.carroceria.chip || c.carroceria.cor) : 'var(--tinta3)') + '"></span></div>' +
        '<div class="gc-num">' +
        celula(c.potHp, 'hp') + celula(c.tqNm, 'Nm') +
        celula(c.redline, 'corte') + celula(c.kg ? Math.round(c.kg) : 0, 'kg') +
        '</div>' +
        '<div class="gc-ft">' + rodape.join(' · ') + '</div>' +
        '<div class="gc-ft" style="margin-top:8px;color:' +
        (tem ? 'var(--verde)' : 'rgba(232,228,218,.45)') + '">' +
        (tem ? (sel ? 'SELECIONADO' : 'seu carro · clique para correr')
             : (c.semFonte ? 'FICHA EM FALTA · não corre' : 'SEM CARRO')) +
        '</div>';
      card.onclick = function () {
        if (c.semFonte) {
          aviso.textContent = c.nome + ': a ficha não tem fonte (fabricante/dyno). ' +
            'Não corre até a fonte entrar no arquivo do carro.';
          return;
        }
        if (semCarro) {
          aviso.textContent = c.nome + ': som e lugar na garagem, carro ainda não montado. ' +
            'Hoje correm Ferrari 458 e Corvette Z06.';
          return;
        }
        if (temCarro(c.id)) { save.carro = c.id; gravaSave(); prepara(c.id); return; }
      };
    });

    // AMBIENTES (16/11): preparação e ranking, dentro da garagem. A tela é simples de
    // propósito — quem desenha é o painel; aqui ela existe para o fluxo ser clicável.
    var barra = el('div', 'gar-filtro', box);
    barra.style.marginTop = '14px';
    var btPrep = el('button', 'gar-dist', barra, 'PREPARAÇÃO');
    var btRank = el('button', 'gar-dist', barra, 'RANKING');
    var painel = el('div', '', box);
    painel.style.cssText = 'max-width:var(--larg-palco);margin:12px auto 0;text-align:left';
    painel.style.display = 'none';
    btPrep.onclick = function () { pintaPreparacao(painel); };
    btRank.onclick = function () { pintaRanking(painel); };
  }

  // ---------------------------------------------------------------- rival
  function escolheRival(alvo) {
    // só carro COM curva pode ser rival: os de vitrine não têm física (curva:null)
    var lista = CATALOGO.filter(function (c) {
      return c.id !== alvo.id && c.curva && c.curva.length;
    });
    var melhor = null, melhorD = 1e9;
    lista.forEach(function (c) {
      var d = Math.abs(c.potPorKg - alvo.potPorKg) / Math.max(0.01, alvo.potPorKg);
      if (d < melhorD) { melhorD = d; melhor = c; }
    });
    return melhor || lista[0];
  }

  // ---------------------------------------------------------------- corrida
  // Física do carro a partir do ARQUIVO do carro (carros/<id>.js). Nada é escolhido a mão
  // aqui: massa, curva, corte, mu, Cd, área, roda, distribuição de peso, h do CG e entre-eixos
  // vêm da ficha. O que o arquivo não traz (nitro) é derivado da potência medida.
  function criaFisicaDe(c) {
    var f = c.fisica || {};
    var novo = Fisica.cria({
      curva: c.curva, redline: c.redline, massa: c.kg, cilindros: c.cyls,
      mu: f.mu !== undefined ? f.mu : 1.20,
      cd: f.cd, area: f.area, roda: f.roda, dist_peso: f.dist_peso,
      h_cg: f.h_cg, entre_eixos: f.entre_eixos,
      nitroHp: Math.round(c.potHp * 0.28), nitroKg: 2.4, nome: c.nome
    });
    // pneu da ficha (mu com desgaste e slip de pico) — o modelo lê estes dois campos
    if (f.mu_liso) novo.cfg.mu_liso = f.mu_liso;
    if (f.slip_pico) novo.cfg.slip_pico = f.slip_pico;
    return novo;
  }

  // FICHA EFETIVA = arquivo do carro + peças instaladas (save). É a conta que a loja faz
  // (pecas/index.js aplica o `efeito`); aqui só recalculamos o que o jogo usa — curva,
  // marchas, final, mu, corte, massa — para o card da garagem e para a física da corrida.
  function aplicaFichaDoCarro(item) {
    if (!item || item.semCarro || !registroCarros) return item;
    var def = registroCarros.montaCarro(item.id, (save.pecas && save.pecas[item.id]) || {});
    item.kg = def.massa;
    item.redline = def.corte;
    item.marchas = def.marchas.slice();
    item.final = def.final;
    item.curva = def.curva;
    item.modos = def.modos || {};
    item.pecaInstalada = def.pecaInstalada || {};
    item.fisica = {
      mu: def.mu, cd: def.cd, area: def.area, roda: def.roda,
      dist_peso: def.dist_peso, h_cg: def.h_cg, entre_eixos: def.entre_eixos,
      mu_liso: def.mu_liso, slip_pico: def.slip_pico
    };
    var pk = Fisica.pico(item.curva), pw = Fisica.potPico(item.curva);
    item.tqNm = Math.round(pk.tq); item.tqRpm = pk.rpm;
    item.potHp = Math.round(pw.w / 745.7); item.potRpm = pw.rpm;
    item.potPorKg = +(item.potHp / item.kg).toFixed(3);
    return item;
  }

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

    fis = criaFisicaDe(c);
    fisAdv = criaFisicaDe(r);
    aplicaCaixa(fis, c);
    aplicaCaixa(fisAdv, r);
    // A FICHA MANDA por cima do cálculo: o diferencial vem do arquivo do carro
    // (ferrari final 5,14 · corvette final 3,42), sem recalcular nada.
    if (c.final) fis.cfg.final = Math.max(2.2, Math.min(9.0, c.final));
    if (r.final) fisAdv.cfg.final = Math.max(2.2, Math.min(9.0, r.final));
    fis.reinicia(); fisAdv.reinicia();
    fimDeCorrida = false; resultado = null;
    foul = false;
    teleAtual = { et: 0, s60: null, reacao: null, marcha: 1, foul: false };
    // MEDIDO (16/11, teste_bloqueadores.py B1): a 2a largada nascia com a reacao da 1a
    // (0,750 s) e o medidor `if (reacao === null)` nunca mais disparava — HUD e resultado
    // ficavam com o tempo de reacao da corrida anterior. O reset vivia so' no `var`.
    reacao = null;
    HUD.resultado(null);
    HUD.mensagem('', '', 0);

    carregaCarros(c, r);
    arv = { fase: 'pre', t: 0, nAmbar: 0 }; tVerde = null; window.__logArv = [];
    arvPista = null;                 // forca a arvore 3D a receber o 'pre' desta largada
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

  // MEDIDO (16/11, B3): `cacheModelo` era declarado e nunca lido — `Pista.montaCarro` abre
  // um GLTFLoader.load novo por corrida e race-future/hatchback-sports baixavam 2x em 2
  // corridas (172-196 KB cada). `THREE.Cache` guarda o buffer por URL e o loader parseia
  // uma cena nova a cada uso — cada carro precisa das PROPRIAS malhas, porque `pintaCarro`
  // troca material. Custo aceito: os .glb em memoria (~0,2 MB cada) durante a sessao.
  T.Cache.enabled = true;
  function urlCarroceria(arquivo) {
    return (arquivo.charAt(0) === '/') ? arquivo : ('/models/' + arquivo + '.glb');
  }

  // MEDIDO (16/11, sist_orcamento_quadro.py): 10 trocas de carro levavam as geometrias de
  // 51 para 404 (+353) — a malha antiga saía da cena mas NUNCA era descartada (geometria,
  // material e textura ficavam na GPU). Aqui o carro que sai é liberado de verdade; textura
  // só é descartada quando nenhum dos dois carros em cena usa o mesmo .glb.
  function descartaCarro(info, url, urlDoOutro) {
    if (!info || !info.grupo) return;
    if (info.grupo.parent) info.grupo.parent.remove(info.grupo);
    var mesmaTextura = url && urlDoOutro && url === urlDoOutro;
    info.grupo.traverse(function (n) {
      if (!n.isMesh) return;
      if (n.geometry) n.geometry.dispose();
      if (mesmaTextura) return;
      var mats = Array.isArray(n.material) ? n.material : [n.material];
      mats.forEach(function (m) {
        if (!m) return;
        ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap',
         'alphaMap', 'lightMap'].forEach(function (k) { if (m[k] && m[k].dispose) m[k].dispose(); });
        if (m.dispose) m.dispose();
      });
    });
    info.grupo = null;
  }

  function carregaCarros(c, r) {
    var cn = c.carroceria, rn = r.carroceria;
    var uJog = urlCarroceria(cn.arquivo), uAdv = urlCarroceria(rn.arquivo);
    if (carroJog) { descartaCarro(carroJog, uJog, uAdv); carroJog = null; }
    if (carroAdv) { descartaCarro(carroAdv, uAdv, uJog); carroAdv = null; }

    carroJog = Pista.montaCarro(scene, uJog, {
      comprimento: cn.comprimento,
      ao: function (info) { pintaCarro(info, cn.cor); }
    });
    carroAdv = Pista.montaCarro(scene, uAdv, {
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
    if (!id || !porId[id] || porId[id].jogavel === false) return false;   // palco só com carro jogável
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
      // FOUL DE LARGADA (16/11): sair antes do verde = vermelho e corrida perdida. O jogo
      // media a reação e nunca punha; agora pune. Limiar 0,12 de pedal porque o pé tem
      // resposta de 0,12 s (simula()) — encostar no acelerador antes do verde já é saída.
      if (!foul && pedal > 0.12) {
        foul = true;
        arv.fase = 'vermelho';
        arvPista = 'vermelho';
        Pista.arvoreEstado('vermelho');
        HUD.arvore('vermelho');
        if (window.SFX) SFX.toca('arvore');
        terminaFoul();
        return;
      }
      if (arv.t > 2.4 && arv.fase !== 'verde') { arv.fase = 'verde'; estado = 'corrida'; tVerde = 0; SFX.toca('verde'); }
      if (arv.fase !== faseAnt && window.__logArv) window.__logArv.push([arv.t, arv.fase]);
      HUD.arvore(arv.fase, arv.t - 0.9);
      // MEDIDO (16/11, B2): a arvore 3D recebia ZERO chamadas — so' o eco do HUD acendia
      // ('ambar'/'verde' nunca chegavam a `Pista.arvoreEstado`). Chave por fase+nAmbar
      // para nao repetir o setHex das 12 lampadas todo quadro.
      var chaveArv = arv.fase + '|' + (arv.nAmbar || 0);
      if (chaveArv !== arvPista) { arvPista = chaveArv; Pista.arvoreEstado(arv.fase, arv.t - 0.9); }
    } else if (estado === 'corrida') {
      tVerde += dt;
      if (tVerde > 2.0 && arv.fase !== 'apagada') { arv.fase = 'apagada'; Pista.arvoreEstado('apagada'); arvPista = 'apagada'; }
    } else {
      HUD.arvore('apagada');
      if (arvPista !== 'apagada') { arvPista = 'apagada'; Pista.arvoreEstado('apagada'); }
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
    // ---- PARTÍCULAS: a fumaça lê o DADO da física (nada inventado, nada duplicado por
    // quadro). `s` é o mesmo estado que fisica.js publica: slip, patinando, v, rpm, marcha.
    if (window.Particulas && Particulas.atualiza) {
      var sP = fis.s;
      Particulas.atualiza(dt, { slip: sP.slip, patinando: sP.patinando, v: sP.v, rpm: sP.rpm, marcha: sP.marcha });
    }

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
    if (estado === 'corrida' && reacao === null && fis.s.v > 0.6) {
      reacao = tVerde;
      if (teleAtual) { teleAtual.reacao = +tVerde.toFixed(3); teleAtual.marcha = fis.s.marcha; }
    }
    // 60 ft = 18,288 m: telemetria para balancear com número, não com opinião
    if (estado === 'corrida' && teleAtual && teleAtual.s60 === null && fis.s.x >= 18.288) {
      teleAtual.s60 = +tVerde.toFixed(3);
    }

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
  var foul = false;        // queimou a largada: saiu antes do verde (vermelho, corrida perdida)

  // paga uma vez por corrida. So entra dinheiro quando o resultado e' FINAL
  // (rival ja cruzou ou o tempo dele foi medido por extrapolacao).
  function fecharCorrida() {
    if (pagoNestaCorrida !== null || !resultado) return;
    var carro = porId[carroAtualId];
    if (!carro) return;
    var venceu = !!resultado.venceu && !resultado.foul;
    var premio = resultado.foul ? 0 : premioCorrida(carro, venceu, resultado.dif);
    save.cr += premio;
    save.corridas++;
    if (venceu) save.vitorias++;
    if (resultado.et > 0) {
      var chave = carro.id + '|' + dist;
      var rec = save.recorde[chave];
      if (rec === undefined || resultado.et < rec) save.recorde[chave] = +resultado.et.toFixed(3);
    }
    // TELEMETRIA LOCAL (save v3): ET, 60 ft, reação, marcha de largada e foul por corrida.
    // Serve para balancear com número — o que o dono já cobrou ("medido vence opinião").
    save.tele = save.tele || [];
    save.tele.push({
      ts: Date.now(), carro: carro.id, dist: dist,
      et: +(resultado.et || 0).toFixed(3),
      s60: teleAtual ? teleAtual.s60 : null,
      reacao: (resultado.foul || resultado.reacao == null) ? null : +resultado.reacao.toFixed(3),
      marcha: teleAtual ? teleAtual.marcha : null,
      foul: !!resultado.foul
    });
    if (save.tele.length > TETO_TELE) save.tele = save.tele.slice(-TETO_TELE);
    gravaSave();
    pagoNestaCorrida = premio;
    HUD.mensagem('+' + fmt(premio) + ' Cr · ' + fmt(save.cr) + ' Cr na carteira',
      venceu ? 'ganho' : 'aviso', 5000);
  }

  // FOUL: vermelho na árvore, corrida perdida, prêmio ZERO (não é derrota: é queima).
  function terminaFoul() {
    estado = 'fim';
    fimDeCorrida = true;
    tFim = 0;
    resultado = { foul: true, venceu: false, et: 0, trap: 0, reacao: null, etRival: null, dif: 0 };
    if (teleAtual) teleAtual.foul = true;
    HUD.resultado(resultado);
    HUD.mensagem('LARGADA QUEIMADA (vermelho) — corrida perdida, sem prêmio.', 'ruim', 4500);
    fecharCorrida();
    Cameras.usa('chegada');
  }

  function termina() {
    var et = tVerde;
    var trap = fis.s.v * 3.6;
    var etAdv = fisAdv ? (fisAdv.s.x >= dist ? estimaET(fisAdv) : null) : null;
    var venceu = etAdv === null ? true : et <= etAdv;
    resultado = {
      foul: false, et: et, trap: trap, reacao: reacao, etRival: etAdv,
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
          reacao: reacao, foul: foul, resultado: resultado, camera: Cameras.atual,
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
                 redline: c.redline, cyls: c.cyls,
                 potPorKg: (c.potPorKg === undefined ? null : +c.potPorKg.toFixed(3)),
                 preco: c.preco, ordem: c.ordem, marchas: c.marchas,
                 semCarro: !!c.semCarro,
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
          tele: (save.tele || []).slice(-5),
          foul: foul,
          pago: pagoNestaCorrida
        };
      },
      credito: function (v) { save.cr = Math.max(0, Math.round(v)); gravaSave(); pintaGaragem(); return save.cr; },
      compra: function (id) { var ok = compra(id); pintaGaragem(); return { ok: ok, cr: save.cr, tem: save.tem.slice() }; },
      // ---- AMBIENTES: loja/preparação, ficha (dinamômetro) e ranking
      pecas: function () { return PECAS ? PECAS.vitrine() : []; },
      compraPeca: function (carroId, slot, idPeca, condicao) { return compraPeca(carroId, slot, idPeca, condicao); },
      vendePeca: function (carroId, slot) { return vendePeca(carroId, slot); },
      ficha: function (carroId) { return ficha(carroId); },
      // ---- ORÇAMENTO DE QUADRO: ms por subsistema + contagem de objetos
      bench: function (n) {
        n = n || 60;
        var t = {}, agora = function () { return performance.now(); }, i, a;
        var s0 = fis ? fis.s : { x: 0, v: 0, rpm: 1000, marcha: 1, slip: 0, patinando: false, temp: 84, agua: 84, nitroKg: 2 };
        a = agora(); for (i = 0; i < n; i++) if (fis) fis.passo(0.004, { pedal: 0.6, emb: 'auto' });
        t.fisica = +((agora() - a) / n).toFixed(3);
        a = agora(); for (i = 0; i < n; i++) Pista.atualizaFumaca(0.016);
        t.pista = +((agora() - a) / n).toFixed(3);
        a = agora(); for (i = 0; i < n; i++) HUD.desenha({ carro: s0, cfg: fis ? fis.cfg : null, tempo: 3,
          distancia: dist, reacao: reacao, resultado: resultado, camera: Cameras.atual });
        t.hud = +((agora() - a) / n).toFixed(3);
        a = agora(); for (i = 0; i < n; i++) if (window.Particulas && Particulas.atualiza) {
          Particulas.atualiza(0.016, { slip: s0.slip, patinando: s0.patinando, v: s0.v, rpm: s0.rpm, marcha: s0.marcha });
        }
        t.particulas = +((agora() - a) / n).toFixed(3);
        a = agora(); for (i = 0; i < n; i++) renderer.render(scene, camera);
        t.render = +((agora() - a) / n).toFixed(3);
        t.calls = renderer.info.render.calls;
        t.tris = renderer.info.render.triangles;
        t.geo = renderer.info.memory.geometries;
        t.tex = renderer.info.memory.textures;
        return t;
      },
      // contagem de objetos por tipo (draw calls = 1 por Mesh/InstancedMesh visível)
      cena: function () {
        var r = { malhas: 0, instanciadas: 0, instancias: 0, torcidaBlocos: 0, torcidaPessoas: 0 };
        scene.traverse(function (o) {
          if (!o.isMesh) return;
          if (o.isInstancedMesh) {
            r.instanciadas++;
            r.instancias += o.count || 0;
            if ((o.count || 0) >= 50) { r.torcidaBlocos++; r.torcidaPessoas += o.count || 0; }
          } else r.malhas++;
        });
        return r;
      },
      ranking: function () { return ranking(); },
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
  // ---- BOOT SOB DEMANDA (ordem do regente, 17/11)
  // No iPhone a página congela ao abrir: o 3D (cenário, texturas, sombras) travava a
  // thread principal e NADA respondia — nem o botão de log. Agora a interface (DOM)
  // nasce sozinha e o 3D só é construído quando o jogador realmente quer correr.
  // Medido: com o boot adiado a tela responde em < 1 s em 390x844 com toque.
  window.__iniciaJogo = function () {
    try { iniciaUmaVez(); } catch (e) {
      var b = document.getElementById('carregando');
      if (b) { b.classList.remove('some'); b.innerHTML = '<div class="boot-err">falha ao iniciar 3D: ' + (e && e.message) + '</div>'; }
      console.error('boot 3D falhou', e);
    }
    return window.__jogo || null;
  };
  // Se alguém já pediu (clique em Largar antes do script terminar), respeita.
  if (window.__pediuJogo) setTimeout(window.__iniciaJogo, 0);
  if (document.readyState !== 'loading') iniciaUmaVez();
})();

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
  // ---- PISTA LIVRE (pedido de 21/11): `&modo=livre` na URL = rodovia sem árvore de
  // largada, sem linha de meta e com trânsito de verdade na pista. Mesmo core: nada de
  // página nova, nada de física nova — só a sequência de arrancada desligada.
  var LIVRE = false;
  try { LIVRE = /[?&]modo=livre/.test(location.search); } catch (e) {}
  // SOZINHO (22/11): `&modo=solo` = arrancada contra o relógio, sem rival. O fluxo novo do
  // jogador (tela inicial > modo > veículo > sozinho/IA/multiplayer) precisa dos TRÊS
  // caminhos; "sozinho" não existia — o jogo sempre montava um adversário. Aqui ele não é
  // criado nem baixado (mesma economia de carga do modo livre, que já provou 7,5 s a menos).
  var SOLO = false;
  try { SOLO = /[?&]modo=solo/.test(location.search); } catch (e) {}
  var ONLINE = false;
  try { ONLINE = /[?&]modo=online/.test(location.search); } catch (e) {}
  // PILOTO AUTOMÁTICO DO MODO LIVRE (21/11): sem teclado no navegador headless o pedal
  // fica em 0% e o print da rodovia sai com o carro parado e o trânsito a 110 m de
  // distância (invisível). `&dirigir=1` pisa no acelerador para provar a rodovia em
  // movimento — é sonda de prova, não muda o jogo de quem joga.
  var dirLivre = false;
  try { dirLivre = /[?&]dirigir=1/.test(location.search); } catch (e) {}
  try { window.__LIVRE = LIVRE; } catch (e) {}
  try { window.__dirLivre = dirLivre; } catch (e) {}
  var transitoLigado = false;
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
  var urlCarregando = null;   // qual .glb esta em voo agora (trava de recarga, 21/11)
  var CARROS = [], PREMIOS = {}, PRECO_MAX = 1, pagoNestaCorrida = null;
  var registroCarros = null;   // carros/index.js — um carro = um arquivo
  var PECAS = null;            // pecas/index.js — instalar, precificar, vender
  var pistaGrp = null;         // grupo do cenário da pista (desligado na garagem)
  var palcoGaragem = null;     // palco 3D usado como vitrine da garagem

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

  // aparelho SÓ DE TOQUE (iPhone/Android): não existe tecla de marcha. Sem isto o câmbio
  // automático não entra e o carro fica preso em 1ª (medido 17/11: 61,9 km/h, ET 39,9 s).
  var soToque = (typeof matchMedia === 'function') ? matchMedia('(hover: none)').matches : false;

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
      registro = await import('./carros/index.js');
      etapa('imports carros/index ok');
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
          // o ARQUIVO do carro manda (carro3d/comprimento); a vitrine só completa
          arquivo: (def && def.carro3d) || v.carro3d || '',
          comprimento: (def && def.comprimento) || v.comprimento || 4.5,
          cor: v.cor || '', chip: '', rotulo: v.rotulo || 'vitrine · sem carro',
          // giro de ficha (graus): cada GLB tem o próprio eixo de frente. Sem passar isto
          // adiante o `giroExtra` do Pista.montaCarro chegava sempre 0 e a Ferrari 458
          // corria com a frente para a esquerda (medido na foto de corrida, 17/11).
          giro: (def && def.giro) || v.giro || 0,
          rodas: (def && def.rodas) || v.rodas || null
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
        item.vaoMotor = def.vaoMotor || null;   // vão do motor: número do palco, na ficha
        item.kg = def.massa;
        item.tracao = def.tracao || null;     // eixo motriz declarado no arquivo do carro
        item.redline = def.corte;
        item.marchas = def.marchas.slice();
        item.final = def.final;                        // diferencial da ficha, sem recalcular
        item.curva = def.curva;
        item.fisica = {
          mu: def.mu, cd: def.cd, area: def.area, roda: def.roda,
          dist_peso: def.dist_peso, h_cg: def.h_cg, entre_eixos: def.entre_eixos,
          awd: !!def.awd, mu_liso: def.mu_liso, slip_pico: def.slip_pico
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
    console.log('[BOOT] vitrine montada: ' + CATALOGO.length + ' itens');
    PRECO_MAX = Math.max(1, CATALOGO.reduce(function (a, c) { return Math.max(a, c.preco || 0); }, 0));
    etapa('antes carregaSave'); carregaSave(); etapa('depois carregaSave');
    etapa('antes fichas');
    CATALOGO.forEach(function (c) { aplicaFichaDoCarro(c); });
    etapa('depois fichas');

    if (window.SFX) { SFX.ligaUI(); }
    etapa('antes HUD.monta'); HUD.monta(document.body); etapa('depois HUD.monta');
    etapa('antes pintaGaragem'); pintaGaragem(); etapa('depois pintaGaragem');
    estado = 'garagem';
    $('garagem').classList.add('on');
    if (window.Carga && window.__pediuJogo) { window.__telaCarregando = true; Carga.entra(); } else $('carregando').classList.add('some');   // some ANTES do 3D: a tela responde de imediato
    etapa('antes api()'); window.__jogo = api(); etapa('depois api()');

    // ORDEM DO REGENTE (17/11): o 3D não pode travar a interface. O cenário entra num
    // segundo momento; sombra e resolução cheia só depois do primeiro quadro do laço.
    etapa('cena SINCRONA (teste de causa)');
    (function () {
      etapa('TIMEOUT DISPAROU');
      etapa('montaCena inicio'); montaCena(); etapa('montaCena fim');
      window.__renderer = renderer;   // orçamento de quadro/memória (QA e painel medem daqui)
      window.__camera = camera;       // QA: medir o quadro REAL com a câmera do jogo
      window.__cena = scene;          // QA: idem, para atribuir draw calls por parte
      // O carro da vitrine começa a carregar JÁ (antes do laço): o fetch e o decoder
      // do DRACO rodam enquanto a cena ainda está sendo montada, não depois dela.
      if (estado === 'garagem') { try { montaVitrine(); } catch (e) {} }
      if (querMotor()) { try { carregaCorpoDeTeste(); } catch (e) { falhou('motor:corpoTeste', e); } }
      setTimeout(qualInicia, 2500);   // sobe para o máximo; o medidor desce se não couber
      etapa('particulas inicio');
      // LIGADO (21/11, v6): sem este fio `queryMotorPendente` nunca virava true e o laço
      // nunca chamava montaMotor() — o motor montado era código morto.
      if (querMotor()) { queryMotorPendente = true; carregaMotorInternos(); montaMotor(); }
      carregaParticulas().then(function () { etapa('loop inicio'); loop(performance.now()); },
                              function () { loop(performance.now()); });
    })();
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

  // Cada etapa do boot deixa o nome em window.__bootEtapa. O carregador mostra esse nome
  // se o 3D não ficar pronto em 10 s — a reunião 01 decidiu que tela morta é proibida.
  // CRONÔMETRO (21/11): a etapa guarda também o milissegundo, porque a pergunta do dono
  // ("carga lenta") não se responde por impressão — `__etapas` dá o custo de cada bloco.
  function etapa(n) {
    window.__bootEtapa = n;
    try {
      if (!window.__etapas) window.__etapas = [];
      window.__etapas.push([Math.round(performance.now()), n]);
      if (window.__etapas.length > 200) window.__etapas.splice(0, 100);
    } catch (e) {}
    try { console.log('[BOOT] ' + n); } catch (e) {}
  }

  function falhaFatal(msg) {
    ultimoErro = msg;
    var b = $('carregando');
    if (b) { b.classList.remove('some'); b.innerHTML = '<div class="boot-err">' + msg + '</div>'; }
  }

  // ------------------------------------------------------- QUALIDADE ADAPTATIVA (17/11)
  // PROBLEMA MEDIDO (portão C3): com a cena montada a thread principal levava 1,0 a 1,8 s
  // para responder a um `1+1` e o quadro fechava a 1,0 fps — 362.780 triângulos, 63 draw
  // calls. O jogador clica e "nada acontece": não é handler morto (o clique direto troca de
  // tela), é a thread ocupada. No MacBook do dono o agravante é o Retina: dpr 2–3 = 4 a 9×
  // mais pixels, com sombra ligada.
  // Antes: qualidade subia por `setTimeout(2500)` e ficava lá para sempre, sem medir nada.
  // Agora: sobe para o máximo, MEDE o quadro real e desce sozinho o que não couber.
  // Orçamento 16,7 ms (60 fps). Acima de 22 ms desce um degrau; abaixo de 12 ms tenta subir.
  var QUAL = { nivel: 2, ms: 0, n: 0, soma: 0, estavel: 0, aplicado: null, historia: [] };
  // ORÇAMENTO DE PIXELS (22/11, "rodar em qualquer macbook"):
  // o cap de dpr em 1,6 não limita NADA num MacBook Retina 13" — 1.440×900 CSS × 1,6 dá
  // 2.304×1.440 = 3,3 M de pixels por quadro (8× um monitor comum), e o painel do Mac
  // ainda tem 2× isso de densidade. Placa integrada não fecha 60 fps nesse volume.
  // Agora a resolução é escolhida pelo ORÇAMENTO de pixels, não pelo dpr: o dpr cede até
  // o quadro caber em 2,1 M pixels (nível 2) ou 1,2 M (nível 1).
  var ORCAMENTO_PX = [0.75e6, 1.2e6, 2.1e6];

  function qualAplica() {
    if (!renderer) return;
    var orcamento = ORCAMENTO_PX[QUAL.nivel] || 1.2e6;
    var w = window.innerWidth || 1280, h = window.innerHeight || 720;
    var teto = QUAL.nivel >= 2 ? 1.6 : 1;
    var dpr = Math.min(window.devicePixelRatio || 1, teto);
    var px = w * h * dpr * dpr;
    if (px > orcamento) {                       // não cabe: cede resolução, não o desenho
      dpr = Math.max(0.6, Math.sqrt(orcamento / (w * h)));
      if (QUAL.nivel >= 2) dpr = Math.min(dpr, 1.6);
    }
    dpr = Math.round(dpr * 100) / 100;
    try {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h);
      renderer.shadowMap.enabled = QUAL.nivel >= 2;
    } catch (e) {}
    QUAL.aplicado = { nivel: QUAL.nivel, dpr: dpr, sombra: QUAL.nivel >= 2,
                      particulas: QUAL.nivel >= 1, ms: Math.round(QUAL.ms),
                      mpixels: +((w * dpr) * (h * dpr) / 1e6).toFixed(2) };
    window.__qualidade = QUAL.aplicado;
    QUAL.historia.push([Math.round(QUAL.ms), QUAL.nivel]);
    if (QUAL.historia.length > 20) QUAL.historia.shift();
    try { console.log('[QUAL] nivel ' + QUAL.nivel + ' ' + JSON.stringify(QUAL.aplicado)); } catch (e) {}
  }

  function qualMede(dt) {
    QUAL.soma += dt * 1000; QUAL.n++;
    if (QUAL.n < 40) return;                      // janela de 40 quadros
    QUAL.ms = QUAL.soma / QUAL.n; QUAL.soma = 0; QUAL.n = 0;
    // publica o número VIVO: sem isso o painel/QA só vê o valor da última troca de nível
    if (window.__qualidade) { window.__qualidade.ms = Math.round(QUAL.ms);
                              window.__qualidade.nivel = QUAL.nivel;
                              window.__qualidade.janelas = (window.__qualidade.janelas || 0) + 1;
                              // custo real de cena: sem isso "leve" é opinião
                              try {
                                var inf = renderer.info;
                                window.__qualidade.draw_calls = inf.render.calls;
                                window.__qualidade.triangulos = inf.render.triangles;
                                window.__qualidade.texturas = inf.memory.textures;
                                window.__qualidade.geometrias = inf.memory.geometries;
                              } catch (e) {} }
    if (QUAL.ms > 22 && QUAL.nivel > 0) {         // não cabe no orçamento: desce
      QUAL.nivel--; QUAL.estavel = 0; qualAplica();
    } else if (QUAL.ms < 12 && QUAL.nivel < 2) {  // folga: tenta subir (com histerese)
      if (++QUAL.estavel >= 3) { QUAL.nivel++; QUAL.estavel = 0; qualAplica(); }
    } else { QUAL.estavel = 0; }
  }

  function qualParticulas() { return QUAL.nivel >= 1; }
  function qualInicia() { qualAplica(); }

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
    // SONDA (21/11): cena e câmera abertas para inspeção por CDP/playwright. Sem isso
    // todo print de diagnóstico dizia "sem cena" e a única alternativa era adivinhar
    // qual objeto desenha a mancha preta do canto.
    try { window.__cena = scene; window.__camera = camera; window.__T = T; } catch (e) {}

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

    etapa('Pista.monta inicio'); var nAntes = scene.children.length; Pista.monta(scene); etapa('Pista.monta fim');
    // O cenário da pista inteiro (asfalto, torres, plateia, muro) fica guardado: na
    // garagem ele é desligado. MEDIDO no portão (17/11): 94.976 triângulos / 75 draw
    // calls com a câmera na origem — 1 quadro/s em swiftshader, e o carro da vitrine
    // levava 13 s só para ficar pronto porque a thread ficava presa desenhando pista
    // que a câmera do palco nem enxerga (o palco fica a 78 m atrás da largada).
    pistaGrp = scene.children.length > nAntes ? scene.children[nAntes] : null;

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
      vaoMotor: c.vaoMotor || null,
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
      h_cg: f.h_cg, entre_eixos: f.entre_eixos, awd: !!f.awd,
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
    item.vaoMotor = def.vaoMotor || null;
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
      awd: !!def.awd, mu_liso: def.mu_liso, slip_pico: def.slip_pico
    };
    var pk = Fisica.pico(item.curva), pw = Fisica.potPico(item.curva);
    item.tqNm = Math.round(pk.tq); item.tqRpm = pk.rpm;
    item.potHp = Math.round(pw.w / 745.7); item.potRpm = pw.rpm;
    item.potPorKg = +(item.potHp / item.kg).toFixed(3);
    return item;
  }

  // ---------------------------------------------------------------- TELA DE CARREGAMENTO
  // MEDIDO 17/11 (dono: "ficou sem carro nenhum na tela com a pista vazia por uns 30 s"):
  // o 3D subia sem nenhum aviso. Agora existe um véu com o estado real do carregamento,
  // que sai sozinho quando as DUAS carrocerias estão prontas.
  function mostraCarregando(txt) {
    var d = document.getElementById('carregando');
    if (!d) {
      d = document.createElement('div');
      d.id = 'carregando';
      d.innerHTML = '<div class="cg-t">CARREGANDO</div><div class="cg-s"></div>' +
                    '<div class="cg-b"><i></i></div>';
      document.body.appendChild(d);
    }
    var sub = d.querySelector('.cg-s');
    if (sub && txt) sub.textContent = txt;
    d.style.opacity = '1';
    d.style.display = 'flex';
  }
  function escondeCarregando() {
    var d = document.getElementById('carregando');
    if (!d) return;
    d.style.opacity = '0';
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 260);
  }

  // ---------------------------------------------------------------- motor montado
  // Ordem do dono 21/11: "a posição do motor tem que ficar correta nos veículos". O VÃO é
  // medido pelo PALCO (vaos-motor.js) e chega gravado como `vaoMotor` na ficha do carro.
  // Aqui NÃO se mede vão: só se posiciona. Monta apenas em `?ver=motor` — a corrida não
  // paga draw call. Carro sem `vaoMotor` fica SEM motor: não se inventa posição.
  function querMotor() {
    return /(^|[?&])ver=motor(&|$)/.test(String((window.location && location.search) || ''));
  }

  function carregaMotorInternos() {
    if (window.construirInternos) return Promise.resolve(true);
    return new Promise(function (pronto) {
      var sc = document.createElement('script');
      sc.src = 'motor-internos.js';
      sc.onload = function () { pronto(!!window.construirInternos); };
      sc.onerror = function () { pronto(false); };
      document.head.appendChild(sc);
    });
  }

  var motorMontado = null, queryMotorPendente = false;
  // VISTA DE TESTE (ordem do regente 21/11, v7): `?ver=motor&carro=<id>` carrega o corpo
  // desse carro para medir o mount SEM passar pela seleção e SEM gravar em save.carro.
  // Não é fluxo de jogador: só existe junto com `ver=motor`.
  function carroDeTeste() {
    // PISTA LIVRE (21/11): na rodovia o `?carro=<id>` também vale — é assim que o print
    // da Rota 66 escolhe o corpo, em vez de cair no save e fotografar sempre o ej25.
    if (!querMotor() && !LIVRE) return null;
    var m = /[?&]carro=([a-z0-9_]+)/i.exec(String((window.location && location.search) || ''));
    return (m && porId[m[1]]) ? m[1] : null;
  }

  function carregaCorpoDeTeste() {
    var id = carroDeTeste();
    if (!id) return null;
    var c = porId[id];
    if (!c || c.semCarro) return null;
    // MEDIDO (21/11): `carroJog.pronto` já era true porque a VITRINE monta um corpo antes —
    // comparar com `modeloDeId` é o que garante que o corpo em cena é o PEDIDO (era o ej25
    // com o motor da ferrari em cima: motor no lugar errado).
    // Só recarrega se o corpo em cena é de OUTRO carro. Usar `!pronto` aqui recriava o
    // corpo todo quadro (pronto=false a cada carregaCarros) e o carro nunca terminava de
    // carregar — medido 21/11: calls 3, tris 6, corpoPronto false para sempre.
    if (!carroJog || modeloDeId !== id) carregaCarros(c, escolheRival(c));
    return id;
  }
  function montaMotor() {
    if (!querMotor() || !window.construirInternos) return null;
    var c = porId[carroDeTeste() || save.carro || carroAtualId];
    if (!c || !c.vaoMotor || !carroJog || !carroJog.pronto || !carroJog.grupo) return null;
    if (motorMontado) return motorMontado;
    var v = c.vaoMotor;
    var G = window.construirInternos({ motor: c.motor || c.id, bloco: 'off' });
    G.position.set(v.x || 0, v.y || 0, v.z || 0);
    if (v.ang) G.rotation.y = v.ang * Math.PI / 180;
    if (v.esc) G.scale.setScalar(v.esc);
    G.name = 'motor-montado';
    carroJog.grupo.add(G);
    motorMontado = G;
    if (window.__logMotor) window.__logMotor.push([c.id, v.x, v.y, v.z, v.ang || 0, v.esc || 1]);
    return G;
  }

  function prepara(id) {
    var c = porId[id];
    if (!c) return;
    if (!temCarro(id)) { pintaGaragem(); return; }      // carro trancado nao corre
    carroAtualId = id;
    save.carro = id; gravaSave();                       // carro escolhido persiste
    pagoNestaCorrida = null;
    var r = SOLO ? null : escolheRival(c);
    $('garagem').classList.remove('on');
    $('hud').classList.add('on');
    // a corrida volta a ver a pista inteira e a dispensa o palco
    if (pistaGrp) pistaGrp.visible = true;
    if (palcoGaragem) palcoGaragem.visible = false;

    fis = criaFisicaDe(c);
    fisAdv = r ? criaFisicaDe(r) : null;      // SOZINHO: sem rival (nem física, nem malha)
    aplicaCaixa(fis, c);
    if (fisAdv) aplicaCaixa(fisAdv, r);
    // A FICHA MANDA por cima do cálculo: o diferencial vem do arquivo do carro
    // (ferrari final 5,14 · corvette final 3,42), sem recalcular nada.
    if (c.final) fis.cfg.final = Math.max(2.2, Math.min(9.0, c.final));
    if (fisAdv && r.final) fisAdv.cfg.final = Math.max(2.2, Math.min(9.0, r.final));
    fis.reinicia(); if (fisAdv) fisAdv.reinicia();
    // DINÂMICA DA CARROÇERIA: calibrada uma vez por carro, com a ficha do carro escolhido
    // (massa, entre-eixos, hcg, distribuição). Vem do /_lab-inercia.
    if (window.Inercia) { Inercia.de('jog').cfg(c); Inercia.de('adv').cfg(r || c); }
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
    Cameras.usa(LIVRE ? 'rodovia' : 'lado', true);
    if (LIVRE) tVerde = 0;   // no modo livre a luz já está aberta: sem reação a medir

    // RACHA ONLINE (22/11): sem sala ainda, o semáforo NÃO corre — fica preso em 'pre'
    // (esperaOnlineAte bem no futuro). Quando o servidor parear, `onlineLargada()` troca
    // por um instante real e o verde cai igual nos dois carros.
    onlineLargadaEm = 0;
    if (ONLINE) {
      // Se a sala JÁ existe, o instante do verde é o que o servidor mandou — não um novo
      // "daqui a 1 h". Sem isso, toda re-preparação (o HUB re-monta a garagem) jogava a
      // largada para o futuro e o racha ficava preso em 'largada' (medido com 2 navegadores).
      esperaOnlineAte = (window.Online && Online.startAt) ? Online.startAt : (Date.now() + 3600000);
      if (window.Online) {
        if (!Online.ativo) { Online.liga(c.id); Online.procura(402); }
        HUD.mensagem('Racha online · procurando adversário…', 'aviso', 6000);
      } else {
        esperaOnlineAte = 0;
        HUD.mensagem('online indisponível nesta página', 'aviso', 4000);
      }
    } else {
      esperaOnlineAte = 0;
    }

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
  // MEDIDO (17/11, M1): o prefixo `codigo:` e o caminho completo tem de passar INTACTOS.
  // Antes, "codigo:ej25" virava "/models/codigo:ej25.glb" -> 404, e o corpo em codigo nunca
  // entrava em cena (pista.js:953 so reconhece a chave depois de `codigo:`).
  function urlCarroceria(arquivo) {
    var a = String(arquivo || '');
    if (a.indexOf('codigo:') === 0) return a;          // corpo em codigo (carrocerias-<id>.js)
    if (a.indexOf('/') === 0) return a;                 // caminho completo: .glb ou .gltf
    if (/\.(glb|gltf)$/i.test(a)) return '/models/' + a;
    return '/models/' + a + '.glb';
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
    motorMontado = null;    // corpo novo = motor novo (se houver vão)
    // MEDIDO 21/11 (probe_net.py): `modeloDeId` era gravado só na linha ~922, DEPOIS da
    // malha entrar em cena. Enquanto o GLB carregava, toda chamada de
    // `carregaCorpoDeTeste()` via `modeloDeId !== id` e disparava OUTRA `carregaCarros`,
    // que descartava a anterior e recomeçava. Resultado medido: `glb jogador pedido` 3×,
    // o download só começava 4 s depois do primeiro pedido e o carro fechava em 13,6 s.
    // Intenção declarada aqui: quem pediu este carro é este carro. Se o load falhar,
    // `carroJog` fica sem malha e a próxima chamada recarrega (o `!carroJog` cobre).
    modeloDeId = c.id;
    var cn = c.carroceria, rn = (r && r.carroceria) || cn;
    var uJog = urlCarroceria(cn.arquivo), uAdv = urlCarroceria(rn.arquivo);
    // TRAVA DE CORPO EM VOO (21/11, medido em probe_net.py): `abreExposicao()` (linha
    // ~1154) e `carregaCorpoDeTeste()` testavam `!carroJog.pronto`, que é FALSE durante a
    // carga — então, enquanto o GLB baixava, cada chamada descartava o corpo em voo e
    // recomeçava do zero. Medido: `glb jogador pedido` 3× (1947, 5052, 5054 ms), download
    // só começava em 5693 ms e o carro fechava em 14,5 s com 32 ms de rede.
    // Aqui: se o MESMO arquivo já está em voo, não descarta e não recomeça — só confirma
    // de quem é o corpo e sai.
    if (carroJog && !carroJog.pronto && urlCarregando === uJog) return;
    urlCarregando = uJog;
    if (carroJog) { descartaCarro(carroJog, uJog, uAdv); carroJog = null; }
    if (carroAdv) { descartaCarro(carroAdv, uAdv, uJog); carroAdv = null; }

    etapa('glb jogador pedido ' + uJog);          // cronômetro: começa o download do corpo
    carroJog = Pista.montaCarro(scene, uJog, {
      comprimento: cn.comprimento,
      giroExtra: ((cn.giro || 0) * Math.PI) / 180,   // 180° por carro, medido na tela
      rodas: cn.rodas || null,                       // roda modular (F1)
      // ORDEM 17/11: o carro chega SEM roda. A roda original é grátis, mas tem de ser
      // escolhida/montada pelo jogador (é o tutorial do fluxo, como no Drag Racer V3).
      montarRodas: save.rodas === 'original',
      ao: function (info) {
        etapa('glb jogador chegou');              // cronômetro: malha em cena, antes da tinta
        pintaCarro(info, cn.cor);
        etapa('glb jogador pintado');             // cronômetro: fim da tinta por pixel
        // dimensões medidas da malha em cena → os takes deixam de cair dentro do carro
        if (info && info.caixa && window.Cameras && Cameras.setCarro) {
          var t = info.caixa.getSize(new T.Vector3());
          Cameras.setCarro({ comp: Math.max(t.x, t.z), larg: Math.min(t.x, t.z), alt: t.y });
        }
      }
    });
    // PISTA LIVRE NÃO TEM RIVAL (21/11, item 2 do dono: "carga lenta"): medido com
    // __etapas, dos 9 s até a pista ficar jogável, 7,5 s eram o .glb do carro — e o
    // jogo carregava DOIS corpos (jogador + rival). Na rodovia não existe rival, então
    // ele não é baixado nem parseado. Todos os usos de `carroAdv` no arquivo já são
    // null-safe (linhas 1150, 1227, 1253, 1587, 1699, 1769), então `null` aqui é seguro.
    // a sombra e o id do modelo são do JOGADOR: têm de existir mesmo sem rival
    if (!sombraJog) sombraJog = Pista.sombra(scene, 2.6);
    modeloDeId = c.id;
    if (LIVRE) {
      try { console.log('[BOOT] pista livre: rival nao carregado (' + uAdv + ')'); } catch (e) {}
      return;
    }
    carroAdv = Pista.montaCarro(scene, uAdv, {
      comprimento: rn.comprimento,
      giroExtra: ((rn.giro || 0) * Math.PI) / 180,
      ao: function (info) { pintaCarro(info, rn.cor); }
    });
    if (!sombraAdv) sombraAdv = Pista.sombra(scene, 2.6);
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

  // MEDIDO (17/11, M2): os GLBs do Sketchfab (bmw/audi/supra/ls/impreza) vêm com
  // metalness 1 e SEM envMap — no three.js isso renderiza PRETO (só há luz direta).
  // O carro estava modelado e parecia um borrão preto. Aqui o metal é limitado a 0,35 e o
  // roughness tem piso 0,35: a pintura volta a ler com a luz do palco, sem tocar no vidro.
  function ajustaMetal(grupo) {
    if (!grupo) return 0;
    var n = 0;
    grupo.traverse(function (m) {
      if (!m.isMesh || !m.material) return;
      var mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach(function (mat) {
        if (!mat || mat.metalness === undefined) return;
        if (mat.envMap) return;                       // já tem reflexo: não mexe
        if (mat.metalness > 0.35) { mat.metalness = 0.35; n++; }
        if (mat.roughness !== undefined && mat.roughness < 0.35) mat.roughness = 0.35;
        mat.needsUpdate = true;
      });
    });
    return n;
  }

  function pintaCarro(info, cor) {
    // MEDIDO 17/11: o `ao` do Pista.montaCarro pode chegar DEPOIS de o carro ter sido
    // descartado (troca de carro durante o load) — `info.grupo` já é null e o pintaCarro
    // estourava com TypeError, abortando o callback e deixando o carro fora de cena.
    if (!info || !info.grupo) return;
    ajustaMetal(info.grupo);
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
  // ---- RAIO-X
  var raioX = false;
  function aplicaRaioX() {
    if (!carroJog || !carroJog.grupo) return;
    carroJog.grupo.traverse(function (n) {
      if (!n.isMesh || !n.material) return;
      var mats = Array.isArray(n.material) ? n.material : [n.material];
      mats.forEach(function (m) {
        if (!m || !m.color) return;
        if (!m.__raiX) m.__raiX = { t: m.transparent, o: m.opacity, d: m.depthWrite };
        if (raioX) { m.transparent = true; m.opacity = 0.2; m.depthWrite = false; }
        else { m.transparent = m.__raiX.t; m.opacity = m.__raiX.o; m.depthWrite = m.__raiX.d; }
        m.needsUpdate = true;
      });
      if (n.name && /rod|wheel|rim|tire/i.test(n.name)) n.castShadow = !raioX;
    });
  }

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
    // RAIO-X (X): a carroceria vira casca translúcida para ver a mecânica por dentro.
    // Regra do GPT (17/11): opacidade 0,20, depthWrite OFF, só no carro do jogador,
    // e a sombra da casca desligada nesse modo.
    else if (k === 'x' || k === 'X') {
      raioX = !raioX;
      aplicaRaioX();
      HUD.mensagem('RAIO-X ' + (raioX ? 'ligado' : 'desligado'), 'info', 1200);
    }
    else if (k === 'c' || k === 'C') {
      var nomes = Cameras.nomes();
      var i = nomes.indexOf(Cameras.atual);
      planoFixado = nomes[(i + 1) % nomes.length];
      dirAuto = false;
      Cameras.usa(planoFixado);
      if (window.SFX) SFX.toca('camera');
      HUD.mensagem('câmera: ' + planoFixado, 'info', 1200);
    }
    else if (k === '1' || k === '2' || k === '3' || k === '4') {
      var planos = ['lado', 'ladoBaixo', 'capo', 'cockpit'];
      planoFixado = planos[+k - 1]; dirAuto = false;
      Cameras.usa(planoFixado);
      HUD.mensagem('câmera: ' + planoFixado, 'info', 1000);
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
    // o palco da exposição substitui a vitrine da garagem: pista e palco se alternam
    if (pistaGrp) pistaGrp.visible = false;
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
      setTimeout(function () { Cameras.usa('lado'); }, 1100);
    }
    if (!cortes.patinou && s.patinando && s.v > 2 && s.v < 22) {
      cortes.patinou = 1;
      Cameras.usa('rodas');
      setTimeout(function () { Cameras.usa('lado'); }, 1700);
    }
    if (!cortes.troca && s.marcha >= 3 && s.emTroca <= 0) {
      cortes.troca = 1;
      Cameras.usa('rasante');
      Cameras.sacode(0.35);
      setTimeout(function () { Cameras.usa('lado'); }, 2600);
    }
    if (!cortes.troca2 && s.marcha >= 5) {
      cortes.troca2 = 1;
      Cameras.usa('paralela');
      setTimeout(function () { Cameras.usa('lado'); }, 2200);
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
    // prova da rodovia (sonda `&dirigir=1`): pisado até o fim para o print mostrar o
    // carro andando e o trânsito chegando perto. Sem tecla e sem este gancho, 0%.
    if (LIVRE && dirLivre) pedalAlvo = 1;
    var taxa = teclasGas ? 1 / 0.12 : 1 / 0.22;
    pedal += Math.max(-taxa * dt, Math.min(taxa * dt, pedalAlvo - pedal));
    pedal = Math.max(0, Math.min(1, pedal));

    if (estado === 'largada') {
      // GUARDA CONTRA NaN: se arv.t virasse NaN, toda comparacao dava falso e a arvore
      // nunca abria — o jogo ficava preso em 'largada' para sempre. Agora o contador e'
      // sempre um numero valido, e a fase tem histerese propria.
      var dts = (dt > 0 && dt < 1) ? dt : 0.002;
      if (!(arv.t >= 0)) arv.t = 0;
      // TRAVA DE PRONTIDÃO (17/11, relato do dono: "a primeira corrida começou sem o
      // adversário porque o modelo ainda não tinha carregado"). A árvore só COMEÇA a
      // contar quando as duas carrocerias estão em cena: sem isto o jogador largava
      // contra um rival invisível.
      var prontoJ = !!(carroJog && carroJog.pronto);
      var prontoA = !!(carroAdv && carroAdv.pronto);
      window.__pronto = { cenario: !!window.__cena, veiculo: prontoJ, rodas: !!(carroJog && carroJog.pronto), adversario: prontoA };
      if (!prontoJ || (!prontoA && !LIVRE)) {
        mostraCarregando(prontoJ ? 'montando o adversário…' : 'montando o seu carro…');
        if (!window.__esperaProntidao) {
          window.__esperaProntidao = { jogador: prontoJ, rival: prontoA, quando: Date.now() };
          HUD.mensagem('carregando os carros…', 'info', 1500);
        }
        return;
      }
      if (window.__esperaProntidao) {
        window.__esperaProntidao.ms = Date.now() - window.__esperaProntidao.quando;
        window.__esperaProntidao = null;
      }
      escondeCarregando();

      // ---- PISTA LIVRE (21/11): a prontidão dos dois carros é o único portão que
      // importa. Cumprido, NÃO existe árvore para esperar: pula direto para 'corrida',
      // apaga as luzes da torre e libera a tela de carga. MEDIDO antes: sem este
      // atalho a tela ficava em "levantando o cenário 0%" para sempre, porque
      // `window.__pronto` só era publicado dentro do galho de 'largada'.
      if (LIVRE) {
        estado = 'corrida'; tVerde = 0;
        arv.fase = 'apagada'; arvPista = 'apagada';
        // Na rua livre não existe adversário: o rival da largada some da cena (senão ele
        // fica parado na outra faixa parecendo quebrado).
        try { if (carroAdv) { if (carroAdv.grupo) carroAdv.grupo.visible = false; if (carroAdv.obj) carroAdv.obj.visible = false; } } catch (e) {}
        try { Pista.arvoreEstado('apagada'); } catch (e) {}
        HUD.arvore('apagada');
        // ---- ARENA FORA v2 (21/11, item 1 do dono: a cunha preta do canto).
        // A régua antiga ("folha com z < -12,2") deixou passar exatamente o que aparecia:
        // mastros de luz a 11 m da pista com 15 m de altura, a cobertura da arquibancada
        // (z=-12,1, no limite da régua) e o grupo de 22 peças que atravessa a pista.
        // Régua nova, medida no bbox de cada GRUPO DE TOPO da pista:
        //   ARENA = grupo que passa de 3,5 m de altura.
        // Fica de pé só o que é rodovia: chão, asfalto, faixas e rail (tudo abaixo de 1,1 m).
        try {
          var fora = 0, _bb = new THREE.Box3();
          (Pista.grupo.children || []).slice().forEach(function (o) {
            if (!o) return;
            // sprite antes do bbox: billboard pode medir vazio e escaparia da régua
            if (o.isSprite) { o.visible = false; fora++; return; }
            _bb.setFromObject(o);
            if (_bb.isEmpty()) return;
            // SPRITES: os 30 bonecos da plateia são billboards de 4,5 m que só pegam
            // altura depois (no cleanup ainda mediam menos), e no print viravam
            // retângulos pretos sobre o rail. Sprites na pista = plateia/fumaça: fora.
            if (_bb.max.y > 3.5) { o.visible = false; fora++; }
          });
          try { (Pista.plateiaBlocos || []).forEach(function (o) { o.visible = false; fora++; }); } catch (e2) {}
          if (Pista.arvore) Pista.arvore.visible = false;
          // pilhas de pneu do rail: mobília de arena, ficavam a 0,9 m do rail e liam
          // como mancha preta no print da rodovia (pista.js: Pista.pneus).
          if (Pista.pneus) { Pista.pneus.visible = false; fora++; }
          Pista.__arenaFora = fora;
          try { console.log('[LIVRE] arena fora: ' + fora + ' grupos'); } catch (e8) {}
        } catch (e) { try { console.log('[LIVRE] falha ao tirar a arena: ' + e); } catch (e9) {} }
        // ---- ROTA 66 (21/11): em vez de um plano de areia novo — que MEDIDAMENTE cobria
        // o asfalto e a faixa de largada (o print de v=70/71/72 saiu sem pista nenhuma) —
        // pinta de areia o chão que a própria pista já tem (as duas faixas de 0x171a1c e
        // 0x14171a). Zero malha nova, zero risco de sobreposição.
        try {
          var pintou = 0;
          Pista.grupo.traverse(function (o) {
            if (!o.isMesh || !o.material || !o.material.color) return;
            var h = o.material.color.getHex();
            if (h === 0x171a1c || h === 0x14171a) {
              o.material.color.setHex(0xC8A46B);
              o.material.roughness = 0.98;
              o.material.needsUpdate = true;
              pintou++;
            }
          });
          scene.background = new THREE.Color(0xE6D7BE);
          // NÉVOA CURTA (21/11): com far=640 o print mostrava o FIM do asfalto (L1=1100 m)
          // como uma linha preta no horizonte. Com far=300 o asfalto se perde na poeira e a
          // rodovia lê como infinita — e ninguém vê o transito sumir, porque ele vive a
          // menos de 250 m do jogador.
          if (scene.fog) { scene.fog.color.setHex(0xE3D2B4); scene.fog.near = 45; scene.fog.far = 300; }
          else scene.fog = new THREE.Fog(0xE3D2B4, 45, 300);
          scene.traverse(function (o) {
            if (o.isDirectionalLight) { o.color.setHex(0xFFEBC7); o.intensity = 1.9; o.position.set(-60, 70, 40); }
            if (o.isHemisphereLight) { o.color.setHex(0xFFE9C9); o.intensity = 0.7; }
          });
          Pista.__areia = pintou;
        } catch (e) {}
        if (window.Carga) { try { Carga.sai(); } catch (e) {} }
        Cameras.usa('rodovia', true);
        return;
      }
      arv.t += dts;
      // LARGADA SINCRONIZADA (racha online, 22/11): o servidor manda o instante da luz
      // verde (`startAt`). Nada de semáforo correndo enquanto o adversário ainda não está
      // na linha — segura a árvore em 'pre' até faltar 2,4 s (a duração do próprio semáforo),
      // assim o verde cai no mesmo relógio para os dois.
      if (esperaOnlineAte) {
        var falta = (esperaOnlineAte - Date.now()) / 1000;
        if (falta > 2.4) { arv.t = 0; HUD.arvore('pre', 0); return; }
        if (falta <= 2.4) {
          if (onlineLargadaEm === 0) { onlineLargadaEm = esperaOnlineAte; arv.t = 2.4 - falta; }
          else arv.t = 2.4 - Math.max(0, falta);
        }
      }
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
    // CÂMBIO AUTOMÁTICO DO JOGADOR (17/11, medido no navegador em iPhone emulado):
    // com o acelerador por toque e SEM botão de marcha, o carro ficava travado em 1ª a
    // 61,9 km/h e o ET ia para 39,9 s — o rival trocava, o jogador não. Agora, quando o
    // carro declara `modos.automatico` (ou quando o aparelho é só toque, sem teclado),
    // a marcha sobe no ponto de troca da ficha.
    var carroJ = porId[carroAtualId];
    var autoJ = corrida && fis && carroJ &&
      ((carroJ.modos && carroJ.modos.automatico === true) || soToque);
    if (autoJ && fis.s.emTroca <= 0 && fis.s.marcha < fis.cfg.marchas.length &&
        fis.s.rpm > fis.cfg.trocaEm[fis.s.marcha - 1]) {
      pedidoMarcha = fis.s.marcha + 1;
    }
    var ent = { pedal: corrida || estado === 'largada' ? pedal : 0, nitro: nitro && corrida, emb: embreagem };
    if (pedidoMarcha !== null && corrida) { ent.marchaAlvo = pedidoMarcha; pedidoMarcha = null; if (window.SFX) SFX.toca('marcha'); }
    if (nitro && !nitroAnt && corrida && window.SFX) SFX.toca('nitro');
    nitroAnt = nitro;
    var antes = { marcha: fis.s.marcha, patinando: fis.s.patinando };
    fis.passo(dt, ent);

    // ---- TRÂNSITO DA RODOVIA (modo livre): carros de verdade na pista, no mesmo
    // sentido, reciclados à frente do jogador. A malha e a colisão saem do mesmo
    // passo (TRANSITO.passo) — nenhum carro fantasma, nenhum carro "decorativo".
    if (LIVRE) {
      if (!transitoLigado && scene && window.TRANSITO) {
        try {
          TRANSITO.init(scene, Pista.P);
          // rodovia livre = comboio perto (medido: sem isto o carro mais próximo ficava
          // a 171 m e o print saía com a pista vazia)
          try { TRANSITO.denso(true); } catch (e0) {}
          TRANSITO.ligado(true);
          TRANSITO.reinicia(fis.s.x);
          transitoLigado = true;
        } catch (e) {}
      }
      if (transitoLigado) {
        try {
          TRANSITO.passo(dt, {
            x: fis.s.x, v: fis.s.v, zBase: Pista.P.ZJOG,
            rival: fisAdv ? { x: fisAdv.s.x } : null,
            correndo: estado === 'corrida'
          });
        } catch (e) {}
      }
      Cameras.usa('rodovia');   // perseguição permanente: não existe take no modo livre
    }    if (fis.s.marcha !== antes.marcha) Cameras.sacode(0.22);
    if (fis.s.patinando) Pista.soltaFumaca(fis.s.x - 1.4, Pista.P.ZJOG, Math.min(1, fis.s.slip * 2.2));
    // ---- PARTÍCULAS: a fumaça lê o DADO da física (nada inventado, nada duplicado por
    // quadro). `s` é o mesmo estado que fisica.js publica: slip, patinando, v, rpm, marcha.
    if (window.Particulas && Particulas.atualiza && qualParticulas()) {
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

    // RACHA ONLINE (22/11): com sala aberta o rival NÃO é simulado aqui — a posição vem do
    // servidor (`rival{dist}`) a cada ~90 ms. A física dele continua rodando só para som e
    // roda; o que manda na tela e na chegada é o número do servidor.
    if (window.Online && Online.ativo && fisAdv) {
      var on = Online.passo(fis.s.x, fis.s.v * 3.6);
      if (on.dist > 0.5 || on.largou) fisAdv.s.x = on.dist;
      if (fisAdv.s.x >= dist && fis.s.x < dist) { /* rival cruzou antes */ }
    }
    // chegada
    if (estado === 'corrida' && !LIVRE && fis.s.x >= dist) {
      estado = 'fim';
      fimDeCorrida = true;
      tFim = tVerde;
      termina();
    }
    // o rival chegando depois nao muda nosso tempo, mas fecha a corrida
    if (estado === 'corrida' && fisAdv && fisAdv.s.x >= dist) { /* rival ja chegou */ }
  }

  var reacao = null;
  var nomeRival = null;          // apelido do adversário no racha online (22/11)
  var resultadoOnline = null;    // veredito do servidor para a sala online
  var esperaOnlineAte = 0;       // instante (ms) do verde mandado pelo servidor
  var onlineLargadaEm = 0;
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
    // racha online: manda o tempo para o servidor decidir o vencedor da sala
    if (window.Online && Online.ativo) { try { Online.termina(et); } catch (e) {} }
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
    // CINEMÁTICA DE CHEGADA (direção do GPT, 17/11): o texto NÃO entra no instante do
    // cruzamento. 0–0,65 s mantém a câmera de corrida, 0,65–1,65 corte para lateral baixa,
    // 1,65–2,4 plano traseiro 3/4, e o resultado entra em 2,0 s com o carro ainda em cena.
    Cameras.usa('chegada');
    var resCine = resultado;
    setTimeout(function () {
      if (resultado !== resCine || estado !== 'fim') return;
      HUD.resultado(resCine);
    }, 600);   // GPT: 0,6 s já mostra o carro cruzando e a câmera lateral assume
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
      // PARA-CHOQUE NA LINHA (17/11, ordem do dono: "carros começando fora da linha de
      // largada"). O modelo é centrado na origem, então desenhar o grupo em s.x deixava
      // METADE DO CARRO à frente da linha. Agora o centro recua meio comprimento: o nariz
      // (que aponta +X) começa exatamente na linha e cruza a meta junto com o tempo.
      g.position.set(fis.s.x - (carroJog.comp || 4.5) / 2, 0, P.ZJOG);
      // ASSENTA/EMPINA — agora com o modelo do /_lab-inercia (arfagem 1 GDL + heave).
      // O que havia aqui era `pitch = -ax*0.006` com clamps −0,09/+0,075: número mágico e com
      // o SINAL INVERTIDO (acelerar afundava o nariz, frear levantava) — exatamente o defeito
      // que o dono apontou no lab e que foi corrigido lá com theta positivo.
      var inj = window.Inercia ? Inercia.de('jog').passo(dt, fis.s) : null;
      g.rotation.set(0, 0, 0);
      if (inj) {
        g.position.y = inj.yTela();     // 1,15·sin(phi) + zs·3,0 — a fórmula do lab (:858-860)
        g.rotateZ(inj.phi);             // phi > 0 = nariz para cima (aceleração)
      }
      // trepidacao do motor
      g.position.y += Math.sin(relogio * 62) * 0.0016 * Math.min(1, fis.s.rpm / 5000);
      Pista.giraRodas(carroJog, fis.s.wRoda * dt);
      if (sombraJog) sombraJog.position.set(fis.s.x, 0.02, P.ZJOG);
    }
    // SOZINHO: não existe rival. A malha do adversário é criada pelo mesmo caminho do
    // jogador (`carregaCarros` reaproveita a URL), mas `fisAdv` é null — sem este `&& fisAdv`
    // o laço estourava "reading 's' of null" 18× por segundo e CONGELAVA a corrida
    // (medido: 329 erros em 18 s, jogo travado em 'garagem').
    // E sem esconder a malha ela ficava PARADA NA ORIGEM, sobreposta ao carro do jogador
    // (visto no print fluxo_5_corrida.png: dois Audis um dentro do outro).
    if (carroAdv && !fisAdv) {
      try { carroAdv.grupo.visible = false; if (sombraAdv) sombraAdv.visible = false; } catch (e) {}
    }
    if (carroAdv && carroAdv.pronto && fisAdv) {
      var g2 = carroAdv.grupo;
      g2.position.set(fisAdv.s.x - (carroAdv.comp || 4.5) / 2, 0, P.ZADV);
      g2.rotation.set(0, 0, 0);
      if (window.Inercia) {
        var ina = Inercia.de('adv').passo(dt, fisAdv.s);
        g2.position.y = ina.yTela();
        g2.rotateZ(ina.phi);
      }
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

  // ---------------------------------------------------------- enquadramento
  // ORDEM DO REGENTE (17/11): o portão mede `window.__expo3d` e ele só existia dentro
  // do estado 'exposicao'. O caminho que o dono faz (ENTRAR > Garagem > VER EM 3D)
  // para na garagem — então o medidor lia null e a área do carro no quadro nunca era
  // provada. Correção: TODA cena que mostra o carro publica o mesmo objeto, com número
  // real: câmera, posição do carro, `comp` medido no GLB, `dist` e `fov`.
  //   areaFrac = a MESMA conta do portão (1,2 m de altura x comprimento, fov vertical)
  //   areaPct  = a caixa do carro projetada no plano da tela (geometria, não chute)
  function areaCaixaNoQuadro() {
    if (!carroJog || !carroJog.pronto || !carroJog.caixa || !camera) return null;
    var c = carroJog.caixa, g = carroJog.grupo;
    g.updateMatrixWorld();
    camera.updateMatrixWorld();
    var m = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    var v = new T.Vector3(), minx = 9, maxx = -9, miny = 9, maxy = -9, i, j, k;
    for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) for (k = 0; k < 2; k++) {
      v.set(i ? c.max.x : c.min.x, j ? c.max.y : c.min.y, k ? c.max.z : c.min.z);
      v.applyMatrix4(g.matrixWorld).applyMatrix4(m);
      if (!isFinite(v.x) || !isFinite(v.y)) return null;      // atrás da câmera: não mede
      if (v.x < minx) minx = v.x; if (v.x > maxx) maxx = v.x;
      if (v.y < miny) miny = v.y; if (v.y > maxy) maxy = v.y;
    }
    var w = (maxx - minx) / 2, h = (maxy - miny) / 2;         // NDC -1..1 -> fração do quadro
    if (!(w > 0) || !(h > 0)) return null;
    return 100 * Math.min(1, w) * Math.min(1, h);
  }

  function publicaEnquadramento(nome) {
    if (!camera) return null;
    var tem = !!(carroJog && carroJog.pronto);
    var p = tem ? carroJog.grupo.position : null;
    var comp = tem ? (carroJog.comp || 4.5) : 0;
    var alvo = new T.Vector3(p ? p.x : 0, 0.78, p ? p.z : 0);
    var dist = camera.position.distanceTo(alvo);
    var alto = 2 * dist * Math.tan(camera.fov * Math.PI / 360);
    var asp = camera.aspect || 1.6;
    var areaFrac = (alto > 0.01 && comp > 0) ? 100 * (1.2 / alto) * (comp / (alto * asp)) : null;
    var o = {
      estado: nome,
      cam: [+camera.position.x.toFixed(2), +camera.position.y.toFixed(2), +camera.position.z.toFixed(2)],
      carro: p ? [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)] : null,
      comp: +comp.toFixed(2),
      dist: +dist.toFixed(2),
      fov: +camera.fov.toFixed(1),
      aspect: +asp.toFixed(2),
      areaPct: (function () { var a = areaCaixaNoQuadro(); return a === null ? null : +a.toFixed(1); })(),
      areaFrac: areaFrac === null ? null : +areaFrac.toFixed(1)
    };
    window.__expo3d = o;
    return o;
  }

  // ---------------------------------------------------------- vitrine da garagem
  // MEDIDO (portão 17/11): na garagem a cena era renderizada com a câmera parada na
  // origem e NENHUM carro em cena — 0% de carro no quadro, e o 3D não mostrava nada.
  // Agora o carro do save entra na cena assim que o 3D existe (depois do 1o quadro,
  // nunca antes: o boot não paga essa conta) e uma câmera de vitrine o enquadra a
  // comp*2,45 m com fov 30 — a mesma conta que a exposição já usava.
  var tVitrine = 0;
  function montaVitrine() {
    if (carroJog) return !!(window.__vitrine = { estado: 'pedido', pronto: !!carroJog.pronto });
    var c = porId[save.carro] || CATALOGO.filter(function (x) { return x.jogavel; })[0];
    if (!c || !c.carroceria) return !!(window.__vitrine = { estado: 'sem carro', id: save.carro || null });
    var cn = c.carroceria;
    carroJog = Pista.montaCarro(scene, urlCarroceria(cn.arquivo), {
      comprimento: cn.comprimento,
      giroExtra: ((cn.giro || 0) * Math.PI) / 180,   // 180° por carro, medido na tela
      rodas: cn.rodas || null,                       // roda modular (F1)
      // ORDEM 17/11: o carro chega SEM roda. A roda original é grátis, mas tem de ser
      // escolhida/montada pelo jogador (é o tutorial do fluxo, como no Drag Racer V3).
      montarRodas: save.rodas === 'original',
      ao: function (info) { try { pintaCarro(info, cn.cor); } catch (e) { console.warn('pintaCarro falhou', e); } }
    });
    if (!sombraJog) sombraJog = Pista.sombra(scene, 2.6);
    modeloDeId = c.id;
    window.__vitrine = { estado: 'carregando', id: c.id, url: urlCarroceria(cn.arquivo) };
    return false;
  }

  function vitrine(dt) {
    tVitrine += (dt > 0 && dt < 1) ? dt : 0;
    montaVitrine();
    var P0 = Exposicao.PALCO;
    // garagem = carro + palco. A pista inteira sai do desenho (não está no quadro do
    // palco): 94.976 tri -> só o carro. É o que libera a thread para o GLB terminar.
    if (pistaGrp) pistaGrp.visible = false;
    if (!palcoGaragem && scene) { try { palcoGaragem = Exposicao.montaPalco(scene); } catch (e) {} }
    if (palcoGaragem) palcoGaragem.visible = true;
    if (carroJog && carroJog.pronto) {
      carroJog.grupo.visible = true;
      carroJog.grupo.position.set(P0.x, 0.16, P0.z);
      carroJog.grupo.rotation.set(0, 0.62 + tVitrine * 0.16, 0);
      if (sombraJog) { sombraJog.visible = true; sombraJog.position.set(P0.x, 0.18, P0.z); }
      if (carroAdv) carroAdv.grupo.visible = false;
      if (sombraAdv) sombraAdv.visible = false;
      var comp = carroJog.comp || 4.5;
      var d = Math.max(7.0, comp * 2.45);
      var a2 = 0.62;
      camera.position.set(P0.x + Math.cos(a2) * d, 1.42 + comp * 0.11, P0.z + Math.sin(a2) * d);
      camera.lookAt(P0.x, 0.72, P0.z);
      if (Math.abs(camera.fov - 30) > 0.05) { camera.fov = 30; camera.updateProjectionMatrix(); }
      if (luzDir) {
        luzDir.position.set(P0.x - 9, 15, P0.z + 9);
        luzDir.target.position.set(P0.x, 0, P0.z);
        luzDir.target.updateMatrixWorld();
      }
    }
    return publicaEnquadramento('garagem');
  }

  // ---------------------------------------------------------------- laco
  function loop(agora) {
    requestAnimationFrame(loop);
    var dt = ULT_MS ? (agora - ULT_MS) / 1000 : 0.016;
    ULT_MS = agora;
    dt = Math.max(0, Math.min(0.25, dt));   // teto alto: em maquina fraca o jogo mantem o tempo real
    // PISO ZERO (17/11): o timestamp do rAF pode ANDAR PARA TRAS (troca de aba/relogio do
    // navegador) e o boot ainda chama loop(performance.now()) uma vez. Com dt negativo a rampa
    // de pedal de `simula()` INVERTE (max/min com sinal trocado) e o pedal salta para 1 num
    // unico quadro: largada QUEIMADA sem o jogador encostar no acelerador. Medido: dt -1,39 s
    // => pedal 0,85 no 1o quadro, foul=true. dt negativo agora e' 0.
    relogio += dt;
    FPS.n++; FPS.t += dt;
    if (FPS.t > 0.5) { FPS.v = FPS.n / FPS.t; FPS.n = 0; FPS.t = 0; }
    qualMede(dt);   // orçamento de quadro: o que não couber desce de degrau sozinho

    // MOTOR MONTADO — no TOPO do laço, antes do despacho de estado. Garagem e exposição
    // fazem `return` logo abaixo, então qualquer tentativa depois daqui não roda nelas
    // (medido 21/11: com `if (fis)` e com o bloco após o dispatch, `montado` era sempre
    // false; o regente viu o mount funcionar só na largada, onde existe `fis`).
    // Idempotente: `montaMotor()` sai na hora se `motorMontado` já existe.
    if (queryMotorPendente && !motorMontado) {
      if (carroDeTeste()) carregaCorpoDeTeste();
      if (carroJog && carroJog.pronto && modeloDeId === (carroDeTeste() || modeloDeId)) montaMotor();
    }

    // MODO LIVRE SE ARRANCA SOZINHO (21/11): a página passou a abrir no HUB/garagem e
    // `?modo=livre` ficava preso em "garagem" para sempre (medido: estado 'garagem',
    // fis=false depois de 48 s). Pista livre não tem árvore, rival nem contagem — não
    // existe motivo para esperar clique. Assim que o corpo do carro fica pronto, larga.
    if (LIVRE && estado === 'garagem' && carroJog && carroJog.pronto) {
      var cands = [carroDeTeste(), save.carro, CATALOGO[0] && CATALOGO[0].id], idLivre = null;
      for (var iL = 0; iL < cands.length; iL++) if (cands[iL] && temCarro(cands[iL])) { idLivre = cands[iL]; break; }
      if (idLivre) { try { prepara(idLivre); } catch (eL) {} }
    }

    if (estado === 'garagem' || estado === 'carregando') {
      if (renderer && scene) {
        if (estado === 'garagem') vitrine(dt);      // carro + câmera de vitrine + __expo3d
        if (window.Post) Post.desenha(renderer, scene, camera); else renderer.render(scene, camera);
      }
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
      window.__expo3d = null;
      publicaEnquadramento('exposicao');   // mesma medida de garagem/corrida
      if (window.Post) Post.desenha(renderer, scene, camera); else renderer.render(scene, camera);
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
    publicaEnquadramento(estado);      // largada/corrida/fim: a área do carro no quadro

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

    if (window.Post) Post.desenha(renderer, scene, camera); else renderer.render(scene, camera);
  }

  // ---------------------------------------------------------------- api de teste
  function api() {
    return {
      estado: function () {
        return {
          estado: estado, fps: +FPS.v.toFixed(1), dist: dist,
          carro: fis ? { x: +fis.s.x.toFixed(2), v: +fis.s.v.toFixed(2), rpm: Math.round(fis.s.rpm),
                         marcha: fis.s.marcha, patinando: fis.s.patinando, cortou: fis.s.cortou,
                         emTroca: +fis.s.emTroca.toFixed(3),
                         temp: +fis.s.temp.toFixed(1), quebrado: fis.s.quebrado, slip: +fis.s.slip.toFixed(3) } : null,
          rival: fisAdv ? { x: +fisAdv.s.x.toFixed(2), v: +fisAdv.s.v.toFixed(2), marcha: fisAdv.s.marcha } : null,
          reacao: reacao, foul: foul, resultado: resultado, camera: Cameras.atual,
          // TEMPO DE CORRIDA a partir do verde (s) e 60 pes medido pela PROPRIA fisica.
          // Sao leituras: nao mudam nada no jogo — existem para o portao de passo fixo medir
          // ET/distancia sem depender do relogio de parede do navegador.
          tempo: +tVerde === +tVerde && tVerde !== null ? +tVerde.toFixed(4) : 0,
          s60: teleAtual ? teleAtual.s60 : null,
          cfg: fis ? { redline: fis.cfg.redline, marchas: fis.cfg.marchas, final: +fis.cfg.final.toFixed(2),
                       picoTq: Math.round(fis.cfg.picoTq), picoPotHp: Math.round(fis.cfg.picoPotW / 745.7),
                       trocaEm: fis.cfg.trocaEm.map(function (v) { return Math.round(v); }) } : null,
          som: Som.estado(), erro: ultimoErro,
          arvore: { t: +(arv.t || 0).toFixed(3), fase: arv.fase, km: arv.nAmbar || 0, log: window.__logArv || [] },
          sfx: window.SFX ? SFX.nomes().length : 0
        };
      },
      rodaOriginal: function () {
      // monta o conjunto ORIGINAL de fábrica (grátis) e guarda no save
      save.rodas = 'original'; gravaSave();
      if (carroAtualId) prepara(carroAtualId);
      return { rodas: save.rodas };
    },
    rodas: function () { return save.rodas || null; },
    escolhe: function (id) { prepara(id); },
    // ---- RACHA ONLINE (22/11): o servidor avisa a sala e o instante do verde
    onlineLargada: function (rivalNick, startAt) {
      if (typeof rivalNick === 'string' && rivalNick) nomeRival = rivalNick;
      esperaOnlineAte = Number(startAt) > 0 ? Number(startAt) : (Date.now() + 4200);
      onlineLargadaEm = 0;
      if (estado !== 'largada' && estado !== 'corrida' && estado !== 'fim') {
        try { prepara(carroAtualId); } catch (e) {}
        esperaOnlineAte = Number(startAt) > 0 ? Number(startAt) : (Date.now() + 4200);
      }
      if (window.HUD && HUD.mensagem) HUD.mensagem('RACHA ONLINE · ' + (nomeRival || 'ADVERSÁRIO'), 'aviso', 5000);
      return { rival: nomeRival, startAt: esperaOnlineAte };
    },
    onlineResultado: function (m) { resultadoOnline = m || null; return true; },
    // PISTA LIVRE EM TEMPO REAL (21/11): sem recarregar a página. A página nova (HUB)
    // não boota o jogo sozinha, então entrar por `?modo=livre` caía no login e não
    // arrancava nada (medido: __jogo undefined por 64 s). Aqui a transformação passa
    // pelo mesmo caminho da prontidão, que já sabe virar rodovia.
    pistaLivre: function (id) {
      LIVRE = true; try { window.__LIVRE = true; } catch (e) {}
      var alvo = id || carroAtualId;
      if (alvo && porId[alvo]) prepara(alvo);
      return { livre: LIVRE, carro: alvo || null };
    },
    livre: function () { return LIVRE; },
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
      // DIAGNÓSTICO do motor montado — a prova tem de ser visível de fora do jogo
      diag: function () {
        var c = porId[carroDeTeste() || save.carro || carroAtualId] || null;
        var r = window.__renderer;
        return {
          ver: String((window.location && location.search) || ''),
          carro: c ? c.id : null,
          vaoMotor: c ? (c.vaoMotor || null) : null,
          temInternos: !!window.construirInternos,
          pediuMotor: !!queryMotorPendente,
          montado: !!motorMontado,
          grupo: !!(carroJog && carroJog.grupo),
          fis: !!fis,
          estado: estado,
          corpoEmCena: !!carroJog,
          corpoPronto: !!(carroJog && carroJog.pronto),
          corpoId: (carroJog && carroJog.grupo) ? (modeloDeId || null) : null,
          calls: r ? r.info.render.calls : null,
          tris: r ? r.info.render.triangles : null
        };
      },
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
  addEventListener('keydown', function (e) {
    if (window.__telaCarregando) { e.preventDefault(); return; }
    if ((e.key === 'l' || e.key === 'L') && window.Post && Post.alterna) { Post.alterna(); return; }
    tecla(e, true);
  });
  addEventListener('keyup', function (e) { tecla(e, false); });
  addEventListener('blur', function () { teclasGas = 0; });

  // toque: qualquer dedo no canvas acelera (mobile)
  // MEDIDO 17/11 (relato do dono): no iPhone o toque longo para acelerar virava SELEÇÃO
  // de texto / lupa, e o sistema cancelava o gesto — o acelerador soltava sozinho. No
  // print dele: ET 39,926 s e 32 km/h na meta com um carro que faz 17,3 s. Solução:
  // (a) CSS mata a seleção/callout (index.html), (b) aqui o gesto é capturado com
  // pointer events + setPointerCapture e o `pointercancel` é tratado como SOLTURA,
  // (c) touchstart com preventDefault para o iOS não assumir o gesto.
  var dedoAtivo = null;
  function acelerar(v) {
    teclasGas = v ? 1 : 0;
    if (v) ligaSomUmaVez();
  }
  function alvoDoGesto(t) {
    return t && (t.tagName === 'CANVAS' || t.id === 'pista3d');
  }
  ['touchstart'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      if (!alvoDoGesto(e.target)) return;
      if (e.cancelable) e.preventDefault();        // sem lupa, sem seleção, sem scroll
      if (dedoAtivo === null && e.changedTouches && e.changedTouches[0]) {
        dedoAtivo = e.changedTouches[0].identifier;
      }
      acelerar(1);
    }, { passive: false });
  });
  ['touchend', 'touchcancel'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      if (dedoAtivo === null && ev === 'touchcancel') { acelerar(0); return; }
      var lista = e.changedTouches || [];
      for (var i = 0; i < lista.length; i++) {
        if (lista[i].identifier === dedoAtivo) { dedoAtivo = null; acelerar(0); return; }
      }
      if (!lista.length) { dedoAtivo = null; acelerar(0); }
    }, { passive: true });
  });
  // mouse/canheta: mesmo caminho, com captura do ponteiro
  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch') return;          // touch já é tratado acima
    if (!alvoDoGesto(e.target)) return;
    acelerar(1);
  });
  document.addEventListener('pointerup', function (e) {
    if (e.pointerType === 'touch') return;
    acelerar(0);
  });
  document.addEventListener('pointercancel', function () { acelerar(0); });
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('selectstart', function (e) { e.preventDefault(); });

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

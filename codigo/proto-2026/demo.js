(() => {
  'use strict';
  const DEMO = true;
  if (!DEMO) return;

  const ui = window.ARRANCADA_UI;
  const catalogo = window.ARRANCADA_CATALOGO;
  const chave = 'arrancada.visual2026.carreira';
  const { economia } = catalogo;
  let memoria;
  try { memoria = JSON.parse(localStorage.getItem(chave)) || {}; }
  catch { memoria = {}; }
  let saldo = Number.isFinite(memoria.saldo) ? memoria.saldo : economia.inicial;
  let rep = Number.isFinite(memoria.rep) ? memoria.rep : 0;
  let possuidos = Array.isArray(memoria.possuidos) ? memoria.possuidos : [];
  let primeiroPremio = memoria.primeiroPremio || {};
  let corPorCarro = memoria.corPorCarro || {};
  let carroCarreira = possuidos.includes(memoria.carroId) ? memoria.carroId : possuidos[0] || null;
  let carroArcade = memoria.carroArcade || null;
  let corArcade = memoria.corArcade || 'aco';
  let modoAtivo = 'carreira';
  try {
    if (JSON.parse(localStorage.getItem('arrancada.visual2026.local'))?.modo === 'arcade') modoAtivo = 'arcade';
  } catch {}
  const nivel = () => 1 + Math.floor(rep / 100);
  const ofertas = catalogo.populares;
  const rivais = [
    { id:'copacabana', nome:'Alex', carroId:'vr6', nivel:1, rep:0 },
    { id:'golden-gate', nome:'Maya', carroId:'opala', nivel:5, rep:400 },
    { id:'reta-final', nome:'Elena', carroId:'ferrari', nivel:13, rep:1200 }
  ].map(r => ({ ...r, carro:catalogo.carros.find(c => c.id === r.carroId)?.nome }));
  let setup;
  let apostaDebitada = 0;
  let leituraFaixa;
  let timerBurnout;
  let inicioBurnout;

  const inventario = memoria.inventario || {};
  const montagens = memoria.montagens || {};
  const configuracaoOriginal = {
    corvette: { motor: 'ls7_fabrica', cambio: 'tr6060_fabrica', diferencial: 'final_342',
      embreagem: 'dual_fabrica', pneu: 'ps2_325', acessorio: 'shift_light_z06' },
    ferrari: { motor: 'f136_fabrica', cambio: 'dct7_fabrica', diferencial: 'final_514',
      embreagem: 'dual_fabrica', pneu: 'pzero_335', acessorio: 'shift_light_z06' }
  };

  // Fita de demonstração. Cada linha é uma pose, com tempo, posição (m),
  // velocidade (m/s), RPM e marcha. A interpolação só reproduz a fita.
  const piloto = [
    [0,0,0,2800,1], [0.32,0,0,3400,1], [1.3,6,10,4700,1], [2.2,18.288,18,6250,1],
    [2.48,24,21,6480,1], [2.62,27,23,4110,2], [4.1,70,33,6250,2],
    [4.43,81,35,6500,2], [4.57,86,36,4180,3], [6.25,152,43,6250,3],
    [6.6,168,45,6480,3], [6.74,174,46,4350,4], [7.32,201,48,4750,4],
    [9.7,326,55,6250,4], [10.05,345,56,6490,4], [10.19,353,57,4650,5],
    [11.03,402,59,5110,5], [14,585,65,6000,5], [15,651,67,6400,5],
    [15.15,661,67,4900,6], [17.22,804,71,5500,6]
  ];
  const rival = [
    [0,0,0,0,1], [0.24,0,0,0,1], [1.3,7,12,0,1], [2.62,29,22,0,2],
    [4.57,90,35,0,3], [6.74,172,43,0,4], [7.4,201,45,0,4],
    [10.19,337,53,0,5], [11.39,402,55,0,5], [15.15,626,65,0,6], [17.76,804,69,0,6]
  ];
  const verdeEm = 2.1;
  let carroId = modoAtivo === 'arcade' ? carroArcade : carroCarreira;
  let tela = document.getElementById('tela').dataset.tela;
  let distancia = 402;
  let inicio;
  let pausada;
  let frame;
  let reacao;
  let fase;
  let terminado = false;
  let solicitouMarcha;
  let maximo;
  let dadosStaging;
  const rivalDemo = { nome:'Alex', carroId:'ferrari', ping:36, saiu:false, preparacao:'De fábrica' };
  const salasExemplo = [
    ['RUA402',402,rivalDemo], ['BOX201',201,{ nome:'Elena', carroId:'audi', ping:29 }],
    ['GT0804',804,{ nome:'Maya', carroId:'corvette', ping:44 }], ['VIA402',402,{ nome:'Marco', carroId:'ls', ping:39 }],
    ['PIT201',201,{ nome:'Alex', carroId:'ej22b', ping:34 }], ['RUA804',804,{ nome:'Maya', carroId:'2jz', ping:41 }]
  ].map(([codigo, distancia, piloto]) => ({ codigo, distancia, piloto, rival:piloto.nome, ping:piloto.ping,
    carro:catalogo.carros.find(c => c.id === piloto.carroId)?.nome, estado:'aguardando' }));
  let pilotoSala = rivalDemo;
  let salaDemo;
  let euPronto = false;
  let rivalPronto = false;
  let timerRede;

  function publicarRede(destino) {
    ui.multiplayer({ tela:destino, sala:salaDemo,
      eu:{ nome:'Você', carroId, pronto:euPronto,
        preparacao:unidades().preparacao },
      rival:salaDemo ? { ...pilotoSala, pronto:rivalPronto } : undefined,
      salas:destino === 'lobby' ? salasExemplo.map(({ piloto, ...sala }) => sala) : undefined });
  }

  function abrirSala(codigo) {
    clearTimeout(timerRede);
    const exemplo = salasExemplo.find(s => s.codigo === codigo);
    pilotoSala = { ...rivalDemo, ...exemplo?.piloto };
    salaDemo = { codigo, distancia:exemplo?.distancia ?? 402, estado:'aguardando' };
    tela = 'sala';
    euPronto = rivalPronto = false;
    publicarRede('sala');
    timerRede = setTimeout(() => {
      rivalPronto = true;
      prepararSincronismo();
    }, 2000);
  }

  function prepararSincronismo() {
    if (!rivalPronto || !euPronto || tela !== 'sala') {
      publicarRede('sala');
      return;
    }
    clearTimeout(timerRede);
    salaDemo = { ...salaDemo, estado:'contagem' };
    publicarRede('sala');
    timerRede = setTimeout(() => {
      salaDemo = { ...salaDemo, estado:'correndo' };
      tela = 'corrida';
      dadosStaging = { distancia:salaDemo.distancia };
      publicarRede('corrida');
      armar();
    }, 3000);
  }

  function trocarPronto(pronto) {
    if (tela !== 'sala' || !salaDemo) return;
    euPronto = Boolean(pronto);
    if (!euPronto && salaDemo.estado === 'contagem') {
      clearTimeout(timerRede);
      salaDemo = { ...salaDemo, estado:'aguardando' };
    }
    prepararSincronismo();
  }

  function revancheDemo() {
    if (tela !== 'resultado' || salaDemo?.estado !== 'fim') return;
    clearTimeout(timerRede);
    timerRede = setTimeout(() => abrirSala(salaDemo.codigo), 2000);
  }


  function salvar() {
    try { localStorage.setItem(chave, JSON.stringify({ saldo, rep, possuidos, primeiroPremio, corPorCarro, carroId:carroCarreira, carroArcade, corArcade, inventario, montagens })); }
    catch { /* O piloto continua podendo testar a loja nesta sessão. */ }
  }

  function unidades() {
    const popular = catalogo.pecasPorCarro[carroId];
    const originais = popular ? Object.fromEntries(Object.entries(popular).map(([slot, itens]) => [slot,itens[0].id])) :
      configuracaoOriginal[carroId];
    const instaladas = { ...originais, ...montagens[carroId] };
    const objetos = Object.fromEntries(Object.entries(catalogo.pecas).map(([slot, itens]) =>
      [slot, itens.filter(p => p.compativeis.includes(carroId)).map(p => ({ ...p, idUsada: p.id + ':usada' }))]));
    const montadas = Object.entries(instaladas).map(([slot,id]) => [slot,objetos[slot]?.find(p => p.id === id)]);
    const configuracao = Object.fromEntries(montadas.map(([slot,p]) => [slot,p?.configuracao]));
    const preparacao = montadas.map(([,p]) => p?.preco > 0 ? p.nome : '').filter(Boolean).join(' · ') || 'De fábrica';
    return { instaladas, compradas:inventario[carroId] || [], pecas:objetos, configuracao, preparacao };

  }

  function hub(nome) {
    const arcade = modoAtivo === 'arcade';
    const progresso = { saldo:arcade ? undefined : saldo, rep:arcade ? undefined : rep,
      nivel:arcade ? undefined : nivel(), possuidos, coresPorCarro:corPorCarro, primeiroPremio:arcade ? undefined : primeiroPremio };
    ui.dealer({ ...progresso, carros:ofertas, classes:economia.classes });
    ui.tela(nome, { ...progresso, demo:true, carroId, cor:arcade ? corArcade : corPorCarro[carroId] || 'aco',
      rivais:arcade ? rivais : rivais.filter(r => r.rep <= rep), superficie:'Asfalto', ...unidades() });
  }

  function comprarCarro(id, cor) {
    const carro = ofertas.find(c => c.id === id);
    if (modoAtivo !== 'carreira' || !carro || possuidos.includes(id) ||
        rep < economia.classes[carro.classe].minRep || saldo < carro.preco) return;
    saldo -= carro.preco;
    possuidos.push(id);
    corPorCarro[id] = cor;
    carroId = carroCarreira = id;
    salvar();
    tela = 'garagem';
    hub(tela);
    ui.mensagem('«' + carro.nome + ' comprado» · saldo ' + saldo.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}));
  }

  function trocarCarro(id, cor) {
    if (modoAtivo === 'arcade') {
      if (!catalogo.carros.some(c => c.id === id && !c.chefe)) return;
      carroArcade = id;
      if (cor) corArcade = cor;
      salvar();
    } else {
      if (!possuidos.includes(id)) return;
      carroCarreira = id;
      if (cor) corPorCarro[id] = cor;
      salvar();
    }
    carroId = id;
    tela = 'garagem';
    hub(tela);
  }

  function iniciarFaixa() {
    if (!carroId || tela !== 'staging') return;
    clearInterval(timerBurnout);
    const mu = unidades().configuracao.pneu?.mu ?? 1.15;
    leituraFaixa = { posicao:0, preStage:false, stage:false, pneu:28, aderencia:mu, queimando:false };
    ui.staging(leituraFaixa);
  }

  function burnout(pressionado) {
    if (tela !== 'staging' || !leituraFaixa) return;
    clearInterval(timerBurnout);
    if (!pressionado) {
      leituraFaixa.queimando = false;
      ui.mensagem(leituraFaixa.pneu < 62 ? 'Pneu frio · segure Espaço por mais tempo' : 'Pneu aquecido · avance para o stage',
        leituraFaixa.pneu < 62 ? 'aviso' : 'info');
      ui.staging(leituraFaixa);
      return;
    }
    if (leituraFaixa.posicao > 0) return;
    inicioBurnout = performance.now();
    leituraFaixa.queimando = true;
    ui.staging(leituraFaixa);
    const mu = unidades().configuracao.pneu?.mu ?? 1.15;
    timerBurnout = setInterval(() => {
      const fracao = Math.min(1,(performance.now() - inicioBurnout) / 1500);
      leituraFaixa.pneu = Math.max(leituraFaixa.pneu,28 + 34 * fracao);
      leituraFaixa.aderencia = [mu,mu + .23 * (leituraFaixa.pneu - 28) / 34];
      ui.staging(leituraFaixa);
    }, 90);
  }

  function rolar(delta) {
    if (tela !== 'staging' || !leituraFaixa || leituraFaixa.queimando || !Number.isFinite(delta)) return;
    const posicao = Math.max(0,leituraFaixa.posicao + delta);
    if (posicao > 1) ui.mensagem('Passou da faixa · posição reiniciada','aviso');
    leituraFaixa = { ...leituraFaixa, posicao:posicao > 1 ? 0 : posicao,
      preStage:posicao >= .5 && posicao <= 1, stage:posicao === 1 };
    ui.staging(leituraFaixa);
  }

  function amostrar(fita, tempo) {
    const indice = fita.findIndex(p => p[0] > tempo);
    if (indice < 0) return fita.at(-1);
    if (indice === 0) return fita[0];
    const a = fita[indice - 1], b = fita[indice];
    const f = (tempo - a[0]) / (b[0] - a[0]);
    return [tempo, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f, a[4]];
  }

  function ponto(fita, metros) {
    const i = fita.findIndex(p => p[1] >= metros);
    const a = fita[i - 1], b = fita[i];
    return a[0] + (b[0] - a[0]) * (metros - a[1]) / (b[1] - a[1]);
  }

  function dadosResultado(d, foul, rt) {
    const fim = ponto(piloto, d), fimRival = ponto(rival, d);
    const et = foul ? null : fim - piloto[1][0];
    const etRival = fimRival - rival[1][0];
    return { foul, venceu: !foul && fim < fimRival, et,
      trap: foul ? null : amostrar(piloto, fim)[2] * 3.6, reacao: rt, etRival,
      dif: foul ? null : Math.abs(fimRival - fim) };
  }

  function parciaisDaFita(d, foul) {
    const medicao = fita => {
      const parcial = metros => d >= metros ? ponto(fita, metros) - fita[1][0] : undefined;
      return { ft60:parcial(18.288), ft330:parcial(100.584), oitavo:parcial(201.168),
        terminal:amostrar(fita, ponto(fita,d))[2] * 3.6 };
    };
    return { voce:foul ? {} : medicao(piloto), rival:medicao(rival) };
  }

  function publicar(t, tempo) {
    const fim = ponto(piloto, distancia);
    const [ , x, v, rpm, marcha] = amostrar(piloto, Math.min(t, fim));
    const [ , rx, rv, , rm] = amostrar(rival, Math.min(t, ponto(rival, distancia)));
    maximo = Math.max(maximo, v * 3.6);
    ui.estado({
      carro: { x, v, rpm, marcha, emTroca: solicitouMarcha != null && tempo - solicitouMarcha < 0.16 },
      cfg: { redline: 6500, marchas: [null,6200,6200,6200,6200,6300] },
      tempo: Math.max(0, tempo), distancia, reacao, rival: { x: rx, v: rv, marcha: rm }, kmhMax: maximo
    });
  }

  function encerrar(foul) {
    terminado = true;
    const r = dadosResultado(distancia, foul, reacao);
    let valor = 0;
    let premioMensagem;
    const tipo = dadosStaging?.tipo || 'treino';
    if (modoAtivo === 'carreira' && !salaDemo) {
      const dificuldade = economia.dificuldades[dadosStaging?.dificuldade] || economia.dificuldades.facil;
      const fase = dadosStaging?.rivalId;
      if (r.venceu) {
        rep += dificuldade.rep;
        if (tipo !== 'treino') {
          const repetida = fase && primeiroPremio[fase] === true;
          valor = repetida ? dificuldade.premio * economia.repeticao :
            dificuldade.premio + (fase ? economia.primeiraVitoria : 0);
          if (fase) primeiroPremio[fase] = true;
          if (repetida) premioMensagem = 'Repetição · 25% do prêmio base';
        }
        if (tipo === 'aposta') {
          valor += apostaDebitada * 2;
          premioMensagem = [premioMensagem,'Retorno da aposta incluído'].filter(Boolean).join(' · ');
        }
      }
      if (tipo === 'documento') {
        const alvo = rivais.find(x => x.id === fase)?.carroId;
        if (r.venceu && ofertas.some(c => c.id === alvo) && !possuidos.includes(alvo)) {
          possuidos.push(alvo);
          premioMensagem = 'Carro do rival conquistado';
        } else if (!r.venceu && carroCarreira) {
          possuidos = possuidos.filter(id => id !== carroCarreira);
          carroId = carroCarreira = possuidos[0] || null;
          premioMensagem = 'Carro perdido na disputa por documento';
        }
      }
      saldo += valor;
      salvar();
    }
    apostaDebitada = 0;
    ui.tela('corrida', { premio:modoAtivo === 'arcade' ? undefined : valor, premioMensagem,
      sessentaPes:foul ? undefined : ponto(piloto,18.288) - piloto[1][0], parciais:parciaisDaFita(distancia,foul) });
    tela = 'resultado';
    ui.carteira({ saldo:modoAtivo === 'arcade' ? undefined : saldo });
    ui.resultado({ ...r, tipo, ...(modoAtivo === 'carreira' ? { premio:valor, rep, nivel:nivel() } : {}) });
    if (salaDemo?.estado === 'correndo') {
      salaDemo = { ...salaDemo, estado:'fim' };
      publicarRede('resultado');
    }
  }

  function tocar(agora) {
    if (tela !== 'corrida' || pausada || terminado) return;
    const t = (agora - inicio) / 1000;
    const daLuz = t - verdeEm;
    const luz = t < 1.05 ? 'vermelho' : t < verdeEm ? 'ambar' : 'verde';
    if (luz !== fase) {
      fase = luz;
      ui.arvore({ fase, t: Math.max(0, t) });
      if (fase === 'verde') ui.mensagem('Troque quando a luz de troca acender');
    }
    if (reacao == null && daLuz >= piloto[1][0]) reacao = piloto[1][0];
    const tFita = reacao < 0 ? 0 : Math.max(0, daLuz);
    publicar(tFita, daLuz);
    if (reacao < 0 ? daLuz > 0.55 : tFita >= Math.max(ponto(piloto, distancia), ponto(rival, distancia))) {
      encerrar(reacao < 0);
      return;
    }
    frame = requestAnimationFrame(tocar);
  }

  function armar() {
    if (!carroId || (inicio && !terminado)) return;
    apostaDebitada = 0;
    if (!salaDemo && modoAtivo === 'carreira' && dadosStaging?.tipo === 'aposta') {
      const valor = dadosStaging.aposta;
      if (!Number.isInteger(valor) || valor < economia.aposta[0] || valor > economia.aposta[1] || valor > saldo) return;
      apostaDebitada = valor;
      saldo -= valor;
      salvar();
      ui.carteira({ saldo });
    }
    cancelAnimationFrame(frame);
    distancia = dadosStaging?.distancia || 402;
    inicio = performance.now();
    pausada = fase = solicitouMarcha = null;
    reacao = null;
    maximo = 0;
    terminado = false;
    ui.mensagem('Demonstração · aguarde o verde');
    tocar(inicio);
  }

  function comprar(idOferta) {
    const [id, condicao] = idOferta.split(':');
    const peca = Object.values(catalogo.pecas).flat().find(p => p.id === id);
    const preco = condicao === 'usada' ? peca?.precoUsado : peca?.preco;
    const compradas = inventario[carroId] ||= [];
    if (modoAtivo === 'arcade' || !peca?.compativeis.includes(carroId) || !Number.isFinite(preco) || preco <= 0 || saldo < preco || rep < (peca.repMin || 0) ||
        compradas.includes(id) || Object.values(unidades().instaladas).includes(id)) {
      ui.mensagem('Compra não concluída. Seu saldo continua em ' + saldo.toLocaleString('pt-BR', { style:'currency', currency:'BRL' }), 'ruim');
      return;
    }
    saldo -= preco;
    compradas.push(id);
    salvar();
    hub('loja');
    ui.mensagem('Compra concluída. Peça disponível para instalar.');
  }

  function instalar(id) {
    const slot = Object.keys(catalogo.pecas).find(s => catalogo.pecas[s].some(p => p.id === id && p.compativeis.includes(carroId)));
    const peca = catalogo.pecas[slot]?.find(p => p.id === id);
    if (!peca || rep < (peca.repMin || 0) || (peca.preco > 0 && !inventario[carroId]?.includes(id))) return;
    (montagens[carroId] ||= {})[slot] = id;
    salvar();
    hub('loja');
    ui.mensagem('Peça instalada.');
  }

  window.addEventListener('arrancada:modo', e => {
    modoAtivo = e.detail;
    carroId = modoAtivo === 'arcade' ? carroArcade : carroCarreira;
  });
  window.addEventListener('arrancada:setup', e => { setup = e.detail; });
  window.addEventListener('arrancada:staging', e => {
    dadosStaging = setup || { ...e.detail, tipo:'treino' };
    setup = undefined;
  });
  window.addEventListener('arrancada:acao', ({ detail: { nome, args } }) => {
    if (nome === 'trocarTela') {
      tela = args[0];
      if (tela !== 'staging') { clearInterval(timerBurnout); leituraFaixa = undefined; }
      if (!['staging','corrida'].includes(tela)) setup = undefined;
      if (tela !== 'corrida') {
        cancelAnimationFrame(frame);
        clearTimeout(timerRede);
        salaDemo = undefined;
        inicio = undefined;
        hub(tela);
        if (tela === 'online') publicarRede('lobby');
      }
    } else if (nome === 'comprarCarro') comprarCarro(...args);
    else if (nome === 'trocarCarro') trocarCarro(...args);
    else if (nome === 'pintarCarro' && carroId) {
      if (modoAtivo === 'arcade') { corArcade = args[0]; salvar(); }
      else { corPorCarro[carroId] = args[0]; salvar(); }
      hub(tela);
    } else if (nome === 'irParaFaixa') iniciarFaixa();
    else if (nome === 'burnout') burnout(args[0]);
    else if (nome === 'rolar') rolar(args[0]);
    else if (nome === 'criarSala') {
      if (!carroId) ui.mensagem('Escolha um carro antes de entrar na pista','aviso');
      else abrirSala('BOX402');
    }
    else if (nome === 'entrarSala') {
      if (!carroId) { ui.mensagem('Escolha um carro antes de entrar na pista','aviso'); return; }
      if (args[0] === 'BOX402' || salasExemplo.some(s => s.codigo === args[0])) abrirSala(args[0]);
      else ui.mensagem('Sala não encontrada nesta demonstração', 'aviso');
    } else if (nome === 'pronto') trocarPronto(args[0]);
    else if (nome === 'revanche') revancheDemo();
    else if (nome === 'escolherCarro') carroId = args[0];
    else if (nome === 'largar') { tela = 'corrida'; armar(); }
    else if (nome === 'gas' && args[0] && tela === 'corrida' && inicio && !pausada && reacao == null) {
      reacao = (performance.now() - inicio) / 1000 - verdeEm;
      if (reacao < 0) ui.mensagem('Largada antecipada', 'ruim');
    } else if (nome === 'marcha' && tela === 'corrida' && inicio && !pausada) {
      solicitouMarcha = (performance.now() - inicio) / 1000 - verdeEm;
    } else if (nome === 'pausar' && tela === 'corrida' && inicio && !terminado) {
      if (pausada) {
        inicio += performance.now() - pausada;
        pausada = null;
        ui.mensagem('Demonstração retomada');
        frame = requestAnimationFrame(tocar);
      } else {
        pausada = performance.now();
        cancelAnimationFrame(frame);
        ui.mensagem('Pausada · pressione P para continuar');
      }
    } else if (nome === 'comprarPeca') comprar(args[0]);
    else if (nome === 'instalarPeca') instalar(args[0]);
  });

  salvar();
  hub(tela);
  if (tela === 'online') publicarRede('lobby');
  else if (tela === 'sala' && carroId) abrirSala(salasExemplo[0].codigo);
  else if (tela === 'staging' && carroId) iniciarFaixa();
  else if (tela === 'corrida' && carroId) {
    distancia = 402;
    maximo = 0;
    publicar(0, 0);
    ui.mensagem('Demonstração · arme a árvore para começar');
  } else if (tela === 'resultado' && carroId) {
    ui.tela(tela, { resultado: dadosResultado(402, false, piloto[1][0]), sessentaPes: ponto(piloto, 18.288) - piloto[1][0], parciais:parciaisDaFita(402,false) });
    ui.mensagem('Ficha de demonstração');
  }
})();

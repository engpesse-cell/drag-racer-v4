(() => {
  'use strict';
  const DEMO = true;
  if (!DEMO) return;

  const ui = window.ARRANCADA_UI;
  const catalogo = window.ARRANCADA_CATALOGO;
  const chave = 'arrancada.visual2026.demo';
  let memoria;
  try { memoria = JSON.parse(localStorage.getItem(chave)) || {}; }
  catch { memoria = {}; }
  const saldoInicial = 3000;
  const premioCopacabana = 5000;
  let saldo = Number.isFinite(memoria.saldo) ? memoria.saldo : 0;
  if (!memoria.saldoInicialAplicado) saldo += saldoInicial;
  let copacabanaPaga = memoria.copacabanaPaga === true;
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
  const premioBase = { 201: [650,130], 402: [1000,200], 804: [1800,320] }; // carros.json
  const verdeEm = 2.1;
  let carroId = 'corvette';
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

  function salvar() {
    try { localStorage.setItem(chave, JSON.stringify({ saldo, inventario, montagens, copacabanaPaga, saldoInicialAplicado: true })); }
    catch { /* O piloto continua podendo testar a loja nesta sessão. */ }
  }

  function unidades() {
    const instaladas = { ...configuracaoOriginal[carroId], ...montagens[carroId] };
    const objetos = Object.fromEntries(Object.entries(catalogo.pecas).map(([slot, itens]) => {
      const ofertas = configuracaoOriginal[carroId] ? itens.filter(p => p.compativeis.includes(carroId)) : itens;
      return [slot, ofertas.map(p => ({ ...p, idUsada: p.id + ':usada' }))];
    }));
    return { instaladas, compradas: inventario[carroId] || [], pecas: objetos };
  }

  function hub(nome) {
    ui.tela(nome, { demo: true, saldo, carroId, superficie: 'Asfalto', ...unidades() });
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
    let valor = foul ? undefined : premioBase[distancia][r.venceu ? 0 : 1];
    let premioMensagem;
    if (dadosStaging?.historia && dadosStaging.capitulo === 0) {
      if (copacabanaPaga) {
        valor = 0;
        premioMensagem = 'Primeira vitória já paga';
      } else if (r.venceu) {
        valor = premioCopacabana;
        copacabanaPaga = true;
      }
    }
    if (Number.isFinite(valor)) saldo += valor;
    salvar();
    ui.tela('corrida', { premio: valor, premioMensagem,
      sessentaPes: foul ? undefined : ponto(piloto, 18.288) - piloto[1][0] });
    tela = 'resultado';
    ui.carteira({ saldo });
    ui.resultado(r);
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
    if (!peca?.compativeis.includes(carroId) || !Number.isFinite(preco) || saldo < preco ||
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
    if (!inventario[carroId]?.includes(id)) return;
    const slot = Object.keys(catalogo.pecas).find(s => catalogo.pecas[s].some(p => p.id === id && p.compativeis.includes(carroId)));
    if (!slot) return;
    (montagens[carroId] ||= {})[slot] = id;
    salvar();
    hub('loja');
    ui.mensagem('Peça instalada.');
  }

  window.addEventListener('arrancada:staging', e => { dadosStaging = e.detail; });
  window.addEventListener('arrancada:acao', ({ detail: { nome, args } }) => {
    if (nome === 'trocarTela') {
      tela = args[0];
      if (tela !== 'corrida') {
        cancelAnimationFrame(frame);
        inicio = undefined;
        hub(tela);
      }
    } else if (nome === 'escolherCarro') carroId = args[0];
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
  if (tela === 'corrida') {
    distancia = 402;
    maximo = 0;
    publicar(0, 0);
    ui.mensagem('Demonstração · arme a árvore para começar');
  } else if (tela === 'resultado') {
    ui.tela(tela, { resultado: dadosResultado(402, false, piloto[1][0]), sessentaPes: ponto(piloto, 18.288) - piloto[1][0] });
    ui.mensagem('Ficha de demonstração');
  }
})();

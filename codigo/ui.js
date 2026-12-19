(() => {
  'use strict';

  const ui = window.ARRANCADA_UI;
  const acao = (nome, ...args) => window.ARRANCADA_ACOES[nome]?.(...args);
  const el = id => document.getElementById(id);
  const palco = el('tela');
  const catalogo = window.ARRANCADA_CATALOGO;
  const { economia } = catalogo;
  const cores = { aco:'Aço', vermelho:'Vermelho', grafite:'Grafite', papel:'Papel' };
  const titulos = {
    login: 'Entrada', menu: 'Menu', garagem: 'Garagem', pre: 'Pré-corrida', corrida: 'Corrida',
    resultado: 'Resultado', 'perfil-publico':'Perfil público', desafio:'Desafio', evento:'Evento semanal', loja: 'Loja & preparação', ranking: 'Ranking', perfil: 'Perfil',
    dino: 'Dinamômetro', historia: 'História', online: 'Online', sala: 'Sala de espera', modo:'Modo', dealer:'Concessionária', staging:'Staging', personalizar:'Personalizar'
  };
  const slots = {
    motor: 'Motor', cambio: 'Câmbio', diferencial: 'Diferencial', embreagem: 'Embreagem',
    pneu: 'Pneu', acessorio: 'Acessório'
  };
  const distancias = [201, 402, 804];
  const cenas = [
    ['Elena', 'instrutora-elena', 'Copacabana', 'Espere o verde. Seu primeiro duelo é com Alex.'],
    ['Alex', 'rival-alex', 'Copacabana', 'Te encontro na outra faixa. Cuida da reação.'],
    ['Marco', 'mecanico-marco', 'Golden Gate', 'Compare a peça com a que está montada antes de comprar.'],
    ['Maya', 'rival-maya', 'Golden Gate', 'Aqui a pista é nossa até a linha de chegada. Bora?']
  ];
  const chave = 'arrancada.visual2026.local';
  const carregado = lerLocal();
  let variante = carregado.variante === 'pista' ? 'pista' : 'rua';
  let modo = ['carreira','arcade'].includes(carregado.modo) ? carregado.modo : null;
  let rep;
  let nivel;
  let possuidos = [];
  let carrosDealer = catalogo.populares;
  const filtrosPorTela = {};
  let buscaLista = { texto: '', tempo: 0 };
  let ofertaCarro;
  let corOferta = 'aco';
  let corCarro = 'aco';
  let corVitrine;
  let rivais = [];
  let rivalSetup;
  let dificuldade = 'facil';
  let tipoProva = 'aposta';
  let aposta = economia.aposta[0];
  let leituraStage = {};
  let stageConfirmado = false;
  let piloto = typeof carregado.piloto === 'string' ? carregado.piloto : '';
  let registros = Array.isArray(carregado.registros) ? carregado.registros : [];
  let campanha = carregado.campanha || {};
  let capitulo = campanha.motor === 1 ? 1 : 0;
  let duelo = capitulo;
  let cenaHistoria = duelo * 2;
  let historiaAtiva = false;
  let tela;
  let demo = false;
  let distancia = 402;
  let distanciaRanking = 402;
  let saldo;
  let carros = catalogo.carros;
  let pecas = catalogo.pecas;
  let carroId = null;
  let vitrineId = carroId;
  let slot = 'motor';
  let pecaIndice = 0;
  let condicao = 'nova';
  let hub = {};
  let inspecao = false;
  let snapshot = {};
  let fase = 'apagada';
  let tempoArvore;
  let largadaPedida = false;
  let corridaRegistrada = false;
  let resultado;
  let limparCena;
  let ref = {};
  let rede = {};
  let multiplayerAtivo = false;
  let revanchePendente = false;
  let paginaSalas = 0;
  let salaSelecionada;
  const lobbyCompacto = window.matchMedia?.('(max-height: 490px)');
  const tamanhoPaginaSalas = () => lobbyCompacto?.matches ? 3 : 6;
  let contagemTimer;
  const mapaTeclas = [
    ['Tab / Shift+Tab','Percorrer o foco'], ['Setas','Navegar nas listas'], ['Enter','Confirmar'],
    ['~ / § (a tecla abaixo do Esc)','Voltar em qualquer layout de teclado'],
    ['Backspace','Voltar também, quando não está digitando'],
    ['H','História'], ['G','Garagem'], ['P','Pista / pausa na corrida'],
    ['L','Preparação'], ['R','Ranking'], ['E','Perfil'], ['O','Online'], ['F','Tela cheia'],
    ['V','HUD Rua / Pista'], ['Espaço','Pedal na corrida'], ['↑ / ↓','Marcha na corrida'],
    ['N','Nitro na corrida'], ['?','Controles'], ['I','Inspeção']
  ];
  const comandos = { gas: new Set(), nitro: new Set(), burnout: new Set() };
  const dinheiro = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 });
  const numero = (valor, casas = 0) => Number.isFinite(valor)
    ? valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }) : '—';
  const unidade = (valor, sufixo, casas = 0) => Number.isFinite(valor) ? numero(valor, casas) + ' ' + sufixo : '—';
  // Moeda do jogo: CR (crédito), como no V3 — sem assumir moeda de país nenhum.
  const brl = valor => Number.isFinite(valor) ? dinheiro.format(valor).replace(/,00$/, '').replace(/^R\$\s*/, 'Cr ') : '—';
  const esc = valor => String(valor ?? '—').replace(/[&<>"']/g, letra =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[letra]);
  const carroAtual = () => carros.find(c => c.id === carroId);
  const corridasLocais = () => registros.filter(r => Boolean(r.demo) === demo);
  const btn = (cmd, legenda, classe = '', attrs = '') =>
    `<button type="button" data-cmd="${cmd}" class="${classe}" ${attrs}>${legenda}</button>`;
  const marca = '<svg class="marca" viewBox="0 0 64 64" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="square" d="M14 22H44m-30 20H44"/><path fill="currentColor" d="m44 12 14 10-14 10z"/><path fill="currentColor" opacity=".55" d="m44 32 14 10-14 10z"/><rect x="6" y="16" width="5" height="32" fill="#C91F2C"/></svg>';
  const massas = { civic:1180, vr6:1280, corvette: 1421, ferrari: 1485, ej25: 1270, ej22b: 1270,
    audi: 1290, bmw: 1395, ls: 1470, '2jz': 1550 }; // carroceria/configuração publicada em carros/*.js
  const timing = [
    ['60 FT', 'ft60', 3], ['330 FT', 'ft330', 3], ['1/8', 'oitavo', 3],
    ['ET', 'et', 3], ['Terminal', 'terminal', 1]
  ];
  const pontoArco = (angulo, raio = 76) => {
    const rad = angulo * Math.PI / 180;
    return [120 + Math.cos(rad) * raio, 98 + Math.sin(rad) * raio].map(n => n.toFixed(2)).join(' ');
  };
  const arco = (inicio, fim, raio = 76) =>
    `M${pontoArco(inicio, raio)} A${raio} ${raio} 0 ${fim - inicio > 180 ? 1 : 0} 1 ${pontoArco(fim, raio)}`;
  const marcasArco = Array.from({ length: 25 }, (_, i) =>
    `<path d="M${pontoArco(150 + i * 10, i % 4 === 0 ? 67 : 71)} L${pontoArco(150 + i * 10, 74)}"/>`).join('');
  const assinado = (valor, casas) => Number.isFinite(valor)
    ? (valor < 0 ? '−' : '+') + numero(Math.abs(valor), casas) : '—';
  const arte = nome => 'arte/lote/' + nome + '.webp';
  const titulo = (nome, apoio = '') => `<div class="titulo">${apoio ? `<p class="rotulo">${apoio}</p>` : ''}<h1>${nome}</h1></div>`;
  const dado = (nome, valor, grande = false) =>
    `<div class="dado${grande ? ' grande' : ''}"><span class="rotulo">${nome}</span><strong>${esc(valor)}</strong></div>`;
  const pct = (valor, total) => Number.isFinite(valor) && total > 0
    ? Math.max(0, Math.min(100, valor / total * 100)) + '%' : '0%';

  function lerLocal() {
    try { return JSON.parse(localStorage.getItem(chave)) || {}; }
    catch { return {}; }
  }

  function salvar() {
    try { localStorage.setItem(chave, JSON.stringify({ piloto, registros, campanha, variante, modo })); }
    catch { /* A sessão continua disponível com armazenamento bloqueado. */ }
  }

  function mensagem(texto, tipo = 'info') {
    const status = el('status');
    status.textContent = texto || '';
    status.dataset.tipo = tipo;
  }

  function dadosHub(dados = {}) {
    if (Array.isArray(dados.carros)) carros = dados.carros;
    if (dados.pecas) pecas = dados.pecas;
    if (Object.hasOwn(dados, 'carroId') && dados.carroId !== carroId) carroId = vitrineId = dados.carroId;
    if (Array.isArray(dados.possuidos)) possuidos = dados.possuidos;
    if (Array.isArray(dados.rivais)) rivais = dados.rivais;
    if (Object.hasOwn(dados, 'rep')) rep = dados.rep;
    if (Object.hasOwn(dados, 'nivel')) nivel = dados.nivel;
    else if (Number.isFinite(dados.rep)) nivel = 1 + Math.floor(dados.rep / 10);
    if (Object.hasOwn(cores, dados.cor)) corCarro = dados.cor;
    if (Object.hasOwn(dados, 'saldo')) saldo = dados.saldo;
    if (distancias.includes(dados.distancia)) distancia = dados.distancia;
    if (typeof dados.demo === 'boolean' && dados.demo !== demo) {
      demo = dados.demo;
      capitulo = campanha[demo ? 'demo' : 'motor'] === 1 ? 1 : 0;
      duelo = capitulo;
      cenaHistoria = duelo * 2;
    }
    if (!listaPecas()[pecaIndice]) pecaIndice = 0;
    hub = { ...hub, ...dados };
  }

  function cabecalho() {
    const logo = `${marca}<span>ARRANCADA</span>`;
    el('cabecalho').innerHTML = `<div class="identidade">${tela === 'login' ? logo : btn('ir:menu', logo, 'lockup', 'aria-label="Menu ARRANCADA"')}
      <span class="contexto">${esc(titulos[tela])}</span></div>
      <div class="conta"><span class="piloto">${esc(piloto || 'Piloto local')}</span>
      ${modo === 'arcade' ? '' : `<span class="saldo"><span class="rotulo">Carteira</span> <b id="saldo-topo">${brl(saldo)}</b></span>`}</div>`;
  }

  const semCarro = () => `<section class="entrada estado-sem-carro"><div class="conteudo">
    ${titulo(modo === 'arcade' ? 'Escolha um carro' : 'Nenhum carro na garagem', 'Garagem')}
    <p>${modo === 'arcade' ? 'Escolha qualquer carro para correr.' : 'Compre o primeiro na concessionária'}</p>
    <div>${btn('ir:dealer', modo === 'arcade' ? 'Escolher carro →' : 'Comprar carro →', 'primario')}</div>
    </div></section>`;
  const seletorCores = (comando, selecionada) => `<div class="amostras" aria-label="Cor do carro">
    ${Object.entries(cores).map(([id,nome]) => btn(comando + ':' + id, '', 'amostra', 
      `data-cor="${id}" aria-label="${nome}" aria-pressed="${id === selecionada}"`)).join('')}</div>`;
  const rivalAtual = () => rivais.find(r => r.id === rivalSetup) || rivais[0];
  const opcoesGaragem = () => carros.filter(c => modo === 'arcade' ? !c.chefe || c.id === carroId : possuidos.includes(c.id));
  const listaDealer = () => {
    const ofertas = new Map(carrosDealer.map(c => [c.id, c]));
    const base = modo === 'arcade' ? carros : catalogo.populares;
    return [...base.filter(c => !c.chefe).map(c => ({ ...c, ...ofertas.get(c.id) })), ...catalogo.chefes];
  };
  const grupoCarro = c => c.chefe ? 'Chefes · Fase final' : catalogo.fabricantes[c.fabricante] || 'Outros';
  const linhaCarro = c => [catalogo.categorias[c.categoria], c.classe, unidade(c.potCv ?? c.hp ?? c.potHp, 'cv')]
    .filter(Boolean).join(' · ');
  const filtroAtual = () => filtrosPorTela[tela] ||= { fabricante:'todos', categoria:'todos' };

  function filtrarLista(lista) {
    const { fabricante, categoria } = filtroAtual();
    return lista.filter(c => (fabricante === 'todos' || c.fabricante === fabricante) &&
      (categoria === 'todos' || c.categoria === categoria));
  }

  function colunaCarros(lista, selecionado, { rotulo, filtrar = true, controles = '', premio } = {}) {
    const visiveis = filtrar ? filtrarLista(lista) : lista;
    const grupos = new Map();
    for (const c of visiveis) {
      const nome = filtrar ? grupoCarro(c) : 'Adversários';
      if (!grupos.has(nome)) grupos.set(nome, []);
      grupos.get(nome).push(c);
    }
    const filtros = filtroAtual();
    const chips = (id, label, opcoes) => `<div class="grupo" role="group" aria-label="${label}">
      <span>${label}</span>${Object.entries({ todos:'Todos', ...opcoes }).map(([valor,nome]) =>
        btn('filtro-' + id + ':' + valor, nome, '', 'aria-pressed="' + (valor === filtros[id]) + '"')).join('')}</div>`;
    const indice = visiveis.indexOf(selecionado) + 1;
    const contagem = filtrar && filtros.categoria === 'todos' && !selecionado?.chefe ?
      visiveis.filter(c => !c.chefe).length : visiveis.length;
    return `<aside class="auto-col">
      <div class="auto-chips">
        ${filtrar ? chips('fabricante','Fabricante',{ ...catalogo.fabricantes, volkswagen:'VW' }) +
          chips('categoria','Categoria',catalogo.categorias) : ''}
        <span class="auto-contador" aria-live="polite">${indice} de ${contagem}</span>
      </div>
      <div class="auto-lista" role="listbox" aria-label="${rotulo}">
        ${[...grupos].map(([grupo,itens]) => `<div role="group" aria-label="${esc(grupo)}">
          <div class="auto-fabricante" aria-hidden="true">${esc(grupo)}</div>
          ${itens.map(c => {
            const atual = c === selecionado;
            const carro = filtrar ? c : carros.find(v => v.id === c.carroId);
            const resumo = filtrar ? linhaCarro(c) : `Nível ${numero(c.nivel)} · ${c.carro || carro?.nome || '—'}`;
            const valor = filtrar ? c.chefe ? '🔒' : modo === 'arcade' ? 'Livre' : Number.isFinite(c.preco) ? brl(c.preco) : '' :
              brl(premio(c));
            return btn('item-auto:' + esc(c.id), `<span class="auto-mini">${imagemMini(carro) || imagemOferta(carro, 'aco', true)}</span>
              <span><b>${esc(c.nome)}</b><small>${esc(resumo)}</small></span>
              <span class="auto-preco">${valor}${atual ? '<i aria-hidden="true">›</i>' : ''}</span>`,
              'auto-item' + (filtrar && c.chefe ? ' auto-chefe' : ''),
              `role="option" aria-selected="${atual}" tabindex="${atual ? 0 : -1}" data-busca="${esc(c.nome + '|' + (carro?.nome || ''))}"`);
          }).join('')}</div>`).join('') || '<p class="auto-vazio">Nenhum carro com esses filtros</p>'}
      </div>${controles}
    </aside>`;
  }

  function cenaCarro(c, contexto, cor, extra = '') {
    return `<div class="auto-cena">
      ${imagemOferta(c, cor, true)}
      <span class="auto-selo${c?.chefe && tela === 'dealer' ? ' auto-bloqueado' : ''}">${esc(contexto)}</span>
      <h1 class="nome-carro">${esc(c?.nome ?? 'Sem seleção')}</h1>${extra}
    </div>`;
  }

  function fichaCarro(c, amostras, acao) {
    const dadoFicha = (nome, valor, sufixo = '') => `<div class="auto-dado">
      <span>${nome}</span><strong>${esc(typeof valor === 'number' ? numero(valor) : valor)}<small>${sufixo}</small></strong></div>`;
    const tracao = { traseiro:'RWD', dianteiro:'FWD', integral:'AWD' }[c.tracao] || c.tracao;
    return `<div class="auto-ficha">
      ${dadoFicha('Potência', c.potCv ?? c.hp ?? c.potHp, ' cv')}
      ${dadoFicha('Torque', c.nm ?? c.tqNm, ' Nm')}
      ${dadoFicha('Massa', c.massa ?? massas[c.id], ' kg')}
      ${dadoFicha('Tração', tracao)}
      <div class="auto-ficha-base">${amostras}<small>${c.marchas ? c.marchas + ' marchas' : ''}${c.final ? ' · final ' + numero(c.final,2) : ''}</small>
      <div class="auto-acao">${acao}</div></div>
    </div>`;
  }

  function preparacaoAtual() {
    if (typeof hub.preparacao === 'string') return hub.preparacao;
    const nomes = Object.entries(hub.instaladas || {}).map(([slot, id]) =>
      (pecas[slot] || []).find(p => p.id === id && p.preco > 0)?.nome).filter(Boolean);
    return nomes.join(' · ') || 'De fábrica';
  }
  const semCarroOnline = () => `<section class="entrada estado-sem-carro"><div class="conteudo">
    ${titulo('Você precisa de um carro para correr online','Online')}
    <div>${btn('ir:dealer','Concessionária →','primario')}</div></div></section>`;

  function barraProgresso() {
    const faixa = el('progresso-hub');
    faixa.hidden = ['login','modo','corrida','staging','resultado',...rotasSociais].includes(tela);
    faixa.textContent = modo === 'arcade' ? 'ARCADE · ' + (carroAtual()?.nome || 'SEM CARRO') :
      'NÍVEL ' + numero(nivel) + ' · ' + (carroAtual()?.nome || 'SEM CARRO') + ' · REP ' + numero(rep) + ' · ' + brl(saldo);
  }

  function contextoProva() {
    return { distancia, carroId, modo, historia:historiaAtiva, capitulo:duelo,
      tipo:modo === 'arcade' ? 'treino' : tipoProva, dificuldade, aposta, rivalId:rivalAtual()?.id,
      instaladas:hub.instaladas, configuracao:hub.configuracao };
  }

  const rotasSociais = ['perfil-publico','desafio','evento'];
  const params = new URLSearchParams(location.search);
  const social = window.ARRANCADA_SOCIAL;
  const local = social.estado;
  const contaAtual = () => local.conta || (piloto ? { nome:piloto, handle:'piloto-local' } : null);
  let handlePublico = params.get('p') || social.perfis[0].handle;
  let abaPublica = 'garagem';
  let desafio = social.abrir(params.get('d'), location.hash);
  let painelDesafio = '';
  let provaSocial;
  let passagem;
  let avisoRecorde;
  let timerReplay;
  let semanaExibida;
  const pistaLivre = () => ({ 'copacabana':'Copacabana', 'golden-gate':'Golden Gate', 'reta-final':'Reta Final' })[rivalAtual()?.id] || 'Copacabana';
  const carroNome = id => carros.find(c => c.id === id)?.nome || '—';
  const prazo = fim => new Date(fim).toLocaleString('pt-BR', { dateStyle:'short', timeStyle:'short' });
  const melhorLocal = (pista, d) => corridasLocais().filter(r => !r.foul && r.distancia === d &&
    (r.pista || 'Copacabana') === pista && r.et > 0).sort((a,b) => a.et - b.et)[0];
  const rankingPista = (pista, d) => social.ranking(pista, d, corridasLocais());
  const notaDemo = '<footer class="social-nota">Dados de demonstração</footer>';

  function perfilLocal() {
    const conta = contaAtual();
    if (!conta) return null;
    const lista = corridasLocais();
    const vitorias = lista.filter(r => r.venceu && !r.foul).length;
    const melhores = new Map();
    for (const r of lista) {
      if (r.foul || !(r.et > 0)) continue;
      const nome = r.pista || 'Copacabana';
      const chave = nome + r.distancia;
      if (!melhores.has(chave) || melhores.get(chave).tempo > r.et) {
        melhores.set(chave, { nome, distancia:r.distancia, carroId:r.carroId, tempo:r.et });
      }
    }
    return { nome:conta.nome, handle:conta.handle, pais:'—', nivel:nivel ?? 1, xp:rep ?? 0, presenca:'online',
      horas:lista.reduce((total,r) => total + (r.et || 0), 0) / 3600,
      corridas:lista.length, vitorias, derrotas:lista.filter(r => r.venceu === false || r.foul).length,
      garagem:possuidos.map(id => {
        const c = carros.find(c => c.id === id);
        const montadas = (id === carroId ? hub.instaladas : null) || Object.fromEntries(
          Object.entries(catalogo.pecasPorCarro[id] || {}).map(([slot, itens]) => [slot,itens[0].id]));
        const itens = Object.values(catalogo.pecas).flat().filter(p => Object.values(montadas).includes(p.id));
        const etapa = itens.find(p => p.id === montadas.motor)?.stage?.replace(/^Stage\s*/i, '') || '0';
        return [id, etapa, c?.preco, itens.map(p => p.nome)];
      }),
      marcas:[...melhores.values()], conquistas:[...(lista.length ? ['Primeira passada'] : []), ...(vitorias ? ['Primeira vitória'] : [])],
      visibilidade:{ presenca:true, tempoJogo:true, derrotas:true, ...local.visibilidade } };
  }

  function quadroPublico() {
    const proprio = handlePublico === contaAtual()?.handle;
    const p = (proprio ? perfilLocal() : social.perfil(handlePublico)) || social.perfis[0];
    const marcas = p.marcas || social.tempos.filter(t => t.handle === p.handle);
    const posicao = t => [...new Set(rankingPista(t.nome, t.distancia).map(r => r.handle))].indexOf(p.handle) + 1;
    const coroas = [...new Set(marcas.filter(t => posicao(t) === 1).map(t => t.nome))];
    const abas = [['garagem','Garagem'],['tempos','Melhores tempos'],['coroas','Coroas'],['selos','Conquistas']];
    if (proprio) abas.push(['visibilidade','Visibilidade']);
    const numeros = [['Corridas',p.corridas],['Vitórias',p.vitorias],['Derrotas',p.visibilidade.derrotas ? p.derrotas : '—'],
      ['Aproveitamento',p.corridas ? Math.round(100 * p.vitorias / p.corridas) + '%' : '—'],
      ['Tempo de jogo',p.visibilidade.tempoJogo ? numero(p.horas,1) + ' h' : '—'],['Coroas',coroas.length]];
    const garagem = p.garagem.map(([id, stage, valor, itens]) => `<article class="social-carro">
      <div class="social-silhueta"><div class="auto-silhueta" data-perfil="${esc(carros.find(c => c.id === id)?.perfil || 'sport')}" aria-hidden="true"><i></i><i></i></div></div>
      <div><h2>${esc(carroNome(id))}</h2><p>Stage ${esc(stage)} · ${brl(valor)}</p>
      ${itens.length ? `<ul>${itens.map(peca => `<li>${esc(peca)}</li>`).join('')}</ul>` : '<p>Peças indisponíveis</p>'}</div>
      ${proprio ? '' : btn('desafiar:' + id,'Desafiar neste carro')}</article>`).join('');
    const tabela = `<table class="social-tabela"><thead><tr><th>Pista</th><th>Distância</th><th>Carro</th><th>ET</th><th>Posição</th></tr></thead>
      <tbody>${marcas.map(t => `<tr><th scope="row">${esc(t.nome)}</th><td>${t.distancia} m</td><td>${esc(carroNome(t.carroId))}</td>
      <td>${unidade(t.tempo,'s',3)}</td><td>${posicao(t) || '—'}</td></tr>`).join('')}</tbody></table>`;
    const selos = itens => itens.length ? `<ul class="social-selos">${itens.map(item => `<li>${esc(item)}</li>`).join('')}</ul>` : '<p>—</p>';
    const secoes = { garagem:garagem || '<p>Garagem vazia.</p>', tempos:marcas.length ? tabela : '<p>Sem tempos registrados.</p>',
      coroas:selos(coroas), selos:selos(p.conquistas),
      visibilidade:[['presenca','Presença'],['tempoJogo','Tempo de jogo'],['derrotas','Derrotas']].map(([id,nome]) =>
        btn('privacidade:' + id, nome + ' · ' + (p.visibilidade[id] ? 'Visível' : 'Oculto'), '', 'aria-pressed="' + p.visibilidade[id] + '"')).join('') };
    return `<section class="social social-perfil">
      <nav class="social-perfis" aria-label="Perfis públicos">${[...social.perfis, ...(contaAtual() ? [contaAtual()] : [])].map(item =>
        btn('publico:' + item.handle, '@' + esc(item.handle), '', 'aria-pressed="' + (item.handle === p.handle) + '"')).join('')}</nav>
      <header class="social-cabeca"><div><p class="rotulo">@${esc(p.handle)} · ${esc(p.pais)} · Nível ${p.nivel} · ${numero(p.xp)} XP</p>
      <h1>${esc(p.nome)}</h1></div><span class="social-presenca">${p.visibilidade.presenca ? esc(p.presenca) : '—'}</span>
      <div class="social-acoes">${proprio ? '' : btn('desafiar','Desafiar','primario') +
        btn('seguir',local.seguindo[p.handle] ? 'Seguindo' : 'Seguir', '', 'aria-pressed="' + Boolean(local.seguindo[p.handle]) + '"')}</div></header>
      <div class="social-numeros">${numeros.map(([nome, valor]) => dado(nome, valor)).join('')}</div>
      <nav class="social-abas" aria-label="Seções do perfil">${abas.map(([id,nome]) =>
        btn('aba-publica:' + id,nome,'','aria-pressed="' + (abaPublica === id) + '"')).join('')}</nav>
      <div class="social-rolagem" tabindex="0" aria-label="${esc(abas.find(([id]) => id === abaPublica)?.[1])}">${secoes[abaPublica]}</div>${notaDemo}</section>`;
  }

  function cartaoDesafio(d) {
    const foto = social.pista(d.pista)?.foto || 'arte/lote/v4-hero-largada.webp';
    return `<article class="social-card" aria-label="Card de desafio" style="--foto:url('${foto}')">
      <div><span class="social-card-marca">ARRANCADA</span><p>@${esc(d.deHandle)}</p></div>
      <div><p>${d.distancia} m</p><h2>${esc(d.pista)}</h2><strong>${numero(d.tempo,3)} <small>s</small></strong><p>Alguém faz melhor?</p></div>
    </article>`;
  }

  function quadroDesafio() {
    // Sem desafio na URL: mostra um desafio de demonstração para a tela não ficar vazia.
    const d = desafio || {
      id:'demo', deHandle:'brasa-demo', nome:'Bia Brasa', pais:'BR', pista:'Avenida Atlântica · Copacabana',
      distancia:402, carroId:'civic', tempo:13.35, tipo:'desafio',
      validade:Date.now() + 7*86400000, aceito:false, resultado:null
    };
    const expirou = Date.now() >= d.validade;
    const conta = contaAtual();
    const autor = d.nome || social.perfil(d.deHandle)?.nome || d.deHandle;
    const partida = d.resultado;
    const marca = partida?.et;
    const texto = partida?.foul ? 'Largada queimada' : marca < d.tempo ? 'Você bateu o tempo' : marca === d.tempo ? 'Empate' : 'Tempo a bater mantido';
    return `<section class="social social-desafio">
      <div class="social-preview">
        ${cartaoDesafio(d)}
        <div id="replay-desafio" class="social-replay" hidden><span>Replay · @${esc(d.deHandle)}</span>
          <progress aria-label="Posição do carro no replay" max="1" value="0"></progress><span id="replay-et" aria-hidden="true"></span></div>
      </div>
      <div class="social-rolagem social-convite">
        <div class="social-autor"><span class="rotulo">Desafiado por</span><strong>${esc(autor)} · @${esc(d.deHandle)}</strong><span>${esc(d.pais || '—')}</span></div>
        <h1>${esc(d.pista)} <small>${d.distancia} m</small></h1>
        <p>${esc(carroNome(d.carroId))}</p>
        <p class="social-alvo"><span>Tempo a bater</span><strong>${unidade(d.tempo,'s',3)}</strong></p>
        <p>${expirou ? 'Desafio encerrado' : 'Validade de 7 dias · até ' + prazo(d.validade)}</p>
        ${partida ? `<p class="social-placar"><strong>${texto}</strong><span>Você ${unidade(marca,'s',3)} · Alvo ${unidade(d.tempo,'s',3)}</span></p>` : ''}
        <div class="social-acoes">${expirou ? '' : btn('aceitar-desafio', d.aceito && conta ? 'Correr de novo' : 'Aceitar','primario')}
        ${btn('replay-desafio','Ver o replay')}${marca > 0 && !partida.foul ? btn('revidar','Revidar') : ''}${btn('copiar-desafio','Copiar link')}</div>
        ${!conta && !expirou && painelDesafio === 'cadastro' ? `<form id="cadastro-desafio" class="social-form">
          <label for="nome-desafio">Nome</label><input id="nome-desafio" autocomplete="nickname" maxlength="24" required>
          <label for="senha-desafio">Senha</label><input id="senha-desafio" type="password" autocomplete="new-password" minlength="6" maxlength="128" required>
          <button class="primario">Criar conta e correr</button></form>` : ''}
        <label for="link-desafio" ${painelDesafio === 'link' ? '' : 'hidden'}>Texto para compartilhar</label>
        <textarea id="link-desafio" rows="3" readonly ${painelDesafio === 'link' ? '' : 'hidden'}>${esc(textoDesafio(d))}</textarea>
      </div>${notaDemo}</section>`;
  }

  function quadroEvento() {
    const semana = semanaExibida = social.semana();
    const ingresso = local.semanas[semana.id];
    return `<section class="social social-evento" style="--foto:url('${semana.pista.foto}')">
      <div class="social-evento-capa"><span class="rotulo">Evento semanal</span><h1>${semana.pista.nome}</h1>
        <p>${semana.pista.distancia} m · Até ${prazo(semana.fim)}</p></div>
      <div class="social-evento-info">${dado('Saldo de fichas',numero(local.fichas),true)}
        <p>${ingresso?.completa ? 'Semana completa · +5 fichas resgatadas' : ingresso ? 'Inscrição confirmada · complete uma passada válida' : 'Complete uma passada válida para ganhar 5 fichas.'}</p>
        ${btn('entrar-evento', ingresso ? 'Correr no evento' : 'Entrar no evento (1 ficha)','primario', !ingresso && local.fichas < 1 ? 'disabled' : '')}
      </div>${notaDemo}</section>`;
  }

  function textoDesafio(d) {
    return `@${d.deHandle} · ${d.pista} · ${d.distancia} m · ${unidade(d.tempo,'s',3)}. Alguém faz melhor? ${social.link(d)}`;
  }

  function selecionarDesafio(d, compartilhar = false) {
    desafio = d;
    painelDesafio = compartilhar ? 'link' : '';
    navegar('desafio');
    if (compartilhar) el('link-desafio').focus();
  }

  function tocarReplay() {
    const painel = el('replay-desafio');
    if (!desafio?.replay?.length || !painel) { mensagem('Replay indisponível','aviso'); return; }
    painel.hidden = false;
    cancelAnimationFrame(timerReplay);
    const { replay, tempo } = desafio;
    const inicio = performance.now();
    function mostrar(agora) {
      if (!painel.isConnected) return;
      const f = Math.min(1, (agora - inicio) / (tempo * 1000));
      const i = f * (replay.length - 1);
      painel.querySelector('progress').value = replay[Math.floor(i)] + (replay[Math.ceil(i)] - replay[Math.floor(i)]) * (i % 1);
      el('replay-et').textContent = unidade(f * tempo,'s',2);
      if (f < 1) timerReplay = requestAnimationFrame(mostrar);
    }
    timerReplay = requestAnimationFrame(mostrar);
  }

  function iniciarSocial(prova) {
    if (!carroAtual()) {
      // O jogador sem garagem pode correr no Arcade já existente.
      modo = 'arcade';
      salvar();
      window.dispatchEvent(new CustomEvent('arrancada:modo',{detail:modo}));
      const origem = tela;
      acao('trocarTela',origem);
      if (!carroAtual()) acao('trocarCarro','civic');
      if (tela !== origem) acao('trocarTela',origem);
    }
    if (!carroAtual()) { mensagem('Escolha um carro na garagem antes de correr','aviso'); return false; }
    historiaAtiva = false;
    provaSocial = prova;
    distancia = prova.distancia;
    alinharCorrida({ ...contextoProva(), tipo:'treino', historia:false, rivalId:undefined });
    return true;
  }

  function aceitarDesafio() {
    if (!desafio || Date.now() >= desafio.validade) { refazer(); return; }
    if (!contaAtual()) {
      painelDesafio = 'cadastro';
      refazer();
      el('nome-desafio').focus();
      return;
    }
    const d = desafio;
    if (iniciarSocial({ tipo:'desafio', id:d.id, pista:d.pista, distancia:d.distancia })) {
      d.aceito = true;
      social.salvar();
    }
  }

  function entrarEvento() {
    const atual = social.semana();
    if (atual.id !== semanaExibida?.id) { refazer(); return; }
    const ingresso = local.semanas[atual.id];
    if (!ingresso && local.fichas < 1) return;
    if (iniciarSocial({ tipo:'evento', id:atual.id, pista:atual.pista.nome, distancia:atual.pista.distancia, fim:atual.fim }) && !ingresso) {
      local.fichas--;
      local.semanas[atual.id] = { completa:false };
      social.salvar();
    }
  }

  function alinharCorrida(setup) {
    window.dispatchEvent(new CustomEvent('arrancada:setup',{detail:setup}));
    navegar('staging');
    acao('irParaFaixa');
  }

  function leiturasRecordes() {
    const emProva = local.desafios[provaSocial?.id];
    const nomePista = provaSocial?.pista || pistaLivre();
    const melhor = melhorLocal(nomePista, distancia);
    const recorde = rankingPista(nomePista, distancia)[0];
    const rival = multiplayerAtivo ? rede.rival?.nome : rivalAtual()?.nome;
    const anterior = corridasLocais().findLast(r => r.rivalNome === rival && r.pista === nomePista && r.distancia === distancia);
    return { nomePista, melhor, recorde, rival:emProva ? '@' + emProva.deHandle : rival,
      tempoRival:emProva?.tempo ?? anterior?.etRival, carroId, chefe:!provaSocial && !multiplayerAtivo && carros.find(c => c.id === rivalAtual()?.carroId)?.chefe ? rivalAtual().id : null,
      pontos:[] };
  }

  function registrarSocial(r) {
    const p = passagem || leiturasRecordes();
    const valida = !r.foul && Number.isFinite(r.et) && r.et > 0;
    const conta = contaAtual();
    const prova = provaSocial;
    const replay = !valida ? [] : Array.from({ length:32 }, (_,i) => {
      const t = r.et * i / 31;
      const indice = p.pontos.findIndex(([tempo]) => tempo >= t);
      if (i === 31) return 1;
      if (indice <= 0) return indice === 0 ? p.pontos[0][1] : p.pontos.at(-1)?.[1] ?? 0;
      const [a,x] = p.pontos[indice - 1], [b,y] = p.pontos[indice];
      return Math.round((x + (y - x) * (t - a) / (b - a)) * 1000) / 1000;
    });
    let premio = 0;
    if (valida && r.et < (p.melhor?.et ?? Infinity)) premio++;
    if (valida && r.venceu && p.chefe && !local.chefes[p.chefe]) {
      local.chefes[p.chefe] = true;
      premio += 3;
    }
    if (prova?.tipo === 'evento' && valida && Date.now() < prova.fim && local.semanas[prova.id] && !local.semanas[prova.id].completa) {
      local.semanas[prova.id].completa = true;
      premio += 5;
    }
    if (prova?.tipo === 'desafio') {
      const d = local.desafios[prova.id];
      if (d && Date.now() < d.validade && (valida ? !(d.resultado?.et > 0) || r.et < d.resultado.et : !d.resultado)) {
        d.resultado = { et:valida ? r.et : null, foul:Boolean(r.foul), carroId:p.carroId, replay:valida ? replay : [] };
      }
    }
    local.fichas += premio;
    social.salvar();
    return { pista:p.nomePista, carroId:p.carroId, handle:conta?.handle || 'piloto-local', replay:valida ? replay : undefined,
      novoRecorde:valida && r.et < (p.recorde?.tempo ?? Infinity), premio };
  }

  const views = {
    'perfil-publico':quadroPublico,
    desafio:quadroDesafio,
    evento:quadroEvento,
    login() {
      return `<section class="fundo entrada"><div class="conteudo">
        ${titulo('ARRANCADA', 'Pista de arrancada')}
        <form id="entrada"><label for="piloto">Nome do piloto</label>
          <input id="piloto" name="piloto" autocomplete="nickname" maxlength="24" required value="${esc(piloto)}">
          <button class="primario">Entrar na pista <span aria-hidden="true">→</span></button>
        </form></div></section>`;
    },
    menu() {
      const destinos = [['livre','Corrida livre'], ['ir:garagem','Garagem'], ['ir:loja','Preparação'],
        ['ir:dino','Dinamômetro'], ['ir:ranking','Ranking'], ['ir:perfil','Perfil']];
      return `<section class="menu">
        <div class="capa">${titulo('ARRANCADA', 'Arrancada noturna')}
          <p class="chamada-apoio">402 METROS <i></i> NOITE <i></i> RUA</p>
          <div class="acoes capa-acoes">${btn('historia', 'História <span aria-hidden="true">↗</span>', 'historia-atalho')}
          ${btn('ir:online', 'Online <span aria-hidden="true">↗</span>', 'historia-atalho')}
          ${btn('ir:perfil-publico','Perfis públicos','historia-atalho')}${btn('ir:evento','Evento semanal','historia-atalho')}</div>
        </div>
        <nav class="rail" aria-label="Destinos do jogo">
          ${destinos.map(([id, nome], i) => btn(id,
            `<span class="ordem">0${i + 1}</span><span>${nome}</span><span class="seta" aria-hidden="true">→</span>`,
            i === 0 ? 'destaque' : '')).join('')}
        </nav>
        <div class="capa-base"><span class="carro-atual"><small>Carro atual</small> <strong>${esc(carroAtual()?.nome || '—')}</strong></span>
          ${modo === 'arcade' ? '<span>Arcade</span>' : `<span><small>Carteira</small> <strong id="saldo-menu">${brl(saldo)}</strong></span>`}</div>
      </section>`;
    },
    modo() {
      return `<section class="entrada escolha-modo"><div class="conteudo">${titulo('Escolha o modo','ARRANCADA')}
        <div class="modos">${btn('modo:carreira','<strong>Carreira</strong><span>Compre, prepare e dispute por REP.</span>','primario')}
          ${btn('modo:arcade','<strong>Arcade</strong><span>Todos os carros liberados.</span>')}</div></div></section>`;
    },
    dealer() {
      const lista = listaDealer();
      const visiveis = filtrarLista(lista);
      const c = visiveis.find(c => c.id === ofertaCarro) || visiveis[0];
      ofertaCarro = c?.id;
      const tem = possuidos.includes(c?.id);
      const falta = Number.isFinite(saldo) && Number.isFinite(c?.preco) && saldo < c.preco;
      const podeComprar = c && !c.chefe && !tem && !falta && Number.isFinite(c.preco) && Number.isFinite(saldo);
      const estado = tem ? 'Na sua garagem' : falta ? 'Faltam ' + brl(c.preco - saldo) : '';
      const compra = !c || c.chefe ? '' : modo === 'arcade' ? btn('comprar-carro','Escolher carro','primario') :
        `<strong>${brl(c.preco)}</strong>${btn('comprar-carro',estado || 'Comprar carro','primario',podeComprar ? '' : 'disabled')}`;
      return `<section class="layout-auto">
        ${colunaCarros(lista,c,{ rotulo:'Carros do catálogo' })}
        <div class="auto-palco">
          ${cenaCarro(c,c?.chefe ? '🔒 Chefes · Fase final' : 'Concessionária' + (c?.classe ? ' · Classe ' + c.classe : ''),corOferta)}
          ${c ? fichaCarro(c,seletorCores('cor-oferta',corOferta),compra) : ''}
        </div></section>`;
    },
    garagem() {
      if (!carroAtual()) return semCarro();
      const lista = opcoesGaragem();
      const visiveis = filtrarLista(lista);
      const c = visiveis.find(v => v.id === vitrineId) || visiveis[0];
      vitrineId = c?.id;
      const atual = c?.id === carroId;
      const cor = atual ? corCarro : corVitrine || hub.coresPorCarro?.[c?.id] || 'aco';
      const controles = `<nav class="auto-garagem" aria-label="Garagem">${btn('ir:dealer','Comprar carro')}
        ${btn('ir:personalizar','Personalizar')}${btn('ir:loja','Desempenho')}${btn('ir:pre','Correr →','primario')}</nav>`;
      const configuracao = c && atual ? {
        ...c,
        potCv: pecas.motor?.find(p => p.id === hub.instaladas?.motor && p.stage && Number.isFinite(p.configuracao))?.configuracao ?? c.potCv,
        final: pecas.diferencial?.find(p => p.id === hub.instaladas?.diferencial && Number.isFinite(p.configuracao))?.configuracao ?? c.final
      } : c;
      return `<section class="layout-auto">
        ${colunaCarros(lista,c,{ rotulo:'Carros da garagem', controles })}
        <div class="auto-palco">
          ${cenaCarro(c, atual ? 'Garagem · Carro atual' : 'Garagem', cor)}
          ${c ? fichaCarro(configuracao,seletorCores(atual ? 'pintar' : 'cor-vitrine',cor),atual ?
            `<span>${esc(preparacaoAtual())}</span>` : btn('usar-carro','Selecionar carro','primario')) : ''}
        </div></section>`;
    },
    personalizar() {
      const c = carroAtual();
      if (!c) return semCarro();
      return `<section class="nova-tela personalizar"><div class="conteudo">
        ${titulo('Personalizar',esc(c.nome))}
        <div class="carviewer">${imagemOferta(c,corCarro)}</div>
        ${seletorCores('pintar',corCarro)}
        <p>Rebaixar e aero · indisponíveis nesta versão</p>
        <div class="acoes">${btn('ir:garagem','Garagem','primario')}</div>
      </div></section>`;
    },
    pre() {
      if (!carroAtual()) return semCarro();
      const rival = rivalAtual();
      const c = carros.find(c => c.id === rival?.carroId);
      const premio = economia.dificuldades[dificuldade];
      const valorPremio = r => tipoProva === 'treino' ? 0 : hub.primeiroPremio?.[r.id]
        ? premio.premio * economia.repeticao : premio.premio + (hub.primeiroPremio ? economia.primeiraVitoria : 0);
      const risco = tipoProva === 'documento' ? 'Na derrota você perde o seu carro.' : '';
      const documentoDisponivel = tipoProva !== 'documento' || modo === 'arcade' ||
        Boolean(rival?.carroId && !c?.chefe && !possuidos.includes(rival.carroId));
      const trilho = (rotulo, atual, opcoes) => `<div class="auto-trilho"><span>${rotulo}</span><strong>${atual}</strong>
        <div role="group" aria-label="${rotulo}">${opcoes}</div></div>`;
      const seuCarro = `<div class="auto-seu-carro"><span class="auto-mini">${imagemOferta(carroAtual(),corCarro,true)}</span>
        <span><b>${esc(carroAtual().nome)}</b><small>${esc(preparacaoAtual())}</small></span></div>`;
      return `<section class="layout-auto auto-prova">
        ${colunaCarros(rivais,rival,{ rotulo:'Adversários', filtrar:false, premio:valorPremio })}
        <div class="auto-palco">
          ${cenaCarro(c || (rival ? { nome:rival.carro || rival.nome } : null),rival ? 'Setup da prova · ' + rival.nome : 'Setup da prova','aco',seuCarro)}
          <div class="auto-setup">
            ${trilho('Distância',distancia + ' m',distancias.map(d => btn('dist:' + d,d,'','aria-pressed="' + (d === distancia) + '"')).join(''))}
            ${trilho('Dificuldade',premio.nome,Object.entries(economia.dificuldades).map(([id,d]) =>
              btn('dificuldade:' + id,d.nome,'','aria-pressed="' + (id === dificuldade) + '"')).join(''))}
            <div class="auto-largada">
              ${modo === 'arcade' ? '' : `<div class="auto-tipo" role="group" aria-label="Tipo de corrida">
                ${[['treino','Treino'],['aposta','Aposta'],['documento','Documento']].map(([id,n]) =>
                  btn('tipo:' + id,n,'','aria-pressed="' + (id === tipoProva) + '"')).join('')}
                ${tipoProva === 'aposta' ? `<label>Aposta (R$) <input id="aposta" type="number" min="100" max="5000" step="1" value="${aposta}"></label>` : ''}
              </div>`}
              ${btn('ir-faixa','Largar','primario',rival && documentoDisponivel ? '' : 'disabled')}
              ${modo !== 'arcade' && risco ? `<small class="auto-risco">${documentoDisponivel ? risco : 'Documento indisponível para este rival.'}</small>` : ''}
            </div>
          </div>
        </div></section>`;
    },
    staging() {
      if (!carroAtual()) return semCarro();
      return `<section class="staging linha-staging">
        <div class="conteudo">${titulo('Na faixa','Staging')}
          <div class="stage-corpo"><div class="leitura-staging" id="leitura-staging"></div>
            <div class="carro-staging">${imagemOferta(carroAtual(),corCarro)}</div></div>
          <div class="acoes">${btn('burnout','Segure Espaço · Burnout','primario','aria-keyshortcuts="Space"')}
            ${btn('rolar','Rolar →','','aria-keyshortcuts="ArrowRight"')}
            ${btn('rolar-longo','Avanço longo')}
            ${btn('ir:pre','Voltar ao setup')}</div>
        </div></section>`;
    },
    corrida() {
      if (!carroAtual()) return semCarro();
      const { melhor, recorde, rival, tempoRival } = passagem || leiturasRecordes();
      return `<section class="corrida" data-hud="${variante}" aria-label="Corrida">
        <div class="visor">
          <div id="cena"><div id="rival-cena" aria-hidden="true" hidden><i></i><i></i></div></div>
          <div class="cronoboard">
            <div><span class="rotulo">Cronômetro</span><strong id="tempo">—</strong></div>
            <div class="hud-recordes" aria-label="Tempos de referência">
              <span><b>Seu melhor</b><strong>${unidade(melhor?.et,'s',3)}</strong></span>
              <span><b>Recorde</b><strong>${unidade(recorde?.tempo,'s',3)}</strong>
                ${recorde ? `<small>@${esc(recorde.handle)} · ${esc(recorde.pais)}</small>` : ''}</span>
              <span><b>Rival</b><strong id="tempo-rival">${unidade(tempoRival,'s',3)}</strong><small>${esc(rival)}</small></span>
            </div>
            <div><span class="rotulo">Percurso</span><strong id="metros">— / ${distancia} m</strong></div>
          </div>
          <div id="arvore" class="arvore" data-fase="apagada">
            <div class="lampadas" aria-hidden="true"><i></i><i></i><i></i></div>
            <div class="leitura-arvore"><strong id="fase" aria-live="polite">Árvore apagada</strong><span id="reacao">Reação —</span></div>
          </div>
          <div class="posicoes">
            <div class="gap"><span class="rotulo" id="nome-gap">Gap rival</span><strong id="gap-rival">—</strong></div>
            <div class="faixas" aria-label="Posições na pista">
              <div><span>Você</span><i class="faixa"><b id="pos-piloto" hidden></b></i></div>
              <div><span>Rival</span><i class="faixa"><b id="pos-rival" hidden></b></i></div>
            </div>
          </div>
          <div class="instrumentos">
            <div class="giro">
              <svg class="mostrador" viewBox="0 0 240 164" aria-hidden="true">
                <defs><pattern id="hachura" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
                  <rect width="2" height="4" fill="#C91F2C"/></pattern></defs>
                <path class="arco-trilho" d="${arco(150,390)}"/>
                <path id="corte" hidden stroke="url(#hachura)" d="${arco(366,390)}"/>
                <g class="marcas-arco">${marcasArco}</g>
                <path id="rpm-barra" d="${arco(150,390)}" pathLength="100" stroke-dasharray="0 100"/>
                <line id="troca" x1="120" y1="17" x2="120" y2="30" hidden/>
                <line id="ponteiro" x1="120" y1="24" x2="120" y2="38" hidden/>
              </svg>
              <div id="shift-leds" aria-hidden="true" hidden>${'<i></i>'.repeat(hub.configuracao?.acessorio?.leds ?? 10)}</div>
              <div class="velocidade"><strong id="kmh">—</strong><span class="rotulo">km/h</span></div>
              <div class="marcha"><strong id="marcha">—</strong><span class="rotulo">Marcha</span></div>
              <div class="giro-nota"><b id="rpm">—</b> RPM <strong id="shift">Sem leitura</strong></div>
              <div class="limites"><span id="rpm-troca">Troca —</span><span id="rpm-corte">Corte —</span></div>
            </div>
            <div class="auxiliares">
              <div class="nitrometro"><span class="barra-nitro" aria-hidden="true"></span><span>Nitro <b id="nitro">—</b></span></div>
              <div><span>Pedal</span><b id="pedal">—</b></div>
              <div><span>Temp.</span><b id="temp">—</b></div>
            </div>
          </div>
        </div>
        <div class="controles" aria-label="Controles da corrida">
          ${btn('largada', multiplayerAtivo ? 'Sincronizada' : 'Armar', 'primario', 'id="armar"')}
          ${btn('gas', 'Pedal <kbd>Espaço</kbd>', '', 'aria-keyshortcuts="Space" aria-pressed="false"')}
          ${btn('reduzir', '− <kbd>↓</kbd>', '', 'aria-label="Reduzir marcha" aria-keyshortcuts="ArrowDown"')}
          ${btn('subir', '+ <kbd>↑</kbd>', '', 'aria-label="Subir marcha" aria-keyshortcuts="ArrowUp"')}
          ${btn('nitro', 'Nitro <kbd>N</kbd>', '', 'aria-keyshortcuts="N" aria-pressed="false"')}
          ${btn('pausa', 'Pausa <kbd>P</kbd>', '', 'aria-keyshortcuts="P"')}
          ${btn('hud', `<span id="hud-nome">${variante}</span> <kbd>V</kbd>`, '', 'aria-keyshortcuts="V" aria-label="Alternar entre HUD Rua e Pista"')}
        </div>
        </section>`;
    },
    resultado() {
      const r = resultado || {};
      const chamada = r.foul ? 'Queimou' : r.venceu === true ? 'Vitória' : r.venceu === false && r.dif === 0 ? 'Empate' : r.venceu === false ? 'Derrota' : 'Resultado';
      const comparacao = !Number.isFinite(r.dif) ? 'Margem —' : r.dif === 0 ? 'Empate' :
        unidade(Math.abs(r.dif), 's', 3) + (r.foul || typeof r.venceu !== 'boolean' ? ' de diferença' : r.venceu ? ' à frente' : ' atrás');
      const parciais = hub.parciais || {};
      const voce = { ...parciais.voce, ft60: parciais.voce?.ft60 ?? hub.sessentaPes, et:r.et, terminal:r.trap };
      const rival = { ...parciais.rival, et:r.etRival };
      const linha = (nome, dados) => `<tr><th scope="row">${esc(nome)}</th>${timing.map(([, chave, casas]) =>
        `<td>${numero(dados[chave], casas)}</td>`).join('')}</tr>`;
      const delta = Object.fromEntries(timing.map(([, chave, casas]) => [chave,
        assinado(Number.isFinite(voce[chave]) && Number.isFinite(rival[chave]) ? voce[chave] - rival[chave] : NaN, casas)]));
      return `<section class="chegada ${r.venceu && !r.foul ? 'vitoria' : ''}">
        <div class="conteudo">
          <div class="placar-topo">
            ${titulo(chamada, `Ficha da passada · ${distancia} m`)}
            ${modo === 'arcade' ? '' : `<div class="premiacao"><span>Prêmio <b>${brl(r.premio ?? hub.premio)}</b></span>
              ${modo !== 'arcade' && Number.isFinite(r.rep) ? `<span>REP ${numero(r.rep)} <b>Nível ${numero(r.nivel)}</b></span>` : ''}
              <span>Saldo <b id="saldo-resultado">${brl(saldo)}</b></span>
              ${hub.premioMensagem ? `<small class="premio-nota">${esc(hub.premioMensagem)}</small>` : ''}</div>`}
          </div>
          <p class="margem">${esc(comparacao)} <span>Reação ${unidade(r.reacao,'s',3)}</span></p>
          <table class="timing" aria-label="Parciais em segundos e velocidade terminal em quilômetros por hora">
            <thead><tr><th scope="col">Faixa</th>${timing.map(([nome]) => `<th scope="col">${nome}</th>`).join('')}</tr></thead>
            <tbody>${linha('Você',voce)}${linha(multiplayerAtivo ? rede.rival?.nome || 'Rival' : 'Rival',rival)}
            <tr class="delta"><th scope="row">Δ</th>${timing.map(([, chave]) => `<td>${delta[chave]}</td>`).join('')}</tr></tbody>
          </table>
          <div class="acoes quatro">${multiplayerAtivo ?
            btn('revanche', rede.rival?.saiu ? 'Rival saiu' : revanchePendente ? 'Revanche aguardando o rival' : 'Revanche',
              'primario', revanchePendente || rede.rival?.saiu ? 'disabled' : '') +
              btn('ir:online', 'Sair para o lobby') :
            btn('ir:garagem', 'Garagem', 'primario') + btn('proximo', 'Próximo rival') + btn('ir:loja', 'Preparação')}
            ${btn('ir:menu', 'Menu')}</div>
        </div></section>`;
    },
    loja() {
      if (!carroAtual()) return semCarro();
      const lista = listaPecas();
      const peca = lista[pecaIndice] || {};
      const carro = carroAtual();
      const motor = carro?.motorRotulo?.split(' ')[0] || carro?.motor?.toUpperCase();
      const instalada = hub.instaladas?.[slot] === peca.id && Boolean(peca.id);
      const fabrica = peca.preco === 0;
      const rotuloFabrica = instalada ? 'De fábrica · já instalada' : 'De fábrica';
      const compativel = compatibilidade(peca);
      const oferta = condicao === 'usada' ? peca.precoUsado : peca.preco;
      const falta = Number.isFinite(oferta) && Number.isFinite(saldo) && oferta > saldo;
      const comprada = hub.compradas?.includes(peca.id);
      const bloqueada = Number.isFinite(peca.repMin) && modo !== 'arcade' && (rep ?? 0) < peca.repMin;
      let estado = 'Compatibilidade —';
      if (!peca.id) estado = 'Catálogo não publicado';
      else if (instalada) estado = fabrica ? rotuloFabrica : 'Instalada no ' + (motor || 'motor atual');
      else if (compativel === false) estado = 'Incompatível com o ' + (motor || 'motor atual');
      else if (bloqueada) estado = '🔒 Libera com REP ' + numero(peca.repMin);
      else if (falta) estado = 'Faltam ' + brl(oferta - saldo) + ' para comprar esta peça';
      else if (!Number.isFinite(saldo) && !comprada) estado = 'Saldo —';
      else if (compativel) estado = comprada ? 'Disponível para instalar' : 'Compatível';
      const usado = Number.isFinite(peca.condicaoUsada) ? 'Usada · ' + unidade(peca.condicaoUsada, '%').replace(' %', '%') + ' de condição · ' : 'Usada · Condição — · ';
      const atual = peca.atual ?? lista.find(p => p.id === hub.instaladas?.[slot])?.comPeca;
      const comparacao = peca.efeitoMedido || (peca.parametro && Number.isFinite(peca.configuracao)
        ? peca.parametro + ' · configuração' : 'Efeito sem medição publicada');
      const comPeca = peca.comPeca ?? (Number.isFinite(peca.configuracao) ? numero(peca.configuracao, 2) : '—');
      return `<section class="loja"><nav class="loja-topo" aria-label="Slots da preparação">
        <span class="rotulo">Preparação</span><div class="slots">${Object.entries(slots).map(([id, nome]) =>
          btn('slot:' + id, nome, '', 'aria-pressed="' + (id === slot) + '"')).join('')}</div></nav>
        <div class="loja-corpo"><div class="oferta">
          ${titulo(esc(peca.nome || 'Catálogo'), esc([slots[slot], peca.stage, peca.stage ? 'REP ' + peca.repMin : ''].filter(Boolean).join(' · ')))}
          <div class="seletor">
            ${btn('peca:-1', '←', '', 'aria-label="Peça anterior"' + (lista.length < 2 ? ' disabled' : ''))}
            <select id="catalogo-pecas" aria-label="Trocar de peça" ${lista.length > 1 ? '' : 'disabled'}>
              <option value="" selected disabled>${lista.length ? 'Trocar de peça' : 'Sem peças publicadas'}</option>
              ${lista.map((p, i) => i === pecaIndice ? '' : `<option value="${i}">${esc(p.nome)}</option>`).join('')}</select>
            ${btn('peca:1', '→', '', 'aria-label="Próxima peça"' + (lista.length < 2 ? ' disabled' : ''))}
          </div>
          <div class="segmentos precos" aria-label="Condição da peça">
            ${fabrica ? `<span class="oferta-fabrica"${instalada ? ' id="compatibilidade"' : ''}>${rotuloFabrica}</span>` :
              btn('condicao:nova', 'Nova · ' + esc(brl(peca.preco)), '', 'aria-pressed="' + (condicao === 'nova') + '"') +
              (Number.isFinite(peca.precoUsado) ? btn('condicao:usada', esc(usado + brl(peca.precoUsado)), '', 'aria-pressed="' + (condicao === 'usada') + '"') : '')}
          </div>
          ${fabrica && instalada ? '' : `<p id="compatibilidade">${esc(estado)}</p>`}
        </div>
        <div class="comparacao">
          ${compararPecas(atual, comPeca, comparacao, peca)}
          <p>${['pneu','embreagem'].includes(slot) ? 'Δcv = 0 · ' : ''}${esc(comparacao)}</p>
          <div class="acoes">${btn('comprar', 'Comprar', 'primario',
            fabrica || bloqueada || !compativel || compraIndisponivel(oferta) || comprada || instalada ? 'disabled' : '')}
            ${btn('instalar', 'Instalar', '', compativel && !bloqueada && (fabrica || comprada) && !instalada ? '' : 'disabled')}</div>
        </div></div></section>`;
    },
    ranking() {
      const lista = corridasLocais().filter(r => !r.foul && r.distancia === distanciaRanking);
      const escolhe = (campo, menor) => {
        const validos = lista.filter(r => Number.isFinite(r[campo]));
        return validos.length ? Math[menor ? 'min' : 'max'](...validos.map(r => r[campo])) : null;
      };
      return `<section class="arquivo"><div class="conteudo">${titulo('Ranking', 'Recordes deste aparelho')}
        <div class="segmentos">${distancias.map(d => btn('rank:' + d, d + ' m', '', 'aria-pressed="' + (d === distanciaRanking) + '"')).join('')}</div>
        <div class="dados col3">
          ${dado('Melhor ET', unidade(escolhe('et', true), 's', 3), true)}
          ${dado('Maior terminal', unidade(escolhe('trap', false), 'km/h', 1), true)}
          ${dado('Melhor 60 ft', unidade(escolhe('sessentaPes', true), 's', 3), true)}
        </div><p>${lista.length ? 'Passadas válidas registradas neste aparelho.' : 'Sem passada válida nesta distância.'}</p>
        <div class="ranking-social">${rankingPista(social.pistas.find(p => p.distancia === distanciaRanking)?.nome, distanciaRanking).slice(0,1)
          .map(r => `<p>Recorde · ${esc(r.pista || r.nome)} · ${unidade(r.tempo,'s',3)} · @${esc(r.handle)} · ${esc(r.pais)}</p>`).join('')}
          ${btn('ir:perfil-publico','Perfis públicos')}</div>
        </div></section>`;
    },
    perfil() {
      const locais = corridasLocais();
      const vitorias = hub.vitorias ?? locais.filter(r => r.venceu && !r.foul).length;
      const corridas = hub.corridas ?? locais.length;
      return `<section class="arquivo perfil"><div class="conteudo">
        ${titulo(esc(piloto || 'Piloto local'), 'Perfil')}
        <div class="dados col3">${dado('Corridas', numero(corridas), true)}
          ${dado('Vitórias', numero(vitorias), true)}
          ${dado('Carteira', brl(saldo), true).replace('<strong>', '<strong id="saldo-perfil">')}</div>
        <div class="dados col2">${dado('Carro atual', carroAtual()?.nome)}
          ${dado('Conquista', vitorias ? 'Primeira vitória' : corridas ? 'Primeira passada' : '—')}</div>
        <div class="acoes">${btn('ir:login', 'Editar nome')}${btn('ir:modo', 'Modo')}${btn('ir:ranking', 'Ver recordes')}
          ${btn('publico:' + (contaAtual()?.handle || social.perfis[0].handle),'Perfil público')}</div>
      </div></section>`;
    },
    dino() {
      if (!carroAtual()) return semCarro();
      const pontos = Array.isArray(hub.curva) ? hub.curva.filter(p => p && Number.isFinite(p.rpm)) : [];
      const torque = pontos.filter(p => Number.isFinite(p.torqueNm));
      const potencia = pontos.filter(p => Number.isFinite(p.potenciaHp));
      const temCurva = torque.length > 1 || potencia.length > 1;
      return `<section class="dino">${titulo('Dinamômetro', esc(carroAtual()?.nome))}
        <div class="grafico">${temCurva ? grafico(pontos, torque, potencia) :
          '<div><strong>Curva não publicada</strong><p>A bancada precisa enviar séries medidas por RPM de torque ou potência.</p></div>'}</div>
        <div class="dados col2">${dado('Pico de torque', unidade(hub.picoTq, 'Nm'))}${dado('Pico de potência', unidade(hub.picoPotHp, 'hp'))}</div>
      </section>`;
    },
    online() {
      if (!carroAtual()) return semCarroOnline();
      const salas = Array.isArray(rede.salas) ? rede.salas : [];
      const limite = tamanhoPaginaSalas();
      const paginas = Math.ceil(salas.length / limite);
      paginaSalas = Math.max(0, Math.min(paginaSalas, paginas - 1));
      const visiveis = salas.slice(paginaSalas * limite, (paginaSalas + 1) * limite);
      if (!visiveis.some(s => s.codigo === salaSelecionada)) salaSelecionada = visiveis[0]?.codigo;
      const linhas = visiveis.map(s => `<tr>
        <th scope="row">${btn('selecionar-sala', esc(s.codigo), '',
          `data-codigo="${esc(s.codigo)}" aria-label="Selecionar sala ${esc(s.codigo)}" aria-pressed="${s.codigo === salaSelecionada}"`)}</th>
        <td>${unidade(s.distancia,'m')}</td><td>${esc(s.carro)}</td><td>${esc(s.rival)}</td>
        <td>${unidade(s.ping,'ms')}</td><td>${esc(rotuloRede(s.estado))}</td></tr>`).join('');
      return `<section class="online">${titulo('Online','Multiplayer')}<div class="online-carro">${esc(carroAtual().nome)} · ${esc(preparacaoAtual())}</div>
        <div class="lobby-corpo"><div class="lobby-lista"><table class="lista-salas" aria-label="Salas abertas"><thead><tr>
          ${['Sala','Distância','Carro','Rival','Ping','Estado'].map(c => `<th scope="col">${c}</th>`).join('')}
        </tr></thead><tbody>${linhas || '<tr><td colspan="6">Nenhuma sala aberta agora · crie a sua</td></tr>'}</tbody></table>
        ${paginas > 1 ? `<div class="paginacao">${btn('salas:-1','←','', 'aria-label="Página anterior"' + (paginaSalas === 0 ? ' disabled' : ''))}
          <span class="mono">${paginaSalas + 1} / ${paginas}</span>
          ${btn('salas:1','→','', 'aria-label="Próxima página"' + (paginaSalas === paginas - 1 ? ' disabled' : ''))}</div>` : ''}
        </div><aside id="detalhe-sala" aria-label="Detalhe da sala selecionada">${detalheSala()}</aside></div>
        <div class="online-acoes">${btn('criar-sala','Criar sala','primario')}
          <form class="codigo-form" id="entrar-codigo"><input id="codigo" name="codigo" aria-label="Código da sala de seis caracteres"
            placeholder="CÓDIGO" autocomplete="off" required minlength="6" maxlength="6" pattern="[A-Za-z0-9]{6}">
            <button>Entrar com código</button></form>${btn('atualizar-salas','Atualizar')}</div>
      </section>`;
    },
    sala() {
      if (!carroAtual()) return semCarroOnline();
      const sala = rede.sala || {};
      const eu = { ...rede.eu, nome:rede.eu?.nome || 'Você', carroId, preparacao:preparacaoAtual() };
      const rival = rede.rival || {};
      const ficha = (p, papel) => {
        const c = carros.find(v => v.id === p.carroId);
        return `<div class="lado-duelo">
          <div class="ficha-duelo"><span class="rotulo">${papel}</span><strong>${esc(p.nome)}</strong>
            <span>${esc(c?.nome || p.carroId)}</span><span>Preparação · ${esc(p.preparacao)}</span>
            <b class="${p.pronto ? 'pronto' : ''}">${p.pronto ? 'Pronto' : 'Aguardando'}</b></div>
          <div class="carro-duelo">${imagemOferta(c, papel === 'Você' ? corCarro : 'aco', true)}</div></div>`;
      };
      return `<section class="sala">
        <div class="sala-cabeca"><div><span class="rotulo">Código da sala</span><h1 class="sala-codigo">${esc(sala.codigo)}</h1></div>
          <div><span class="rotulo">Prova</span><p class="mono">${unidade(sala.distancia,'m')}</p></div></div>
        <div class="estados-sala">${ficha(eu,'Você')}${ficha(rival,'Rival')}
          <b class="vs-sala" aria-hidden="true">VS</b>
          <div id="contagem-sala" aria-hidden="true" ${segundosSincronia() ? '' : 'hidden'}>${segundosSincronia() || ''}</div>
        </div>
        <div class="sala-base"><p class="sala-sync" aria-live="polite" id="sincronia">${textoSincronia()}</p>
          <div class="acoes">${btn('pronto', eu.pronto ? 'Cancelar pronto' : 'Pronto','primario',
            'aria-pressed="' + Boolean(eu.pronto) + '"' + (!sala.codigo || rival.saiu || sala.estado === 'correndo' ? ' disabled' : ''))}
            ${btn('ir:online','Voltar ao lobby')}</div></div>
      </section>`;
    },
    historia() {
      const [nome, arteId, trecho, fala] = cenas[cenaHistoria];
      const impar = cenaHistoria % 2 === 1;
      return `<section class="historia"><img src="${arte('lote1/ch-' + arteId)}" alt="Retrato de ${nome}">
        <div class="fala">${titulo(trecho, 'História')}
          <div><strong class="personagem">${esc(nome)}</strong><p>${esc(fala)}</p></div>
          <div class="progresso-fala" role="img" aria-label="História · ${impar ? 'convite ao duelo' : 'preparação do duelo'}">
            <i class="visto"></i><i${impar ? ' class="visto"' : ''}></i><i></i>
          </div>
          <div class="acoes">${btn('fala', impar ? 'Ir ao duelo' : 'Continuar', 'primario', 'aria-keyshortcuts="ArrowRight"')}
            ${cenaHistoria === 2 ? btn('ir:loja', 'Preparação') : ''}${btn('pular', 'Pular')}</div>
        </div></section>`;
    }
  };

  function imagemOferta(c, cor, decorativa = false) {
    if (!c?.id) return '';
    const pasta = ARTES_CARRO.includes(pastaArte(c.id)) ? pastaArte(c.id) : null;
    const arte = pasta ? ` style="--arte:url('vitrine-2026/${pasta}/showroom${cor && cor !== 'aco' ? '-' + cor : ''}.webp')"` : '';
    return `<div class="carro-oferta" data-cor="${esc(cor)}"${arte}>${imagemShowroom(c,decorativa,cor) ||
      `<div class="auto-silhueta" data-perfil="${esc(c.perfil || 'sport')}" ${decorativa ? 'aria-hidden="true"' :
        'role="img" aria-label="Silhueta de ' + esc(c.nome) + '"'}><i></i><i></i></div>`}</div>`;
  }

  function atualizarStaging(dados) {
    leituraStage = dados || {};
    const no = el('leitura-staging');
    if (!no) return;
    const {posicao,preStage,stage,pneu,aderencia,queimando} = leituraStage;
    const percentual = Number.isFinite(posicao) ? Math.max(0,Math.min(1,posicao)) : 0;
    const grip = Array.isArray(aderencia) ? aderencia.filter(Number.isFinite).map(a => numero(a,2)).join(' → ') : numero(aderencia,2);
    no.dataset.queimando = Boolean(queimando);
    no.innerHTML = `<div class="leituras-faixa"><span data-acesa="${Boolean(preStage)}">Pré-stage</span><span data-acesa="${Boolean(stage)}">Stage</span></div>
      <div class="stage-regua" aria-label="Posição na faixa"><i style="--pos:${percentual * 100}%"></i></div>
      <div class="stage-pneu"><strong class="mono">Pneu ${unidade(pneu,'°C')}</strong> · aderência ${grip || '—'}</div>
      <div class="stage-regua calor" aria-label="Temperatura ilustrada"><i style="--pos:${Number.isFinite(pneu) ? Math.max(0,Math.min(100,(pneu - 20) * 2)) : 0}%"></i></div>`;
    if (tela === 'staging' && preStage && stage && !stageConfirmado && !comandos.burnout.size) {
      stageConfirmado = true;
      navegar('corrida');
      if (tela === 'corrida' && ref.armar) animarLargada();
    }
  }

  // Arte nova (18/11): 8 carros gerados na placa. Perfil com fundo preto entra por
  // `mix-blend-mode:screen` na cena; o 3/4 é retrato de showroom; thumb é o item da lista.
  const ARTES_CARRO = ['civic','vr6','opala','corsa16','ferrari','z06','lfa','gtr','hellcat'];
  const pastaArte = id => id === 'corvette' ? 'z06' : (id === 'corsa' ? 'corsa16' : id);
  function imagemShowroom(c, decorativa = false, cor = 'aco') {
    if (!c?.id || !ARTES_CARRO.includes(pastaArte(c.id))) return '';
    const base = `vitrine-2026/${pastaArte(c.id)}/showroom`;
    const comCor = cor && cor !== 'aco' ? `${base}-${cor}.webp` : `${base}.webp`;
    return `<img class="foto-carro" data-modelo="${esc(c.id)}" src="${comCor}" data-fallback="${base}.webp"
      onerror="this.onerror=null;this.src=this.dataset.fallback"
      alt="${decorativa ? '' : 'Perfil de ' + esc(c.nome)}">`;
  }
  function imagemMini(c) {
    if (!c?.id || !ARTES_CARRO.includes(pastaArte(c.id))) return '';
    return `<img src="vitrine-2026/${pastaArte(c.id)}/thumb.webp" alt="" loading="lazy">`;
  }

  function detalheSala() {
    const sala = rede.salas?.find(s => s.codigo === salaSelecionada);
    return sala ? `<span class="rotulo">Sala selecionada</span><strong class="codigo-detalhe">${esc(sala.codigo)}</strong>
      <dl><div><dt>Distância</dt><dd>${unidade(sala.distancia,'m')}</dd></div>
      <div><dt>Carro</dt><dd>${esc(sala.carro)}</dd></div>
      <div><dt>Rival</dt><dd>${esc(sala.rival)}</dd></div>
      <div><dt>Ping</dt><dd>${unidade(sala.ping,'ms')}</dd></div>
      <div><dt>Estado</dt><dd>${esc(rotuloRede(sala.estado))}</dd></div></dl>
      ${btn('entrar-sala','Entrar na sala','primario', `data-codigo="${esc(sala.codigo)}"`)}`
      : '<span class="rotulo">Sala selecionada</span><span>—</span>';
  }

  function selecionarSala(codigo) {
    const detalhe = el('detalhe-sala');
    if (!detalhe || codigo === salaSelecionada) return;
    salaSelecionada = codigo;
    for (const b of palco.querySelectorAll('[data-cmd="selecionar-sala"]')) {
      b.setAttribute('aria-pressed', b.dataset.codigo === codigo);
    }
    detalhe.innerHTML = detalheSala();
  }

  function rotuloRede(estado) {
    return ({ aguardando:'Aberta', contagem:'Sincronizando', correndo:'Em prova', fim:'Encerrada' })[estado] || estado || '—';
  }

  let contagemInicio = 0;
  function segundosSincronia() {
    return rede.sala?.estado === 'contagem' && !rede.rival?.saiu
      ? Math.max(0, Math.ceil(3 - (performance.now() - contagemInicio) / 1000)) : 0;
  }

  function textoSincronia() {
    if (rede.rival?.saiu) return 'Rival saiu';
    if (!rede.rival?.nome) return 'Aguardando adversário';
    if (rede.sala?.estado === 'contagem') {
      const segundos = segundosSincronia();
      return segundos > 0 ? 'Sincronismo · ' + segundos : 'Aguardando largada do servidor';
    }
    const ping = unidade(rede.rival?.ping,'ms');
    const estado = rede.sala?.estado;
    return (estado === 'correndo' ? 'Corrida em curso' : estado === 'fim' ? 'Corrida encerrada' : 'Conexão') + ' · Ping ' + ping;
  }

  function multiplayer(dados = {}) {
    const rotas = { lobby:'online', sala:'sala', corrida:'corrida', resultado:'resultado' };
    const destino = rotas[dados.tela];
    if (!destino) return;
    const entrouContagem = dados.sala?.estado === 'contagem' &&
      (rede.sala?.estado !== 'contagem' || rede.sala?.codigo !== dados.sala?.codigo);
    rede = dados;
    historiaAtiva = false;
    if (entrouContagem) contagemInicio = performance.now();
    if (dados.tela === 'sala' || dados.tela === 'lobby' || dados.rival?.saiu) revanchePendente = false;
    multiplayerAtivo = dados.tela !== 'lobby';
    const d = dados.sala?.distancia;
    exibir(destino, distancias.includes(d) ? { distancia:d } : {});
    if (destino === 'corrida' && tela === 'corrida') desenharArvore();
    clearInterval(contagemTimer);
    if (destino === 'sala' && rede.sala?.estado === 'contagem') {
      contagemTimer = setInterval(() => {
        const campo = el('sincronia');
        if (!campo || performance.now() - contagemInicio >= 3000) clearInterval(contagemTimer);
        if (campo) {
          const texto = textoSincronia();
          if (campo.textContent !== texto) campo.textContent = texto;
          const sobreposto = el('contagem-sala');
          const segundos = segundosSincronia();
          sobreposto.hidden = !segundos;
          if (sobreposto.textContent !== String(segundos)) sobreposto.textContent = segundos || '';
        }
      }, 100);
    }
  }

  function compararPecas(atual, proposto, grandeza, peca) {
    const valor = dado => {
      if (Number.isFinite(dado)) return { n:dado, unidade: peca.unidadeMedida || '' };
      const m = String(dado).match(/^([+-]?[\d.]+(?:,\d+)?)\s*(Nm|LEDs|s|hp|cv|kg|%)?(?=\s|$)/);
      if (!m || String(dado).includes('/')) return null;
      return { n:Number(m[1].replaceAll('.','').replace(',','.')), unidade:m[2] || '' };
    };
    const a = valor(atual);
    const b = valor(proposto);
    const temDelta = a && b && Number.isFinite(a.n) && Number.isFinite(b.n) && a.unidade === b.unidade;
    const escala = temDelta ? Math.max(Math.abs(a.n), Math.abs(b.n), 1) : 1;
    const faixa = (label, dado, n) => `<div class="linha-comparacao">
      <span class="rotulo">${label}</span><strong>${esc(dado)}</strong>
      <i aria-hidden="true" style="--medida:${temDelta ? Math.abs(n.n) / escala * 100 : 0}%"></i></div>`;
    const delta = temDelta ? assinado(b.n - a.n, Number.isInteger(b.n - a.n) && a.unidade !== 's' ? 0 : 2) +
      (a.unidade ? ' ' + a.unidade : '') : '—';
    return `<div class="medicoes" aria-label="${esc(grandeza)}">
      ${faixa('Atual', atual, a)}${faixa('Com a peça', proposto, b)}
      <span class="delta-peca">Δ <b>${delta}</b></span></div>`;
  }

  function listaPecas() {
    const doCarro = catalogo.pecasPorCarro[carroId]?.[slot];
    if (!doCarro) return pecas[slot] || [];
    const publicadas = (pecas[slot] || []).filter(p => p.compativeis?.includes(carroId) || p.compativel);
    return publicadas.length ? publicadas : doCarro;
  }

  function compraIndisponivel(oferta) {
    return !Number.isFinite(oferta) || !Number.isFinite(saldo) || oferta > saldo;
  }

  function compatibilidade(peca) {
    if (typeof peca.compativel === 'boolean') return peca.compativel;
    if (Array.isArray(peca.compativeis)) return peca.compativeis.includes(carroId);
    return null;
  }

  function grafico(pontos, torque, potencia) {
    const ordenados = [...pontos].sort((a, b) => a.rpm - b.rpm);
    const min = ordenados[0].rpm;
    const max = ordenados.at(-1).rpm;
    const serie = (lista, campo, classe) => {
      if (lista.length < 2) return '';
      const escala = Math.max(1, ...lista.map(p => Math.abs(p[campo])));
      const coords = [...lista].sort((a, b) => a.rpm - b.rpm).map(p =>
        `${30 + (p.rpm - min) / (max - min || 1) * 540},${65 - p[campo] / escala * 51}`);
      return `<polyline class="${classe}" points="${coords.join(' ')}"/>`;
    };
    return `<svg viewBox="0 0 600 76" preserveAspectRatio="none" role="img" aria-label="Séries medidas, escalas independentes">
      <path class="eixo" d="M30 8V65H570 M30 24H570 M30 45H570"/>
      ${serie(torque, 'torqueNm', 'torque')}${serie(potencia, 'potenciaHp', 'potencia')}
    </svg><span class="rotulo">RPM ${numero(min)}–${numero(max)} · ${[torque.length > 1 && 'Torque (Nm), linha contínua', potencia.length > 1 && 'Potência (hp), tracejada'].filter(Boolean).join(' · ')}</span>`;
  }

  function telaInspecao() {
    if (!inspecao) return;
    el('inspecao').textContent = `${titulos[tela]} · ${demo ? 'Demonstração' : 'Motor externo'}${tela === 'corrida'
      ? ' · Árvore ' + fase + (Number.isFinite(tempoArvore) ? ' ' + unidade(tempoArvore, 's', 2) : '') + ' · Máx. ' + unidade(snapshot.kmhMax, 'km/h') : ''}`;
  }

  function refazer(foco = false) {
    const scrollLista = palco.querySelector('.auto-lista')?.scrollTop;
    const ativo = document.activeElement;
    const comando = ativo?.dataset.cmd;
    const id = ativo?.id;
    palco.dataset.tela = tela;
    palco.innerHTML = views[tela]();
    cabecalho();
    barraProgresso();
    telaInspecao();
    if (tela === 'staging') atualizarStaging(leituraStage);
    if (tela === 'corrida' && el('arvore')) {
      const ids = ['cena','rival-cena','gap-rival','nome-gap','ponteiro','hud-nome','tempo','metros','pos-piloto','pos-rival','arvore','fase','reacao','kmh','marcha','rpm',
        'shift','shift-leds','rpm-barra','corte','troca','rpm-troca','rpm-corte','pedal','nitro','temp','armar'];
      ref = Object.fromEntries(ids.map(key => [key, el(key)]));
      ref.gasBotao = palco.querySelector('[data-cmd="gas"]');
      ref.nitroBotao = palco.querySelector('[data-cmd="nitro"]');
      desenharArvore();
      desenharCorrida();
      const monta = window.CENA3D;
      const desmonta = typeof monta === 'function' ? monta(ref.cena) : monta?.montar?.(ref.cena);
      limparCena = typeof desmonta === 'function' ? desmonta : monta?.desmontar?.bind(monta);
    }
    const listaAuto = palco.querySelector('.auto-lista');
    if (listaAuto && !foco) listaAuto.scrollTop = scrollLista || 0;
    if (foco) {
      const selecionado = listaAuto?.querySelector('[aria-selected="true"]');
      (selecionado || palco).focus({ preventScroll:true });
      selecionado?.scrollIntoView?.({ block:'nearest' });
    } else {
      const no = (id && el(id)) || (comando && [...document.querySelectorAll('[data-cmd]')].find(b => b.dataset.cmd === comando && (!ativo.dataset.codigo || b.dataset.codigo === ativo.dataset.codigo)));
      no?.focus?.({ preventScroll: true });
    }
  }

  function exibir(nome, dados = {}, foco = false) {
    if (!Object.hasOwn(views, nome)) return;
    dadosHub(dados);
    if (tela === 'corrida' && nome === 'corrida' && Boolean(el('arvore')) === Boolean(carroAtual())) {
      desenharCorrida();
      cabecalho();
      return;
    }
    const mudou = nome !== tela;
    if (mudou && (tela === 'corrida' || tela === 'staging')) {
      soltarComandos();
      limparCena?.();
      limparCena = null;
    }
    if (mudou) { mensagem(''); buscaLista = { texto:'', tempo:0 }; }
    if (mudou && nome === 'staging') { leituraStage = {}; stageConfirmado = false; }
    if (nome === 'corrida') {
      passagem = leiturasRecordes();
      snapshot = {};
      resultado = undefined;
      corridaRegistrada = false;
      fase = 'apagada';
      tempoArvore = undefined;
      largadaPedida = false;
      hub.premio = hub.premioMensagem = hub.sessentaPes = undefined;
      if (!Object.hasOwn(dados, 'parciais')) hub.parciais = undefined;
    }
    if (nome === 'resultado' && Object.hasOwn(dados, 'resultado')) resultado = dados.resultado;
    tela = nome;
    document.title = 'ARRANCADA · ' + titulos[tela];
    refazer(foco || mudou);
    if (tela === 'corrida' && el('arvore')) mensagem(demo ? 'Demonstração · aguarde o verde' : 'Aguardando motor');
  }

  function navegar(nome) {
    if (!Object.hasOwn(views, nome)) return;
    if (!['staging','corrida'].includes(nome)) provaSocial = undefined;
    if (rotasSociais.includes(nome) || rotasSociais.includes(tela) && !provaSocial) {
      const url = nome === 'desafio' && desafio ? social.link(desafio) : new URL(location.pathname, location.href);
      if (nome !== 'desafio' || !desafio) {
        url.searchParams.set('tela', nome);
        if (nome === 'perfil-publico') url.searchParams.set('p', handlePublico);
      }
      history.replaceState(null, '', url);
    }
    if (nome !== 'sala' && nome !== 'corrida' && nome !== 'resultado') {
      multiplayerAtivo = false;
      revanchePendente = false;
    }
    exibir(nome, {}, true);
    acao('trocarTela', nome);
  }

  function desenharArvore() {
    if (tela !== 'corrida' || !el('arvore')) return;
    ref.arvore.dataset.fase = fase;
    const texto = snapshot.reacao < 0 ? 'Queimou' :
      ({ apagada: 'Árvore apagada', vermelho: 'Aguarde', ambar: 'Atenção', verde: 'Largue' })[fase];
    if (ref.fase.textContent !== texto) ref.fase.textContent = texto;
    ref.arvore.classList.toggle('foul', snapshot.reacao < 0);
    ref.reacao.textContent = 'Reação ' + unidade(snapshot.reacao, 's', 3);
    ref.armar.disabled = multiplayerAtivo || largadaPedida || fase !== 'apagada';
    ref.armar.textContent = multiplayerAtivo ? 'Sincronizada' : ref.armar.disabled ? 'Armada' : 'Armar';
  }

  function desenharCorrida() {
    if (tela !== 'corrida' || !el('arvore')) return;
    const { carro = {}, cfg = {}, rival = {} } = snapshot;
    const d = snapshot.distancia ?? distancia;
    if (passagem && Number.isFinite(carro.x) && Number.isFinite(snapshot.tempo) &&
        snapshot.tempo >= (passagem.pontos.at(-1)?.[0] ?? -.12) + .12 && passagem.pontos.length < 2500) {
      passagem.pontos.push([snapshot.tempo, Math.max(0,Math.min(1,carro.x / d))]);
    }
    if (Number.isFinite(rival.et) && !passagem?.tempoRival) el('tempo-rival').textContent = unidade(rival.et,'s',3);
    const redline = cfg?.redline;
    const troca = Array.isArray(cfg?.marchas) && carro.marcha > 0 ? cfg.marchas[carro.marcha] : undefined;
    const escala = Number.isFinite(redline) && redline > 0 ? redline / 0.9 : undefined;
    const rpm = carro.rpm;
    const agora = Number.isFinite(troca) && Number.isFinite(rpm) && rpm >= troca;
    const corte = carro.cortou || (Number.isFinite(redline) && Number.isFinite(rpm) && rpm >= redline);
    rolarNumero(ref.kmh, Number.isFinite(carro.v) ? numero(carro.v * 3.6) : '—');
    rolarNumero(ref.marcha, carro.marcha === 0 ? 'N' : numero(carro.marcha));
    ref.rpm.textContent = numero(rpm);
    ref.tempo.textContent = unidade(snapshot.tempo, 's', 2);
    ref.metros.textContent = numero(carro.x) + ' / ' + numero(d) + ' m';
    const proporcao = valor => Number.isFinite(valor) && escala ? Math.max(0, Math.min(1, valor / escala)) : 0;
    const arcoMedido = escala && Number.isFinite(rpm);
    ref['rpm-barra'].setAttribute('stroke-dasharray', `${proporcao(rpm) * 100} 100`);
    ref.corte.toggleAttribute('hidden', !escala);
    ref.troca.toggleAttribute('hidden', !escala || !Number.isFinite(troca));
    ref.troca.setAttribute('transform', `rotate(${-120 + proporcao(troca) * 240} 120 98)`);
    ref.ponteiro.toggleAttribute('hidden', !arcoMedido);
    ref.ponteiro.setAttribute('transform', `rotate(${-120 + proporcao(rpm) * 240} 120 98)`);
    ref['rpm-troca'].textContent = 'Troca ' + numero(troca);
    ref['rpm-corte'].textContent = 'Corte ' + numero(redline);
    ref.shift.dataset.sinal = carro.quebrado || corte ? 'ruim' : agora && !carro.emTroca ? 'troca' : '';
    ref.shift.textContent = carro.quebrado ? 'Quebrou' : carro.emTroca ? 'Em troca' : corte ? (Number.isFinite(troca) ? 'Corte · suba marcha' : 'Corte') :
      agora ? 'Troque agora' : carro.patinando ? 'Patinando' : !Number.isFinite(rpm) ? 'Sem leitura' : 'Conta-giros';
    desenharLuzTroca(rpm, troca, redline);
    for (const [id, x] of [['pos-piloto', carro.x], ['pos-rival', rival.x]]) {
      ref[id].hidden = !Number.isFinite(x);
      ref[id].style.left = pct(x, d);
    }
    desenharCena(carro, rival);
    ref.temp.textContent = unidade(carro.temp, '°C');
    desenharArvore();
    mostrarComandos();
    telaInspecao();
  }

  function desenharLuzTroca(rpm, troca, redline) {
    const tira = ref['shift-leds'];
    const temTroca = Number.isFinite(troca) && troca > 0;
    const temCorte = Number.isFinite(redline) && redline > 0;
    const rpmValido = Number.isFinite(rpm);
    const corte = temCorte && rpmValido && rpm >= redline;
    const pisca = temTroca && rpmValido && rpm >= troca;
    const leds = tira.children;
    const nivel = corte ? leds.length : temTroca && rpmValido
      ? Math.max(0, Math.min(leds.length, Math.floor(rpm / troca * leds.length))) : 0;
    tira.hidden = !leds.length || (!temTroca && !temCorte);
    if (leds.length) tira.style.setProperty('--leds',leds.length);
    const modo = corte ? 'corte' : pisca ? 'troca' : 'progresso';
    if (tira.dataset.modo !== modo) tira.dataset.modo = modo;
    if (Number(tira.dataset.nivel) === nivel) return;
    tira.dataset.nivel = nivel;
    for (const [i, led] of Array.from(leds).entries()) led.classList.toggle('aceso', i < nivel);
  }

  const reduzMovimento = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  function rolarNumero(no, valor) {
    if (no.textContent === valor) return;
    no.textContent = valor;
    if (!reduzMovimento?.matches && no.animate) {
      no.getAnimations?.().forEach(animacao => animacao.cancel());
      no.animate([{ transform:'translateY(12%)', opacity:.68 }, { transform:'translateY(0)', opacity:1 }],
        { duration:110, easing:'cubic-bezier(.2,.8,.2,1)' });
    }
  }

  function desenharCena(carro, rival) {
    const delta = Number.isFinite(rival.x) && Number.isFinite(carro.x) ? rival.x - carro.x : NaN;
    ref['nome-gap'].textContent = multiplayerAtivo && rede.rival?.nome ? rede.rival.nome : 'Gap rival';
    ref['gap-rival'].textContent = Number.isFinite(delta) ? assinado(delta, 1) + ' m' : '—';
    ref['gap-rival'].classList.toggle('gap-negativo', delta < 0);
    const lanternas = ref['rival-cena'];
    lanternas.hidden = !Number.isFinite(delta) || delta < -24;
    if (lanternas.hidden) return;
    // Projeção cenográfica a partir do gap medido.
    lanternas.style.left = Math.max(14, Math.min(82, 53 + delta * 1.5)) + '%';
    lanternas.style.setProperty('--profundidade', Math.max(.42, 1 - Math.abs(delta) * .026));
  }

  function alternarHud() {
    variante = variante === 'rua' ? 'pista' : 'rua';
    palco.firstElementChild.dataset.hud = variante;
    ref['hud-nome'].textContent = variante;
    salvar();
  }

  function mostrarComandos() {
    if (tela !== 'corrida' || !el('arvore')) return;
    const pedal = comandos.gas.size > 0;
    const nitro = comandos.nitro.size > 0;
    ref.pedal.textContent = pedal ? 'Ativo' : 'Solto';
    ref.nitro.textContent = nitro ? 'Acionado' : '—';
    ref.nitro.closest('.nitrometro').classList.toggle('acionado', nitro);
    ref.gasBotao.setAttribute('aria-pressed', pedal);
    ref.nitroBotao.setAttribute('aria-pressed', nitro);
  }

  function comandoPressionado(nome, fonte, ativo) {
    const fontes = comandos[nome];
    const antes = fontes.size > 0;
    if (ativo) fontes.add(fonte);
    else fontes.delete(fonte);
    const depois = fontes.size > 0;
    if (antes !== depois) acao(nome, depois);
    mostrarComandos();
  }

  function soltarComandos() {
    for (const nome of Object.keys(comandos)) {
      if (!comandos[nome].size) continue;
      comandos[nome].clear();
      acao(nome, false);
    }
    mostrarComandos();
  }

  function animarLargada() {
    if (!el('arvore') || largadaPedida || fase !== 'apagada') return;
    largadaPedida = true;
    desenharArvore();
    ref.gasBotao.focus({ preventScroll: true });
    window.dispatchEvent(new CustomEvent('arrancada:staging', { detail: contextoProva() }));
    acao('largar');
  }

  function guardarResultado(r) {
    r = r || {};
    const estavaNaPista = tela === 'corrida';
    const prova = provaSocial;
    let bonus;
    if (!estavaNaPista && !multiplayerAtivo && tela === 'desafio' && corridaRegistrada) return;
    if (estavaNaPista && !corridaRegistrada) {
      corridaRegistrada = true;
      distancia = snapshot.distancia ?? distancia;
      bonus = registrarSocial(r);
      const { novoRecorde, premio, ...dadosLocais } = bonus;
      registros.push({ ...r, ...dadosLocais, distancia, demo, sessentaPes:hub.sessentaPes,
        rivalNome:passagem?.rival });
      if (historiaAtiva && r.venceu && !r.foul && capitulo === 0) {
        capitulo = 1;
        campanha[demo ? 'demo' : 'motor'] = capitulo;
      }
      salvar();
    }
    if (Object.hasOwn(r,'rep')) rep = r.rep;
    if (Object.hasOwn(r,'nivel')) nivel = r.nivel;
    resultado = r;
    provaSocial = undefined;
    if (estavaNaPista && prova?.tipo === 'desafio') navegar('desafio');
    else exibir('resultado', {}, true);
    if (bonus?.novoRecorde || bonus?.premio) {
      const itens = [bonus.novoRecorde ? 'NOVO RECORDE' : '', bonus.premio ? '+' + bonus.premio + (bonus.premio === 1 ? ' ficha' : ' fichas') : ''].filter(Boolean);
      const texto = itens.join(' · ');
      mensagem(texto,'bom');
      clearTimeout(avisoRecorde);
      avisoRecorde = setTimeout(() => { if (el('status').textContent === texto) mensagem(''); }, 3000);
    }
    if (estavaNaPista) palco.querySelector('[data-cmd="ir:garagem"], [data-cmd="revanche"]')?.focus({ preventScroll: true });
  }

  function girarMarcha(passo) {
    const atual = snapshot.carro?.marcha;
    const alvo = Number.isInteger(atual) ? atual + passo : passo > 0 ? 1 : 0;
    if (alvo >= 0) acao('marcha', alvo);
  }

  function historia(avancar) {
    historiaAtiva = true;
    if (avancar) {
      if (cenaHistoria % 2 === 0) {
        cenaHistoria++;
        refazer();
      } else navegar('pre');
    } else {
      duelo = capitulo;
      cenaHistoria = duelo * 2;
      navegar('historia');
    }
  }

  function comandar(cmd) {
    const [nome, valor] = cmd.split(':');
    const peca = listaPecas()[pecaIndice];
    switch (nome) {
      case 'ir':
        if (valor === 'menu') historiaAtiva = false;
        navegar(valor);
        break;
      case 'publico':
        handlePublico = valor;
        abaPublica = 'garagem';
        navegar('perfil-publico');
        palco.querySelector('[aria-pressed="true"]')?.focus();
        break;
      case 'aba-publica': abaPublica = valor; refazer(); break;
      case 'privacidade':
        local.visibilidade[valor] = local.visibilidade[valor] === false;
        social.salvar();
        refazer();
        break;
      case 'seguir':
        local.seguindo[handlePublico] = !local.seguindo[handlePublico];
        social.salvar();
        refazer();
        break;
      case 'desafiar': {
        const p = social.perfil(handlePublico) || social.perfis[0];
        selecionarDesafio(social.criar(social.fixture(p, valor)));
        break;
      }
      case 'aceitar-desafio': aceitarDesafio(); break;
      case 'replay-desafio': tocarReplay(); break;
      case 'entrar-evento': entrarEvento(); break;
      case 'copiar-desafio': {
        painelDesafio = 'link';
        refazer();
        const campo = el('link-desafio');
        campo.focus();
        campo.select();
        mensagem('Texto selecionado para copiar');
        navigator.clipboard?.writeText(campo.value).then(() => mensagem('Texto do desafio copiado'),
          () => mensagem('Texto selecionado para copiar'));
        break;
      }
      case 'revidar': {
        const d = desafio;
        const conta = contaAtual();
        if (!d?.resultado?.et || !conta) break;
        selecionarDesafio(social.criar({ deHandle:conta.handle, nome:conta.nome, pais:'—', pista:d.pista,
          distancia:d.distancia, carroId:d.resultado.carroId, tempo:d.resultado.et, replay:d.resultado.replay }),true);
        break;
      }
      case 'livre':
        historiaAtiva = false;
        navegar('pre');
        break;
      case 'historia': historia(false); break;
      case 'fala': historia(true); break;
      case 'pular': historiaAtiva = true; navegar('pre'); break;
      case 'proximo': {
        const indice = rivais.findIndex(r => r.id === rivalAtual()?.id);
        rivalSetup = rivais[indice + 1]?.id || rivais[0]?.id;
        navegar('pre');
        break;
      }
      case 'usar-carro':
        if (corVitrine) acao('trocarCarro',vitrineId,corVitrine);
        else acao('trocarCarro',vitrineId);
        corVitrine = undefined;
        break;
      case 'cor-vitrine': corVitrine = valor; refazer(); break;
      case 'modo':
        modo = valor;
        salvar();
        window.dispatchEvent(new CustomEvent('arrancada:modo',{detail:modo}));
        navegar('dealer');
        break;
      case 'item-auto':
        if (tela === 'dealer' && ofertaCarro !== valor) { ofertaCarro = valor; corOferta = 'aco'; }
        else if (tela === 'garagem' && vitrineId !== valor) { vitrineId = valor; corVitrine = undefined; }
        else if (tela === 'pre') rivalSetup = valor;
        refazer();
        break;
      case 'filtro-fabricante': corVitrine = undefined; filtroAtual().fabricante = valor; refazer(); break;
      case 'filtro-categoria': corVitrine = undefined; filtroAtual().categoria = valor; refazer(); break;
      case 'cor-oferta': corOferta = valor; refazer(); break;
      case 'comprar-carro': {
        const escolhido = listaDealer().find(c => c.id === ofertaCarro);
        if (escolhido && !escolhido.chefe) acao(modo === 'arcade' ? 'trocarCarro' : 'comprarCarro',escolhido.id,corOferta);
        break;
      }
      case 'pintar': acao('pintarCarro',valor); break;
      case 'dificuldade': dificuldade = valor; refazer(); break;
      case 'tipo': tipoProva = valor; refazer(); break;
      case 'ir-faixa': {
        if (el('aposta') && !el('aposta').reportValidity()) return;
        if (el('aposta')) aposta = Number(el('aposta').value);
        if (modo !== 'arcade' && tipoProva === 'aposta' && Number.isFinite(saldo) && aposta > saldo) {
          mensagem('Saldo insuficiente para esta aposta','ruim');
          return;
        }
        if (modo !== 'arcade' && tipoProva === 'documento' && (!rivalAtual()?.carroId || carros.find(c => c.id === rivalAtual().carroId)?.chefe || possuidos.includes(rivalAtual().carroId))) {
          mensagem('Escolha um rival com um carro que você ainda não possui','ruim');
          return;
        }
        alinharCorrida(contextoProva());
        break;
      }
      case 'rolar': acao('rolar',.5); break;
      case 'rolar-longo': acao('rolar',.75); break;
      case 'dist': distancia = Number(valor); refazer(); break;
      case 'armar': navegar('corrida'); animarLargada(); break;
      case 'largada': animarLargada(); break;
      case 'subir': girarMarcha(1); break;
      case 'reduzir': girarMarcha(-1); break;
      case 'pausa': acao('pausar'); break;
      case 'hud': alternarHud(); break;
      case 'criar-sala': mensagem('Solicitando sala'); acao('criarSala'); break;
      case 'atualizar-salas': acao('trocarTela','online'); break;
      case 'salas': paginaSalas += Number(valor); refazer(); break;
      case 'pronto': acao('pronto', !rede.eu?.pronto); break;
      case 'revanche':
        revanchePendente = true;
        refazer();
        palco.querySelector('[data-cmd="ir:online"]')?.focus({ preventScroll:true });
        mensagem('Revanche aguardando o rival');
        acao('revanche');
        break;
      case 'rank': distanciaRanking = Number(valor); refazer(); break;
      case 'slot': slot = valor; pecaIndice = 0; condicao = 'nova'; refazer(); break;
      case 'peca': {
        const total = listaPecas().length;
        if (total) pecaIndice = (pecaIndice + Number(valor) + total) % total;
        condicao = 'nova';
        refazer();
        break;
      }
      case 'condicao': condicao = valor; refazer(); break;
      case 'comprar':
        if (peca) acao('comprarPeca', condicao === 'usada' ? peca.idUsada ?? peca.id : peca.id);
        break;
      case 'instalar':
        if (peca) acao('instalarPeca', peca.id);
        break;
    }
  }

  function alternarInspecao() {
    inspecao = !inspecao;
    el('inspecao').hidden = !inspecao;
    el('alternar-inspecao').setAttribute('aria-expanded', inspecao);
    telaInspecao();
  }

  document.addEventListener('click', e => {
    const alvo = e.target.closest('button');
    const cmd = alvo?.dataset.cmd;
    if (!cmd) return;
    if (cmd === 'selecionar-sala') {
      selecionarSala(alvo.dataset.codigo);
      palco.querySelector('#detalhe-sala button')?.focus({ preventScroll:true });
      return;
    }
    if (cmd === 'entrar-sala') { acao('entrarSala', alvo.dataset.codigo); return; }
    if (Object.hasOwn(comandos, cmd)) {
      if (e.detail === 0 && !comandos[cmd].has('teclado') && !comandos[cmd].has('enter')) {
        comandoPressionado(cmd, 'ativação', true);
        comandoPressionado(cmd, 'ativação', false);
      }
    } else comandar(cmd);
  });
  palco.addEventListener('focusin', e => {
    if (e.target.dataset.cmd === 'selecionar-sala') selecionarSala(e.target.dataset.codigo);
  });
  lobbyCompacto?.addEventListener?.('change', () => { if (tela === 'online') refazer(); });

  palco.addEventListener('submit', async e => {
    if (e.target.id === 'cadastro-desafio') {
      e.preventDefault();
      const nome = el('nome-desafio').value.trim();
      if (!nome) { el('nome-desafio').focus(); return; }
      const senha = el('senha-desafio');
      const botao = e.target.querySelector('button');
      if (botao.disabled) return;
      const id = desafio?.id;
      botao.disabled = true;
      try { await social.cadastrar(nome, senha.value); }
      catch { mensagem('Cadastro local indisponível neste navegador','aviso'); return; }
      finally { botao.disabled = false; senha.value = ''; }
      piloto = nome;
      salvar();
      if (tela === 'desafio' && desafio?.id === id) aceitarDesafio();
      return;
    }
    if (e.target.id === 'entrar-codigo') {
      e.preventDefault();
      const codigo = el('codigo').value.trim().toUpperCase();
      if (/^[A-Z0-9]{6}$/.test(codigo)) acao('entrarSala', codigo);
      return;
    }
    if (e.target.id !== 'entrada') return;
    e.preventDefault();
    piloto = el('piloto').value.trim();
    if (!piloto) { el('piloto').focus(); return; }
    salvar();
    navegar('modo');
  });
  palco.addEventListener('change', e => {
    if (e.target.id === 'aposta') { aposta = Number(e.target.value); return; }
    else if (e.target.id === 'catalogo-pecas' && e.target.value !== '') {
      pecaIndice = Number(e.target.value);
      condicao = 'nova';
    } else return;
    refazer();
  });
  palco.addEventListener('pointerdown', e => {
    const botao = e.target.closest('button');
    const nome = botao?.dataset.cmd;
    if (e.button !== 0 || !Object.hasOwn(comandos, nome)) return;
    botao.setPointerCapture(e.pointerId);
    comandoPressionado(nome, e.pointerId, true);
  });
  for (const evento of ['pointerup','pointercancel','lostpointercapture']) {
    palco.addEventListener(evento, e => {
      for (const nome of Object.keys(comandos)) {
        if (comandos[nome].has(e.pointerId)) comandoPressionado(nome, e.pointerId, false);
      }
    });
  }
  window.addEventListener('blur', soltarComandos);
  document.addEventListener('visibilitychange', () => { if (document.hidden) soltarComandos(); });
  el('alternar-inspecao').addEventListener('click', alternarInspecao);

  const painelControles = el('painel-controles');
  painelControles.querySelector('dl').innerHTML = mapaTeclas.map(([tecla, descricao]) =>
    `<div><dt><kbd>${tecla}</kbd></dt><dd>${descricao}</dd></div>`).join('');
  function controles() {
    if (painelControles.open) painelControles.close();
    else {
      soltarComandos();
      painelControles.showModal?.();
    }
  }
  async function telaCheia() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen?.();
      else await el('jogo').requestFullscreen?.();
    } catch { /* Permissões de fullscreen variam conforme o navegador e o embed. */ }
  }
  el('abrir-controles').addEventListener('click', controles);
  el('tela-cheia').addEventListener('click', telaCheia);
  document.addEventListener('fullscreenchange', () =>
    el('tela-cheia').setAttribute('aria-pressed', Boolean(document.fullscreenElement)));

  function voltar() {
    if (tela === 'login') return;
    if (provaSocial && ['staging','corrida'].includes(tela)) {
      navegar(provaSocial.tipo === 'desafio' ? 'desafio' : 'evento');
      return;
    }
    if (tela === 'desafio') { navegar('perfil-publico'); return; }
    if (tela === 'staging') { navegar('pre'); return; }
    if (['dealer','personalizar','pre'].includes(tela)) { navegar('garagem'); return; }
    if (tela === 'corrida' && multiplayerAtivo) navegar('online');
    else if (tela === 'corrida' || tela === 'resultado' && !multiplayerAtivo) navegar('pre');
    else if (tela === 'sala' || tela === 'resultado' && multiplayerAtivo) navegar('online');
    else navegar('menu');
  }
  function ativarBotaoFocado(e, tecla) {
    if (tecla !== 'enter' && tecla !== ' ') return false;
    const botao = document.activeElement;
    if (!botao?.matches('button:not(:disabled)')) return false;
    e.preventDefault();
    if (e.repeat) return true;
    const comando = botao.dataset.cmd;
    if ((tela === 'corrida' || tela === 'staging') && Object.hasOwn(comandos, comando)) {
      comandoPressionado(comando, tecla === 'enter' ? 'enter' : 'espaco-foco', true);
    } else {
      botao.click();
    }
    return true;
  }

  function navegarListaAuto(e, key) {
    const lista = e.target.closest('.auto-lista') || (e.target === palco && palco.querySelector('.auto-lista'));
    if (!lista) return false;
    const itens = [...lista.querySelectorAll('.auto-item')];
    if (!itens.length) return false;
    const i = Math.max(0,itens.findIndex(b => b.getAttribute('aria-selected') === 'true'));
    const destinos = { arrowdown:(i + 1) % itens.length, arrowup:(i + itens.length - 1) % itens.length,
      home:0, end:itens.length - 1 };
    let alvo = itens[destinos[key]];
    if (!alvo && /^[\p{L}\p{N}]$/u.test(key)) {
      const agora = performance.now();
      const normalizar = nome => nome.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
      const letra = normalizar(key);
      let texto = agora - buscaLista.tempo < 700 ? buscaLista.texto + letra : letra;
      const buscar = prefixo => itens.slice(i + 1).concat(itens.slice(0,i + 1)).find(b =>
        normalizar(b.dataset.busca).split('|').some(nome =>
          nome.startsWith(prefixo) || nome.split(/\s+/).some(palavra => palavra.startsWith(prefixo))));
      alvo = buscar(texto);
      if (!alvo && texto.length > 1) { texto = letra; alvo = buscar(texto); }
      buscaLista = { texto, tempo:agora };
    } else if (!alvo) return false;
    e.preventDefault();
    if (alvo) {
      comandar(alvo.dataset.cmd);
      const selecionado = palco.querySelector('.auto-item[aria-selected="true"]');
      selecionado?.focus({ preventScroll:true });
      selecionado?.scrollIntoView?.({ block:'nearest' });
    }
    return true;
  }

  // Foco de teclado dentro de listas: garante que o item focado apareça na área visível
  // (nos menus roláveis, principalmente na janela mínima de 678x322).
  document.addEventListener('focusin', e => {
    const alvo = e.target;
    if (!alvo || !alvo.matches || !alvo.matches('button,[role=option],a,input,select')) return;
    try { alvo.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (_) {}
  });
  const atalhosHub = { h:'historia', g:'ir:garagem', p:'livre', l:'ir:loja', r:'ir:ranking', e:'ir:perfil', o:'ir:online' };
  document.addEventListener('keydown', e => {
    const key = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (key === '?' && !e.repeat) { e.preventDefault(); controles(); return; }
    if (ativarBotaoFocado(e, key)) return;
    if (painelControles.open) return;
    if (key === 'escape') { e.preventDefault(); if (!e.repeat) voltar(); return; }
    // VOLTAR / CANCELAR sem depender do Esc (o navegador usa o Esc para sair da tela cheia).
    // Casa com a POSIÇÃO FÍSICA da tecla e com os rótulos de cada layout, não com um símbolo só:
    //   ANSI/EUA .... ` ~            (Backquote)
    //   ABNT2/BR .... ' "  § ±       (Backquote na posição, rótulo varia por teclado)
    //   Mac pt-BR ... ~ §            (a tecla do print do dono)
    //   ISO extra ... \ |            (IntlBackslash, entre Shift e Z)
    //   JIS ......... 半角/全角       (IntlRo / IntlYen)
    //   sem essa tecla: Backspace também volta quando não se está digitando.
    const teclasVoltar = new Set(['Backquote', 'IntlBackslash', 'IntlRo', 'IntlYen']);
    const rotulosVoltar = new Set(['`', '~', '§', '±', '½']);
    const digitando = !!(e.target instanceof Element && e.target.matches('input:not([readonly]), textarea:not([readonly]), select, [contenteditable]'));
    if (!digitando && (teclasVoltar.has(e.code) || rotulosVoltar.has(e.key))) {
      e.preventDefault(); if (!e.repeat) voltar(); return;
    }
    if (e.key === 'Backspace' && !digitando) {
      e.preventDefault(); if (!e.repeat) voltar(); return;
    }
    if (digitando || e.target.matches?.('textarea[readonly]')) return;
    if (['arrowup','arrowdown'].includes(key) && e.target.matches?.('.social-rolagem') &&
        e.target.scrollHeight > e.target.clientHeight) return;
    if (key === 'f' && !e.repeat) { telaCheia(); return; }
    if (navegarListaAuto(e, key)) return;
    if (key === 'i' && !e.repeat) { alternarInspecao(); return; }
    if (!e.repeat && Object.hasOwn(atalhosHub,key) && !(key === 'p' && tela === 'corrida')) {
      e.preventDefault();
      comandar(atalhosHub[key]);
      return;
    }
    if (tela === 'staging' && [' ', 'arrowright', 'arrowup'].includes(key)) {
      e.preventDefault();
      if (!e.repeat) {
        if (key === ' ') comandoPressionado('burnout','teclado',true);
        else comandar('rolar');
      }
      return;
    }
    if (tela === 'corrida' && el('arvore')) {
      if (key === 'v') { e.preventDefault(); if (!e.repeat) alternarHud(); return; }
      if (key === ' ' || key === 'n') {
        e.preventDefault();
        if (!e.repeat) comandoPressionado(key === ' ' ? 'gas' : 'nitro', 'teclado', true);
        return;
      }
      const corridaTeclas = { arrowup: 'subir', arrowdown: 'reduzir', p: 'pausa' };
      if (Object.hasOwn(corridaTeclas, key)) {
        e.preventDefault();
        if (!e.repeat) comandar(corridaTeclas[key]);
        return;
      }
    }
    if (tela === 'historia' && !e.target.matches('button[data-cmd="pular"]') && (key === 'arrowright' || (key === 'enter' && e.target === palco))) {
      e.preventDefault();
      if (!e.repeat) historia(true);
      return;
    }
    if (!['arrowright', 'arrowleft', 'arrowup', 'arrowdown'].includes(key)) return;
    const lista = e.target.closest('.rail,.slots,.lista-salas,.seletor') ||
      (e.target === palco && palco.querySelector(tela === 'menu' ? '.rail' : tela === 'loja' ? '.slots' : tela === 'online' ? '.lista-salas' : tela === 'garagem' ? '.seletor' : ':not(*)'));
    const alvos = [...(lista || palco).querySelectorAll('button:not(:disabled), select:not(:disabled), input')];
    if (!alvos.length) return;
    e.preventDefault();
    const i = alvos.indexOf(document.activeElement);
    const passo = key === 'arrowright' || key === 'arrowdown' ? 1 : -1;
    alvos[i < 0 ? 0 : (i + passo + alvos.length) % alvos.length].focus();
  });
  document.addEventListener('keyup', e => {
    const key = e.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      const fonte = key === 'enter' ? 'enter' : 'espaco-foco';
      for (const nome of Object.keys(comandos)) {
        if (comandos[nome].has(fonte)) comandoPressionado(nome, fonte, false);
      }
    }
    const nomes = key === ' ' ? ['gas','burnout'] : key === 'n' ? ['nitro'] : [];
    for (const nome of nomes) if (comandos[nome].has('teclado')) comandoPressionado(nome,'teclado',false);
  });

  ui.conectar({
    tela: exibir,
    estado(estado) {
      snapshot = estado || {};
      if (tela === 'staging' && snapshot.staging) atualizarStaging(snapshot.staging);
      desenharCorrida();
    },
    dealer(dados = {}) {
      carrosDealer = Array.isArray(dados.carros) ? dados.carros : carrosDealer;
      const { carros: ofertas, classes: regras, ...perfil } = dados;
      dadosHub(perfil);
      if (tela === 'dealer') refazer();
    },
    garagem(dados = {}) {
      dadosHub(dados);
      if (!Object.hasOwn(dados,'possuidos') && Array.isArray(dados.carros)) possuidos = dados.carros.map(c => c.id);
      if (['garagem','personalizar','dealer','pre','online','sala','loja'].includes(tela)) refazer();
    },
    staging: atualizarStaging,
    arvore(arvore = {}) {
      if (!['apagada', 'vermelho', 'ambar', 'verde'].includes(arvore.fase)) return;
      fase = arvore.fase;
      tempoArvore = arvore.t;
      desenharArvore();
      telaInspecao();
    },
    resultado: guardarResultado,
    multiplayer,
    mensagem,
    carteira(dados = {}) {
      saldo = dados.saldo;
      for (const id of ['saldo-topo', 'saldo-menu', 'saldo-resultado', 'saldo-perfil']) {
        if (el(id)) el(id).textContent = brl(saldo);
      }
      barraProgresso();
      if (['loja','dealer'].includes(tela)) refazer();
    }
  });

  const direta = new URLSearchParams(location.search).get('tela') || location.hash.slice(1);
  exibir(Object.hasOwn(views, direta) ? direta : piloto ? (modo ? 'garagem' : 'modo') : 'login');
})();

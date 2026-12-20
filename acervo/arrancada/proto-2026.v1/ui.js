(() => {
  'use strict';

  const ui = window.ARRANCADA_UI;
  const acao = (nome, ...args) => window.ARRANCADA_ACOES[nome]?.(...args);
  const el = id => document.getElementById(id);
  const palco = el('tela');
  const catalogo = window.ARRANCADA_CATALOGO;
  const titulos = {
    login: 'Entrada', menu: 'Menu', garagem: 'Garagem', pre: 'Pré-corrida', corrida: 'Corrida',
    resultado: 'Resultado', loja: 'Loja & preparação', ranking: 'Ranking', perfil: 'Perfil',
    dino: 'Dinamômetro', historia: 'História'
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
  let carroId = carros.find(c => c.temCarro)?.id;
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
  const comandos = { gas: new Set(), nitro: new Set() };
  const dinheiro = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 });
  const numero = (valor, casas = 0) => Number.isFinite(valor)
    ? valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }) : '—';
  const unidade = (valor, sufixo, casas = 0) => Number.isFinite(valor) ? numero(valor, casas) + ' ' + sufixo : '—';
  const brl = valor => Number.isFinite(valor) ? dinheiro.format(valor).replace(/,00$/, '') : '—';
  const esc = valor => String(valor ?? '—').replace(/[&<>"']/g, letra =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[letra]);
  const carroAtual = () => carros.find(c => c.id === carroId);
  const corridasLocais = () => registros.filter(r => Boolean(r.demo) === demo);
  const btn = (cmd, legenda, classe = '', attrs = '') =>
    `<button type="button" data-cmd="${cmd}" class="${classe}" ${attrs}>${legenda}</button>`;
  const marca = '<svg class="marca" viewBox="0 0 64 64" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="square" d="M14 22H44m-30 20H44"/><path fill="currentColor" d="m44 12 14 10-14 10z"/><path fill="currentColor" opacity=".55" d="m44 32 14 10-14 10z"/><rect x="6" y="16" width="5" height="32" fill="#C91F2C"/></svg>';
  const rodaCena = x => `<g transform="translate(${x} 79)">
    <circle r="22" fill="#090B0F" stroke="#424852" stroke-width="1.5"/>
    <circle r="15" fill="#171B22" stroke="#BFC4CB" stroke-width="2"/>
    <g fill="#BFC4CB">${Array.from({ length: 5 }, (_, i) =>
      `<path d="M-2 0-3-13 3-13 2 0Z" transform="rotate(${i * 72})"/>`).join('')}</g>
    <circle r="4" fill="#BFC4CB" stroke="#424852" stroke-width="1.5"/>
  </g>`;
  const carroLateral = rival => {
    const id = rival ? 'rival-cena' : 'piloto-cena';
    const perfil = rival
      ? 'M6 64 12 47 45 41 74 23Q88 15 123 15l18 2 38 29 55 9 16 8 3 14-12 9H12L4 76Z'
      : 'M6 64 11 50 34 46Q53 41 79 20 93 9 113 9h12q10 1 16 7l33 32 52 6q16 2 25 10l2 11-13 11H13L4 77Z';
    const vidro = rival
      ? 'M51 41 79 26q12-7 44-6l15 2 32 25-68-2Z'
      : 'M44 45Q65 36 82 23q14-10 31-10h10q8 0 14 6l28 29-63-3Z';
    return `<svg id="${id}" class="carro-cena" viewBox="0 0 258 103" aria-hidden="true"${rival ? ' hidden' : ''}>
      <ellipse cx="128" cy="98" rx="124" ry="4" fill="#090B0F" opacity=".8"/>
      <path d="${perfil}" fill="var(--carroceria)" stroke="#090B0F" stroke-width="2" stroke-linejoin="round"/>
      <path d="${vidro}" fill="#171B22" fill-opacity=".9" stroke="#090B0F" stroke-width="1.5"/>
      <path d="M89 21 98 45m28-31 19 34M62 42l19-11" fill="none" stroke="#BFC4CB" stroke-opacity=".4" stroke-width="1.6"/>
      <path d="M12 57q18-3 29-3m37-3q38-2 79 1l63 6" fill="none" stroke="#F5F3EF" stroke-opacity=".48" stroke-width="1.6"/>
      <path d="M77 78h103l-5 8H76Z M100 57h13l-2 4H98Z M241 73h11l-3 6h-12Z" fill="#171B22"/>
      <path d="m14 51 18-3-2 5-17 3Z" fill="#7C151F"/>
      <path d="m228 56 12 3 8 5-20-3Z" fill="#F5F3EF"/>
      ${rodaCena(52)}${rodaCena(201)}
    </svg>`;
  };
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
    try { localStorage.setItem(chave, JSON.stringify({ piloto, registros, campanha })); }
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
    if (typeof dados.carroId === 'string') carroId = vitrineId = dados.carroId;
    if (Object.hasOwn(dados, 'saldo')) saldo = dados.saldo;
    if (distancias.includes(dados.distancia)) distancia = dados.distancia;
    if (typeof dados.demo === 'boolean' && dados.demo !== demo) {
      demo = dados.demo;
      capitulo = campanha[demo ? 'demo' : 'motor'] === 1 ? 1 : 0;
      duelo = capitulo;
      cenaHistoria = duelo * 2;
    }
    if (dados.pecas && !pecas[slot]?.[pecaIndice]) pecaIndice = 0;
    hub = { ...hub, ...dados };
  }

  function cabecalho() {
    const logo = `${marca}<span>ARRANCADA</span>`;
    el('cabecalho').innerHTML = `<div class="identidade">${tela === 'login' ? logo : btn('ir:menu', logo, 'lockup', 'aria-label="Menu ARRANCADA"')}
      <span class="contexto">${esc(titulos[tela])}</span></div>
      <div class="conta"><span class="piloto">${esc(piloto || 'Piloto local')}</span>
      <span class="saldo"><span class="rotulo">Carteira</span> <b id="saldo-topo">${brl(saldo)}</b></span></div>`;
  }

  const views = {
    login() {
      return `<section class="fundo entrada"><div class="conteudo">
        ${titulo('ARRANCADA', 'Pista de arrancada')}
        <form id="entrada"><label for="piloto">Nome do piloto</label>
          <input id="piloto" name="piloto" autocomplete="nickname" maxlength="24" required value="${esc(piloto)}">
          <button class="primario">Entrar na pista <span aria-hidden="true">→</span></button>
        </form></div></section>`;
    },
    menu() {
      return `<section class="menu">
        <div class="fundo chamada"><div class="conteudo">${titulo('A pista<br>te espera', 'Corrida livre')}
          <div class="acoes">${btn('livre', 'Pista <span aria-hidden="true">→</span>', 'primario')}${btn('historia', 'História', 'secundario')}</div>
          <div class="carro-atual"><span class="rotulo">Carro atual</span><strong>${esc(carroAtual()?.nome || '—')}</strong></div>
        </div></div>
        <nav class="rail" aria-label="Destinos do jogo">
          ${[['garagem','Garagem'], ['loja','Loja & preparação'], ['dino','Dinamômetro'], ['ranking','Ranking'], ['perfil','Perfil']]
            .map(([id, nome]) => btn('ir:' + id, nome + '<span aria-hidden="true">↗</span>')).join('')}
        </nav></section>`;
    },
    garagem() {
      const i = Math.max(0, carros.findIndex(c => c.id === vitrineId));
      const c = carros[i] || {};
      const opcoes = carros.map(v => `<option value="${esc(v.id)}" ${v.id === c.id ? 'selected' : ''}>${esc(v.nome)}</option>`).join('');
      const ficha = c.ficha || 'Ficha técnica — não publicada';
      return `<section class="dividida"><div class="fundo vitrine"><div class="vitrine-rodape">
        <span class="legenda">${c.temCarro ? 'Pronto' : 'Sem corpo 3D'}${c.id === carroId ? ' · Carro atual' : ''}</span>
        <p>Ambientação · o carro 3D substitui esta imagem no jogo</p>
        </div></div>
        <div class="painel">${titulo(esc(c.nome), 'Garagem')}
        <div class="seletor">
          ${btn('carro:-1', '←', '', 'aria-label="Carro anterior"')}
          <select id="vitrine" aria-label="Modelo da garagem">${opcoes}</select>
          ${btn('carro:1', '→', '', 'aria-label="Próximo carro"')}
        </div>
        <div class="dados col3">
          ${dado('Motor', c.motorRotulo || c.motor?.toUpperCase())}${dado('Potência / torque', (Number.isFinite(c.potCv) ? unidade(c.potCv, 'cv') : Number.isFinite(c.potHp) ? unidade(c.potHp, 'hp') : 'NULL HP') + ' / ' + unidade(c.tqNm, 'Nm'))}${dado('Tração', c.tracao)}
        </div>
        <p class="ficha">${esc(ficha)}</p>
        <div class="acoes">${btn('usar-carro', 'Escolher e ir à pista', 'primario', c.temCarro ? '' : 'disabled')}</div>
        </div></section>`;
    },
    pre() {
      const local = historiaAtiva ? cenas[duelo * 2][2] : hub.local;
      const adversario = historiaAtiva ? (duelo ? 'Maya' : 'Alex') : hub.rivalNome || (demo ? 'Rival da demonstração' : '—');
      return `<section class="fundo staging ${historiaAtiva && duelo ? 'golden' : ''}">
        <div class="conteudo">${titulo('Na linha', esc(local || 'Preparação da largada'))}
        <div class="duelo">
          <div><span class="rotulo">Você</span><strong>${esc(carroAtual()?.nome)}</strong></div>
          <b class="versus" aria-label="contra">×</b>
          <div><span class="rotulo">Oponente</span><strong>${esc(adversario)}</strong><span>${esc(hub.rivalCarro ?? '—')} · Carro rival</span></div>
        </div>
        <div class="staging-base">
          <div><span class="rotulo">Distância</span><div class="segmentos" aria-label="Distância da prova">
            ${distancias.map(d => btn('dist:' + d, d + ' m', '', 'aria-pressed="' + (d === distancia) + '"')).join('')}</div></div>
          <div class="contexto-pista">${dado('Superfície', hub.superficie)}${dado('Pneu', hub.pneu)}</div>
          ${btn('armar', 'Largar <span aria-hidden="true">→</span>', 'primario')}
        </div></div></section>`;
    },
    corrida() {
      return `<section class="corrida" aria-label="Corrida">
        <div class="visor">
          <div id="cena">
            ${carroLateral(true)}${carroLateral(false)}
            <span id="rival-fora" hidden>← Rival atrás</span>
          </div>
          <div class="pista-dados">
            <div class="medidas-pista">${dado('Tempo', '—', true).replace('<strong>', '<strong id="tempo">')}
              <div class="dado"><span class="rotulo">Percurso</span><strong id="metros">— / ${distancia} m</strong></div></div>
            <div class="faixas" aria-label="Posições na pista">
              <div><span>Você</span><i class="faixa"><b id="pos-piloto" hidden></b></i></div>
              <div><span>Rival</span><i class="faixa"><b id="pos-rival" hidden></b></i></div>
            </div>
          </div>
          <div id="arvore" class="arvore" data-fase="apagada">
            <div class="lampadas" aria-hidden="true"><i></i><i></i><i></i></div>
            <div class="leitura-arvore"><strong id="fase" aria-live="polite">Árvore apagada</strong><span id="reacao">Reação —</span></div>
          </div>
        </div>
        <div class="instrumentos">
          <div class="velocidade dado grande"><strong id="kmh">—</strong><span class="rotulo">km/h</span></div>
          <div class="marcha dado grande"><strong id="marcha">—</strong><span class="rotulo">Marcha</span></div>
          <div class="giro">
            <div class="giro-topo"><span class="rotulo">RPM <b id="rpm">—</b></span>
              <div id="shift-leds" aria-hidden="true" hidden>${'<i></i>'.repeat(10)}</div>
              <strong id="shift">Sem leitura</strong></div>
            <div class="regua" aria-hidden="true"><i id="rpm-barra"></i><i id="corte" hidden></i><i id="troca" hidden></i></div>
            <div class="giro-base"><span id="rpm-troca">Troca —</span><span id="rpm-corte">Corte —</span></div>
          </div>
          <div class="auxiliares">
            <div><span>Pedal</span><b id="pedal">—</b></div>
            <div><span>Nitro</span><b id="nitro">—</b></div>
            <div><span>Temp.</span><b id="temp">—</b></div>
          </div>
        </div>
        <div class="controles" aria-label="Controles da corrida">
          ${btn('largada', 'Armar', 'primario', 'id="armar"')}
          ${btn('gas', 'Pedal <kbd>Espaço</kbd>', '', 'aria-keyshortcuts="Space" aria-pressed="false"')}
          ${btn('reduzir', '− <kbd>↓</kbd>', '', 'aria-label="Reduzir marcha" aria-keyshortcuts="ArrowDown"')}
          ${btn('subir', '+ <kbd>↑</kbd>', '', 'aria-label="Subir marcha" aria-keyshortcuts="ArrowUp"')}
          ${btn('nitro', 'Nitro <kbd>N</kbd>', '', 'aria-keyshortcuts="N" aria-pressed="false"')}
          ${btn('pausa', 'Pausa <kbd>P</kbd>', '', 'aria-keyshortcuts="P"')}
        </div>
        </section>`;
    },
    resultado() {
      const r = resultado || {};
      const chamada = r.foul ? 'Queimou' : r.venceu === true ? 'Vitória' : r.venceu === false && r.dif === 0 ? 'Empate' : r.venceu === false ? 'Derrota' : 'Resultado';
      const comparacao = !Number.isFinite(r.dif) ? 'Margem —' : r.dif === 0 ? 'Empate' :
        r.foul || typeof r.venceu !== 'boolean' ? unidade(Math.abs(r.dif), 's', 3) + ' de diferença' :
          unidade(Math.abs(r.dif), 's', 3) + (r.venceu ? ' à frente' : ' atrás');
      return `<section class="fundo chegada ${r.venceu && !r.foul ? 'vitoria' : ''}">
        <div class="conteudo">
          ${titulo(chamada, `Ficha da passada · ${distancia} m`)}
          <p class="margem">${esc(comparacao)}</p>
          <div class="dados col4">
            ${dado('Seu ET', unidade(r.et, 's', 3), true)}
            ${dado('Terminal', unidade(r.trap, 'km/h', 1), true)}
            ${dado('Reação', unidade(r.reacao, 's', 3))}
            ${dado('ET rival', unidade(r.etRival, 's', 3))}
            ${dado('60 ft', unidade(hub.sessentaPes, 's', 3))}
            ${dado('Prêmio', brl(hub.premio)).replace('</div>', hub.premioMensagem ?
              `<small class="premio-nota">${esc(hub.premioMensagem)}</small></div>` : '</div>')}
            ${dado('Saldo novo', brl(saldo)).replace('<strong>', '<strong id="saldo-resultado">')}
          </div>
          <div class="acoes quatro">${btn('ir:pre', 'Revanche', 'primario')}${btn('proximo', 'Próximo duelo')}
            ${btn('ir:loja', 'Preparação')}${btn('ir:menu', 'Menu')}</div>
        </div></section>`;
    },
    loja() {
      const lista = pecas[slot] || [];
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
      let estado = 'Compatibilidade —';
      if (!peca.id) estado = 'Catálogo não publicado';
      else if (instalada) estado = fabrica ? rotuloFabrica : 'Instalada no ' + (motor || 'motor atual');
      else if (compativel === false) estado = 'Incompatível com o ' + (motor || 'motor atual');
      else if (falta) estado = 'Faltam ' + brl(oferta - saldo) + ' para comprar esta peça';
      else if (!Number.isFinite(saldo) && !comprada) estado = 'Saldo —';
      else if (compativel) estado = comprada ? 'Disponível para instalar' : 'Compatível';
      const usado = Number.isFinite(peca.condicaoUsada) ? 'Usada · ' + unidade(peca.condicaoUsada, '%').replace(' %', '%') + ' de condição · ' : 'Usada · Condição — · ';
      const atual = peca.atual ?? lista.find(p => p.id === hub.instaladas?.[slot])?.comPeca;
      const comparacao = peca.efeitoMedido || (peca.parametro && Number.isFinite(peca.configuracao)
        ? peca.parametro + ' · configuração' : 'Efeito sem medição publicada');
      const comPeca = peca.comPeca ?? (Number.isFinite(peca.configuracao) ? numero(peca.configuracao, 2) : '—');
      return `<section class="loja"><div class="loja-topo">${titulo('Preparação')}
        <div class="segmentos slots" aria-label="Slots da preparação">${Object.entries(slots).map(([id, nome]) =>
          btn('slot:' + id, nome, '', 'aria-pressed="' + (id === slot) + '"')).join('')}</div></div>
        <div class="loja-corpo"><div class="oferta">
          <div class="seletor">
            ${btn('peca:-1', '←', '', 'aria-label="Peça anterior"' + (lista.length < 2 ? ' disabled' : ''))}
            <select id="catalogo-pecas" aria-label="Peça do catálogo" ${lista.length ? '' : 'disabled'}>${lista.length ?
              lista.map((p, i) => `<option value="${i}" ${i === pecaIndice ? 'selected' : ''}>${esc(p.nome)}</option>`).join('') :
              '<option>Sem peças publicadas</option>'}</select>
            ${btn('peca:1', '→', '', 'aria-label="Próxima peça"' + (lista.length < 2 ? ' disabled' : ''))}
          </div>
          <div class="segmentos precos" aria-label="Condição da peça">
            ${fabrica ? `<span class="oferta-fabrica"${instalada ? ' id="compatibilidade"' : ''}>${rotuloFabrica}</span>` :
              btn('condicao:nova', 'Nova · ' + esc(brl(peca.preco)), '', 'aria-pressed="' + (condicao === 'nova') + '"') +
              btn('condicao:usada', esc(usado + brl(peca.precoUsado)), '', 'aria-pressed="' + (condicao === 'usada') + '"')}
          </div>
          ${fabrica && instalada ? '' : `<p id="compatibilidade">${esc(estado)}</p>`}
        </div>
        <div class="comparacao">
          <div class="dados col2">${dado('Atual', atual)}${dado('→ Com a peça', comPeca)}</div>
          <p>${esc(comparacao)}</p>
          <div class="acoes">${btn('comprar', 'Comprar', 'primario',
            fabrica || !compativel || compraIndisponivel(oferta) || comprada || instalada ? 'disabled' : '')}
            ${btn('instalar', 'Instalar', '', compativel && comprada && !instalada ? '' : 'disabled')}</div>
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
        <div class="acoes">${btn('ir:login', 'Editar nome')}${btn('ir:ranking', 'Ver recordes')}</div>
      </div></section>`;
    },
    dino() {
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
    historia() {
      const [nome, arteId, trecho, fala] = cenas[cenaHistoria];
      const impar = cenaHistoria % 2 === 1;
      return `<section class="historia"><img src="${arte('lote1/ch-' + arteId)}" alt="Retrato de ${nome}">
        <div class="fala">${titulo(trecho, 'História')}
          <div><strong class="personagem">${nome}</strong><p>${fala}</p></div>
          <div class="acoes">${btn('fala', impar ? 'Ir ao duelo' : 'Continuar', 'primario', 'aria-keyshortcuts="ArrowRight"')}
            ${cenaHistoria === 2 ? btn('ir:loja', 'Preparação') : ''}${btn('pular', 'Pular')}</div>
        </div></section>`;
    }
  };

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
    const ativo = document.activeElement;
    const comando = ativo?.dataset.cmd;
    const id = ativo?.id;
    palco.dataset.tela = tela;
    palco.innerHTML = views[tela]();
    cabecalho();
    telaInspecao();
    if (tela === 'corrida') {
      const ids = ['cena','rival-cena','rival-fora','tempo','metros','pos-piloto','pos-rival','arvore','fase','reacao','kmh','marcha','rpm',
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
    if (foco) palco.focus({ preventScroll: true });
    else {
      const no = (id && el(id)) || (comando && [...document.querySelectorAll('[data-cmd]')].find(b => b.dataset.cmd === comando));
      no?.focus?.({ preventScroll: true });
    }
  }

  function exibir(nome, dados = {}, foco = false) {
    if (!Object.hasOwn(views, nome)) return;
    dadosHub(dados);
    if (tela === 'corrida' && nome === 'corrida') {
      desenharCorrida();
      cabecalho();
      return;
    }
    const mudou = nome !== tela;
    if (mudou && tela === 'corrida') {
      soltarComandos();
      limparCena?.();
      limparCena = null;
    }
    if (mudou) mensagem('');
    if (nome === 'corrida') {
      snapshot = {};
      corridaRegistrada = false;
      fase = 'apagada';
      tempoArvore = undefined;
      largadaPedida = false;
      hub.premio = hub.premioMensagem = hub.sessentaPes = undefined;
    }
    if (nome === 'resultado' && Object.hasOwn(dados, 'resultado')) resultado = dados.resultado;
    tela = nome;
    document.title = 'ARRANCADA · ' + titulos[tela];
    refazer(foco || mudou);
    if (tela === 'corrida') mensagem(demo ? 'Demonstração · aguarde o verde' : 'Aguardando motor');
  }

  function navegar(nome) {
    if (!Object.hasOwn(views, nome)) return;
    exibir(nome, {}, true);
    acao('trocarTela', nome);
  }

  function desenharArvore() {
    if (tela !== 'corrida') return;
    ref.arvore.dataset.fase = fase;
    const texto = snapshot.reacao < 0 ? 'Queimou' :
      ({ apagada: 'Árvore apagada', vermelho: 'Aguarde', ambar: 'Atenção', verde: 'Largue' })[fase];
    if (ref.fase.textContent !== texto) ref.fase.textContent = texto;
    ref.arvore.classList.toggle('foul', snapshot.reacao < 0);
    ref.reacao.textContent = 'Reação ' + unidade(snapshot.reacao, 's', 3);
    ref.armar.disabled = largadaPedida || fase !== 'apagada';
    ref.armar.textContent = ref.armar.disabled ? 'Armada' : 'Armar';
  }

  function desenharCorrida() {
    if (tela !== 'corrida') return;
    const { carro = {}, cfg = {}, rival = {} } = snapshot;
    const d = snapshot.distancia ?? distancia;
    const redline = cfg?.redline;
    const troca = Array.isArray(cfg?.marchas) && carro.marcha > 0 ? cfg.marchas[carro.marcha] : undefined;
    const escala = Number.isFinite(redline) && redline > 0 ? redline / 0.9 : undefined;
    const rpm = carro.rpm;
    const agora = Number.isFinite(troca) && Number.isFinite(rpm) && rpm >= troca;
    const corte = carro.cortou || (Number.isFinite(redline) && Number.isFinite(rpm) && rpm >= redline);
    ref.kmh.textContent = Number.isFinite(carro.v) ? numero(carro.v * 3.6) : '—';
    ref.marcha.textContent = carro.marcha === 0 ? 'N' : numero(carro.marcha);
    ref.rpm.textContent = numero(rpm);
    ref.tempo.textContent = unidade(snapshot.tempo, 's', 2);
    ref.metros.textContent = numero(carro.x) + ' / ' + numero(d) + ' m';
    ref['rpm-barra'].style.width = pct(rpm, escala);
    ref.corte.hidden = !escala;
    ref.corte.style.left = pct(redline, escala);
    ref.troca.hidden = !escala || !Number.isFinite(troca);
    ref.troca.style.left = pct(troca, escala);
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
    tira.hidden = !temTroca && !temCorte;
    const modo = corte ? 'corte' : pisca ? 'troca' : 'progresso';
    if (tira.dataset.modo !== modo) tira.dataset.modo = modo;
    if (Number(tira.dataset.nivel) === nivel) return;
    tira.dataset.nivel = nivel;
    for (const [i, led] of Array.from(leds).entries()) led.classList.toggle('aceso', i < nivel);
  }

  function desenharCena(carro, rival) {
    ref.cena.dataset.pose = carro.emTroca ? 'troca' : carro.patinando ? 'patina' : 'nivel';
    const delta = rival.x - carro.x;
    const temPosicoes = Number.isFinite(carro.x) && Number.isFinite(rival.x) && Number.isFinite(delta);
    // Projeção do visor: pontos percentuais por metro e redução de escala pela distância.
    const deslocamento = temPosicoes ? delta * 2.4 : 0;
    const saiuPelaEsquerda = temPosicoes && deslocamento <= -62;
    ref['rival-cena'].toggleAttribute('hidden', !temPosicoes || saiuPelaEsquerda);
    ref['rival-fora'].hidden = !saiuPelaEsquerda;
    if (!temPosicoes || saiuPelaEsquerda) return;
    ref['rival-cena'].style.setProperty('--deslocamento', Math.min(43, deslocamento) + '%');
    ref['rival-cena'].style.setProperty('--profundidade', Math.max(0.45, 0.88 - Math.abs(delta) * 0.014));
  }

  function mostrarComandos() {
    if (tela !== 'corrida') return;
    const pedal = comandos.gas.size > 0;
    const nitro = comandos.nitro.size > 0;
    ref.pedal.textContent = pedal ? 'Ativo' : 'Solto';
    ref.nitro.textContent = nitro ? 'Acionado' : '—';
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
    if (largadaPedida || fase !== 'apagada') return;
    largadaPedida = true;
    desenharArvore();
    ref.gasBotao.focus({ preventScroll: true });
    window.dispatchEvent(new CustomEvent('arrancada:staging', { detail: { distancia, carroId, historia: historiaAtiva, capitulo: duelo } }));
    acao('largar');
  }

  function guardarResultado(r) {
    r = r || {};
    const estavaNaPista = tela === 'corrida';
    if (estavaNaPista && !corridaRegistrada) {
      corridaRegistrada = true;
      distancia = snapshot.distancia ?? distancia;
      registros.push({ ...r, distancia, demo, sessentaPes: hub.sessentaPes });
      if (historiaAtiva && r.venceu && !r.foul && capitulo === 0) {
        capitulo = 1;
        campanha[demo ? 'demo' : 'motor'] = capitulo;
      }
      salvar();
    }
    resultado = r;
    exibir('resultado', {}, true);
    if (estavaNaPista) palco.querySelector('[data-cmd="ir:pre"]').focus({ preventScroll: true });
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
    const peca = pecas[slot]?.[pecaIndice];
    switch (nome) {
      case 'ir':
        if (valor === 'menu') historiaAtiva = false;
        navegar(valor);
        break;
      case 'livre':
        historiaAtiva = false;
        navegar('pre');
        break;
      case 'historia': historia(false); break;
      case 'fala': historia(true); break;
      case 'pular': historiaAtiva = true; navegar('pre'); break;
      case 'proximo':
        if (historiaAtiva) historia(false);
        else navegar('pre');
        break;
      case 'carro': {
        const i = carros.findIndex(c => c.id === vitrineId);
        if (carros.length) vitrineId = carros[(i + Number(valor) + carros.length) % carros.length].id;
        refazer();
        break;
      }
      case 'usar-carro':
        carroId = vitrineId;
        acao('escolherCarro', carroId);
        navegar('pre');
        break;
      case 'dist': distancia = Number(valor); refazer(); break;
      case 'armar': navegar('corrida'); animarLargada(); break;
      case 'largada': animarLargada(); break;
      case 'subir': girarMarcha(1); break;
      case 'reduzir': girarMarcha(-1); break;
      case 'pausa': acao('pausar'); break;
      case 'rank': distanciaRanking = Number(valor); refazer(); break;
      case 'slot': slot = valor; pecaIndice = 0; condicao = 'nova'; refazer(); break;
      case 'peca': {
        const total = pecas[slot]?.length || 0;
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
    const cmd = e.target.closest('button')?.dataset.cmd;
    if (!cmd) return;
    if (Object.hasOwn(comandos, cmd)) {
      if (e.detail === 0 && !comandos[cmd].has('teclado') && !comandos[cmd].has('enter')) {
        comandoPressionado(cmd, 'ativação', true);
        comandoPressionado(cmd, 'ativação', false);
      }
    } else comandar(cmd);
  });
  palco.addEventListener('submit', e => {
    if (e.target.id !== 'entrada') return;
    e.preventDefault();
    piloto = el('piloto').value.trim();
    if (!piloto) { el('piloto').focus(); return; }
    salvar();
    navegar('menu');
  });
  palco.addEventListener('change', e => {
    if (e.target.id === 'vitrine') vitrineId = e.target.value;
    else if (e.target.id === 'catalogo-pecas') {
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

  document.addEventListener('keydown', e => {
    const key = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input, textarea, select, [contenteditable]')) return;
    if (key === 'h' && !e.repeat) { alternarInspecao(); return; }
    if (tela === 'corrida') {
      const focado = e.target.dataset?.cmd;
      const comando = key === ' ' ? 'gas' : key === 'n' ? 'nitro' : key === 'enter' && Object.hasOwn(comandos, focado) ? focado : null;
      if (comando) {
        e.preventDefault();
        if (!e.repeat) comandoPressionado(comando, key === 'enter' ? 'enter' : 'teclado', true);
        return;
      }
      const corridaTeclas = { arrowup: 'subir', arrowdown: 'reduzir', p: 'pausa', escape: 'pausa' };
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
    const alvos = [...palco.querySelectorAll('button:not(:disabled), select:not(:disabled), input')];
    if (!alvos.length) return;
    e.preventDefault();
    const i = alvos.indexOf(document.activeElement);
    const passo = key === 'arrowright' || key === 'arrowdown' ? 1 : -1;
    alvos[i < 0 ? 0 : (i + passo + alvos.length) % alvos.length].focus();
  });
  document.addEventListener('keyup', e => {
    const key = e.key.toLowerCase();
    const nomes = key === ' ' ? ['gas'] : key === 'n' ? ['nitro'] : key === 'enter' ? ['gas', 'nitro'] : [];
    for (const nome of nomes) {
      const fonte = key === 'enter' ? 'enter' : 'teclado';
      if (comandos[nome].has(fonte)) comandoPressionado(nome, fonte, false);
    }
  });

  ui.conectar({
    tela: exibir,
    estado(estado) { snapshot = estado || {}; desenharCorrida(); },
    arvore(arvore = {}) {
      if (!['apagada', 'vermelho', 'ambar', 'verde'].includes(arvore.fase)) return;
      fase = arvore.fase;
      tempoArvore = arvore.t;
      desenharArvore();
      telaInspecao();
    },
    resultado: guardarResultado,
    mensagem,
    carteira(dados = {}) {
      saldo = dados.saldo;
      for (const id of ['saldo-topo', 'saldo-resultado', 'saldo-perfil']) {
        if (el(id)) el(id).textContent = brl(saldo);
      }
      if (tela === 'loja') refazer();
    }
  });

  const direta = new URLSearchParams(location.search).get('tela') || location.hash.slice(1);
  exibir(Object.hasOwn(views, direta) ? direta : piloto ? 'menu' : 'login');
})();

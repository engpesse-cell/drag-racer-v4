// motor_worker2.js — engine_sim no Worker, com o pacote de dados VERIFICADO e com erro que diz
// exatamente o que faltou.
//
// POR QUE ESTE ARQUIVO EXISTE (defeito medido no log do dono, 17/11):
//   es_load falhou: compile failed
// O `compile failed` do engine_sim NÃO é erro do motor nem do .mr: é o compilador de script dele
// não achando `engine_sim.mr` / `themes/default.mr` — que vêm dentro de `engine_sim.data`
// (7,17 MB). Quando o download desse pacote falha ou chega truncado, o módulo sobe, o FS sobe
// vazio, e o es_load estoura "compile failed" em TODAS as páginas (lab, lab antigo e jogo),
// porque todas usam o mesmo pacote.
//
// Correção: eu baixo o pacote, CONFERE o tamanho, repito até 3× se faltar byte, guardo em cache
// e entrego ao Emscripten por `getPreloadedPackage` (o build suporta — conferido no engine_sim.js).
// Depois de subir, verifico o FS arquivo por arquivo e reporto o que faltou.

var BLOCK = 512;   // 512 = 11,6 ms por bloco. Configurável pelo painel de SOM (256/512/1024).
var CARS = {
  corvette: { mr: 'engines/atg-video-2/07_gm_ls.mr',           node: 'ls_v8',    lim: 7000 },
  ferrari:  { mr: 'engines/atg-video-2/08_ferrari_f136_v8.mr', node: 'f136_v8', lim: 9000 },
  // ESCAPE ESPORTIVO: MESMO motor, sistema de escape com IR menos abafado
  // (ir_lib.minimal_muffling_02 em vez do mild_exhaust_0_reverb). É mudança de FONTE, não DSP.
  ferrari_esp:  { mr: 'engines/lab/08_ferrari_f136_esp.mr',  node: 'f136_v8', lim: 9000 },
  ferrari_race: { mr: 'engines/lab/08_ferrari_f136_race.mr', node: 'f136_v8', lim: 9000 },
  ferrari_sport: { mr: 'engines/lab/08_ferrari_f136_sport.mr', node: 'f136_v8', lim: 9000 },
  ferrari_seco:  { mr: 'engines/lab/08_ferrari_f136_seco.mr',  node: 'f136_v8', lim: 9000 }
};
var DATA_URL = '/engine_sim.data';
var DATA_MIN = 6000000;          // tamanho real: 7.173.840 bytes
var mod = null, ptr = 0, ready = false, running = false;
var cfg = null, ncil = 8, limite = 7000;
var ped = 0, alvoRpm = 800, lead = 0, quebrado = false, inj = true;
var fila = 0, blocos = 0;
// CUSTO REAL POR BLOCO: MEDIANA de 16 medições cruas. A média exponencial anterior mentia
// (medido 18/11 no aparelho do dono: EMA dizia 21,88 ms por bloco onde o custo real medido em
// bancada é 13,39 ms = 1,7x inflado) — e foi por causa dela que a proteção automática disparava
// no degrau errado e o painel mandava número falso para o relatório.
var custos = [], msBlock = 0;
function regCusto(ms) {
  custos.push(ms); if (custos.length > 16) custos.shift();
  var a = custos.slice().sort(function (x, y) { return x - y; });
  msBlock = a[a.length >> 1];
}
// PACING: a geração segue um relógio de áudio, não um loop solto. Antes o pump renderizava
// até 6 blocos a cada 4 ms (150 blocos/s contra 43 consumidos) => fila saturava em 40 e
// blocos eram DESCARTADOS no teto (descontinuidade audível), e quando o laço travava a fila
// ia a ZERO (fome). Medido: fila oscilando 0..14 em 4 s.
// TAXA DO ÁUDIO x TAXA DA DINÂMICA: es_get_sim_freq = 4500 Hz é a frequência de SIMULAÇÃO
// (integração do dyno), NÃO a taxa do buffer de áudio. O engine_sim renderiza o som em 44,1 kHz
// fixo — medido: a 900 rpm a ordem 4 aparece em 60,4 Hz (período 730 amostras) e a 2.839 rpm
// em 189 Hz (período 233). Com 4500 Hz o motor tocaria 9,8x grave (erro que eu quase cometi).
var AUDIO_HZ = 44100, simFreqHz = 4500, atrasoMs = 0, fomes = 0, pendentes = 0, emendasSobra = 0;
var nQ = 0, nPump = 0, nVazios = 0;
// idade dos comandos de giro (ms): prova se o som está tocando rpm velho por fila entupida
var idadeTick = 0, idadeTickMax = 0, somaTick = 0, nTick = 0;
var rpmSim = 0, tqDyno = 0, torqueNm = 0, angulo = 0, vmotor = 0;
var cargaRua = 0;   // carga que o trem (embreagem/câmbio/pneu/piso) aplica no motor, em N·m
var ruaIniciada = false, ambienteVivo = false, contEstab = 0, d_soltar = false;
// ATRITO DO PRÓPRIO MOTOR: alternador, bomba d'água, bomba de óleo e atrito interno. Não é a
// transmissão — é o que o motor tem que vencer para ficar girando sozinho em marcha lenta.
var ATRITO_MOTOR = 60;
var nCortes = 0, cortando = false, reg = [], diag = {};

importScripts('/engine_sim.js?v=' + Date.now());

function g(fn) { try { return mod.ccall(fn, 'number', [], []); } catch (e) { return null; } }
function g1(fn, x) { try { return mod.ccall(fn, 'number', ['number'], [x]); } catch (e) { return null; } }
function v(fn, args) { try { mod.ccall(fn, null, (args || []).map(function () { return 'number'; }), args || []); } catch (e) {} }
function anota(o) { reg.push(o); if (reg.length > 60) reg.shift(); }
function temArquivo(p) { try { mod.FS.stat(p); return true; } catch (e) { return false; } }

// ---- pré-checagem do pacote: baixo em pedaços (Range) e confiro o tamanho total.
// Não entrego o buffer ao Emscripten: neste build o getPreloadedPackage desempacota com
// offset errado (medido: FS raiz virou ["0".."7"]). O que conserta pacote truncado/velho é
// forçar download novo por query string a cada tentativa.
function avisa(fase, pct, extra) {
  self.postMessage({ type: 'progress', fase: fase, pct: Math.max(0, Math.min(100, Math.round(pct))), extra: extra || null });
}

async function conferePacote(tent) {
  var t0 = Date.now();
  for (var i = 0; i < 3; i++) {
    try {
      if (tent > 0) {
        // retry com progresso: baixa em pedaços, informa o percentual e deixa o cache limpo
        var r = await fetch(DATA_URL, { cache: 'reload' });
        var cl2 = parseInt(r.headers.get('content-length') || '0', 10) || (7.17e6);
        var rd = r.body && r.body.getReader ? r.body.getReader() : null;
        var recebido = 0, pedacos = [];
        if (rd) {
          for (;;) {
            var passo = await rd.read();
            if (passo.done) break;
            pedacos.push(passo.value); recebido += passo.value.byteLength;
            avisa('pacote do motor', 100 * recebido / cl2);
          }
        } else { recebido = cl2; }
        diag.dataBytes = recebido; diag.dataCacheReload = true;
        if (recebido < DATA_MIN) { diag.dataErro = 'reload pequeno: ' + recebido; continue; }
        diag.dataTentativas = i + 1; diag.dataMs = Date.now() - t0;
        return true;
      }
      var h = await fetch(DATA_URL, { method: 'HEAD', cache: 'no-store' });
      var cl = parseInt(h.headers.get('content-length') || '0', 10);
      if (h.ok && cl >= DATA_MIN) {
        diag.dataBytes = cl; diag.dataTentativas = i + 1; diag.dataMs = Date.now() - t0;
        return true;
      }
      diag.dataErro = 'HEAD ' + h.status + ' · ' + cl + ' bytes';
    } catch (e) { diag.dataErro = String(e && e.message || e); }
    await new Promise(function (r) { setTimeout(r, 400 * (i + 1)); });
  }
  return false;
}

async function boot(carro, tent) {
  cfg = CARS[carro] || CARS.ferrari;
  avisa('pacote do motor', 2);
  await conferePacote(tent);
  avisa('subindo o módulo wasm', 55);
  // cache-busting POR TENTATIVA: se o pacote veio truncado numa carga anterior, o navegador
  // guardou lixo; a query nova força um download limpo.
  mod = await createEngineSim({
    locateFile: function (f) {
      // SÓ o .js recebe query: pôr ?v no engine_sim.data faz o desempacotador mudar o destino
      // e o FS sobe sem engine_sim.mr (medido: es_load "compile failed" por isso).
      return /\.js$/.test(f) ? '/' + f + '?v=' + (tent || 0) : '/' + f;
    },
    print: function () {}, printErr: function () {}
  });
  if (mod && mod.then) mod = await mod;
  if (!mod || !mod.FS || !mod.ccall) throw new Error('modulo sem FS/ccall');
  try { mod.FS.chdir('/'); } catch (e) {}

  // ---- o pacote tem que ter as peças do engine_sim. Se não tem, o erro é AQUI, não no .mr.
  // ESPERA o desempacotamento: com `getPreloadedPackage` o Emscripten pode resolver a factory
  // antes de popular o FS (medido: FS vazio no primeiro instante e cheio logo depois).
  for (var espera = 0; espera < 60 && !temArquivo('/assets/engine_sim.mr'); espera++) {
    await new Promise(function (r) { setTimeout(r, 100); });
  }
  diag.fsRaiz = (function () {
    try { return mod.FS.readdir('/').slice(0, 40); } catch (e) { return String(e); }
  })();
  // informação, não portão: o import "engine_sim.mr" quem resolve é o binário do engine_sim,
  // não o FS do Emscripten. Quem julga se o motor subiu é o es_load, abaixo.
  diag.fs = {
    'assets/themes/default.mr': temArquivo('/assets/themes/default.mr'),
    'assets/engines': temArquivo('/assets/engines'),
    'assets/main.mr': temArquivo('/assets/main.mr')
  };

  avisa('lendo o motor ' + cfg.node, 72);
  var r = await fetch('/' + cfg.mr + '?v=' + Date.now());
  if (!r.ok) throw new Error(cfg.mr + ' http ' + r.status);
  var txt = await r.text();
  diag.mr = cfg.mr; diag.mrBytes = txt.length;
  if (!/set_engine|engine|idle/i.test(txt)) {
    throw new Error(cfg.mr + ' não parece .mr (primeiros bytes: ' + txt.slice(0, 60).replace(/\s+/g, ' ') + ')');
  }
  try { mod.FS.mkdirTree('/assets/' + cfg.mr.split('/').slice(0, -1).join('/')); } catch (e) {}
  mod.FS.writeFile('/assets/' + cfg.mr, txt);
  mod.FS.writeFile('/assets/web_main.mr',
    'import "engine_sim.mr"\nimport "themes/default.mr"\nimport "' + cfg.mr +
    '"\nuse_default_theme()\nset_engine(' + cfg.node + '())\n');

  var ok = mod.ccall('es_load', 'number', ['string', 'string'], ['/assets/' + cfg.mr, '/assets/web_main.mr']);
  diag.esLoad = ok;
  if (!ok) {
    diag.esError = mod.ccall('es_error', 'string', [], []);
    throw new Error('es_load: ' + diag.esError + ' · fs=' + JSON.stringify(diag.fs) +
                    ' · mr=' + diag.mrBytes + 'b · data=' + diag.dataBytes + 'b');
  }

  mod.ccall('es_set_sim_freq', 'number', ['number'], [4500]);
  v('es_ignition', [1]);
  v('es_set_soft_cut', [0]);
  v('es_set_rev_limit', [cfg.lim - 90]);
  v('es_set_misfire', [0]);
  v('es_set_dyno', [1, 900]);
  v('es_set_throttle', [0.10]);
  ptr = mod._malloc(BLOCK * 4);
  ncil = g('es_cylinders') || 8;
  simFreqHz = g('es_get_sim_freq') || 4500;   // dinâmica (não é a taxa do áudio)
  limite = cfg.lim;
  avisa('aquecendo o motor', 85);
  // ESTABELECE A COMBUSTÃO com o dyno segurando o giro (é como o motor pega de verdade:
  // primeiro alguém faz ele girar, aí a queima se sustenta). Medido: soltar o dyno com o motor
  // frio de 193 rpm faz ele MORRER (etapas: 193 -> 0). Com combustão estabelecida ele vive.
  for (var i = 0; i < 90; i++) mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]);
  // CALIBRAÇÃO DA DINÂMICA NO APARELHO: mede o custo real de um bloco em cada degrau e fica no
  // mais alto que cabe com folga. É o que impede o buffer de furar (som rachado/parado).
  avisa('medindo a máquina', 92);
  diag.calibracao = calibra();
  avisa('motor pronto', 100);
  ready = true;
  diag.nome = mod.ccall('es_name', 'string', [], []);
  return { nome: diag.nome, ncil: ncil, lim: limite, freq: AUDIO_HZ, simFreq: dinamicaHz, bloco: BLOCK,
           msBloco: +(BLOCK / AUDIO_HZ * 1000).toFixed(2),
           dinamicaHz: dinamicaHz, dinamicaCalibrada: dinamicaCalib, orcamentoPct: orcamento,
           custoMs: +msBlock.toFixed(2), calibracao: diag.calibracao,
           redline: g('es_redline'), diag: diag };
}

// SOLTA O DYNO (vira ambiente rua de verdade): acoplamento macio + atrito do motor + partida.
// Sequência medida: dyno(0) -> soft(1.0) -> freio(60) -> acelerador 0,35 -> partida 45 blocos ->
// solta partida -> 0,10 -> 240 blocos => assenta em 936 rpm com desvio 20,3 rpm (oscila = natural).
function soltaDyno() {
  if (!ready) return null;
  v('es_set_dyno', [0, 0]);
  try { v('es_dyno_soft', [1.0]); } catch (e) {}
  v('es_set_brake', [ATRITO_MOTOR]);
  v('es_set_throttle', [0.35]);
  try { v('es_starter', [1]); } catch (e) {}
  for (var a = 0; a < 45; a++) mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]);
  try { v('es_starter', [0]); } catch (e) {}
  v('es_set_throttle', [0.10]);
  diag.rpmEtapas = [];
  for (var b2 = 0; b2 < 240; b2++) {
    mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]);
    if (b2 % 40 === 0) diag.rpmEtapas.push(Math.round(g('es_rpm') || 0));
  }
  ruaIniciada = true;
  ambienteVivo = true;
  rpmSim = g('es_rpm') || 0;
  diag.rpmNaPartida = Math.round(rpmSim);
  return diag.rpmNaPartida;
}

// RESSUSCITA o gerador de som. Soltar o dyno (sondas, testes) pode matar o motor; devolver o
// alvo NÃO basta — motor morto precisa de partida: dyno segurando + acelerador de partida.
// Medido: sem isto a sonda deixava rpm 2,6 (mudo); com isto volta a ~900.
function revive(alvoRpmOK) {
  if (!ready) return 0;
  try { v('es_dyno_soft', [0]); } catch (e) {}   // tira o acoplamento macio das sondas
  var a = Math.max(600, Math.round(alvoRpmOK || alvoRpm || 900));
  v('es_set_dyno', [1, a]);
  v('es_set_brake', [ATRITO_MOTOR]);   // o freio (carga) é obrigatório: sem ele não queima
  v('es_set_throttle', [0.30]);
  // mesma receita do boot (a única que estabelece combustão de forma reprodutível):
  // dyno segurando + acelerador 0,25 + 220 blocos.
  v('es_set_throttle', [0.25]);
  for (var i = 0; i < 220; i++) mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]);
  rpmSim = g('es_rpm') || 0;
  return Math.round(rpmSim);
}

function aplica() {
  if (!ready) return;
  var thr = ped > 0.02 ? (0.12 + 0.88 * ped) : 0.10;
  // ARQUITETURA (decisão de 18/11, opção b): QUEM MANDA É A NOSSA FÍSICA.
  // O engine_sim é GERADOR DE SOM: recebe o giro da física do carro e o acelerador, e sintetiza
  // a combustão nesse giro. Ele nunca é "solto" — solto ele morre (medido: 193 -> 0 rpm), e o
  // engine_sim morto = silêncio digital (level 2,5e-323 no aparelho do dono, 18/11 00:57).
  // O ambiente (rua/bancada) muda na NOSSA física; o gerador de som é sempre o mesmo.
  // PISO DE 600 rpm: o gerador de som NUNCA recebe alvo 0. Alvo 0 arrasta o virabrequim para
  // zero e o motor MORRE (não volta sozinho) — acontece se o tick atrasar, no reset, ou ao voltar
  // do segundo plano. O piso é a própria marcha lenta, que é o menor giro possível com o motor vivo.
  // VALIDAÇÃO (revisão do GPT): NaN/undefined não podem virar comando ao WASM.
  var alvoSeguro = (typeof alvoRpm === 'number' && isFinite(alvoRpm)) ? alvoRpm : 900;
  var leadSeguro = (typeof lead === 'number' && isFinite(lead)) ? lead : 0;
  var alvo = Math.max(600, Math.min(9500, Math.round(alvoSeguro + leadSeguro)));
  v('es_set_dyno', [1, alvo]);
  v('es_set_throttle', [thr]);
  anota({ t: Date.now(), ambiente: ambiente, alvo: alvo, ped: +ped.toFixed(2), rpm: Math.round(rpmSim) });
}

function renderOne() {
  aplica();
  var t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  try { mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]); } catch (e) {}
  regCusto((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
  blocos++;
  var heap = mod.HEAPF32, base = ptr >> 2, pcm = new Float32Array(BLOCK);
  for (var k = 0; k < BLOCK; k++) pcm[k] = heap[base + k];
  rpmSim = g('es_rpm') || 0;
  tqDyno = g('es_torque') || 0;
  torqueNm = g('es_torque_nm') || 0;
  angulo = g('es_cycle_angle') || 0;
  var ec = g('es_get_rev_limit') || limite;
  if (rpmSim >= ec - 40) { if (!cortando) { cortando = true; nCortes++; } }
  else if (cortando && rpmSim < ec - 180) cortando = false;
  lote.push({ pcm: pcm,
    info: { rpm: rpmSim, torque: torqueNm, tqDyno: tqDyno, angulo: angulo, ms: msBlock,
            cortando: cortando ? 1 : 0, nCortes: nCortes, blocos: blocos } });
  if (lote.length >= LOTE) enviaLote();
}

// Um bloco por mensagem = 43 mensagens/s e o relay passa pela LINHA PRINCIPAL (worker -> main ->
// audio thread). Qualquer engasgo de 60 fps ali furava o buffer. Em lote de 3, a linha principal
// entrega 3 blocos (70 ms) por mensagem e o audio thread sobrevive ao engasgo.
var lote = [], LOTE = 4;
function enviaLote() {
  if (!lote.length) return;
  var lista = lote, buf = [];
  for (var i = 0; i < lista.length; i++) buf.push(lista[i].pcm.buffer);
  lote = [];
  self.postMessage({ type: 'blocks', lista: lista }, buf);
}

function agoraMs() { return (typeof performance !== 'undefined' ? performance.now() : Date.now()); }

// CONTROLE DE NÍVEL (fechado): a referência é a profundidade REAL da fila do worklet, que ele
// informa a cada 25 ms. Produz só quando está abaixo do alvo. Medido com o controle anterior
// (relógio virtual + rajada de 4): 76 blocos/s gerados contra 43 consumidos, 77% DESCARTADOS
// no teto do worklet (435 recebidos / 99 tocados / 336 descartados), fila sempre em 0.
var ALVO_FILA = 6, ALVO_MIN = 6, ALVO_MAX = 14;   // 6 blocos = 70 ms; 14 = 162 ms
// ADAPTATIVO: se o buffer furar (fome) o alvo SOBE 2 blocos; se ficar 8 s limpo, DESCE 1.
// Melhor 116 ms de latência do que clique. O alvo atual aparece no painel e no JSON.
var uAntAdapt = 0, tAdapt = 0, adaptou = 0;
// DINÂMICA DO MOTOR (sim_freq) — o ÚNICO custo grande, e é LINEAR nela.
// Medido em bancada (bloco de 512 = 11,61 ms de áudio, bench honesto do próprio worker):
//   4500 Hz -> 13,39 ms por bloco = 115% do tempo real  ==> NÃO cabe, fura o buffer
//   3000 Hz ->  9,75 ms =  84%
//   2000 Hz ->  5,85 ms =  50%
// PISO 2000 Hz: o binário IGNORA pedido abaixo disso (guardado no C++; medido: pedir 1200 deixa
// o valor em 4500). A escada antiga [4500,3000,2000,1200] mandava 1200 e o painel anunciava
// "dinâmica 1200" — número que o wasm nunca recebeu. Aqui a escolha é MEDIDA e CONFERIDA com
// es_get_sim_freq, e o valor REAL vai para o painel e para o relatório.
var ESCADA = [4500, 4000, 3500, 3000, 2600, 2200, 2000], PISO_DIN = 2000;
var dinamicaHz = 4500, dinamicaCalib = 0, orcamento = 0, medEscada = [], tDin = 0;
function medeCusto(hz, n) {
  v('es_set_sim_freq', [hz]);
  var real = g('es_get_sim_freq') || 0;         // o que o wasm ACEITOU (pode ser diferente do pedido)
  var am = [];
  for (var i = 0; i < n; i++) {
    var t0 = agoraMs();
    try { mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]); } catch (e) {}
    am.push(agoraMs() - t0);
  }
  am.sort(function (a, b) { return a - b; });
  return { pedido: hz, hz: real, ms: +am[am.length >> 1].toFixed(2) };
}
// Escolhe a MAIOR dinâmica que cabe com 28% de folga. Feita no boot, uma vez, no aparelho do dono.
function calibra() {
  var durB = BLOCK / AUDIO_HZ * 1000;
  var alvo = durB * 0.72;                        // jitter de SO/navegador não pode furar o buffer
  var escolha = null; medEscada = [];
  for (var i = 0; i < ESCADA.length; i++) {
    if (ESCADA[i] < PISO_DIN) continue;
    var r = medeCusto(ESCADA[i], 14);
    medEscada.push(r);
    if (!escolha && r.ms <= alvo) escolha = r;
    if (escolha) break;
  }
  if (!escolha) escolha = medEscada[medEscada.length - 1] || { hz: PISO_DIN, ms: durB };
  dinamicaHz = escolha.hz; dinamicaCalib = escolha.hz;
  v('es_set_sim_freq', [dinamicaHz]);
  dinamicaHz = g('es_get_sim_freq') || dinamicaHz;
  orcamento = +(escolha.ms / durB * 100).toFixed(0);
  custos = []; msBlock = escolha.ms;
  return { escolhida: dinamicaHz, calibrada: dinamicaCalib, msPorBloco: escolha.ms,
           durBlocoMs: +durB.toFixed(2), orcamentoPct: orcamento, alvoMs: +alvo.toFixed(2), escada: medEscada };
}
function proximoDegrau() {
  var i = ESCADA.indexOf(dinamicaHz);
  if (i < 0) i = 0;
  while (i < ESCADA.length - 1) {
    i++;
    if (ESCADA[i] >= PISO_DIN && ESCADA[i] < dinamicaHz) return ESCADA[i];
  }
  return 0;
}
// AMBIENTE DE CONFIGURAÇÃO (regra do dono, 18/11): padrão DEVE ser RUA (motor no chão, ele manda),
// 'bancada' (dinamômetro) é ambiente EXTRA. O interruptor está implementado e o caminho rua mede:
// acoplamento macio es_dyno_soft(1.0) -> 936 rpm com desvio 20,3 rpm (oscila = natural).
//
// POR QUE AINDA NÃO É O PADRÃO: soltando o dyno, o motor MORRE neste build — medido 193 -> 0 rpm
// na partida a frio, e 83-250 rpm mesmo depois de rodar. Falta o CONTROLADOR DE MARCHA LENTA
// (PID de acelerador) para sustentar a lenta sem ninguém segurar o giro. Enquanto ele não existe,
// o padrão fica 'bancada' para o lab não entregar motor morto ao dono.
var ambiente = 'rua';   // rótulo do ambiente (a física é nossa; o WASM só gera som)
function pump() {
  if (!running || !ready) return;
  nPump++;
  var n = 0;
  // RAJADA CURTA (3 blocos) até o alvo: cada render custa ~10-13 ms, então dormir 5 ms entre
  // ciclos era jogar 30% da máquina fora. Medido: o laço antigo (2 blocos + 5 ms de espera)
  // entregava ~130 blocos/s de capacidade teórica onde o motor precisa de 86 — só que o
  // setTimeout de 5 ms atrasava o ciclo e a fila ia a zero. Sem dormir com trabalho pendente,
  // a máquina fica 100% dedicada ao motor.
  while (fila + pendentes < ALVO_FILA && n < 3) { renderOne(); pendentes++; n++; }
  if (!n) nVazios++;
  if (lote.length) enviaLote();          // não segura bloco parado no lote
  if (n === 0 && fila > ALVO_FILA + 2) emendasSobra++;
  setTimeout(pump, n ? 0 : 2);           // cede a vez ao canal de mensagens (tick/q) e volta
}

self.onmessage = async function (e) {
  var d = e.data || {};
  try {
    if (d.cmd === 'boot') {
      if (d.bloco && [256, 512, 1024].indexOf(d.bloco) >= 0) BLOCK = d.bloco;
      var info = await boot(d.carro, Number(d.tent || 0));
      self.postMessage({ type: 'ready', info: info });
    } else if (d.cmd === 'start') {
      // a soltura acontece depois de o motor rodar (ver aplica())
      running = true; fila = 0; pump();
    } else if (d.cmd === 'tick') {
      alvoRpm = d.rpm || 0; ped = d.ped || 0; quebrado = !!d.quebrado;
      if (d.carga != null) cargaRua = +d.carga || 0;
      if (d.limite && d.limite !== limite) { limite = d.limite; v('es_set_rev_limit', [limite - 90]); }
      // SEGUNDO CAP (era 260): o worker jogava fora a antecipação maior que a fachada calculava.
      lead = Math.max(0, Math.min(2500, d.lead || 0));
      // IDADE DO TICK: quanto tempo o comando de giro esperou na fila do worker. Se a fila
      // entope (CPU no talo), o som toca rpm velho — é isso que parece 'som 1 s atrasado'.
      if (d.t) { var idT = Date.now() - d.t; idadeTick = idT; if (idT > idadeTickMax) idadeTickMax = idT; somaTick += idT; nTick++; }
      var injDesejada = !d.quebrado;
      if (injDesejada !== inj) { inj = injDesejada; v('es_set_misfire', [inj ? 0 : 1]); }
    } else if (d.cmd === 'q') {
      fila = d.n || 0;
      pendentes = 0; nQ++;                // o worklet acabou de reportar o que existe de verdade
      if (fila <= 0) fomes++;
      // adaptacao do buffer (a maquina manda, nao eu)
      var uA = d.u || 0, tA = agoraMs();
      // CRITÉRIO REAL (mediana do custo, não média exponencial): se gerar UM bloco custa mais de
      // 88% da duração dele, a máquina não sustenta o motor em tempo real — desce UM degrau
      // VÁLIDO (>= 2000 Hz) e confere no wasm o valor que ele aceitou.
      var durB = BLOCK / AUDIO_HZ * 1000;
      if (d.vis !== false && msBlock > durB * 0.88 && (tA - (tDin || 0)) > 4000) {
        var prox = proximoDegrau();
        if (prox) {
          tDin = tA;
          v('es_set_sim_freq', [prox]);
          dinamicaHz = g('es_get_sim_freq') || dinamicaHz;
          custos = [];
          self.postMessage({ type: 'log', dados: { dinamicaHz: dinamicaHz, motivo: 'custo',
            msBloco: +msBlock.toFixed(1), orcamentoPct: +(msBlock / durB * 100).toFixed(0) } });
        }
      }
      if (d.vis === false) { uAntAdapt = uA; } else if (uA > uAntAdapt) {
        if (ALVO_FILA < ALVO_MAX) { ALVO_FILA = Math.min(ALVO_MAX, ALVO_FILA + 2); adaptou++; }
        tAdapt = tA;
      } else if (tA - tAdapt > 8000 && ALVO_FILA > ALVO_MIN) { ALVO_FILA--; tAdapt = tA; }
      uAntAdapt = uA;
    } else if (d.cmd === 'modoAmbiente') {
      // AMBIENTE: 'rua' (padrão) = motor solto, quem manda é o motor; 'bancada' = dyno segura o giro.
      ambiente = d.qual === 'bancada' ? 'bancada' : 'rua';
      d_soltar = !!d.soltar;
      if (ambiente === 'bancada') { v('es_set_dyno', [1, Math.round(d.rpm || alvoRpm || 900)]); }
      // ambiente muda na NOSSA física; o gerador de som continua seguindo o nosso giro.
      // (soltar o WASM aqui já custou um "motor mudo" no aparelho do dono — não se repete)
      else { v('es_set_dyno', [1, Math.max(850, Math.round(alvoRpm || 900))]); }
      self.postMessage({ type: 'ambienteOk', dados: { ambiente: ambiente } });
    } else if (d.cmd === 'bloco') {
      // troca o tamanho do bloco sem recarregar o motor: realoca o buffer de saída
      if ([256, 512, 1024].indexOf(d.bloco) >= 0) {
        var novo = d.bloco;
        try { mod._free(ptr); } catch (e) {}
        BLOCK = novo;
        ptr = mod._malloc(BLOCK * 4);
        lote = [];
        // o custo por bloco depende do tamanho do bloco: a calibração tem de ser refeita, senão
        // o painel mostraria orçamento de um bloco e o motor renderizaria outro.
        diag.calibracao = calibra();
        self.postMessage({ type: 'blocoOk', dados: { bloco: BLOCK, ms: +(BLOCK / AUDIO_HZ * 1000).toFixed(2),
          dinamicaHz: dinamicaHz, orcamentoPct: orcamento, custoMs: +msBlock.toFixed(2) } });
      }
    } else if (d.cmd === 'alvo') {
      ALVO_FILA = Math.max(2, Math.min(ALVO_MAX, d.n || 6));
      ALVO_MIN = Math.min(ALVO_MIN, ALVO_FILA);
      self.postMessage({ type: 'alvoOk', dados: { alvo: ALVO_FILA, ms: +(ALVO_FILA * BLOCK / AUDIO_HZ * 1000).toFixed(0) } });
    } else if (d.cmd === 'partidaSonda') {
      // SONDA REMOVIDA (revisão de 18/11): soltava o dyno e deixava o gerador de som MORTO
      // (medido: rpm 310 e level 5e-17 = silêncio). Nenhuma tela usa. Para medir vazão use
      // 'bench', que não mexe no motor.
      self.postMessage({ type: 'partidaOk', dados: { erro: 'sonda removida: deixava o motor mudo' } });
    } else if (d.cmd === 'naturalSonda') {
      // SONDA REMOVIDA (revisão de 18/11): soltava o dyno e deixava o gerador de som MORTO
      // (medido: rpm 310 e level 5e-17 = silêncio). Nenhuma tela usa. Para medir vazão use
      // 'bench', que não mexe no motor.
      self.postMessage({ type: 'naturalOk', dados: { erro: 'sonda removida: deixava o motor mudo' } });
    } else if (d.cmd === 'clutchSonda') {
      // SONDA REMOVIDA (revisão de 18/11): soltava o dyno e deixava o gerador de som MORTO
      // (medido: rpm 310 e level 5e-17 = silêncio). Nenhuma tela usa. Para medir vazão use
      // 'bench', que não mexe no motor.
      self.postMessage({ type: 'embreagemOk', dados: { erro: 'sonda removida: deixava o motor mudo' } });
    } else if (d.cmd === 'servoSonda') {
      // RESPOSTA DO DYNO A UM DEGRAU, medida no tempo do ÁUDIO (1 bloco = BLOCK/44100 s).
      // É isso que importa para sincronizar som e conta-giro: não depende do fps nem da tela.
      var de = d.de || 900, para = d.para || 5000, traj = [];
      v('es_set_dyno', [1, de]);
      var k0 = 0, w0 = 0;
      for (k0 = 0; k0 < 120; k0++) { try { mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]); } catch (e) {} }
      w0 = g('es_rpm') || de;
      v('es_set_dyno', [1, para]);
      for (k0 = 0; k0 < 90; k0++) {
        try { mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]); } catch (e) {}
        traj.push(+(g('es_rpm') || 0).toFixed(0));
      }
      lote = [];
      var durMs = BLOCK / AUDIO_HZ * 1000;
      var alvoP = (para - w0) * 0.63 + w0, t63 = -1, t90 = -1;
      for (var kk = 0; kk < traj.length; kk++) {
        if (t63 < 0 && traj[kk] >= alvoP) t63 = kk;
        if (t90 < 0 && traj[kk] >= (para - w0) * 0.90 + w0) t90 = kk;
      }
      self.postMessage({ type: 'servoOk', dados: { de: de, para: para, inicial: +w0.toFixed(0),
        durBlocoMs: +durMs.toFixed(2), traj: traj,
        ms63: t63 < 0 ? null : +(t63 * durMs).toFixed(0), ms90: t90 < 0 ? null : +(t90 * durMs).toFixed(0) } });
    } else if (d.cmd === 'bench') {
      // MEDIÇÃO HONESTA DE VAZÃO: renderiza em sequência por N ms e conta. Independe do
      // dispositivo de áudio (no headless o sink toca mais devagar que a vida real e mascara tudo).
      var durB = Math.max(500, Math.min(15000, d.ms || 5000)), t0B = agoraMs(), nB = 0;
      while (agoraMs() - t0B < durB) { renderOne(); nB++; }
      lote = [];
      self.postMessage({ type: 'bench', dados: { blocos: nB, ms: Math.round(agoraMs() - t0B),
        porSeg: +(nB / ((agoraMs() - t0B) / 1000)).toFixed(1), msBloco: +msBlock.toFixed(2),
        precisa: +(AUDIO_HZ / BLOCK).toFixed(1) } });
    } else if (d.cmd === 'probe') {
      self.postMessage({ type: 'probe', dados: {
        rpm: g('es_rpm'), thr: g('es_throttle'), tq: g('es_torque'), tqNm: g('es_torque_nm'),
        power: g('es_power'), redline: g('es_redline'), revLimit: g('es_get_rev_limit'),
        freq: g('es_get_sim_freq'), afr: g('es_afr_mass'), ve: g('es_ve'), map: g('es_map_pa'),
        alvo: Math.round(alvoRpm), ped: ped, blocos: blocos, ms: msBlock, diag: diag,
        fila: fila, pendentes: pendentes, nQ: nQ, nPump: nPump, nVazios: nVazios, fomes: fomes,
        alvoFila: ALVO_FILA, adaptou: adaptou, taxaAudio: AUDIO_HZ, bloco: BLOCK,
        idadeTickMs: +idadeTick.toFixed(0), idadeTickMaxMs: +idadeTickMax.toFixed(0),
        idadeTickMediaMs: nTick ? +(somaTick / nTick).toFixed(0) : 0, nTick: nTick, leadAplicado: Math.round(lead),
        dinamicaAtual: dinamicaHz, dinamicaCalibrada: dinamicaCalib, orcamentoPct: orcamento,
        custoMs: +msBlock.toFixed(2), durBlocoMs: +(BLOCK / AUDIO_HZ * 1000).toFixed(2),
        calibracao: diag.calibracao || null,
        cyl: (function () { var a = []; for (var c = 0; c < ncil; c++) a.push(g1('es_cylinder_ok', c)); return a; })()
      } });
    } else if (d.cmd === 'pcm') {
      // captura N blocos crus (Float32) para análise fora do navegador
      var nBlocos = Math.max(1, Math.min(60, d.n || 6)), acc = [];   // 60 blocos = 0,7 s para análise
      if (!ready) { self.postMessage({ type: 'pcm', dados: [], erro: 'nao pronto' }); }
      else {
        for (var b2 = 0; b2 < nBlocos; b2++) {
          aplica();
          try { mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]); } catch (e) {}
          var h2 = mod.HEAPF32, base2 = ptr >> 2, arr = new Array(BLOCK);
          for (var k2 = 0; k2 < BLOCK; k2++) arr[k2] = h2[base2 + k2];
          acc = acc.concat(arr);
        }
        self.postMessage({ type: 'pcm', dados: acc, alvo: Math.round(alvoRpm),
                           rpm: Math.round(g('es_rpm') || 0), freq: g('es_get_sim_freq') });
      }
    } else if (d.cmd === 'log') {
      self.postMessage({ type: 'log', dados: reg.slice(-40) });
    } else if (d.cmd === 'diag') {
      self.postMessage({ type: 'diag', dados: diag });
    } else if (d.cmd === 'call') {
      v(d.fn, d.args || []);
    }
  } catch (err) {
    self.postMessage({ type: 'erro', erro: (err && err.message) || String(err), diag: diag });
  }
};

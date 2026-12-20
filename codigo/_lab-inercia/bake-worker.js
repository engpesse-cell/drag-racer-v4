// =====================================================================================
// BAKE WORKER — pré-renderização OFFLINE do engine_sim
// Roda o MESMO motor do jogo (mesmo .wasm, mesmo .data, mesmo .mr) e devolve PCM Float32
// de uma célula da grade giro × carga. Nada aqui é sintetizado: é o engine_sim calculando
// com tempo de sobra, em vez de ter que caber nos 11,6 ms de um bloco em tempo real.
// Comandos: {cmd:'boot', carro} · {cmd:'cella', rpm, thr, seg, din, aquece}
// Resposta: {type:'cella', i16: base64(Int16 PCM), rpmMedio, pico, rms, ms}
// =====================================================================================
importScripts('/engine_sim.js');

var CARS = {
  ferrari:      { mr: 'engines/atg-video-2/08_ferrari_f136_v8.mr', node: 'f136_v8', lim: 9000 },
  ferrari_seco: { mr: 'engines/lab/08_ferrari_f136_seco.mr',       node: 'f136_v8', lim: 9000 },
  ferrari_sport:{ mr: 'engines/lab/08_ferrari_f136_sport.mr',      node: 'f136_v8', lim: 9000 },
  ferrari_race: { mr: 'engines/lab/08_ferrari_f136_race.mr',       node: 'f136_v8', lim: 9000 },
  ferrari_esp:  { mr: 'engines/lab/08_ferrari_f136_esp.mr',        node: 'f136_v8', lim: 9000 }
};
var mod = null, ptr = 0, cfg = null, BLOCK = 512, TAXA = 44100, Bfreio = 60;

function temArquivo(p) { try { mod.FS.stat(p); return true; } catch (e) { return false; } }
function v(fn, a) { return mod.ccall(fn, 'number', (a || []).map(function () { return 'number'; }), a || []); }

async function boot(carro) {
  cfg = CARS[carro] || CARS.ferrari;
  mod = await createEngineSim({
    locateFile: function (f) { return /\.js$/.test(f) ? '/' + f : '/' + f; },
    print: function () {}, printErr: function () {}
  });
  if (mod && mod.then) mod = await mod;
  if (!mod || !mod.FS || !mod.ccall) throw new Error('modulo sem FS/ccall');
  try { mod.FS.chdir('/'); } catch (e) {}
  for (var i = 0; i < 80 && !temArquivo('/assets/engine_sim.mr'); i++) {
    await new Promise(function (r) { setTimeout(r, 100); });
  }
  var txt = await (await fetch('/' + cfg.mr + '?v=' + Date.now())).text();
  try { mod.FS.mkdirTree('/assets/' + cfg.mr.split('/').slice(0, -1).join('/')); } catch (e) {}
  mod.FS.writeFile('/assets/' + cfg.mr, txt);
  mod.FS.writeFile('/assets/web_main.mr',
    'import "engine_sim.mr"\nimport "themes/default.mr"\nimport "' + cfg.mr +
    '"\nuse_default_theme()\nset_engine(' + cfg.node + '())\n');
  var ok = mod.ccall('es_load', 'number', ['string', 'string'],
    ['/assets/' + cfg.mr, '/assets/web_main.mr']);
  if (!ok) throw new Error('es_load: ' + mod.ccall('es_error', 'string', [], []));
  v('es_ignition', [1]);
  v('es_set_soft_cut', [0]);
  v('es_set_rev_limit', [cfg.lim - 90]);
  v('es_set_misfire', [0]);
  ptr = mod._malloc(BLOCK * 4);
  // LIGA O MOTOR DE VERDADE. Medido: sem passar pelo motor de arranque, com o dinamômetro preso
  // no giro, o engine_sim fica SEM combustão (afr 0,00 · ar NEGATIVO · MAP 312 kPa a 1.200 rpm):
  // é um compressor sendo arrastado — e é a origem do som sem harmônico ("de brinquedo").
  // Com o arranque: afr 13,0, ar +21 scfm, motor se sustenta sozinho. Isso muda tudo.
  v('es_set_dyno', [0, 0]);
  v('es_set_brake', [0]);
  mod.ccall('es_set_throttle', 'number', ['number'], [0.06]);
  v('es_starter', [1]);
  for (var k = 0; k < 260; k++) render();      // ~3 s de arranque
  v('es_starter', [0]);
  for (var k2 = 0; k2 < 200; k2++) render();   // deixa pegar
  var rpmPe = v('es_rpm', []), afrPe = v('es_afr', []);
  return { ok: true, nome: cfg.node, mr: cfg.mr, lim: cfg.lim,
           rpmPegou: +rpmPe.toFixed(0), afrPegou: +afrPe.toFixed(2) };
}

function render() { mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]); }

// CÉLULA = (carga de freio, throttle) — o giro é o que o motor DER, não o que pedimos.
// Por que mudei: forçar o giro com o dinamômetro de velocidade matava a combustão (afr 0, ar
// negativo, som sem harmônico); e o freio de dinamômetro não converge de forma confiável em
// 2 ms de simulação carregada (medido: alvo 3.000 assentava em 1.191). Então varremos o FREIO
// em passos geométricos, gravamos o giro REAL de cada célula e o player interpola no giro medido.
function cella(rpmIgnorado, thr, seg, din, aquece, freio, dynoRpm, gear) {
  v('es_set_sim_freq', [din || 4500]);
  v('es_set_dyno', [0, 0]);
  v('es_set_rev_limit', [cfg.lim - 90]);
  v('es_set_soft_cut', [0]);
  mod.ccall('es_set_throttle', 'number', ['number'], [thr]);
  function assenta(t) { for (var q = 0; q < Math.round(TAXA * t / BLOCK); q++) render(); }
  function reparte() {
    v('es_set_brake', [0]);
    mod.ccall('es_set_throttle', 'number', ['number'], [0.10]);
    v('es_starter', [1]); assenta(0.5); v('es_starter', [0]); assenta(0.7);
    mod.ccall('es_set_throttle', 'number', ['number'], [thr]);
  }
  if (v('es_rpm', []) < 200) reparte();
  // MODO DINAMÔMETRO DE VELOCIDADE, MAS COM O MOTOR JÁ QUEIMANDO: o arranque estabelece a
  // combustão (afr ~13, ar positivo) e SÓ DEPOIS o dinamômetro assume o giro. O freio
  // es_set_brake não segura nada neste build (medido: 13.874 -> 13.944 rpm com freio 6 e 560),
  // e o dinamômetro ligado desde o início matava a queima — a ordem é o que resolve.
  if (dynoRpm) {
    // CAIXA + DINAMÔMETRO: o dinamômetro segura o EIXO, não o virabrequim. Com uma marcha
    // engatada, o motor gira = alvo × relação. É a única forma de segurar giro COM combustão
    // neste build (freio, inércia do tambor e limite de giro medidos como inertes).
    if (gear) v('es_set_gear', [gear]);
    v('es_set_dyno', [1, dynoRpm]);
    assenta(2.0);
  }
  var B = freio === undefined ? 40 : freio;
  v('es_set_brake', [Math.max(0, Math.min(1500, B))]);
  assenta(aquece === undefined ? 1.2 : aquece);       // assenta o regime com essa carga
  if (v('es_rpm', []) < 200) { B = 0; v('es_set_brake', [0]); reparte(); assenta(1.0); }
  Bfreio = B;                          // freio efetivamente usado nesta célula (vai no índice)
  var n = Math.round(TAXA * seg / BLOCK);
  var out = new Int16Array(n * BLOCK), H = mod.HEAPF32;
  var pico = 0, sq = 0, rpmS = 0, i, b, base, x, ax;
  for (b = 0; b < n; b++) {
    render();
    base = ptr >> 2;
    for (i = 0; i < BLOCK; i++) {
      x = H[base + i];
      if (x > 1) x = 1; if (x < -1) x = -1;
      ax = Math.abs(x); if (ax > pico) pico = ax; sq += x * x;
      out[b * BLOCK + i] = (x * 32767) | 0;
    }
    rpmS += v('es_rpm', []);
  }
  // base64 em pedaços (evita estourar o call stack do fromCharCode)
  var u8 = new Uint8Array(out.buffer), CH = 0x8000, partes = [];
  for (i = 0; i < u8.length; i += CH) {
    partes.push(String.fromCharCode.apply(null, u8.subarray(i, Math.min(i + CH, u8.length))));
  }
  return {
    i16: btoa(partes.join('')),
    amostras: out.length, taxa: TAXA,
    rpmMedio: +(rpmS / n).toFixed(1), thr: thr, din: din,
    afr: +v('es_afr', []).toFixed(2), ar: +v('es_air_scfm', []).toFixed(1),
    freio: +Bfreio.toFixed(1), torque: +v('es_torque_nm', []).toFixed(1),
    pico: +pico.toFixed(4), rms: +Math.sqrt(sq / out.length).toFixed(4)
  };
}

// ENSAIO: descobre o que o throttle faz de verdade — torque, MAP e nível de saída por throttle,
// com o giro preso no dinamômetro. Sem isso a "carga" da grade seria chute.
function ensaio(rpm, thr, din, seg) {
  v('es_set_sim_freq', [din || 4500]);
  v('es_set_dyno', [1, rpm]);
  mod.ccall('es_set_throttle', 'number', ['number'], [thr]);
  var nAq = Math.round(TAXA * 1.5 / BLOCK), a, b, i, base, x;
  for (a = 0; a < nAq; a++) render();
  var n = Math.round(TAXA * (seg || 1) / BLOCK), sq = 0, pico = 0;
  for (b = 0; b < n; b++) {
    render(); base = ptr >> 2;
    for (i = 0; i < BLOCK; i++) { x = mod.HEAPF32[base + i]; sq += x * x; if (Math.abs(x) > pico) pico = Math.abs(x); }
  }
  return {
    rpmAlvo: rpm, thrPedido: thr,
    thrLido: +v('es_throttle', []).toFixed(3),
    rpm: +v('es_rpm', []).toFixed(1),
    torqueNm: +v('es_torque_nm', []).toFixed(1),
    mapKPa: +(v('es_map_pa', []) / 1000).toFixed(1),
    arSCFM: +v('es_air_scfm', []).toFixed(1),
    afr: +v('es_afr', []).toFixed(2),
    rms: +Math.sqrt(sq / (n * BLOCK)).toFixed(4), pico: +pico.toFixed(3)
  };
}

// PARTIDA: liga o motor DE VERDADE (motor de arranque + ignição) e vê se ele se sustenta.
// Motivo: com o dinamômetro preso no giro, o motor do engine_sim ficou sem COMBUSTÃO (afr 0,
// ar em scfm NEGATIVO, MAP 312 kPa a 1.200 rpm) — ou seja, era um compressor sendo arrastado,
// não um motor queimando. É a origem do "som de brinquedo": sem queima não há harmônico.
function partida(thr) {
  v('es_set_sim_freq', [4500]);
  v('es_set_dyno', [0, 0]);            // solta o dinamômetro: quem manda é o motor
  v('es_set_brake', [0]);
  mod.ccall('es_set_throttle', 'number', ['number'], [thr === undefined ? 0.06 : thr]);
  var amostras = [], a;
  v('es_starter', [1]);
  for (a = 0; a < 200; a++) { render(); if (a % 25 === 0) amostras.push({ fase: 'arranque', t: +(a * BLOCK / TAXA).toFixed(2), rpm: +v('es_rpm', []).toFixed(0), afr: +v('es_afr', []).toFixed(2), ar: +v('es_air_scfm', []).toFixed(1), tq: +v('es_torque_nm', []).toFixed(0) }); }
  v('es_starter', [0]);
  for (a = 0; a < 900; a++) { render(); if (a % 100 === 0) amostras.push({ fase: 'rodando', t: +(a * BLOCK / TAXA).toFixed(2), rpm: +v('es_rpm', []).toFixed(0), afr: +v('es_afr', []).toFixed(2), ar: +v('es_air_scfm', []).toFixed(1), tq: +v('es_torque_nm', []).toFixed(0) }); }
  return { amostras: amostras, nome: cfg.node };
}

// PUXADA: freio fixo (ou zero) + throttle fixo => o motor sobe de giro; amostramos rpm × tempo.
function pull(thr, inercia, seg, freio) {
  v('es_set_sim_freq', [4500]);
  v('es_set_dyno', [0, 0]);
  v('es_set_rev_limit', [cfg.lim - 90]);
  v('es_set_soft_cut', [0]);
  v('es_set_drum_inertia', [inercia === undefined ? 5 : inercia]);
  v('es_set_brake', [freio === undefined ? 0 : freio]);
  mod.ccall('es_set_throttle', 'number', ['number'], [thr]);
  var am = [], a, n = Math.round(TAXA * (seg || 6) / BLOCK);
  for (a = 0; a < n; a++) {
    render();
    if (a % 20 === 0) am.push({ t: +(a * BLOCK / TAXA).toFixed(3), rpm: +v('es_rpm', []).toFixed(0),
                                afr: +v('es_afr', []).toFixed(2), ar: +v('es_air_scfm', []).toFixed(1) });
  }
  return { amostras: am, inercia: inercia, thr: thr, freio: freio };
}

// PUXADA COMPLETA: sobe o motor até perto do corte, depois grava a varredura com o throttle
// pedido. Devolve PCM Int16 + giro por bloco, para o Python fatiar por giro.
// Por que varredura e não giro preso: neste build nem o freio (es_set_brake) nem o dinamômetro de
// velocidade seguram o giro com o motor queimando (medido: alvo 3.000 assentou em 9.247), e o
// dinamômetro de velocidade MATA a combustão se ligado antes do arranque. A varredura contorna
// os dois problemas e é como banco de som de motor é levantado na vida real: puxada de dinamômetro.
function puxada(o) {
  var thr = o.thr, seg = o.seg || 8, inercia = o.inercia === undefined ? 40 : o.inercia;
  var freio = o.freio === undefined ? 0 : o.freio;
  v('es_set_sim_freq', [o.din || 4500]);
  v('es_set_dyno', [0, 0]);
  v('es_set_rev_limit', [cfg.lim - 90]);
  v('es_set_soft_cut', [0]);
  v('es_set_drum_inertia', [inercia]);
  v('es_set_brake', [freio]);
  function assenta(t) { for (var q = 0; q < Math.round(TAXA * t / BLOCK); q++) render(); }
  if (v('es_rpm', []) < 200) {
    mod.ccall('es_set_throttle', 'number', ['number'], [0.10]);
    v('es_starter', [1]); assenta(0.5); v('es_starter', [0]); assenta(0.7);
  }
  // ZERA PARA A LENTA antes de varrer: sem isso a coluna de carga alta começava já em 9.189 rpm
  // e só cobria 9.200-14.500 (medido: 0 células úteis). Com tambor leve + throttle baixo o giro
  // cai rápido, e aí a varredura cobre a faixa toda.
  if (o.zera) {
    v('es_set_drum_inertia', [0.3]);
    mod.ccall('es_set_throttle', 'number', ['number'], [0.04]);
    for (var z = 0; z < Math.round(TAXA * 6 / BLOCK); z++) {
      render();
      if (v('es_rpm', []) < 1400) break;
    }
    v('es_set_drum_inertia', [inercia]);
  }
  // (opcional) sobe até ~92% do corte para a varredura começar de cima
  if (o.sobe > 0) {
    mod.ccall('es_set_throttle', 'number', ['number'], [1.0]);
    for (var s = 0; s < Math.round(TAXA * o.sobe / BLOCK); s++) {
      render();
      if (v('es_rpm', []) > cfg.lim * 0.92) break;
    }
  }
  // grava a varredura
  mod.ccall('es_set_throttle', 'number', ['number'], [thr]);
  var n = Math.round(TAXA * seg / BLOCK), out = new Int16Array(n * BLOCK), rpms = new Float32Array(n);
  var H = mod.HEAPF32, b, i, base, x;
  for (b = 0; b < n; b++) {
    render(); base = ptr >> 2;
    for (i = 0; i < BLOCK; i++) { x = H[base + i]; if (x > 1) x = 1; if (x < -1) x = -1; out[b * BLOCK + i] = (x * 32767) | 0; }
    rpms[b] = v('es_rpm', []);
  }
  var u8 = new Uint8Array(out.buffer), CH = 0x8000, partes = [];
  for (i = 0; i < u8.length; i += CH) partes.push(String.fromCharCode.apply(null, u8.subarray(i, Math.min(i + CH, u8.length))));
  return { i16: btoa(partes.join('')), amostras: out.length, taxa: TAXA, bloco: BLOCK,
           rpms: Array.prototype.slice.call(rpms), thr: thr, inercia: inercia, freio: freio,
           blocoMs: +(BLOCK / TAXA * 1000).toFixed(2), afr: +v('es_afr', []).toFixed(2),
           ar: +v('es_air_scfm', []).toFixed(1) };
}

// CÉLULA EM REGIME (giro preso pelo FREIO, com combustão).
// Medições que levaram até aqui: o freio tem escala grande e estreita (medido: 1.000 N·m para um
// motor de 450 N·m em 3 s = 14.052 -> 0 rpm; 140 N·m quase não muda nada). O controlador é
// multiplicativo — sobe quando o giro está acima, alivia quando está abaixo — porque passo
// proporcional e bisseção já falharam (oscilação e zona de motor morto).
function cellaFixa(o) {
  var rpm = o.rpm, thr = o.thr, seg = o.seg || 1.6;
  v('es_set_sim_freq', [o.din || 4500]);
  v('es_set_dyno', [0, 0]);
  v('es_set_rev_limit', [Math.min(cfg.lim - 90, Math.round(rpm * 1.2))]);
  v('es_set_soft_cut', [1]);
  function assenta(t) { for (var q = 0; q < Math.round(TAXA * t / BLOCK); q++) render(); }
  function reparte() {
    v('es_set_brake', [0]);
    mod.ccall('es_set_throttle', 'number', ['number'], [0.10]);
    v('es_starter', [1]); assenta(0.5); v('es_starter', [0]); assenta(0.7);
    mod.ccall('es_set_throttle', 'number', ['number'], [thr]);
  }
  if (v('es_rpm', []) < 250) reparte();
  mod.ccall('es_set_throttle', 'number', ['number'], [thr]);
  var B = o.freio0 > 0 ? o.freio0 : 60, i, r = 0, mortes = 0;
  // 6 iterações e 0,5 s de assentamento: o freio de partida já vem do MAPA invertido, então
  // normalmente 1 ou 2 correções bastam. (Antes: 18 x 0,6 s por célula nesta máquina carregada
  // dava ~150 s por célula e o banco inteiro levaria horas.)
  for (i = 0; i < 6; i++) {
    v('es_set_brake', [Math.max(0, Math.min(950, B))]);
    assenta(0.5);
    r = v('es_rpm', []);
    if (r < 250) { if (++mortes > 2) break; B *= 0.45; reparte(); continue; }
    var razao = r / rpm;
    if (Math.abs(razao - 1) < 0.02) break;
    B *= Math.max(0.6, Math.min(1.6, Math.pow(razao, 1.2)));
  }
  v('es_set_rev_limit', [cfg.lim - 90]); v('es_set_soft_cut', [0]);
  assenta(0.35);
  var n = Math.round(TAXA * seg / BLOCK), out = new Int16Array(n * BLOCK), H = mod.HEAPF32;
  var b, k, base, x, sq = 0, pico = 0, rpmS = 0;
  for (b = 0; b < n; b++) {
    render(); base = ptr >> 2;
    for (k = 0; k < BLOCK; k++) { x = H[base + k]; if (x > 1) x = 1; if (x < -1) x = -1; out[b * BLOCK + k] = (x * 32767) | 0; sq += x * x; if (Math.abs(x) > pico) pico = Math.abs(x); }
    rpmS += v('es_rpm', []);
  }
  var u8 = new Uint8Array(out.buffer), CH = 0x8000, partes = [];
  for (k = 0; k < u8.length; k += CH) partes.push(String.fromCharCode.apply(null, u8.subarray(k, Math.min(k + CH, u8.length))));
  return { i16: btoa(partes.join('')), amostras: out.length, taxa: TAXA,
           rpmAlvo: rpm, rpmMedio: +(rpmS / n).toFixed(1), thr: thr, freio: +B.toFixed(1),
           afr: +v('es_afr', []).toFixed(2), ar: +v('es_air_scfm', []).toFixed(1),
           pico: +pico.toFixed(3), rms: +Math.sqrt(sq / out.length).toFixed(4) };
}

self.onmessage = async function (e) {
  var d = e.data || {};
  try {
    if (d.cmd === 'boot') {
      var r = await boot(d.carro);
      self.postMessage({ type: 'pronto', info: r });
    } else if (d.cmd === 'call') {
      var rr = mod.ccall(d.fn, 'number', (d.args || []).map(function () { return 'number'; }), d.args || []);
      self.postMessage({ type: 'call', valor: rr, id: d.id });
    } else if (d.cmd === 'puxada') {
      var rp = puxada(d);
      self.postMessage({ type: 'puxada', dados: rp, id: d.id });
    } else if (d.cmd === 'pull') {
      // PUXADA (dyno pull): acelera o motor de forma controlada e amostra rpm ao longo do tempo.
      // É assim que banco de som de motor é levantado de verdade — e não precisa segurar giro.
      var res = pull(d.thr, d.inercia, d.seg, d.freio);
      self.postMessage({ type: 'pull', dados: res, id: d.id });
    } else if (d.cmd === 'partida') {
      self.postMessage({ type: 'partida', dados: partida(d.thr), id: d.id });
    } else if (d.cmd === 'ensaio') {
      self.postMessage({ type: 'ensaio', dados: ensaio(d.rpm, d.thr, d.din, d.seg), id: d.id });
    } else if (d.cmd === 'mapa') {
      // MAPA FREIO -> GIRO nesta carga: mede o regime em alguns freios e devolve a curva.
      // Evita controlador (que oscilava): depois é só INVERTER a curva por interpolação.
      var mp = [];
      v('es_set_dyno', [0, 0]);
      v('es_set_brake', [0]);
      mod.ccall('es_set_throttle', 'number', ['number'], [d.thr]);
      function ass(t) { for (var q = 0; q < Math.round(TAXA * t / BLOCK); q++) render(); }
      if (v('es_rpm', []) < 250) {
        mod.ccall('es_set_throttle', 'number', ['number'], [0.10]);
        v('es_starter', [1]); ass(0.5); v('es_starter', [0]); ass(0.7);
        mod.ccall('es_set_throttle', 'number', ['number'], [d.thr]);
      }
      for (var bi = 0; bi < d.freios.length; bi++) {
        // SE MORREU no ponto anterior, re-parte antes de medir o próximo (medido: no primeiro
        // freio alto o motor apagava e todos os pontos seguintes vinham 0 rpm)
        if (v('es_rpm', []) < 250) {
          v('es_set_brake', [0]);
          mod.ccall('es_set_throttle', 'number', ['number'], [0.10]);
          v('es_starter', [1]); ass(0.5); v('es_starter', [0]); ass(0.7);
          mod.ccall('es_set_throttle', 'number', ['number'], [d.thr]);
        }
        v('es_set_brake', [d.freios[bi]]);
        ass(1.4);
        mp.push({ freio: d.freios[bi], rpm: +v('es_rpm', []).toFixed(0), afr: +v('es_afr', []).toFixed(2) });
      }
      self.postMessage({ type: 'mapa', dados: { thr: d.thr, pontos: mp }, id: d.id });
      return;
    } else if (d.cmd === 'fixa') {
      self.postMessage({ type: 'fixa', dados: cellaFixa(d), id: d.id });
    } else if (d.cmd === 'cella') {
      var t0 = Date.now();
      var r2 = cella(d.rpm, d.thr, d.seg, d.din, d.aquece, d.freio, d.dyno, d.gear);
      r2.ms = Date.now() - t0;
      r2.id = d.id;
      self.postMessage({ type: 'cella', dados: r2 });
    }
  } catch (err) {
    self.postMessage({ type: 'erro', erro: String(err && err.message || err), id: d.id });
  }
};

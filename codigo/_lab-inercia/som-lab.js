// som-lab.js — PAINEL DE SOM DO LABORATÓRIO (17/11/2026)
//
// Pedido do dono: "o som é a alma do jogo (motor, turbina, escape, pneu), e a configuração de som
// tem que ser 1000% editável — se o jogador tiver um super som ou estiver num estúdio, ele configura".
//
// O que este módulo faz, e o que ele NÃO faz:
//  - MEDE a máquina do jogador (núcleos, memória, taxa e latência do dispositivo de áudio) e MEDE a
//    vazão real do motor de áudio (banco do worker, sem placa de som) para escolher a configuração.
//  - Deixa TUDO editável ao vivo: buffer/latência, tamanho de bloco, taxa da dinâmica, ganho,
//    limiter, filtro de reprodução (corte + shelf), drive, presença e o "lift" de marcha lenta.
//  - Salva o perfil do jogador (localStorage) e restaura ao abrir.
//  - NÃO inventa som: a fonte é o engine_sim. Turbo e pneu NÃO têm fonte no motor atual — aparecem
//    como "sem fonte" em vez de um slider que finge existir (regra dura do dono: nada sintético).

(function () {
  var CHAVE = 'labSom.v1';
  var estado = null, auto = null, medindo = false, aparelho = null;

  var PADRAO = {
    perfil: 'notebook',        // perfil de APARELHO da cadeia do /_lab/ (hpf/lpf/dip)
    bloco: 512,                // 256 | 512 | 1024  (define o piso de latência)
    alvo: 6,                   // blocos de antecedência
    dinamica: 4500,            // Hz da dinâmica do engine_sim
    ganhoDb: 0,
    limite: false,             // a cadeia do /_lab/ já tem compressor + limitador + teto
    thr: 0.90,
    cut: 0,                    // Hz do low shelf (0 = desligado)
    shelf: 0,                  // dB
    drive: 0,                  // saturação (0 = desligado; em estúdio fica 0)
    present: 0,                // dB em 2,3 kHz
    lift: false,               // no /_lab/ não existe lift; era dele que vinha o som 'montado'
    atrasoVisual: 0,           // ms de atraso no QUE A TELA MOSTRA (para casar com o som)
    espacial: false,           // binaural (só liga se o teste provar estéreo real)
    azimute: 0,                // graus: 0 = na frente, +90 = direita
    distancia: 1.0             // metros
  };

  // presets: estúdio = REFERÊNCIA PLANA (sem limiter, sem lift, sem filtro), resto = o que o
  // falante do aparelho pede. Estes números são os mesmos já medidos no lab.
  // PRESETS = perfis de APARELHO do /_lab/ (hpf / lpf / dip em 3 kHz). O timbre agora é
  // formado pela CADEIA (EQ + perfil + compressor + limitador + teto), não por filtro no worklet.
  var PRESETS = {
    estudio:  { perfil: 'estudio',  cut: 0, shelf: 0, drive: 0, present: 0, lift: false, limite: false, ganhoDb: 0 },
    fone:     { perfil: 'fone',     cut: 0, shelf: 0, drive: 0, present: 0, lift: false, limite: false, ganhoDb: 0 },
    notebook: { perfil: 'notebook', cut: 0, shelf: 0, drive: 0, present: 0, lift: false, limite: false, ganhoDb: 0 },
    celular:  { perfil: 'celular',  cut: 0, shelf: 0, drive: 0, present: 0, lift: false, limite: false, ganhoDb: 0 }
  };

  function el(tag, attrs, txt) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
    if (txt != null) e.textContent = txt;
    return e;
  }
  function q(id) { return document.getElementById(id); }

  function carrega() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch (e) {}
    estado = Object.assign({}, PADRAO, s || {});
    return estado;
  }
  function salva() {
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (e) {}
  }

  function aplicaTudo() {
    if (!window.MotorLab) return;
    // o worklet fica em 'cru' (bypass): a cor vem da cadeia, igual ao /_lab/
    MotorLab.setModoAudio('cru');
    if (MotorLab.perfil) MotorLab.perfil(estado.perfil);
    if (MotorLab.ganhoMestre) MotorLab.ganhoMestre(estado.ganhoDb || 0);
    MotorLab.sintonia({
      ganhoDb: estado.ganhoDb, limite: estado.limite, thr: estado.thr,
      cut: estado.cut, shelf: estado.shelf, drive: estado.drive,
      present: estado.present, lift: estado.lift
    });
    if (MotorLab.setAlvo) MotorLab.setAlvo(estado.alvo);
    if (MotorLab.setFreq) MotorLab.setFreq(estado.dinamica);
    if (MotorLab.setBloco) MotorLab.setBloco(estado.bloco);
    if (MotorLab.espacial) MotorLab.espacial(estado.espacial, estado.azimute, estado.distancia);
    if (window.__lab && window.__lab.setAtrasoVisual) window.__lab.setAtrasoVisual(estado.atrasoVisual || 0);
    salva();
    pinta();
  }

  function usaPreset(nome) {
    estado.perfil = nome;
    var p = PRESETS[nome];
    if (p) for (var k in p) if (Object.prototype.hasOwnProperty.call(p, k)) estado[k] = p[k];
    aplicaTudo();
  }

  // ---------------- AUTO: mede e decide ----------------
  // Critério MEDIDO: vazão do motor de áudio (blocos/s) contra o que a taxa de 44,1 kHz exige.
  // Folga ≥ 2x  -> bloco 256 (23 ms de latência), dinâmica 4500 Hz
  // Folga ≥ 1,5x -> bloco 512 (70 ms), dinâmica 4500
  // senão        -> baixa a dinâmica (custa menos CPU, muda pouco o som) e aumenta o buffer
  async function medeAuto() {
    if (medindo || !window.MotorLab) return null;
    medindo = true;
    var saida = { passos: [] };
    try {
      // 1) APARELHO DO JOGADOR (o que ele realmente usa: taxa, latência, canais, worklet)
      aparelho = await MotorLab.sondaAparelho();
      saida.aparelho = aparelho;
      saida.passos.push('aparelho: ' + aparelho.classe + ' · ' + (aparelho.audio ? aparelho.audio.taxa + ' Hz' : 'sem áudio'));
      // o espacial só liga se o teste provou estéreo de verdade neste aparelho
      var est = aparelho.estereo || {};
      estado.espacial = !!(est.real);
      saida.passos.push('estéreo real: ' + (est.real ? 'SIM (separação ' + est.separacaoDb + ' dB)' : 'NÃO — sem espacial'));
      var mq = MotorLab.maquina();
      saida.maquina = mq;
      var precisa = 44100 / (estado.bloco || 512);
      var b4500 = await MotorLab.banco(2200);
      if (!b4500) { medindo = false; return null; }
      saida.passos.push('dinâmica 4500 Hz: ' + b4500.porSeg + ' blocos/s (precisa ' + precisa.toFixed(1) + ')');
      saida.vazao = b4500.porSeg;
      saida.precisa = precisa;
      var folga = b4500.porSeg / precisa;
      saida.folga = +folga.toFixed(2);

      var escolha;
      if (folga >= 2.0) escolha = { bloco: 256, alvo: 4, dinamica: 4500 };
      else if (folga >= 1.5) escolha = { bloco: 512, alvo: 6, dinamica: 4500 };
      else {
        await MotorLab.setFreq(2000);
        var b2000 = await MotorLab.banco(1800);
        saida.passos.push('dinâmica 2000 Hz: ' + (b2000 ? b2000.porSeg : '?') + ' blocos/s');
        if (b2000 && b2000.porSeg / precisa >= 1.5) escolha = { bloco: 512, alvo: 8, dinamica: 2000 };
        else escolha = { bloco: 512, alvo: 12, dinamica: 1200 };
      }
      saida.escolha = escolha;
      estado.bloco = escolha.bloco; estado.alvo = escolha.alvo; estado.dinamica = escolha.dinamica;
      estado.perfil = estado.perfil === 'auto' ? 'estudio' : estado.perfil;
      // o visual pode ser atrasado para casar com o som (o som não pode chegar antes)
      if (estado.atrasoVisual == null && aparelho && aparelho.audio) {
        estado.atrasoVisual = Math.round((aparelho.audio.saidaLatenciaMs || 0) + escolha.alvo * escolha.bloco / 44100 * 1000);
      }
      aplicaTudo();
      saida.latenciaAlvoMs = Math.round(escolha.alvo * (escolha.bloco / 44100 * 1000));
    } catch (e) { saida.erro = String(e); }
    medindo = false;
    auto = saida;
    pinta();
    return saida;
  }

  // ---------------- desenho do painel ----------------
  var linhas = {};
  function campo(id, rotulo, controle) {
    var l = el('div', { class: 'sp-l' });
    l.appendChild(el('span', null, rotulo));
    l.appendChild(controle);
    return l;
  }
  function numero(id, min, max, passo, aoMudar) {
    var i = el('input', { type: 'number', id: id, min: min, max: max, step: passo, class: 'sp-n' });
    i.addEventListener('change', function () { aoMudar(parseFloat(i.value)); });
    return i;
  }
  function selecao(id, opcoes, aoMudar) {
    var s = el('select', { id: id, class: 'sp-s' });
    opcoes.forEach(function (o) { var op = el('option', { value: o[0] }, o[1]); s.appendChild(op); });
    s.addEventListener('change', function () { aoMudar(s.value); });
    return s;
  }
  function caixa(id, aoMudar) {
    var c = el('input', { type: 'checkbox', id: id });
    c.addEventListener('change', function () { aoMudar(c.checked); });
    return c;
  }

  function monta() {
    var alvoP = q('som-painel');
    if (!alvoP) return;
    carrega();
    alvoP.innerHTML = '';

    var h = el('div', { class: 'sp-t' }, 'SOM — editável e medido');
    alvoP.appendChild(h);

    var bAuto = el('button', { type: 'button', class: 'sp-b', id: 'sp-auto' }, 'AUTO: detectar o aparelho e ajustar');
    bAuto.addEventListener('click', function () { medeAuto(); });
    alvoP.appendChild(bAuto);

    alvoP.appendChild(el('div', { class: 'sp-t2' }, 'aparelho detectado'));
    alvoP.appendChild(el('div', { class: 'sp-leit', id: 'sp-aparelho' }, 'clique em AUTO para medir este aparelho'));

    alvoP.appendChild(campo('perfil', 'perfil',
      selecao('sp-perfil', [['notebook', 'notebook (110–4500 Hz)'], ['fone', 'fone / caixa boa (45–9000)'],
        ['celular', 'celular (300–4000)'], ['estudio', 'estúdio / plano (20–20000)']],
        function (v) { usaPreset(v); })));

    alvoP.appendChild(campo('bloco', 'bloco (amostras)',
      selecao('sp-bloco', [['256', '256 — 5,8 ms'], ['512', '512 — 11,6 ms'], ['1024', '1024 — 23,2 ms']],
        function (v) { estado.bloco = parseInt(v, 10); aplicaTudo(); })));
    alvoP.appendChild(campo('alvo', 'buffer (blocos)',
      numero('sp-alvo', 2, 20, 1, function (v) { estado.alvo = v; aplicaTudo(); })));
    alvoP.appendChild(campo('dinamica', 'dinâmica (Hz)',
      selecao('sp-din', [['4500', '4500 — padrão'], ['3000', '3000'], ['2000', '2000'], ['1200', '1200']],
        function (v) { estado.dinamica = parseInt(v, 10); aplicaTudo(); })));

    alvoP.appendChild(el('div', { class: 'sp-t2' }, 'tonalidade'));
    alvoP.appendChild(campo('ganho', 'ganho mestre (dB)',
      numero('sp-ganho', -24, 12, 0.5, function (v) { estado.ganhoDb = v; aplicaTudo(); })));
    alvoP.appendChild(campo('limite', 'limiter',
      caixa('sp-lim', function (v) { estado.limite = v; aplicaTudo(); })));
    alvoP.appendChild(campo('thr', 'limiter em',
      numero('sp-thr', 0.5, 0.99, 0.01, function (v) { estado.thr = v; aplicaTudo(); })));
    alvoP.appendChild(campo('cut', 'corte grave (Hz)',
      numero('sp-cut', 0, 400, 10, function (v) { estado.cut = v; estado.perfil = 'custom'; aplicaTudo(); })));
    alvoP.appendChild(campo('shelf', 'shelf (dB)',
      numero('sp-shelf', -24, 6, 1, function (v) { estado.shelf = v; estado.perfil = 'custom'; aplicaTudo(); })));
    alvoP.appendChild(campo('drive', 'drive',
      numero('sp-drive', 0, 1, 0.05, function (v) { estado.drive = v; estado.perfil = 'custom'; aplicaTudo(); })));
    alvoP.appendChild(campo('present', 'presença 2,3 kHz (dB)',
      numero('sp-pres', 0, 12, 0.5, function (v) { estado.present = v; estado.perfil = 'custom'; aplicaTudo(); })));
    alvoP.appendChild(campo('lift', 'lift de lenta',
      caixa('sp-lift', function (v) { estado.lift = v; estado.perfil = 'custom'; aplicaTudo(); })));

    alvoP.appendChild(el('div', { class: 'sp-t2' }, 'sincronia tela x som'));
    alvoP.appendChild(campo('atraso', 'atrasar o visual (ms)',
      numero('sp-atraso', 0, 2000, 10, function (v) { estado.atrasoVisual = v; aplicaTudo(); })));
    var bMed = el('button', { type: 'button', class: 'sp-b2', id: 'sp-medido' }, 'usar a latência medida neste aparelho');
    bMed.addEventListener('click', function () {
      var m = MotorLab.maquina ? MotorLab.maquina() : null;
      var e = MotorLab.estado();
      estado.atrasoVisual = Math.round(((m && m.audio && m.audio.saidaLatenciaMs) || 0) + (e.latenciaMs || 0));
      aplicaTudo();
    });
    alvoP.appendChild(bMed);

    alvoP.appendChild(el('div', { class: 'sp-t2' }, 'espacial (binaural medido, não HRTF de terceiro)'));
    alvoP.appendChild(campo('esp', 'espacial ligado',
      caixa('sp-esp', function (v) { estado.espacial = v; aplicaTudo(); })));
    alvoP.appendChild(campo('az', 'azimute (°) — 0 frente, +90 direita',
      numero('sp-az', -180, 180, 5, function (v) { estado.azimute = v; aplicaTudo(); })));
    alvoP.appendChild(campo('dist', 'distância (m)',
      numero('sp-dist', 0.5, 20, 0.5, function (v) { estado.distancia = v; aplicaTudo(); })));

    var leitura = el('div', { class: 'sp-leit', id: 'sp-leit' }, '—');
    alvoP.appendChild(leitura);

    var fontes = el('div', { class: 'sp-fontes', id: 'sp-fontes' });
    alvoP.appendChild(fontes);

    pinta();
    // restaura o perfil salvo do jogador
    if (estado.perfil && estado.perfil !== 'auto') aplicaTudo();
  }

  function pinta() {
    function v(id, val) { var e = q(id); if (!e) return; if (e.type === 'checkbox') e.checked = !!val; else e.value = val; }
    v('sp-perfil', estado.perfil); v('sp-bloco', estado.bloco); v('sp-alvo', estado.alvo);
    v('sp-din', estado.dinamica); v('sp-ganho', estado.ganhoDb); v('sp-lim', estado.limite);
    v('sp-thr', estado.thr); v('sp-cut', estado.cut); v('sp-shelf', estado.shelf);
    v('sp-drive', estado.drive); v('sp-pres', estado.present); v('sp-lift', estado.lift);
    v('sp-esp', estado.espacial); v('sp-az', estado.azimute); v('sp-dist', estado.distancia); v('sp-atraso', estado.atrasoVisual || 0);
    var A = q('sp-aparelho');
    if (A) {
      if (!aparelho) A.textContent = 'clique em AUTO para medir este aparelho';
      else {
        var a = aparelho, au = a.audio || {}, es = a.estereo || {};
        A.textContent = a.classe + ' · ' + a.plataforma + ' · ' + (a.nucleos || '?') + ' núcleos · ' +
          (au.taxa || '?') + ' Hz · latência ' + (au.baseLatenciaMs || '?') + '+' + (au.saidaLatenciaMs || '?') + ' ms' +
          ' · canais informados ' + (au.canais || '0 (WebKit esconde)') +
          ' · estéreo real ' + (es.real ? 'SIM (' + (es.separacaoDb > 60 ? 'silêncio total no outro canal' : es.separacaoDb + ' dB') + ')' : (es.erro ? 'erro: ' + es.erro : 'NÃO')) +
          ' · worklet ' + (a.worklet ? 'ok' : 'AUSENTE');
      }
    }

    var L = q('sp-leit');
    if (L) {
      var e = (window.MotorLab && MotorLab.estado) ? MotorLab.estado() : null;
      var mq = (window.MotorLab && MotorLab.maquina) ? MotorLab.maquina() : null;
      var t = [];
      if (auto && auto.vazao) t.push('AUTO: ' + auto.vazao + ' blocos/s contra ' + auto.precisa.toFixed(1) +
        ' necessários (folga ' + auto.folga + '×) → bloco ' + auto.escolha.bloco + ', buffer ' + auto.escolha.alvo +
        ' = ' + auto.latenciaAlvoMs + ' ms');
      if (e) t.push('agora: fila ' + e.queued + ' · ' + e.latenciaMs + ' ms · fomes ' + (e.underruns || 0) +
        ' · bloco ' + e.blocoMotor + (e.dinamicaAutomatica ? ' · dinâmica baixou p/ ' + e.dinamicaAutomatica + ' Hz (fomes)' : ''));
      if (mq && mq.audio) t.push('aparelho: ' + (mq.nucleos || '?') + ' núcleos · saída ' + mq.audio.taxa +
        ' Hz · latência base ' + mq.audio.baseLatenciaMs + ' ms + saída ' + mq.audio.saidaLatenciaMs + ' ms · ' +
        (mq.audio.canais || '?') + ' canais');
      L.textContent = t.join(' | ') || '—';
      L.className = 'sp-leit' + ((e && (e.underruns || 0) > 20) ? ' alerta' : '');
    }

    var F = q('sp-fontes');
    if (F && !F.childElementCount) {
      // honestidade sobre as fontes: o que existe e o que NÃO existe hoje no motor de áudio
      var lista = [
        ['motor (combustão)', 'engine_sim — ativo (Ferrari F136 V8, 8 cilindros)', 'ok'],
        ['escape', 'dentro do engine_sim: tubo, IR e volume no .mr', 'ok'],
        ['admissão', 'existe no engine_sim, ainda não exposto como barra própria', 'parcial'],
        ['turbina / turbo', 'SEM fonte no motor atual: precisa de fonte real antes de ter barra', 'vazio'],
        ['pneu', 'SEM fonte no motor atual: precisa de fonte real antes de ter barra', 'vazio']
      ];
      var tit = el('div', { class: 'sp-t2' }, 'fontes de som (o que existe de verdade)');
      F.appendChild(tit);
      lista.forEach(function (it) {
        var d = el('div', { class: 'sp-f ' + it[2] });
        d.appendChild(el('b', null, it[0]));
        d.appendChild(el('span', null, it[1]));
        F.appendChild(d);
      });
    }
  }

  window.SomLab = {
    monta: monta, auto: medeAuto, estado: function () { return estado; },
    aplica: aplicaTudo, usaPreset: usaPreset, presets: PRESETS, maquina: function () { return window.MotorLab ? MotorLab.maquina() : null; },
    leitura: pinta
  };
})();

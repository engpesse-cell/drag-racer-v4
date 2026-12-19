/* ============================================================ PAINEL ES
   Tela de dinamômetro do Engine Simulator (o print da comunidade) DENTRO do
   jogo. Cada número sai do motor real que está rodando no wasm:

     rpm / torque / potência ...... es_rpm, es_torque_nm, es_power_kw
     velocidade ................... es_speed
     acelerador ................... es_throttle (pedal do jogador)
     pressão do coletor ........... es_map_pa (plenum de admissão)
     ar admitido .................. es_air_scfm (vazão molar -> SCFM)
     eficiência volumétrica ....... es_ve
     AFR / O2 do escape ........... es_afr_mass, es_exhaust_o2
     vazão do escape .............. es_exhaust_now
     ângulo do virabrequim ........ es_cycle_angle (pistões do desenho)
     combustível .................. es_fuel_burned, es_fuel_moles
     ignição / corte .............. es_cylinder_ok, es_get_misfire
     áudio ........................ PCM real do sintetizador (RMS/pico/HF/LF)

   O desenho dos relógios copia gauge.cpp: varredura de 1.2pi a -0.2pi,
   tick menor 5px / maior 10px, agulha #EF4545 com mola ks=1000 kd=50.
*/
(function () {
  'use strict';

  var PI = Math.PI;
  var C = {
    bg: '#0E1012', fg: '#FFFFFF', hl1: '#EF4545', pink: '#F394BE',
    red: '#EE4445', orange: '#F4802A', yellow: '#FDBD2E',
    blue: '#77CEE0', green: '#BDD869'
  };
  var DPR = Math.min(2, window.devicePixelRatio || 1);

  // ------------------------------------------------------------------ estado
  var D = {
    rpm: 0, veh: 0, torque: 0, power: 0, redline: 6700,
    map: 101325, mapT: 25, scfm: 0, ve: 0, afr: 14.7, o2: 0,
    exMol: 0, fuelKg: 0, fuelMoles: 0, timing: 0, cam: 0, misfire: 0,
    angle: 0, freq: 10000, cyls: 8, fuelMw: 0.1,
    ign: 1, starter: 0, dyno: 0, hold: 0
  };
  var AUD = { rms: 0, peak: 0, hf: 0, lf: 0, ok: false };
  var PERF = { fps: 0, ms: 0, queue: 0 };
  var PICK = { cars: [], onPick: null, cur: '' };
  var VIS = { on: false, msg: '' };

  // buffers dos gráficos (amostras reais)
  var NEX = 260;
  var B = {
    ex: new Float32Array(NEX), exI: 0,
    map: new Float32Array(NEX), mapI: 0,
    wave: new Float32Array(NEX), waveI: 0,
    curve: []                                   // {rpm, tq, hp} da puxada
  };

  function clamp(v, a, b) { v = +v; if (!isFinite(v)) v = a; return v < a ? a : (v > b ? b : v); }
  function num(v, d) { return (isFinite(v) ? v : 0).toFixed(d === undefined ? 0 : d); }

  // ------------------------------------------------------------------ gauge
  // spec: {title, unit, min, max, minor, major, precision, bands[], gamma}
  function Gauge(host, spec) {
    this.spec = spec;
    this.cv = document.createElement('canvas');
    host.appendChild(this.cv);
    this.pos = 0; this.vel = 0; this.val = spec.min;
    this.spec.gamma = spec.gamma || 1;
  }

  Gauge.prototype.resize = function () {
    var r = this.cv.getBoundingClientRect();
    var w = Math.max(24, Math.round(r.width)), h = Math.max(24, Math.round(r.height));
    if (this.cv.width !== w * DPR || this.cv.height !== h * DPR) {
      this.cv.width = w * DPR; this.cv.height = h * DPR;
    }
    return { w: w, h: h };
  };

  Gauge.prototype.draw = function (value, dt) {
    var sp = this.spec;
    var box = this.resize();
    var g = this.cv.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.clearRect(0, 0, box.w, box.h);

    // mola da agulha (gauge.cpp: ks 1000, kd 50, |v| <= 2)
    var ks = sp.ks || 1000, kd = sp.kd || 50;
    var v = clamp(value, sp.min, sp.max);
    if (!isFinite(v)) v = sp.min;
    var target = Math.pow((v - sp.min) / Math.abs(sp.max - sp.min), sp.gamma);
    var F = ks * (target - this.pos) - kd * this.vel;
    this.vel = clamp(this.vel + F * dt, -2, 2);
    this.pos = clamp(this.pos + this.vel * dt, 0, 1);
    this.val = v;

    var titleH = 13;
    var valueH = 17;      // faixa reservada para o numero embaixo
    var cx = box.w / 2;
    var cy = titleH + (box.h - titleH - valueH) * 0.52;
    var r = Math.min(box.w * 0.40, (box.h - titleH - valueH) * 0.50);

    // título
    g.fillStyle = '#cfd6dc';
    g.font = '600 ' + clamp(box.w * 0.085, 7, 10).toFixed(1) + "px 'Cond',sans-serif";
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(sp.title, cx, titleH / 2 + 1);

    // ticks
    var tmin = PI * 1.2, tmax = -PI * 0.2;
    var range = Math.abs(sp.max - sp.min);
    var step = sp.minor || (range / 20);
    g.lineCap = 'round';
    for (var i = 0; i <= range + 1e-9; i += step) {
      var s = Math.pow(i / range, sp.gamma);
      var th = s * tmax + (1 - s) * tmin;
      var major = (Math.abs(i % (sp.major || step * 5)) < 1e-6);
      var dx = Math.cos(th), dy = -Math.sin(th);
      var len = major ? 7 : 4;
      g.strokeStyle = major ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.55)';
      g.lineWidth = major ? 1.6 : 1;
      g.beginPath();
      g.moveTo(cx + dx * (r - len), cy + dy * (r - len));
      g.lineTo(cx + dx * r, cy + dy * r);
      g.stroke();
    }

    // faixas (anéis externos) — desenhadas em segmentos para não depender do
    // sentido do arco do canvas (antes a faixa vermelha fechava a volta inteira)
    if (sp.bands) {
      for (var b = 0; b < sp.bands.length; b++) {
        var bd = sp.bands[b];
        var s0 = Math.pow(clamp((bd[1] - sp.min) / range, 0, 1), sp.gamma);
        var s1 = Math.pow(clamp((bd[2] - sp.min) / range, 0, 1), sp.gamma);
        if (s1 < s0) { var tt = s0; s0 = s1; s1 = tt; }
        var rr2 = r + (bd[4] || 4);
        g.strokeStyle = bd[0];
        g.lineWidth = bd[3] || 2.5;
        g.lineCap = 'butt';
        g.beginPath();
        var N = Math.max(2, Math.ceil((s1 - s0) * 60));
        for (var k = 0; k <= N; k++) {
          var sk = s0 + (s1 - s0) * (k / N);
          var ak = sk * tmax + (1 - sk) * tmin;
          var px = cx + Math.cos(ak) * rr2, py = cy - Math.sin(ak) * rr2;
          if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.stroke();
      }
      g.lineCap = 'round';
    }

    // agulha
    var na = this.pos * tmax + (1 - this.pos) * tmin;
    var nx = Math.cos(na), ny = -Math.sin(na);
    g.strokeStyle = C.hl1;
    g.lineWidth = Math.max(1.6, r * 0.07);
    g.beginPath();
    g.moveTo(cx - nx * r * 0.16, cy - ny * r * 0.16);
    g.lineTo(cx + nx * r * 0.78, cy + ny * r * 0.78);
    g.stroke();
    g.beginPath(); g.arc(cx, cy, Math.max(1.4, r * 0.045), 0, PI * 2);
    g.fillStyle = C.hl1; g.fill();

    // valor + unidade
    var vl = isFinite(this.val) ? this.val : sp.min;
    var txt = (sp.precision === 0 ? String(Math.round(vl)) : vl.toFixed(sp.precision || 0));
    g.textAlign = 'center';
    g.fillStyle = C.fg;
    g.font = '700 ' + clamp(box.w * 0.105, 8, 13).toFixed(1) + "px 'Mono',monospace";
    g.fillText(txt, cx, box.h - valueH / 2 - 1);
    if (sp.unit) {
      var wv = g.measureText(txt).width;
      g.fillStyle = '#8b9299';
      g.font = '400 ' + clamp(box.w * 0.078, 6.5, 9).toFixed(1) + "px 'Mono',monospace";
      g.textAlign = 'left';
      g.fillText(sp.unit, cx + wv / 2 + 3, box.h - valueH / 2);
    }
  };

  // ------------------------------------------------------------------ DOM
  var EL = {};
  var GAUGES = {};

  function box(host, cls) { var d = document.createElement('div'); d.className = cls; host.appendChild(d); return d; }

  function gauge(host, key, spec) {
    var d = box(host, 'es-gauge');
    d.title = spec.title;
    GAUGES[key] = new Gauge(d, spec);
    return d;
  }

  function smallGauge(host, key, title, unit, min, max, prec) {
    return gauge(host, key, {
      title: title, unit: unit, min: min, max: max, precision: prec,
      minor: (max - min) / 10, major: (max - min) / 2
    });
  }

  function build() {
    var root = document.createElement('div');
    root.id = 'esDash';
    root.innerHTML =
      '<div class="esgrid">' +
        '<div class="col colL">' +
          '<div class="es-brand">' +
            '<span class="A">A</span>' +
            '<div class="tk"><b>ENGINE SIMULATOR</b>' +
              '<span>YOUTUBE/ANGETHEGREAT</span>' +
              '<span id="esBuild">BUILD —</span></div>' +
          '</div>' +
          '<div class="es-btns">' +
            '<button type="button" id="esLoad">LOAD SCRIPT</button>' +
            '<button type="button" id="esReload">RELOAD</button>' +
            '<button type="button" id="esTheme">LOAD THEME</button>' +
            '<button type="button" id="esExit">EXIT</button>' +
          '</div>' +
          '<div class="es-name"><b id="esName">—</b><span id="esMeta">—</span></div>' +
          '<div class="es-state" id="esState"><i></i><span id="esStateTxt">STARTER DISABLED</span>' +
            '<span class="sp" id="esFreq">—</span></div>' +
          '<div class="es-row r5 se-sec" id="esMix"></div>' +
          '<div class="es-row r3 es-sec" id="esPerf"></div>' +
          '<div class="es-row r3 es-sec" id="esRt"></div>' +
          '<div class="es-lamps" id="esLamps"></div>' +
          '<div class="es-row r3 es-sec" id="esLoad3" style="padding-bottom:6px"></div>' +
          '<div class="es-msg" id="esMsg">painel pronto</div>' +
        '</div>' +
        '<div class="col colM">' +
          '<div class="es-mid">' +
            '<div class="es-box es-vis"><div class="ttl">ENGINE VISUALIZATION<em id="esVisSub">—</em></div><canvas id="esVis"></canvas></div>' +
            '<div class="es-box es-flow"><div class="ttl">TOTAL EXHAUST FLOW<em id="esFlowSub">—</em></div><canvas id="esFlow"></canvas></div>' +
            '<div class="es-strip">' +
              '<div class="es-box"><div class="ttl">AUDIO<em>PCM</em></div><canvas id="esWave"></canvas></div>' +
              '<div class="es-box"><div class="ttl">MANIFOLD<em>inHg</em></div><canvas id="esMapTrace"></canvas></div>' +
              '<div class="es-box"><div class="ttl">EXHAUST<em>mol</em></div><canvas id="esExTrace"></canvas></div>' +
            '</div>' +
            '<div class="es-viz">' +
              '<div class="es-box"><div class="ttl">TORQUE × RPM<em>lb-ft</em></div><canvas id="esCurveTq"></canvas></div>' +
              '<div class="es-box"><div class="ttl">POWER × RPM<em>hp</em></div><canvas id="esCurveHp"></canvas></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="col colR">' +
          '<div class="es-right">' +
            '<div class="es-pair a">' +
              '<div class="cell" id="eSpeed"></div>' +
              '<div class="cell es-ign"><div class="hd">IGNITION</div><div class="grid" id="esIgnGrid"></div></div>' +
            '</div>' +
            '<div class="es-pair b">' +
              '<div class="cell" id="eVeh"></div>' +
              '<div class="cell es-thr" id="thrCell"><div class="hd">THROTTLE<em id="thrHint">arraste ou role</em></div><canvas id="esThr"></canvas></div>' +
            '</div>' +
            '<div class="es-pair c">' +
              '<div class="cell" id="eMap"></div>' +
              '<div class="cell" id="eVe"></div>' +
            '</div>' +
            '<div class="es-tiles" style="flex:0 0 auto">' +
              '<div class="es-tile"><span>IN. AFR</span><b id="tAfr">—</b></div>' +
              '<div class="es-tile"><span>FUEL</span><b id="tFuel">—</b></div>' +
              '<div class="es-tile"><span>EX. O2</span><b id="tO2">—</b></div>' +
            '</div>' +
            '<div class="es-pair e">' +
              '<div class="cell" id="eScfm"></div>' +
              '<div class="cell" id="eClt"></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(root);
    EL.root = root;

    // ---- relógios do painel (mesmos títulos/ranges do source deles)
    gauge(EL.esSpeed = document.getElementById('eSpeed'), 'speed', {
      title: 'ENGINE SPEED', unit: 'rpm', min: 0, max: 7000, precision: 0,
      minor: 100, major: 1000, ks: 1000, kd: 20,
      bands: [[C.fg, 400, 1000, 3, 6], [C.orange, 5000, 5500, 3, 6], [C.red, 5500, 7000, 3, 6]]
    });
    gauge(EL.eVeh = document.getElementById('eVeh'), 'veh', {
      title: 'VEHICLE SPEED', unit: 'MPH', min: 0, max: 200, precision: 0,
      minor: 5, major: 10, ks: 1000, kd: 20
    });
    gauge(EL.eMap = document.getElementById('eMap'), 'map', {
      title: 'MANIFOLD PRESSURE', unit: 'inHg', min: -30, max: 5, precision: 0,
      minor: 1, major: 5, ks: 1000, kd: 50,
      bands: [[C.red, -5, -1, 3, 6], [C.fg, -1, 1, 3, 6], [C.orange, -10, -5, 3, 6],
              [C.blue, -22, -10, 3, 6], [C.fg, -30, -22, 3, 6]]
    });
    gauge(EL.eVe = document.getElementById('eVe'), 've', {
      title: 'VOLUMETRIC EFF.', unit: '%', min: 0, max: 120, precision: 1,
      minor: 5, major: 10, ks: 1000, kd: 50,
      bands: [[C.blue, 30, 80, 3, 6], [C.green, 80, 100, 3, 6], [C.red, 100, 120, 3, 6]]
    });
    gauge(EL.eScfm = document.getElementById('eScfm'), 'scfm', {
      title: 'AIR SCFM', unit: '', min: 0, max: 1200, precision: 1,
      minor: 20, major: 100, ks: 1000, kd: 50
    });
    gauge(EL.eClt = document.getElementById('eClt'), 'clt', {
      title: 'CLUTCH', unit: '', min: 0, max: 100, precision: 0,
      minor: 10, major: 50, ks: 1000, kd: 40
    });

    // ---- fileira de cima (mixer de áudio) — mesmos rótulos do print
    var mix = document.getElementById('esMix');
    smallGauge(mix, 'vol', 'VOL.', '', 0, 100, 1);
    smallGauge(mix, 'conv', 'CONV.', '', 0, 100, 1);
    smallGauge(mix, 'hf', '+HF', '', 0, 10, 2);
    smallGauge(mix, 'lf', '~ LF', '', 0, 100, 1);
    smallGauge(mix, 'lvl', 'LVL.', '', 0, 100, 1);

    // ---- desempenho
    var perf = document.getElementById('esPerf');
    smallGauge(perf, 'fps', 'FPS', '', 0, 120, 1);
    smallGauge(perf, 'rt', 'RT/dT', '', 0, 200, 1);
    smallGauge(perf, 'spd', "1 / SPEED", '', 0, 1000, 1);

    var rt = document.getElementById('esRt');
    smallGauge(rt, 'lat', 'LATENCY', '', 50, 150, 1);
    smallGauge(rt, 'buf', 'IN. BUFFER', '', 0, 200, 1);
    smallGauge(rt, 'frq', 'FREQUENCY', '', 0, 20000, 0);

    // ---- cargas
    var l3 = document.getElementById('esLoad3');
    smallGauge(l3, 'dspd', 'DYNO. SPEED', 'RPM', 0, 9000, 0);
    smallGauge(l3, 'tq', 'TORQUE', 'LB-FT', 0, 1000, 0);
    smallGauge(l3, 'hp', 'POWER', 'HP', 0, 1000, 0);

    // ---- lâmpadas
    document.getElementById('esLamps').innerHTML =
      '<span>IGNITION</span><u id="lIgn"><i></i></u>' +
      '<span>STARTER</span><u id="lSta"><i></i></u>' +
      '<span>DYNO</span><u id="lDyn"><i></i></u>' +
      '<span>HOLD</span><u id="lHold"><i></i></u>';

    // grade de ignição (1 célula por cilindro)
    EL.ignGrid = document.getElementById('esIgnGrid');
    buildIgn(8);

    // botões
    document.getElementById('esExit').addEventListener('click', function () {
      if (typeof window.ESDASH.onExit === 'function') window.ESDASH.onExit();
    });
    document.getElementById('esReload').addEventListener('click', function () {
      if (typeof window.ESDASH.onReload === 'function') window.ESDASH.onReload();
    });
    document.getElementById('esLoad').addEventListener('click', function () {
      // LOAD SCRIPT = escolher outro motor na garagem
      if (window.JOGO && window.JOGO.openGarage) { setMsg('escolhendo motor na garagem'); window.JOGO.openGarage(); return; }
      if (typeof PICK.onPick === 'function' && PICK.cars.length) {
        var i = PICK.cars.indexOf(PICK.cur);
        var next = PICK.cars[(i + 1 + PICK.cars.length) % PICK.cars.length];
        PICK.onPick(next);
      }
    });
    document.getElementById('esTheme').addEventListener('click', function () {
      // tema = cor de destaque do painel; cicla entre as do print
      var cs = [C.orange, C.blue, C.yellow, C.green, C.hl1];
      THEME = (THEME + 1) % cs.length;
      GAUGES.hp.spec.bands = [[cs[THEME], 0, 1000, 3, 6]];
      setMsg('tema ' + THEME + ' · accent ' + cs[THEME]);
    });

    // ---- IGNICAO e ARRANQUE dentro do painel: a HUD do jogo fica escondida com
    // o painel aberto, entao sem isto o jogador nao tem como ligar o motor.
    function wakeAudio() { try { if (window.JOGO && window.JOGO.resumeAudio) window.JOGO.resumeAudio(); } catch (e) {} }
    EL.root.addEventListener('pointerdown', wakeAudio, true);

    var ignRow = document.getElementById('lIgn').parentElement;
    var staRow = document.getElementById('lSta').parentElement;
    [ignRow, staRow].forEach(function (row) { row.classList.add('clique'); });

    ignRow.addEventListener('click', function (e) {
      e.stopPropagation(); wakeAudio();
      var r = window.JOGO && window.JOGO.ignition ? window.JOGO.ignition() : null;
      setMsg(r === 'off' ? 'ignicao desligada' : 'dando partida...');
    });
    staRow.addEventListener('click', function (e) {
      e.stopPropagation(); wakeAudio();
      if (window.JOGO && window.JOGO.starter) window.JOGO.starter();
      setMsg('girando o arranque');
    });

    // ---- pedal no painel: arrasto vertical no THROTTLE, ou roda do mouse.
    // Quem manda no motor continua sendo o app (setThrottle), entao o valor
    // que aparece no relogio e o que o wasm esta recebendo.
    var tc = document.getElementById('thrCell');
    var dragging = false;
    function thrFromY(e) {
      var r = tc.getBoundingClientRect();
      return clamp(1 - (e.clientY - r.top - 20) / Math.max(1, r.height - 20), 0, 1);
    }
    function setThr(v) {
      if (window.JOGO && window.JOGO.setThrottle) window.JOGO.setThrottle(clamp(v, 0, 1));
    }
    tc.addEventListener('pointerdown', function (e) {
      dragging = true;
      try { tc.setPointerCapture(e.pointerId); } catch (ex) {}
      setThr(thrFromY(e));
      e.preventDefault(); e.stopPropagation();
    });
    tc.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      setThr(thrFromY(e));
      e.preventDefault(); e.stopPropagation();
    });
    tc.addEventListener('pointerup', function (e) {
      dragging = false;
      try { tc.releasePointerCapture(e.pointerId); } catch (ex) {}
      e.stopPropagation();
    });
    tc.addEventListener('wheel', function (e) {
      e.preventDefault(); e.stopPropagation();
      setThr((D.throttle || 0) + (e.deltaY < 0 ? 0.05 : -0.05));
    }, { passive: false });
    tc.addEventListener('dblclick', function (e) { e.stopPropagation(); setThr(0); });

    EL.msg = document.getElementById('esMsg');
    return root;
  }

  var THEME = 0;

  function buildIgn(n) {
    EL.ignGrid.innerHTML = '';
    EL.ignCells = [];
    for (var i = 0; i < n; i++) {
      var d = document.createElement('div');
      d.className = 'cyl';
      d.appendChild(document.createElement('i'));
      EL.ignGrid.appendChild(d);
      EL.ignCells.push(d.firstChild);
    }
  }

  function setMsg(t) {
    VIS.msg = t;
    if (EL.msg) EL.msg.textContent = t;
  }

  // ------------------------------------------------------------------ gráficos
  function line(cv, data, idx, color, min, max, fill) {
    var r = cv.getBoundingClientRect();
    var w = Math.max(2, Math.round(r.width)), h = Math.max(2, Math.round(r.height));
    if (cv.width !== w * DPR || cv.height !== h * DPR) { cv.width = w * DPR; cv.height = h * DPR; }
    var g = cv.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.clearRect(0, 0, w, h);
    var n = data.length;
    var lo = min, hi = max;
    if (lo === undefined) {
      lo = Infinity; hi = -Infinity;
      for (var k = 0; k < n; k++) { if (data[k] < lo) lo = data[k]; if (data[k] > hi) hi = data[k]; }
      if (!isFinite(lo)) { lo = 0; hi = 1; }
      if (hi - lo < 1e-9) { hi = lo + 1e-9; }
      var pad = (hi - lo) * 0.15; lo -= pad; hi += pad;
    }
    g.strokeStyle = color; g.lineWidth = 1.2; g.beginPath();
    for (var i = 0; i < n; i++) {
      var v = (data[(i + idx) % n] - lo) / (hi - lo);
      var x = (i / (n - 1)) * w;
      var y = h - clamp(v, -0.1, 1.1) * h;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
    if (fill) {
      g.lineTo(w, h); g.lineTo(0, h); g.closePath();
      g.fillStyle = fill; g.fill();
    }
  }

  // ---- desenho do motor: cinemática real (ângulo do virabrequim do wasm)
  function drawVis() {
    var cv = document.getElementById('esVis');
    var r = cv.getBoundingClientRect();
    var w = Math.max(2, Math.round(r.width)), h = Math.max(2, Math.round(r.height));
    if (cv.width !== w * DPR || cv.height !== h * DPR) { cv.width = w * DPR; cv.height = h * DPR; }
    var g = cv.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.clearRect(0, 0, w, h);

    var cyls = Math.max(1, Math.min(16, D.cyls | 0));
    var perBank = Math.max(1, Math.round(cyls / 2));
    var vAngle = (cyls === 8 || cyls === 6 || cyls === 10 || cyls === 12) ? PI / 4 : PI / 6;
    var ang = D.angle || 0;

    var scale = Math.min(w / 420, h / 210);
    g.save();
    g.translate(w / 2, h * 0.62);
    g.scale(scale, scale);

    // bloco do motor (cada banco inclinado de vAngle/2)
    var crankR = 26, rodL = 74, bore = 34;
    var spread = bore * 1.12;

    function bank(sign) {
      g.save();
      g.rotate(sign > 0 ? -vAngle / 2 : vAngle / 2);
      // bloco
      g.strokeStyle = 'rgba(255,255,255,.28)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.rect(-spread * perBank / 2 - 10, -rodL - crankR - 22, spread * perBank + 20, rodL + crankR + 30);
      g.stroke();

      for (var i = 0; i < perBank; i++) {
        var x = (i - (perBank - 1) / 2) * spread;
        // fase do cilindro: virabrequim + offset de fogo por banco
        var phase = ang * 2 + (i * 90 * PI / 180) * (sign > 0 ? 1 : -1) + (sign > 0 ? 0 : PI);
        var pinX = crankR * Math.sin(phase);
        var pinY = crankR * Math.cos(phase);
        var pY = pinY + Math.sqrt(Math.max(1, rodL * rodL - pinX * pinX));
        var pistonTop = -(pY) - 8;

        // cilindro
        g.strokeStyle = 'rgba(255,255,255,.16)';
        g.beginPath(); g.moveTo(x - bore / 2, -rodL - crankR - 18); g.lineTo(x - bore / 2, -10);
        g.moveTo(x + bore / 2, -rodL - crankR - 18); g.lineTo(x + bore / 2, -10); g.stroke();

        // pistão
        g.fillStyle = 'rgba(255,255,255,.9)';
        g.fillRect(x - bore / 2 + 1.5, pistonTop, bore - 3, 9);

        // biela
        g.strokeStyle = C.orange;
        g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(x, pistonTop + 5); g.lineTo(pinX, -pinY); g.stroke();

        // pino do virabrequim
        g.fillStyle = C.orange;
        g.beginPath(); g.arc(pinX, -pinY, 2.6, 0, PI * 2); g.fill();
      }
      g.restore();
    }

    bank(1); bank(-1);

    // virabrequim
    g.strokeStyle = 'rgba(255,255,255,.7)';
    g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, crankR, 0, PI * 2); g.stroke();
    g.fillStyle = C.hl1;
    g.beginPath(); g.arc(0, 0, 4, 0, PI * 2); g.fill();

    g.restore();

    // legenda
    g.fillStyle = '#6f777e';
    g.font = "600 9px 'Cond',sans-serif";
    g.textAlign = 'left';
    g.fillText(cyls + ' CYL · V' + Math.round(vAngle * 180 / PI * 2) + ' · ' + num(D.rpm) + ' RPM', 8, h - 6);
  }

  // ---- barras de acelerador (throttle_display.cpp desenha a borboleta + barra)
  function drawThr() {
    var cv = document.getElementById('esThr');
    var r = cv.getBoundingClientRect();
    var w = Math.max(2, Math.round(r.width)), h = Math.max(2, Math.round(r.height));
    if (cv.width !== w * DPR || cv.height !== h * DPR) { cv.width = w * DPR; cv.height = h * DPR; }
    var g = cv.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.clearRect(0, 0, w, h);

    var t = clamp(D.throttle || 0, 0, 1);
    var cx = w * 0.22, cy = h * 0.5, rr = Math.min(w * 0.16, h * 0.34);
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.4;
    g.beginPath(); g.arc(cx, cy, rr, 0, PI * 2); g.stroke();
    // borboleta: eixo horizontal fechado -> vertical aberto
    var a = t * PI / 2;
    g.strokeStyle = C.orange; g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(cx - Math.cos(a) * rr * 0.9, cy - Math.sin(a) * rr * 0.9);
    g.lineTo(cx + Math.cos(a) * rr * 0.9, cy + Math.sin(a) * rr * 0.9);
    g.stroke();

    // barra de posição
    var bx = w * 0.44, bw = w * 0.5;
    g.fillStyle = 'rgba(255,255,255,.12)';
    g.fillRect(bx, cy - 3, bw, 6);
    g.fillStyle = C.fg;
    g.fillRect(bx, cy - 3, bw * t, 6);
    g.fillStyle = '#9aa2aa';
    g.font = "400 9px 'Mono',monospace"; g.textAlign = 'left';
    g.fillText(Math.round(t * 100) + '%', bx, cy - 8);
  }

  // ---- curvas de torque e potência: pontos reais medidos na puxada
  function pushCurve() {
    if (D.rpm < 600) return;
    var bucket = Math.round(D.rpm / 100) * 100;
    var last = B.curve[B.curve.length - 1];
    if (last && last.rpm === bucket) {
      last.tq = last.tq * 0.75 + D.torque * 0.25;
      last.hp = last.hp * 0.75 + D.power * 0.25;
      return;
    }
    B.curve.push({ rpm: bucket, tq: D.torque, hp: D.power });
    if (B.curve.length > 120) B.curve.shift();
  }

  function drawCurve(which) {
    var cv = document.getElementById(which === 'tq' ? 'esCurveTq' : 'esCurveHp');
    var r = cv.getBoundingClientRect();
    var w = Math.max(2, Math.round(r.width)), h = Math.max(2, Math.round(r.height));
    if (cv.width !== w * DPR || cv.height !== h * DPR) { cv.width = w * DPR; cv.height = h * DPR; }
    var g = cv.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.clearRect(0, 0, w, h);
    if (B.curve.length < 2) return;

    var maxR = Math.max(D.redline, 1000);
    var maxV = which === 'tq' ? 700 : 800;
    g.strokeStyle = which === 'tq' ? C.orange : C.blue;
    g.lineWidth = 1.6;
    g.beginPath();
    for (var i = 0; i < B.curve.length; i++) {
      var p = B.curve[i];
      var x = (p.rpm / maxR) * w;
      var y = h - clamp((which === 'tq' ? p.tq : p.hp) / maxV, 0, 1) * h;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();

    // eixos de referência
    g.strokeStyle = 'rgba(255,255,255,.08)';
    g.lineWidth = 1;
    for (var k = 1; k < 4; k++) {
      g.beginPath(); g.moveTo(0, h * k / 4); g.lineTo(w, h * k / 4); g.stroke();
    }
    g.fillStyle = '#6f777e'; g.font = "400 8px 'Mono',monospace"; g.textAlign = 'right';
    g.fillText(maxR + ' rpm', w - 4, h - 4);
  }

  // ------------------------------------------------------------------ loop
  var lastT = 0, ERRS = 0;
  function frame(now) {
    if (!VIS.on) return;
    try { frameBody(now); } catch (e) {
      if (ERRS++ < 3) console.warn('ESDASH frame:', e && e.message, e && e.stack);
    }
    requestAnimationFrame(frame);
  }

  function frameBody(now) {
    var dt = lastT ? clamp((now - lastT) / 1000, 0.001, 0.05) : 0.016;
    lastT = now;

    // relógios principais
    GAUGES.speed.draw(D.rpm, dt);
    GAUGES.veh.draw(D.veh * 2.2369, dt);                   // m/s -> mph (unidade do print)
    // MANIFOLD PRESSURE: 0 = atmosfera, negativo = vácuo (igual ao app original)
    GAUGES.map.draw(isFinite(D.vac) ? D.vac : Math.min((D.map - 101325) / 3386.39, 0), dt);
    GAUGES.ve.draw(clamp(D.ve * 100, 0, 130), dt);
    GAUGES.scfm.draw(D.scfm, dt);
    GAUGES.clt.draw(D.clutch === undefined ? 100 : D.clutch, dt);

    // mixer de áudio (medido no PCM real)
    GAUGES.vol.draw(AUD.ok ? clamp(20 * Math.log10(AUD.rms + 1e-6) + 100, 0, 100) : 0, dt);
    GAUGES.conv.draw(AUD.ok ? clamp(AUD.hf * 100, 0, 100) : 0, dt);
    GAUGES.hf.draw(AUD.ok ? clamp(AUD.hf * 10, 0, 10) : 0, dt);
    GAUGES.lf.draw(AUD.ok ? clamp(AUD.lf * 100, 0, 100) : 0, dt);
    GAUGES.lvl.draw(AUD.ok ? clamp(AUD.peak * 100, 0, 100) : 0, dt);

    // desempenho
    GAUGES.fps.draw(PERF.fps, dt);
    GAUGES.rt.draw(clamp(PERF.ms * 10, 0, 200), dt);
    GAUGES.spd.draw(clamp(PERF.speed, 0, 1000), dt);
    GAUGES.lat.draw(clamp(PERF.latency, 50, 150), dt);
    GAUGES.buf.draw(clamp(PERF.queue, 0, 200), dt);
    GAUGES.frq.draw(D.freq, dt);

    // cargas do dinamômetro
    GAUGES.dspd.draw(D.rpm, dt);
    GAUGES.tq.draw(clamp(D.torque, 0, 1000), dt);
    GAUGES.hp.draw(clamp(D.power, 0, 1000), dt);

    // gráficos
    line(document.getElementById('esFlow'), B.ex, B.exI, C.orange, null, null, 'rgba(244,128,42,.10)');
    line(document.getElementById('esWave'), B.wave, B.waveI, C.blue, -1, 1);
    line(document.getElementById('esMapTrace'), B.map, B.mapI, C.green, null, null);
    line(document.getElementById('esExTrace'), B.ex, B.exI, C.orange, null, null);
    drawVis();
    drawThr();
    drawCurve('tq');
    drawCurve('hp');

    // texto do topo da visualização
    var sub = document.getElementById('esVisSub');
    if (sub) sub.textContent = num(D.rpm) + ' rpm · ' + num(D.angle % (2 * PI), 2) + ' rad';
    var fsub = document.getElementById('esFlowSub');
    if (fsub) fsub.textContent = D.exMol.toFixed(4) + ' mol';
  }

  // ------------------------------------------------------------------ API
  function fmtL(v) { return v.toFixed(3); }

  function feed(m) {
    if (!m) return;
    for (var k in m) if (Object.prototype.hasOwnProperty.call(m, k) && m[k] !== undefined) D[k] = m[k];

    // atualiza os textos que não são relógio
    document.getElementById('tAfr').innerHTML = num(D.afr, 1);
    // combustível queimado: kg -> litros (densidade 0,745 kg/L) + R$ (R$ 6,09/L)
    var L = D.fuelKg / 0.745;
    document.getElementById('tFuel').innerHTML = L.toFixed(3) + '<u>L</u>';
    document.getElementById('tO2').innerHTML = num(D.o2 * 100, 1) + '<u>%</u>';
    document.getElementById('esFreq').textContent = num(D.freq) + ' Hz sim · ' + num(PERF.ms, 1) + ' ms/bloco';

    var st = document.getElementById('esState');
    var run = D.rpm > 250;
    st.className = 'es-state' + (run ? ' run' : '');
    document.getElementById('esStateTxt').textContent = run
      ? 'ENGINE RUNNING'
      : (D.starter ? 'STARTER ENGAGED' : 'STARTER DISABLED');

    // lâmpadas
    document.getElementById('lIgn').parentElement;
    lamp('lIgn', !!D.ign);
    lamp('lSta', !!D.starter);
    lamp('lDyn', !!D.dyno);
    lamp('lHold', !!D.hold);

    // buffers
    B.ex[B.exI] = D.exMol; B.exI = (B.exI + 1) % NEX;
    B.map[B.mapI] = (D.map - 101325) / 3386.39; B.mapI = (B.mapI + 1) % NEX;

    // ignição por cilindro: acende no tempo de combustão DAQUELE cilindro.
    // O ângulo do virabrequim vem do wasm; o offset de cada cilindro é o passo
    // do ciclo (4 tempos = 4pi / n). Cilindro cortado fica vermelho fixo.
    if (EL.ignCells && EL.ignCells.length) {
      var n = EL.ignCells.length;
      var step = 4 * PI / n;
      for (var i = 0; i < n; i++) {
        var dead = D.cut && D.cut[i] === 0;
        var fase = ((D.angle + i * step) % (4 * PI) + 4 * PI) % (4 * PI);
        // combustão logo depois do PMS (fase ~ pi): janela de ~50 graus
        var on = !dead && Math.abs(fase - PI) < 0.45;
        EL.ignCells[i].parentElement.className = 'cyl' + (dead ? ' dead' : '');
        EL.ignCells[i].style.opacity = dead ? 1 : (on ? 0.95 : 0.04);
      }
    }

    pushCurve();
  }

  function lamp(id, on) {
    var el = document.getElementById(id);
    if (!el) return;
    el.parentElement.classList.toggle('on', on);
  }

  function setEngine(e) {
    e = e || {};
    if (e.name) document.getElementById('esName').textContent = e.name;
    if (e.cyls) {
      D.cyls = e.cyls;
      buildIgn(e.cyls);
    }
    if (e.redline) {
      D.redline = e.redline;
      var top = Math.ceil(e.redline / 500) * 500;
      var g = GAUGES.speed.spec;
      g.max = top;
      g.major = top / 7;
      g.minor = g.major / 10;
      g.bands = [
        [C.fg, top * 0.06, top * 0.14, 3, 6],
        [C.orange, top * 0.71, top * 0.79, 3, 6],
        [C.red, top * 0.79, top, 3, 6]
      ];
      GAUGES.dspd.spec.max = top;
      var rpmText = num(e.rpm || 0) + ' RPM';
    }
    var disp = e.dispM3 ? (e.dispM3 * 1000).toFixed(1) : null;
    document.getElementById('esMeta').textContent = disp
      ? disp + ' L — ' + num(e.cyls) + ' CYL · ' + num(e.redline) + ' RPM'
      : '—';
    if (e.build) document.getElementById('esBuild').textContent = 'BUILD ' + e.build;
    if (e.name) document.getElementById('esSpeedSub') && 0;
  }

  function audio(pcm) {
    if (!pcm || !pcm.length) return;
    var n = pcm.length;
    var sum = 0, pk = 0, hf = 0, lf = 0, prev = 0, dsum = 0;
    for (var i = 0; i < n; i++) {
      var v = pcm[i];
      sum += v * v;
      if (Math.abs(v) > pk) pk = Math.abs(v);
      var d = v - prev; prev = v;
      dsum += d * d;
    }
    var rms = Math.sqrt(sum / n);
    // energia de alta frequência ~ derivada; baixa ~ sinal menos derivada
    AUD.hf = clamp(Math.sqrt(dsum / n) * 3.5, 0, 1);
    AUD.lf = clamp(rms - AUD.hf * 0.15, 0, 1);
    AUD.rms = rms; AUD.peak = pk;
    AUD.ok = true;

    // traço do áudio (decimado)
    var stepN = Math.max(1, Math.floor(n / 64));
    for (var k = 0; k < 64; k++) {
      B.wave[B.waveI] = pcm[Math.min(n - 1, k * stepN)];
      B.waveI = (B.waveI + 1) % NEX;
    }
  }

  var api = {
    feed: feed, audio: audio, setEngine: setEngine,
    setCars: function (cars, onPick, cur) { PICK.cars = cars || []; PICK.onPick = onPick; PICK.cur = cur || ''; },
    setPerf: function (p) {
      if (!p) return;
      for (var k in p) if (p[k] !== undefined) PERF[k] = p[k];
    },
    msg: setMsg,
    show: function () {
      if (!EL.root) return;
      EL.root.classList.add('on');
      document.body.classList.add('es-panel');
      VIS.on = true;
      lastT = 0;
      requestAnimationFrame(frame);
      setMsg(VIS.msg || 'painel do dinamômetro');
    },
    hide: function () {
      VIS.on = false;
      document.body.classList.remove('es-panel');
      if (EL.root) EL.root.classList.remove('on');
    },
    toggle: function () { if (VIS.on) api.hide(); else api.show(); },
    isOn: function () { return VIS.on; }
  };

  window.ESDASH = api;

  // Constrói já: o app carrega o motor antes de o jogador abrir o painel, e
  // setEngine/feed precisam de DOM existente para escrever. Só o CSS é que
  // deixa invisível (display:none) até o show().
  try { build(); } catch (e) { console.warn('ESDASH build:', e && e.message); }
})();

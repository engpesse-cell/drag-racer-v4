// som_mede.js — bancada de som: mede o PCM que o engine_sim entrega, motor por motor.
//
// Por que existe: o critério do dono é "trocar de carro muda o som de forma audível".
// Isso não se prova por opinião nem olhando o .mr — prova-se medindo o sinal que sai do
// wasm ANTES de qualquer mixagem. Se a assinatura espectral de Harley e Kohler já difere
// aqui, o som é do motor de verdade; se não difere, nenhum efeito salva.
//
// Uso: node bancada/som_mede.js [id,id,...] [--wav pasta]
var fs = require('fs'), path = require('path');
var RAIZ = '/var/www/bancada';
var pastaWav = null;
var alvos = [];

process.argv.slice(2).forEach(function (a, i, arr) {
  if (a === '--wav') pastaWav = arr[i + 1];
  else if (!a.startsWith('--') && arr[i - 1] !== '--wav') alvos.push(a);
});

var engines = JSON.parse(fs.readFileSync('/root/arrancada/engines.json', 'utf8'));

// O build do engine_sim e' web (MODULARIZE). Em node nao existe XMLHttpRequest: ele usa isso
// so' para ler o engine_sim.data (assets pre-carregados). Shim de leitura de disco resolve.
global.XMLHttpRequest = function () {
  var self_ = this;
  this.responseType = ''; this.status = 0; this.readyState = 0; this.response = null;
  this.open = function (m, u) { self_.url = u; };
  this.send = function () {
    var p = self_.url.replace(/^file:\/\//, '').split('?')[0];
    fs.readFile(p, function (err, data) {
      if (err) { self_.status = 404; self_.onerror && self_.onerror(err); return; }
      var buf = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
      self_.status = 200; self_.response = self_.responseType === 'arraybuffer' ? buf : data.toString('binary');
      self_.onload && self_.onload();
    });
  };
  this.setRequestHeader = function () {};
};
if (!global.self) global.self = global;
if (!alvos.length) alvos = ['kohler', 'harley', 'civic', 'vr6', 'ls', 'ferrari', 'f1'];
var BLOCK = 1024, FREQ = 4500;

function fft(re, im) {           // radix-2 in-place
  var n = re.length;
  for (var i = 1, j = 0; i < n; i++) {
    var bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (var len = 2; len <= n; len <<= 1) {
    var ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (var i2 = 0; i2 < n; i2 += len) {
      var cr = 1, ci = 0;
      for (var k = 0; k < len / 2; k++) {
        var ur = re[i2 + k], ui = im[i2 + k];
        var vr = re[i2 + k + len / 2] * cr - im[i2 + k + len / 2] * ci;
        var vi = re[i2 + k + len / 2] * ci + im[i2 + k + len / 2] * cr;
        re[i2 + k] = ur + vr; im[i2 + k] = ui + vi;
        re[i2 + k + len / 2] = ur - vr; im[i2 + k + len / 2] = ui - vi;
        var ncr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = ncr;
      }
    }
  }
}

function espectro(pcm) {          // média de magnitudes (Hann), 4096 pontos
  var N = 4096, acc = new Float64Array(N / 2);
  var jan = new Float64Array(N);
  for (var i = 0; i < N; i++) jan[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1));
  var blocos = 0;
  for (var s = 0; s + N <= pcm.length; s += N / 2) {
    var re = new Float64Array(N), im = new Float64Array(N);
    for (var i2 = 0; i2 < N; i2++) re[i2] = pcm[s + i2] * jan[i2];
    fft(re, im);
    for (var k = 0; k < N / 2; k++) acc[k] += Math.hypot(re[k], im[k]);
    blocos++;
  }
  for (var k2 = 0; k2 < N / 2; k2++) acc[k2] /= Math.max(1, blocos);
  return { mag: acc, df: FREQ / N };
}

function faixas(e) {
  var def = [[0, 100], [100, 300], [300, 800], [800, 2000], [2000, 6000], [6000, 20000]];
  var tot = 0, out = [];
  for (var i = 0; i < e.mag.length; i++) tot += e.mag[i] * e.mag[i];
  def.forEach(function (f) {
    var s = 0;
    for (var i = Math.ceil(f[0] / e.df); i < Math.min(e.mag.length, f[1] / e.df); i++) s += e.mag[i] * e.mag[i];
    out.push({ faixa: f[0] + '-' + f[1], pct: +(100 * s / Math.max(1e-12, tot)).toFixed(1) });
  });
  return out;
}

function centroide(e) {
  var s = 0, t = 0;
  for (var i = 1; i < e.mag.length; i++) { s += i * e.df * e.mag[i]; t += e.mag[i]; }
  return Math.round(s / Math.max(1e-9, t));
}

function picos(e, n) {           // n maiores picos espectrais (Hz)
  var cand = [];
  for (var i = 2; i < e.mag.length - 1; i++) {
    if (e.mag[i] > e.mag[i - 1] && e.mag[i] >= e.mag[i + 1]) cand.push([i * e.df, e.mag[i]]);
  }
  cand.sort(function (a, b) { return b[1] - a[1]; });
  return cand.slice(0, n).map(function (c) { return Math.round(c[0]); });
}

function wav(nome, pcm, sr) {
  var n = pcm.length, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (var i = 0; i < n; i++) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(pcm[i] * 32767))), 44 + i * 2);
  fs.writeFileSync(path.join(pastaWav, nome + '.wav'), b);
}

async function mede(id) {
  var e = engines.find(function (x) { return x.id === id; });
  if (!e) throw new Error('motor desconhecido: ' + id);
  var mod = await require(RAIZ + '/engine_sim.js')({ locateFile: function (f) { return RAIZ + '/' + f; } });
  if (mod && mod.then) mod = await mod;
  var ptr = mod._malloc(BLOCK * 4);
  var mr = e.mr, dir = mr.split('/').slice(0, -1).join('/');
  try { mod.FS.chdir('/'); } catch (err) {}
  try { mod.FS.mkdirTree('/assets/' + dir); } catch (err) {}
  mod.FS.writeFile('/assets/' + mr, fs.readFileSync(RAIZ + '/' + mr, 'utf8'));
  mod.FS.writeFile('/assets/web_main.mr',
    'import "engine_sim.mr"\nimport "themes/default.mr"\nimport "' + mr +
    '"\nuse_default_theme()\nset_engine(' + e.node + '())\n');
  var ok = mod.ccall('es_load', 'number', ['string', 'string'], ['/assets/' + mr, '/assets/web_main.mr']);
  if (!ok) throw new Error('es_load falhou: ' + mod.ccall('es_error', 'string', [], []));
  var g = function (f) { try { return mod.ccall(f, 'number', [], []); } catch (x) { return 0; } };
  mod.ccall('es_set_sim_freq', 'number', ['number'], [FREQ]);
  mod.ccall('es_ignition', null, ['number'], [1]);
  mod.ccall('es_set_soft_cut', null, ['number'], [0]);
  mod.ccall('es_set_rev_limit', null, ['number'], [e.redline - 90]);
  mod.ccall('es_set_misfire', null, ['number'], [0]);
  mod.ccall('es_set_dyno', null, ['number', 'number'], [1, 850]);
  mod.ccall('es_set_throttle', null, ['number'], [0.10]);
  var cyl = g('es_cylinders');
  for (var i = 0; i < 90; i++) mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]);

  var saida = { id: id, nome: e.nome, cil: cyl, redline: e.redline, pontos: [] };
  var pontos = [0.10, 0.35, 0.65, 0.97];
  for (var p = 0; p < pontos.length; p++) {
    var alvo = Math.round(e.redline * pontos[p]);
    mod.ccall('es_set_dyno', null, ['number', 'number'], [1, alvo]);
    mod.ccall('es_set_throttle', null, ['number'], [1.0]);
    for (var k = 0; k < 60; k++) mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]); // assenta
    var pcm = new Float32Array(BLOCK * 64), o = 0;
    for (var k2 = 0; k2 < 64; k2++) {                         // ~1,4 s
      mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]);
      var heap = mod.HEAPF32, base = ptr >> 2;
      for (var n = 0; n < BLOCK; n++) pcm[o++] = heap[base + n];
    }
    var pk = 0, sq = 0;
    for (var n2 = 0; n2 < pcm.length; n2++) { var a = Math.abs(pcm[n2]); if (a > pk) pk = a; sq += pcm[n2] * pcm[n2]; }
    var esp = espectro(pcm);
    var rpm = g('es_rpm');
    var tiro = (rpm / 60) * (cyl / 2);       // 4 tempos: ciclos de combustão por segundo
    saida.pontos.push({
      alvoRpm: alvo, rpm: Math.round(rpm), pico: +pk.toFixed(4), rms: +Math.sqrt(sq / pcm.length).toFixed(4),
      tiroHz: Math.round(tiro), picosHz: picos(esp, 5), centroideHz: centroide(esp), faixas: faixas(esp)
    });
    if (pastaWav) wav(id + '_' + alvo, pcm, FREQ);
  }
  return saida;
}

(async function () {
  if (pastaWav && !fs.existsSync(pastaWav)) fs.mkdirSync(pastaWav, { recursive: true });
  var saida = [];
  for (var i = 0; i < alvos.length; i++) {
    try { saida.push(await mede(alvos[i])); }
    catch (err) { saida.push({ id: alvos[i], erro: String(err && err.message || err) }); }
  }
  console.log(JSON.stringify(saida, null, 1));
})();

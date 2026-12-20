// BANCO DETERMINÍSTICO do worklet (sem placa de som, sem navegador).
// Alimenta uma senoide CONHECIDA em blocos de 1024 e verifica se a saída é contínua nas emendas.
const fs = require('fs'), vm = require('vm'), path = require('path');

function roda(arquivo, sampleRate, srcRate, freq, nBlocos) {
  let Proc = null;
  const shim = {
    sampleRate,
    AudioWorkletProcessor: class { constructor() { this.port = { postMessage(){}, onmessage: null }; } },
    registerProcessor: (nome, cls) => { Proc = cls; },
    console, Math, Float32Array, Array, Object, Number, isFinite,
  };
  vm.createContext(shim);
  vm.runInContext(fs.readFileSync(arquivo, 'utf8'), shim, { filename: arquivo });
  const p = new Proc();
  p.port.postMessage = () => {};                 // silencia stats
  p.port.onmessage = null;
  // configura a taxa da fonte do mesmo jeito que a mensagem real faz
  p.port.onmessage && p.port.onmessage({ data: { type: 'src', rate: srcRate, bloco: 1024 } });
  // força modo cru (bypass) para medir SÓ a emenda/reamostragem
  p.mode = 'cru'; p.configure();

  const blocos = [];
  for (let b = 0; b < nBlocos; b++) {
    const a = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const t = (b * 1024 + i) / srcRate;
      a[i] = 0.5 * Math.sin(2 * Math.PI * freq * t);       // fase CONTÍNUA entre blocos
    }
    blocos.push(a);
  }
  // empurra tudo antes de tocar (fila cheia), depois consome
  for (const a of blocos) p.queue.push({ pcm: a, info: {} });

  const saida = [];
  const F = 128;
  const total = Math.floor(nBlocos * 1024 * sampleRate / srcRate) - 512;
  while (saida.length < total) {
    const out = [[new Float32Array(F)]];
    p.process([], out);
    for (let i = 0; i < F; i++) saida.push(out[0][0][i]);
  }
  // compara com a senoide ideal na taxa de saída
  let maxErro = 0, saltos = 0, maxSalto = 0;
  let esperadoAnt = null;
  for (let i = 0; i < saida.length; i++) {
    const t = i / sampleRate;
    const ideal = 0.5 * Math.sin(2 * Math.PI * freq * t);
    const e = Math.abs(saida[i] - ideal);
    if (e > maxErro) maxErro = e;
    const d = i ? Math.abs(saida[i] - saida[i - 1]) : 0;
    const dIdeal = Math.abs(ideal - (esperadoAnt === null ? ideal : esperadoAnt));
    if (i > 2 && d > Math.max(0.2, dIdeal * 8)) { saltos++; if (d > maxSalto) maxSalto = d; }
    esperadoAnt = ideal;
  }
  return { sampleRate, srcRate, freq, amostras: saida.length, maxErro: +maxErro.toFixed(5),
           saltos, maxSalto: +maxSalto.toFixed(4) };
}

const alvo = process.argv[2] || '/var/www/bancada/_lab-inercia/worklet-lab.js';
for (const [sr, src, f] of [[44100,44100,60],[48000,44100,60],[44100,44100,372],[48000,44100,372]]) {
  const r = roda(alvo, sr, src, f, 40);
  console.log(`ctx ${r.sampleRate} src ${r.srcRate} senoide ${r.freq} Hz | ${r.amostras} amostras | erro max ${r.maxErro} | descontinuidades ${r.saltos} (maior ${r.maxSalto})`);
}

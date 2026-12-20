// som-worklet.js — a cadeia de áudio da ARRANCADA (motor + pneu + torcida + pista).
//
// Regra do projeto: o MOTOR vem só do engine_sim (PCM de combustão, bloco a bloco). Aqui
// não existe oscilador no caminho do motor — só filtro, saturação e nível. Pneu, torcida e
// pista são ruído filtrado (xorshift), porque não são motor: são ar, borracha e gente.
//
// Por que a cadeia existe (MEDIDO 13/11 no acervo): 99% da energia do motor simulado fica
// abaixo de 800 Hz; no falante de notebook/celular 100-200 Hz não sai e o som vira "wifi de
// vizinho". A cura é gerar harmônicos do próprio sinal (retificação da banda grave), não
// inventar um tom: o ouvido reconstrói o fundamental ausente.
//
// Três cadeias:
//   fone   faixa completa (fone/caixa boa)
//   caixa  grave domado + harmônicos (notebook) — padrão do jogo
//   celular grave cortado + harmônicos fortes
//
// PROVA: bancada/som_prova.py mede a saída real desta cadeia por carro.

const MODOS = {
  fone:    { corte: 0,   harm: 0.00, presenca: 1.5, drive: 1.00, grave: 1.00, pneu: 1.00 },
  caixa:   { corte: 160, harm: 0.28, presenca: 3.0, drive: 1.15, grave: 0.55, pneu: 1.00 },
  celular: { corte: 230, harm: 0.85, presenca: 5.0, drive: 2.30, grave: 0.20, pneu: 1.20 }
};

class Biquad {
  constructor() { this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0; this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0; }
  set(tipo, f0, Q, sr, ganhoDb) {
    const A = Math.pow(10, (ganhoDb || 0) / 40);
    const w0 = 2 * Math.PI * Math.min(Math.max(f0, 10), sr * 0.45) / sr;
    const c = Math.cos(w0), s = Math.sin(w0), al = s / (2 * Q);
    let b0, b1, b2, a0, a1, a2;
    if (tipo === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (tipo === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = (1 - c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
  }
  run(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
  reset() { this.x1 = this.x2 = this.y1 = this.y2 = 0; }
}

function rnd(s) {                     // xorshift32: ruído sem Math.random (custo e determinismo)
  let x = s;
  x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0;
  return x;
}

class SomPlayer extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const op = (options && options.processorOptions) || {};
    this.fila = [];
    this.tele = [];
    this.modo = 'caixa';
    this.sr = sampleRate;
    this.reproduzindo = null;
    this.perdidos = 0;
    this.tocou = 0;
    this.nivel = 0;

    this.srOrigem = 48000;
    this.ratio = this.srOrigem / sampleRate;
    this.pos = 0;

    // ---- perfil do motor (vem do som.js: cilindros, redline e o caráter da mixagem)
    this.perfil = { cil: 4, redline: 7000, grave: 0, medio: 0, presenca: 0, ataque: 1 };

    // ---- estado do jogo (pneu/torcida/pista)
    this.est = { patinando: 0, slip: 0, v: 0, rpm: 0, fase: 'pre', quebrado: 0 };
    this.vol = { motor: 1, pneu: 1, torcida: 1, ambiente: 1, mestre: 0.85 };

    // ---- cadeia do motor
    this.dc = new Biquad();
    this.eqGrave = new Biquad();
    this.eqMedio = new Biquad();
    this.eqPresenca = new Biquad();
    this.corteBaixo = new Biquad();
    this.harmLp = new Biquad();
    this.hpSaida = new Biquad();
    this.env = 1; this.ganho = 1; this.levanta = 1; this.duck = 0;

    // ---- pneu (ruído filtrado; sem oscilador)
    this.pn1 = new Biquad(); this.pn2 = new Biquad(); this.pn3 = new Biquad();
    this.voz = new Biquad();          // bandas da torcida
    this.voz2 = new Biquad();
    this.pistaLp = new Biquad();
    this.seed = 0x9e3779b9 | 0;
    this.canto = 0;                   // envelope do canto do pneu
    this.chiado = 0;
    this.torcidaEnv = 0.18;
    this.torcidaAlvo = 0.20;
    this.torcidaPico = 0;
    this.pistaEnv = 0;

    // ---- canto do pneu. MEDIDO (16/11 12:4x, largada_som.py): o slip publicado na largada
    // cheia é o próprio `slip_pico` do modelo (0,10) — 7 carros em 0,097–0,100 — e o `muPneu()`
    // é PLATÔ até slip 0,12 (fisica.js:143). O limiar antigo (0,17 = slip_pico*1.7, o gatilho de
    // `patinando`) ficava acima do teto que o carro alcança lançando no limite do pneu: era
    // inalcançável em 6 dos 7 carros, só o busa (slip 1,0) cantava.
    // Baixar só o limiar não bastava: mapa linear até 0,60 jogava o ponto de trabalho (0,097)
    // em 0,17 do envelope = -13 dB, debaixo do motor. Mapa agora tem JOELHO no fim do platô:
    //   0,085 → 0,15 (entra) · 0,10 (pico do mu) → 0,80 (chiado de largada no limite) · 0,60 → 1,00
    // NÍVEL: MEDIDO (16/11 13:0x) com 0,55 o ataque saía a -23,8 dBFS, 8,2 dB abaixo do motor e
    // só +5,6 dB na banda 900-2600 Hz (o evento tem de ficar entre +9 e +13). 0,80 põe o ataque
    // na casa dos -20,4 dBFS que é a referência já aceita do canto.
    this.LIMIAR_SLIP = 0.085;
    this.PICO_SLIP = 0.10;            // = slip_pico do modelo (fisica.js:87): fim do platô de mu
    this.CANTO_PICO = 0.80;           // envelope no pico do mu (o carro está no limite, não em roda-livre)
    // FORMA: o slip publicado é proporcional à DEMANDA, então com o pé no fundo ele fica no platô
    // durante toda a 1ª marcha — medido, o canto saía CHAPADO em -25 dBFS por 1.589 ms (assobio
    // eterno, o dono ouve como falso). Pneu de verdade canta no tranco e assenta: o alvo decai
    // de 100% (ataque) a 40% em ~600 ms e volta a cheio se o slip cair por 150 ms (troca de marcha
    // ou alívio). É textura de lançamento, não um fade: a queda é do mapa, não do envelope.
    this.FRESCO_TAU = 220;            // ms
    this.FRESCO_PISO = 0.40;          // fração do platô depois de assentado
    this.frescoMs = -1;               // tempo desde o ataque (-1 = porta fechada)
    this.sumidoMs = 0;                // tempo com slip abaixo do limiar (histerese de rearme)
    this.dtBloco = 0.00267;           // segundos por bloco (o process() atualiza)
    this.CHEIO_SLIP = 0.60;
    this.CANTO_CHIRP = 0.40;          // patinagem confirmada pela física = chirp audível (~-25 dBFS)
    this.SEGURA_MS = 240;             // hangover: os piscas da física ficam a ~210 ms um do outro
    this.kCantoSobe = 0.0069;         // ataque ~5 ms (chirp de borracha, não fade)
    this.kCantoDesce = 0.00017;       // queda ~120 ms (o canto morre quando o pneu volta a agarrar)
    this.cantoIni = -1;               // amostra em que o canto acendeu (prazo medido)
    this.cantoMs = 0;                 // ms com canto audível (> 0,10)
    this.cantoRpm = 0;                // rpm no instante em que acendeu
    this.cantoAlvoUlt = 0;            // último alvo comandado (segura o nível durante o hangover)
    this.patMs = 0;                   // hangover do estado de patinagem, em ms

    // ---- linha de estado (bancada determinística): [{t(ms), patinando, slip, rpm, v, fase}]
    // No jogo o estado chega por mensagem (30 Hz); na bancada offline ele entra por amostra,
    // para que o mesmo render dê o mesmo número em qualquer máquina.
    this.linha = null; this.iLinha = 0; this.tA = 0;


    this.contador = 0;
    this.statsCada = Math.round(this.sr * 0.1);
    this.custoMs = 0;                 // custo médio de process() em ms (instrumentação)
    this.custoMax = 0;                // pior bloco desde o boot

    // Bancada de medição: render offline e determinístico (sem depender do fôlego da
    // máquina). Recebe o PCM já pronto e o estado por processorOptions.
    if (op.blocos && op.blocos.length) this.fila = op.blocos.slice();
    if (op.linha && op.linha.length) this.linha = op.linha;

    if (op.modo && MODOS[op.modo]) this.modo = op.modo;
    if (op.perfil) Object.assign(this.perfil, op.perfil);
    if (op.vol) Object.assign(this.vol, op.vol);
    this.configure();
    if (op.estado) { this.aplicaEstado(op.estado); this.torcidaEnv = this.torcidaAlvo; this.torcidaPico = 0; }

    this.port.onmessage = (e) => {
      const d = e.data || {};
      if (d.type === 'push') {
        this.fila.push(d.pcm);
        if (this.tele.length > 8) this.tele.shift();
        if (d.info) this.tele.push(d.info);
        if (this.fila.length > 40) this.fila.shift();
      } else if (d.type === 'modo') {
        this.modo = MODOS[d.modo] ? d.modo : 'caixa';
        this.configure();
        this.duck = 0;
      } else if (d.type === 'perfil') {
        Object.assign(this.perfil, d.perfil || {});
        this.configure();
      } else if (d.type === 'estado') {
        this.aplicaEstado(d);
      } else if (d.type === 'vol') {
        Object.assign(this.vol, d);
      } else if (d.type === 'flush') {
        this.fila.length = 0; this.reproduzindo = null; this.duck = 0;
      }
    };
  }

  // estado do jogo (pneu/torcida/pista). Usado pela mensagem do som.js e, na bancada de
  // medição, pelo processorOptions do OfflineAudioContext (render determinístico).
  aplicaEstado(d) {
    const a = this.est;
    // MERGE, não substituição: mensagem parcial (o evento do verde manda só `fase`,
    // a QA manda só `patinando/slip`) zerava rpm/v/slip e cortava o motor no pior
    // instante. Campo ausente agora deixa o valor que já estava.
    if (d.patinando !== undefined) a.patinando = d.patinando ? 1 : 0;
    if (d.slip !== undefined) a.slip = Math.max(0, Math.min(1.5, +d.slip || 0));
    if (d.v !== undefined) a.v = Math.max(0, +d.v || 0);
    if (d.rpm !== undefined) a.rpm = Math.max(0, +d.rpm || 0);
    if (d.fase !== undefined) a.fase = d.fase || a.fase;
    if (d.quebrado !== undefined) a.quebrado = d.quebrado ? 1 : 0;
    // Torcida: arquibancada respira com a árvore. Antes do verde ela já está de pé
    // (expectativa); no verde explode; na puxada assenta; no fim volta a subir.
    const f = a.fase;
    if (f === 'pre') this.torcidaAlvo = 0.20;
    else if (f === 'ambar') this.torcidaAlvo = 0.26;
    else if (f === 'verde' || f === 'largada') { this.torcidaAlvo = 0.34; this.torcidaPico = 1; }
    else if (f === 'corrida') this.torcidaAlvo = 0.13;
    else if (f === 'apagada') this.torcidaAlvo = 0.15;
    else if (f === 'fim') this.torcidaAlvo = 0.24;
    else this.torcidaAlvo = 0.18;
  }

  // ---------------------------------------------------------------- canto do pneu
  // Estado do pneu neste bloco. Na bancada vem da LINHA (100 Hz, por amostra de áudio);
  // no jogo vem do poll de 30 Hz do som.js. O número é o mesmo; só a fonte muda.
  estadoDaLinha(tMs) {
    const L = this.linha;
    while (this.iLinha + 1 < L.length && L[this.iLinha + 1].t <= tMs) this.iLinha++;
    return L[this.iLinha];
  }

  // Alvo do canto. Dois gatilhos, um só vocabulário:
  //   a) slip contínuo, com joelho no fim do platô de `muPneu`: ≤0,085 -> 0; 0,085 -> 0,15;
  //      0,10 (pico do mu) -> 0,55; ≥0,60 (roda-livre) -> 1,00
  //   b) patinando=true da física -> piso de 0,40 (chirp audível). A física só levanta essa
  //      bandeira quando a roda realmente rompeu aderência — inclusive no tranco da
  //      embreagem, em que o slip publicado sai baixo (v<1 m/s) e o mapa sozinho daria 0.
  //      É o MESMO evento que solta a fumaça (jogo.js:652), então som e fumaça casam.
  // |slip| porque na rodada travada o escorregamento chega negativo.
  alvoCanto(patinando, slip) {
    const a = Math.abs(slip || 0);
    let alvo = 0;
    if (a > this.LIMIAR_SLIP) {
      if (a <= this.PICO_SLIP) {
        const f = (a - this.LIMIAR_SLIP) / (this.PICO_SLIP - this.LIMIAR_SLIP);
        alvo = 0.15 + (this.CANTO_PICO - 0.15) * f;
      } else {
        const f = Math.min(1, (a - this.PICO_SLIP) / (this.CHEIO_SLIP - this.PICO_SLIP));
        alvo = this.CANTO_PICO + (1 - this.CANTO_PICO) * f;
      }
      // frescor do lançamento: ataque cheio no tranco, assenta em FRESCO_PISO
      if (this.frescoMs < 0) { this.frescoMs = 0; this.sumidoMs = 0; }
      else this.frescoMs += this.dtBloco * 1000;
      alvo *= this.FRESCO_PISO + (1 - this.FRESCO_PISO) * Math.exp(-this.frescoMs / this.FRESCO_TAU);
    } else if (this.frescoMs >= 0) {
      this.sumidoMs += this.dtBloco * 1000;
      if (this.sumidoMs > 150) { this.frescoMs = -1; this.sumidoMs = 0; }
    }
    if (patinando) alvo = Math.max(alvo, this.CANTO_CHIRP);
    return alvo;
  }


  configure() {
    const sr = this.sr, m = MODOS[this.modo], p = this.perfil;
    this.dc.set('hp', 22, 0.707, sr);
    this.eqGrave.set('peak', p.graveHz || 78, 0.9, sr, (p.grave || 0) + 2.0);
    this.eqMedio.set('peak', 420, 1.0, sr, (p.medio || 0) - 1.0);
    this.eqPresenca.set('peak', 2300, 0.9, sr, m.presenca + (p.presenca || 0));
    this.corteBaixo.set('lp', m.corte || 200, 0.707, sr);
    this.harmLp.set('lp', 1400, 0.707, sr);
    this.hpSaida.set('hp', m.corte > 0 ? m.corte * 0.55 : 18, 0.707, sr);
    // pneu: duas bandas (borracha) — 1,1 kHz e 2,6 kHz
    this.pn1.set('bp', 1150, 3.2, sr);
    this.pn2.set('bp', 2600, 2.4, sr);
    this.pn3.set('lp', 4200, 0.7, sr);
    this.voz.set('bp', 640, 0.8, sr);      // "óóó" da arquibancada
    this.voz2.set('bp', 1750, 0.9, sr);    // assobios
    this.pistaLp.set('lp', 190, 0.707, sr);
    [this.dc, this.eqGrave, this.eqMedio, this.eqPresenca, this.corteBaixo, this.harmLp,
     this.hpSaida, this.pn1, this.pn2, this.pn3, this.voz, this.voz2, this.pistaLp]
      .forEach((b) => b.reset());
  }

  process(inputs, outputs) {
    const out = outputs[0];
    const n = out[0].length;
    const ch0 = out[0], ch1 = out.length > 1 ? out[1] : null;
    this.dtBloco = n / sampleRate;      // real do contexto (a frescor do canto usa este dt)
    // custo de CPU do áudio, medido DENTRO do worklet: ms gastos neste bloco. O laço de
    // render da página tem orçamento próprio; o áudio não pode comer o quadro do celular.
    const tIni = (typeof performance !== 'undefined' && performance.now) ? performance.now() : 0;

    this.contador += n;
    if (this.contador >= this.statsCada) {
      this.contador = 0;
      this.port.postMessage({ type: 'stats', queued: this.fila.length, perdidos: this.perdidos,
                              nivel: +this.nivel.toFixed(3), canto: +this.canto.toFixed(3),
                              cantoMs: Math.round(this.cantoMs), cantoRpm: this.cantoRpm,
                              custoMs: +this.custoMs.toFixed(3), custoMax: +this.custoMax.toFixed(3),
                              alvoCanto: +(this.alvoCantoAtual || 0).toFixed(3),
                              torcida: +this.torcidaEnv.toFixed(3), modo: this.modo });
    }

    if (this.reproduzindo === null) {
      if (this.fila.length === 0) {
        this.perdidos++;
        for (let i = 0; i < n; i++) { ch0[i] = 0; if (ch1) ch1[i] = 0; }
        return true;
      }
      this.reproduzindo = this.fila.shift();
      this.tocou++;
      if (this.tele.length) this.port.postMessage({ type: 'telemetry', info: this.tele.shift() });
    }

    const m = MODOS[this.modo];
    this.ratio = this.srOrigem / sampleRate;
    const pcm = this.reproduzindo;
    const drive = (m.drive * (this.perfil.ataque || 1));
    const dTanh = Math.tanh(drive) || 1;
    const volMotor = this.vol.mestre * this.vol.motor;
    let pico = 0;

    // alvos do pneu e da torcida (calculados 1x por bloco: não precisa por amostra)
    let patinando = this.est.patinando;
    let slip = this.est.slip;
    if (this.linha) {
      const l = this.estadoDaLinha(this.tA * 1000 / this.sr);
      patinando = l.pat; slip = l.slip;
      if (l.rpm !== undefined) this.est.rpm = l.rpm;
      if (l.fase) this.est.fase = l.fase;
    }
    const alvoCanto = this.alvoCanto(patinando, slip);
    this.alvoCantoAtual = alvoCanto;
    const alvoTorcida = this.torcidaAlvo;
    for (let i = 0; i < n; i++) {
      this.tA++;
      // ---------- motor: leitura reamostrada do PCM de combustão
      if (this.pos >= this.reproduzindo.length - 1) {
        this.pos -= (this.reproduzindo.length - 1);
        if (this.pos < 0) this.pos = 0;
        if (this.fila.length > 0) {
          this.reproduzindo = this.fila.shift();
          this.tocou++;
          if (this.tele.length) this.port.postMessage({ type: 'telemetry', info: this.tele.shift() });
        } else {
          this.perdidos++;
          this.pos = this.reproduzindo.length - 1;   // segura a última amostra (não rebobina)
        }
      }
      const pc = this.reproduzindo;
      const i0 = Math.floor(this.pos), fr = this.pos - i0;
      const a0 = pc[i0] !== undefined ? pc[i0] : 0;
      const b0 = pc[i0 + 1] !== undefined ? pc[i0 + 1] : a0;
      let v = a0 + (b0 - a0) * fr;
      this.pos += this.ratio;

      // ---------- cadeia do motor
      v = this.dc.run(v);
      v = this.eqGrave.run(v);
      v = this.eqMedio.run(v);
      v = this.eqPresenca.run(v);
      if (m.harm > 0) {
        // fundamental ausente: retifica a banda grave e devolve os harmônicos na faixa audível
        const baixo = this.corteBaixo.run(v);
        const harm = this.harmLp.run(Math.abs(baixo));
        v = v * m.grave + harm * m.harm * 2.2;
        v = this.hpSaida.run(v);
      }
      // saturação (é o que dá "grão" de escape em vez de senoide)
      v = Math.tanh(v * drive) / dTanh;

      // envelope + limitador (o mesmo desenho que já se mostrou estável no lab)
      const av = v < 0 ? -v : v;
      this.env = av > this.env ? av : this.env * 0.99988;
      const thr = this.modo === 'fone' ? 0.96 : 0.90;
      const alvoG = this.env > thr ? thr / this.env : 1;
      this.ganho = alvoG < this.ganho ? alvoG : this.ganho * 0.995 + alvoG * 0.005;
      v *= this.ganho;

      // lenta: medido na gravação do dono (pico 0,13 em lenta contra 0,78 em carga)
      const alvoLift = (this.env > 0.004 && this.env < 0.15) ? Math.min(8.0, 0.15 / this.env) : 1;
      this.levanta += (alvoLift - this.levanta) * 0.02;
      v *= this.levanta * volMotor;

      // duck suave quando entra mais camada (evita estalo de troca)
      this.duck += (1 - this.duck) * 0.004;
      v *= this.duck;

      // ---------- pneu: ruído filtrado, sem oscilador
      // MEDIDO (16/11, bancada/largada_som.py e onde_a_fisica_patina.js): a física publica
      // patinando=true em piscas de 2 ms separados por ~210 ms na 1ª marcha (a roda no
      // limite de aderência). Sem hangover o canto viraria metralhadora de chirps; com
      // hangover de 240 ms (maior que o intervalo) ele vira UM canto só, do tranco até o
      // pneu agarrar. O alvo fica com o último valor comandado e a queda é de 120 ms.
      if (alvoCanto > 0) { this.cantoAlvoUlt = alvoCanto; this.patMs = this.SEGURA_MS; }
      else if (this.patMs > 0) this.patMs = Math.max(0, this.patMs - 1000 / this.sr);
      const alvoEnv = this.patMs > 0 ? this.cantoAlvoUlt : 0;
      this.canto += (alvoEnv - this.canto) * (alvoEnv > this.canto ? this.kCantoSobe : this.kCantoDesce);
      if (this.canto > 0.10) {
        if (this.cantoIni < 0) { this.cantoIni = this.tA; this.cantoRpm = Math.round(this.est.rpm); }
        this.cantoMs += 1000 / this.sr;
      } else if (this.cantoIni >= 0) {
        this.cantoIni = -1;
      }
      this.seed = rnd(this.seed);
      const ruido = (this.seed / 4294967296) * 2 - 1;
      let pneu = 0;
      if (this.canto > 0.001) {
        const q = this.pn3.run(ruido);
        pneu = this.pn1.run(q) * 1.0 + this.pn2.run(q) * 0.45;
        // tremor de 7 Hz: borracha pulando, não zumbido
        const tremor = 0.78 + 0.22 * Math.sin(this.contador * 0.0009 * 7);
        // MEDIDO (16/11 13:1x): com 0,42 o ataque do canto na largada do carro único saía a
        // -22,0 dBFS e +7,0 dB na banda 900-2600 Hz; o piso do evento é +9. Com 0,47 o ataque
        // vai a ~-21 dBFS / +8 dB e o pico do mix fica abaixo de 0,70 (medido 0,60 com 0,42).
        pneu *= this.canto * tremor * 0.47 * this.vol.pneu;
        pneu *= m.pneu;
      }

      // ---------- torcida: duas bandas de ruído com envelope lento (gente, não tom)
      this.torcidaEnv += (alvoTorcida - this.torcidaEnv) * 0.00008;
      if (this.torcidaPico > 0) {                       // o grito do verde
        this.torcidaPico *= 0.9993;
        this.torcidaEnv = Math.max(this.torcidaEnv, 0.35 * this.torcidaPico);
        if (this.torcidaPico < 0.01) this.torcidaPico = 0;
      }
      this.seed = rnd(this.seed);
      const r2 = (this.seed / 4294967296) * 2 - 1;
      const voz = this.voz.run(r2) + this.voz2.run(r2) * 0.35;
      // Nível da torcida MEDIDO (bancada/largada_som.py, 16/11): com 0,055 a voz saía a
      // -36,6 dBFS contra -14,5 dBFS do motor, ou seja 22 dB abaixo — não se ouve em falante
      // de celular, o grito do verde não existe. Com 0,13 a voz sobe para ~-28 dBFS (14 dB
      // sob o motor): aparece no celular e ainda não disputa com a combustão. Pico do mix
      // medido 0,63 -> 0,68 de fundo de escala, sem clipar.
      const torcida = voz * this.torcidaEnv * 0.13 * this.vol.torcida;

      // ---------- pista: vento/rolagem muito baixo, proporcional à velocidade
      const alvoPista = Math.min(1, this.est.v / 40) * 0.5;
      this.pistaEnv += (alvoPista - this.pistaEnv) * 0.0005;
      this.seed = rnd(this.seed);
      const r3 = (this.seed / 4294967296) * 2 - 1;
      const pista = this.pistaLp.run(r3) * this.pistaEnv * 0.09 * this.vol.ambiente;

      let s = v + pneu + torcida + pista;
      if (this.est.quebrado) s *= 0.55;           // motor quebrado: cai o volume, entra chiado
      if (s > 1.1) s = 1.1; else if (s < -1.1) s = -1.1;
      ch0[i] = s;
      if (ch1) ch1[i] = s;
      if (av > pico) pico = av;
    }
    this.nivel = this.nivel * 0.9 + pico * 0.1;
    if (tIni) {
      const ms = performance.now() - tIni;
      this.custoMs = this.custoMs * 0.95 + ms * 0.05;
      if (ms > this.custoMax) this.custoMax = ms;
    }
    return true;
  }
}

registerProcessor('som-player', SomPlayer);

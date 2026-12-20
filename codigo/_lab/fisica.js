// fisica.js — nucleo de fisica do arrancadão, isolado do DOM.
// Nada de tela, nada de WASM: so motor, embreagem, cambio, roda, pneu e carro.
// Roda igual no navegador e no Node (teste automatico).

// arrasto aerodinamico com Cd e area da ficha do carro (fonte de fabrica)
function _arrasto(c, v) {
  const cd = (c.cd !== undefined) ? c.cd : 0.34;
  const area = (c.area !== undefined) ? c.area : 2.06;
  return 0.5 * 1.225 * cd * area * v * v;
}

// os CARROS vivem em carros/<id>.js (um carro = um arquivo); aqui so se importa o registro
import { CARROS, montaCarro } from './carros/index.js';
export { CARROS };

const TAU = Math.PI * 2;

function torqueEm(carro, rpm) {
  const c = carro.curva;
  if (rpm <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++) {
    if (rpm <= c[i][0]) {
      const [r0, t0] = c[i - 1], [r1, t1] = c[i];
      return t0 + (t1 - t0) * (rpm - r0) / (r1 - r0);
    }
  }
  return c[c.length - 1][1];
}

// aderencia x escorregamento com PATAMAR (pneu real tem pico chato, nao agulha).
// 0-5%: sobe rapido | 5-20%: patamar no pico | acima: cai ate o valor de derrapagem.
function muDe(carro, slip) {
  const s = Math.abs(slip);
  const pico = carro.mu, liso = carro.mu_liso;
  // RIGIDEZ LONGITUDINAL: pneu radial chega perto do pico com ~2% de escorregamento.
  // Antes a rampa ia ate 5% e em regime (slip ~0) a forca ia a ZERO -> carro nao andava.
  if (s <= 0.02) return pico * Math.min(1, s / 0.007);
  if (s <= 0.20) return pico;
  const queda = Math.min(1, (s - 0.20) / 0.55);
  return pico - (pico - liso) * queda;
}

export function criarEstado(idCarro = 'corvette', opcoes = {}) {
  // montaCarro aplica as pecas instaladas (catalogo) sobre o chassi do arquivo do carro
  const carro = montaCarro(idCarro, opcoes.pecas || {});
  return {
    carro,
    rpm: carro.idle, wRoda: 0, v: 0,
    marcha: 1, pedal: 0, embreagem: 1,   // embreagem: 1 = pisada (aberta), 0 = solta
    ignicao: true, corteCombustivel: 0,
    dano: { motor: 0, cambio: 0, embreagem: 0 }, arrebentou: null, rpmQuebrou: 0, sobreGiro: 0,
    Tclt: 0, Fx: 0, slip: 0, aAnt: 0,
  };
}

export function passo(st, dtTotal) {
  const c = st.carro;
  // SUB-PASSO FIXO DE 4 ms (aqui e seguro: a funcao so mexe no estado)
  const n = Math.max(1, Math.min(16, Math.ceil(dtTotal / 0.004)));
  const dt = dtTotal / n;
  for (let k = 0; k < n; k++) passoUm(st, c, dt);
  return st;
}

function passoUm(st, c, dt) {
  const rel = st.marcha > 0 ? c.marchas[st.marcha - 1] * c.final : 0;
  const wEng = st.rpm * TAU / 60;

  // PARTIDA: o arranque gira o motor (giro baixo, pulsando) por ~0,8 s
  if (st.partindo > 0) {
    st.partindo -= dt;
    st.tPartida = (st.tPartida || 0) + dt;
    // arranque: ~220 rpm com pulsos de compressao (4 por volta num V8)
    const pulso = Math.sin(st.tPartida * 2 * Math.PI * 9) * 35;
    st.rpm = Math.max(0, 215 + pulso + (1 - st.partindo / 0.8) * 60);
    st.v = Math.max(0, st.v - (_arrasto(c, st.v) + 0.015 * c.massa * 9.81) / c.massa * dt);
    st.wRoda = st.v / c.roda;
    st.Tclt = 0; st.Fx = 0;
    if (st.partindo <= 0) { st.ignicao = true; st.rpm = c.idle * 1.7; st.tPartida = 0; st.flare = 5; }   // pega alto e assenta
    return;
  }
  // MOTOR MORTO: nada gira, nada transmite. O carro so rola.
  if (!st.ignicao) {
    st.rpm = 0; st.Tclt = 0; st.Fx = 0; st.slip = 0;
    // ARREBENTADO COM MARCHA ENGATADA: o virabrequim travou e as rodas travam junto
    // (o carro arrasta em vez de rolar — medido ~0,85 g de desaceleracao)
    const _trav = (st.arrebentou === 'motor' && st.marcha > 0) ? 8.4 : 0;
    st.v = Math.max(0, st.v - (_arrasto(c, st.v) + 0.015 * c.massa * 9.81) / c.massa * dt - _trav * dt);
    st.wRoda = st.v / c.roda;
    return;
  }
  // --- capacidade da embreagem pela posicao do pedal (ponto de mordida em 45%) ---
  const PONTO = 0.45;
  const acopla = Math.max(0, Math.min(1, (PONTO - st.embreagem) / PONTO));
  const Tcap = c.Tcap_max * Math.pow(acopla, 1.6);

  // --- motor: torque pela curva, corte quando passa do limite ---
  let Teng = st.ignicao ? torqueEm(c, st.rpm) * st.pedal : 0;
  // FREIO-MOTOR: com o pe fora e o motor sendo arrastado pelas rodas, ele RESISTE
  // (bombeamento + atrito + compressao). Sem isto o carro "planava" eternamente.
  if (st.pedal < 0.05 && st.rpm > c.idle * 1.05) {
    // FREIO-MOTOR: arraste de bombeamento + atrito + compressao, crescendo com o giro.
    // Calibrado contra o mundo real (Corvette C6 Z06, 120 km/h, pe fora): 2a ~0,17 g,
    // 4a ~0,08 g, 6a ~0,05 g. Antes era 0,018 (0,30 g na 2a = 1,8x forte demais).
    Teng -= (25 + 0.009 * st.rpm) * (st.rpm / c.idle > 1.2 ? 1 : (st.rpm / c.idle - 1) * 5);
  }
  // CONTROLE DE TRACAO (modos sem embreagem): corta torque quando o pneu passa do alvo
  if (st.tc) {
    const _alvo = c.slip_pico || 0.12;
    const _slipAgora = (st.wRoda * c.roda - st.v) / Math.max(st.v, 0.8);
    st.slipTC = (st.slipTC === undefined) ? _slipAgora : st.slipTC + (_slipAgora - st.slipTC) * 0.25;
    if (st.slipTC > _alvo) {
      // reducao exponencial: quanto mais longe do pico, mais torque sai
      const k = Math.max(0.40, Math.min(1, Math.exp(-2.2 * (st.slipTC - _alvo))));
      Teng *= k;
      st.tcAtivo = true;
    } else st.tcAtivo = false;
  }
  // CORTE COM HISTERESE: antes cortava 80 ms e ja voltava, entao batia seco no limite
  // (270 rpm de vaivem por quadro, ponteiro tremendo e som pipocando). Agora so volta
  // quando o giro CAIU 150 rpm abaixo do corte.
  if (st.rpm >= c.corte) { Teng = 0; st.corteCombustivel = 0.10; }
  else if (st.corteCombustivel > 0) {
    st.corteCombustivel -= dt;
    if (st.rpm > c.corte - 150) Teng = 0;
  }

  // --- embreagem: transmite por atrito Coulomb (limitado pela capacidade) ---
  const wRodaEng = rel > 0 ? st.wRoda * rel : 0;
  const escorreg = wEng - wRodaEng;
  let Tclt = 0;
  if (rel > 0 && Tcap > 0) {
    // EMBREAGEM = ATRITO COULOMB: satura na capacidade com escorregamento minimo.
    // Antes era proporcional (escorreg*2,5): para passar 600 N.m precisava de 240 rad/s
    // de diferenca = 2.300 rpm de erro entre motor e roda em 6a. Era o bug de fundo.
    Tclt = Tcap * Math.tanh(escorreg / 0.8);
  }
  st.Tclt = Tclt;

  // --- motor: aceleracao angular propria ---
  const wEngNova = wEng + ((Teng - Tclt) / c.I_motor) * dt;
  // motor nao cai abaixo da lenta: o volante e o controle de marcha lenta seguram
  // SEM PROTEÇÃO CONTRA MORTE: se o motor for arrastado abaixo da lenta,
  // ele AFUNDA (bog) — e se cair abaixo de ~350 rpm, morre.
  // A RODA pode arrastar o motor ACIMA do corte: cortar injecao nao segura motor arrastado.
  // O teto aqui e 1,6x apenas para o numero nao explodir; o que vale e o dano abaixo.
  st.rpm = Math.min(c.corte * 1.6, Math.max(0, wEngNova * 60 / TAU));
  // em automatico/DCT a lenta e sustentada (conversor/DCT nao deixa o motor cair)
  if (c.modos && c.modos.automatico && st.ignicao && st.rpm < c.idle) st.rpm = c.idle;

  // ===== OVER-REV MECANICO (erro de marcha) =====
  // Bater no cortador e normal e nao danifica. O que danifica e a RODA obrigar o motor
  // a girar acima do corte: isso e reduzida impossivel / embragueaco. Cobra motor e
  // embreagem; passando de 15% acima do corte o motor ARREBENTA na hora.
  const _rpmRodaForcado = (rel > 0 && acopla > 0.85) ? st.wRoda * rel * 60 / TAU : 0;
  st.sobreGiro = 0;
  // SO-ROTACAO SO DANIFICA QUANDO E MECANICA (reducao/cavalheiro), NAO EM PATINACAO:
  // com o pe no fundo o cortador governa; quem destroi e a roda ARRASTANDO o motor
  // com o pedal aliviado. Sem esta guarda, queimar pneu em 1a "arrebentava" o motor.
  if (st.ignicao && _rpmRodaForcado > c.corte * 1.06 && st.pedal < 0.35) {
    const ex = (_rpmRodaForcado - c.corte * 1.06) / (c.corte * 0.10);
    st.dano.motor = Math.min(100, st.dano.motor + ex * 55 * dt);
    st.dano.embreagem = Math.min(100, st.dano.embreagem + ex * 30 * dt);
    st.sobreGiro = _rpmRodaForcado;
    if (_rpmRodaForcado > c.corte * 1.15 || st.dano.motor >= 100) {
      st.ignicao = false; st.arrebentou = 'motor';
      st.rpmQuebrou = Math.round(_rpmRodaForcado);
      st.dano.motor = 100; st.dano.embreagem = Math.max(st.dano.embreagem, 50);
    }
  }
  // Morte exige: giro arrastado + SEM acelerador + embreagem acoplada por tempo
  // AFOGANDO: trava o estado quando o giro cai arrastado (nao depende de cada quadro)
  // TREMM TRAVADO: embreagem fechada + roda girando = o motor e ARRASTADO ao giro da roda
  // (antes, soltar a embreagem em 1a matava o motor a 2 km/h). Motor que cai ao giro da roda
  // tambem trava (sinal de que a embreagem mordeu e quem manda agora e o pneu).
  const _rpmRodaTrav = (rel > 0) ? st.wRoda * rel * 60 / TAU : 0;
  const _travouAgora = (acopla > 0.85 && rel > 0 &&
    (_rpmRodaTrav >= 400 || (st.wRoda > 0.5 && (wEngNova * 60 / TAU) <= _rpmRodaTrav)));
  st.travado = !!_travouAgora;
  // NAO sobrescrever o giro aqui: se o giro vira = giro da roda, o escorregamento do
  // conjunto zera e o freio-motor DESAPARECE (medido: 1,74 -> 0,45 m/s2 na 2a). O travado
  // serve so para o motor nao ser declarado morto enquanto o pneu o gira.

  // AFOGAR exige que NINGUEM esteja girando o motor: com o trem travado quem gira e a roda,
  // e um motor sendo arrastado pelo pneu nao esta morrendo.
  const _girandoPelaRoda = st.travado || _rpmRodaTrav > c.idle * 0.55;
  // AUTOMATICO/DCT NAO AFoga: conversor e embreagem da DCT mantem a lenta e o carro
  // creepa. Sem esta guarda o carro "morria" descendo o giro em 1a no automatico.
  const _autoCaixa = !!(c.modos && c.modos.automatico);
  const _podeAfogar = (acopla > 0.5 && st.pedal < 0.15 && st.v < 8 && !_girandoPelaRoda && !_autoCaixa);
  if (!st.afogando && st.rpm < c.idle * 0.72 && _podeAfogar) st.afogando = true;
  if (st.afogando && (_girandoPelaRoda || !(acopla > 0.4 && st.pedal < 0.25))) { st.afogando = false; st.tMorrendo = 0; }
  st.tMorrendo = st.afogando ? (st.tMorrendo || 0) + dt : 0;
  const _arrastado = st.afogando;
  // ENGASGO: enquanto afoga, o motor LUTA — giro oscila, explode, quase pega, e so entao morre
  if (_arrastado && st.tMorrendo > 0 && st.ignicao) {
    const t = st.tMorrendo;
    const luta = 1 - Math.min(1, t / 1.1);
    // pulsos irregulares de combustao (quanto mais afogado, mais fracos e espacados)
    const pulso = Math.sin(t * 2 * Math.PI * 13) * 90 * luta + Math.sin(t * 2 * Math.PI * 5.3) * 45 * luta;
    st.rpm = Math.max(260, st.rpm * 0.55 + (520 + pulso) * 0.45);
    if (t > 1.1 && st.ignicao) {   // 1,1 s engasgando = morre de vez
      st.ignicao = false;   // morreu — precisa dar partida de novo
      st.rpm = 0;
    }
  }

  // --- carro e roda ---
  if (rel > 0) {
    // EMBREAGEM FECHADA = LIGACAO RIGIDA. Com o pedal solto a embreagem nao escorrega:
    // motor e roda giram juntos. Sem isto o atrito Coulomb vira ciclo-limite na
    // desaceleracao (Tclt alternando +700/-700 N.m, Fx invertendo de sinal e o sensor
    // de tracao piscando freneticamente ao voltar a marcha).
    if (acopla > 0.85 && st.v > 1.0 && st._spin !== true) {   // PATINANDO nao trava: o cortador governa
      st.rpm = Math.min(c.corte * 1.6, Math.max(c.idle * 0.5, st.wRoda * rel * 60 / TAU));
      Tclt = Teng; st.Tclt = Tclt;
    }
    const Fz = c.massa * 9.81 * c.dist_peso + c.massa * Math.max(0, st.aAnt) * 0.28;
    const Fgrip = muDe(c, st.slip) * Fz;
    const Freso = _arrasto(c, st.v) + 0.015 * c.massa * 9.81;
    // ===== PNEU POR EQUILIBRIO DE TORQUE (estavel em qualquer taxa) =====
    // Antes: Fx vinha do escorregamento instantaneo e a roda integrava o torque da
    // embreagem com inercia de 2,5 kg.m2 -> a roda passava do ponto, o escorregamento
    // invertia de sinal e o carro vibrava (ESCREG -111/+27, sensor piscando, som
    // pipocando). Medido: 119 de 150 quadros com inversao.
    // Agora: a forca no pneu e o que o eixo PEDE. Se cabe na aderencia, o pneu entrega
    // e o carro anda. Se nao cabe, o pneu entrega o maximo e o excedente gira a roda
    // (patinacao de verdade). Sem realimentacao rigida, sem oscilacao.
    const _Ief = c.I_roda + c.massa * c.roda * c.roda;   // inercia de rodar o carro no pneu
    const TemEixo = Tclt * rel * 0.92;
    const Fdem = TemEixo / c.roda;
    // LAUNCH CONTROL: no modo borboleta/DCT, segurar Shift na largada modula a embreagem
    // e limita o torque ao que o pneu aguenta — e o controle de tracao que o dono pediu
    // (a Ferrari sai sem patinar com todos os controles desligados).
    if (st.launch && st.v * 3.6 < 60) {
      const _Fcap = Fgrip * 0.92;
      const _TcapEixo = _Fcap * c.roda / Math.max(0.001, rel * 0.92);
      if (Tclt > _TcapEixo) Tclt = _TcapEixo;
      st.Tclt = Tclt;
    }
    const _spinAnt = st._spin === true;
    const _limiar = _spinAnt ? Fgrip * 0.90 : Fgrip;   // histerese: nao alterna no limite
    if (Math.abs(Fdem) <= _limiar) {
      st.Fx = Fdem;                                   // colado: entrega o que pedem
      // roda acompanha o carro SEM degrau: quando o pneu volta a agarrar, a roda estava
      // patinando acima da velocidade do carro. Cravar de uma vez dava um salto de giro
      // (conta-giros tremendo na subida, em todos os cambios, ate ~140 km/h).
      st.wRoda += (st.v / c.roda - st.wRoda) * Math.min(1, dt / 0.12);
      st.slip = Math.max(-1, Math.min(1, (Fdem / Math.max(1, Fgrip)) * 0.06));
      st._spin = false;
    } else {
      st.Fx = Math.sign(Fdem) * Fgrip;                // patinando: no limite do pneu
      const sobra = (Math.abs(Fdem) - Fgrip) * c.roda;
      st.wRoda = Math.max(0, st.wRoda + (sobra / _Ief) * dt);   // excedente gira a roda (fisica pura)
      // a roda nao passa do giro que o motor aguenta: o cortador governa a patinacao
      const _wMax = (c.corte * 1.15) * TAU / 60 / (rel || 1);
      if (st.wRoda > _wMax) st.wRoda = _wMax;
      st.slip = Math.max(-1, Math.min(1, (st.wRoda * c.roda - st.v) / Math.max(st.v, 0.8)));
      st._spin = true;
    }

    // CREEP DO AUTOMATICO/DCT: conversor (ou embreagem da DCT) empurra o carro devagar
    // com o pe fora e segura a lenta. Sem isto o carro morria em 1a a 1 km/h no automatico.
    if (c.modos && c.modos.automatico && st.marcha > 0 && st.pedal < 0.08 && st.v < 4.5) {
      const _creep = 0.075 * c.massa * 9.81;   // ~1.100 N: o empurrao de lenta do conversor
      st.Fx += _creep;
      if (st.rpm < c.idle) { st.rpm = c.idle; }
    }

    // carro: anda pela forca do pneu menos resistencias
    const a = (st.Fx - Freso) / c.massa;
    st.aAnt = a;
    st.v = Math.max(0, st.v + a * dt);

    // JANELA SEGURA DE GIRO: ate que rpm da para cravar o pe sem patinar
    {
      const _relJ = st.marcha > 0 ? c.marchas[st.marcha - 1] * c.final : 0;
      if (_relJ <= 0) { st.rpmSeguro = c.corte; }
      else {
        let seguro = 0;
        for (let r = c.idle; r <= c.corte; r += 50) {
          const forca = (torqueEm(c, r) * _relJ * 0.92) / c.roda;
          if (forca > Fgrip) break;
          seguro = r;
        }
        st.rpmSeguro = seguro;
      }
      st.podeCravar = st.rpmSeguro >= c.corte;
    }
  } else {
    // PONTO MORTO / EMBREAGEM ABERTA: o motor gira SOZINHO.
    // Aqui a inercia e a unica coisa que segura o giro — e por isso
    // que esta parte define o "peso" do motor no ouvido.
    // CARGA PARCIAL NAO E LINEAR: pedal^1,25 (o acelerador entrega pouco no comeco e muito
    // no fim). Sem isto, 15% de pe ja levava o motor ao corte.
    let TengLivre = st.ignicao ? torqueEm(c, st.rpm) * Math.pow(st.pedal, 1.25) * 0.45 : 0;
    // CORTE DE GIRO TAMBEM EM NEUTRO (antes o giro travava no teto, parecia acelerador travado)
    if (st.rpm >= c.corte) { TengLivre = 0; st.corteCombustivel = 0.16; }
    else if (st.corteCombustivel > 0) {
      st.corteCombustivel -= dt;
      if (st.rpm > c.corte - 150) TengLivre = 0;   // histerese tambem em ponto morto
    }
    // no corte a borboleta segue aberta: bombeamento forte = o giro QUICA (e o escape estala)
    // ATRITO/BOMBEAMENTO SEMPRE PRESENTE: era 6 N.m com o pe entre 0,05 e 0,90 — o motor
    // nao caia com o pe e o giro ficava no corte (medido 6.767 rpm a 15% de pe). Agora a
    // resistencia cresce com o giro e existe em todo pedal: cada pedal tem seu giro de
    // equilibrio, que e o que permite SEGURAR o giro com toquinhos.
    // ATRITO/BOMBEAMENTO do motor livre: este e o numero que faz o TOQUINHO funcionar.
    // Mapa medido na tarde de referencia: pedal 0,38 -> 3.208 rpm; 0,44 -> 4.411;
    // 0,57 -> 5.798; 0,64 -> 6.314. Para isso o atrito tem de crescer mais rapido com o
    // giro (0,030) e o piso tem de ser 30, senao o meio do pedal vira um penhasco.
    const atrito = (st.corteCombustivel > 0) ? 75 : (22 + 0.022 * st.rpm);
    const wLivre = wEng + ((TengLivre - atrito) / c.I_motor) * dt;
    const _flare = Math.max(0, (st.flare || 0) / 5);
    if (st.flare > 0) st.flare -= dt;
    const _piso = c.idle * (1 + 0.55 * _flare * _flare);   // pega alto e assenta em ~1,6 s
    st.rpm = Math.max(_piso, Math.min(c.corte + 150, wLivre * 60 / TAU));
    st.v = Math.max(0, st.v - (_arrasto(c, st.v) + 0.015 * c.massa * 9.81) / c.massa * dt);
    st.wRoda = (rel > 0) ? st.v / c.roda : st.wRoda;
  }
}

// piloto automatico: feedforward pela ADERENCIA (patamar) + correcao no escorregamento.
// embreagem = posicao do PEDAL (1 = pisado/desacoplado, 0 = solto).
export function pilotoLargada(st, dt = 1 / 60, ganho = 40) {
  const c = st.carro;
  if (st.emTroca > 0) { st.emTroca -= dt * 60; return st; }
  if (st.v * 3.6 > 45) { st.embreagem = 0; st.pedal = 1; return st; }   // fase B: acoplado
  const rel = st.marcha > 0 ? c.marchas[st.marcha - 1] * c.final : 1;
  const Fz = c.massa * 9.81 * c.dist_peso + c.massa * Math.max(0, st.aAnt) * 0.28;
  const muAtual = muDe(c, st.slip);
  const Fgrip = muAtual * Fz;
  const Tff = (Fgrip * c.roda) / (rel * 0.92);          // torque que o pneu aguenta
  const erroSlip = 0.14 - Math.min(1, Math.abs(st.slip));
  const Tpedido = Tff * (1 + erroSlip * 0.8);            // ajuste fino no escorregamento
  const acopla = Math.min(1, Math.pow(Math.max(0.02, Tpedido) / c.Tcap_max, 1 / 1.6));
  st.embreagem = Math.max(0, Math.min(0.45, 0.45 * (1 - acopla)));
  st.pedal = 1;
  return st;
}

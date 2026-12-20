// BANCADA DO TREM DE FORCA — modelo novo, isolado do laboratorio.
// Decisoes de projeto (nao voltar atras sem medir):
//  1) Integracao interna a 1 kHz. Embreagem e roda tem constantes de milissegundos;
//     a 60 Hz o acoplamento vira oscilacao (era a causa de Fx inverter de sinal).
//  2) Embreagem com 3 estados explicitos: ABERTA / ESCORREGANDO / TRAVADA.
//     Nada de tanh com clamp — era o que trocava de estado a cada quadro.
//  3) TRAVADA = UM CORPO. Motor e roda giram juntos; a inercia do motor entra refletida
//     pelo quadrado da reducao. Antes o motor era integrado sozinho e ficava parado no giro
//     enquanto o carro desacelerava: o escorregamento crescia, a embreagem "arrebentava" de
//     um quadro para o outro e a forca no pneu invertia (+1.109 / -744). Era o tranco.
//  4) Na patinagem, o EXCEDENTE gira a roda (inercia da roda, +motor se travado). Antes usava
//     a inercia efetiva do carro inteiro e a roda nunca subia de giro — o carro saia patinando
//     a 42 km/h em vez de 50.
//  5) Valvula de marcha lenta entrega TORQUE (nao forca rpm): e o que faz a 1a sair sozinha.

export const TAU = 2 * Math.PI;

export function estadoInicial(carro, marcha = 0) {
  return {
    rpm: carro.idle, wEng: carro.idle * TAU / 60,
    wRoda: 0, v: 0, marcha,
    pedal: 0, embreagem: 0,          // embreagem: 0 = solta (fechada), 1 = pisada (aberta)
    embAtual: 1,                     // engate REAL da embreagem (0..1): o pedal manda o alvo,
                                     // o engate anda a uma taxa — soltar de uma vez nao aplica
                                     // 900 Nm no primeiro milissegundo (era o que afogava o motor)
    ignicao: true, corte: 0,
    Fx: 0, slip: 0, Tclt: 0, ax: 0, idleI: 0, estadoEmb: 'ABERTA',
    dano: { motor: 0, cambio: 0, embreagem: 0 },
  };
}

function torqueMotor(c, rpm) {
  const cv = c.curva;                       // [[rpm, Nm], ...] de fabrica
  if (rpm <= cv[0][0]) return cv[0][1];
  for (let i = 1; i < cv.length; i++) {
    if (rpm <= cv[i][0]) {
      const [r0, t0] = cv[i - 1], [r1, t1] = cv[i];
      return t0 + (t1 - t0) * (rpm - r0) / (r1 - r0);
    }
  }
  return cv[cv.length - 1][1];
}

function muPneu(c, slip) {
  const s = Math.abs(slip);
  if (s <= c.slip_pico) return c.mu * (s / c.slip_pico);      // rampa linear ate o pico
  return c.mu - (c.mu - c.mu_liso) * Math.min(1, (s - c.slip_pico) / 0.6);
}

const PONTO_MORDIDA = 0.45;

// Roda + pneu + carro. J_roda = inercia que o eixo carrega (roda; +motor se travado).
// Devolve em st: Fx, slip, v, wRoda. Nao mexe no motor.
// O estado do PNEU manda no ramo, nao a forca pedida: roda girando muito mais rapido que o
// carro continua patinando ate o atrito cinetico baixar o giro. Antes a forca pedida pequena
// jogava a roda de 93 km/h para a velocidade do carro num unico passo (era o pulo de giro).
function rodaEPneu(st, c, Fdem, J_roda, dt) {
  const FzEst = c.massa * 9.81 * c.dist_peso;
  // TRANSFERENCIA DE PESO: acelerando, o eixo motriz ganha carga (m*a*h/L) — e' isso que faz
  // o carro de tracao traseira sair em 2 s em vez de 3 s. Sem transferencia a aderencia fica
  // presa na carga estatica e nenhum ajuste de torque resolve.
  const dz = (c.h_cg && c.entre_eixos) ? c.massa * (st.ax || 0) * c.h_cg / c.entre_eixos : 0;
  const Fz = Math.max(0.3 * FzEst, FzEst + dz);
  const Fres = 0.4 * st.v * st.v * 0.35 + 0.015 * c.massa * 9.81;
  const Fgrip = (st.dbg && st.dbg.pneu === false) ? 1e9 : muPneu(c, Math.max(-1, Math.min(1, st.slip))) * Fz;
  const slipAgora = st.v > 0.2 ? (st.wRoda * c.roda - st.v) / st.v : (st.wRoda > 1 ? 1 : 0);
  const patinando = Math.abs(slipAgora) > c.slip_pico * 1.6;

  // BANDA MORTA: perto de zero a forca troca de sinal e conta como inversao no sensor.
  // Fisicamente e' so o motor passando de freio a tracao — nao deve piscar.
  if (Math.abs(Fdem) < 45 && !patinando) {
    st.Fx = 0; st.slip = 0;
    st.v = Math.max(0, st.v + (-Fres / c.massa) * dt);
    st.wRoda = st.v / c.roda;
    st.ax = (-Fres / c.massa);
    return;
  }
  if (!patinando && Math.abs(Fdem) <= Fgrip) {
    // AGARROU: roda e carro sao UM corpo (a inercia da roda/motor entra dividida por R^2)
    st.Fx = Fdem;
    st.ax = (Fdem - Fres) / (c.massa + J_roda / (c.roda * c.roda));
    st.v = Math.max(0, st.v + st.ax * dt);
    st.wRoda = st.v / c.roda;
    st.slip = (Fdem / Math.max(1, Fgrip)) * c.slip_pico * 0.5;
    return;
  }
  // PATINOU (ou ja vinha patinando): o pneu entrega o atrito cinetico ao carro e freia a roda;
  // a embreagem (e o motor, se travado) aceleram a roda. A roda tem inercia propria.
  const s = Math.sign(slipAgora) || 1;
  st.Fx = s * Fgrip;
  st.ax = (st.Fx - Fres) / c.massa;
  st.v = Math.max(0, st.v + st.ax * dt);
  const J = Math.max(0.5, J_roda);
  st.wRoda = Math.max(0, st.wRoda + (((Fdem - st.Fx) * c.roda) / J) * dt);
  st.slip = Math.max(-1, Math.min(1, (st.wRoda * c.roda - st.v) / Math.max(st.v, 1.0)));
}

// um passo de 1 ms
function passo1ms(st, c, dt) {
  const _dbg = st.dbg || {};
  const rel = st.marcha > 0 ? (c.marchas[st.marcha - 1] * c.final) : 0;
  const relEf = (rel > 0 && _dbg.caixa === false) ? c.final : rel;
  const atrito = 18 + 0.020 * st.rpm;                          // bombeamento + atrito

  // ---- motor: torque disponivel ----
  let Teng = torqueMotor(c, st.rpm) * Math.pow(st.pedal, 1.15) * (st.ignicao ? 1 : 0);
  if (st.corte > 0) { st.corte -= dt; Teng = 0; }
  if (st.rpm >= c.corte) { st.corte = 0.10; Teng = 0; }
  // VALVULA DE MARCHA LENTA com INTEGRAL (como uma ECU): o P sozinho estacionava no ponto onde
  // o torque iguala o atrito (giro abaixo do alvo e torque ZERO sobrando) — e o carro nao saia
  // sozinho em 1a. O integral guarda o torque necessario e devolve a lenta ao alvo.
  if (st.ignicao && st.pedal < 0.06) {
    const falta = c.idle * 1.02 - st.rpm;
    st.idleI = Math.max(0, Math.min(130, (st.idleI || 0) + falta * dt * 60));
    Teng += Math.min(150, st.idleI + Math.max(0, falta) * 2.0);
  } else {
    st.idleI = Math.max(0, (st.idleI || 0) - dt * 200);      // solta o integral com pe no pedal
  }

  // ---- embreagem: engate anda no tempo, depois decide o estado ----
  const alvoEngate = 1 - st.embreagem;
  const taxa = alvoEngate > st.embAtual ? 1 / 0.22 : 1 / 0.05;   // fecha em ~0,22 s, abre em 50 ms
  st.embAtual += Math.max(-taxa * dt, Math.min(taxa * dt, alvoEngate - st.embAtual));
  st.embAtual = Math.max(0, Math.min(1, st.embAtual));
  const capacidade = (_dbg.embre === false) ? c.Tcap
    : c.Tcap * Math.max(0, Math.min(1, (PONTO_MORDIDA - st.embreagem) / PONTO_MORDIDA)) * st.embAtual;
  const dw = st.wEng - st.wRoda * relEf;                       // >0 motor mais rapido
  const netoMotor = Teng - atrito;
  let travada = false, escorregando = false;
  if (rel > 0 && capacidade > 0) {
    const Tsinc = dw * c.I_motor / dt;                         // torque que zera o escorregamento
    if (Math.abs(Tsinc) <= capacidade && Math.abs(netoMotor) <= capacidade) travada = true;
    else escorregando = true;
  }
  st.estadoEmb = rel > 0 && capacidade > 0 ? (travada ? 'TRAVADA' : 'ESCORREGANDO') : 'ABERTA';
  // MODO CREPE: de pe fora, em giro de lenta, a embreagem nao entrega a capacidade — entrega o
  // que o motor consegue dar. Sem isto, 1a engatada com pe fora = 900 Nm contra um motor de
  // 34 Nm: o motor morria na hora e o carro nao saia sozinho (creep).
  const crepe = escorregando && st.pedal < 0.06 && st.ignicao && st.rpm < c.idle * 1.15 && dw > 0;

  if (travada) {
    // ---- UM CORPO: motor + roda + carro ----
    const Tclt = Math.max(-capacidade, Math.min(capacidade, netoMotor));
    st.Tclt = Tclt;
    const J_roda = c.I_roda + c.I_motor * relEf * relEf;      // inercia do motor refletida na roda
    rodaEPneu(st, c, (Tclt * relEf * 0.92) / c.roda, J_roda, dt);
    st.wRoda = Math.max(0, st.wRoda);
    st.wEng = st.wRoda * relEf;                               // travado = mesma velocidade
    st.rpm = Math.max(0, st.wEng * 60 / TAU);
  } else {
    // ---- ESCORREGANDO ou ABERTA: motor integra sozinho ----
    const Tclt = escorregando ? (crepe ? Math.max(0, Math.min(capacidade, netoMotor)) : capacidade * Math.sign(dw)) : 0;
    st.Tclt = Tclt;
    st.wEng += ((Teng - Tclt - atrito) / c.I_motor) * dt;
    st.rpm = Math.max(0, st.wEng * 60 / TAU);
    if (rel > 0 && capacidade > 0) {
      // a roda empurrada pela capacidade da embreagem; nao ha motor preso a ela
      rodaEPneu(st, c, (Tclt * relEf * 0.92) / c.roda, c.I_roda, dt);
    } else {
      const Fres = 0.4 * st.v * st.v * 0.35 + 0.015 * c.massa * 9.81;
      st.v = Math.max(0, st.v - (Fres / c.massa) * dt);
      st.wRoda = st.v / c.roda;
      st.Fx = 0; st.slip = 0;
    }
  }

  // ---- lenta em ponto morto e protecao contra apagar ----
  if (st.marcha === 0 && st.pedal < 0.06 && st.ignicao && st.rpm < c.idle) {
    st.rpm = Math.min(c.idle, st.rpm + (c.idle - st.rpm) * Math.min(1, dt * 3));
    st.wEng = st.rpm * TAU / 60;
  }
  if (st.rpm < 200 && st.pedal < 0.05) { st.ignicao = false; st.wEng = 0; st.rpm = 0; }
}

// passo externo: aceita qualquer dt e integra em degraus de 1 ms
export function passo(st, c, dtTotal) {
  const n = Math.max(1, Math.min(40, Math.ceil(dtTotal / 0.001)));
  const dt = dtTotal / n;
  for (let i = 0; i < n; i++) passo1ms(st, c, dt);
  return st;
}

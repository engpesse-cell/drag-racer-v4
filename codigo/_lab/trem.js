// BANCADA DO TREM DE FORCA — modelo novo, isolado do laboratorio.
// Decisoes de projeto (nao voltar atras sem medir):
//  1) Integracao interna a 1 kHz. Embreagem e roda tem constantes de milissegundos;
//     a 60 Hz o acoplamento vira oscilacao (era a causa de Fx inverter de sinal).
//  2) Embreagem com 3 estados explicitos: ABERTA / ESCORREGANDO / TRAVADA.
//     Nada de tanh com clamp — era o que trocava de estado a cada quadro.
//  3) Roda com inercia propria (2,5 kg.m2), nao a "inercia efetiva" do carro inteiro.
//  4) Curva de torque lida do mesmo mapa de fabrica.

export const TAU = 2 * Math.PI;

export function estadoInicial(carro, marcha = 0) {
  return {
    rpm: carro.idle, wEng: carro.idle * TAU / 60,
    wRoda: 0, v: 0, marcha,
    pedal: 0, embreagem: 0,          // embreagem: 0 = solta (fechada), 1 = pisada (aberta)
    ignicao: true, corte: 0,
    Fx: 0, slip: 0, Tclt: 0, estadoEmb: 'ABERTA',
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

// um passo de 1 ms
function passo1ms(st, c, dt) {
  // DEPURACAO: permite cortar variaveis. st.dbg.caixa=false -> sem escalonamento (rel = final)
  const _dbg = st.dbg || {};
  const rel = st.marcha > 0 ? (c.marchas[st.marcha - 1] * c.final) : 0;
  const relEf = (rel > 0 && _dbg.caixa === false) ? c.final : rel;

  // ---- motor ----
  let Teng = torqueMotor(c, st.rpm) * Math.pow(st.pedal, 1.15) * (st.ignicao ? 1 : 0);
  if (st.corte > 0) { st.corte -= dt; Teng = 0; }
  if (st.rpm >= c.corte) { st.corte = 0.10; Teng = 0; }
  else if (st.corte === 0 && st.rpm > c.corte - 150 && st.corteAnterior) Teng = 0;
  const atrito = 18 + 0.020 * st.rpm;                          // bombeamento + atrito
  if (st.pedal < 0.02 && st.rpm <= c.idle * 1.05) Teng = Math.max(Teng, 0);

  // ---- embreagem: 3 estados ----
  const _capBruta = c.Tcap * Math.max(0, Math.min(1, (PONTO_MORDIDA - st.embreagem) / PONTO_MORDIDA));
  const capacidade = (_dbg.embre === false) ? c.Tcap : _capBruta;   // DEPURACAO: sem embreagem
  let Tclt = 0;
  if (rel > 0 && capacidade > 0) {
    const wRodaNoMotor = st.wRoda * relEf;
    const dw = st.wEng - wRodaNoMotor;                          // >0 motor mais rapido
    const Tsinc = dw * c.I_motor / dt;                          // torque que zera o escorregamento em 1 ms
    if (Math.abs(Tsinc) <= capacidade && capacidade > Math.abs(Teng) * 0.8) {
      // TRAVADA: motor e roda giram juntos. O torque que passa e o TORQUE DO MOTOR
      // (limitado pela capacidade) — usar o torque de sincronismo aqui travava o eixo:
      // a embreagem segurava as duas pontas iguais e o carro nunca era empurrado.
      Tclt = Math.max(-capacidade, Math.min(capacidade, Teng - atrito));
      st.estadoEmb = 'TRAVADA';
    } else {
      Tclt = capacidade * Math.sign(dw);                        // ESCORREGANDO
      st.estadoEmb = 'ESCORREGANDO';
    }
  } else {
    st.estadoEmb = 'ABERTA';
  }
  st.Tclt = Tclt;

  // ---- motor: integracao ----
  st.wEng += ((Teng - Tclt - atrito) / c.I_motor) * dt;
  if (st.marcha === 0 && st.pedal < 0.02) st.wEng += (c.idle * TAU / 60 - st.wEng) * Math.min(1, dt * 3);
  st.rpm = Math.max(0, st.wEng * 60 / TAU);
  // GOVERNANDO A LENTA: com pe fora o motor nao pode cair abaixo da lenta (a valvula de
  // marcha lenta segura). Antes ele morria a 0,3 km/h com a 1a engatada.
  if (st.ignicao && st.pedal < 0.05 && st.rpm < c.idle) {
    Teng += Math.min(60, (c.idle - st.rpm) * 0.25);
    st.wEng = Math.max(st.wEng, c.idle * TAU / 60 * 0.98);
    if (st.rpm < c.idle * 0.98) st.rpm = c.idle * 0.98;
  }
  if (st.rpm < 200 && st.pedal < 0.05) { st.ignicao = false; st.wEng = 0; st.rpm = 0; }

  // ---- roda e pneu ----
  if (rel > 0) {
    const Fz = c.massa * 9.81 * c.dist_peso;
    const Fres = 0.4 * st.v * st.v * 0.35 + 0.015 * c.massa * 9.81;
    const _fg = muPneu(c, Math.max(-1, Math.min(1, st.slip))) * Fz;
    const Fgrip = (_dbg.pneu === false) ? 1e9 : _fg;   // DEPURACAO: sem limite de aderencia
    const Fdem = (Tclt * relEf * 0.92) / c.roda;      // forca que o eixo PEDE ao pneu
    // AGARROU (pedido cabe na aderencia): roda e carro sao UM corpo. Sem isto a roda
    // tem inercia propria de 2,5 kg.m2 e ultrapassa o carro a cada passo -> slip troca
    // de sinal -> Fx inverte (+9.484 / -13.400). Era o tremor todo.
    // BANDA MORTA: perto de zero a forca troca de sinal e conta como inversao no sensor.
    // Fisicamente e' so o motor passando de freio a tracao — nao deve piscar.
    if (Math.abs(Fdem) < 45) { st.Fx = 0; st.slip = 0; st.wRoda = st.v / c.roda; }
    else if (Math.abs(Fdem) <= Fgrip) {
      st.Fx = Fdem;
      st.v = Math.max(0, st.v + ((st.Fx - Fres) / c.massa) * dt);
      st.wRoda = st.v / c.roda;
      st.slip = (Fdem / Math.max(1, Fgrip)) * c.slip_pico * 0.5;
    } else {
      // PATINOU: o pneu entrega o maximo e o excedente gira a roda (inercia efetiva).
      const I_ef = c.I_roda + c.massa * c.roda * c.roda;
      const s = Fdem > 0 ? 1 : -1;
      st.Fx = s * Fgrip;
      st.wRoda = Math.max(0, st.wRoda + (((Math.abs(Fdem) - Fgrip) * c.roda / I_ef) * s) * dt);
      st.v = Math.max(0, st.v + ((st.Fx - Fres) / c.massa) * dt);
      st.slip = Math.max(-1, Math.min(1, (st.wRoda * c.roda - st.v) / Math.max(st.v, 1.0)));
    }
  } else {
    const Fres = 0.4 * st.v * st.v * 0.35 + 0.015 * c.massa * 9.81;
    st.v = Math.max(0, st.v - (Fres / c.massa) * dt);
    st.wRoda = st.v / c.roda;
    st.Fx = 0; st.slip = 0;
  }
}

// passo externo: aceita qualquer dt e integra em degraus de 1 ms
export function passo(st, c, dtTotal) {
  const n = Math.max(1, Math.min(40, Math.ceil(dtTotal / 0.001)));
  const dt = dtTotal / n;
  for (let i = 0; i < n; i++) passo1ms(st, c, dt);
  return st;
}

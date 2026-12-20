// ADAPTADOR: expoe o nucleo da bancada com a API que o laboratorio ja usa
// (criarEstado / passo), preservando os campos que a tela le.
import { estadoInicial, passo as passoNucleo, TAU } from './trem.js';

const CARROS = {
  corvette: {
    id: 'corvette', nome: 'Corvette C6 Z06', mr: 'engines/atg-video-2/07_gm_ls.mr',
    massa: 1421, roda: 0.34, dist_peso: 0.52, idle: 800, corte: 7000,
    I_motor: 0.55, I_roda: 2.5, Tcap: 900,   // LS7: virabrequim + volante (livre ~9.000 rpm/s)
    mu: 1.15, mu_liso: 0.95, slip_pico: 0.09,
    marchas: [2.66, 1.78, 1.30, 1.00, 0.74, 0.50], final: 3.42,
    curva: [[800, 420], [2000, 520], [3500, 600], [4800, 637], [6000, 590], [7000, 520]],
    modos: { automatico: false, manualH: true, borboleta: false, revMatch: false },
  },
  ferrari: {
    id: 'ferrari', nome: 'Ferrari 458 Italia', mr: 'engines/atg-video-2/08_ferrari_f136_v8.mr',
    massa: 1485, roda: 0.335, dist_peso: 0.48, idle: 850, corte: 9000,
    I_motor: 0.45, I_roda: 2.5, Tcap: 950,   // F136: virabrequim + volante (livre ~10.000 rpm/s)
    mu: 1.42, mu_liso: 1.05, slip_pico: 0.09,
    marchas: [3.00, 2.21, 1.63, 1.28, 1.05, 0.88, 0.74], final: 5.14,
    curva: [[850, 380], [2000, 460], [4000, 510], [6000, 540], [7500, 530], [9000, 470]],
    modos: { automatico: true, manualH: false, borboleta: true, revMatch: true },
  },
};

export { CARROS };

export function criarEstado(id = 'corvette', opts = {}) {
  const carro = CARROS[id] || CARROS.corvette;
  const st = estadoInicial(carro, 0);
  st.carro = carro;
  st.rpmSeguro = carro.corte;
  st.podeCravar = true;
  st.arrebentou = null;
  st.rpmQuebrou = 0;
  st.partindo = 0;
  st.flare = 0;
  st.launch = false;
  return st;
}

export function passo(st, dt) {
  return passoNucleo(st, st.carro, dt);
}

export function geometria(id) {
  const c = CARROS[id] || CARROS.corvette;
  return { corte: c.corte, marchas: c.marchas, final: c.final, roda: c.roda };
}

// _mede.js — quanto o PESO DO PILOTO muda a arrancada, medido na fisica real.
// Usa fisica.js do core (o mesmo que roda no jogo) + piloto.js (massa/CG do piloto).
// Uso: node _lab/piloto/_mede.js
var fs = require('fs');
var path = require('path');
var raiz = path.resolve(__dirname, '../..');
global.window = {};
require(path.join(__dirname, 'piloto.js'));
var PILOTO = global.window.PILOTO;
require(path.join(raiz, 'fisica.js'));
var F_core = global.window.Fisica;
require(path.join(__dirname, '../../fisica.js'));   // fork com o piloto somado certo
var F_fork = global.window.Fisica;
var Fisica = F_fork;

// ---- fichas reais do acervo (carros/hayabusa.js e _lab/carros/ferrari.js) ----
var VEIC = {
  busa: {
    classe: 'moto', nome: 'Hayabusa GSX1300R',
    cfg: {
      nome: 'busa', curva: [[1200, 58], [2000, 95], [3000, 120], [4500, 140], [6000, 148],
        [7000, 150], [8500, 142], [9700, 128], [11000, 108]],
      redline: 11000, massa: 264, cilindros: 4, mu: 1.35, slip_pico: 0.12,
      roda: 0.311, dist_peso: 0.52, h_cg: 0.55, entre_eixos: 1.48,
      viaUnica: true, largadaRev: 7500, cambioReal: true,
      marchas: [2.615, 1.937, 1.526, 1.285, 1.136, 1.043], final: 3.8119,
      I_motor: 0.10, I_roda: 0.42, Tcap_max: 238, cd: 1.00, area: 0.36
    }
  },
  ferrari: {
    classe: 'carro', nome: 'Ferrari 458 Italia',
    cfg: {
      nome: 'ferrari', curva: [[1000, 320], [2000, 400], [3000, 450], [4000, 470],
        [5000, 500], [6000, 520], [7000, 530], [8000, 500], [9000, 450]],
      redline: 9000, massa: 1485, cilindros: 8, mu: 1.30, roda: 0.335,
      dist_peso: 0.42, h_cg: 0.42, entre_eixos: 2.65, awd: false
    }
  }
};

function corrida(cfg, dist, F) {
  dist = dist || 402;
  F = F || Fisica;
  var carro = F.cria(cfg);
  carro.reinicia();
  var dt = 0.002, t = 0, et = null, trap = 0, t100 = null, maxRpm = 0, PASSOU = false;
  while (t < 40) {
    var ped = t > 0.05 ? 1 : 0;
    var alvo = null;
    if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > carro.cfg.trocaEm[carro.s.marcha - 1] &&
        carro.s.marcha < carro.cfg.marchas.length) {
      alvo = carro.s.marcha + 1; PASSOU = true;
    } else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
    carro.passo(dt, { pedal: ped, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    if (carro.s.rpm > maxRpm) maxRpm = carro.s.rpm;
    if (t100 === null && carro.s.v * 3.6 >= 100) t100 = t;
    if (et === null && carro.s.x >= dist) { et = t; trap = carro.s.v * 3.6; break; }
  }
  return { et: et, trap: trap, t100: t100, maxRpm: maxRpm };
}

var PESOS = [0, 55, 70, 85, 100, 120];
var secao = function (s) { console.log('\n' + s); };

// core = fisica.js de producao; fork = ../../fisica.js (caixa dimensionada pela massa da ficha)
Object.keys(VEIC).forEach(function (k) {
  var v = VEIC[k];
  var baseCore = corrida(v.cfg, 402, F_core);
  var baseFork = corrida(v.cfg, 402, F_fork);
  secao('=== ' + v.nome + ' — ET 402 m por peso de piloto ===');
  console.log('  core ET sem piloto: ' + baseCore.et.toFixed(3) + ' s | fork ET sem piloto: ' + baseFork.et.toFixed(3) + ' s');
  console.log('  piloto   massa   h_cg     ET core   dET core    ET fork   dET fork   0-100 fork');
  var ant = null;
  PESOS.forEach(function (p) {
    var f, cfg;
    if (p === 0) {
      f = { massa: v.cfg.massa, dist_peso: v.cfg.dist_peso, h_cg: v.cfg.h_cg };
      cfg = Object.assign({}, v.cfg);
    } else {
      var dados = PILOTO.normaliza({ peso: p, altura: 1.75, sexo: 'm' });
      f = PILOTO.fisica(v.cfg, dados, v.classe);
      cfg = Object.assign({}, v.cfg, { massa: f.massa, dist_peso: f.dist_peso, h_cg: f.h_cg });
    }
    cfg.massaBase = v.cfg.massa;                  // a caixa nao redimensiona com o piloto
    var rc = corrida(cfg, 402, F_core);
    var rf = corrida(cfg, 402, F_fork);
    console.log('  ' + String(p || '-').padStart(5) + '  ' +
      String(f.massa.toFixed(0)).padStart(5) + '  ' +
      f.h_cg.toFixed(3).padStart(6) + '  ' +
      rc.et.toFixed(3).padStart(8) + '  ' +
      ((rc.et - baseCore.et) >= 0 ? '+' : '') + (rc.et - baseCore.et).toFixed(3) + ' '.repeat(0) + (rc.et - baseCore.et >= 0 ? '  ' : ' ') +
      rf.et.toFixed(3).padStart(9) + '  ' +
      ((rf.et - baseFork.et) >= 0 ? '+' : '') + (rf.et - baseFork.et).toFixed(3) + '  ' +
      (rf.t100 ? rf.t100.toFixed(2) : '--'));
    if (p > 0) {
      if (ant !== null && rf.et <= ant) console.log('      !! ATENCAO: ET do fork nao subiu ao subir o peso');
      ant = rf.et;
    }
  });
});

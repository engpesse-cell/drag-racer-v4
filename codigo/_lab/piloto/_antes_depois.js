// Compara o MOTOR DE FISICA ANTES x DEPOIS das correcoes de 21/11 usando a FICHA REAL
// da Hayabusa (com largadaRev), nao o engines.json (que nao tem largadaRev e por isso
// deixa a moto cair no caminho de carro).
var fs = require('fs');
var dir = '/var/www/bancada/';
var backup = fs.readdirSync('/root/backups/bancada').filter(function (f) { return /^fisica\.js\.antes/.test(f); }).sort().pop();

function carrega(arq) {
  var w = {};
  var F = new Function('global', 'window', 'module', 'require', fs.readFileSync(arq, 'utf8') + '\n;return window.Fisica;');
  return F(global, w, module, require);
}

var BUSA = {
  nome: 'Hayabusa', cilindros: 4, redline: 11000, corte: 11000, idle: 1150,
  curva: [[2000, 55], [4000, 90], [7000, 118], [9500, 128], [11000, 120]],
  massa: 264, viaUnica: true, dist_peso: 0.52, roda: 0.311, h_cg: 0.60,
  largadaRev: 7500, entre_eixos: 1.480, cambioReal: true,
  marchas: [2.615, 1.937, 1.526, 1.285, 1.136, 1.043], final: 3.8119,
  I_motor: 0.10, I_roda: 0.42, Tcap_max: 238, mu: 1.35, slip_pico: 0.12,
  mu_liso: 0.95, cd: 1.00, area: 0.36, mu: 1.35
};
var FERRARI = {
  nome: 'Ferrari 458', cilindros: 8, redline: 9000, corte: 9000, idle: 900,
  curva: [[2000, 300], [4500, 420], [7000, 500], [9000, 470]],
  massa: 1485, dist_peso: 0.58, roda: 0.335, h_cg: 0.42, entre_eixos: 2.65,
  cambioReal: true, marchas: [3.08, 2.19, 1.63, 1.29, 1.03, 0.84, 0.69], final: 3.75,
  mu: 1.15, cd: 0.33, area: 1.95, I_motor: 0.22, I_roda: 2.6, Tcap_max: 900
};

function corrida(F, base, pilotoKg, dist) {
  var cfg = JSON.parse(JSON.stringify(base));
  cfg.massa = base.massa + pilotoKg;
  cfg.massaBase = base.massa;
  cfg.nitroHp = 0; cfg.nitroKg = 0;
  var carro = F.cria(cfg);
  carro.reinicia();
  var dt = 0.002, t = 0, dist = dist || 402, v100 = null, marchas = [1], maxRpm = 0, passou = false;
  while (t < 40) {
    var pedal = t > 0.05 ? 1 : 0, alvo = null;
    if (!passou && carro.s.emTroca <= 0 && carro.s.rpm > carro.cfg.trocaEm[carro.s.marcha - 1] &&
        carro.s.marcha < carro.cfg.marchas.length) { alvo = carro.s.marcha + 1; passou = true; }
    else if (passou && carro.s.emTroca <= 0) passou = false;
    carro.passo(dt, { pedal: pedal, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    if (carro.s.rpm > maxRpm) maxRpm = carro.s.rpm;
    if (marchas[marchas.length - 1] !== carro.s.marcha) marchas.push(carro.s.marcha);
    if (v100 === null && carro.s.v * 3.6 >= 100) v100 = t;
    if (carro.s.x >= dist) break;
  }
  return { et: +t.toFixed(3), v: +(carro.s.v * 3.6).toFixed(0), v100: v100 ? +v100.toFixed(2) : null,
           marchas: marchas.join('>'), rpm: Math.round(maxRpm) };
}

var ANTES = carrega('/root/backups/bancada/' + backup);
var DEPOIS = carrega(dir + 'fisica.js');

[['MOTO Hayabusa (ficha real)', BUSA], ['CARRO Ferrari 458 (58% atras)', FERRARI]].forEach(function (par) {
  var nome = par[0], base = par[1];
  console.log('=== ' + nome);
  [0, 55, 70, 78, 85, 100, 120].forEach(function (kg) {
    var a = corrida(ANTES, base, kg), d = corrida(DEPOIS, base, kg);
    console.log((base.massa + kg) + 'kg | antes ' + a.et + 's ' + a.marchas + ' 0-100 ' + a.v100 +
                ' | depois ' + d.et + 's ' + d.marchas + ' 0-100 ' + d.v100 +
                ' | delta ' + ((d.et - a.et) >= 0 ? '+' : '') + (d.et - a.et).toFixed(3));
  });
});

/* teste_carga_garfo.js — prova a manobra pedida pelo dono (24/11):
   "em velocidade aperta o freio com tudo junto com a tecla Z que joga o peso pra frente,
    aí ele vai controlando o equilíbrio e a distância".

   A física: frear carrega o garfo (nF sobe, sF vai fundo) e guarda energia na mola
   (kF=18.600 N/m, 2 molas de 9,3 N/mm). Soltar o freio devolve essa energia em
   velocidade angular de arfagem: w = sqrt(2E/IA). É o arremesso que levanta a frente.

   Roda em Node: node teste_carga_garfo.js
*/
var MF = require('/var/www/bancada/moto-fisica.js');
var DT = 1 / 120;

function criaA(kmh, marcha) {
  var st = MF.cria();
  st.assist = true;
  st.marcha = marcha;
  st.v = kmh / 3.6;
  st.w = st.v / MF.ficha.R;
  st.we = st.w * MF.RATIOS[marcha - 1];
  return st;
}

// seq: [{ate: segundos, gas, freio, puxar}]
function roda(st, seq, passoFn) {
  var t = 0, maxTheta = 0, maxSf = 0, maxCarga = 0, arremessou = 0;
  for (var i = 0; i < seq.length; i++) {
    var bloco = seq[i], dur = bloco.ate - t;
    var n = Math.round(dur / DT);
    for (var k = 0; k < n; k++) {
      MF.passo(st, DT, {
        gas: bloco.gas || 0, freio: bloco.freio || 0, puxar: bloco.puxar || 0,
        trocar: 0, steer: 0, embManual: null, assist: true, meiaPista: 10.9
      });
      if (st.theta > maxTheta) maxTheta = st.theta;
      if (st.sF > maxSf) maxSf = st.sF;
      if ((st.carga || 0) > maxCarga) maxCarga = st.carga;
      if (st.arremesso) arremessou = 1;
      t += DT;
    }
  }
  return { maxTheta: maxTheta, graus: maxTheta * 180 / Math.PI, maxSf: maxSf,
           maxCarga: maxCarga, arremessou: arremessou, v: st.v * 3.6, theta: st.theta * 180 / Math.PI };
}

function fmt(r) {
  return 'theta_max=' + r.graus.toFixed(1) + '°  sF_max=' + (r.maxSf * 1000).toFixed(1) + 'mm' +
         '  carga=' + r.maxCarga.toFixed(2) + '  arremesso=' + (r.arremessou ? 'SIM' : 'nao') +
         '  v_fim=' + r.v.toFixed(1) + 'km/h';
}

console.log('FICHA: kF=' + MF.ficha.kF + ' N/m  cursoF=' + (MF.ficha.cursoF * 1000) + 'mm  IA=' + MF.IA.toFixed(1) + ' kg.m2  limiar=' + MF.FORCA_EMPINA.toFixed(0) + ' N');

// A) CONTROLE: gas cheio, corpo neutro, sem freio. Hoje não empina.
var a = roda(criaA(47, 1), [{ ate: 2.5, gas: 1, freio: 0, puxar: 0 }]);
console.log('A controle  (gas cheio, sem freio)      :', fmt(a));

// B) CARGA: freio com tudo + Z (peso à frente) por 0,45 s, solta, e equilibra no gas.
var b = roda(criaA(47, 1), [
  { ate: 0.45, gas: 1, freio: 1.0, puxar: -0.5 },   // carrega o garfo
  { ate: 2.85, gas: 1, freio: 0, puxar: 0 }         // solta: arremesso + equilíbrio
]);
console.log('B carga+Z->solta (a manobra do dono)     :', fmt(b));

// C) CARGA LONGA: 1,2 s carregando (garfo no fundo, energia saturada) e solta.
var c = roda(criaA(90, 3), [
  { ate: 1.2, gas: 1, freio: 1.0, puxar: -0.5 },
  { ate: 3.6, gas: 1, freio: 0, puxar: 0 }
]);
console.log('C carga 1,2s a 90 km/h em 3a, solta     :', fmt(c));

// D) FREIO SEM Z: não é a manobra, não deve arremessar.
var d = roda(criaA(47, 1), [
  { ate: 0.45, gas: 1, freio: 1.0, puxar: 0 },
  { ate: 2.85, gas: 1, freio: 0, puxar: 0 }
]);
console.log('D freio sem Z (nao e a manobra)         :', fmt(d));

var ok = (b.graus > 12) && (a.graus < 3) && (d.graus < 3) && b.arremessou;
console.log(ok ? 'PASSOU: a manobra levanta a frente e o freio sozinho nao levanta'
               : 'FALHOU: ' + JSON.stringify({ A: a.graus, B: b.graus, D: d.graus, arremesso: b.arremessou }));
process.exit(ok ? 0 : 1);

// s13b.js — frente 13, parte 2: não basta "pôr o expoente", importa COMO.
// compara: (a) sem sensibilidade (código de hoje), (b) potência Fz^k com Math.pow,
// (c) mesma física com aproximação de 1ª ordem (sem pow), (d) potência + controle de tração (frente 28).
var B = require('/root/arrancada/conhecimento/bench/lib-fis.js');

function fgrip(modo, k) {
  return function (muBase, Fz, cfg) {
    var F0 = cfg.massa * 9.81 * (cfg.awd ? 1 : cfg.dist_peso);
    var r = Fz / F0;
    var f = modo === 'pow' ? Math.pow(r, k - 1) : (modo === 'lin' ? 1 + (k - 1) * (r - 1) : 1);
    return muBase * Fz * f;
  };
}
function semTC(t) {
  if (!t.includes('var lar = rel > 0 && s.marcha === 1 && s.v < 12;')) throw new Error('lar');
  t = t.replace('var lar = rel > 0 && s.marcha === 1 && s.v < 12;', 'var lar = rel > 0;');
  return t.replace('Ttir = (0.97 * (global', 'Ttir = (0.88 * (global');
}

['corvette', 'ferrari', 'ej25'].forEach(function (id) {
  var b = B.roda(id, {});
  console.log('\n' + id + '  base         ET ' + b.et.toFixed(3) + '  60ft ' + b.t60.toFixed(3) +
    '  sliMax ' + b.slipMax.toFixed(2) + '  custo ' + B.custo(id, {}).toFixed(1) + ' ms/corrida');

  [['pow', 0.893], ['lin', 0.893], ['pow', 0.82], ['lin', 0.82]].forEach(function (v) {
    global.__fgrip = fgrip(v[0], v[1]);
    var r = B.roda(id, {});
    var c = B.custo(id, {});
    console.log('  ' + (v[0] + ' k=' + v[1]).padEnd(12) + ' ET ' + r.et.toFixed(3) +
      '  dET ' + (r.et - b.et >= 0 ? '+' : '') + (r.et - b.et).toFixed(3) +
      '  60ft ' + r.t60.toFixed(3) + '  custo ' + c.toFixed(1) + ' ms  (d ' +
      (c - B.custo(id, {}) >= 0 ? '+' : '') + (c - B.custo(id, {})).toFixed(1) + ')');
  });
  global.__fgrip = null;

  // potência + TC (a combinação que a fila vai pedir)
  global.__fgrip = fgrip('lin', 0.893);
  var rc = B.roda(id, { pre: semTC });
  console.log('  lin k=0.893 + TC  ET ' + rc.et.toFixed(3) + '  dET ' +
    (rc.et - b.et >= 0 ? '+' : '') + (rc.et - b.et).toFixed(3) + '  60ft ' + rc.t60.toFixed(3) +
    '  slipMax ' + rc.slipMax.toFixed(2));
  global.__fgrip = null;
});

// s12.js — frente 12: (a) o jogo tem força lateral? (b) quanto custa avaliar o combined slip?
// (c) quanto de força longitudinal se perde quando há força lateral (elipse), por fórmula.
var fs = require('fs');

// ---------------------------------------------------------- (a) prova de código
var src = fs.readFileSync('/var/www/bancada/fisica.js', 'utf8');
function conta(re) { return (src.match(re) || []).length; }
console.log('=== A. força lateral no fisica.js do build no ar ===');
console.log('ocorrências de "Fy"             :', conta(/\bFy\b/g));
console.log('ocorrências de "alpha"/"alfa"   :', conta(/\balpha\b|\balfa\b/g));
console.log('ocorrências de "slipAngle"      :', conta(/slipAngle/gi));
console.log('ocorrências de "esterc"         :', conta(/esterc/gi));
console.log('tamanho do arquivo              :', src.length, 'bytes');

// ---------------------------------------------------------- (b) custo por avaliação
var mu = 1.18, muLiso = 0.92, Fz = 8500, s = 0.10, cs = Math.cos(0.35), sn = Math.sin(0.35);
var N = 5e6;

// (b1) trapézio atual: mesma função do fisica.js
function trap(slip) {
  var as = Math.abs(slip);
  if (as <= 0.03) return mu * Math.min(1, as / 0.010);
  if (as <= 0.12) return mu;
  return mu - (mu - muLiso) * Math.min(1, (as - 0.12) / 0.5);
}
// (b2) Pacejka puro (1 força)
function mf(x, B, C, D, E) { return D * Math.sin(C * Math.atan(B * x - E * (B * x - Math.atan(B * x)))); }
// (b3) combined slip "elipse de atrito" com peso de slip normalizado (PAC2002 simplificado)
function combinada(k, a) {
  var Fx0 = mf(k, 12, 1.6, mu * Fz, 0.5);
  var Fy0 = mf(a, 10, 1.4, mu * Fz, 0.5);
  var kx = k / (1 + Math.abs(k)), ay = Math.sin(a);
  var r = Math.sqrt(kx * kx + ay * ay);
  var Gx = r > 1e-9 ? Math.abs(kx) / r : 1, Gy = r > 1e-9 ? Math.abs(ay) / r : 1;
  return [Fx0 * Gx, Fy0 * Gy];
}

function bench(nome, fn) {
  for (var i = 0; i < 1e5; i++) fn(i);           // JIT
  var t0 = process.hrtime.bigint();
  var acc = 0;
  for (var j = 0; j < N; j++) acc += fn(j);
  var ns = Number(process.hrtime.bigint() - t0) / N;
  var chec = 0;
  if (nome === 'combinada') { var e = combinada(0.12, 0.05); chec = e[0]; }
  return { nome: nome, ns: ns, acc: acc, chec: chec };
}

console.log('\n=== B. custo de UMA avaliação de aderência (ns, Node 22, 5e6 op) ===');
var r1 = bench('trapezio (hoje)', function () { return trap(s); });
var r2 = bench('pacejka 1 forca', function () { return mf(s, 12, 1.6, mu * Fz, 0.5); });
var r3 = bench('combinada', function (i) { var a = combinada(0.12, 0.02 + (i % 7) * 0.005); return a[0]; });
[r1, r2, r3].forEach(function (r) {
  console.log((r.nome + '                    ').slice(0, 22) + r.ns.toFixed(2).padStart(8) + ' ns/avaliacao' +
    '   x1 passo(2 ms) por 15 s = ' + (r.ns * 7500 / 1e6).toFixed(3) + ' ms/corrida');
});

// ---------------------------------------------------------- (c) elipse: quanto se perde
console.log('\n=== C. elipse de atrito: força longitudinal que sobra conforme a lateral cresce ===');
console.log('Fy/Fy_max   Fx/Fx_max    perda');
[0, 0.1, 0.2, 0.3, 0.5, 0.7, 0.9, 1.0].forEach(function (f) {
  var fx = Math.sqrt(Math.max(0, 1 - f * f));
  console.log(String(f).padStart(6) + '     ' + fx.toFixed(3).padStart(8) + '    ' +
    ((1 - fx) * 100).toFixed(1).padStart(5) + '%');
});

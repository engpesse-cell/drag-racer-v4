// t_largada.mjs — reproduz NO NODE o que o jogo faz na largada:
//   A) emb:0 enquanto a arvore esta em largada, depois emb:'auto'  (o jogo de hoje)
//   B) emb:'auto' desde o inicio                                (o teste t_busa)
// Mede rpm e v em cada caso, para saber se o carro larga.
import fs from 'node:fs'; import vm from 'node:vm';
const src = fs.readFileSync('/var/www/bancada/fisica.js', 'utf8');
const ctx = { window: {}, console }; vm.createContext(ctx); vm.runInContext(src, ctx);
const F = ctx.window.Fisica;
const id = process.argv[2] || 'busa';
const FICHA = (await import(`file:///var/www/bancada/carros/${id}.js`)).default;
const cfg = Object.assign({}, FICHA, { redline: FICHA.corte, cilindros: FICHA.cilindros || 4 });
function roda(modo, tVerde) {
  const s = F.cria(cfg); s.reinicia();
  let t = 0, dt = 0.002; const out = [];
  while (t < 5) {
    const largada = modo === 'A' && t < tVerde;
    const e = { pedal: 1, emb: largada ? 0 : 'auto' };
    if (s.s.emTroca <= 0 && s.s.marcha < cfg.marchas && s.s.rpm > cfg.redline * 0.96) e.marchaAlvo = s.s.marcha + 1;
    s.passo(dt, e); t += dt;
    if (Math.round(t * 1000) % 500 < 2) out.push(`${t.toFixed(1)}s:${(s.s.v * 3.6).toFixed(0)}kmh/${Math.round(s.s.rpm)}rpm/${s.s.marcha}m`);
  }
  return out;
}
for (const [nome, modo] of [['A) emb:0 na largada', 'A'], ['B) emb:auto direto', 'B']]) {
  console.log('---', nome);
  console.log(roda(modo, 1.5).join('  '));
}

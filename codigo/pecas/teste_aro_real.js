
const AR = require('/root/arrancada/pecas/aro-real.js');
const f = { aroPol:18, larguraPol:8.5, et:43, pcd:114.3, furos:5, cubo:67.1 };
for (const d of ['f458','simples5']) {
  const m = AR.constroi(f, d);
  console.log(d, 'tri', m.triangulos, 'diam', m.medida.diametro_mm.toFixed(1), 'larg', m.medida.largura_mm.toFixed(1), 'naNs', Array.from(m.posicoes).filter(v=>!isFinite(v)).length);
}

// gera_carros_json.mjs — catálogo LEVE para a tela inicial (22/11)
//
// A tela inicial tem que abrir em milissegundos, então ela NÃO carrega os módulos ES do
// jogo (carros/*.js puxam peças, texturas, física). Este script lê cada ficha uma vez,
// no servidor, e cospe um JSON de 1 linha por carro com o que a tela mostra.
import fs from 'node:fs';
import path from 'node:path';

const DIR = '/var/www/bancada/carros';
const OUT = '/var/www/bancada/carros-leve.json';

const arquivos = fs.readdirSync(DIR).filter(f => f.endsWith('.js') && f !== 'index.js').sort();
const lista = [], falhas = [];

for (const f of arquivos) {
  try {
    const mod = await import(path.join(DIR, f));
    const c = mod.default || {};
    const curva = Array.isArray(c.curva) ? c.curva : [];
    let picoCv = 0, picoRpm = 0;
    for (const p of curva) if (p[1] > picoCv) { picoCv = p[1]; picoRpm = p[0]; }
    lista.push({
      id: c.id || f.replace('.js', ''),
      nome: c.nome || c.id || f,
      ano: c.ano || null,
      cv: Math.round(picoCv) || null,
      cv_rpm: picoRpm || null,
      nm: curva.length ? Math.round(Math.max(...curva.map(p => p[2] || 0))) || null : null,
      kg: c.massa || null,
      cilindros: c.cil || c.cilindros || null,
      tracao: c.tracao || null,
      corte: c.corte || null,
      comprimento: c.comprimento || null,
      tem3d: !!c.carro3d,
      gearbox: Array.isArray(c.marchas) ? c.marchas.length : null,
      final: c.final || null
    });
  } catch (e) {
    falhas.push({ arquivo: f, erro: String(e.message || e).slice(0, 120) });
  }
}

const saida = {
  gerado: new Date().toISOString(),
  total: lista.length,
  carros: lista
};
fs.writeFileSync(OUT, JSON.stringify(saida, null, 1));
console.log('carros:', lista.length, 'falhas:', falhas.length, '->', OUT,
  (fs.statSync(OUT).size / 1024).toFixed(1) + ' KB');
if (falhas.length) console.log(JSON.stringify(falhas, null, 1));
console.log(lista.map(c => `${c.id.padEnd(10)} ${String(c.cv || '?').padStart(3)}cv ${String(c.kg || '?').padStart(5)}kg 3d=${c.tem3d}`).join('\n'));

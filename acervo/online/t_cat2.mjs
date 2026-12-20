
globalThis.window = {};
await import('/var/www/bancada/fisica.js');
const mod = await import('/var/www/bancada/carros/index.js');
const ids = ['corsa16','civic','ej25','vr6','kohler','opala','trx','shovel','busa','bmw','audi','c10','ls','2jz','ej22b','radial5','radial9','ferrari','lfa','merlin','f1','corvette'];
const ok=[], falha=[];
for (const id of ids) {
  try { const d = mod.montaCarro(id, {}); ok.push(id); }
  catch(e) { falha.push(id); }
}
console.log('OK(' + ok.length + '):', ok.join(','));
console.log('SEM FICHA(' + falha.length + '):', falha.join(','));


globalThis.window = {};
await import('/var/www/bancada/fisica.js');
const mod = await import('/var/www/bancada/carros/index.js');
console.log('CARROS tipo:', typeof mod.CARROS, Array.isArray(mod.CARROS), 'ORDEM:', typeof mod.ORDEM);
for (const id of ['ferrari','ferrari458','corvette','corvette_z06','lfa','busa','ej25']) {
  try {
    const d = mod.montaCarro(id, {});
    console.log(id, '-> OK kg=' + d.massa + ' corte=' + d.corte + ' marchas=' + (d.marchas||[]).length + ' curva=' + (d.curva?d.curva.length:0) + ' 3d=' + (d.carro3d||'-'));
  } catch(e) { console.log(id, '-> ERRO:', e.message.slice(0,80)); }
}

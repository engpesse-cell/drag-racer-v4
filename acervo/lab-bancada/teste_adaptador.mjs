import { criarEstado, passo } from './adaptador.js';
for (const id of ['corvette','ferrari']) {
  const s = criarEstado(id); s.ignicao = true; s.marcha = 1; s.pedal = 1;
  const r = [];
  for (let i=0;i<300;i++){ passo(s, 1/60); if (i%60===59) r.push(`${Math.round(s.v*3.6)}km/h@${Math.round(s.rpm)}rpm`); }
  console.log(id, '->', r.join(' '), '| carro:', s.carro.massa, 'kg · corte', s.carro.corte);
}

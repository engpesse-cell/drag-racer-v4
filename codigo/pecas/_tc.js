
const c=require('/root/arrancada/pecas/rodas-catalogo.js');
const cfg=c.CARROS.corvette_c5_base, f=cfg.fabrica;
const conj={di:{aro:c.AROS[f.di.aro],pneu:c.PNEUS[f.di.pneu]},te:{aro:c.AROS[f.te.aro],pneu:c.PNEUS[f.te.pneu]}};
const n=c.numeros('corvette_c5_base', conj);
console.log(JSON.stringify(n,null,1).slice(0,1400));

import fs from 'node:fs'; import vm from 'node:vm';
const src=fs.readFileSync('/var/www/bancada/fisica.js','utf8');
const ctx={window:{},console}; vm.createContext(ctx); vm.runInContext(src,ctx);
const F=ctx.window.Fisica;
const FICHA=(await import('file:///var/www/bancada/carros/hayabusa.js')).default;
const cfg=Object.assign({},FICHA,{redline:FICHA.corte,cilindros:4});
const s=F.cria(cfg); s.reinicia();
let t=0,dt=0.002,m={},log=[];
while(t<40){
  const e={pedal:1,emb:'auto'};
  if(s.s.emTroca<=0&&s.s.marcha<6&&s.s.rpm>cfg.redline*0.96) e.marchaAlvo=s.s.marcha+1;
  s.passo(dt,e); t+=dt; const k=s.s.v*3.6;
  if(!m.s60&&(s.s.x||0)>18.29)m.s60=t;
  if(!m.k100&&k>=100)m.k100=t; if(!m.k200&&k>=200)m.k200=t;
  if(t<1.2&&Math.round(t*1000)%100<2) log.push([+t.toFixed(2),Math.round(k),Math.round(s.s.rpm),Math.round(s.s.emb*100),s.s.marcha,Math.round(s.s.Fx||0)]);
  if(m.k200&&t>m.k200+25)break;
}
const f=x=>x?+x.toFixed(2):null;
console.log('lancada:',JSON.stringify(log.slice(0,12)));
console.log('60ft',f(m.s60),'0-100',f(m.k100),'0-200',f(m.k200),'vmax',Math.round(s.s.v*3.6),'mar',s.s.marcha,'rpm',Math.round(s.s.rpm));

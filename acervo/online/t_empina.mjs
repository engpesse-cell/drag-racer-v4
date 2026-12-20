import fs from 'node:fs'; import vm from 'node:vm';
const src=fs.readFileSync('/var/www/bancada/fisica.js','utf8');
const ctx={window:{},console}; vm.createContext(ctx); vm.runInContext(src,ctx);
const F=ctx.window.Fisica;
const FICHA=(await import('file:///var/www/bancada/carros/hayabusa.js')).default;

function corre(cfg, rotulo){
  const s=F.cria(cfg); s.reinicia();
  let t=0,dt=0.002,m={},tPat=0,empMax=0,log=[];
  while(t<40){
    const e={pedal:1,emb:'auto'};
    if(s.s.emTroca<=0&&s.s.marcha<6&&s.s.rpm>cfg.redline*0.96) e.marchaAlvo=s.s.marcha+1;
    s.passo(dt,e); t+=dt; const k=s.s.v*3.6, st=s.s;
    if(st.patinando) tPat+=dt;
    if((st.empina||0)>empMax) empMax=st.empina;
    if(!m.s60&&(st.x||0)>18.29)m.s60=t;
    if(!m.k100&&k>=100)m.k100=t; if(!m.k200&&k>=200)m.k200=t;
    if(log.length<10 && t>0.2 && Math.abs(t%0.6)<dt) log.push({t:+t.toFixed(1),kmh:Math.round(k),mar:st.marcha,rpm:Math.round(st.rpm),pat:!!st.patinando,emp:+(st.empina||0).toFixed(2),Fx:Math.round(st.Fx)});
    if(m.k200&&t>m.k200+20)break;
  }
  const f=x=>x?+x.toFixed(2):null;
  console.log(rotulo.padEnd(10),'60ft',f(m.s60),'0-100',f(m.k100),'0-200',f(m.k200),'vmax',Math.round(s.s.v*3.6),'patinou',tPat.toFixed(2)+'s','empinaMax',empMax.toFixed(2));
  console.log('  ',JSON.stringify(log.slice(0,7)));
}
corre(Object.assign({},FICHA,{redline:FICHA.corte,cilindros:4}),'busa');
corre(Object.assign({},(await import('file:///var/www/bancada/carros/ferrari.js')).default,{cilindros:12}),'ferrari');

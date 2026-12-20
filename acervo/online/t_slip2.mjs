import fs from 'node:fs'; import vm from 'node:vm';
const src=fs.readFileSync('/var/www/bancada/fisica.js','utf8');
const ctx={window:{},console}; vm.createContext(ctx); vm.runInContext(src,ctx);
const F=ctx.window.Fisica;
const FICHA=(await import('file:///var/www/bancada/carros/hayabusa.js')).default;
const cfg=Object.assign({},FICHA,{redline:FICHA.corte,cilindros:4});
const s=F.cria(cfg); s.reinicia();
let t=0,dt=0.002,slipMax=0,slipSom=0,n=0,tPat=0,log=[];
while(t<14){
  const e={pedal:1,emb:'auto'};
  if(s.s.emTroca<=0&&s.s.marcha<6&&s.s.rpm>cfg.redline*0.96) e.marchaAlvo=s.s.marcha+1;
  s.passo(dt,e); t+=dt;
  const st=s.s;
  const slip = (st.wRoda*FICHA.R_TRAS) - st.v;   // excesso de velocidade da roda sobre o solo
  if(t>0.1){
    n++; slipSom+=Math.abs(slip);
    if(Math.abs(slip)>Math.abs(slipMax)) slipMax=slip;
    if(st.patinando) tPat+=dt;
  }
  if(log.length<16 && t>0.1 && Math.abs(t%0.5)<dt) log.push({t:+t.toFixed(2),kmh:Math.round(st.v*3.6),rpm:Math.round(st.rpm),mar:st.marcha,slip:+slip.toFixed(2),pat:!!st.patinando,mu:+(st.muUsado||0).toFixed(2)});
}
console.log('slipMax', slipMax.toFixed(2), 'slipMedioAbs', (slipSom/n).toFixed(3), 'patinou', tPat.toFixed(2)+'s de 14s', '('+(tPat/14*100).toFixed(0)+'%)');
console.log(JSON.stringify(log));

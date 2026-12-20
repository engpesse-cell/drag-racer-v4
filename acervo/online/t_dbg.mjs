import fs from 'node:fs'; import vm from 'node:vm';
const src=fs.readFileSync('/var/www/bancada/fisica.js','utf8');
const ctx={window:{},console}; vm.createContext(ctx); vm.runInContext(src,ctx);
const F=ctx.window.Fisica;
const f=(await import('file:///var/www/bancada/carros/hayabusa.js')).default;
const cfg=Object.assign({},f,{redline:f.corte,cilindros:4});
const s=F.cria(cfg); s.reinicia();
console.log('cfg: largadaRev',s.cfg.largadaRev,'final',s.cfg.final.toFixed(2),'mar1',s.cfg.marchas[0],'Tcap',s.cfg.Tcap.toFixed(0),'rpmLar',s.cfg.rpmLar,'FgLar',Math.round(s.cfg.FgLar));
let t=0;
for(let i=0;i<5000;i++){ s.passo(0.002,{pedal:1,emb:'auto'}); t+=0.002;
  if(i%500===0) console.log(t.toFixed(1),'rpm',Math.round(s.s.rpm),'emb',s.s.emb.toFixed(2),'alvo',s.s.embAlvo,'v',(s.s.v*3.6).toFixed(1),'cortou',s.s.cortou,'pedal',s.s.pedal,'troca',s.s.emTroca.toFixed(2)); }

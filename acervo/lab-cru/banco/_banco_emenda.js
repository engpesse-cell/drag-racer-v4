// PROVA DA EMENDA: trem de impulsos com periodo EXATO de 1024 amostras (1 bloco).
// Com reamostragem 1:1 a saída tem que ter um impulso a cada 1024 amostras, sem deriva.
// Uma amostra perdida por emenda aparece como espalhamento 1023/1025 e deriva acumulada.
const fs=require('fs'), vm=require('vm');
function roda(src, sampleRate, srcRate, nBlocos){
  let Proc=null;
  const shim={sampleRate, AudioWorkletProcessor:class{constructor(){this.port={postMessage(){},onmessage:null};}},
    registerProcessor:(n,c)=>{Proc=c;}, console, Math, Float32Array, Array, Object, Number, isFinite};
  vm.createContext(shim); vm.runInContext(src, shim, {filename:'worklet'});
  const p=new Proc(); p.port.postMessage=()=>{};
  p.srcRate=srcRate; p.pcmLen=1024; p.ratio=srcRate/sampleRate;
  p.mode='cru'; p.configure();
  for(let b=0;b<nBlocos;b++){ const a=new Float32Array(512); a[1]=1.0; p.queue.push({pcm:a,info:{}}); }
  const out=[]; const F=128; const total=Math.floor(nBlocos*512*sampleRate/srcRate)-1024;
  while(out.length<total){ const o=[[new Float32Array(F)]]; p.process([],o); for(let i=0;i<F;i++) out.push(o[0][0][i]); }
  const picos=[]; for(let i=1;i<out.length-1;i++) if(out[i]>0.2 && out[i]>=out[i-1] && out[i]>=out[i+1]) picos.push(i);
  const difs=[]; for(let i=1;i<picos.length;i++) difs.push(picos[i]-picos[i-1]);
  const conta={}; difs.forEach(d=>conta[d]=(conta[d]||0)+1);
  const deriva = picos.length>1 ? picos[picos.length-1]-picos[0]-(picos.length-1)*512 : 0;
  return {picos: picos.length, conta, deriva, primeiro: picos[0], ultimo: picos[picos.length-1]};
}
const atual = fs.readFileSync('/var/www/bancada/_lab-inercia/worklet-lab.js','utf8');
// reconstrói o comportamento ANTIGO (rsPos -= L-1, sem interpolar na emenda) para comparar
const antigo = atual
  .replace("if (this.rsPos >= L) {\n        this.rsPos -= L;", "if (this.rsPos >= L - 1) {\n        this.rsPos -= (L - 1);")
  .replace("else { const p1 = this._proxPrimeira(); b0 = (p1 === null ? a0 : p1); }  // emenda interpolada",
           "else { b0 = a0; }");
for (const [nome, src] of [['ANTIGO (rsPos -= L-1)', antigo], ['ATUAL', atual]]) {
  for (const [sr, srr] of [[44100,44100],[48000,44100]]) {
    const r = roda(src, sr, srr, 40);
    console.log(`${nome.padEnd(22)} ctx ${sr} src ${srr}: impulsos ${r.picos} | espaçamento ${JSON.stringify(r.conta)} | DERIVA ${r.deriva} amostras em 40 blocos`);
  }
}

// MEDE O BINAURAL: alimenta ruído nos dois blocos, liga o espacial e mede ITD e ILD por orelha.
const fs=require('fs'), vm=require('vm');
function roda(sampleRate, azimute){
  let Proc=null;
  const shim={sampleRate, AudioWorkletProcessor:class{constructor(){this.port={postMessage(){},onmessage:null};}},
    registerProcessor:(n,c)=>{Proc=c;}, console, Math, Float32Array, Array, Object, Number, isFinite};
  vm.createContext(shim); vm.runInContext(fs.readFileSync('/var/www/bancada/_lab-inercia/worklet-lab.js','utf8'), shim, {filename:'w'});
  const p=new Proc(); p.port.postMessage=()=>{};
  p.mode='cru'; p.srcRate=44100; p.pcmLen=512; p.ratio=44100/sampleRate;
  p.tune={ganhoDb:0,limite:false,thr:.9,cut:0,shelf:0,drive:0,present:0,lift:false};
  p.esp={on:true, azimute:azimute, distancia:1.0};
  p.configure();
  // ruído determinístico (LCG) em 40 blocos
  let s=12345; const rnd=()=>{ s=(s*1103515245+12345)&0x7fffffff; return (s/0x7fffffff)*2-1; };
  for(let b=0;b<40;b++){ const a=new Float32Array(512); for(let i=0;i<512;i++) a[i]=0.3*rnd(); p.queue.push({pcm:a,info:{}}); }
  const L=[], R=[]; const F=128;
  while(L.length < 40*512*sampleRate/44100 - 512){
    const o=[[new Float32Array(F), new Float32Array(F)]];
    p.process([],o);
    for(let i=0;i<F;i++){ L.push(o[0][0][i]); R.push(o[0][1][i]); }
  }
  const rms=a=>Math.sqrt(a.reduce((s2,v)=>s2+v*v,0)/a.length);
  const rL=rms(L), rR=rms(R);
  // ITD por correlação cruzada (procura atraso que maximiza correlação)
  let melhor=-1e9, atraso=0;
  for(let d=-80; d<=80; d++){
    let c=0, n=0;
    for(let i=200; i<3000; i++){ const j=i+d; if(j<0||j>=R.length) continue; c+=L[i]*R[j]; n++; }
    if(c/n > melhor){ melhor=c/n; atraso=d; }
  }
  return { sampleRate, azimute, rmsEsq:+rL.toFixed(4), rmsDir:+rR.toFixed(4),
           ildDb:+(20*Math.log10((rL+1e-12)/(rR+1e-12))).toFixed(2),
           itdAmostras:atraso, itdMs:+(Math.abs(atraso)/sampleRate*1000).toFixed(3) };
}
for (const [sr, az] of [[48000,0],[48000,90],[48000,-90],[44100,90]]) {
  const r=roda(sr,az);
  console.log(`ctx ${r.sampleRate} | azimute ${String(r.azimute).padStart(4)}° | rms L ${r.rmsEsq} R ${r.rmsDir} | ILD ${String(r.ildDb).padStart(6)} dB | ITD ${String(r.itdAmostras).padStart(3)} amostras = ${r.itdMs} ms`);
}

const M=require("/var/www/bancada/moto-fisica.js");
const st=M.cria();
for(let i=0;i<20;i++){M.passo(st,0.01,{gas:0.6,embManual:0});}
console.log("segurando(clutch aberta):",{emb:+st.emb.toFixed(2),modo:st.modoEmb,rpm:Math.round(M.rpm(st)),kmh:+(st.v*3.6).toFixed(1),marcha:st.marcha});
for(let i=0;i<30;i++){M.passo(st,0.01,{gas:0.6,embManual:1});}
console.log("soltei:",{emb:+st.emb.toFixed(2),rpm:Math.round(M.rpm(st)),kmh:+(st.v*3.6).toFixed(1)});

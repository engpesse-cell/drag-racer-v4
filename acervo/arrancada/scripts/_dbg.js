
var MF = require('/var/www/bancada/moto-fisica.js');
var DT=1/120;
var st=MF.cria(); st.assist=true; st.marcha=1; st.v=47/3.6; st.w=st.v/MF.ficha.R; st.we=st.w*MF.RATIOS[0];
var seq=[{ate:0.45,gas:1,freio:1,puxar:-0.5},{ate:1.8,gas:1,freio:0,puxar:0}];
var t=0;
seq.forEach(function(b){var n=Math.round((b.ate-t)/DT);
 for(var k=0;k<n;k++){ MF.passo(st,DT,{gas:b.gas,freio:b.freio,puxar:b.puxar,trocar:0,steer:0,embManual:null,assist:true,meiaPista:10.9}); t+=DT;
  if(k%6===0 && t>0.35 && t<1.0) console.log(JSON.stringify({t:+t.toFixed(2),deg:+(st.theta*57.3).toFixed(2),thP:+st.thetaP.toFixed(3),aTh:+st.aTheta.toFixed(2),fM:Math.round(st.fMotor),lim:Math.round(st.limiarEmpina),nR:Math.round(st.nR),lib:+(st.liberadoT||0).toFixed(2),carga:+(st.carga||0).toFixed(2),emb:+st.emb.toFixed(2),rpm:Math.round(MF.rpm(st))}));
 }});

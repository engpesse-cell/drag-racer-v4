var MF=require('/var/www/bancada/moto-fisica.js'); var DT=1/120;
var st=MF.cria(); st.assist=true; st.marcha=1; st.v=47/3.6; st.w=st.v/MF.ficha.R; st.we=st.w*MF.RATIOS[0];
var t=0, maxd=0, tombou=0, empe=0, last=null;
while(t<5){
  var freio = (t<0.45)?1:0;
  var pux   = (t<0.45)?-0.5:0;
  MF.passo(st, DT, {gas:1, freio:freio, puxar:pux, trocar:0, alvoLane:0, steer:0, embManual:null, assist:true});
  t+=DT;
  var d=st.theta*180/Math.PI;
  if(d>maxd)maxd=d;
  if(st.tombou)tombou++;
  if(d>0.5)empe++;
  if(Math.abs(t*10-Math.round(t*10))<0.001 && t<3.6){ console.log(JSON.stringify({t:+t.toFixed(2),deg:+d.toFixed(1),thP:+st.thetaP.toFixed(2),v:+(st.v*3.6).toFixed(0),rpm:Math.round(st.we*60/6.283),liv:+st.liberadoT.toFixed(2),carga:+st.carga.toFixed(2),fM:Math.round(st.fx)})); }
  last=st;
}
console.log('MAX',maxd.toFixed(1),'tombou_frames',tombou,'frames_empinado',empe,'de',Math.round(5/DT),'m',(last.sEmpinado||0).toFixed(1));

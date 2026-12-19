
const MF = require('/var/www/bancada/moto-fisica.js');
const st = MF.cria(1);
for (let i = 1; i <= 1000; i++) {
  MF.passo(st, 0.005, { gas: 1, freio: 0, meiaPista: 99 });
  if (i % 100 === 0) console.log((i*0.005).toFixed(1)+'s '+MF.kmh(st).toFixed(1)+'kmh rpm='+Math.round(MF.rpm(st))+
    ' corte='+MF.FICHA.corte+' noCorte='+st.noCorte+' patina='+(st.slipClutch||0).toFixed(2)+' fx='+st.fx.toFixed(0)+
    ' we='+st.we.toFixed(1)+' w='+st.w.toFixed(1));
}

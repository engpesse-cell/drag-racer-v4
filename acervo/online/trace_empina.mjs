import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const F = require('/var/www/bancada/moto-fisica.js');

const st = F.cria();
st.v = 40 / 3.6;
st.w = st.v / F.FICHA.R;
st.we = st.w * F.RATIOS[0];
const dt = 1 / 240;
for (let i = 0; i < 24 * 4; i++) {
  F.passo(st, dt, { gas: 1, embManual: 1 });
  if (i % 24 === 0) console.log(
    `t=${(i*dt).toFixed(2)} kmh=${(st.v*3.6).toFixed(1)} rpm=${F.rpm(st).toFixed(0)} m=${st.marcha} ` +
    `emb=${st.emb.toFixed(2)} w=${st.w.toFixed(1)} we=${st.we.toFixed(0)} ` +
    `fx=${st.fx.toFixed(0)} a=${st.a.toFixed(1)} slip=${st.slip.toFixed(2)} th=${(st.theta*57.3).toFixed(1)}`
  );
}

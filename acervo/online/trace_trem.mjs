import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const F = require('/var/www/bancada/moto-fisica.js');

const st = F.cria();
const dt = 1 / 240;
let t = 0;
for (let i = 0; i < 480; i++) {
  F.passo(st, dt, { gas: 1 });
  t += dt;
  if (i % 12 === 0) {
    console.log(`t=${t.toFixed(2)} kmh=${(st.v*3.6).toFixed(1)} a=${st.a.toFixed(2)} fx=${st.fx.toFixed(0)}` +
      ` nR=${st.nR.toFixed(0)} slip=${st.slip.toFixed(2)} w=${st.w.toFixed(1)} theta=${F.graus(st.theta).toFixed(1)}` +
      ` emb=${st.emb.toFixed(2)} rpm=${F.rpm(st).toFixed(0)} esc=${st.slipClutch.toFixed(1)}`);
  }
}

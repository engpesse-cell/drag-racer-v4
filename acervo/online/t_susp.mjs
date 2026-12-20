// t_susp.mjs — prova o modelo 4 GDL: repouso, dive, squat, buraco, ressalto
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const S = require('/var/www/bancada/suspensao.js');

function sim(nome, ficha, axFn, perfil, T = 2.0) {
  const m = S.cria(ficha);
  const dt = 1 / 240;
  let maxAbs = 0, maxPitch = 0, minCont = 1;
  const marcos = {};
  for (let t = 0; t <= T; t += dt) {
    const ax = axFn(t);
    const pf = perfil ? perfil.le(t) : null;
    m.passo(dt, ax, pf);
    const s = m.s;
    maxAbs = Math.max(maxAbs, Math.abs(s.heave));
    maxPitch = Math.max(maxPitch, Math.abs(s.pitch));
    minCont = Math.min(minCont, s.contF, s.contR);
    for (const k of [0.05, 0.1, 0.2, 0.5, 1.0, 2.0]) {
      if (Math.abs(t - k) < dt / 2 && !marcos[k]) {
        marcos[k] = { heave_mm: +(s.heave * 1000).toFixed(2), pitch_deg: +(s.pitch * 180 / Math.PI).toFixed(3), cursoF_mm: +(s.cursoF * 1000).toFixed(1), cont: s.contF + '/' + s.contR };
      }
    }
  }
  const fin = m.s;
  console.log(`\n== ${nome}`);
  console.log('  marcos:', JSON.stringify(marcos));
  console.log(`  max|heave| ${(maxAbs*1000).toFixed(2)} mm | max|pitch| ${(maxPitch*180/Math.PI).toFixed(3)} deg | contato min ${minCont}`);
  console.log(`  final: heave ${(fin.heave*1000).toFixed(2)} mm, pitch ${(fin.pitch*180/Math.PI).toFixed(3)} deg, cursoF ${(fin.cursoF*1000).toFixed(1)} mm, fimCurso ${fin.fimCursoF}${fin.fimCursoR}`);
  return { maxAbs, maxPitch, fin };
}

const ferrari = { massa: 1485, eixos: 2.65, dist: 42, mola: 62, amort: 6.0, hcg: 0.47 };
const busa = { massa: 264 + 80, eixos: 1.48, dist: 52, mola: 28, amort: 3.2, hcg: 0.6, viaUnica: true, kt: 180000, ct: 900 };

// 1) repouso: tem que ficar em zero
sim('REPOUSO 2 s (Ferrari)', ferrari, () => 0, null);

// 2) aceleracao 5 m/s2 constante: nariz sobe (pitch negativo), traseira agacha
sim('ACELERA 5 m/s2 (Ferrari)', ferrari, () => 5, null);

// 3) freada 8 m/s2: nariz desce (pitch positivo)
sim('FREIA 8 m/s2 (Ferrari)', ferrari, () => -8, null);

// 4) buraco de 60 mm
const pb = S.perfil().buraco(0.45, 0.06);
sim('BURACO 60 mm (Ferrari)', ferrari, () => 0, pb);

// 5) ressalto de 50 mm
const pr = S.perfil().ressalto(0.30, 0.05);
sim('RESSALTO 50 mm (Ferrari)', ferrari, () => 0, pr);

// 6) moto acelerando forte (a que empina)
sim('BUSA acelera 8 m/s2', busa, () => 8, null);

// Prova no NAVEGADOR (2 contextos): Cleiton e Renato entram no MODO MOTO, se acham
// online, um convida o outro, o outro aceita e os dois entram na mesma sala.
const { chromium } = require('/root/bancada-online/node_modules/playwright') ;
const URL = process.env.PAG || 'https://bancada.listerfy.com.br/antigo.html';

async function entra(ctx, nick) {
  const p = await ctx.newPage();
  const logs = [];
  p.on('console', m => logs.push(m.text().slice(0, 200)));
  p.on('pageerror', e => logs.push('ERRO: ' + e.message.slice(0, 200)));
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(6000);
  // botão MODO MOTO
  const btn = await p.$('text=MODO MOTO');
  if (!btn) { logs.push('SEM BOTAO MODO MOTO'); return { p, logs }; }
  await btn.click();
  await p.waitForTimeout(4000);
  const moto = await p.evaluate(() => (window.MOTO4 && window.MOTO4.estado) ? window.MOTO4.estado() : null);
  // entra no online
  await p.evaluate((n) => {
    const el = document.getElementById('moNick');
    if (el) el.value = n;
    const b = document.getElementById('moEntrar');
    if (b) b.click();
  }, nick);
  await p.waitForTimeout(3500);
  const on = await p.evaluate(() => (window.MOTO_ONLINE && window.MOTO_ONLINE.estado) ? window.MOTO_ONLINE.estado() : null);
  return { p, logs, moto, on };
}

(async () => {
  const br = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const ctxA = await br.newContext({ viewport: { width: 1280, height: 720 } });
  const ctxB = await br.newContext({ viewport: { width: 1280, height: 720 } });
  const A = await entra(ctxA, 'CLEITON');
  const B = await entra(ctxB, 'RENATO');
  console.log('A moto=' + JSON.stringify(A.moto && { aberto: A.moto.aberto, kmh: A.moto.kmh, marcha: A.moto.marcha, rpm: A.moto.rpm }));
  console.log('A online=' + JSON.stringify(A.on));
  console.log('B moto=' + JSON.stringify(B.moto && { aberto: B.moto.aberto, kmh: B.moto.kmh, marcha: B.moto.marcha, rpm: B.moto.rpm }));
  console.log('B online=' + JSON.stringify(B.on));

  // A convida B
  const alvo = await A.p.evaluate(() => {
    const rs = document.querySelectorAll('#moLista .moP');
    if (!rs.length) return null;
    const id = rs[0].getAttribute('data-id');
    rs[0].click();
    return id;
  });
  console.log('A clicou no piloto: ' + alvo);
  await B.p.waitForTimeout(2500);
  // B aceita
  const aceitou = await B.p.evaluate(() => {
    const b = document.getElementById('moAceita');
    const vis = b && b.offsetParent !== null;
    if (vis) b.click();
    return { existe: !!b, visivel: !!vis };
  });
  console.log('B aceita: ' + JSON.stringify(aceitou));
  await A.p.waitForTimeout(5000);
  const fimA = await A.p.evaluate(() => window.MOTO_ONLINE.estado());
  const fimB = await B.p.evaluate(() => window.MOTO_ONLINE.estado());
  console.log('A depois=' + JSON.stringify({ sala: fimA.sala, corrida: !!fimA.corrida, rival: fimA.rival }));
  console.log('B depois=' + JSON.stringify({ sala: fimB.sala, corrida: !!fimB.corrida, rival: fimB.rival }));
  await A.p.screenshot({ path: '/tmp/mp_cleiton.png' });
  await B.p.screenshot({ path: '/tmp/mp_renato.png' });
  console.log('LOGS A: ' + A.logs.slice(-8).join(' | '));
  console.log('LOGS B: ' + B.logs.slice(-8).join(' | '));
  await br.close();
})();

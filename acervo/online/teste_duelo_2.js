// Duelo real 1x1 no /rt: A convida B, B aceita, os dois correm 402 m.
// Prova: cada lado recebe 'rival' em movimento e os DOIS recebem 'race_result'.
const WebSocket = require('/root/bancada-online/node_modules/ws');
const URL = process.env.WS || 'ws://127.0.0.1:8787/rt';

function piloto(nick, aceita) {
  return new Promise((resolve) => {
    const p = { nick, id: null, rival: 0, sala: null, startAt: 0, result: null, erros: [] };
    const ws = new WebSocket(URL);
    p.ws = ws;
    let enviouResult = false;
    ws.on('open', () => ws.send(JSON.stringify({ type: 'hello', nick, car: 'hayabusa' })));
    ws.on('message', (raw) => {
      const m = JSON.parse(raw.toString());
      if (m.type === 'welcome') { p.id = m.id; p.money = m.money; }
      if (m.type === 'online') {
        p.lista = (m.list || []).map(x => x.nick);
        if (aceita && p.aceitePendente) { p.aceitePendente = false; ws.send(JSON.stringify({ type: 'accept', from: p.aceitePendenteDe, wager: 0, dist: 402 })); }
        else if (!aceita && p.id && !p.convidou) {
          const alvo = (m.list || []).find(x => x.nick !== nick);
          if (alvo) { p.convidou = alvo.nick; ws.send(JSON.stringify({ type: 'invite', to: alvo.id, wager: 0, dist: 402 })); }
        }
      }
      if (m.type === 'invite' && aceita) {
        p.aceitePendente = true; p.aceitePendenteDe = m.from;
        p.convite = m;
        ws.send(JSON.stringify({ type: 'accept', from: m.from, wager: 0, dist: m.dist }));
      }
      if (m.type === 'invited') p.conviteEnviado = m;
      if (m.type === 'race_start') {
        p.sala = m.room; p.startAt = m.startAt; p.rivalNick = m.rival;
        const vel = aceita ? 9.0 : 12.0;      // A (desafiante) mais rápida
        const t0 = Date.now();
        p.timer = setInterval(() => {
          const s = (Date.now() - p.startAt) / 1000;
          if (s < 0) return;
          const d = Math.min(402, 0.5 * vel * s * s);
          ws.send(JSON.stringify({ type: 'tick', room: p.sala, dist: d, kmh: vel * s * 3.6, broken: false }));
          if (d >= 402 && !enviouResult) {
            enviouResult = true;
            clearInterval(p.timer);
            const et = Math.sqrt(2 * 402 / vel);
            ws.send(JSON.stringify({ type: 'result', room: p.sala, et: et, react: 0.2, top: vel * et * 3.6, broken: false }));
            p.et = et;
          }
        }, 120);
      }
      if (m.type === 'rival') { p.rival++; p.ultimoRival = m; }
      if (m.type === 'race_result') { p.result = m; clearInterval(p.timer); resolve(p); }
      if (m.type === 'err') p.erros.push(m.msg);
    });
    ws.on('error', (e) => { p.erros.push('ws:' + e.message); });
    setTimeout(() => { if (p.timer) clearInterval(p.timer); resolve(p); }, 30000);
    p._fechar = () => { try { ws.close(); } catch (e) {} };
  });
}

(async () => {
  const b = piloto('RENATO_TESTE', true);
  await new Promise(r => setTimeout(r, 400));
  const a = piloto('CLEITON_TESTE', false);
  const [pa, pb] = await Promise.all([a, b]);
  const ok = pa.rival > 0 && pb.rival > 0 && pa.result && pb.result;
  console.log('A(CLEITON) rival=' + pa.rival + ' sala=' + pa.sala + ' et=' + (pa.et || 0).toFixed(3) + ' erros=' + JSON.stringify(pa.erros));
  console.log('B(RENATO)  rival=' + pb.rival + ' sala=' + pb.sala + ' et=' + (pb.et || 0).toFixed(3) + ' erros=' + JSON.stringify(pb.erros));
  if (pa.result) console.log('resultado A: vencedor=' + pa.result.winner + ' perdedor=' + pa.result.loser + ' dist=' + pa.result.dist + ' xp=' + pa.result.xp);
  if (pb.result) console.log('resultado B: vencedor=' + pb.result.winner + ' perdedor=' + pb.result.loser + ' dist=' + pb.result.dist + ' xp=' + pb.result.xp);
  console.log(ok ? 'DUELO OK' : 'DUELO FALHOU');
  pa._fechar(); pb._fechar();
  setTimeout(() => process.exit(ok ? 0 : 1), 200);
})();

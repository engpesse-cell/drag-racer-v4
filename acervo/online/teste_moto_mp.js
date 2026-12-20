// teste do multiplayer do modo moto: entra como AMIGO, convida o piloto que
// estiver online, corre 1609 m mandando tick e escuta 'rival'.
const WebSocket = require('/root/bancada-online/node_modules/ws');

const NICK = process.argv[2] || 'AMIGO';
const ALVO = process.argv[3] || null;      // id do piloto a convidar (opcional)
const ws = new WebSocket('ws://127.0.0.1:8787/rt');
let meuId = null, sala = null, t0 = 0, tick = null, rivalVisto = 0, dist = 0;

ws.on('open', () => {
  console.log('[abriu] hello como ' + NICK);
  ws.send(JSON.stringify({ type: 'hello', nick: NICK, car: 'hayabusa' }));
});

ws.on('message', (raw) => {
  const m = JSON.parse(raw.toString());
  const t = ((Date.now() - t0) / 1000).toFixed(1);
  if (m.type === 'online') {
    const outros = (m.list || []).filter(p => p.nick !== NICK);
    console.log('[online] ' + (m.list || []).map(p => p.nick + '#' + p.id).join(' '));
    if (ALVO && !sala) {
      const alvo = outros.find(p => p.nick === ALVO) || outros[0];
      if (alvo) {
        console.log('[convida] -> ' + alvo.nick);
        ws.send(JSON.stringify({ type: 'invite', to: alvo.id, wager: 0, dist: 1609 }));
      }
    }
    return;
  }
  if (m.type === 'welcome') { meuId = m.id; console.log('[welcome] id=' + m.id + ' nick=' + m.nick); return; }
  if (m.type === 'race_start') {
    sala = m.room; t0 = Date.now(); dist = 0;
    console.log('[largada] sala=' + m.room + ' rival=' + m.rival + ' dist=' + m.dist +
                ' startAt=+' + (m.startAt - Date.now()) + 'ms');
    tick = setInterval(() => {
      if (Date.now() - t0 < 2500) return;                 // espera o GO
      const s = (Date.now() - t0) / 1000;
      dist = Math.min(1609, 0.5 * 12 * s * s);            // perfil qualquer, so pra ter numero
      ws.send(JSON.stringify({ type: 'tick', room: sala, dist: dist, kmh: 12 * s * 3.6, broken: false }));
      if (dist >= 1609) {
        clearInterval(tick); tick = null;
        ws.send(JSON.stringify({ type: 'result', room: sala, et: s, react: 0, top: 300, broken: false }));
        console.log('[fim] mandei result et=' + s.toFixed(2));
      }
    }, 200);
    return;
  }
  if (m.type === 'rival') {
    rivalVisto++;
    if (rivalVisto % 5 === 1) console.log('[rival] dist=' + m.dist.toFixed(1) + ' kmh=' + m.kmh.toFixed(0));
    return;
  }
  console.log('[' + m.type + '] ' + JSON.stringify(m).slice(0, 160));
});

ws.on('close', () => console.log('[fechou]'));
ws.on('error', (e) => console.log('[erro] ' + e.message));

setTimeout(() => {
  console.log('[resumo] rival_msgs=' + rivalVisto + ' sala=' + sala);
  if (tick) clearInterval(tick);
  ws.close();
  setTimeout(() => process.exit(0), 300);
}, 22000);

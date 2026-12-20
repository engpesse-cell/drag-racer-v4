// Teste de integracao do lobby: dois pilotos, perfil, ranking, convite.
const WebSocket = require('/root/bancada-online/node_modules/ws');
const URL = 'ws://127.0.0.1:8787';
const got = [];
function cli(nick, perfil) {
  return new Promise((res) => {
    const ws = new WebSocket(URL);
    const api = { ws, msgs: [], send: (o) => ws.send(JSON.stringify(o)) };
    ws.on('open', () => {
      api.send({ type: 'hello', nick, car: 'audi', profile: perfil });
      res(api);
    });
    ws.on('message', (raw) => {
      const m = JSON.parse(raw.toString());
      api.msgs.push(m);
      got.push(nick + ' <- ' + m.type);
    });
  });
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

(async () => {
  const A = await cli('TESTE_A', { xp: 5000, invested: 12500, power: 415, torque: 43, races: 9 });
  const B = await cli('TESTE_B', { xp: 900, invested: 3000, power: 210, torque: 30, races: 3 });
  await sleep(800);

  // perfil de A visto por B
  const aId = (B.msgs.find(m => m.type === 'online') || { list: [] }).list.find(p => p.nick === 'TESTE_A');
  console.log('presenca mostra A:', aId ? JSON.stringify({ nick: aId.nick, level: aId.level, xp: aId.xp, power: aId.power, car: aId.car }) : 'NAO ACHOU');
  B.send({ type: 'profile_get', pid: aId ? aId.id : '' });
  await sleep(500);
  const prof = B.msgs.filter(m => m.type === 'profile').pop();
  console.log('perfil devolvido:', prof ? JSON.stringify({ of: prof.of, level: prof.level, xp: prof.xp, next: prof.next, invested: prof.invested, power: prof.power, races: prof.races }) : 'NADA');

  // ranking
  B.send({ type: 'ranking_get' });
  await sleep(600);
  const rk = B.msgs.filter(m => m.type === 'ranking').pop();
  console.log('ranking xp:', rk ? rk.xp.slice(0, 4).map(p => p.nick + '=' + p.xp).join(' | ') : 'NADA');
  console.log('ranking total:', rk ? rk.total : '-');

  // convite com distancia
  B.send({ type: 'invite', to: aId ? aId.id : '', wager: 100, dist: 804 });
  await sleep(600);
  const inv = A.msgs.filter(m => m.type === 'invite').pop();
  console.log('convite recebido:', inv ? JSON.stringify({ from: inv.fromNick, wager: inv.wager, dist: inv.dist }) : 'NADA');

  // aceite -> race_start com dist
  if (inv) {
    A.send({ type: 'accept', from: inv.from, wager: inv.wager, dist: inv.dist });
    await sleep(600);
    const rs = B.msgs.filter(m => m.type === 'race_start').pop();
    console.log('race_start:', rs ? JSON.stringify({ dist: rs.dist, wager: rs.wager, rival: rs.rival }) : 'NADA');
  }

  A.ws.close(); B.ws.close();
  await sleep(300);
  process.exit(0);
})();

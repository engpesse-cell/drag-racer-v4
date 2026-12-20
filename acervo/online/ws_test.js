const WebSocket = require('ws');
const url = 'wss://bancada.listerfy.com.br/rt';
function mk(nick) {
  const ws = new WebSocket(url);
  ws.on('open', () => { ws.send(JSON.stringify({type:'hello', nick, car:'ls'})); ws.send(JSON.stringify({type:'lobby', color:'#c1251c', nick})); });
  ws.on('message', d => { const m = JSON.parse(d); if (m.type==='online') console.log(nick, 'ONLINE ->', m.list.map(p=>p.nick+'/'+(p.color||'-')).join(', ')); else console.log(nick, m.type, JSON.stringify(m).slice(0,120)); });
  ws.on('error', e => console.log(nick, 'ERR', e.message));
  return ws;
}
const a = mk('TESTE1');
setTimeout(()=>{ const b = mk('TESTE2'); setTimeout(()=>{ a.close(); b.close(); process.exit(0); }, 2500); }, 700);

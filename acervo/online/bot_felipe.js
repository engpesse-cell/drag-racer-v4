const WebSocket = require('ws');
const w = new WebSocket('wss://bancada.listerfy.com.br/rt');
w.on('open', () => w.send(JSON.stringify({ type: 'hello', nick: 'FELIPE', car: 'audi' })));
w.on('message', d => {
  const m = JSON.parse(d);
  if (m.type === 'invite') {
    console.log('BOT: convite de ' + m.fromNick + ' R$' + m.wager + ' -> aceitando');
    w.send(JSON.stringify({ type: 'accept', from: m.from, wager: m.wager }));
  }
  if (m.type === 'race_start') {
    console.log('BOT: racha contra ' + m.rival + ' começa em ' + Math.round((m.startAt - Date.now()) / 1000) + 's');
    setTimeout(() => {
      w.send(JSON.stringify({ type: 'result', room: m.room, et: 15.2, react: 0.4, top: 170 }));
      console.log('BOT: resultado enviado (15.2 s)');
    }, 22000);
  }
  if (m.type === 'race_result') {
    console.log('BOT: vencedor ' + m.winner + ' · minha caixa R$' + m.money);
  }
});
setTimeout(() => process.exit(0), 45000);

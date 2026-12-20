const WebSocket=require('ws');
const URL='wss://bancada.listerfy.com.br/rt';
const A=new WebSocket(URL), B=new WebSocket(URL);
let invited=false;
A.on('open',()=>A.send(JSON.stringify({type:'hello',nick:'CLEITON',car:'audi'})));
B.on('open',()=>B.send(JSON.stringify({type:'hello',nick:'FELIPE',car:'audi'})));
A.on('message',d=>{const m=JSON.parse(d);
  if(m.type==='online'&&!invited){
    const o=m.list.find(x=>x.nick==='FELIPE');
    if(o){invited=true; A.send(JSON.stringify({type:'invite',to:o.id,wager:500}));}
  }
  if(m.type==='race_start'){ setTimeout(()=>A.send(JSON.stringify({type:'result',room:m.room,et:13.42,react:0.21,top:196})),300); console.log('A start rival='+m.rival); }
  if(m.type==='race_result'){ console.log('A RESULT', m.winner, 'money', m.money, JSON.stringify(m.results).slice(0,80)); }
});
B.on('message',d=>{const m=JSON.parse(d);
  if(m.type==='invite'){ console.log('B recebeu convite de', m.fromNick, m.wager); B.send(JSON.stringify({type:'accept',from:m.from,wager:m.wager})); }
  if(m.type==='race_start'){ setTimeout(()=>B.send(JSON.stringify({type:'result',room:m.room,et:13.88,react:0.30,top:188})),300); console.log('B start rival='+m.rival); }
  if(m.type==='race_result'){ console.log('B RESULT', m.winner, 'money', m.money); }
});
setTimeout(()=>process.exit(0),7000);

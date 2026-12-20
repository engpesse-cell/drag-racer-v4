const WebSocket=require('ws');
const w=new WebSocket('wss://bancada.listerfy.com.br/rt');
w.on('open',()=>w.send(JSON.stringify({type:'hello',nick:'FELIPE',car:'audi'})));
w.on('message',d=>{const m=JSON.parse(d);
  if(m.type==='online'){
    const o=m.list.find(x=>x.nick==='TESTEONL');
    if(o && !w.sent){w.sent=1; setTimeout(()=>w.send(JSON.stringify({type:'invite',to:o.id,wager:300})),600);}
  }
  if(m.type==='race_start'){console.log('SERVER: racha criado com', m.rival);
    setTimeout(()=>w.send(JSON.stringify({type:'result',room:m.room,et:14.10,react:0.25,top:180})),400);}
  if(m.type==='race_result'){console.log('SERVER: resultado', m.winner);}
});
setTimeout(()=>process.exit(0),26000);

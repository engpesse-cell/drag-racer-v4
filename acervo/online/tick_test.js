const WebSocket=require('ws');
const URL='wss://bancada.listerfy.com.br/rt';
const A=new WebSocket(URL), B=new WebSocket(URL);
let invited=false, room=null;
A.on('open',()=>A.send(JSON.stringify({type:'hello',nick:'TICKA',car:'audi'})));
B.on('open',()=>B.send(JSON.stringify({type:'hello',nick:'TICKB',car:'audi'})));
A.on('message',d=>{const m=JSON.parse(d);
  if(m.type==='online'&&!invited){const o=m.list.find(x=>x.nick==='TICKB');
    if(o){invited=true;A.send(JSON.stringify({type:'invite',to:o.id,wager:50}));}}
  if(m.type==='race_start'){room=m.room; console.log('A: racha com',m.rival);
    let n=0; const iv=setInterval(()=>{n++; A.send(JSON.stringify({type:'tick',room,dist:n*20,kmh:120}));
      if(n>=4){clearInterval(iv); A.send(JSON.stringify({type:'result',room,et:12.9,react:0.2,top:200}));}},250);}
});
B.on('message',d=>{const m=JSON.parse(d);
  if(m.type==='invite') B.send(JSON.stringify({type:'accept',from:m.from,wager:m.wager}));
  if(m.type==='rival') console.log('B recebeu rival: dist='+m.dist+' kmh='+m.kmh);
  if(m.type==='race_start'){room=m.room; setTimeout(()=>B.send(JSON.stringify({type:'result',room,et:13.4,react:0.3,top:190})),2600);}
  if(m.type==='race_result') console.log('B: vencedor',m.winner);
});
setTimeout(()=>process.exit(0),9000);

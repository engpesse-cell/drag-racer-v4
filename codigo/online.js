// =====================================================================================
// online.js — RACHA ONLINE DO JOGO DE CARRO (22/11)
//
// Ordem do dono: o fluxo do jogador novo tem que terminar em
// "sozinho / contra IA / MULTIPLAYER". O multiplayer NÃO é botão cosmético: usa o servidor
// que já está no ar (`bancada-online.service`, wss://<host>/rt, porta 8787), o mesmo do
// racha de moto. Protocolo lido no servidor (/root/bancada-online/server.js):
//   → hello{nick,car}          ← welcome{id,nick,...}
//   → pair{dist}               ← pair_wait        (na fila, espera alguém)
//                              ← race_start{room,dist,startAt,rival}
//   → tick{room,dist,kmh}      ← rival{dist,kmh}  (posição do adversário)
//   → result{room,et}          ← race_result{...}
//
// O jogo não simula o rival online: ele RECEBE a posição. Quem manda é a contagem do
// servidor (startAt), para os dois largarem no mesmo instante.
// =====================================================================================
window.Online = (function () {
  var ws = null, meuId = null, sala = null, rival = null, startAt = 0, dist = 402;
  var distRival = 0, kmhRival = 0, estado = 'off', msg = '', tentativas = 0, nick = '';
  var lastTick = 0, ultimoErro = '', resultado = null, largada = 0;
  var pairPendente = false;   // pediu fila antes do socket abrir: manda no `welcome`

  function url() {
    return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/rt';
  }

  function manda(o) { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (e) {} }

  function apelido() {
    if (nick) return nick;
    try { nick = (localStorage.getItem('piloto.nick') || '').trim(); } catch (e) {}
    if (!nick) {
      nick = 'PILOTO' + Math.floor(100 + Math.random() * 900);
      try { localStorage.setItem('piloto.nick', nick); } catch (e) {}
    }
    return nick.slice(0, 14).toUpperCase();
  }

  function liga(carro) {
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) return estado;
    estado = 'conectando'; msg = 'conectando ao servidor de racha…';
    try { ws = new WebSocket(url()); } catch (e) {
      estado = 'erro'; msg = 'servidor de racha indisponível'; return estado;
    }
    ws.onopen = function () {
      tentativas = 0;
      manda({ type: 'hello', nick: apelido(), car: carro || 'audi' });
    };
    ws.onmessage = function (ev) {
      var m = {};
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.type === 'welcome') {
        meuId = m.id; estado = 'pronto'; msg = 'conectado como ' + m.nick;
        // MEDIDO (22/11, teste com 2 navegadores): `procura()` era chamado no mesmo instante
        // que `liga()`, com o socket ainda CONECTANDO — o pedido de fila caía no vazio e os
        // dois jogadores ficavam "conectado" sem parear para sempre. Agora a fila é
        // reenviada aqui, quando o servidor confirma a identidade.
        if (pairPendente) { pairPendente = false; manda({ type: 'pair', dist: dist }); estado = 'fila'; msg = 'procurando adversário…'; }
      }
      else if (m.type === 'pair_wait') { estado = 'fila'; msg = 'procurando adversário…'; }
      else if (m.type === 'race_start') {
        sala = m.room; dist = m.dist || 402; startAt = m.startAt || (Date.now() + 4000);
        rival = m.rival || 'ADVERSÁRIO';
        distRival = 0; kmhRival = 0; resultado = null;
        estado = 'largada';
        msg = 'largada contra ' + rival + ' · ' + dist + ' m';
        if (window.Jogo && Jogo.onlineLargada) { try { Jogo.onlineLargada(rival, startAt); } catch (e) {} }
      }
      else if (m.type === 'rival') { distRival = Number(m.dist) || 0; kmhRival = Number(m.kmh) || 0; }
      else if (m.type === 'race_result') {
        resultado = m; estado = 'fim';
        msg = m.winner === meuId ? 'VOCÊ GANHOU' : ('VENCEU ' + (m.winnerNick || rival || '?'));
        if (window.Jogo && Jogo.onlineResultado) { try { Jogo.onlineResultado(m); } catch (e) {} }
      }
      else if (m.type === 'err') { ultimoErro = m.msg || ''; msg = m.msg || ''; }
      else if (m.type === 'kicked') { estado = 'erro'; msg = 'mesmo apelido aberto em outra janela'; }
    };
    ws.onclose = function () {
      if (estado !== 'erro') { estado = 'off'; msg = 'desconectado'; }
      sala = null;
    };
    ws.onerror = function () { ultimoErro = 'falha de rede'; };
    return estado;
  }

  function procura(metros) {
    dist = [201, 402, 804, 1609].indexOf(Number(metros)) >= 0 ? Number(metros) : 402;
    if (!ws || ws.readyState !== 1) { liga(); pairPendente = true; }
    else manda({ type: 'pair', dist: dist });
    estado = 'fila'; msg = 'procurando adversário…';
    return estado;
  }

  function desiste() { manda({ type: 'pair_cancel' }); estado = 'pronto'; msg = 'busca cancelada'; }

  // chamado todo quadro pelo jogo quando o racha está valendo
  function passo(distMinha, kmhMinha) {
    if (!sala) return null;
    var agora = Date.now();
    if (agora - lastTick > 90) {
      lastTick = agora;
      manda({ type: 'tick', room: sala, dist: Math.round(distMinha * 10) / 10, kmh: Math.round(kmhMinha) });
    }
    return { dist: distRival, kmh: kmhRival, largou: agora >= startAt };
  }

  function termina(et) {
    if (!sala) return;
    manda({ type: 'result', room: sala, et: et, react: 0, top: 0, broken: false });
  }

  function diag() {
    return {
      estado: estado, msg: msg, nick: apelido(), id: meuId, sala: sala, rival: rival,
      dist: dist, distRival: +distRival.toFixed(1), kmhRival: Math.round(kmhRival),
      startAt: startAt, resta_ms: startAt ? Math.max(0, startAt - Date.now()) : 0,
      erro: ultimoErro, resultado: resultado
    };
  }

  return {
    liga: liga, procura: procura, desiste: desiste, passo: passo, termina: termina, diag: diag,
    get estado() { return estado; }, get rival() { return rival; },
    get sala() { return sala; }, get ativo() { return !!sala; },
    get largou() { return !!startAt && Date.now() >= startAt; },
    get startAt() { return startAt; },
    get distRival() { return distRival; }
  };
})();

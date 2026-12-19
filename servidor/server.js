// bancada-online — presença, intimação e racha de 402 m com aposta.
// Sem banco: estado em memória + carteira em JSON. Um processo, uma porta.
const { WebSocketServer } = require('ws');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8787;
const WALLET_FILE = path.join(__dirname, 'wallets.json');
const START_MONEY = 6000;

let wallets = {};
try { wallets = JSON.parse(fs.readFileSync(WALLET_FILE, 'utf8')); } catch (e) { wallets = {}; }
let saveT = null;
function saveWallets() {
  clearTimeout(saveT);
  saveT = setTimeout(function () {
    try { fs.writeFileSync(WALLET_FILE, JSON.stringify(wallets, null, 1)); } catch (e) {}
  }, 800);
}
function wallet(nick) {
  if (!wallets[nick]) {
    wallets[nick] = { money: START_MONEY, wins: 0, losses: 0, best: null,
      xp: 0, level: 1, car: null, invested: 0, power: 0, torque: 0, races: 0, lastSeen: 0,
      streak: 0, bestStreak: 0, wonStake: 0, lostStake: 0, dynos: 0, bests: {} };
  }
  const w = wallets[nick];
  // migracao leve: campos novos em carteiras antigas
  if (w.xp == null) w.xp = 0;
  if (w.level == null) w.level = 1;
  if (w.invested == null) w.invested = 0;
  if (w.power == null) w.power = 0;
  if (w.torque == null) w.torque = 0;
  if (w.races == null) w.races = (w.wins || 0) + (w.losses || 0);
  return w;
}

// XP -> nivel: curva suave, cada nivel pede um pouco mais
function levelOf(xp) {
  return Math.max(1, Math.floor(Math.sqrt(Math.max(0, xp) / 120)) + 1);
}
// xp para ALCANCAR o nivel L = 120*(L-1)^2  (mesma curva do cliente)
function xpFloor(level) { return 120 * Math.pow(Math.max(1, level) - 1, 2); }
function xpForNext(level) { return xpFloor(level + 1); }

// O CLIENTE manda estatistica de perfil (xp, carro, pecas). Dinheiro NUNCA vem
// do cliente: so o servidor mexe em carteira, senao qualquer um edita no console.
function applyProfile(w, p) {
  if (!p || typeof p !== 'object') return;
  const xp = Math.max(0, Math.min(1000000, Math.round(Number(p.xp) || 0)));
  if (xp > (w.xp || 0)) w.xp = xp;                 // xp so sobe
  if (p.car) w.car = String(p.car).slice(0, 24);
  w.invested = Math.max(0, Math.min(999999, Math.round(Number(p.invested) || 0)));
  w.power = Math.max(0, Math.min(3000, Math.round(Number(p.power) || 0)));
  w.torque = Math.max(0, Math.min(3000, Math.round(Number(p.torque) || 0)));
  w.races = Math.max(w.races || 0, Math.round(Number(p.races) || 0));
  w.level = levelOf(w.xp);
  w.bests = w.bests || {};
  if (p.best && p.best.dist && p.best.et > 0) {
    const d = String(p.best.dist);
    const cur = w.bests[d];
    if (!cur || p.best.et < cur.et) w.bests[d] = { et: Number(p.best.et), top: Number(p.best.top) || 0,
      react: Number(p.best.react) || 0, at: Date.now() };
  }
  saveWallets();
}

const clients = new Map();   // id -> {ws, nick, car, id}
const nickToId = new Map();
const rooms = new Map();     // id -> {a, b, wager, results:{}, t}
let waiting = [];            // fila do CORRER no lobby (pareamento)
let seq = 1;

function send(id, msg) {
  const c = clients.get(id);
  if (c && c.ws.readyState === 1) c.ws.send(JSON.stringify(msg));
}
function broadcast(msg, exceptId) {
  for (const [id, c] of clients) if (id !== exceptId && c.ws.readyState === 1) c.ws.send(JSON.stringify(msg));
}
function presence() {
  const list = [];
  for (const [id, c] of clients) {
    const w = wallet(c.nick);
    list.push({
      id, nick: c.nick, car: c.car || w.car, money: w.money,
      wins: w.wins, losses: w.losses, best: w.best,
      xp: w.xp, level: levelOf(w.xp), invested: w.invested,
      power: w.power, torque: w.torque, races: w.races,
      color: c.color || null, ready: !!c.ready, voice: !!c.voice
    });
  }
  return { type: 'online', list };
}

// ---------------------------------------------------------------- RANKING
// Dois quadros: experiencia e melhor tempo de arrancada (por distancia).
function ranking() {
  const all = Object.keys(wallets).filter(function (n) { return n && n !== 'null' && n !== 'undefined'; })
    .map(function (nick) {
    const w = wallet(nick);
    const on = nickToId.has(nick);
    return { nick, xp: w.xp || 0, level: levelOf(w.xp || 0), money: w.money,
      wins: w.wins || 0, losses: w.losses || 0, races: w.races || 0,
      invested: w.invested || 0, power: w.power || 0, car: w.car || null,
      best: w.best || null, online: on, bests: w.bests || {} };
  });
  const porXp = all.slice().sort(function (a, b) { return b.xp - a.xp; }).slice(0, 20);
  const porTempo = all.filter(function (p) { return p.best && p.best.et > 0; })
    .sort(function (a, b) { return a.best.et - b.best.et; }).slice(0, 20);
  const porCarteira = all.slice().sort(function (a, b) { return b.money - a.money; }).slice(0, 20);
  return { type: 'ranking', xp: porXp, tempo: porTempo, carteira: porCarteira, total: all.length };
}
function pushPresence() {
  var p = presence();
  console.log('[presenca] ' + p.list.length + ' cliente(s): ' +
    p.list.map(function (x) { return (x.nick || '?') + '#' + x.id; }).join(' '));
  broadcast(p);
}

// ---------------------------------------------------------------------------
// HTTP simples no MESMO porto: recebe o log de sessao do jogo (POST /log) e
// grava em disco, para o agente ler sem depender do jogador baixar e enviar.
const http = require('http');
const LOGDIR = path.join(__dirname, 'logs');
try { fs.mkdirSync(LOGDIR, { recursive: true }); } catch (e) {}

const httpServer = http.createServer(function (req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  if (req.method === 'POST' && req.url.split('?')[0] === '/log') {
    let corpo = '', limite = 16 * 1024 * 1024;
    req.on('data', function (c) {
      corpo += c;
      if (corpo.length > limite) { req.destroy(); }
    });
    req.on('end', function () {
      try {
        const q = new URLSearchParams((req.url.split('?')[1] || ''));
        let nome = (q.get('nome') || '').replace(/[^\w.\-]/g, '').slice(0, 80);
        if (!nome) nome = 'bancada-log-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.txt';
        const arq = path.join(LOGDIR, nome);
        fs.writeFileSync(arq, corpo, 'utf8');
        console.log('[log] recebido ' + corpo.length + ' bytes -> ' + nome);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: 1, arquivo: nome, bytes: corpo.length }));
      } catch (e) {
        res.writeHead(500); res.end('erro');
      }
    });
    return;
  }
  if (req.method === 'GET' && req.url.split('?')[0] === '/log/list') {
    try {
      const lista = fs.readdirSync(LOGDIR).map(function (f) {
        const st2 = fs.statSync(path.join(LOGDIR, f));
        return { arquivo: f, bytes: st2.size, quando: st2.mtime.toISOString() };
      }).sort(function (a, b) { return a.quando < b.quando ? 1 : -1; });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(lista));
    } catch (e) { res.writeHead(500); return res.end('[]'); }
  }
  res.writeHead(404); res.end('nao');
});
httpServer.listen(PORT, function () { console.log('[log] http+ws em ' + PORT); });

const wss = new WebSocketServer({ server: httpServer });

// HEARTBEAT: socket morto (celular que dormiu, aba fechada) ficava na lista como
// fantasma. A cada 25 s manda ping; quem nao responde em 2 ciclos e derrubado.
const alive = new Set();
setInterval(function () {
  for (const [id, c] of clients) {
    if (!alive.has(id)) {
      try { c.ws.terminate(); } catch (e) {}
      clients.delete(id);
      if (c.nick && nickToId.get(c.nick) === id) nickToId.delete(c.nick);
      console.log('[online] fantasma removido: ' + (c.nick || id));
      pushPresence();
      continue;
    }
    alive.delete(id);
    try { c.ws.ping(); } catch (e) {}
  }
}, 25000);
console.log('[online] escutando na porta ' + PORT);

wss.on('connection', function (ws) {
  const id = 'c' + (seq++);
  console.log('[online] conectou ' + id + ' (total ' + (clients.size + 1) + ')');
  clients.set(id, { ws, nick: null, id });
  alive.add(id);
  ws.on('message', function (raw) {
    let m;
    try { m = JSON.parse(raw.toString()); } catch (e) { return; }
    const me = clients.get(id);
    if (!me) return;

    if (m.type === 'hello') {
      const nick = String(m.nick || '').trim().toUpperCase().slice(0, 14) || ('PILOTO' + id);
      // mesmo nick em outra aba: derruba a antiga
      if (nickToId.has(nick)) {
        const old = nickToId.get(nick);
        if (old !== id) { send(old, { type: 'kicked', why: 'mesmo nick em outra janela' }); try { clients.get(old).ws.close(); } catch (e) {} }
      }
      me.nick = nick; me.car = m.car || 'audi';
      nickToId.set(nick, id);
      const w = wallet(nick);
      if (m.profile) applyProfile(w, m.profile);
      w.lastSeen = Date.now();
      send(id, { type: 'welcome', id, nick, money: w.money, wins: w.wins, losses: w.losses,
        best: w.best, xp: w.xp, level: levelOf(w.xp), invested: w.invested });
      pushPresence();
      return;
    }

    if (m.type === 'invite') {
      const to = String(m.to || '');
      const target = clients.get(to);
      if (!target) return send(id, { type: 'err', msg: 'piloto saiu' });
      const wager = Math.max(0, Math.min(5000, Math.round(Number(m.wager) || 0)));
      // DISTANCIA da arrancada: 201, 402, 804 ou 1609 m
      const dist = [201, 402, 804, 1609].indexOf(Number(m.dist)) >= 0 ? Number(m.dist) : 402;
      const w1 = wallet(me.nick), w2 = wallet(target.nick);
      if (wager > w1.money) return send(id, { type: 'err', msg: 'aposta maior que sua caixa' });
      if (wager > w2.money) return send(id, { type: 'err', msg: 'o outro não tem caixa pra apostar' });
      send(to, { type: 'invite', from: id, fromNick: me.nick, wager, dist });
      send(id, { type: 'invited', to: target.nick || '?', wager, dist });
      return;
    }

    if (m.type === 'accept') {
      const from = clients.get(String(m.from || ''));
      if (!from) return send(id, { type: 'err', msg: 'convite expirou' });
      const wager = Math.max(0, Math.round(Number(m.wager) || 0));
      const roomId = 'r' + (seq++);
      const aid = m.from;                       // id do desafiante (vem no convite)
      const dist = [201, 402, 804, 1609].indexOf(Number(m.dist)) >= 0 ? Number(m.dist) : 402;
      rooms.set(roomId, { a: aid, b: id, wager, dist, results: {}, t: Date.now() });
      const startAt = Date.now() + 4200;
      send(aid, { type: 'race_start', room: roomId, wager, dist, startAt, rival: me.nick });
      send(id, { type: 'race_start', room: roomId, wager, dist, startAt, rival: from.nick });
      console.log('[online] racha ' + (from.nick || '?') + ' x ' + (me.nick || '?') + ' R$' + wager);
      return;
    }

    if (m.type === 'decline') {
      const from = clients.get(String(m.from || ''));
      if (from) send(nickToId.get(from.nick), { type: 'declined', by: me.nick });
      return;
    }

    if (m.type === 'result') {
      const room = rooms.get(String(m.room || ''));
      if (!room) return;
      if (room.a !== id && room.b !== id) return;
      if (room.results[id]) return;
      room.results[id] = { et: Number(m.et) || 99, react: Number(m.react) || 0,
        top: Number(m.top) || 0, broken: !!m.broken };
      if (Object.keys(room.results).length < 2) return;
      // vencedor: menor tempo total (reacao + 402 m). Quem quebrou, perde.
      const ids = [room.a, room.b];
      const score = function (cid) {
        const r = room.results[cid];
        return (r.broken ? 999 : 0) + r.et + Math.max(0, r.react);
      };
      const winner = score(ids[0]) <= score(ids[1]) ? ids[0] : ids[1];
      const loser = winner === ids[0] ? ids[1] : ids[0];
      const wn = clients.get(winner).nick, ln = clients.get(loser).nick;
      const ww = wallet(wn), lw = wallet(ln);
      ww.money += room.wager; lw.money -= room.wager;
      ww.wins++; lw.losses++;
      const wr = room.results[winner];
      if (!ww.best || wr.et < ww.best.et) ww.best = { et: wr.et, top: wr.top, at: Date.now() };
      // melhor tempo por distancia (ranking de arrancada)
      ww.bests = ww.bests || {};
      const dkey = String(room.dist || 402);
      if (!ww.bests[dkey] || wr.et < ww.bests[dkey].et) {
        ww.bests[dkey] = { et: wr.et, top: wr.top, react: wr.react, at: Date.now() };
      }
      // XP: ganhar vale mais; correr ja rende
      ww.xp = (ww.xp || 0) + 120 + Math.round(room.wager / 50);
      lw.xp = (lw.xp || 0) + 40;
      ww.races = (ww.races || 0) + 1; lw.races = (lw.races || 0) + 1;
      ww.streak = (ww.streak || 0) + 1;
      ww.bestStreak = Math.max(ww.bestStreak || 0, ww.streak);
      lw.streak = 0;
      ww.wonStake = (ww.wonStake || 0) + room.wager;
      lw.lostStake = (lw.lostStake || 0) + room.wager;
      ww.level = levelOf(ww.xp); lw.level = levelOf(lw.xp);
      saveWallets();
      rooms.delete(String(m.room));
      [room.a, room.b].forEach(function (cid) {
        send(cid, { type: 'race_result', winner: wn, loser: ln, wager: room.wager, dist: room.dist || 402,
          xp: wallet(clients.get(cid).nick).xp, level: levelOf(wallet(clients.get(cid).nick).xp),
          results: { [clients.get(room.a).nick]: room.results[room.a], [clients.get(room.b).nick]: room.results[room.b] },
          money: wallet(clients.get(cid).nick).money });
      });
      pushPresence();
      return;
    }

    if (m.type === 'tick') {
      // posicao na pista durante o racha: repassa pro rival (quem esta na frente)
      const room = rooms.get(String(m.room || ''));
      if (!room) return;
      const other = room.a === id ? room.b : (room.b === id ? room.a : null);
      if (other) send(other, { type: 'rival', dist: Number(m.dist) || 0,
        kmh: Number(m.kmh) || 0, broken: !!m.broken });
      return;
    }

    if (m.type === 'profile') {
      applyProfile(wallet(me.nick), m.profile);
      pushPresence();
      return;
    }

    // PERFIL DE ALGUEM: o lobby mostra nick; clicar pede o detalhe
    if (m.type === 'profile_get') {
      const c = clients.get(String(m.pid || ''));
      const nick = c ? c.nick : String(m.nick || '');
      if (!nick) return send(id, { type: 'profile', err: 'piloto saiu' });
      const w = wallet(nick);
      // posicao no ranking geral (por XP)
      const todos = Object.keys(wallets).filter(function (n) { return n && n !== 'null'; });
      todos.sort(function (a, b) { return (wallet(b).xp || 0) - (wallet(a).xp || 0); });
      const pos = todos.indexOf(nick) + 1;
      return send(id, { type: 'profile', of: nick, online: !!c, rank: pos, ofTotal: todos.length,
        xp: w.xp, level: levelOf(w.xp), next: xpForNext(levelOf(w.xp)),
        money: w.money, invested: w.invested, power: w.power, torque: w.torque,
        car: w.car, wins: w.wins, losses: w.losses, races: w.races,
        base: xpFloor(levelOf(w.xp)), streak: w.streak || 0, bestStreak: w.bestStreak || 0,
        wonStake: w.wonStake || 0, lostStake: w.lostStake || 0, dynos: w.dynos || 0,
        best: w.best, bests: w.bests || {} });
    }

    if (m.type === 'ranking_get') { send(id, ranking()); return; }
    if (m.type === 'presence_get') {
      const pp = presence();
      console.log('[busca] ' + (me.nick || '?') + '#' + id + ' -> ' + pp.list.length + ' cliente(s): ' +
        pp.list.map(function (x) { return (x.nick || '?') + '#' + x.id; }).join(' '));
      send(id, pp);
      return;
    }

    // ---------------- LOBBY (tela inicial) -------------------------------
    // Cor da carroceria e estado de pronto vivem no SERVIDOR para o outro
    // piloto ver a cor certa no segundo box, sem passar pelo cliente dele.
    if (m.type === 'lobby') {
      if (typeof m.color === 'string' && /^#[0-9a-f]{6}$/i.test(m.color)) me.color = m.color;
      if (m.nick) me.nick = String(m.nick).toUpperCase().slice(0, 14);
      if (m.ready !== undefined) me.ready = !!m.ready;
      pushPresence();
      return;
    }

    // ---------------- VOZ (WebRTC: só o sinal passa por aqui) -------------
    if (m.type === 'voice_on' || m.type === 'voice_off') {
      me.voice = (m.type === 'voice_on');
      pushPresence();
      // avisa quem já está com o mic aberto para negociar com este
      for (const [oid, oc] of clients) {
        if (oid !== id) send(oid, { type: 'voice_peers', who: me.nick, on: me.voice });
      }
      return;
    }
    if (m.type === 'voice') {
      const alvo = clients.get(String(m.to || ''));
      if (!alvo) return;
      send(alvo.id, { type: 'voice', from: id, fromNick: me.nick, sdp: m.sdp || null, ice: m.ice || null });
      return;
    }

    // ---------------- PAREAMENTO PARA A LARGADA ---------------------------
    // O botão CORRER entra numa fila. Dois na fila = racha criado na hora,
    // sem convite nem aposta (lobby é pra rachar com o amigo, não pra cobrar).
    if (m.type === 'pair') {
      waiting = waiting.filter(function (cid) {
        const c = clients.get(cid);
        return c && (Date.now() - (c.pairT || 0)) < 60000;
      });
      const outro = waiting.filter(function (cid) { return cid !== id; })[0];
      if (!outro) {
        me.pairT = Date.now();
        if (waiting.indexOf(id) < 0) waiting.push(id);
        send(id, { type: 'pair_wait' });
        return;
      }
      waiting = waiting.filter(function (cid) { return cid !== outro && cid !== id; });
      const a = clients.get(outro), b2 = me;
      const roomId = 'p' + (seq++);
      const dist = [201, 402, 804, 1609].indexOf(Number(m.dist)) >= 0 ? Number(m.dist) : 402;
      rooms.set(roomId, { a: outro, b: id, wager: 0, dist, results: {}, t: Date.now() });
      const startAt = Date.now() + 9500;
      send(outro, { type: 'race_start', paired: true, room: roomId, wager: 0, dist, startAt,
        rival: b2.nick, rivalColor: b2.color || null });
      send(id, { type: 'race_start', paired: true, room: roomId, wager: 0, dist, startAt,
        rival: a.nick, rivalColor: a.color || null });
      a.ready = false; b2.ready = false;
      console.log('[lobby] largada pareada ' + (a.nick || '?') + ' x ' + (b2.nick || '?'));
      pushPresence();
      return;
    }
    if (m.type === 'pair_cancel') {
      waiting = waiting.filter(function (cid) { return cid !== id; });
      send(id, { type: 'pair_cancel' });
      return;
    }

    if (m.type === 'ping') { send(id, { type: 'pong', t: m.t }); return; }
  });

  ws.on('pong', function () { alive.add(id); });
  ws.on('close', function (code, why) {
    const me = clients.get(id);
    console.log('[online] fechou ' + id + ' (' + (me && me.nick) + ') codigo=' + code + ' motivo=' + (why || '-'));
    if (me && me.nick && nickToId.get(me.nick) === id) nickToId.delete(me.nick);
    clients.delete(id);
    waiting = waiting.filter(function (cid) { return cid !== id; });
    // avisa o rival se havia racha aberto
    for (const [rid, r] of rooms) {
      if (r.a === id || r.b === id) {
        const other = r.a === id ? r.b : r.a;
        send(other, { type: 'race_abandoned', by: me && me.nick });
        rooms.delete(rid);
      }
    }
    pushPresence();
  });
});

(() => {
  'use strict';

  const dia = 86_400_000;
  const pistas = [
    { nome:'Copacabana', distancia:402, foto:'arte-2026/fases/br2-copacabana_1.png' },
    { nome:'Paulista', distancia:201, foto:'arte-2026/fases/br1-paulista_1.png' },
    { nome:'Niterói', distancia:804, foto:'arte-2026/fases/br3-niteroi_1.png' }
  ];
  const perfis = [
    { handle:'brasa-demo', nome:'Bia Brasa', pais:'BR', nivel:12, xp:1240, presenca:'online', horas:19, corridas:58, vitorias:34, derrotas:24,
      garagem:[['civic',2,16800,['Coletor 4–2–1','Embreagem reforçada','Pneus de rua']],['opala',1,23500,['Comando de rua','Diferencial original']]],
      tempos:[[0,'civic',10.812],[1,'civic',7.192],[2,'opala',17.607]], conquistas:['Primeira vitória','Rainha da reta'] },
    { handle:'vapor-demo', nome:'Nico Vapor', pais:'PT', nivel:8, xp:810, presenca:'há 2 h', horas:12, corridas:39, vitorias:20, derrotas:19,
      garagem:[['vr6',2,21500,['Filtro esportivo','Câmbio curto','Pneus semisslick']]],
      tempos:[[0,'vr6',11.031],[2,'vr6',17.420]], conquistas:['Mestre da largada'] },
    { handle:'lima-demo', nome:'Sol Lima', pais:'AR', nivel:6, xp:640, presenca:'há 2 h', horas:8, corridas:25, vitorias:11, derrotas:14,
      garagem:[['opala',1,24200,['Comando de rua','Embreagem original','Pneus de rua']]],
      tempos:[[1,'opala',7.084],[0,'opala',11.521]], conquistas:['Primeira passada'] },
    { handle:'neon-demo', nome:'Ivo Neon', pais:'CL', nivel:10, xp:1030, presenca:'online', horas:15, corridas:46, vitorias:27, derrotas:19,
      garagem:[['civic',1,14700,['Filtro esportivo','Câmbio original','Pneus de rua']]],
      tempos:[[2,'civic',17.162],[0,'civic',11.206]], conquistas:['Caçador de recordes'] }
  ];
  for (const p of perfis) {
    p.visibilidade = { presenca:true, tempoJogo:true, derrotas:true, ...(p.handle === 'lima-demo' ? { presenca:false, tempoJogo:false, derrotas:false } : {}) };
  }

  const chave = 'arrancada.social.local';
  let salvo;
  try { salvo = JSON.parse(localStorage.getItem(chave)); } catch { /* Sessão em memória. */ }
  const estado = { desafios:{}, seguindo:{}, visibilidade:{}, conta:null, fichas:0, semanas:{}, chefes:{}, ...salvo };
  function salvar() {
    try { localStorage.setItem(chave, JSON.stringify(estado)); } catch { /* Sessão em memória. */ }
  }

  const semana = (agora = Date.now()) => {
    const indice = Math.floor((agora - 4 * dia) / (7 * dia));
    const inicio = (4 + indice * 7) * dia;
    return { id:String(inicio), fim:inicio + 7 * dia, pista:pistas[indice % pistas.length] };
  };
  const perfil = handle => perfis.find(p => p.handle === handle);
  const pista = nome => pistas.find(p => p.nome === nome);
  const tempos = perfis.flatMap(p => p.tempos.map(([i, carroId, tempo]) =>
    ({ ...pistas[i], carroId, tempo, handle:p.handle, pais:p.pais })));
  const ranking = (nome, distancia, locais = []) => [
    ...tempos.filter(t => t.nome === nome && t.distancia === distancia),
    ...locais.filter(r => !r.foul && (r.pista || 'Copacabana') === nome && r.distancia === distancia && r.et > 0)
      .map(r => ({ ...r, nome:r.pista || 'Copacabana', tempo:r.et, handle:r.handle || 'piloto-local', pais:r.pais || '—' }))
  ].sort((a,b) => a.tempo - b.tempo);

  function criar({ deHandle, nome, pais, pista, distancia, carroId, tempo, replay }) {
    const id = globalThis.crypto?.randomUUID?.() || (Date.now().toString(36) + Math.random().toString(36).slice(2));
    const desafio = { id, deHandle, nome, pais, pista, distancia, carroId, tempo, replay, validade:Date.now() + 7 * dia,
      aceito:false, resultado:null };
    estado.desafios[id] = desafio;
    salvar();
    return desafio;
  }

  function fixture(p, carroId) {
    const marca = tempos.find(t => t.handle === p.handle && t.carroId === carroId) || tempos.find(t => t.handle === p.handle);
    const local = pista(marca.nome);
    return { deHandle:p.handle, nome:p.nome, pais:p.pais, pista:local.nome, distancia:local.distancia,
      carroId:marca.carroId, tempo:marca.tempo, replay:[0, .02, .09, .22, .39, .57, .77, 1] };
  }

  function abrir(id, hash) {
    if (!/^[a-z0-9-]{1,64}$/.test(id || '')) return null;
    if (Object.hasOwn(estado.desafios, id)) return estado.desafios[id];
    try {
      const bruto = new URLSearchParams(hash.slice(1)).get('card');
      if (!bruto || bruto.length > 2500) return null;
      const { deHandle, nome, pais, pista:nomePista, distancia, carroId, tempo, validade, replay } = JSON.parse(bruto);
      if (!/^[a-z0-9-]{1,32}$/.test(deHandle) || typeof nome !== 'string' || nome.length > 32 ||
          !/^(?:[A-Z]{2}|—)$/.test(pais) || pista(nomePista)?.distancia !== distancia ||
          !window.ARRANCADA_CATALOGO.carros.some(c => c.id === carroId) ||
          !Number.isFinite(tempo) || tempo <= 0 || tempo > 300 || !Number.isFinite(validade) ||
          validade > Date.now() + 7 * dia + 600_000 || validade <= 0 ||
          !Array.isArray(replay) || replay.length > 64 || replay.some(x => !Number.isFinite(x) || x < 0 || x > 1)) return null;
      const desafio = { id, deHandle, nome, pais, pista:nomePista, distancia, carroId, tempo, validade, replay, aceito:false, resultado:null };
      estado.desafios[id] = desafio;
      salvar();
      return desafio;
    } catch { return null; }
  }

  function link(desafio) {
    const { id, aceito, resultado, ...card } = desafio;
    const url = new URL(location.href);
    url.search = new URLSearchParams({ tela:'desafio', d:id });
    url.hash = new URLSearchParams({ card:JSON.stringify(card) });
    return url;
  }

  async function cadastrar(nome, senha) {
    const handle = (nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'piloto') + '-local';
    // Credencial apenas do protótipo, guardada separadamente de qualquer perfil compartilhável.
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveBits']);
    const hash = await crypto.subtle.deriveBits({ name:'PBKDF2', salt, iterations:600_000, hash:'SHA-256' }, base, 256);
    estado.conta = { nome, handle, salt:[...salt], verificador:[...new Uint8Array(hash)] };
    salvar();
  }

  window.ARRANCADA_SOCIAL = { estado, pistas, perfis, perfil, pista, tempos, ranking, criar, fixture, abrir, link, semana, cadastrar, salvar };
})();

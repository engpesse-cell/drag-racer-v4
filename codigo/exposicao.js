// exposicao.js — O CAR SHOW: o carro parado ganhando crédito, e o espaço de anúncio.
//
// Veio do Drag Racer V3 (mecânica original, lida no .swf): você paga Cr para expor o
// carro numa das seções do salão, visitantes passam e você acumula crédito. As seções
// e os preços são os do jogo original:
//   Outskirts (0 Cr) · Hi-Rev Tuners (100) · 'Pump It UP!' (100) · Luxury (200)
//   Food Court (200) · Main Floor (500) · Front Entrance (1000)
//
// O QUE É NOSSO (a virada de negócio): o tempo de exposição é TEMPO DE ESPERA, e tempo
// de espera é inventário publicitário. Enquanto o carro está exposto, o jogador tem um
// slot de vídeo patrocinado na tela. Assistir inteiro rende bônus de crédito no jogo —
// ou seja, o jogador é pago em moeda do jogo para ver o anúncio, e o anúncio é a receita.
// O slot é plugável: window.EXPO_AD = {src:'...', titulo:'...', link:'...'}.
// Sem src, o slot aparece em modo CARTAO (prova de layout, contador real, sem fraude).

window.Exposicao = (function () {
  var T = THREE;
  var PALCO = { x: -78, z: -27 };            // longe da pista, atras da largada

  // custo em Cr, visitantes por minuto, crédito por minuto
  var SECOES = [
    { id: 'outskirts', nome: 'Outskirts',        custo: 0,    vis: 30,  crMin: 2,  nota: 'estacionamento de terra, quase ninguém passa' },
    { id: 'hirev',     nome: 'Hi-Rev Tuners',    custo: 100,  vis: 110, crMin: 8,  nota: 'galera de turbo, olho treinado' },
    { id: 'pump',      nome: "'Pump It UP!'",    custo: 100,  vis: 120, crMin: 9,  nota: 'som alto, público animado' },
    { id: 'luxury',    nome: 'Luxury Section',   custo: 200,  vis: 200, crMin: 15, nota: 'carro de alto padrão tem que estar aqui' },
    { id: 'food',      nome: 'Food Court',       custo: 200,  vis: 180, crMin: 12, nota: 'passa gente o tempo todo' },
    { id: 'main',      nome: 'Main Floor',       custo: 500,  vis: 400, crMin: 30, nota: 'o meio do salão, onde todo mundo para' },
    { id: 'front',     nome: 'Front Entrance',   custo: 1000, vis: 700, crMin: 55, nota: 'primeira coisa que se vê ao entrar' }
  ];

  var DURACAO = 120;                          // s de exposição por sessão
  var BONUS = 0.5;                            // +50% no total se assistir o patrocinado

  var palco = null, aberto = false, secao = null;
  var t = 0, visitas = 0, cr = 0, bonusOk = false, encerrado = false;
  var video = { aberto: false, t: 0, dur: 30, pronto: false, src: '' };
  var creditoAplicado = 0;
  var el = {};

  // ------------------------------------------------------------ carteira
  function carteira() {
    try { return JSON.parse(localStorage.getItem('arrancada_carteira') || '{"cr":0,"expo":0}'); }
    catch (e) { return { cr: 0, expo: 0 }; }
  }
  function salvaCarreira(c) {
    try { localStorage.setItem('arrancada_carteira', JSON.stringify(c)); }
    catch (e) { falhou('carteira:gravar', e); }  // modo privado/cota cheia: perde o save, avisa no console
  }

  // ------------------------------------------------------------ palco 3D
  function montaPalco(scene) {
    if (palco) return palco;
    var G = new T.Group();
    // piso polido (disco escuro com brilho)
    var piso = new T.Mesh(new T.CircleGeometry(11, 48),
      new T.MeshStandardMaterial({ color: 0x10141a, roughness: 0.18, metalness: 0.55 }));
    piso.rotation.x = -Math.PI / 2; piso.position.y = 0.01; piso.receiveShadow = true;
    G.add(piso);
    // anel de luz no chão
    [4.2, 6.4, 8.6].forEach(function (r, i) {
      var anel = new T.Mesh(new T.TorusGeometry(r, 0.022, 6, 96),
        new T.MeshBasicMaterial({ color: i === 1 ? 0xc0392b : 0xe8e4da,
          transparent: true, opacity: 0.30 - i * 0.07 }));
      anel.rotation.x = -Math.PI / 2; anel.position.y = 0.02; G.add(anel);
    });
    // pedestal
    var ped = new T.Mesh(new T.CylinderGeometry(4.6, 4.9, 0.16, 48),
      new T.MeshStandardMaterial({ color: 0x1a1f26, roughness: 0.35, metalness: 0.4 }));
    ped.position.y = 0.08; G.add(ped);
    // parede de fundo curva (leve, só para recortar o carro)
    var parede = new T.Mesh(new T.CylinderGeometry(13, 13, 9, 40, 1, true, -0.9, 1.8),
      new T.MeshStandardMaterial({ color: 0x0d1116, roughness: 0.9, side: T.DoubleSide }));
    parede.position.y = 4.4; G.add(parede);
    // quatro torres de luz em volta do carro
    for (var i = 0; i < 4; i++) {
      var a = Math.PI / 4 + i * Math.PI / 2;
      var mastro = new T.Mesh(new T.CylinderGeometry(0.06, 0.08, 4.6, 6),
        new T.MeshStandardMaterial({ color: 0x2c3238, roughness: 0.6, metalness: 0.5 }));
      mastro.position.set(Math.cos(a) * 7.6, 2.3, Math.sin(a) * 7.6); G.add(mastro);
      var olho = new T.Mesh(new T.SphereGeometry(0.16, 10, 8), new T.MeshBasicMaterial({ color: 0xfff3d8 }));
      olho.position.set(Math.cos(a) * 7.6, 4.65, Math.sin(a) * 7.6); G.add(olho);
      var sp = new T.SpotLight(0xffeecd, 1.25, 24, Math.PI / 7, 0.55, 1.5);
      sp.position.set(Math.cos(a) * 7.6, 4.6, Math.sin(a) * 7.6);
      sp.target.position.set(0, 0.6, 0);
      G.add(sp); G.add(sp.target);
    }
    var ambiente = new T.HemisphereLight(0x9fb4c8, 0x0b0e12, 0.30);
    G.add(ambiente);
    G.position.set(PALCO.x, 0, PALCO.z);
    G.visible = false;
    scene.add(G);
    palco = G;
    return G;
  }

  // ------------------------------------------------------------ painel
  function montaPainel() {
    if (el.raiz) return;
    var raiz = document.createElement('div');
    raiz.id = 'expo'; raiz.className = '';
    raiz.innerHTML = [
      '<div class="ex-topo"><h2>EXPOSIÇÃO</h2>',
      '<div class="ex-saldo"><span>CRÉDITO</span><b id="exCr">0</b></div></div>',
      '<div class="ex-grade" id="exGrade"></div>',
      '<div class="ex-dentro" id="exDentro">',
      '  <div class="ex-info">',
      '    <div class="ex-secao" id="exSecao">—</div>',
      '    <div class="ex-linhas">',
      '      <div><span>TEMPO</span><b id="exTempo">0:00</b></div>',
      '      <div><span>VISITANTES</span><b id="exVis">0</b></div>',
      '      <div><span>CRÉDITO</span><b id="exGanho">0 Cr</b></div>',
      '    </div>',
      '    <div class="ex-barra"><i id="exBarra"></i></div>',
      '    <button class="ex-sair" id="exSair">SAIR E RECEBER</button>',
      '  </div>',
      '  <div class="ex-ad" id="exAd">',
      '    <div class="ex-ad-tag">PATROCINADO<span id="exAdTag">+50%</span></div>',
      '    <div class="ex-ad-caixa" id="exAdCaixa"></div>',
      '    <button class="ex-ad-btn" id="exAdBtn">ASSISTIR · +50% DE CRÉDITO</button>',
      '  </div>',
      '</div>',
      '<div class="ex-dica" id="exDica">E fecha · o carro exposto ganha crédito com o tempo; o vídeo rende bônus</div>'
    ].join('');
    document.body.appendChild(raiz);
    el.raiz = raiz;
    el.grade = document.getElementById('exGrade');
    el.cr = document.getElementById('exCr');
    el.dentro = document.getElementById('exDentro');
    el.secao = document.getElementById('exSecao');
    el.tempo = document.getElementById('exTempo');
    el.vis = document.getElementById('exVis');
    el.ganho = document.getElementById('exGanho');
    el.barra = document.getElementById('exBarra');
    el.adCaixa = document.getElementById('exAdCaixa');
    el.adBtn = document.getElementById('exAdBtn');
    el.adTag = document.getElementById('exAdTag');
    document.getElementById('exSair').onclick = function () { fecha(true); };
    el.adBtn.onclick = function () { abreVideo(); };
    pintaGrade();
  }

  function pintaGrade() {
    var saldo = carteira().cr;
    el.cr.textContent = saldo.toLocaleString('pt-BR') + ' Cr';
    el.grade.innerHTML = '';
    SECOES.forEach(function (s) {
      var b = document.createElement('button');
      b.className = 'ex-card' + (s.id === 'luxury' ? ' destaque' : '');
      var pode = saldo >= s.custo;
      b.innerHTML = '<div class="ec-hd"><span class="ec-nome">' + s.nome + '</span>' +
        '<span class="ec-custo">' + (s.custo === 0 ? 'grátis' : s.custo + ' Cr') + '</span></div>' +
        '<div class="ec-nota">' + s.nota + '</div>' +
        '<div class="ec-num"><div><b>' + s.vis + '</b><span>vis/min</span></div>' +
        '<div><b>' + s.crMin + '</b><span>Cr/min</span></div></div>';
      b.disabled = !pode;
      if (!pode) b.classList.add('travado');
      b.onclick = function () { expor(s.id); };
      el.grade.appendChild(b);
    });
  }

  // ------------------------------------------------------------ ciclo
  function abre(scene, id) {
    montaPainel();
    montaPalco(scene);
    palco.visible = true;
    aberto = true; encerrado = false; secao = null; t = 0; visitas = 0; cr = 0; bonusOk = false;
    creditoAplicado = 0;
    video = { aberto: false, t: 0, dur: 30, pronto: false, src: (window.EXPO_AD && window.EXPO_AD.src) || '' };
    el.raiz.classList.add('on');
    el.dentro.classList.remove('on');
    pintaGrade();
    if (id) expor(id);
    return true;
  }

  function expor(id) {
    var s = SECOES.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    var car = carteira();
    if (car.cr < s.custo) { pisca('Você não tem crédito para essa seção'); return; }
    car.cr -= s.custo;
    salvaCarreira(car);
    secao = s; t = 0; visitas = 0; cr = 0;
    el.cr.textContent = car.cr.toLocaleString('pt-BR') + ' Cr';
    el.secao.textContent = s.nome;
    el.dentro.classList.add('on');
    el.grade.style.display = 'none';
  }

  function pisca(msg) {
    el.raiz.classList.add('aviso');
    setTimeout(function () { el.raiz.classList.remove('aviso'); }, 900);
    if (window.HUD) HUD.mensagem(msg, 'aviso', 2000);
  }

  function passo(dt) {
    if (!aberto || !secao || encerrado) return;
    t += dt;
    // visitantes e crédito crescentes com o tempo (taxa por minuto da seção)
    visitas = Math.floor(secao.vis * (t / 60));
    cr = secao.crMin * (t / 60);
    if (t >= DURACAO) fecha(true);
    pinta();
  }

  function pinta() {
    var seg = Math.max(0, Math.floor(t));
    el.tempo.textContent = Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0');
    el.vis.textContent = visitas.toLocaleString('pt-BR');
    var total = cr * (bonusOk ? 1 + BONUS : 1);
    el.ganho.textContent = total.toFixed(0) + ' Cr';
    el.barra.style.width = Math.min(100, (t / DURACAO) * 100) + '%';
    el.adTag.textContent = bonusOk ? 'PAGO' : '+' + Math.round(BONUS * 100) + '%';
    el.adBtn.disabled = bonusOk || video.aberto;
    el.adBtn.textContent = bonusOk ? 'BÔNUS RECEBIDO' : (video.aberto ? 'ASSISTINDO…' : 'ASSISTIR · +50% DE CRÉDITO');
    // cartão/vídeo
    if (video.aberto) {
      video.t += 1 / 60;
      el.adCaixa.innerHTML = '<div class="ad-play"><div class="ad-tit">' +
        ((window.EXPO_AD && window.EXPO_AD.titulo) || 'ESPAÇO PUBLICITÁRIO') + '</div>' +
        '<div class="ad-barra"><i style="width:' + Math.min(100, (video.t / video.dur) * 100) + '%"></i></div>' +
        '<div class="ad-t">' + Math.max(0, Math.ceil(video.dur - video.t)) + 's</div></div>';
      if (video.t >= video.dur) { video.aberto = false; bonusOk = true; el.adCaixa.innerHTML = '<div class="ad-fim">ANÚNCIO CONCLUÍDO</div>'; }
    }
  }

  function abreVideo() {
    if (bonusOk || !secao) return;
    video.aberto = true; video.t = 0;
    if (video.src) {
      el.adCaixa.innerHTML = '<video class="ad-video" src="' + video.src + '" autoplay muted playsinline></video>';
    }
  }

  // aplica o crédito (uma vez)
  function credita() {
    if (!secao || creditoAplicado) return 0;
    var total = Math.round(cr * (bonusOk ? 1 + BONUS : 1));
    var car = carteira();
    car.cr += total; car.expo += 1;
    salvaCarreira(car);
    creditoAplicado = total;
    if (window.HUD) HUD.mensagem('exposição: +' + total + ' Cr', 'info', 2600);
    el.cr.textContent = car.cr.toLocaleString('pt-BR') + ' Cr';
    return total;
  }

  function fecha(creditar) {
    if (!aberto) return 0;
    var total = creditar ? credita() : 0;
    aberto = false; encerrado = true;
    if (palco) palco.visible = false;
    if (el.raiz) { el.raiz.classList.remove('on'); el.dentro.classList.remove('on'); el.grade.style.display = ''; }
    secao = null;
    return total;
  }

  // câmera orbitando o palco. A DISTÂNCIA VEM DO CARRO (comprimento medido no GLB):
  // enquadramento fixo em metros erra quando a carroceria muda de tamanho.
  function cameraPose(tRel, comp) {
    var a = 0.55 + tRel * 0.16;
    var d = Math.max(7.0, (comp || 4.5) * 2.55);
    return {
      pos: [PALCO.x + Math.cos(a) * d, 1.75 + (comp || 4.5) * 0.16 + Math.sin(tRel * 0.4) * 0.28,
            PALCO.z + Math.sin(a) * d],
      alvo: [PALCO.x, 0.78, PALCO.z],
      fov: 32, roll: Math.sin(tRel * 0.5) * 0.5
    };
  }

  return {
    PALCO: PALCO, SECOES: SECOES, DURACAO: DURACAO,
    abre: abre, fecha: fecha, passo: passo, pinta: pinta,
    cameraPose: cameraPose, montaPalco: montaPalco, carteira: carteira,
    get aberto() { return aberto; },
    get secao() { return secao ? secao.id : null; },
    get total() { return cr * (bonusOk ? 1 + BONUS : 1); },
    get bonus() { return bonusOk; },
    set saldo(v) { var c = carteira(); c.cr = v; salvaCarreira(c); if (el.cr) pintaGrade(); }
  };
})();

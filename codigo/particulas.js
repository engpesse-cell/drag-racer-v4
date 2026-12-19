/* =====================================================================
   particulas.js — fumaça de pneu, pó de borracha, faísca e confete.
   Dono: Diretor de Arte. Módulo isolado, sem dependência de outro arquivo.

   API (só isto):
     Particulas.cria(cena, THREE)                  -> no boot
     Particulas.emite(x, y, z, quantidade, tipo)   -> 'fumaca'|'borracha'|'faisca'|'confete'
     Particulas.atualiza(dt, estado)               -> estado {slip, patinando, v, rpm, marcha, x, z}
     Particulas.desliga()

   DECISÃO (16/11, ordem do regente): a fumaça NASCE DO DADO DA FÍSICA, não de um
   enfeite no laço. `fisica.js` publica `s.slip`, `s.patinando` e `s.v`; aqui a
   taxa de emissão é função deles:
     slip < 0,10 ................ 0 partículas   (pneu grudado: fumaça zero)
     slip 0,10-0,13 ............. sobe (pico do muPneu é 0,10-0,12)
     patinando = true ........... taxa cheia (largada / burnout)
     v = 0 e slip baixo ......... zero (o defeito clássico: fumaça em carro parado)
   Sem esse acoplamento a fumaça aparece em carro parado — é o erro que o regente
   mandou evitar.

   DESEMPENHO (medido no lab, ver arte/lab/particulas.html):
     · 1 draw call para TODAS as partículas (um `Points` com shader próprio);
     · pool pré-alocado de 2.000 (`Float32Array`), nunca cria/destrói por partícula;
     · sprite 100% procedimental no fragment shader (nenhuma textura, nenhum atlas);
     · atualização no CPU é O(n) sobre arrays planos — sem alocação por quadro.
   ===================================================================== */
window.Particulas = (function () {
  'use strict';

  var T = null, cena = null, pontos = null, geo = null;
  var CAP = 2000;
  var pos, vel, vida, vidaMax, tam, tipo, cor, aVidaArr;
  var cursor = 0, vivas = 0;
  var stats = { vivas: 0, emitidas: 0, drawCalls: 1 };
  var ligado = false;

  // paleta por tipo (tinta e off-white; borracha mais escura, faísca âmbar, confete quente)
  var CORES = {
    fumaca:  [0.86, 0.87, 0.89],
    borracha:[0.10, 0.11, 0.13],
    faisca:  [1.00, 0.70, 0.22],
    confete: [0.79, 0.12, 0.17]
  };
  var TIPOS = ['fumaca', 'borracha', 'faisca', 'confete'];

  var VS = [
    'attribute float aVida;',        // 1 = nasceu · 0 = morreu
    'attribute float aTam;',
    'attribute vec3 aCor;',
    'varying float vVida; varying vec3 vCor;',
    'void main(){',
    '  vVida = aVida; vCor = aCor;',
    '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
    '  // a fumaça cresce enquanto vive (1 - aVida = idade)',
    '  float cresc = 1.0 + (1.0 - aVida) * 2.2;',
    '  gl_PointSize = aTam * cresc * (260.0 / max(1.0, -mv.z));',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var FS = [
    'varying float vVida; varying vec3 vCor;',
    'void main(){',
    '  // sprite redondo procedimental: sem textura, sem atlas',
    '  vec2 d = gl_PointCoord - vec2(0.5);',
    '  float r = length(d);',
    '  if (r > 0.5) discard;',
    '  float alfa = smoothstep(0.5, 0.06, r) * (0.16 + 0.84 * vVida) * 0.72;',
    '  gl_FragColor = vec4(vCor, alfa);',
    '}'
  ].join('\n');

  function cria(sc, three) {
    if (ligado) return true;
    T = three || window.THREE;
    cena = sc;
    if (!T || !cena) { console.error('Particulas.cria: sem THREE ou sem cena'); return false; }

    pos = new Float32Array(CAP * 3);
    vel = new Float32Array(CAP * 3);
    vida = new Float32Array(CAP);
    vidaMax = new Float32Array(CAP);
    tam = new Float32Array(CAP);
    tipo = new Float32Array(CAP);
    cor = new Float32Array(CAP * 3);
    // `vida` = segundos restantes (integração) · `aVidaArr` = 0..1 (o que o shader lê).
    // São arrays separados de propósito: um número não serve para as duas coisas.
    aVidaArr = new Float32Array(CAP);
    // tudo no fundo (longe) e com vida 0: nada desenha até ser emitido
    for (var i = 0; i < CAP; i++) { pos[i * 3 + 1] = -1000; vida[i] = 0; aVidaArr[i] = 0; }

    geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('aVida', new T.BufferAttribute(aVidaArr, 1));
    geo.setAttribute('aTam', new T.BufferAttribute(tam, 1));
    geo.setAttribute('aCor', new T.BufferAttribute(cor, 3));

    var mat = new T.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS,
      transparent: true, depthWrite: false,
      blending: T.NormalBlending
    });

    pontos = new T.Points(geo, mat);
    pontos.frustumCulled = false;      // o pool inteiro é o volume; não há bound útil
    pontos.name = 'particulas';
    cena.add(pontos);
    ligado = true;
    return true;
  }

  /* emite N partículas de um tipo. Sem tipo válido, não faz nada. */
  function emite(x, y, z, quantidade, tip) {
    if (!ligado || !quantidade || quantidade <= 0) return 0;
    var n = Math.min(quantidade | 0, 200);
    var c = CORES[tip] || CORES.fumaca;
    var idxTipo = TIPOS.indexOf(tip); if (idxTipo < 0) idxTipo = 0;
    var emitidas = 0;
    for (var k = 0; k < n; k++) {
      var i = cursor; cursor = (cursor + 1) % CAP;
      var j = i * 3;
      pos[j] = x + (Math.random() - 0.5) * 0.35;
      pos[j + 1] = y + (Math.random() - 0.5) * 0.12;
      pos[j + 2] = z + (Math.random() - 0.5) * 0.35;
      if (tip === 'fumaca') {
        // MEDIDO 16/11: com vel.y 0,35-1,10 e drift 0,55 a fumaça saía como COLUNA
        // vertical de 3 m, solta do pneu. Agora sobe pouco e abre de lado — é o que
        // lê como fumaça de pneu e não como chaminé.
        vel[j] = (Math.random() - 0.5) * 1.25;
        vel[j + 1] = 0.10 + Math.random() * 0.26;
        vel[j + 2] = (Math.random() - 0.5) * 1.25;
        vidaMax[i] = 1.4 + Math.random() * 1.7;
        tam[i] = 0.55 + Math.random() * 0.8;
      } else if (tip === 'borracha') {
        vel[j] = (Math.random() - 0.5) * 1.1 - 0.6;
        vel[j + 1] = 0.15 + Math.random() * 0.4;
        vel[j + 2] = (Math.random() - 0.5) * 1.1;
        vidaMax[i] = 0.5 + Math.random() * 0.7;
        tam[i] = 0.10 + Math.random() * 0.14;
      } else if (tip === 'faisca') {
        vel[j] = (Math.random() - 0.5) * 2.4 - 1.2;
        vel[j + 1] = 0.3 + Math.random() * 1.4;
        vel[j + 2] = (Math.random() - 0.5) * 2.4;
        vidaMax[i] = 0.18 + Math.random() * 0.22;
        tam[i] = 0.05 + Math.random() * 0.05;
      } else {                                  // confete
        vel[j] = (Math.random() - 0.5) * 1.6;
        vel[j + 1] = 1.2 + Math.random() * 1.6;
        vel[j + 2] = (Math.random() - 0.5) * 1.6;
        vidaMax[i] = 2.2 + Math.random() * 1.4;
        tam[i] = 0.07 + Math.random() * 0.06;
      }
      vida[i] = vidaMax[i];
      aVidaArr[i] = 1;
      tipo[i] = idxTipo;
      cor[j] = c[0]; cor[j + 1] = c[1]; cor[j + 2] = c[2];
      emitidas++;
    }
    // atributos só sobem para a GPU quando algo nasceu
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aVida.needsUpdate = true;
    geo.attributes.aTam.needsUpdate = true;
    geo.attributes.aCor.needsUpdate = true;
    stats.emitidas += emitidas;
    return emitidas;
  }

  /* taxa de emissão em função do ESTADO DA FÍSICA (o coração da decisão) */
  function taxaLargada(estado) {
    var e = estado || {};
    var slip = (typeof e.slip === 'number') ? e.slip : 0;
    var v = (typeof e.v === 'number') ? Math.abs(e.v) : 0;
    if (v < 0.4) return 0;                       // carro parado: fumaça ZERO
    if (e.patinando) return 6;                   // patinando: taxa cheia
    if (slip >= 0.13) return 4;
    if (slip >= 0.10) return (slip - 0.10) / 0.03 * 4;   // sobe na banda do pico
    return 0;                                     // grudado: zero
  }

  var acum = 0;
  function atualiza(dt, estado) {
    if (!ligado) return stats;
    dt = Math.min(dt || 0, 0.05);

    // ---- emissão acoplada à física
    var tax = taxaLargada(estado);
    if (tax > 0) {
      acum += tax * dt * 30;
      var n = acum | 0;
      if (n > 0) {
        acum -= n;
        var ex = (estado && typeof estado.x === 'number') ? estado.x : 0;
        var ez = (estado && typeof estado.z === 'number') ? estado.z : 0;
        emite(ex, 0.16, ez, n, 'fumaca');
        if (estado && estado.slip > 0.16) emite(ex, 0.12, ez, Math.max(1, n >> 1), 'borracha');
      }
    } else { acum = 0; }

    // ---- integração do pool (O(n) sobre arrays planos, sem alocar)
    var ativos = 0;
    for (var i = 0; i < CAP; i++) {
      if (vida[i] <= 0) continue;
      vida[i] -= dt;
      var j = i * 3;
      if (vida[i] <= 0) { pos[j + 1] = -1000; aVidaArr[i] = 0; continue; }   // morreu: sai do quadro
      ativos++;
      aVidaArr[i] = Math.max(0, vida[i] / vidaMax[i]);
      var arrasto = (tipo[i] === 0) ? 0.90 : 0.90;          // fumaça desacelera
      vel[j] *= arrasto; vel[j + 2] *= arrasto;
      // fumaça: leve assentamento (não sobe em coluna); resto cai de verdade
      vel[j + 1] += (tipo[i] === 0 ? -0.12 : -2.4) * dt;
      pos[j] += vel[j] * dt;
      pos[j + 1] += vel[j + 1] * dt;
      pos[j + 2] += vel[j + 2] * dt;
      if (pos[j + 1] < 0.02) { pos[j + 1] = 0.02; vel[j + 1] *= -0.25; }
    }
    vivas = ativos;
    stats.vivas = ativos;
    stats.taxa = tax;
    if (ativos > 0 || acum === 0) {
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aVida.needsUpdate = true;
    }
    return stats;
  }

  /* aVida que o shader lê é a vida restante normalizada: mantém em sincronia */
  function sincronizaAtributos() {
    for (var i = 0; i < CAP; i++) vida[i] = (vidaMax[i] > 0) ? Math.max(0, vida[i] / vidaMax[i]) : 0;
  }

  function desliga() {
    if (!ligado) return;
    for (var i = 0; i < CAP; i++) { vida[i] = 0; vidaMax[i] = 0; pos[i * 3 + 1] = -1000; }
    if (geo) { geo.attributes.position.needsUpdate = true; geo.attributes.aVida.needsUpdate = true; }
    vivas = 0; acum = 0; stats.vivas = 0;
  }

  return {
    cria: cria, emite: emite, atualiza: atualiza, desliga: desliga,
    get stats() { return stats; },
    get capacidade() { return CAP; },
    get ativo() { return ligado; },
    _sincroniza: sincronizaAtributos
  };
})();

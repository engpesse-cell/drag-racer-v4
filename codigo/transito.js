/* transito.js — TRANSITO + ACIDENTE (estilo ROAD RASH) — 21/11/2026
 *
 * ORDEM DO DONO (21/11): "o piloto vai poder sofrer acidentes tambem se colidir com
 * carros, estilo o jogo ROAD RASH".
 *
 * O QUE ESTE ARQUIVO E': o transito que roda na mesma pista do jogador, o desvio
 * lateral (a moto sai da faixa dela e pode entrar na faixa do adversario) e a
 * BATIDA. Ele NAO tem fisica propria: le o dado da fisica (x e v do jogador) e
 * devolve tres coisas para o jogo aplicar na cena — `lat` (deslocamento lateral em
 * metros), `queda` (segundos restantes de acidente) e o evento `aoBater`.
 *
 * REGRA DE OURO desta casa: nada de numero inventado. O transito anda na frente do
 * jogador na MESMA pista (Pista.P), a colisao e' caixa contra caixa em metros, e o
 * que o HUD mostra sai daqui do estado, nao de um chute.
 *
 * CHAMADA (jogo.js):
 *   TRANSITO.init(cena, Pista.P)              // uma vez, depois de Pista.monta
 *   TRANSITO.ligado(bool)                     // so no modo moto (viaUnica)
 *   TRANSITO.reinicia(xJogador)               // a cada largada
 *   TRANSITO.passo(dt, {x, v, zBase, comp, rival, correndo})
 *   TRANSITO.est.lat / TRANSITO.est.queda / TRANSITO.est.batidas
 *   TRANSITO.aoBater = function (quem) {}     // 'transito' | 'rival'
 */
window.TRANSITO = (function () {
  var T = (typeof THREE !== 'undefined') ? THREE : null;
  var P = null, cena = null;
  var grupo = null;            // pai de tudo (para ligar/desligar de uma vez)
  var corpo = null, cabine = null, rodas = null, faiscas = null;
  var N = 8;                   // carros de transito na pista
  // MEDIDO (21/11, item 1 do dono: "cunha preta no canto do print da Rota 66"):
  // os InstancedMesh eram criados com N=8 e `denso()` subia N para 12 DEPOIS da
  // criacao — o buffer de matrizes ficava com 8 instancias e o desenho pedia 12.
  // As 4 instancias fora do buffer liam matriz indefinida e jogavam triangulos
  // soltos na tela (a cunha preta). O buffer agora nasce com o tamanho MAXIMO.
  var NMAX = 12;
  var carros = [];             // {x, z, v, comp, larg, cor}

  // ---- desvio lateral (metros e m/s). A faixa do jogador e' ZJOG(0); a do rival
  // e' ZADV(-9). O jogador pode cruzar a faixa inteira: e' o "corte" do Road Rash.
  var LIM_ESQ = -9.0, LIM_DIR = 0.0;
  var ACEL = 9.0;              // m/s^2 de resposta ao botao (moto responde rapido)
  var AMORT = 5.5;             // amortecimento: solta o botao e ela assenta
  var VLAT_MAX = 4.2;          // m/s de deslocamento lateral (15 km/h de garra)

  var est = {
    lat: 0, vlat: 0, queda: 0, quedaMax: 2.4, batidas: 0, ultima: null,
    ligado: false, impacto: null, ativo: false, carrosVisiveis: 0
  };
  var aoBater = null;
  var teclas = { esq: 0, dir: 0 };

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // ---------------------------------------------------------------- malhas
  // 3 draw calls no total: corpo, cabine e as 4 rodas de todos os carros sao
  // InstancedMesh. Instanciar e' o que permite 8 carros sem pesar no celular.
  function montaMalhas() {
    if (!T || !cena) return;
    grupo = new T.Group();
    grupo.name = 'transito';
    cena.add(grupo);

    var matC = new T.MeshStandardMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.55 });
    var matV = new T.MeshStandardMaterial({ color: 0x101820, metalness: 0.2, roughness: 0.25 });
    var matR = new T.MeshStandardMaterial({ color: 0x0b0d10, metalness: 0.1, roughness: 0.85 });

    // carroceria: 4,30 m x 0,78 m x 1,86 m (sedan medio), eixo X = frente
    corpo = new T.InstancedMesh(new T.BoxGeometry(4.30, 0.78, 1.86), matC, NMAX);
    corpo.count = 0;
    // MEDIDO (21/11): `corpo.count = 0` antes do primeiro setColorAt fazia o
    // three r128 alocar `Float32Array(count*3)` = ZERO bytes, entao nenhuma cor
    // era gravada e TODOS os carros de transito renderizavam PRETOS (material
    // branco + instanceColor zerado). Alocar com o tamanho maximo resolve.
    corpo.instanceColor = new T.InstancedBufferAttribute(new Float32Array(NMAX * 3).fill(1), 3);
    grupo.add(corpo);

    // cabine/vidro
    cabine = new T.InstancedMesh(new T.BoxGeometry(2.10, 0.62, 1.72), matV, NMAX);
    cabine.count = 0;
    grupo.add(cabine);

    // 4 rodas por carro, um InstancedMesh so'
    var geoR = new T.CylinderGeometry(0.33, 0.33, 0.22, 12);
    geoR.rotateZ(Math.PI / 2);            // eixo do cilindro no eixo X
    rodas = new T.InstancedMesh(geoR, matR, NMAX * 4);
    rodas.count = 0;
    grupo.add(rodas);

    // faiscas da batida (um Points, 48 particulas recicladas)
    var pos = new Float32Array(48 * 3);
    var gP = new T.BufferGeometry();
    gP.setAttribute('position', new T.BufferAttribute(pos, 3));
    gP.setDrawRange(0, 0);
    faiscas = new T.Points(gP, new T.PointsMaterial({
      color: 0xffb340, size: 0.16, sizeAttenuation: true,
      transparent: true, opacity: 0.95, depthWrite: false,
      blending: T.AdditiveBlending
    }));
    faiscas.frustumCulled = false;
    grupo.add(faiscas);

    grupo.visible = false;
    // InstancedMesh nao recalcula bounding sphere ao mover instancia: sem isto o
    // transito "desaparece" quando sai da esfera original do primeiro carro.
    corpo.frustumCulled = false; cabine.frustumCulled = false; rodas.frustumCulled = false;
  }

  var _m = null, _v = null, _q = null;
  function materiaisProntos() { _m = _m || new T.Object3D(); _v = _v || new T.Vector3(); return _m; }

  // cores de carro comuns na rua (nada de cor de jogo arcade)
  var CORES = [0xb8bcc2, 0x2b3036, 0x8d939b, 0x3c4a5a, 0x6b2a22, 0x22324a, 0xd6d2c8, 0x1d3b2a];

  // Sorteia a faixa/velocidade do carro `c` (objeto) — indice `i` so' serve para alternar
  // as faixas. Recebe o objeto porque em `reinicia` ele ainda nao esta' no array.
  function sorteia(c, i, xBase) {
    c.x = xBase;
    c.z = (i % 2 === 0) ? P.ZJOG : P.ZADV;      // alterna as duas faixas
    c.v = rnd(17, 30);                          // 61 a 108 km/h
    c.cor = CORES[(Math.random() * CORES.length) | 0];
  }

  // ---- ESPAÇAMENTO DE RODOVIA (21/11): nasceu do print da Rota 66. Medido: o
  // primeiro carro nascia a 110 m do jogador e a reciclagem nunca deixava nenhum a
  // menos de 130 m — na rodovia livre o carro do jogador andava 95 m e a imagem saía
  // com a pista vazia. Em `denso` (modo livre) o comboio nasce perto e, os três
  // primeiros vão na OUTRA faixa, para o print/gameplay não começar com batida.
  var denso = false;

  // ---------------------------------------------------------------- ciclo
  function reinicia(xJog) {
    if (!grupo) return;
    est.lat = 0; est.vlat = 0; est.queda = 0; est.ultima = null; est.impacto = null;
    est.batidas = 0;
    carros.length = 0;
    for (var i = 0; i < N; i++) {
      var c = { x: 0, z: 0, v: 0, comp: 4.3, larg: 1.86, cor: 0 };
      if (denso) {
        sorteia(c, i, (xJog || 0) + 30 + i * 30);
        if (i < 3) c.z = P.ZADV;                // comboio de abertura: faixa do lado
      } else {
        sorteia(c, i, (xJog || 0) + 110 + i * 52);
      }
      carros.push(c);
    }
    desenha();
  }

  function ligado(v) {
    est.ligado = !!v;
    if (!grupo) return;
    grupo.visible = est.ligado;
    if (est.ligado && !carros.length) reinicia(0);
  }

  function recicla(c, xJog) {
    // reaparece na frente, sempre longe o bastante para nao "nascer" no colo
    var maisLonge = -1e9;
    for (var k = 0; k < carros.length; k++) if (carros[k].x > maisLonge) maisLonge = carros[k].x;
    // denso (rodovia livre): mantem o comboio entre 75 e ~250 m à frente, senao a pista
    // fica vazia por centenas de metros depois de cada ultrapassagem.
    if (denso) {
      c.x = Math.min(Math.max(xJog + 75, maisLonge + rnd(25, 60)), xJog + 250);
    } else {
      c.x = Math.max(xJog + 130, maisLonge + rnd(30, 70));
    }
    c.z = Math.random() < 0.5 ? P.ZJOG : P.ZADV;
    c.v = rnd(17, 30);
  }

  function sopro(x, y, z, n, forca) {
    if (!faiscas) return;
    var a = faiscas.geometry.getAttribute('position');
    var arr = a.array;
    if (!faiscas.userData.vel) faiscas.userData.vel = [];
    var vel = faiscas.userData.vel;
    vel.length = 0;
    for (var i = 0; i < n; i++) {
      arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
      vel.push([rnd(-1, 1) * forca, rnd(0.4, 1.6) * forca, rnd(-1, 1) * forca]);
    }
    a.needsUpdate = true;
    faiscas.geometry.setDrawRange(0, n);
    faiscas.userData.vida = 0.5;
  }

  function animaFaiscas(dt) {
    if (!faiscas || !faiscas.userData.vida) return;
    faiscas.userData.vida -= dt;
    if (faiscas.userData.vida <= 0) { faiscas.geometry.setDrawRange(0, 0); return; }
    var a = faiscas.geometry.getAttribute('position'), arr = a.array;
    var vel = faiscas.userData.vel;
    for (var i = 0; i < vel.length; i++) {
      vel[i][1] -= 9.81 * dt;
      arr[i * 3] += vel[i][0] * dt;
      arr[i * 3 + 1] += vel[i][1] * dt;
      arr[i * 3 + 2] += vel[i][2] * dt;
      if (arr[i * 3 + 1] < 0.03) { arr[i * 3 + 1] = 0.03; vel[i][1] *= -0.35; }
    }
    a.needsUpdate = true;
  }

  function desenha() {
    if (!grupo || !corpo) return;
    materiaisProntos();
    var n = 0, nr = 0;
    for (var i = 0; i < carros.length; i++) {
      var c = carros[i];
      if (c.x <= -100) continue;
      // corpo
      _m.position.set(c.x, 0.72, c.z);
      _m.rotation.set(0, 0, 0);
      _m.scale.set(1, 1, 1);
      _m.updateMatrix();
      corpo.setMatrixAt(n, _m.matrix);
      if (corpo.instanceColor === undefined || corpo.instanceColor === null) corpo.setColorAt(n, new T.Color(c.cor));
      else corpo.setColorAt(n, new T.Color(c.cor));
      // cabine (deslocada para tras)
      _m.position.set(c.x - 0.15, 1.42, c.z);
      _m.updateMatrix();
      cabine.setMatrixAt(n, _m.matrix);
      n++;
      // 4 rodas
      var dz = 0.93, dx = 1.34;
      for (var w = 0; w < 4; w++) {
        _m.position.set(c.x + (w < 2 ? dx : -dx), 0.33, c.z + (w % 2 ? dz : -dz));
        _m.updateMatrix();
        rodas.setMatrixAt(nr++, _m.matrix);
      }
    }
    if (n > NMAX) n = NMAX;                 // trava: buffer tem NMAX instancias
    if (nr > NMAX * 4) nr = NMAX * 4;
    corpo.count = n; cabine.count = n; rodas.count = nr;
    corpo.instanceMatrix.needsUpdate = true;
    cabine.instanceMatrix.needsUpdate = true;
    rodas.instanceMatrix.needsUpdate = true;
    if (corpo.instanceColor) corpo.instanceColor.needsUpdate = true;
    est.carrosVisiveis = n;
  }

  // ---------------------------------------------------------------- rodada
  // info: { x, v, zBase, comp, rival:{x,z,comp}, correndo }
  function passo(dt, info) {
    if (!est.ligado || !grupo) return est;
    info = info || {};
    var xJog = info.x || 0, vJog = info.v || 0;
    var zJogBase = (info.zBase === undefined) ? (P ? P.ZJOG : 0) : info.zBase;
    var correndo = info.correndo !== false;

    // ---- desvio lateral: o pedal do lado. Sem tecla, a moto volta para a faixa dela.
    var dir = (teclas.esq ? -1 : 0) + (teclas.dir ? 1 : 0);
    if (est.queda > 0) dir = 0;
    est.vlat += dir * ACEL * dt;
    est.vlat -= est.vlat * AMORT * dt;
    est.vlat = clamp(est.vlat, -VLAT_MAX, VLAT_MAX);
    est.lat += est.vlat * dt;
    // depois da queda a moto volta sozinha para a faixa do jogador
    if (est.queda > 0) est.lat += (-est.lat) * Math.min(1, dt * 1.6);
    if (est.lat < LIM_ESQ) { est.lat = LIM_ESQ; est.vlat = Math.max(0, est.vlat); }
    if (est.lat > LIM_DIR) { est.lat = LIM_DIR; est.vlat = Math.min(0, est.vlat); }

    // ---- transito anda
    var zJog = zJogBase + est.lat;
    for (var i = 0; i < carros.length; i++) {
      var c = carros[i];
      c.x += c.v * dt;
      if (c.x < xJog - 60) recicla(c, xJog + (correndo ? 0 : 0));
      // o carro da frente de outra faixa nao muda de faixa (rodovia reta)
    }

    // ---- colisao: caixa contra caixa, em metros. Ja' caidos, ninguem bate de novo.
    if (est.queda > 0) {
      est.queda -= dt;
      if (est.queda <= 0) { est.queda = 0; }
    } else if (correndo) {
      var meiaMoto = 1.15, meiaLargMoto = 0.85;
      // transito
      for (var j = 0; j < carros.length; j++) {
        var t = carros[j];
        if (Math.abs(t.x - xJog) < (t.comp / 2 + meiaMoto) &&
            Math.abs(t.z - zJog) < (t.larg / 2 + meiaLargMoto)) {
          bate('transito', t.x, t.z);
          break;
        }
      }
      // rival (so' se o jogador invadiu a faixa dele)
      var rv = info.rival;
      if (est.queda <= 0 && rv) {
        if (Math.abs(rv.x - xJog) < ((rv.comp || 4.5) / 2 + meiaMoto) &&
            Math.abs(rv.z - zJog) < 1.5) {
          bate('rival', rv.x, rv.z);
        }
      }
    }

    // ---- visual (escrita em matriz so' quando algo se moveu)
    desenha();
    animaFaiscas(dt);
    return est;
  }

  function bate(quem, x, z) {
    est.queda = est.quedaMax;
    est.batidas++;
    est.ultima = quem;
    est.impacto = { x: x, z: z, t: (typeof performance !== 'undefined' ? performance.now() : Date.now()) };
    sopro(x + 1.2, 0.85, z, 40, 3.4);
    if (aoBater) { try { aoBater(quem); } catch (e) {} }
  }

  // ---------------------------------------------------------------- teclado
  function tecla(e, baixo) {
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { teclas.esq = baixo ? 1 : 0; }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { teclas.dir = baixo ? 1 : 0; }
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('keydown', function (e) { tecla(e, true); }, true);
    window.addEventListener('keyup', function (e) { tecla(e, false); }, true);
    window.addEventListener('blur', function () { teclas.esq = 0; teclas.dir = 0; });
  }

  return {
    init: function (sc, pp) { cena = sc; P = pp; if (!grupo) montaMalhas(); },
    ligado: ligado, reinicia: reinicia, passo: passo,
    // espaçamento de rodovia (modo livre). Ligar ANTES de reinicia.
    // Com 8 carros a 52 m o dono via no máximo 2 pontinhos no fundo (medido no print).
    // Rodovia = 12 carros a 30 m: o trânsito aparece perto e não some na névoa.
    denso: function (on) { denso = !!on; est.denso = denso; if (denso) N = 12; },
    est: est,
    set aoBater(f) { aoBater = f; },
    get aoBater() { return aoBater; },
    // para o painel/QA: o que o transito esta' vendo agora
    medir: function () {
      return {
        ligado: est.ligado, lat: +est.lat.toFixed(3), vlat: +est.vlat.toFixed(3),
        queda: +est.queda.toFixed(2), batidas: est.batidas, ultima: est.ultima,
        carros: est.carrosVisiveis, faixas: carros.map(function (c) { return +c.x.toFixed(1); }),
        // POSICOES (21/11): coordenada de cada carro na cena. Sem isto nao dava para testar
        // colisao de fora (a lista vive no fechamento e o teste ficava no chute).
        pos: carros.map(function (c) { return { x: +c.x.toFixed(2), z: +c.z.toFixed(2), v: +c.v.toFixed(2) }; })
      };
    },
    // teclado de toque (o HUD pode chamar): TRANSITO.dirigir(-1|0|1)
    dirigir: function (d) { teclas.esq = d < 0 ? 1 : 0; teclas.dir = d > 0 ? 1 : 0; }
  };
})();

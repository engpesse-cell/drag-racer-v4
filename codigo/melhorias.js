// melhorias.js — PONTO UNICO das minhas camadas (21/11)
// Por que existe: a FILA de carrega-jogo.js e reescrita por outras sessoes e
// apagou pos.js/dano.js/defeitos.js tres vezes. Aqui nada depende dela:
// este arquivo injeta o resto depois que o THREE existe. Uma linha no HTML.
(function () {
  var FILA = [
    'js/pp/CopyShader.js', 'js/pp/LuminosityHighPassShader.js',
    'js/pp/EffectComposer.js', 'js/pp/RenderPass.js',
    'js/pp/ShaderPass.js', 'js/pp/UnrealBloomPass.js',
    'pos.js', 'dano.js', 'defeitos.js', 'tutorial.js', 'cameras-jogador.js', 'ceu.js'
  ];
  function passo(i) {
    if (i >= FILA.length) return;
    var s = document.createElement('script');
    s.src = FILA[i];
    s.onload = function () { passo(i + 1); };
    s.onerror = function () { passo(i + 1); };
    document.body.appendChild(s);
  }
  function espera() {
    if (window.THREE) return passo(0);
    setTimeout(espera, 300);
  }
  if (document.readyState === 'loading') {
    addEventListener('DOMContentLoaded', espera);
  } else { espera(); }
})();

// AMASSADO: liga o Dano na batida do transito (TRANSITO.aoBater)
(function () {
  var n = 0;
  var tempo = setInterval(function () {
    if (window.TRANSITO && window.Dano && window.THREE) {
      var ultimo = 0;
      TRANSITO.aoBater = function () {
        var agora = Date.now();
        if (agora - ultimo < 900) return;   // um amassado por batida, nao por quadro
        ultimo = agora;
        var e = TRANSITO.est, imp = e && e.impacto, c = window.__carroJog;
        if (!imp || !c || !c.grupo) return;
        Dano.amassa(c.grupo, new THREE.Vector3(imp.x, 0.55, imp.z), 0.7, 0.07);
      };
      clearInterval(tempo);
    }
    if (++n > 800) clearInterval(tempo);
  }, 500);
})();

// TECLAS DAS CAMERAS DO JOGADOR (recuperado): V alterna as cameras de jogo;
// , . distancia | ; ' altura | - = FOV | [ ] orbita.
addEventListener('keydown', function (e) {
  if (window.__telaCarregando) return;
  if (!window.Cameras || !Cameras.ajuste) return;
  var k = e.key, a = Cameras.ajuste;
  if (k === 'v' || k === 'V') { var n = Cameras.alterna(1); if (window.HUD && HUD.info) HUD.info('camera: ' + n); }
  else if (k === ',') a('dist', a().dist - 0.75);
  else if (k === '.') a('dist', a().dist + 0.75);
  else if (k === ';') a('alt', a().alt - 0.25);
  else if (k === "'") a('alt', a().alt + 0.25);
  else if (k === '-') a('fov', a().fov - 3);
  else if (k === '=') a('fov', a().fov + 3);
  else if (k === '[') a('ang', a().ang - 0.26);
  else if (k === ']') a('ang', a().ang + 0.26);
});

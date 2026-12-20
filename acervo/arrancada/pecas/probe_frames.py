"""Quantos quadros o jogo desenha ENQUANTO o carro carrega.

Wall-clock nesta caixa e' ruidoso (duas rodadas do mesmo codigo variaram 40%), entao a medida
aqui e' de TRABALHO e nao de segundos: conta chamadas de requestAnimationFrame entre o pedido
do GLB e o carro pronto. Se o jogo desenha dezenas/centenas de quadros nesse intervalo, o laco
de render esta disputando a thread com o parse — e pausar o render durante a carga e' a correcao.

Modo `pausa`: segura TODOS os callbacks de rAF ate o carro chegar (injecao pura, sem tocar no
jogo) e mede o mesmo intervalo. A/B com uma variavel so.
"""
import sys, json, time
from playwright.sync_api import sync_playwright

ESPERA = float(sys.argv[1]) if len(sys.argv) > 1 else 70.0
MODO = sys.argv[2] if len(sys.argv) > 2 else 'conta'
OUT = sys.argv[3] if len(sys.argv) > 3 else 'frames.json'
URL = ('https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66'
       '&modo=livre&auto=1&v=%d' % int(time.time()))

CONTADOR = """
window.__frames = 0;
(function(){
  var orig = window.requestAnimationFrame;
  window.__origRaf = orig;
  window.__q = [];
  window.requestAnimationFrame = %s;
  window.__liberaRaf = function(){
    window.requestAnimationFrame = orig;
    var f = window.__q; window.__q = [];
    for (var i=0;i<f.length;i++){ try{ orig(f[i]); }catch(e){} }
  };
})();
"""

if MODO == 'pausa':
    CORPO = ("function(cb){ window.__frames++; window.__q.push(cb); "
             "if (window.__frames < 2) orig(cb); return window.__frames; }")
else:
    CORPO = "function(cb){ window.__frames++; return orig(cb); }"

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = nav.new_page(viewport={'width': 1280, 'height': 720})
    pg.add_init_script(CONTADOR % CORPO)
    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    t0 = time.time()
    pg.wait_for_selector('text=ENTRAR', timeout=25000)
    pg.click('text=ENTRAR')
    pg.wait_for_timeout(600)
    pg.click('text=Pista Livre')

    chegou = None
    for _ in range(int(ESPERA * 2)):
        if pg.evaluate("() => (window.__etapas||[]).some(x=>/glb jogador chegou/.test(x[1]))"):
            chegou = round((time.time() - t0) * 1000)
            break
        pg.wait_for_timeout(300)

    dados = pg.evaluate("""() => {
        var e = window.__etapas || [];
        var ped = null, che = null;
        for (var i=0;i<e.length;i++){
          if (ped===null && /pedido/.test(e[i][1])) ped = e[i][0];
          if (/chegou/.test(e[i][1])) che = e[i][0];
        }
        return {etapas: e, frames: window.__frames, pedMs: ped, cheMs: che,
                drawGaragem: window.__drawGaragem || 0, drawCorrida: window.__drawCorrida || 0,
                skipCarga: window.__skipCarga || 0, estado: (window.__jogo && window.__jogo.estado) || null,
                dragado: window.__origRaf ? 1 : 0};
    }""")
    if MODO == 'pausa':
        pg.evaluate("() => window.__liberaRaf && window.__liberaRaf()")
        pg.wait_for_timeout(1500)
    nav.close()

res = {
    'modo': MODO,
    'carro_chegou_ms': chegou,
    'frames_total': dados['frames'],
    'etapa_pedido_ms': dados['pedMs'],
    'etapa_chegou_ms': dados['cheMs'],
    'janela_pedido_ate_chegou_ms': (dados['cheMs'] - dados['pedMs']) if (dados['pedMs'] and dados['cheMs']) else None,
    'desenho_garagem': dados['drawGaragem'],
    'desenho_corrida': dados['drawCorrida'],
    'saltos_carga': dados['skipCarga'],
    'estado_final': dados['estado'],
}
open(OUT, 'w').write(json.dumps(res, indent=1))
print(json.dumps(res, indent=1))

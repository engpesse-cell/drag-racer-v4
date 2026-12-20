"""Quem acende a cunha do canto na LARGADA (item 1, 21/11).

Historico medido:
  - raycast nos pixels da cunha -> zero geometria (feito com o carro ja em
    movimento: o objeto ja tinha saido de quadro);
  - cunha presente no PRIMEIRO print (28,9% do canto) e zerada depois que o
    carro anda => o objeto vive perto da linha de largada;
  - troca do arquivo do carro (scene.gltf x audi-opt.glb) NAO muda a cunha:
    ela aparece igual nos dois (28,87% x 28,9%) => nao vem do carro.

Metodo: arranca o jogo, espera estado 'corrida', NAO acelera (carro parado na
largada), mede o canto no baseline e depois ESCONDE UM OBJETO POR VEZ,
medindo de novo. O objeto cuja remocao zera o preto e' o culpado.
"""
import asyncio, json, io
from playwright.async_api import async_playwright
from PIL import Image
import numpy as np

URL = "https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66&modo=livre&auto=1&dirigir=0"
CAIXA = (600, 60, 720, 200)

ARRANQUE = """() => {
  try {
    var h = document.getElementById('hub'); if (h) h.style.display='none';
    var g = document.getElementById('garagem'); if (g) g.classList.remove('on');
    if (window.Jogo && (!Jogo.estado || Jogo.estado() !== 'corrida')) { try { Jogo.carrega(); } catch(e){} }
  } catch(e) {}
  return true;
}"""

ESTADO = """() => {
  try {
    var d = window.__jogo.diag();
    return {estado: d.estado, km: d.km, vel: d.vel};
  } catch(err) { return {estado:null, erro:String(err)}; }
}"""

# Devolve lista de candidatos (pai/filho direto de cena e de grupos de topo).
CANDIDATOS = """() => {
  var sc = window.__cena; if (!sc) return null;
  var out = [];
  sc.children.forEach(function (o, i) {
    if (!o.visible) return;
    out.push({id: '' + i, nome: o.name || '(sem nome)', tipo: o.type, filho: false});
    (o.children || []).forEach(function (f, k) {
      if (!f.visible) return;
      out.push({id: i + '.' + k, nome: (o.name||'?') + '/' + (f.name || '(sem nome)'), tipo: f.type, filho: true});
    });
  });
  return out;
}"""

NEGA = """(alvo) => {
  var sc = window.__cena; if (!sc) return false;
  var p = alvo.id.split('.');
  var o = sc.children[parseInt(p[0], 10)];
  if (p.length > 1 && o) o = o.children[parseInt(p[1], 10)];
  if (!o) return false;
  o.visible = !!alvo.vis;
  return true;
}"""


def pretos(png):
    im = Image.open(io.BytesIO(png)).convert('RGB')
    a = np.array(im)
    x0, y0, x1, y1 = CAIXA
    c = a[y0:y1, x0:x1]
    return int(((c[:, :, 0] < 25) & (c[:, :, 1] < 25) & (c[:, :, 2] < 25)).sum())


async def main():
    out = {'url': URL, 'passos': []}
    async with async_playwright() as pw:
        br = await pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await br.new_page(viewport={'width': 720, 'height': 405})
        await pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
        await pg.evaluate(ARRANQUE)
        est = None
        for _ in range(60):
            await pg.wait_for_timeout(2000)
            est = await pg.evaluate(ESTADO)
            if est and est.get('estado') == 'corrida':
                break
        out['estado'] = est
        if not est or est.get('estado') != 'corrida':
            out['erro'] = 'nao arrancou'
            json.dump(out, open('esconde2.json', 'w'), ensure_ascii=False, indent=1)
            await br.close()
            return
        await pg.wait_for_timeout(1500)
        base = pretos(await pg.screenshot())
        # Se a tela inteira do canto esta preta, o render ainda nao acendeu
        # (fade/entrada). Espera ate acender, senao a medicao nao vale nada.
        tentativas = 0
        while base >= 16800 and tentativas < 6:
            await pg.wait_for_timeout(2000)
            base = pretos(await pg.screenshot())
            tentativas += 1
        out['tela_acendeu_em'] = tentativas * 2
        out['base'] = base
        await pg.screenshot(path='e2_base.png')
        cand = await pg.evaluate(CANDIDATOS) or []
        out['candidatos'] = cand
        for alvo in cand:
            ok = await pg.evaluate(NEGA, {'id': alvo['id'], 'vis': False})
            if not ok:
                continue
            await pg.wait_for_timeout(120)
            n = pretos(await pg.screenshot())
            await pg.evaluate(NEGA, {'id': alvo['id'], 'vis': True})
            out['passos'].append({'id': alvo['id'], 'nome': alvo['nome'], 'tipo': alvo['tipo'],
                                  'linha': alvo['filho'], 'pretos': n, 'delta': base - n})
        out['passos'].sort(key=lambda x: -x['delta'])
        json.dump(out, open('esconde2.json', 'w'), ensure_ascii=False, indent=1)
        await br.close()


asyncio.run(main())
print('FIM')

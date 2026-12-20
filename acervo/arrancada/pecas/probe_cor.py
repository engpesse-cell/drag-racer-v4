"""A cor por instancia do transito escreve ou nao? (item 1, 21/11)

Medido: todas as 12 instancias do corpo leem #000000 e o material e' #ffffff,
logo os carros de transito renderizam PRETOS (a cunha do print e' a traseira de
um deles). Aqui: ler a API do InstancedMesh nesta versao do three.js, escrever
uma cor na mao e ler de volta. Se voltar vermelho, o caminho setColorAt esta
quebrado em algum ponto do fluxo (nao na API).
"""
import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66&modo=livre&auto=1&dirigir=0"

KICK = """() => {
  var h = document.getElementById('hub'); if (h) h.style.display = 'none';
  var g = document.getElementById('garagem'); if (g) g.classList.remove('on');
  if (window.Jogo && Jogo.carrega) { try { Jogo.carrega(); } catch (e) {} }
  return true;
}"""
ESTADO = """() => { try { return window.__jogo.diag().estado; } catch (e) { return null; } }"""

TESTE = """() => {
  var sc = window.__cena, T = window.__T, out = {};
  var tr = null;
  sc.children.forEach(function (o) { if (o.name === 'transito') tr = o; });
  var c = tr.children[0];
  out.versao = T.REVISION;
  out.api = {setColorAt: typeof c.setColorAt, getColorAt: typeof c.getColorAt,
             instanceColor: c.instanceColor ? c.instanceColor.constructor.name : null,
             matrixCount: c.instanceMatrix.count, count: c.count};
  if (c.instanceColor) { out.arrayPrimeiros9 = Array.from(c.instanceColor.array.slice(0, 9)); }
  // escreve vermelho na instancia 0 e le de volta
  try {
    c.setColorAt(0, new T.Color(0xff0000));
    var lido = new T.Color(); c.getColorAt(0, lido);
    out.aposEscrever = '#' + lido.getHexString();
    out.arrayApos = Array.from(c.instanceColor.array.slice(0, 3));
  } catch (e) { out.erroEscrita = String(e); }
  // expõe o estado interno dos carros, se houver
  try {
    var m = window.TRANSITO.medir();
    out.carros = (m.pos || []).length;
  } catch (e) {}
  try { out.carrosDetalhe = window.TRANSITO._carros ? window.TRANSITO._carros() : 'nao exposto'; } catch (e) {}
  return out;
}"""


async def main():
    out = {}
    async with async_playwright() as pw:
        br = await pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await br.new_page(viewport={'width': 720, 'height': 405})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
        await pg.evaluate(KICK)
        est = None
        for _ in range(70):
            await pg.wait_for_timeout(2000)
            est = await pg.evaluate(ESTADO)
            if est == 'corrida':
                break
        out['estado'] = est
        await pg.wait_for_timeout(3000)
        out.update(await pg.evaluate(TESTE))
        out['erros'] = errs
        json.dump(out, open('cor.json', 'w'), ensure_ascii=False, indent=1)
        await br.close()


asyncio.run(main())
print('FIM')

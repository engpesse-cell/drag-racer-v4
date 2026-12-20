import asyncio, json
from playwright.async_api import async_playwright
BASE="https://bancada.listerfy.com.br/_arrancada/"

ESTADO = """()=>{
  const t=[...document.querySelectorAll('body *')].filter(e=>e.children.length===0&&e.textContent.trim()).map(e=>e.textContent.trim());
  const hud = t.filter(s=>/CONTA-GIRO|NITRO|ACELERADOR|\\d \\/ 402|^\\d+$/.test(s)).slice(0,8);
  const cv=[...document.querySelectorAll('canvas')].filter(c=>c.clientWidth>1).map(c=>c.id||'sem-id');
  return {hub:!!document.querySelector('#hub.on'), canvases:cv, hud};
}"""

async def corre(pg, modo):
    await pg.goto(BASE, wait_until="load", timeout=60000)
    await pg.wait_for_timeout(6000)
    await pg.evaluate("window.HUB.abre('pre')")
    await pg.wait_for_timeout(1500)
    if modo == "mouse":
        await pg.evaluate("document.querySelector('.hb-largar').click()")
    else:
        # foco real no LARGAR (o mesmo que a navegacao por setas faz) + ENTER
        await pg.evaluate("window.HUB.foco([...document.querySelectorAll('#hub .hb-tela.on .hb-bt')].indexOf(document.querySelector('.hb-largar')))")
        await pg.wait_for_timeout(300)
        at = await pg.evaluate("()=>((document.activeElement&&document.activeElement.textContent)||'').trim().slice(0,12)")
        print(f"   foco antes do ENTER: '{at}'")
        await pg.keyboard.press("Enter")
    await pg.wait_for_timeout(7000)
    return await pg.evaluate(ESTADO)

async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        pg=await b.new_page(viewport={"width":678,"height":322})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:120]))
        m = await corre(pg, "mouse"); print("MOUSE  :", json.dumps(m, ensure_ascii=False)[:300])
        k = await corre(pg, "teclado"); print("TECLADO:", json.dumps(k, ensure_ascii=False)[:300])
        igual = (m["hub"]==k["hub"] and m["canvases"]==k["canvases"])
        print("\nMESMO DESTINO (mouse == teclado)?", igual)
        print("erros:", errs[:3])
        await b.close()
asyncio.run(main())

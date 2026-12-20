import asyncio, json
from playwright.async_api import async_playwright
BASE="https://bancada.listerfy.com.br/_arrancada/"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader"])
        pg=await b.new_page(viewport={"width":678,"height":322})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:150]))
        await pg.goto(BASE, wait_until="load", timeout=60000); await pg.wait_for_timeout(6000)
        await pg.keyboard.press("Enter"); await pg.wait_for_timeout(800)
        for _ in range(3): await pg.keyboard.press("ArrowRight"); await pg.wait_for_timeout(200)
        await pg.keyboard.press("Enter"); await pg.wait_for_timeout(1200)
        for _ in range(20):
            at=await pg.evaluate("()=>((document.activeElement&&document.activeElement.textContent)||'').trim().slice(0,8)")
            if "LARGAR" in at.upper(): break
            await pg.keyboard.press("ArrowUp"); await pg.wait_for_timeout(120)
        await pg.keyboard.press("Enter"); await pg.wait_for_timeout(6000)
        print("hub on?", await pg.evaluate("()=>!!document.querySelector('#hub.on')"))
        print("__jogo chaves:", await pg.evaluate("()=>window.__jogo?Object.keys(window.__jogo):null"))
        print("activeElement:", await pg.evaluate("()=>document.activeElement.tagName+'#'+document.activeElement.id")) 
        print("hud txt:", await pg.evaluate("""()=>{const t=[...document.querySelectorAll('body *')].filter(e=>e.children.length===0&&e.textContent.trim()).map(e=>e.textContent.trim());
            return t.filter(s=>/\\d/.test(s)).slice(0,25);}"""))
        leitura = """()=>{const o={}; ['rpm','kmh','marcha','pedal','nitro','tempo','distancia'].forEach(k=>{});
          try{const e=window.__jogo.estado(); o.estado={rpm:e.rpm,kmh:e.kmh,marcha:e.marcha,pedal:e.pedal,dist:e.distancia};}catch(x){o.estado=String(x)}
          return o;}"""
        print("antes:", await pg.evaluate(leitura))
        await pg.keyboard.down("ArrowUp")
        await pg.wait_for_timeout(1200)
        print("segurando seta:", await pg.evaluate(leitura))
        await pg.wait_for_timeout(2000)
        print("+2s:", await pg.evaluate(leitura))
        await pg.keyboard.up("ArrowUp")
        print("hud depois:", await pg.evaluate("""()=>{const t=[...document.querySelectorAll('body *')].filter(e=>e.children.length===0&&e.textContent.trim()).map(e=>e.textContent.trim());
            return t.filter(s=>/\\d/.test(s)).slice(0,25);}"""))
        print("erros:", errs[:3])
        await b.close()
asyncio.run(main())

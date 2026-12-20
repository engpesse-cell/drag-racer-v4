import asyncio, json
from playwright.async_api import async_playwright
BASE="https://bancada.listerfy.com.br/_arrancada/"
OUT="/root/arrancada/_ux"

async def shot(pg, nome, teclas=()):
    for k in teclas:
        await pg.keyboard.press(k); await pg.wait_for_timeout(250)
    await pg.wait_for_timeout(500)
    try: await pg.screenshot(path=f"{OUT}/{nome}.png", timeout=10000)
    except Exception as e: print("  shot falhou", nome, type(e).__name__)
    d = await pg.evaluate("""()=>{const t=document.querySelector('#hub .hb-tela.on'); if(!t) return null;
      const vh=innerHeight, vw=innerWidth;
      const it=[...t.querySelectorAll('.hb-bt,.hb-voltar')].map(e=>{const b=e.getBoundingClientRect();
        return {t:(e.textContent||'').trim().slice(0,16),fora:(b.bottom>vh+1||b.right>vw+1),y:Math.round(b.y),h:Math.round(b.height)};});
      return {tela:t.dataset.tela, n:it.length, fora:it.filter(i=>i.fora).length,
              doc:[document.documentElement.scrollWidth, document.documentElement.scrollHeight],
              sel:(t.querySelector('.hb-bt.sel')||{}).textContent?.trim().slice(0,18)};}""")
    print(f"  {nome}: {d}")

async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        # --- janela do dono 678x322
        pg=await b.new_page(viewport={"width":678,"height":322}, device_scale_factor=2)
        await pg.goto(BASE, wait_until="load", timeout=60000); await pg.wait_for_timeout(6000)
        await shot(pg, "final-678-login")
        await shot(pg, "final-678-menu", ["Enter"])
        await shot(pg, "final-678-menu-sel", ["ArrowRight","ArrowRight"])
        await shot(pg, "final-678-pre", ["ArrowRight","Enter"])
        await pg.close()
        # --- janela grande: nada pode ter quebrado
        pg2=await b.new_page(viewport={"width":1440,"height":900}, device_scale_factor=1)
        await pg2.goto(BASE, wait_until="load", timeout=60000); await pg2.wait_for_timeout(6000)
        await shot(pg2, "final-1440-login")
        await shot(pg2, "final-1440-menu", ["Enter"])
        await shot(pg2, "final-1440-pre", ["ArrowRight","ArrowRight","ArrowRight","Enter"])
        await pg2.close()
        await b.close()
asyncio.run(main())

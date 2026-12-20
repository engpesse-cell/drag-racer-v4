import asyncio, json, os
from playwright.async_api import async_playwright
URL = "https://bancada.listerfy.com.br/_arrancada/"
W, H = 678, 322

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": W, "height": H})
        await pg.goto(URL, wait_until="load", timeout=60000)
        await pg.wait_for_timeout(5000)
        # 1) O que e focavel hoje? (tabindex, tabindex natural)
        foc = await pg.evaluate("""() => {
          const vis = e => { const r=e.getBoundingClientRect(); return r.width>0&&r.height>0; };
          const cand = [...document.querySelectorAll('body *')].filter(vis);
          const focaveis = cand.filter(e => e.matches('a[href],button,input,select,textarea,[tabindex]')).map(e=>({tag:e.tagName,
            t:(e.textContent||'').trim().slice(0,22), ti:e.getAttribute('tabindex'), cls:String(e.className).slice(0,18)}));
          const hbBt = cand.filter(e=>e.classList.contains('hb-bt')).map(e=>({t:(e.textContent||'').trim().slice(0,20),
            tag:e.tagName, ti:e.getAttribute('tabindex'), role:e.getAttribute('role'), tab:e.tabIndex}));
          return {focaveis, hbBt, tabIndexLidos: [...document.querySelectorAll('[tabindex]')].length};
        }""")
        print("FOCAVEIS NATURAIS:", json.dumps(foc["focaveis"], ensure_ascii=False))
        print("ITENS .hb-bt:", json.dumps(foc["hbBt"], ensure_ascii=False))
        # 2) Tab do teclado: quantos saltos ate mudar de alvo e quais alvos aparecem
        seq = []
        for i in range(12):
            await pg.keyboard.press("Tab")
            await pg.wait_for_timeout(150)
            alvo = await pg.evaluate("""() => { const a=document.activeElement; if(!a||a===document.body) return null;
                const r=a.getBoundingClientRect(); const s=getComputedStyle(a);
                return {tag:a.tagName, txt:(a.textContent||'').trim().slice(0,24), outline:s.outlineStyle+' '+s.outlineColor+' '+s.outlineWidth,
                        y:Math.round(r.y), vis:r.width>0&&r.height>0}; }""")
            seq.append(alvo)
        print("TAB 12x:", json.dumps(seq, ensure_ascii=False, indent=0)[:1200])
        # 3) Setas: mudam selecao?
        ant = await pg.evaluate("document.querySelector('.hb-tela.on').dataset.tela")
        for k in ["ArrowDown","ArrowDown","Enter"]:
            await pg.keyboard.press(k); await pg.wait_for_timeout(500)
        dep = await pg.evaluate("document.querySelector('.hb-tela.on').dataset.tela")
        print(f"SETAS+ENTER no login: {ant} -> {dep}")
        # 4) Esc volta?
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(600)
        print("ESC no login ->", await pg.evaluate("document.querySelector('.hb-tela.on') && document.querySelector('.hb-tela.on').dataset.tela"))
        await pg.evaluate("window.HUB.abre('menu')"); await pg.wait_for_timeout(800)
        for k in ["ArrowDown","ArrowDown","ArrowDown","Enter"]:
            await pg.keyboard.press(k); await pg.wait_for_timeout(400)
        print("SETAS+ENTER no menu ->", await pg.evaluate("document.querySelector('.hb-tela.on').dataset.tela"))
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(600)
        print("ESC no submenu ->", await pg.evaluate("document.querySelector('.hb-tela.on') && document.querySelector('.hb-tela.on').dataset.tela"))
        await b.close()

asyncio.run(main())

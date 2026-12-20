import asyncio, json, os
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/_arrancada/"
OUT = "/root/arrancada/_ux"
W, H = 678, 322

async def mede(pg, tag):
    return await pg.evaluate("""() => {
      const vis = e => { const r=e.getBoundingClientRect(), s=getComputedStyle(e);
        return r.width>0 && r.height>0 && s.visibility!=='hidden' && s.display!=='none' && parseFloat(s.opacity)>0.05; };
      const all=[...document.querySelectorAll('body *')].filter(vis);
      const txt=all.filter(e=>e.children.length===0&&e.textContent.trim()).map(e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);
        return {t:e.textContent.trim().slice(0,30),x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.width),h:Math.round(b.height),fs:parseFloat(s.fontSize),col:s.color};});
      const cv=[...document.querySelectorAll('canvas')].filter(vis).map(c=>({w:c.width,h:c.height,cw:c.clientWidth,ch:c.clientHeight,id:c.id,cls:String(c.className).slice(0,20)}));
      const fora=all.filter(e=>{const b=e.getBoundingClientRect();return b.bottom>innerHeight+1||b.right>innerWidth+1;}).length;
      return {txt,cv,fora,telaOn:[...document.querySelectorAll('.hb-tela.on')].map(e=>e.dataset.tela)};
    }""")

async def main():
    os.makedirs(OUT, exist_ok=True)
    res = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": W, "height": H}, device_scale_factor=2)
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:160]))
        await pg.goto(URL, wait_until="load", timeout=60000)
        await pg.wait_for_timeout(5000)
        await pg.evaluate("window.HUB.abre('menu')"); await pg.wait_for_timeout(800)

        # --- AUDITORIA DE BOTOES: cada item do menu leva a alguma tela?
        itens = await pg.evaluate("""() => [...document.querySelectorAll('.hb-tela.on .hb-bt')].map((e,i)=>{
            const b=e.getBoundingClientRect(); return {i, t:(e.textContent||'').trim().slice(0,26), y:Math.round(b.y), h:Math.round(b.height)}; })""")
        print("ITENS MENU:", itens)
        res["menu_itens"]=itens
        mortos=[]
        for it in itens:
            antes = await pg.evaluate("[...document.querySelectorAll('.hb-tela.on')].map(e=>e.dataset.tela).join()")
            # clique por JS (nao depende de estar na dobra) -> testa se o handler existe
            await pg.evaluate(f"""(()=>{{ const e=document.querySelectorAll('.hb-tela.on .hb-bt')[{it['i']}]; e.click(); }})()""")
            await pg.wait_for_timeout(900)
            depois = await pg.evaluate("[...document.querySelectorAll('.hb-tela.on')].map(e=>e.dataset.tela).join()")
            ok = antes != depois
            if not ok: mortos.append(it["t"])
            print(f"  clique '{it['t']}': {antes} -> {depois} {'OK' if ok else 'SEM MUDANCA'}")
            await pg.evaluate("window.HUB.abre('menu')"); await pg.wait_for_timeout(500)
        res["botoes_sem_efeito"]=mortos

        # --- CORRIDA / HUD
        await pg.evaluate("window.HUB.abre('pre')"); await pg.wait_for_timeout(1200)
        largar = await pg.evaluate("""() => { const b=document.querySelector('.hb-largar'); if(!b) return null;
            const r=b.getBoundingClientRect(); return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),txt:(b.textContent||'').trim().slice(0,20)}; }""")
        print("BOTAO LARGAR:", largar)
        res["largar"]=largar
        await pg.evaluate("document.querySelector('.hb-largar').scrollIntoView({block:'center'})")
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=f"{OUT}/tela-pre-rolada.png")
        await pg.evaluate("document.querySelector('.hb-largar').click()")
        await pg.wait_for_timeout(4000)
        await pg.screenshot(path=f"{OUT}/tela-corrida-0s.png")
        m1 = await mede(pg, "corrida")
        print("CORRIDA telaOn:", m1["telaOn"], "canvases:", m1["cv"], "fora:", m1["fora"])
        print("  textos:", [(t['t'], t['x'], t['y'], t['fs']) for t in m1["txt"]][:25])
        res["corrida_0s"]=m1
        # acelera (segura W / seta) e mede HUD em movimento
        await pg.keyboard.down("w"); await pg.wait_for_timeout(2500)
        await pg.screenshot(path=f"{OUT}/tela-corrida-andando.png")
        m2 = await mede(pg, "corrida2")
        res["corrida_andando"]=m2
        await pg.keyboard.up("w")
        print("  andando textos:", [(t['t'], t['x'], t['y'], t['fs']) for t in m2["txt"]][:25])
        print("ERROS JS:", errs[:6])
        json.dump(res, open(f"{OUT}/botoes-e-corrida.json","w"), ensure_ascii=False, indent=1)
        await b.close()

asyncio.run(main())

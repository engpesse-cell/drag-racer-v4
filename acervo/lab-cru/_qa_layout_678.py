import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":678,"height":322})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        r=await pg.evaluate("""()=>{
          const out={}, q=s=>document.querySelector(s);
          for (const sel of ['#hud','#hud canvas','.hud-tac','#lp','#bt-painel','#r_fila','#carga']) {
            const e=q(sel); if(!e) { out[sel]='ausente'; continue; }
            const b=e.getBoundingClientRect();
            out[sel]={x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.width),h:Math.round(b.height),
                      cortaEsq:b.x<0, cortaDir:b.right>innerWidth, cortaBaixo:b.bottom>innerHeight};
          }
          out.janela={w:innerWidth,h:innerHeight};
          return out;}""")
        print(json.dumps(r, ensure_ascii=False, indent=1))
        await pg.click("#bt-painel"); await pg.wait_for_timeout(700)
        await pg.screenshot(path="/root/lab-cru/_print_painel_678.png")
        print("painel aberto:", await pg.evaluate("()=>{const p=document.getElementById('lp'); const b=p.getBoundingClientRect(); return {x:Math.round(b.x),w:Math.round(b.width),vis:p.offsetParent!==null}}"))
        await b.close()
asyncio.run(main())

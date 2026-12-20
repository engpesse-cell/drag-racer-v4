import asyncio, json, os
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/_arrancada/"
OUT = "/root/arrancada/_ux"
W, H = 678, 322

async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": W, "height": H}, device_scale_factor=2)
        logs = []
        pg.on("console", lambda m: logs.append(f"{m.type}: {m.text}"))
        pg.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
        await pg.goto(URL, wait_until="load", timeout=60000)
        await pg.wait_for_timeout(6000)
        await pg.screenshot(path=f"{OUT}/01-entrada-678x322.png")
        # estado da tela: elementos visiveis
        info = await pg.evaluate("""() => {
          const r = {};
          r.title = document.title;
          r.bodyBg = getComputedStyle(document.body).backgroundColor;
          r.canvases = [...document.querySelectorAll('canvas')].map(c=>({w:c.width,h:c.height,cw:c.clientWidth,ch:c.clientHeight,id:c.id,cls:c.className}));
          const btn = [...document.querySelectorAll('button,[role=button],a')].map(e=>{
            const b=e.getBoundingClientRect(); const s=getComputedStyle(e);
            return {t:(e.textContent||'').trim().slice(0,40), x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.width),h:Math.round(b.height), fs:s.fontSize, disp:s.display, vis:s.visibility};
          }).filter(x=>x.w>0&&x.h>0);
          r.buttons = btn;
          const texts=[...document.querySelectorAll('*')].filter(e=>e.children.length===0&&e.textContent.trim()).map(e=>{const b=e.getBoundingClientRect();const s=getComputedStyle(e);return{t:e.textContent.trim().slice(0,50),x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.width),h:Math.round(b.height),fs:parseFloat(s.fontSize),col:s.color}}).filter(x=>x.w>0&&x.h>0&&x.fs>0);
          r.texts = texts.slice(0,120);
          r.scroll = {sw:document.documentElement.scrollWidth, sh:document.documentElement.scrollHeight};
          return r;
        }""")
        json.dump(info, open(f"{OUT}/01-entrada.json","w"), ensure_ascii=False, indent=1)
        print("VIEWPORT", W, H, "scroll", info["scroll"])
        print("BOTOES", len(info["buttons"]))
        for x in info["buttons"][:20]: print("  ", x)
        print("MENOR FONTE:", sorted([t for t in info["texts"]], key=lambda t:t["fs"])[:6])
        print("LOGS:"); [print("  ", l) for l in logs[:20]]
        await b.close()

asyncio.run(main())

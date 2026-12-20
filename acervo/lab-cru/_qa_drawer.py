import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":678,"height":322})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        await pg.wait_for_timeout(6000)
        print("antes:", await pg.evaluate("()=>{const e=document.getElementById('r_fila'); let n=e, cam=[]; while(n&&n!==document.body){cam.push(n.id||n.className||n.tagName); n=n.parentElement;} return cam.slice(0,5)}"))
        await pg.click("#bt-painel"); await pg.wait_for_timeout(900)
        print("depois:", await pg.evaluate("""()=>{const e=document.getElementById('r_fila');
            let n=e, cam=[]; while(n&&n!==document.body){const cs=getComputedStyle(n); cam.push((n.id||n.className||n.tagName)+':'+cs.display+'/'+cs.visibility+'/'+cs.opacity); n=n.parentElement;}
            return cam.slice(0,5);}"""))
        await b.close()
asyncio.run(main())

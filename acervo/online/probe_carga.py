import asyncio
from playwright.async_api import async_playwright
U="https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari"
J="""()=>{const d=document.getElementById('carga-tela');const b=d?d.querySelector('i'):null;
return{vis:!!d,barra:b?b.style.width:null,texto:d?d.innerText.replace(/\\n/g,' | '):null,
flag:window.__telaCarregando,pronto:window.__pronto||null};}"""
async def main():
    async with async_playwright() as p:
        br=await p.chromium.launch(args=["--use-gl=swiftshader"])
        pg=await br.new_page(viewport={"width":1000,"height":620})
        await pg.goto(U,wait_until="domcontentloaded")
        await pg.wait_for_timeout(1500)
        a=await pg.evaluate(J); print("A",a)
        try:
            await pg.screenshot(path="qa/loading_1.png",timeout=60000); print("PRINT_OK")
        except Exception as e: print("PRINT_ERR",str(e)[:60])
        try:
            await pg.wait_for_selector("#carga-tela",state="detached",timeout=240000)
        except Exception as e: print("NAO_SAIU",str(e)[:50])
        b=await pg.evaluate(J); print("B",b)
        try:
            await pg.screenshot(path="qa/depois_loading.png",timeout=90000); print("PRINT2_OK")
        except Exception as e: print("PRINT2_ERR",str(e)[:60])
        await br.close()
asyncio.run(main())

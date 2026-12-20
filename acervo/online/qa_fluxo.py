
import asyncio, json, sys
from playwright.async_api import async_playwright

BASE = "https://bancada.listerfy.com.br/"
SH = "/root/bancada-online/qa"

async def corpo(pg):
    return await pg.evaluate("document.body.innerText.slice(0,400)")

async def main():
    erros, net = [], []
    etapas = []
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--no-sandbox"])
        pg = await br.new_page(viewport={"width": 1280, "height": 800})
        pg.on("console", lambda m: erros.append(m.text[:180]) if m.type == "error" else None)
        pg.on("pageerror", lambda e: erros.append("PAGEERROR: " + str(e)[:180]))
        pg.on("response", lambda r: net.append(f"{r.status} {r.url.split('/')[-1][:40]}") if r.status >= 400 else None)
        await pg.goto(BASE, wait_until="domcontentloaded", timeout=45000)
        await pg.wait_for_timeout(3000)
        await pg.screenshot(path=SH + "/f0_principal.png")
        b = (await corpo(pg)).replace("\n", " / ")
        etapas.append({"etapa": "0 principal", "texto": b[:150], "botoes": await pg.evaluate("[...document.querySelectorAll('button')].map(b=>b.innerText.trim().slice(0,30))")})

        # nome do piloto
        try:
            inp = pg.locator("input").first
            if await inp.count():
                await inp.fill("Cleiton")
                etapas.append({"etapa": "nome preenchido", "ok": True})
        except Exception as e:
            etapas.append({"etapa": "nome", "erro": str(e)[:100]})

        async def clica(sub, nome):
            try:
                el = pg.get_by_text(sub, exact=False).first
                if not await el.count():
                    etapas.append({"etapa": nome, "erro": "nao achou " + sub}); return False
                await el.click(timeout=5000)
                await pg.wait_for_timeout(1800)
                t = (await corpo(pg)).replace("\n", " / ")
                await pg.screenshot(path=f"{SH}/f_{nome}.png")
                etapas.append({"etapa": nome, "texto": t[:200],
                               "botoes": await pg.evaluate("[...document.querySelectorAll('button')].map(b=>b.innerText.trim().slice(0,30))")})
                return True
            except Exception as e:
                etapas.append({"etapa": nome, "erro": str(e)[:120]}); return False

        await clica("ENTRAR NA PISTA", "entrar")
        await clica("ROTA 66", "pista_rota66")
        await pg.go_back(); await pg.wait_for_timeout(1500)
        await br.close()
    print(json.dumps({"etapas": etapas, "erros": erros[:10], "http": net[:10]}, ensure_ascii=False, indent=1))

asyncio.run(main())

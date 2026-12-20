
import asyncio, json
from playwright.async_api import async_playwright

BASE = "https://bancada.listerfy.com.br/"
SH = "/root/bancada-online/qa"

async def main():
    erros, net, etapas = [], [], []
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--no-sandbox"])
        pg = await br.new_page(viewport={"width": 1280, "height": 800})
        pg.on("console", lambda m: erros.append(m.text[:180]) if m.type == "error" else None)
        pg.on("pageerror", lambda e: erros.append("PAGEERROR: " + str(e)[:180]))
        pg.on("response", lambda r: net.append(f"{r.status} {r.url.split('/')[-1][:40]}") if r.status >= 400 else None)

        async def reg(nome, shot=True):
            if shot: await pg.screenshot(path=f"{SH}/x_{nome}.png")
            t = (await pg.evaluate("document.body.innerText.slice(0,300)")).replace("\n", " / ")
            etapas.append({"etapa": nome, "texto": t[:160]})

        await pg.goto(BASE, wait_until="domcontentloaded", timeout=45000)
        await pg.wait_for_timeout(2500)
        await reg("principal")

        # 1) INSPECAO (botao do rodape)
        for b in ["INSPEÇÃO", "CONTROLES"]:
            try:
                await pg.get_by_text(b, exact=False).first.click(timeout=4000)
                await pg.wait_for_timeout(1200)
                await reg(b.lower().replace("ç","c"))
                await pg.keyboard.press("Escape")
                await pg.wait_for_timeout(800)
            except Exception as e:
                etapas.append({"etapa": b, "erro": str(e)[:100]})

        # 2) fluxo completo: nome -> entrar -> litoral -> ferrari -> jogar
        try:
            inp = pg.locator("input").first
            if await inp.count(): await inp.fill("Cleiton")
        except Exception: pass
        for passo in ["ENTRAR NA PISTA", "LITORAL", "FERRARI", "JOGAR"]:
            try:
                await pg.get_by_text(passo, exact=False).first.click(timeout=6000)
                await pg.wait_for_timeout(2600 if passo == "JOGAR" else 1500)
                await reg("passo_" + passo.split()[0].lower())
            except Exception as e:
                etapas.append({"etapa": passo, "erro": str(e)[:120]})

        await pg.wait_for_timeout(9000)
        est = await pg.evaluate("""() => {
            var j = window.__jogo;
            if (!j) return {jogo: false, url: location.href};
            var e = j.estado ? j.estado() : null;
            return {jogo: true, url: location.href, estado: e && e.estado, carroId: e && e.carroId,
                    v: e && e.carro && e.carro.v, rpm: e && e.carro && e.carro.rpm,
                    marcha: e && e.carro && e.carro.marcha, fps: e && e.fps,
                    susp: window.__suspUlt, html: document.body.innerText.slice(0,120)};
        }""")
        await reg("jogar_final")
        await br.close()
    print(json.dumps({"etapas": etapas, "jogo": est, "erros": erros[:12], "http": net[:12]}, ensure_ascii=False, indent=1))

asyncio.run(main())

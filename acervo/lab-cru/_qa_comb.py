import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=comb", wait_until="load")
        await pg.wait_for_timeout(2500)
        print(json.dumps(await pg.evaluate("""() => {
            const P = LabInercia.P, S = LabInercia.S;
            const out = {tanqueL:P.tanqueL, bsfc:P.bsfc, fuelL:S.fuelL, wMot:S.wMot, Te:S.Te};
            LabInercia.reset(); LabInercia.ent.pedal = 1;
            LabInercia.passo(0.002);
            out.depois1 = {fuelL:+S.fuelL.toFixed(4), Te:+S.Te.toFixed(1), wMot:+S.wMot.toFixed(1)};
            for (let i=0;i<500;i++) LabInercia.passo(0.002);
            out.depois500 = {fuelL:+S.fuelL.toFixed(4), Te:+S.Te.toFixed(1), kmh:+(S.v*3.6).toFixed(1)};
            return out;
        }"""), ensure_ascii=False))
        print("ERROS", errs[:3])
        await b.close()
asyncio.run(main())

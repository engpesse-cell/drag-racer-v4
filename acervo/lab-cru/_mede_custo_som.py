import asyncio, json, time
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/_lab-inercia/?qa=custo3"
OUT = {}
LOG = open("/root/lab-cru/_mede_custo_som.log", "w", buffering=1)

def log(*a):
    print(*a, file=LOG, flush=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1280, "height": 800})
        pg.set_default_timeout(45000)
        pg.on("pageerror", lambda e: log("PAGEERROR:", str(e)[:200]))
        pg.on("console", lambda m: log("CONSOLE:", m.text[:200]) if m.type in ("error", "warning") else None)
        t0 = time.time()
        await pg.goto(URL, wait_until="domcontentloaded", timeout=120000)
        log("goto ok em", round(time.time() - t0, 1), "s")
        await pg.wait_for_timeout(2000)
        await pg.mouse.click(640, 400)
        await pg.keyboard.press("KeyM")
        pronto = False
        for i in range(60):
            e = await pg.evaluate("()=>window.MotorLab ? MotorLab.estado() : null")
            if e and e.get("pronto"):
                pronto = True
                break
            await pg.wait_for_timeout(1000)
        log("pronto:", pronto, "em", round(time.time() - t0, 1), "s")
        e = await pg.evaluate("()=>MotorLab.estado()")
        log("estado:", {k: e.get(k) for k in ("blocos", "msBlock", "blocoMotor", "freqMotor", "simFreq", "rpmSim", "queued")})
        OUT["inicial"] = {k: e.get(k) for k in ("blocos", "msBlock", "blocoMotor", "freqMotor", "simFreq", "rpmSim", "queued")}

        async def ev(js, arg=None):
            try:
                return await asyncio.wait_for(pg.evaluate(js, arg) if arg is not None else pg.evaluate(js), 40)
            except Exception as ex:
                log("ERRO ev:", str(ex)[:120])
                return None

        async def banco(tag, ms=2000):
            t = time.time()
            r = await ev("(ms)=>MotorLab.banco(ms)", ms)
            if r:
                r["msPorBlocoReal"] = round(r["ms"] / max(1, r["blocos"]), 2)
                r["fator"] = round((r["ms"] / max(1, r["blocos"])) / r["msBloco"], 2)
            log(tag, "->", r, "(%.1fs)" % (time.time() - t))
            OUT[tag] = r
            return r

        async def probe():
            return await ev("()=>MotorLab.sondaMotor()")

        async def slot(n):
            await ev("(n)=>MotorLab.setBloco(n)", n)
            await pg.wait_for_timeout(400)
            pr = await probe()
            return (pr or {}).get("bloco")

        async def simf(hz):
            await ev("(hz)=>MotorLab.qaCall('es_set_sim_freq',[hz])", hz)
            await pg.wait_for_timeout(400)
            pr = await probe()
            return (pr or {}).get("freq")

        # 1) SIM FREQ
        await slot(512)
        for hz in (4500, 3000, 2000):
            real = await simf(hz)
            log("simfreq pedido", hz, "real no wasm:", real)
            await banco("dyn_%d" % hz)

        # 2) BLOCO
        await simf(4500)
        for n in (256, 512, 1024):
            real = await slot(n)
            log("bloco pedido", n, "real:", real)
            await banco("blk_%d" % n)

        # 3) IR (resposta ao impulso) — custo da convolucao
        await slot(512)
        for ir in ("new/minimal_muffling_03.wav", "new/mild_exhaust.wav"):
            r = await ev("(ir)=>MotorLab.qaCall('es_set_ir',[0,ir])", ir)
            await pg.wait_for_timeout(600)
            await banco("ir_" + ir.split("/")[-1].replace(".wav", ""))

        OUT["erros"] = "ver log"
        json.dump(OUT, open("/root/lab-cru/_mede_custo_som.json", "w"), indent=1)
        log("FIM")
        await b.close()

asyncio.run(main())

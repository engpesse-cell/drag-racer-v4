import asyncio
from playwright.async_api import async_playwright
HZ=(1200,3000,4500)
CARROS=['ferrari','ferrari_seco','ferrari_sport','ferrari_race','ferrari_esp']
async def um(p,carro):
    b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    pg=await b.new_page(viewport={"width":1280,"height":800})
    await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?carro=%s&qa=custo_ir"%carro, wait_until="load")
    ok=False
    for _ in range(60):
        e=await pg.evaluate("()=>MotorLab.estado()")
        if e.get('pronto'): ok=True; break
        await pg.wait_for_timeout(500)
    out=[]
    if ok:
        for hz in HZ:
            await pg.evaluate("(h)=>MotorLab.setFreq(h)", hz)
            await pg.wait_for_timeout(600)
            d=await pg.evaluate("()=>MotorLab.banco(2500)")
            if d: out.append((hz, d['msBloco'], round(d['msBloco']/11.61,2), round(d['porSeg'],1)))
            else: out.append((hz,None,None,None))
    else:
        out='NAO SUBIU'
    e=await pg.evaluate("()=>MotorLab.estado()") if ok else {}
    await b.close()
    return carro, (e.get('nome') or ''), out
async def main():
    async with async_playwright() as p:
        for c in CARROS:
            carro,nome,out=await um(p,c)
            print("== %-14s %s" % (carro, nome))
            if out=='NAO SUBIU': print("   NAO SUBIU"); continue
            for hz,ms,rel,ps in out:
                print("   freq %4d: %s ms/bloco  %sx do orcamento  %s blocos/s" % (hz, ms, rel, ps))
asyncio.run(main())

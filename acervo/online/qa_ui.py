import asyncio, json, sys, time, hashlib
from playwright.async_api import async_playwright

BASE = "https://bancada.listerfy.com.br/"
OUT = "/root/bancada-online/qa/ui.json"

async def snap(pg):
    h = await pg.evaluate("document.body.innerHTML.length + '|' + document.body.innerHTML.slice(0,3000)")
    return hashlib.md5(h.encode()).hexdigest()[:8]

async def main():
    maxc = 40
    for a in sys.argv:
        if a.startswith("--max="): maxc = int(a.split("=")[1])
    erros, rede, res = [], [], []
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--no-sandbox"])
        pg = await br.new_page(viewport={"width": 1280, "height": 800})
        pg.on("console", lambda m: erros.append(m.text[:200]) if m.type == "error" else None)
        pg.on("pageerror", lambda e: erros.append("PAGEERROR: " + str(e)[:200]))
        pg.on("response", lambda r: rede.append(f"{r.status} {r.url.split('/')[-1][:50]}") if r.status >= 400 else None)
        await pg.goto(BASE, wait_until="domcontentloaded", timeout=45000)
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path="/root/bancada-online/qa/tela0.png")
        # varre os comandos renderizados
        cmds = await pg.evaluate("""() => [...document.querySelectorAll('[data-cmd]')].map(e => e.getAttribute('data-cmd'))""")
        vistos, i = set(), 0
        while i < len(cmds) and len(res) < maxc:
            cmd = cmds[i]; i += 1
            if cmd in vistos: continue
            vistos.add(cmd)
            try:
                el = pg.locator(f'[data-cmd="{cmd}"]').first
                if not await el.count(): continue
                antes = await snap(pg)
                titulo = (await pg.evaluate("document.querySelector('#tela')?.innerText?.slice(0,80) || ''")).replace("\n", " / ")
                await el.click(timeout=4000)
                await pg.wait_for_timeout(900)
                depois = await snap(pg)
                novo = await pg.evaluate("""() => [...document.querySelectorAll('[data-cmd]')].map(e => e.getAttribute('data-cmd'))""")
                for n in novo:
                    if n not in vistos: cmds.append(n)
                txt = (await pg.evaluate("document.querySelector('#tela')?.innerText?.slice(0,120) || ''")).replace("\n", " / ")
                res.append({"cmd": cmd, "mudou": antes != depois, "tela": txt[:90]})
                if antes != depois:
                    await pg.screenshot(path=f"/root/bancada-online/qa/t{len(res):02d}_{cmd.replace(':','-')}.png")
                    # volta ao menu para o proximo clique ter contexto
                    try:
                        m = pg.locator('[data-cmd="ir:menu"]').first
                        if await m.count(): await m.click(timeout=2500); await pg.wait_for_timeout(700)
                    except Exception: pass
            except Exception as e:
                res.append({"cmd": cmd, "erro": str(e)[:120]})
        await br.close()
    d = {"total_cmds": len(cmds), "testados": len(res), "erros_js": erros[:20], "http_erro": rede[:15], "res": res}
    json.dump(d, open(OUT, "w"), indent=1, ensure_ascii=False)
    ok = [r for r in res if r.get("mudou")]
    mortos = [r for r in res if r.get("mudou") is False]
    falhas = [r for r in res if r.get("erro")]
    print(f"comandos={len(cmds)} testados={len(res)} fizeram_algo={len(ok)} sem_efeito={len(mortos)} excecao={len(falhas)}")
    print("erros_js:", erros[:6])
    print("http>=400:", rede[:6])
    for r in falhas[:8]: print("FALHA", r)
    for r in mortos[:10]: print("SEM_EFEITO", r["cmd"], "|", r.get("tela", "")[:50])

asyncio.run(main())

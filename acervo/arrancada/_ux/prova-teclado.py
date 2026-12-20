import asyncio, json, os
from playwright.async_api import async_playwright

BASE = "https://bancada.listerfy.com.br/_arrancada/"
OUT = "/root/arrancada/_ux"
W, H = 678, 322

MEDE = """() => {
  const vw=innerWidth, vh=innerHeight;
  const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);
    return r.width>1&&r.height>1&&s.visibility!=='hidden'&&s.display!=='none'&&parseFloat(s.opacity)>0.05;};
  // so e defeito o item que NAO pode ser alcancado: fora da janela E fora de um container
  // que rola (a lista de carros da pre-corrida rola de proposito).
  const rolavel = e => { let n=e.parentElement;
    while(n && n!==document.body){ const s=getComputedStyle(n);
      if(/(auto|scroll)/.test(s.overflowY)) return n; n=n.parentElement; } return null; };
  const tela=document.querySelector('#hub .hb-tela.on');
  if(!tela) return null;
  const itens=[...tela.querySelectorAll('.hb-bt, .hb-voltar')].filter(vis)
    .map(e=>{const b=e.getBoundingClientRect();
      const fora=(b.bottom>vh+1||b.right>vw+1||b.top<-1);
      const cont=rolavel(e);
      return {t:(e.textContent||'').trim().slice(0,22),x:Math.round(b.x),y:Math.round(b.y),
              w:Math.round(b.width),h:Math.round(b.height),
              cortado: fora && !cont, rolado: !!(fora && cont),
              sel:e.classList.contains('sel'),foco:(document.activeElement===e)};});
  const a=document.activeElement, s=a?getComputedStyle(a):null;
  return {tela:tela.dataset.tela, itens, sel:(itens.find(i=>i.sel)||null),
    doc:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],
    foco:(a&&a!==document.body)?{txt:(a.textContent||'').trim().slice(0,20),outline:s.outlineWidth+' '+s.outlineColor}:null};
}"""

async def main():
    os.makedirs(OUT, exist_ok=True)
    P = {"viewport": f"{W}x{H}", "passos": [], "falhas": []}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": W, "height": H}, device_scale_factor=2)
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:180]))
        await pg.goto(BASE, wait_until="load", timeout=60000)
        await pg.wait_for_timeout(6000)

        async def passo(nome, teclas=(), shot=None, quieto=False):
            for k in teclas:
                await pg.keyboard.press(k); await pg.wait_for_timeout(280)
            await pg.wait_for_timeout(350)
            if shot: await pg.screenshot(path=f"{OUT}/{shot}")
            d = await pg.evaluate(MEDE)
            if d is None:
                print(f"[{nome}] hub fechado (jogo assumiu)"); return None
            cort=[i for i in d["itens"] if i["cortado"]]
            rolag=[i for i in d["itens"] if i["rolado"]]
            if not quieto:
                print(f"[{nome}] tela={d['tela']:<8} n={len(d['itens']):<3} sel={str(d['sel']['t'] if d['sel'] else None):<22} "
                      f"cortados={len(cort)} rolam={len(rolag)} doc={d['doc'][0]}x{d['doc'][1]} foco={d['foco']['txt'] if d['foco'] else None}")
            if cort: P["falhas"].append(f"{nome}: {len(cort)} item(ns) fora da janela e sem rolagem")
            if d["doc"][1] > H+1: P["falhas"].append(f"{nome}: pagina {d['doc'][1]}px > janela {H}")
            P["passos"].append({"passo":nome,"tela":d["tela"],"n":len(d["itens"]),"cortados":len(cort),
                                "rolam":len(rolag),"doc":d["doc"],"foco":d["foco"],"sel":d["sel"]["t"] if d["sel"] else None})
            return d

        await passo("1 login: foco inicial na acao primaria", shot="v4-01-login.png")
        await passo("2 ENTER = entrar no menu", ["Enter"], shot="v4-02-menu.png")
        await passo("3 seta direita x3 ate Pista", ["ArrowRight"]*3, shot="v4-03-menu.png")
        d = await passo("4 ENTER = pre-corrida", ["Enter"], shot="v4-04-pre.png")
        # desce/sobe ate o LARGAR (ultimo item) — so teclado
        achou = False
        for i in range(30):
            await pg.keyboard.press("ArrowUp"); await pg.wait_for_timeout(120)
            at = await pg.evaluate("()=>{const a=document.activeElement;return a?(a.textContent||'').trim().slice(0,10):''}")
            if "LARGAR" in at.upper(): achou = True; break
        print("  chegou no LARGAR so com setas:", achou, "| passos:", i+1)
        P["chegou_no_largar_por_seta"] = achou
        if not achou: P["falhas"].append("LARGAR inalcancavel so com setas")
        await pg.screenshot(path=f"{OUT}/v4-05-pre-largar-foco.png")
        await pg.keyboard.press("Enter")
        await pg.wait_for_timeout(6000)
        await pg.screenshot(path=f"{OUT}/v4-06-corrida.png")
        hubOn = await pg.evaluate("()=>!!document.querySelector('#hub.on')")
        print("5 ENTER no LARGAR -> corrida abriu?", hubOn is False)
        P["corrida_abriu"] = (hubOn is False)
        if hubOn is not False: P["falhas"].append("ENTER no LARGAR nao abriu a corrida")
        est = lambda: pg.evaluate("()=>{try{const e=window.__jogo.estado();return {kmh:Math.round(e.kmh||0),rpm:Math.round(e.rpm||0),m:e.marcha};}catch(x){return null}}")
        e0 = await est()
        await pg.keyboard.down("ArrowUp"); await pg.wait_for_timeout(2500); await pg.keyboard.up("ArrowUp")
        e1 = await est()
        print("6 seta ↑ na corrida: antes", e0, "-> depois", e1)
        P["antes"], P["depois"] = e0, e1
        if not (e1 and e0 and e1["rpm"] > e0["rpm"] + 200):
            P["falhas"].append("seta ↑ nao acelera na corrida (conflito de teclado)")
        try: await pg.screenshot(path=f"{OUT}/v4-07-corrida-andando.png", timeout=8000)
        except Exception as e: print("  (screenshot da corrida falhou:", type(e).__name__, ")")
        # pausa/volta com Esc na corrida: nao pode sair da corrida por engano
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(800)
        print("7 ESC na corrida -> hub?", await pg.evaluate("()=>!!document.querySelector('#hub.on')"))
        P["esc_na_corrida_abriu_hub"] = await pg.evaluate("()=>!!document.querySelector('#hub.on')")
        P["erros_js"] = errs[:4]
        print("ERROS JS:", errs[:4])
        json.dump(P, open(f"{OUT}/prova-teclado.json","w"), ensure_ascii=False, indent=1)
        print("\nFALHAS:", P["falhas"] or "nenhuma")
        await b.close()

asyncio.run(main())

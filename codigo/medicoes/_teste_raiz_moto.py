import json, sys
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/"
LOG = []

def log(*a):
    s = " ".join(str(x) for x in a)
    print(s)
    LOG.append(s)

with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.on("console", lambda m: LOG.append("[console] " + m.type + ": " + m.text))

    pg.goto(URL, wait_until="domcontentloaded", timeout=30000)
    pg.wait_for_timeout(1500)

    # 1) a raiz e' a tela inicial do fluxo novo?
    log("raiz titulo:", pg.title())
    log("raiz passo:", pg.evaluate("window.__inicio ? window.__inicio.passo() : 'sem __inicio'"))

    # 2) passo 1 de 4 -> Jogar
    pg.evaluate("""() => {
        const bs=[...document.querySelectorAll('button')];
        const b=bs.find(x=>/^Jogar$/i.test(x.textContent.trim()));
        if(b) b.click();
    }""")
    pg.wait_for_timeout(700)
    log("passo apos Jogar:", pg.evaluate("window.__inicio.passo()"))
    log("modos na tela:", pg.evaluate("""() => [...document.querySelectorAll('#op-modo .opcao b')].map(x=>x.textContent)"""))

    # 3) escolhe "Arrancada" -> passo 3 (veiculo)
    pg.evaluate("""() => {
        const bs=[...document.querySelectorAll('#op-modo .opcao')];
        const b=bs.find(x=>/Arrancada/i.test(x.textContent));
        if(b) b.click();
    }""")
    pg.wait_for_timeout(1200)
    log("passo apos modo:", pg.evaluate("window.__inicio.passo()"))
    veic = pg.evaluate("""() => [...document.querySelectorAll('#lista-carros .carro b')].map(x=>x.textContent)""")
    log("veiculos na raiz:", json.dumps(veic, ensure_ascii=False))

    # 4) clica na MOTO e ve para onde vai
    antes = pg.url
    clicou = pg.evaluate("""() => {
        const bs=[...document.querySelectorAll('#lista-carros .carro')];
        const b=bs.find(x=>/Hayabusa/i.test(x.textContent));
        if(!b) return false;
        b.click(); return true;
    }""")
    log("clicou moto:", clicou)
    if clicou:
        try:
            pg.wait_for_url("**/jogo.html*", timeout=15000)
        except Exception as e:
            log("nao navegou:", str(e)[:120])
        pg.wait_for_timeout(1000)
        log("url destino:", pg.url)

    # 5) espera a moto abrir (MOTO4.abre) e mede
    estado = None
    for i in range(40):
        pg.wait_for_timeout(1000)
        try:
            estado = pg.evaluate("""() => ({
                fluxoMoto: !!window.__fluxoMoto,
                temMOTO4: !!window.MOTO4,
                ativo: !!(window.MOTO4 && window.MOTO4.estado && window.MOTO4.estado().ativo),
                canvas: (()=>{const c=document.querySelector('canvas');return c?c.getBoundingClientRect().width|0:0})(),
                kmh: (window.MOTO4 && window.MOTO4.estado) ? window.MOTO4.estado().kmh : null,
                emb: (window.MOTO4 && window.MOTO4.estado) ? window.MOTO4.estado().emb : null,
                marcha: (window.MOTO4 && window.MOTO4.estado) ? window.MOTO4.estado().marcha : null
            })""")
        except Exception as e:
            estado = {"erro": str(e)[:120]}
        if estado.get("ativo"):
            log("moto ABERTA em", i + 1, "s")
            break
    log("estado final:", json.dumps(estado, ensure_ascii=False))
    pg.screenshot(path="/root/arrancada/_raiz_moto.png")

    # 6) acelera: prova que a fisica responde na raiz do dominio
    pg.keyboard.down("w")
    for _ in range(6):
        pg.wait_for_timeout(1000)
        try:
            e = pg.evaluate("""() => { const s = window.MOTO4.estado();
                return {kmh:+((s.kmh||0).toFixed(1)), rpm:Math.round(s.rpm||0), marcha:s.marcha, emb:+(s.emb||0).toFixed(2)}; }""")
            log("acel", json.dumps(e))
        except Exception as ex:
            log("acel erro", str(ex)[:80])
    pg.keyboard.up("w")
    pg.screenshot(path="/root/arrancada/_raiz_moto_andando.png")
    b.close()

open("/root/arrancada/_raiz_log.txt", "w").write("\n".join(LOG))
print("FIM")

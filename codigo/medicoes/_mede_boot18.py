import json, time
from playwright.sync_api import sync_playwright

OUT = "/root/arrancada/conhecimento/estado18"
log = []
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                "--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    pg.on("console", lambda m: log.append(("console", m.text[:160])) if m.type in ("error", "warning") else None)
    pg.goto("https://bancada.listerfy.com.br/", wait_until="load", timeout=60000)
    pg.wait_for_timeout(9000)
    bt = pg.evaluate("""function(){var e=document.querySelector("#hub [data-tela='login'] button.hb-bt");
        var rc=e.getBoundingClientRect();return {x:rc.x+rc.width/2,y:rc.y+rc.height/2}}""")
    pg.mouse.click(bt["x"], bt["y"]); pg.wait_for_timeout(2000)
    t2 = pg.evaluate("""function(){var l=Array.from(document.querySelectorAll("#hub [data-tela='menu'] button"));
        var e=l.find(function(b){return (b.innerText||'').toUpperCase().indexOf('PISTA')===0});
        var rc=e.getBoundingClientRect();return {x:rc.x+rc.width/2,y:rc.y+rc.height/2}}""")
    pg.mouse.click(t2["x"], t2["y"]); pg.wait_for_timeout(2500)
    t3 = pg.evaluate("""function(){var e=document.querySelector("#hub [data-tela='pre'] button.hb-largar");
        var rc=e.getBoundingClientRect();return {x:rc.x+rc.width/2,y:rc.y+rc.height/2}}""")
    pg.mouse.click(t3["x"], t3["y"])
    inicio = time.time()
    estados = []
    for i in range(30):
        pg.wait_for_timeout(4000)
        e = pg.evaluate("""function(){var o={t:Math.round(performance.now()/1000)};
            try{o.est=window.Jogo&&Jogo.estado?Jogo.estado():null}catch(x){o.est='ERR'}
            try{o.som=window.Som?Som.estado():null}catch(x){o.som='ERR'}
            var c=document.getElementById('carregando');
            o.boot=c?(c.classList.contains('on')||getComputedStyle(c).display!=='none'):null;
            o.bootTxt=(c?c.innerText:'').replace(/\\n+/g,' | ').slice(0,90);
            var g=document.getElementById('garagem'),h=document.getElementById('hud'),hu=document.getElementById('hub');
            o.garagem=g?g.classList.contains('on'):null; o.hud=h?h.classList.contains('on'):null;
            o.hub=hu?hu.classList.contains('on'):null;
            o.visor=(document.querySelector('#carregando b, .boot b, .ld b')||{}).textContent||'';
            return o}""")
        estados.append(e)
        if i in (2, 6, 14, 29):
            pg.screenshot(path=f"{OUT}/boot-{int(time.time()-inicio)}s.png", timeout=90000)
        if e.get("est") and isinstance(e["est"], dict) and e["est"].get("estado") in ("corrida", "correndo"):
            break
        if e.get("som") and isinstance(e["som"], dict) and e["som"].get("blocos", 0) > 0:
            break
    json.dump({"estados": estados, "pageerrors": errs, "console": log[:15]}, open("/tmp/boot18_full.json","w"), ensure_ascii=False, indent=1)
    b.close()

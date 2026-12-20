import json, time, re
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/"
OUT = "/root/arrancada/conhecimento/portao15"
import os; os.makedirs(OUT, exist_ok=True)

errs = []
cons = []
res = {}

with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"])
    pg = b.new_page(viewport={"width":1440,"height":900}, device_scale_factor=1)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: cons.append((m.type, m.text[:300])))
    failed = []
    pg.on("requestfailed", lambda r: failed.append(r.url))
    pg.goto(URL, wait_until="load", timeout=45000)
    pg.wait_for_timeout(3500)

    res["title"] = pg.title()
    res["hub_present"] = pg.evaluate("!!document.getElementById('hub')")
    res["hub_screens"] = pg.evaluate("Array.from(document.querySelectorAll('#hub [id^=\"tela-\"]')).map(e=>({id:e.id,on:e.classList.contains('on')}))")
    res["body_class"] = pg.evaluate("document.body.className")

    # screenshots pre-click
    pg.screenshot(path=f"{OUT}/00-boot.png")

    # ---- click ENTRAR (botao do hub login)
    clicou = False
    try:
        bt = pg.locator("#hub button:has-text('ENTRAR')").first
        if bt.count() == 0:
            bt = pg.locator("button:has-text('ENTRAR')").first
        bt.click(timeout=8000)
        clicou = True
    except Exception as e:
        res["click_err"] = str(e)[:200]
    pg.wait_for_timeout(1500)
    res["clicou_entrar"] = clicou
    res["tela_apos_entrar"] = pg.evaluate("window.HUB && HUB.atual ? HUB.atual() : null")
    pg.screenshot(path=f"{OUT}/01-menu.png")

    # ---- menu buttons text
    res["menu_btns"] = pg.evaluate("""Array.from(document.querySelectorAll('#hub .on button')).map(b=>b.innerText.replace(/\\n/g,' | ').trim())""")

    # ---- enumerate screens: exist? reachable?
    alvos = ["menu","garagem","oficina","dino","loja","pre","corrida","resultado","ranking","perfil"]
    estado = {}
    for a in alvos:
        estado[a] = {"existe_dom": False, "alcancavel": False, "como": ""}

    # hub screens exist in DOM
    hub_ids = pg.evaluate("Array.from(document.querySelectorAll('#hub [id^=\"tela-\"]')).map(e=>e.id)")
    for a in alvos:
        estado[a]["existe_dom"] = (f"tela-{a}" in hub_ids)
    res["hub_ids"] = hub_ids

    # reachability via HUB.abre for hub screens
    for a in ["menu","dino","loja","pre","ranking","perfil"]:
        try:
            ok = pg.evaluate(f"window.HUB ? HUB.abre('{a}') : false")
            vis = pg.evaluate(f"""(()=>{{var t=document.getElementById('tela-{a}'); var h=document.getElementById('hub');
                if(!t) return false; var r=t.getBoundingClientRect();
                return t.classList.contains('on') && h.classList.contains('on') && r.width>200 && r.height>200;}})()""")
            txt = pg.evaluate(f"(document.getElementById('tela-{a}')||{{}}).innerText||''")
            estado[a]["alcancavel"] = bool(ok and vis)
            estado[a]["como"] = f"HUB.abre('{a}') visivel={vis} texto={len(txt)}ch"
            estado[a]["texto"] = txt[:160].replace("\n"," / ")
        except Exception as e:
            estado[a]["como"] = "erro " + str(e)[:80]

    # garagem: via HUB.garagem()
    try:
        pg.evaluate("HUB.abre('menu')"); pg.wait_for_timeout(400)
        pg.evaluate("HUB.garagem()"); pg.wait_for_timeout(2500)
        g = pg.evaluate("""(()=>{var g=document.getElementById('garagem'); if(!g) return null;
            var r=g.getBoundingClientRect(); return {on:g.classList.contains('on'), w:r.width,h:r.height, txt:(g.innerText||'').slice(0,120)}})()""")
        estado["garagem"]["alcancavel"] = bool(g and g["on"] and g["w"] > 200)
        estado["garagem"]["como"] = f"HUB.garagem() -> {g}"
        estado["garagem"]["existe_dom"] = bool(g)
        res["garagem"] = g
        pg.screenshot(path=f"{OUT}/02-garagem.png")
    except Exception as e:
        estado["garagem"]["como"] = "erro " + str(e)[:100]

    # oficina / resultado: procurar em qualquer lugar
    for a in ["oficina","resultado","corrida"]:
        achou = pg.evaluate(f"""(()=>{{var s=document.body.innerHTML.toLowerCase();
            var hits=[];['oficina','prepara','resultado','corrida'].forEach(k=>{{if(s.includes(k))hits.push(k)}});
            return {{ids:Array.from(document.querySelectorAll('[id*="{a}"]')).map(e=>e.id), hits:hits}}}})()""")
        estado[a]["existe_dom"] = bool(achou["ids"])
        estado[a]["como"] = f"ids={achou['ids']} hits={achou['hits']}"
    # resultado real: HUD.resultado existe?
    res["HUD"] = pg.evaluate("window.HUD ? Object.keys(HUD) : null")
    if res["HUD"] and "resultado" in res["HUD"]:
        estado["resultado"]["existe_dom"] = True
        estado["resultado"]["como"] = "HUD.resultado(dados) disponivel (tela de fim de corrida, id res-*)"

    res["estado"] = estado

    # ---- CSS computado da paleta
    paleta = pg.evaluate("""(()=>{
      var alvos={'#090B0F':'tinta','#C91B2C':'vermelhoB','#C91F2C':'vermelho','#171B22':'tinta2','#BFC4CB':'prata'};
      var achados={}; var all=document.querySelectorAll('body *');
      Object.keys(alvos).forEach(function(hex){
        var rgb='rgb('+parseInt(hex.slice(1,3),16)+', '+parseInt(hex.slice(3,5),16)+', '+parseInt(hex.slice(5,7),16)+')';
        var n=0;
        for(var i=0;i<all.length && n<50;i++){var s=getComputedStyle(all[i]);
          if(s.backgroundColor===rgb||s.color===rgb||s.borderTopColor===rgb||s.borderLeftColor===rgb||s.outlineColor===rgb)n++;}
        achados[hex]={rgb:rgb,usos:n};
      });
      var raiz=getComputedStyle(document.documentElement);
      return {cores:achados, varTinta:raiz.getPropertyValue('--tinta').trim(), varVermelho:raiz.getPropertyValue('--vermelho').trim(), varPrata:raiz.getPropertyValue('--prata').trim(),
        bgBody:getComputedStyle(document.body).backgroundColor, corBody:getComputedStyle(document.body).color,
        fonteBody:getComputedStyle(document.body).fontFamily,
        h2: (function(){var h=document.querySelector('#hub h2');return h?getComputedStyle(h).fontFamily:null})(),
        bt: (function(){var b=document.querySelector('#hub button');return b?getComputedStyle(b).fontFamily:null})()};
    })()""")
    res["paleta"] = paleta

    fonts = pg.evaluate("""(()=>{var r={};['Rajdhani','Inter','Roboto Mono','Barlow Condensed','JetBrains Mono'].forEach(function(f){
        r[f]=document.fonts.check('600 16px "'+f+'"');});
        var carregadas=[]; document.fonts.forEach(function(ff){if(ff.status==='loaded')carregadas.push(ff.family+' '+ff.weight)});
        return {check:r, carregadas:Array.from(new Set(carregadas)), total:document.fonts.size};})()""")
    res["fontes"] = fonts

    # ---- arte v4: alguma imagem em uso de /arte/lote/v4/ ?
    imgs = pg.evaluate("""Array.from(document.images).map(i=>i.currentSrc||i.src)""")
    bgs = pg.evaluate("""(()=>{var out=[];document.querySelectorAll('body *').forEach(function(e){var s=getComputedStyle(e);
        if(s.backgroundImage && s.backgroundImage!=='none')out.push(s.backgroundImage.slice(0,200))});return out.slice(0,60)})()""")
    res["imgs"] = imgs
    res["bgs"] = bgs
    v4 = [u for u in imgs if "/arte/lote/v4/" in u] + [u for u in bgs if "/arte/lote/v4/" in u]
    res["v4_em_uso"] = v4
    # quais telas usam arte v4 (checar por tela do hub)
    tela_artes = {}
    for a in ["menu","dino","loja","pre","ranking","perfil"]:
        try:
            pg.evaluate(f"HUB.abre('{a}')"); pg.wait_for_timeout(250)
            tela_artes[a] = pg.evaluate(f"""(()=>{{var t=document.getElementById('tela-{a}'); if(!t)return [];
                var out=Array.from(t.querySelectorAll('img')).map(i=>i.src);
                t.querySelectorAll('*').forEach(function(e){{var s=getComputedStyle(e); if(s.backgroundImage&&s.backgroundImage!=='none')out.push(s.backgroundImage)}});
                return out}})()""")
        except Exception as e:
            tela_artes[a] = ["erro " + str(e)[:60]]
    res["tela_artes"] = tela_artes

    pg.wait_for_timeout(300)
    res["pageerrors"] = errs
    res["console_erros"] = [c for c in cons if c[0] in ("error",)]
    res["req_falhas"] = failed[:15]
    b.close()

print(json.dumps(res, ensure_ascii=False, indent=1)[:12000])

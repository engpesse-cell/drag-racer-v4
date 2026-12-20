import asyncio, json, os
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/_arrancada/"
OUT = "/root/arrancada/_ux"
W, H = 678, 322

MEDE = """() => {
  const vw = innerWidth, vh = innerHeight;
  const vis = e => { const r=e.getBoundingClientRect(), s=getComputedStyle(e);
    return r.width>0 && r.height>0 && s.visibility!=='hidden' && s.display!=='none' && parseFloat(s.opacity)>0.05; };
  const all = [...document.querySelectorAll('body *')].filter(vis);
  const folha = document.createElement('div');
  const contraste = (cor, fundo) => {
    const p = c => { let m=c.match(/[\d.]+/g); if(!m) return null; m=m.map(Number);
      if(m.length>=4 && m[3]<1) return null; return m.slice(0,3); };
    const lum = rgb => { const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)}; 
      return 0.2126*f(rgb[0])+0.7152*f(rgb[1])+0.0722*f(rgb[2]); };
    const a=p(cor), b=p(fundo); if(!a||!b) return null;
    const l1=lum(a), l2=lum(b); const hi=Math.max(l1,l2), lo=Math.min(l1,l2);
    return Math.round(((hi+0.05)/(lo+0.05))*100)/100;
  };
  const fundoDe = e => { let n=e; while(n && n!==document.documentElement){ const s=getComputedStyle(n);
      const bg=s.backgroundColor; if(bg && !/rgba\\(0, 0, 0, 0\\)|transparent/.test(bg)){
        const m=bg.match(/[\\d.]+/g); if(!m || m.length<4 || Number(m[3])>0.5) return bg; }
      n=n.parentElement; } return getComputedStyle(document.body).backgroundColor || 'rgb(0,0,0)'; };

  const textos = all.filter(e=>e.children.length===0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize)>0)
    .map(e=>{ const b=e.getBoundingClientRect(), s=getComputedStyle(e);
      return { t:e.textContent.trim().slice(0,45), x:Math.round(b.x), y:Math.round(b.y), w:Math.round(b.width), h:Math.round(b.height),
               fs:parseFloat(s.fontSize), peso:s.fontWeight, col:s.color, fundo:fundoDe(e), cr:contraste(s.color, fundoDe(e)) }; });
  const botoes = [...document.querySelectorAll('button,[role=button],a,.hb-bt')].filter(vis)
    .map(e=>{ const b=e.getBoundingClientRect(); const s=getComputedStyle(e);
      return { t:(e.textContent||'').trim().slice(0,28), x:Math.round(b.x), y:Math.round(b.y), w:Math.round(b.width), h:Math.round(b.height), fs:parseFloat(s.fontSize) }; });
  const corte = all.filter(e=>{ const b=e.getBoundingClientRect(); return b.bottom>vh+1 || b.right>vw+1; })
    .map(e=>{ const b=e.getBoundingClientRect(); return { t:(e.id||e.className||e.tagName)+':'+(e.textContent||'').trim().slice(0,25), y:Math.round(b.y), h:Math.round(b.height), bottom:Math.round(b.bottom), right:Math.round(b.right) }; });
  const sobrepostos = [];
  const clic = botoes.map(b=>({...b}));
  for(let i=0;i<clic.length;i++) for(let j=i+1;j<clic.length;j++){
    const a=clic[i], c=clic[j];
    const ox=Math.min(a.x+a.w,c.x+c.w)-Math.max(a.x,c.x), oy=Math.min(a.y+a.h,c.y+c.h)-Math.max(a.y,c.y);
    if(ox>4 && oy>4) sobrepostos.push([a.t,c.t,ox,oy]);
  }
  return { telasOn: [...document.querySelectorAll('.hb-tela.on')].map(e=>e.dataset.tela),
    canvas: [...document.querySelectorAll('canvas')].filter(vis).map(c=>({w:c.width,h:c.height,cw:c.clientWidth,ch:c.clientHeight,id:c.id})),
    scroll:{w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight},
    nTexto:textos.length, textos, botoes, corte, sobrepostos };
}"""

TELAS = [("login", None), ("menu", None), ("dino", None), ("loja", None), ("pre", None), ("ranking", None), ("perfil", None)]

async def main():
    os.makedirs(OUT, exist_ok=True)
    rel = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": W, "height": H}, device_scale_factor=2)
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto(URL, wait_until="load", timeout=60000)
        await pg.wait_for_timeout(5000)

        for nome, _ in TELAS:
            try:
                await pg.evaluate(f"window.HUB && window.HUB.abre('{nome}')")
                await pg.wait_for_timeout(1200)
                await pg.screenshot(path=f"{OUT}/tela-{nome}.png")
                d = await pg.evaluate(MEDE)
                rel[nome] = d
                fora = [x for x in d["textos"] if x["cr"] is not None and x["cr"] < 4.5]
                botoes_peq = [x for x in d["botoes"] if x["w"] < 24 or x["h"] < 24]
                print(f"[{nome}] texto={d['nTexto']} botoes={len(d['botoes'])} corte={len(d['corte'])} "
                      f"sobreposto={len(d['sobrepostos'])} contraste<4.5={len(fora)} alvo<24px={len(botoes_peq)} "
                      f"menorFonte={min([t['fs'] for t in d['textos']] or [0])}")
                if d["corte"]: print("   CORTADO:", d["corte"][:4])
                if fora: print("   CONTRASTE:", [(x['t'], x['cr']) for x in fora[:5]])
            except Exception as e:
                print(f"[{nome}] ERRO {e}")
        json.dump(rel, open(f"{OUT}/telas.json","w"), ensure_ascii=False, indent=1)
        print("ERROS JS:", errs[:5])
        await b.close()

asyncio.run(main())

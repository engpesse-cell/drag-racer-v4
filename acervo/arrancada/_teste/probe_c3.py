import time, json
from playwright.sync_api import sync_playwright

URL="https://bancada.listerfy.com.br/"
o={}
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
    pg=b.new_page(viewport={"width":1280,"height":800})
    pg.goto(URL, wait_until="domcontentloaded"); pg.wait_for_timeout(1400)
    pg.click("text=ENTRAR", timeout=8000); pg.wait_for_timeout(900)
    pg.click("text=Garagem", timeout=8000); pg.wait_for_timeout(900)
    o["apos_garagem"] = pg.evaluate("""()=>{
      const vols=[...document.querySelectorAll('button')].filter(b=>/← VOLTAR/.test(b.textContent));
      return vols.map((b,i)=>({i, tela:(b.closest('.hb-tela')||{}).dataset?b.closest('.hb-tela').dataset.tela:'-',
        disp:getComputedStyle(b).display, rect:(r=>({x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}))(b.getBoundingClientRect())}));
    }""")
    o["tela_ativa"] = pg.evaluate("()=>{const t=[...document.querySelectorAll('#hub .hb-tela.on')];return t.map(e=>e.dataset.tela);}")
    pg.click("text=VER EM 3D", timeout=10000)
    for _ in range(40):
        if pg.evaluate("()=>!!window.__renderer"): break
        pg.wait_for_timeout(250)
    pg.wait_for_timeout(4000)
    o["loop"] = pg.evaluate("""()=>new Promise(res=>{let n=0;const t0=performance.now();let last=t0,maxgap=0;
      function f(){const t=performance.now();const g=t-last;last=t;if(g>maxgap)maxgap=g;n++;
        if(t-t0<5000) requestAnimationFrame(f); else res({frames:n,maxgap_ms:Math.round(maxgap),ms:Math.round(t-t0)});}
      requestAnimationFrame(f);})""")
    o["vols_pos3d"] = pg.evaluate("""()=>[...document.querySelectorAll('button')].filter(b=>/← VOLTAR/.test(b.textContent))
      .map((b,i)=>{const r=b.getBoundingClientRect();const cs=getComputedStyle(b);
        const top=(r.width?document.elementFromPoint(r.x+r.width/2,r.y+r.height/2):null);
        return {i,tela:(b.closest('.hb-tela')||{dataset:{}}).dataset.tela||'-',disp:cs.display,vis:cs.visibility,
          rect:{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width)},
          coberto_por: top? (top.id||top.className||top.tagName).toString().slice(0,40):null};})""")
    o["z"] = pg.evaluate("""()=>{const h=document.getElementById('hub'),c=document.getElementById('pista3d'),g=document.getElementById('garagem');
      return {hub:getComputedStyle(h).zIndex+'/'+getComputedStyle(h).display+'/'+getComputedStyle(h).pointerEvents,
              canvas:(c?getComputedStyle(c).zIndex+'/'+getComputedStyle(c).display:'-'),
              canvas_pai: c&&c.parentElement?c.parentElement.tagName:'-',
              garagem:getComputedStyle(g).zIndex+'/'+getComputedStyle(g).display};}""")
    # clique real no VOLTAR visivel, cronometrado por JS (sem actionability)
    o["clique_js"] = pg.evaluate("""()=>{const vs=[...document.querySelectorAll('.hb-tela.on .hb-voltar')];
      if(!vs.length) return 'sem voltar visivel';
      const b=vs[0]; const t0=performance.now(); b.click();
      return {ms:Math.round(performance.now()-t0), tela_agora:(()=>{const a=[...document.querySelectorAll('#hub .hb-tela.on')];return a.map(e=>e.dataset.tela);})()};}""")
    b.close()
print(json.dumps(o,ensure_ascii=False,indent=1))

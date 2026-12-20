import os, json
from playwright.sync_api import sync_playwright
URL = os.environ.get("PAG", "https://bancada.listerfy.com.br/")
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout=pg.wait_for_timeout
    pg.wait_for_timeout(6000)
    print(pg.evaluate("""() => {
      const out=[];
      document.querySelectorAll('input,button,textarea,select').forEach(e=>{
        out.push({tag:e.tagName, id:e.id, cls:e.className, ph:e.placeholder, txt:(e.innerText||'').slice(0,40), vis:!!(e.offsetWidth||e.offsetHeight)});
      });
      return JSON.stringify(out);
    }"""))
    b.close()

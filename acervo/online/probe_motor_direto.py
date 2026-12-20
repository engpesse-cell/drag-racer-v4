import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?c=corvette"

JS = """
() => new Promise((res) => {
  const msgs = [];
  const t0 = performance.now();
  let w;
  try { w = new Worker('/motor_worker.js'); } catch (e) { return res({erro: 'new Worker: ' + e.message}); }
  w.onerror = (e) => msgs.push('ONERROR ' + (e.message || '') + ' @' + Math.round(performance.now() - t0));
  w.onmessageerror = () => msgs.push('MSGERRO');
  w.onmessage = (e) => {
    const d = e.data || {};
    const s = JSON.stringify(d.kind ? d : {k: Object.keys(d).slice(0, 6)}).slice(0, 220);
    msgs.push(Math.round(performance.now() - t0) + 'ms ' + s);
    if (JSON.stringify(d).indexOf('pronto') >= 0 || d.ready) msgs.push('PRONTO!');
  };
  w.postMessage({ cmd: 'boot', mr: 'engines/atg-video-1/04_hayabusa.mr', node: 'hayabusa_i4', lim: 11000 });
  setTimeout(() => { try { w.postMessage({cmd: 'start'}); } catch (e) {} }, 2000);
  setTimeout(() => {
    const e = window.Som && window.Som.estado ? window.Som.estado() : null;
    res({ t: Math.round(performance.now() - t0), msgs: msgs.slice(0, 30), som: e ? {falha: e.falha, blocos: e.blocos} : null });
  }, 30000);
})
"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page()
        await pg.goto(URL, wait_until="load", timeout=60000)
        await pg.wait_for_timeout(1500)
        out = await pg.evaluate(JS)
        print(json.dumps(out, ensure_ascii=False, indent=1))
        await b.close()

asyncio.run(main())

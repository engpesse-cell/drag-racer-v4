import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=n2", wait_until="load")
        await pg.wait_for_timeout(2500)
        for url in ['/models/ferrari.glb','/models/ferrari-full.glb','/models/corvette-opt.glb']:
            try:
                d = await pg.evaluate("""async (u) => {
                  const T = window.THREE; const L = new T.GLTFLoader();
                  if (T.DRACOLoader) { const dd = new T.DRACOLoader(); dd.setDecoderPath('/models/draco/'); L.setDRACOLoader(dd); }
                  let g = null; try { g = await L.loadAsync(u); } catch(e) { return {erro:String(e)}; }
                  const out=[]; let n=0;
                  g.scene.traverse(o=>{ if(o.isMesh) n++; });
                  const nomes=[];
                  g.scene.traverse(o=>{ if(o.isMesh && o.name && !/^mesh_/i.test(o.name)) nomes.push(o.name); });
                  const bb = new T.Box3().setFromObject(g.scene); const s=new T.Vector3(); bb.getSize(s);
                  return {meshes:n, nomes:nomes.slice(0,40), tam:[+s.x.toFixed(2),+s.y.toFixed(2),+s.z.toFixed(2)]};
                }""", url)
            except Exception as e:
                d = {"erro": str(e)[:200]}
            print(url, json.dumps(d, ensure_ascii=False)[:900])
        await b.close()
asyncio.run(main())

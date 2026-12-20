import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?carro=ferrari&pista=rota66&auto=1"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 640, "height": 360})
        await pg.goto(URL, wait_until="domcontentloaded", timeout=120000)
        await pg.wait_for_function("window.__rodasGabPivo && window.__rodasGabPivo.feitas", timeout=240000)
        d = await pg.evaluate("""() => {
            const out = [];
            const alvo = (window.__pivosObj && window.__pivosObj[0]) ? window.__pivosObj[0] : null;
            // sobe até o grupo do carro
            let raiz = alvo; for (let i=0;i<6 && raiz && raiz.parent;i++) raiz = raiz.parent;
            if (!raiz) return {erro:'sem raiz'};
            raiz.traverse(o => {
                if (!o.isMesh || !o.material) return;
                const mm = Array.isArray(o.material) ? o.material[0] : o.material;
                const c = mm.color ? mm.color.getHex() : 0;
                const r = ((c>>16)&255)/255, g = ((c>>8)&255)/255, bl = (c&255)/255;
                const lum = 0.2126*r + 0.7152*g + 0.0722*bl;
                if (lum < 0.45) return;
                out.push({malha: o.name, mat: mm.name, lum: +lum.toFixed(2),
                          cor: '#' + c.toString(16).padStart(6,'0'),
                          visivel: o.visible, verts: o.geometry ? o.geometry.attributes.position.count : 0});
            });
            out.sort((a,b) => b.verts - a.verts);
            return {raiz: raiz.name || '(sem nome)', claros: out.slice(0,12), total: out.length};
        }""")
        print(json.dumps(d, ensure_ascii=False, indent=1))
        await b.close()

asyncio.run(main())

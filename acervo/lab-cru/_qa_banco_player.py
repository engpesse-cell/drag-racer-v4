import asyncio, base64, json
import numpy as np
from playwright.async_api import async_playwright

# Prova do player SEM placa de som: renderiza a cadeia do banco num OfflineAudioContext
# (determinístico) e mede a ordem dominante — tem que ser ordem INTEIRA do giro pedido.
JS = """
async (casos) => {
  const out = [];
  if (!window.BancoLab) return { erro: 'BancoLab não carregou' };
  const carga = await BancoLab.carrega('/_lab-inercia/banco/');
  for (const c of casos) {
    const off = new OfflineAudioContext(1, 48000, 48000);
    BancoLab.desliga();
    BancoLab.liga(off, null);
    BancoLab.tick(c.rpm, c.thr);
    // deixa o ganho assentar (setTargetAtTime com 20 ms) e re-renderiza
    const buf = await off.startRendering();
    const x = buf.getChannelData(0);
    let pico = 0, sq = 0;
    for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > pico) pico = a; sq += x[i]*x[i]; }
    out.push({ rpm: c.rpm, thr: c.thr, pico: +pico.toFixed(4),
               rms: +Math.sqrt(sq/x.length).toFixed(4),
               amostras: x.length, dados: Array.from(x.filter((_, i) => i % 4 === 0)).slice(0, 24000) });
  }
  return { carga: carga, casos: out, estado: BancoLab.estado() };
}
"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1280, "height": 800})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?som=banco&qa=player", wait_until="load")
        await pg.wait_for_timeout(4000)
        casos = [{"rpm": 900, "thr": 0.04}, {"rpm": 3000, "thr": 0.5}, {"rpm": 6000, "thr": 1.0}, {"rpm": 7800, "thr": 0.04}]
        r = await pg.evaluate(JS, casos)
        if r.get('erro'):
            print("ERRO:", r['erro']); await b.close(); return
        print("CARGA:", r['carga'])
        print("ESTADO:", r['estado'])
        for c in r['casos']:
            x = np.array(c['dados'], dtype=np.float32)
            if len(x) < 512 or c['pico'] < 1e-4:
                print("rpm %5d thr %.2f -> SILÊNCIO (pico %.5f)" % (c['rpm'], c['thr'], c['pico'])); continue
            X = np.abs(np.fft.rfft(x * np.hanning(len(x))))
            f = np.fft.rfftfreq(len(x), 4.0 / 48000)      # amostrado a cada 4 -> 12 kHz
            banda = (f > 25) & (f < 5000)
            picoHz = float(f[banda][np.argmax(X[banda])])
            ordem = picoHz / (c['rpm'] / 60.0)
            print("rpm %5d thr %.2f -> pico %6.1f Hz = ordem %5.2f | rms %.4f | %s"
                  % (c['rpm'], c['thr'], picoHz, ordem, c['rms'],
                     "OK (ordem inteira)" if abs(ordem - round(ordem)) < 0.25 else "FORA DA ORDEM"))
        print("ERROS:", errs)
        await b.close()
asyncio.run(main())

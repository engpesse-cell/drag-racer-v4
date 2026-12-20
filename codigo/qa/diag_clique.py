#!/usr/bin/env python3
"""diag_clique.py — por que o hub não é clicável depois do boot do 3D?"""
import json
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/"

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width": 1280, "height": 800})
    pg.on("pageerror", lambda e: print("PAGEERROR", str(e)[:200]))
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(1500)
    pg.click("#hub [data-tela='login'] .hb-bt")
    pg.wait_for_timeout(700)
    pg.click("#hub [data-tela='menu'] .hb-bt:has-text('Garagem')")
    pg.wait_for_timeout(700)

    print("== ANTES do 3D")
    print(pg.evaluate("""() => {
      const bt = document.querySelector('#hub .hb-tela.on .hb-voltar');
      const r = bt.getBoundingClientRect();
      const x = r.x + r.width/2, y = r.y + r.height/2;
      const pilha = document.elementsFromPoint(x, y).slice(0,4).map(e => e.tagName + '#' + e.id + '.' + (e.className||'').toString().slice(0,40));
      return {box:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)], pilha};
    }"""))

    pg.click("#hub [data-tela='garagem'] .hb-card .hb-bt-mini", timeout=10000)
    for _ in range(60):
        if pg.evaluate("() => !!window.__renderer"):
            break
        pg.wait_for_timeout(250)
    pg.wait_for_timeout(3000)

    print("== DEPOIS do 3D")
    print(json.dumps(pg.evaluate("""() => {
      const out = {};
      const bt = document.querySelector('#hub .hb-tela.on .hb-voltar');
      const r = bt.getBoundingClientRect();
      const x = r.x + r.width/2, y = r.y + r.height/2;
      out.botao = {box:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)],
                   pe: getComputedStyle(bt).pointerEvents, vis: getComputedStyle(bt).visibility,
                   disp: getComputedStyle(bt).display};
      out.pilha = document.elementsFromPoint(x, y).slice(0,5).map(e => e.tagName + '#' + e.id + '.' + (e.className||'').toString().slice(0,50));
      out.camadas = ['hub','pista3d','carregando','hud'].map(id => {
        const e = document.getElementById(id);
        if (!e) return id + ': ausente';
        const s = getComputedStyle(e);
        return {id, disp:s.display, vis:s.visibility, opac:s.opacity, pe:s.pointerEvents,
                z:s.zIndex, cls:(e.className||'').toString().slice(0,60),
                rect:[Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)]};
      });
      out.hubOn = document.getElementById('hub').classList.contains('on');
      return out;
    }"""), ensure_ascii=False, indent=1))

    print("== tentativa de clique por JS (bt.click())")
    print(pg.evaluate("""() => {
      const antes = HUB.atual();
      document.querySelector('#hub .hb-tela.on .hb-voltar').click();
      return {antes, depois: HUB.atual()};
    }"""))

    print("== clique por coordenada (page.mouse)")
    pg2 = pg
    box = pg2.evaluate("""() => { const b=document.querySelector('#hub .hb-tela.on .hb-voltar').getBoundingClientRect(); return [b.x+b.width/2, b.y+b.height/2]; }""")
    if box:
        antes = pg.evaluate("() => HUB.atual()")
        pg.mouse.click(box[0], box[1])
        pg.wait_for_timeout(400)
        print({"antes": antes, "depois": pg.evaluate("() => HUB.atual()"), "xy": box})

    print("== tela loja: quantos botões e a ação")
    print(pg.evaluate("""() => {
      HUB.abre('loja');
      const t = document.querySelector('#hub [data-tela="loja"]');
      const bts = [...t.querySelectorAll('.hb-bt')];
      return {n: bts.length, textos: bts.map(b => b.innerText.replace(/\\s+/g,' ').slice(0,30)),
              temAcao: bts.map(b => typeof b.__acao)};
    }"""))

    print("== palco direto por API (sem depender do clique)")
    print(pg.evaluate("""() => { const j = window.__jogo; const id = (j.sistemas().carro) || 'corvette_z06';
      let ok = null; try { ok = j.exposicao(id); } catch(e) { ok = 'erro:'+e.message; }
      return {id, ok}; }"""))
    for i in range(12):
        pg.wait_for_timeout(500)
        st = pg.evaluate("() => ({e: window.__jogo.estado().estado, expo: window.__jogo.expo(), e3: window.__expo3d || null})")
        print(i, json.dumps(st, ensure_ascii=False)[:220])
        if st.get("e3"):
            break
    pg.screenshot(path="/tmp/regente_expo2.png")
    b.close()

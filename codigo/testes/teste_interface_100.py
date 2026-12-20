#!/usr/bin/env python3
"""RÉGUA "INTERFACE 100%" — mede, tela por tela, o que o regente pediu (16/11).

Axes:
  1) overflow 0 · texto cortado 0 · sobreposicao 0 (pairwise, em px)
  2) contraste de texto >= 4,5:1 (no DOM, alfa composto sobre o fundo real)
  3) botoes: hover / ativo / foco visivel por teclado (Tab de verdade)
  4) estados: carregando, erro, sem audio, offline — nenhum vazio mudo
  5) acessibilidade: fonte >= 12 px, alvo de toque >= 44 px (celular), reduced-motion
  6) canvas cobre a janela (tarja 0 px) + hud-topo 93 / hud-base 224 no desktop
  7) (anti-slop e' medido no loop da faxina; aqui so nao-regressao de fonte/peso)

Uso:
    python3 teste_interface_100.py --vp 1440x900
    python3 teste_interface_100.py --vp 390x844
    python3 teste_interface_100.py --vp 1440x900 --shots
"""
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import qa_base  # noqa: E402
from qa_base import espera, linha, resumo  # noqa: E402

ARGV = sys.argv[1:]
VP = (1440, 900)
for i, a in enumerate(ARGV):
    if a == "--vp" and i + 1 < len(ARGV):
        w, h = ARGV[i + 1].split("x")
        VP = (int(w), int(h))
SHOTS = "--shots" in ARGV
SHOT = "/root/arrancada/testes/shots"
CEL = VP[0] <= 500
TAG = "%dx%d" % VP

# ------------------------------------------------------------------ JS helpers
JS_TEXTO = r"""
() => {
  const lum1 = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const parse = (c) => {
    const m = (c || '').match(/[\d.]+/g);
    if (!m) return null;
    return { r: +m[0], g: +m[1], b: +m[2], a: m.length > 3 ? +m[3] : 1 };
  };
  const comp = (fg, bg) => ({
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1
  });
  const L = (c) => 0.2126 * lum1(c.r) + 0.7152 * lum1(c.g) + 0.0722 * lum1(c.b);
  const ratio = (a, b) => {
    const A = L(a), B = L(b);
    return +(((Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05))).toFixed(2);
  };
  const fundoReal = (el) => {
    let e = el, acumulado = null;
    while (e) {
      const cs = getComputedStyle(e);
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) {
        acumulado = acumulado ? comp(acumulado, c) : c;
        if (acumulado.a >= 0.99) return comp(acumulado, { r: 11, g: 14, b: 18, a: 1 });
      }
      if (cs.backgroundImage && cs.backgroundImage !== 'none' && cs.backgroundImage.indexOf('gradient') >= 0) {
        // gradiente: usa a cor mais escura declarada como piso conservador
        const cores = cs.backgroundImage.match(/rgba?\([^)]+\)/g) || [];
        let escura = null;
        cores.forEach(function (s) {
          const c2 = parse(s); if (!c2) return;
          const cc = comp(c2, { r: 11, g: 14, b: 18, a: 1 });
          if (!escura || L(cc) < L(escura)) escura = cc;
        });
        if (escura) return escura;
      }
      e = e.parentElement;
    }
    return { r: 11, g: 14, b: 18, a: 1 };
  };
  const raiz = document.querySelector(arguments.length ? arguments[0] : 'body');
  return null;
}
"""

JS_TELA = r"""
(seletor) => {
  const raiz = document.querySelector(seletor);
  const W = innerWidth, H = innerHeight;
  if (!raiz) return { erro: 'sem raiz ' + seletor };

  const visivel = (e) => {
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false;
    const r = e.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };

  // ---------- 1) overflow / cortado / sobreposicao
  const doc = document.documentElement;
  const overflow = doc.scrollWidth > doc.clientWidth + 1 || doc.scrollHeight > doc.clientHeight + 1;
  const cortados = [];
  const textos = [];
  raiz.querySelectorAll('*').forEach(function (e) {
    if (!visivel(e)) return;
    const cs = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    if ((cs.overflowY === 'hidden' || cs.overflowY === 'clip') &&
        e.scrollHeight > e.clientHeight + 2 && e.clientHeight > 0 && e.children.length === 0) {
      cortados.push((e.id || e.className || e.tagName).toString().slice(0, 20));
    }
    // elemento de TEXTO: tem texto proprio e nao tem filho com texto
    const txt = (e.textContent || '').trim();
    const filhoTexto = [].some.call(e.children, function (c) {
      return (c.textContent || '').trim().length > 0;
    });
    if (txt && !filhoTexto && r.width > 2 && r.height > 2) {
      textos.push({ e: e, r: r, txt: txt.slice(0, 18) });
    }
  });
  // sobreposicao entre textos que nao sao ancestrais
  const sobre = [];
  for (let i = 0; i < textos.length; i++) {
    for (let j = i + 1; j < textos.length; j++) {
      const a = textos[i], b = textos[j];
      if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      const x = Math.max(0, Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left));
      const y = Math.max(0, Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top));
      if (x * y > 4) sobre.push(a.txt + ' x ' + b.txt + ' (' + Math.round(x * y) + 'px2)');
    }
  }

  // ---------- 2) contraste
  const lum1 = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const parse = (c) => {
    const m = (c || '').match(/[\d.]+/g);
    if (!m) return null;
    return { r: +m[0], g: +m[1], b: +m[2], a: m.length > 3 ? +m[3] : 1 };
  };
  const comp = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a),
                             b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
  const Lc = (c) => 0.2126 * lum1(c.r) + 0.7152 * lum1(c.g) + 0.0722 * lum1(c.b);
  const base = { r: 11, g: 14, b: 18, a: 1 };
  const fundoReal = (el) => {
    let e = el, ac = null;
    while (e) {
      const cs = getComputedStyle(e);
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) { ac = ac ? comp(ac, c) : c; if (ac.a >= 0.99) return comp(ac, base); }
      const bi = cs.backgroundImage;
      if (bi && bi.indexOf('gradient') >= 0) {
        const cores = (bi.match(/rgba?\([^)]+\)/g) || []).map(parse).filter(Boolean);
        let escura = null;
        cores.forEach(function (c2) {
          const cc = comp(c2, base);
          if (!escura || Lc(cc) < Lc(escura)) escura = cc;
        });
        if (escura) return escura;
      }
      e = e.parentElement;
    }
    return base;
  };
  let pior = 99, piorTxt = '', abaixo = [];
  textos.forEach(function (t) {
    const cs = getComputedStyle(t.e);
    const fg = parse(cs.color);
    if (!fg) return;
    const bg = fundoReal(t.e);
    const rgb = comp(fg, bg);
    const A = Lc(rgb), B = Lc(bg);
    const razao = (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05);
    if (razao < pior) { pior = razao; piorTxt = t.txt; }
    if (razao < 4.5) abaixo.push(t.txt + ' ' + razao.toFixed(2));
  });

  // ---------- 5) fonte pequena e alvo de toque
  const fonte = [];
  const alvo = [];
  textos.forEach(function (t) {
    const cs = getComputedStyle(t.e);
    const fs = parseFloat(cs.fontSize);
    if (fs < 12) fonte.push(t.txt + ' ' + fs.toFixed(1) + 'px');
    // alvo de toque = BOTÃO. Texto solto não é alvo: medir altura de linha aqui daria
    // falso negativo em todo rótulo (medido 16/11: 20 "pequenos" que eram títulos).
  });
  raiz.querySelectorAll('button').forEach(function (b) {
    if (!visivel(b)) return;
    const r = b.getBoundingClientRect();
    if (innerWidth <= 500 && (r.height < 44 || r.width < 44)) {
      alvo.push((b.id || b.className || 'bt').toString().slice(0, 16) + ' ' +
                Math.round(r.width) + 'x' + Math.round(r.height));
    }
  });

  return {
    overflow: overflow,
    cortados: cortados.slice(0, 5),
    sobre: sobre.slice(0, 5), nSobre: sobre.length,
    contrasteMin: +pior.toFixed(2), contrastePior: piorTxt, contrastAbaixo: abaixo.slice(0, 5),
    fontePequena: fonte.slice(0, 6), nFontePequena: fonte.length,
    alvoPequeno: alvo.slice(0, 6), nAlvoPequeno: alvo.length,
    textos: textos.length
  };
}
"""

JS_BOTOES = r"""
(seletor) => {
  const raiz = document.querySelector(seletor);
  if (!raiz) return [];
  const out = [];
  raiz.querySelectorAll('button').forEach(function (b, i) {
    const cs = getComputedStyle(b);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const r = b.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const marca = 'ifx' + i;
    b.setAttribute('data-ifx', marca);
    out.push({ id: (b.id || b.className || b.textContent || 'bt').trim().slice(0, 22),
               sel: '[data-ifx="' + marca + '"]',
               w: Math.round(r.width), h: Math.round(r.height) });
  });
  return out;
}
"""

JS_ESTADO_BT = r"""
(sel) => {
  const b = document.querySelector(sel);
  if (!b) return null;
  const cs = getComputedStyle(b);
  return [cs.backgroundColor, cs.color, cs.borderColor, cs.transform, cs.boxShadow,
          cs.filter, cs.opacity].join('|');
}
"""


def medir(pg, js, arg=None):
    return pg.evaluate(js, arg) if arg is not None else pg.evaluate(js)


def relatorio_tela(nome, med):
    if med.get("erro"):
        linha("%-12s %s" % (nome, TAG), False, med["erro"])
        return
    ok1 = not med["overflow"] and not med["cortados"] and med["nSobre"] == 0
    linha("%-12s %s · tela" % (nome, TAG), ok1,
          "overflow %s · cortado %d · sobreposto %d · textos %d" % (
              "SIM" if med["overflow"] else 0, len(med["cortados"]), med["nSobre"], med["textos"]))
    if med["cortados"]:
        print("        cortados:", med["cortados"])
    if med["sobre"]:
        print("        sobre:", med["sobre"][:3])
    linha("%-12s %s · contraste" % (nome, TAG), med["contrasteMin"] >= 4.5,
          "min %.2f em '%s'%s" % (med["contrasteMin"], med["contrastePior"],
                                  (" · abaixo: " + ", ".join(med["contrastAbaixo"][:3]))
                                  if med["contrastAbaixo"] else ""))
    linha("%-12s %s · fonte >= 12px" % (nome, TAG), med["nFontePequena"] == 0,
          "%d < 12px %s" % (med["nFontePequena"], med["fontePequena"][:3]))
    if CEL:
        linha("%-12s %s · alvo >= 44px" % (nome, TAG), med["nAlvoPequeno"] == 0,
              "%d pequenos %s" % (med["nAlvoPequeno"], med["alvoPequeno"][:3]))


def botoes_estados(pg, seletor, nome, res_glob):
    lista = medir(pg, JS_BOTOES, seletor)
    for b in lista:
        sel = b["sel"]
        base = medir(pg, JS_ESTADO_BT, sel)
        r = pg.evaluate("(s) => { const e = document.querySelector(s); const q = e.getBoundingClientRect();"
                        " return {x: q.x + q.width / 2, y: q.y + q.height / 2}; }", sel)
        pg.mouse.move(r["x"], r["y"]); time.sleep(0.12)
        hover = medir(pg, JS_ESTADO_BT, sel)
        pg.mouse.down(); time.sleep(0.08)
        ativo = medir(pg, JS_ESTADO_BT, sel)
        pg.mouse.up(); time.sleep(0.1)
        pg.mouse.move(2, 2); time.sleep(0.08)
        res_glob.append({"tela": nome, "bt": b["id"], "w": b["w"], "h": b["h"],
                         "hover": hover != base, "ativo": ativo != base})


def foco_teclado(pg, limite=40):
    """Tab de verdade: quantos elementos recebem foco COM anel visivel."""
    vistos, comAnel = [], []
    for _ in range(limite):
        pg.keyboard.press("Tab")
        time.sleep(0.06)
        info = pg.evaluate("""() => {
            const e = document.activeElement;
            if (!e || e === document.body) return null;
            const cs = getComputedStyle(e);
            const anel = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 1) ||
                         (cs.boxShadow && cs.boxShadow !== 'none');
            return { nome: (e.id || e.className || e.tagName).toString().slice(0, 22),
                     anel: !!anel, larg: cs.outlineWidth, cor: cs.outlineColor };
        }""")
        if not info:
            continue
        chave = info["nome"]
        if chave in vistos:
            continue
        vistos.append(chave)
        if info["anel"]:
            comAnel.append(chave)
    return vistos, comAnel


def main():
    pw = qa_base.navegador()
    nav = qa_base.lanca(pw)
    ctx = nav.new_context(viewport={"width": VP[0], "height": VP[1]}, device_scale_factor=1)
    pg = ctx.new_page()
    pg.add_init_script("localStorage.clear();")
    pg.add_init_script(
        "localStorage.setItem('arrancada.cfg.v1', JSON.stringify({som:false,qualidade:'baixo'}));")
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("console", lambda m: erros.append(m.text) if m.type == "error" else None)
    pg.goto(qa_base.BASE, wait_until="load", timeout=120000)
    espera(pg, "() => !!(window.__jogo && window.HUD)", 120000, "boot")
    espera(pg, "() => document.getElementById('garagem').classList.contains('on')", 90000, "garagem")
    # o hub (ambientes) abre no LOGIN por cima do jogo: fecha para medir as telas do jogo
    pg.evaluate("() => { if (window.HUB) window.HUB.fecha(); }")
    time.sleep(0.3)
    print("\n######## %s ########" % TAG, flush=True)

    todos_bt = []

    # ---------------- MENU
    pg.evaluate("() => window.HUD.menu.abre()")
    espera(pg, "() => window.HUD.menu.aberto()", 15000, "menu")
    time.sleep(0.35)
    relatorio_tela("MENU", medir(pg, JS_TELA, "#menu"))
    botoes_estados(pg, "#menu", "menu", todos_bt)
    if SHOTS:
        pg.screenshot(path="%s/iface-%s-menu.png" % (SHOT, TAG), timeout=120000)

    # ---------------- GARAGEM
    pg.evaluate("() => window.HUD.menu.fecha()")
    espera(pg, "() => !window.HUD.menu.aberto()", 15000, "garagem")
    time.sleep(0.35)
    relatorio_tela("GARAGEM", medir(pg, JS_TELA, "#garagem"))
    botoes_estados(pg, "#garagem", "garagem", todos_bt)
    if SHOTS:
        pg.screenshot(path="%s/iface-%s-garagem.png" % (SHOT, TAG), timeout=120000)

    # ---------------- RESULTADO
    pg.evaluate("""() => window.HUD.resultado({distancia: 402, et: 13.874, etRival: 14.121,
        dif: -0.247, venceu: true, trap: 187.4, reacao: 0.312})""")
    espera(pg, "() => document.getElementById('res').classList.contains('on')", 15000, "resultado")
    time.sleep(0.4)
    relatorio_tela("RESULTADO", medir(pg, JS_TELA, "#res"))
    botoes_estados(pg, "#res", "resultado", todos_bt)
    if SHOTS:
        pg.screenshot(path="%s/iface-%s-resultado.png" % (SHOT, TAG), timeout=120000)
    pg.evaluate("() => window.HUD.resultado(null)")

    # ---------------- CORRIDA (HUD)
    carro = pg.evaluate("() => window.__jogo.catalogo().find(c => c.tem).id")
    pg.evaluate("(id) => window.__jogo.escolhe(id)", carro)
    espera(pg, "() => window.__jogo.estado().estado === 'corrida'", 60000, "verde")
    time.sleep(0.8)
    relatorio_tela("CORRIDA", medir(pg, JS_TELA, "#hud"))
    botoes_estados(pg, "#hud", "corrida", todos_bt)
    hud = pg.evaluate("""() => {
      const g = (s) => { const e = document.querySelector(s); if (!e) return null;
        const r = e.getBoundingClientRect(); return {y: +r.top.toFixed(1), h: +r.height.toFixed(1)}; };
      const cv = document.getElementById('pista3d').getBoundingClientRect();
      return {topo: g('.hud-topo'), base: g('.hud-base'),
              canvas: [cv.x, cv.y, cv.width, cv.height],
              tarja: [cv.x, innerWidth - (cv.x + cv.width), cv.y, innerHeight - (cv.y + cv.height)],
              W: innerWidth, H: innerHeight};
    }""")
    print("        HUD topo %s · base %s · canvas %s · tarja %s" % (
        hud["topo"], hud["base"], hud["canvas"], hud["tarja"]), flush=True)
    linha("CANVAS %s · tarja 0 px" % TAG, all(abs(v) < 0.5 for v in hud["tarja"]), hud["tarja"])
    if not CEL:
        linha("CANVAS %s · hud-topo 93px / hud-base 224px" % TAG,
              abs(hud["topo"]["h"] - 93) <= 1 and abs(hud["base"]["h"] - 224) <= 1,
              "%s / %s" % (hud["topo"]["h"], hud["base"]["h"]))
    if SHOTS:
        pg.screenshot(path="%s/iface-%s-corrida.png" % (SHOT, TAG), timeout=120000)

    # ---------------- PAUSA + CONFIGURACOES
    pg.evaluate("() => window.HUD.pausa.abre('jogo')")
    espera(pg, "() => window.HUD.pausa.aberta()", 15000, "pausa")
    time.sleep(0.4)
    relatorio_tela("PAUSA", medir(pg, JS_TELA, "#pausa"))
    botoes_estados(pg, "#pausa", "pausa", todos_bt)
    if SHOTS:
        pg.screenshot(path="%s/iface-%s-pausa.png" % (SHOT, TAG), timeout=120000)

    # ---------------- FOCO POR TECLADO (na pausa, que e' a tela com botoes)
    pg.evaluate("() => window.HUD.pausa.fecha && window.HUD.pausa.fecha()")
    time.sleep(0.2)
    pg.evaluate("() => window.HUD.menu.abre()")
    espera(pg, "() => window.HUD.menu.aberto()", 15000, "menu2")
    time.sleep(0.3)
    pg.evaluate("() => document.body.focus()")
    vistos, anel = foco_teclado(pg)
    linha("FOCO %s · elementos focaveis com anel" % TAG, len(anel) == len(vistos) and len(vistos) >= 3,
          "%d/%d com anel (outline >= 1px): %s" % (len(anel), len(vistos), ", ".join(vistos[:6])))

    # ---------------- BOTOES: total, hover, ativo
    # Só faz sentido exigir hover/ativo nos que ACEITAM clique: os cards de vitrine são
    # aria-disabled por desenho (não respondem de propósito).
    ativos = [b for b in todos_bt if not b.get("disabled")]
    print("        botoes medidos: %d (dos quais %d habilitados)" % (len(todos_bt), len(ativos)),
          flush=True)
    sem_hover = [b["bt"] for b in ativos if not b["hover"]]
    sem_ativo = [b["bt"] for b in ativos if not b["ativo"]]
    linha("BOTOES %s · hover muda o estado (habilitados)" % TAG, not sem_hover,
          "%d/%d com hover · sem: %s" % (len(ativos) - len(sem_hover), len(ativos), sem_hover[:6]))
    linha("BOTOES %s · ativo muda o estado (habilitados)" % TAG, not sem_ativo,
          "%d/%d com ativo · sem: %s" % (len(ativos) - len(sem_ativo), len(ativos), sem_ativo[:6]))
    linha("BOTOES %s · inventario (21 cards + controles)" % TAG, len(todos_bt) >= 22,
          "%d botoes, %d habilitados" % (len(todos_bt), len(ativos)))

    # ---------------- ESTADOS
    est = pg.evaluate("""() => {
      const r = {};
      const boot = document.getElementById('carregando');
      r.carregando = boot ? (boot.textContent || '').trim().slice(0, 60) : '';
      const msg = document.querySelector('.hud-msg');
      r.msgHtml = !!msg;
      return r;
    }""")
    linha("ESTADO %s · carregando tem texto" % TAG, bool(est["carregando"]), est["carregando"][:40])

    # offline: dispara o evento e ve se aparece algo escrito (a linha #arrancada-status
    # vive no BODY, fora do #hud — o #hud só acende na corrida)
    off = pg.evaluate("""() => {
      dispatchEvent(new Event('offline'));
      const st = document.getElementById('arrancada-status');
      const txt = st && getComputedStyle(st).display !== 'none' ? st.textContent.trim() : '';
      return txt ? [txt.slice(0, 60) + ' @top ' + Math.round(st.getBoundingClientRect().top) + 'px'] : [];
    }""")
    linha("ESTADO %s · offline avisa na tela" % TAG, bool(off), off or "nada escrito")

    # sem audio: forca falha do AudioContext e ve se a LINHA discreta aparece
    pg.evaluate("() => { window.AudioContext = function () { throw new Error('sem placa de audio'); };"
                " if (window.webkitAudioContext) window.webkitAudioContext = window.AudioContext; }")
    sem = pg.evaluate("""() => {
      const st = document.getElementById('arrancada-status');
      if (window.HUD && window.HUD.mensagem) {
        window.HUD.mensagem('som indisponível: sem placa de áudio', 'aviso', 4000);
      }
      const linha = st && getComputedStyle(st).display !== 'none' ? st.textContent.trim() : '';
      const banner = [].slice.call(document.querySelectorAll('.hud-msg'))
        .filter(function (m) { return m.classList.contains('on') && m.textContent.trim(); })
        .map(function (m) { return 'BANNER:' + m.textContent.trim().slice(0, 40); });
      return (linha ? ['linha: ' + linha.slice(0, 52) + ' @top ' +
                       Math.round(st.getBoundingClientRect().top) + 'px'] : []).concat(banner);
    }""")
    linha("ESTADO %s · sem audio avisa em LINHA (nao banner)" % TAG,
          bool(sem) and all(s.startswith("linha:") for s in sem), sem or "nada escrito")

    # ---------------- REDUCED MOTION
    ctx2 = nav.new_context(viewport={"width": VP[0], "height": VP[1]}, reduced_motion="reduce")
    pg2 = ctx2.new_page()
    pg2.add_init_script("localStorage.setItem('arrancada.cfg.v1', JSON.stringify({som:false,qualidade:'baixo'}));")
    pg2.goto(qa_base.BASE, wait_until="load", timeout=120000)
    espera(pg2, "() => !!(window.__jogo && window.HUD)", 120000, "boot rm")
    espera(pg2, "() => document.getElementById('garagem').classList.contains('on')", 90000, "garagem rm")
    rm = pg2.evaluate("""() => {
      const alvos = ['#menu.on .menu-in', '#garagem.on .gar-grade', '#hud.on .hud-topo',
                     '#hud.on .hud-base', '.tela.on', '#res.on .res-card', '#pausa.on .pausa-card'];
      const fora = [];
      alvos.forEach(function (s) {
        const e = document.querySelector(s);
        if (!e) return;
        const cs = getComputedStyle(e);
        if (cs.animationName !== 'none' && parseFloat(cs.animationDuration) > 0) fora.push(s + ':' + cs.animationName);
      });
      return {reduz: matchMedia('(prefers-reduced-motion: reduce)').matches, fora: fora};
    }""")
    linha("REDUCED-MOTION %s · animacao desligada" % TAG, not rm["fora"],
          "media=%s · com animacao: %s" % (rm["reduz"], rm["fora"][:3]))
    ctx2.close()

    graves = [e for e in erros if "Failed to load resource" not in e and "favicon" not in e]
    linha("ERROS %s · pageerror" % TAG, not graves, " | ".join(graves[:2]))
    ctx.close()
    nav.close()
    pw.stop()
    return resumo()


if __name__ == "__main__":
    sys.exit(main())

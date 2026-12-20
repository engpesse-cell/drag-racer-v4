P = "/var/www/bancada/moto.js"
s = open(P, encoding="utf-8").read()
a = "      roll: S.lean * 0.92 + (queda ? 18 : 0)"
assert s.count(a) == 1, s.count(a)
# BUG DO PARAFUSO: S.lean esta em GRAUS e rotateZ espera RADIANOS.
# 4 graus viravam 4 rad = 229 graus: a tela girava no proprio eixo.
s = s.replace(a, "      roll: (S.lean * 0.92 + (queda ? 18 : 0)) * rad   // graus -> radianos (uma vez so)", 1)
open(P, "w", encoding="utf-8").write(s)
print("roll ok")

F = "/var/www/bancada/som.js"
f = open(F, encoding="utf-8").read()
b = """  async function ligaAudio() {
    if (!pronto) {"""
assert f.count(b) == 1
novo = """  async function ligaAudio() {
    // SAFARI: o AudioContext tem de nascer e ser retomado DENTRO do gesto, antes
    // de qualquer await. Depois de um await o Safari considera que o gesto acabou
    // e o contexto fica suspended para sempre (era o "sem som" no Mac).
    try {
      var AC0 = window.AudioContext || window.webkitAudioContext;
      if (!ctx && AC0) {
        try { ctx = new AC0({ latencyHint: 'interactive', sampleRate: 48000 }); }
        catch (eSR) {
          try { ctx = new AC0(); }                       // Safari recusa sampleRate no construtor
          catch (eSR2) { falha = 'ctx: ' + (eSR2 && eSR2.message || eSR2); }
        }
        if (ctx) window.__ctxAudio = ctx;
      } else if (!ctx && window.__ctxAudio) { ctx = window.__ctxAudio; }
      if (ctx && ctx.state === 'suspended') {
        var pr = ctx.resume();
        if (pr && pr.catch) pr.catch(function () {});
      }
    } catch (eG) { falha = 'gesto: ' + (eG && eG.message || eG); }

    if (!pronto) {"""
f = f.replace(b, novo, 1)

c = """    if (ctx.state === 'suspended') await ctx.resume();
    rodando = true;"""
assert f.count(c) == 1
f = f.replace(c, """    if (ctx.state === 'suspended') {
      try { await ctx.resume(); } catch (eR) { falha = 'resume: ' + (eR && eR.message || eR); }
    }
    if (ctx.state !== 'running') falha = falha || ('ctx ' + ctx.state);
    rodando = true;""", 1)
open(F, "w", encoding="utf-8").write(f)
print("safari ok")

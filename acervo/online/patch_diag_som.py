import re
P = "/var/www/bancada/som.js"
s = open(P, encoding="utf-8").read()

# 1) rastreador de passos
if "function D(" not in s:
    a = "  var stats = { nivel: 0, canto: 0, torcida: 0, perdidos: 0, queued: 0 };"
    assert s.count(a) == 1
    s = s.replace(a, a + "\n  var diag = [];   // trilha de boot/ligacao: responde \"onde parou\" sem adivinhar\n  function D(m) { try { diag.push(Math.round(performance.now()) + ' ' + m); if (diag.length > 40) diag.shift(); } catch (e) {} }")

# 2) marcos
subs = [
 ('      } else if (d.type === \'ready\') {\n        pronto = true;',
  '      } else if (d.type === \'ready\') {\n        D(\'ready \' + ((d.info && d.info.nome) || \'\'));\n        pronto = true;'),
 ('      } else if (d.type === \'erro\') {\n        marcaFalha(\'som:worker\'',
  '      } else if (d.type === \'erro\') {\n        D(\'erro worker: \' + (d.erro || \'\'));\n        marcaFalha(\'som:worker\''),
 ("  function carrega(mr, node_, lim) {\n    pronto = false; fila = 0;",
  "  function carrega(mr, node_, lim) {\n    D('carrega ' + mr);\n    pronto = false; fila = 0;"),
 ("      var chegou = await esperaPronto(12000);      // boot em curso não é falha\n      if (!chegou) { falha = falha || 'motor não ficou pronto em 12s'; return false; }",
  "      var chegou = await esperaPronto(12000);      // boot em curso nao e falha\n      D('espera 12s -> ' + chegou);\n      if (!chegou) { D('SEM PRONTO'); return false; }   // sem falha pegajosa: a rede de seguranca religa"),
 ("        node.port.postMessage({ type: 'modo', modo: motor.modo });",
  "        D('worklet ok ' + motor.pela);\n        node.port.postMessage({ type: 'modo', modo: motor.modo });"),
 ("    rodando = true;\n    if (w) w.postMessage({ cmd: 'start' });",
  "    rodando = true;\n    D('rodando ctx=' + ctx.state);\n    if (w) w.postMessage({ cmd: 'start' });"),
]
for a, b in subs:
    assert s.count(a) == 1, ("ANCORA", a[:50], s.count(a))
    s = s.replace(a, b)

# 3) expor diag no estado()
m = re.search(r"  function estado\(\) \{", s)
if not m:
    m = re.search(r"estado: function \(\) \{", s)
assert m, "sem estado()"
i = s.index("nivel: stats.nivel || 0", m.start())
j = s.index(",", i)
s = s[:j+1] + " diag: diag.join(' | ')," + s[j+1:]

open(P, "w", encoding="utf-8").write(s)
print("som.js diag ok")

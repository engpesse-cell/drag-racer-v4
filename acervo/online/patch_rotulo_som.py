P = "/var/www/bancada/moto-v4.js"
s = open(P, encoding="utf-8").read()

a = "    tocaSom(dt);\n    tentaSom();"
assert s.count(a) == 1, s.count(a)
novo = a + """
    // ESTADO DO SOM AO VIVO: o rotulo antigo ficava congelado ('sem Som') mesmo com o
    // motor tocando. Aqui o HUD diz o que o audio esta fazendo de fato: rms medido no
    // analisador do mestre. Se estiver 0.00 com o motor rodando, o problema e' no aparelho.
    if (window.Som && window.Som.estado) {
      try {
        var es = window.Som.estado();
        if (es.rodando) {
          var rr = window.Som.rms ? window.Som.rms() : 0;
          S.som.estado = 'ok ' + (es.pela || '') + ' rms ' + (rr || 0).toFixed(3);
        } else if (es.pronto) { S.som.estado = 'motor pronto, ligando audio'; }
        else if (es.falha) { S.som.estado = 'falhou: ' + es.falha; }
        else { S.som.estado = 'subindo motor'; }
      } catch (eS) {}
    }"""
s = s.replace(a, novo)
open(P, "w", encoding="utf-8").write(s)
print("rotulo som ok")

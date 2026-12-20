import re
P = "/var/www/bancada/moto-v4.js"
s = open(P, encoding="utf-8").read()

i = s.find("    // ---------------------------------------------------------- UI GAMER")
j = s.find("    // SENSACAO DE VELOCIDADE: desfoque nas bordas")
assert i > 0 and j > i, (i, j)
bloco = s[i:j]
s = s[:i] + s[j:]

# dedent 2 espacos
linhas = [l[2:] if l.startswith("  ") else l for l in bloco.split("\n")]
bloco = "\n".join(linhas)

# ancora em escopo de modulo: antes de "  function tecla(e, down) {"
anc = "  function tecla(e, down) {"
assert s.count(anc) == 1
s = s.replace(anc, bloco + anc, 1)
open(P, "w", encoding="utf-8").write(s)
print("movido: %d chars" % len(bloco))
print("escopo:  mostraUI=%d montaUIgamer=%d" % (s.count("function mostraUI("), s.count("function montaUIgamer(")))

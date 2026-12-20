P = "/var/www/bancada/moto-v4.js"
s = open(P, encoding="utf-8").read()

a = """    try {
      S.som.estado = 'carregando';
      // ORDEM: carrega() e' quem cria o worker do engine_sim."""
assert s.count(a) == 1
b = """    try {
      // UM BOOT SO. Medido: tentaSom() chamava ligaSom() a cada 1,5 s e cada chamada
      // mandava um 'boot' novo no MESMO worker — a fila reiniciava antes de ficar pronta
      // e o motor nunca respondia ('motor nao ficou pronto em 12s' = som mudo). Agora o
      // boot e' pedido uma vez; as tentativas seguintes so religam o AudioWorklet.
      if (S.som.pedido) { try { window.Som.ligaAudio(); } catch (eL) {} return; }
      S.som.pedido = 1;
      S.som.estado = 'carregando';
      // ORDEM: carrega() e' quem cria o worker do engine_sim."""
s = s.replace(a, b)

# ao falhar o boot, libera novo pedido (nao deixa mudo para sempre)
a2 = "            S.som.estado = 'falhou: ' + ((r && r.erro) || 'motor nao respondeu');"
assert s.count(a2) == 1
s = s.replace(a2, a2 + "\n            S.som.pedido = 0;")
open(P, "w", encoding="utf-8").write(s)
print("boot unico ok")

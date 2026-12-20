P = "/var/www/bancada/moto-v4.js"
s = open(P, encoding="utf-8").read()

a = "marcha: S.marcha, dist: +S.dist.toFixed(1), vMax: +S.vMax.toFixed(1),"
assert s.count(a) == 1
s = s.replace(a, "marcha: S.marcha, emb: +(S.emb === undefined ? -1 : S.emb).toFixed(3),"
                 " puxada: embPuxada, modoEmb: (S.emb === undefined ? 'off' : 'manual'),"
                 " slipEmb: +(S.slipFis || 0).toFixed(2), dist: +S.dist.toFixed(1), vMax: +S.vMax.toFixed(1),", 1)

b = "    S.pitch = st.theta; S.emb = st.emb; S.slipFis = st.slipClutch || 0;"
assert s.count(b) == 1
s = s.replace(b, "    S.emb = st.emb; S.slipFis = st.slipClutch || 0; S.modoEmb = st.modoEmb;", 1)
open(P, "w", encoding="utf-8").write(s)

F = "/var/www/bancada/moto-fisica.js"
f = open(F, encoding="utf-8").read()
c = "var embRitmo = embManualAtiva ? 0.85 : 0.35;"
assert f.count(c) == 1
f = f.replace(c, "var embRitmo = embManualAtiva ? 2.6 : 0.35;   // mao no manete: ~0,4 s de curso", 1)
open(F, "w", encoding="utf-8").write(f)
print("ok")

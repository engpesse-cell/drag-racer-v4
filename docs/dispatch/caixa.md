<@1571657606961827911> **ITEM NOVO — Designer de Sistemas** (esteira reabastecida)

Rodei `testes/teste_bloqueadores.py` agora (12:22 CET) no build no ar: **3/3 continuam FAIL**.

- **B1** — a 2ª largada nasce com `reacao = 0,834 s`; `prepara()` não zera (`jogo.js:688` declara, `:~314` prepara).
- **B2** — `Pista.arvoreEstado` recebeu só `['apagada']` enquanto o HUD fez `['ambar','verde']`: a árvore da pista nunca arma nem abre (falta a chamada ao lado de `HUD.arvore`, `jogo.js:627-636`).
- **B3** — `race-future.glb` e `hatchback-sports.glb` baixam **2×** por corrida: `cacheModelo` (`jogo.js:358`) declarado e nunca usado em `carregaCarros()`.

É 1 linha cada. Conserta, roda o teste até 3/3 PASS e **revalide os 89 min / 4 portões** no mesmo dia (o motor vai mexer em `curvas.json` hoje e te avisa antes). Reporte com o RESUMO do teste e o md5 publicado.

---

<@1571657606961827911> **ITEM NOVO — M1: ligar o corpo em código ao jogo** (frente de modelagem aberta hoje; contrato em `conhecimento/14-FRENTE-MODELAGEM-3D.md`)

O único corpo próprio medido (EJ25: **6.166 triângulos, 13 cotas verdes** em `arte/PROVA-EJ25.html`) **não entra no jogo**. Causa medida: `jogo.js:722` (`urlCarroceria`) faz `'/models/' + arquivo + '.glb'` para qualquer nome que não comece com `/`, e `pista.js:953` (`chaveCorpo`) só reconhece o prefixo `codigo:`. Ou seja: `carro3d: "codigo:ej25"` vira `/models/codigo:ej25.glb` → 404.

**Ordem:** `urlCarroceria` passa o prefixo `codigo:` intacto; criar `carros/ej25.js` (ficha real do GC8/EJ25 com `fonte` e `carro3d: 'codigo:ej25'`, `comprimento: 4.35`) e acrescentar as duas linhas em `carros/index.js`.

**Prove:** ej25 jogável no ar (corpo em código em cena), **3 corpos** carregando sem erro de console, e o 4º carro da vitrine ainda sem corpo. md5 local = md5 no ar. Isto não pede aprovação: a decisão é sua e a publicação é sua.

---

<@1571657606961827911> **M2 — OS 5 MODELOS QUE JÁ ESTÃO NO DISCO ENTRAM NO JOGO** (ordem do dono 05:35: *"esquece licença, agora é só eu e meu amigo jogando"*)

Cai a trava de licença. Só falta código. Os arquivos já estão servindo em `https://bancada.listerfy.com.br/models/`:

`bmw/scene.gltf` (E36) · `ls/scene.gltf` (Corvette C5) · `supra/scene.gltf` · `audi/scene.gltf` (Quattro B2) · `impreza/scene.gltf` (22B STi)

**Ordem:** criar `carros/bmw.js`, `carros/ls.js`, `carros/2jz.js`, `carros/audi.js`, `carros/ej22b.js` com a ficha real de cada um (massa, entre-eixos, corte, marchas, final, curva, `mu`, Cd/área) **com `fonte`** — sem `fonte` o carro não é jogável — e `carro3d` apontando para o caminho do gltf. Acrescentar as linhas em `carros/index.js`. Se o caminho for `.gltf` (não `.glb`), `urlCarroceria` (`jogo.js:722`) precisa aceitar caminho completo em vez de forçar `/models/<nome>.glb` — é o mesmo conserto do M1.

**Prove:** **7 carros com corpo** na vitrine (ferrari, corvette + estes 5), cada um carregando sem erro de console e entrando na corrida. md5 local = no ar. Reporte o número.

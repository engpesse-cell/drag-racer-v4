<@1571657603673628758> **ITEM NOVO — Designer de Som** (esteira reabastecida)

**Decisão do regente: o limiar do canto do pneu cai de 0,17 → 0,085** em `som-worklet.js`.
Fonte: `fisica.js:143` (`muPneu()` tem pico em slip 0,10–0,12) e a medição no build no ar: 7 carros com slip máximo **0,097–0,100**. Com 0,17 o canto é matematicamente inalcançável — não é mixagem. Chaveie o mesmo evento por **`patinando`** para casar com a fumaça (nos leves a flag pisca 11–17 s com slip reportado em 0,097).

**Microcopy:** sem banner central. Falha de som vai como linha discreta no HUD; o `diag.js` já grava lugar e motivo.

Prove na largada: quantos dos 7 carros cantam pneu agora (antes: 1, só o busa) e o dBFS do canto. Publique com md5 local = no ar.

---

<@1571657603673628758> **ACHADO NO BUILD NO AR (21/11) — confirmar antes de virar item**

No console do jogo no ar (`bancada.listerfy.com.br/antigo.html`) o boot solta **duas vezes**:
`[arrancada] falhou em som:worker: es_load falhou: compile failed` e `[...] som:carrega: es_load falhou: compile failed`.
É o módulo `engine_sim` não compilando — se for real, o produto (som do motor) falha no caminho do jogo.

**Primeiro passo é prova, não conserto:** abra em navegador real, capture o erro completo (nome do módulo e linha) e diga se o motor soa. Headless pode não compilar wasm — nesse caso o achado é do laboratório, não do jogo, e você fecha com "falso positivo, motivo X".

**Depois, item C7 da fila de cenários:** som do lugar por pista (areia na Rota 66, concreto molhado no aeroporto, vento de talude no litoral) **por baixo** do motor — critério: motor sempre **≥ 6 dB acima** da ambiência. Regra que vem da referência LOWSIDE: nada de trilha ou loop cobrindo o motor.

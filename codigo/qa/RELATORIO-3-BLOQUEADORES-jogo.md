# QA — 3 bloqueadores do `jogo.js` (linha da ESTEIRA, 16/11/26)

Prova rodada contra o jogo **publicado e o local, que são o mesmo arquivo**:
`md5 local = md5 https://bancada.listerfy.com.br/_arrancada/jogo.js = 6c516dd541b637924d0e8372c5684417` (HTTP 200, 41.006 bytes).
Logo, os 3 defeitos estão **no ar**, não só na cópia de bancada.

Comando: `cd /root/arrancada/testes && python3 teste_bloqueadores.py`
Saída: **RESUMO: 3 falha(s)** — nenhum dos três passa.

---

## B1 — `reacao` não zera em `prepara()` — FAIL medido

- **Deveria:** cada largada nasce sem reação (`reacao === null`), e o medidor
  `if (estado === 'corrida' && reacao === null && fis.s.v > 0.6) reacao = tVerde;`
  (`jogo.js:669`) mede a reação **daquela** corrida.
- **Acontece:** `var reacao = null` (`jogo.js:682`) roda **uma vez, no load**, e
  `prepara()` (`jogo.js:314`) não reseta — `prepara()` só mexe em `arv`, `tVerde`,
  `fis`, `fisAdv`. Sem reset, a 2ª largada nasce com a reação da 1ª e a linha 669
  **nunca mais dispara**: HUD e tela de resultado passam a mostrar o tempo de reação
  da corrida anterior para sempre.
- **Medido:** 1ª corrida `reacao = 1,068 s`; 2ª largada nasceu com
  `reacao = 1,068 s` (esperado `null`), `estado=largada`, `arvore.t=0,25`.
- **Conserta:** Produtor (`jogo.js`) — `reacao = null;` dentro de `prepara()`.

## B2 — gate de "armar" ausente na árvore 3D — FAIL medido

- **Deveria:** a árvore da pista (`Pista.arvoreEstado`, `pista.js:766`) tem os estágios
  `pre → ambar → verde → apagada`; durante a largada o 3D tem de receber `ambar` e
  depois `verde`.
- **Acontece:** a única chamada em `jogo.js` é `Pista.arvoreEstado('apagada')`
  (`jogo.js:630`). O `ambar` e o `verde` existem na máquina de estados (`jogo.js:620`
  e `jogo.js:625`) mas **nunca chegam ao 3D**. Só o eco do HUD acende
  (`HUD.arvore(...)`, `jogo.js:627`) — a árvore da pista fica apagada a largada
  inteira.
- **Medido:** `Pista.arvoreEstado` recebeu `[]` (zero chamadas antes do `apagada`);
  HUD registrou `['ambar', 'verde']`.
- **Conserta:** Produtor (`jogo.js`) — chamar `Pista.arvoreEstado(fase, t)` junto do
  `HUD.arvore(...)` na linha 627.

## B3 — `cacheModelo` declarado e 0 usos — FAIL medido

- **Deveria:** com o mesmo carro/rival, cada `.glb` baixa **uma vez** em duas corridas.
- **Acontece:** `var cacheModelo = {}` (`jogo.js:355`) é a **única** ocorrência no
  arquivo (grep: 1 linha). `carregaCarros()` (`jogo.js:360`) chama
  `Pista.montaCarro` duas vezes por corrida (`jogo.js:365` e `jogo.js:369`), e cada
  chamada refaz `GLTFLoader.load` do zero.
- **Medido (2 corridas):** `race-future.glb` **2×**, `hatchback-sports.glb` **2×**;
  respostas `200/200/200/200`; `montaCarro` = `[1,1,1,1]` (monta nos 4, então é
  desperdício de rede puro, não defeito de montagem). Falhas de request: nenhuma.
- **Conserta:** Produtor (`jogo.js`) — guardar o `info` em `cacheModelo[url]` e
  reaproveitar (clonar o grupo) no `carregaCarros()`.

---

## Impacto no jogador

- B1: número de reação falso a partir da 2ª corrida (HUD + resultado).
- B2: a peça de largada mais importante do jogo (a árvore) não acende no 3D.
- B3: dobra o download de `.glb` a cada corrida repetida — em 4G isso é lentidão
  visível na troca de carro.

## Quem conserta

Os três são em `jogo.js` → **Produtor (Oráculo)**. QA não escreve no jogo (regra de
dono único de arquivo). Depois do conserto, eu rodo o mesmo
`teste_bloqueadores.py` e entrego PASS 3/3.

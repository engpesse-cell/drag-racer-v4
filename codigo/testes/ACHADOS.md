# ACHADOS — QA da ARRANCADA

Formato: **sintoma medido · como reproduzir · prova · quem conserta**.
Sem número, não entra aqui. Item resolvido ganha a data e o número depois.

---

## 16/11 — aberto: os 3 bloqueadores do `jogo.js` (teste que falha em `testes/teste_bloqueadores.py`)

| # | sintoma | prova | quem |
|---|---|---|---|
| B1 | 2ª corrida nasce com a reação da 1ª | `teste_bloqueadores.py B1` → `reacao = 0.890 s` na largada nova; `var reacao = null` (jogo.js:682) roda uma vez no load e `prepara()` (jogo.js:314) não reseta → o medidor `reacao === null` (jogo.js:669) nunca mais dispara | Produtor (`jogo.js`) |
| B2 | árvore da pista não arma nem abre | `teste_bloqueadores.py B2` → `Pista.arvoreEstado` recebeu `['apagada']`; HUD fez `['ambar','verde']`. A 3D só é apagada (jogo.js:630) | Produtor (`jogo.js`) |
| B3 | todo .glb baixa de novo a cada corrida | `teste_bloqueadores.py B3` → `race-future.glb ×2`, `hatchback-sports.glb ×2` em duas corridas iguais; `cacheModelo` (jogo.js:355) tem 0 usos | Produtor (`jogo.js`) |

Como rodar: `cd /root/arrancada/testes && python3 teste_bloqueadores.py` (0 falha = os três fechados).

---

## 16/11 — aberto: som nunca liga se o jogador acelerar antes do motor bootar

**Sintoma medido:** na página do jogo com som ligado, tecla de acelerar dada 5 s após
escolher o carro e motor pronto em 7 s → `Som.estado()` = `pronto=True rodando=False
ctx=none blocos=0` por 11 s seguidos. O som não sobe e não há segunda tentativa.

**Causa:** `ligaSomUmaVez()` (jogo.js:513-519) marca `somLigado = true` **antes** de
saber se deu certo, e `Som.ligaAudio()` (som.js:99) devolve `false` na hora se `pronto`
ainda é falso. Quem acelera na primeira tela fica mudo até recarregar.

**Quem conserta:** Produtor (`jogo.js:513`) — marcar `somLigado` só no `then(ok)` e
chamar de novo no próximo gesto; `som.js` não precisa mudar (`ligaAudio` já é idempotente).

**Limite honesto da medição:** esta VM não tem placa de áudio (`/dev/snd` só tem
`seq`/`timer`). Com som ligado a página 3D congela a thread principal em ~12 s
(avaliações penduradas; o mesmo fluxo com som desligado roda 6 min e passa 13/13).
É o container, não o jogo — mas o defeito do `somLigado` é lógica pura e vale sem áudio.

---

## 16/11 — medido OK: som (cadeia real, bancada `_bancada_som.html`)

`testes/teste_som.py` → 0 falhas. Worklet `som-worklet` no ar; motor audível em giro
alto (rms 0,069-0,144); canto de pneu **0,703** com patinagem e **0,002** sem; torcida
assenta em **0,130** no pull (alvo do worklet em `corrida`); carros soam diferentes —
pior par **5,7 dB** (piso 3 dB), 1/3 de oitava, 31 Hz-10 kHz.

Não medível aqui: árvore × verde no canal do SFX (bipe de 58 ms cai em buraco de thread
de áudio nesta VM: 0,0000-0,024 instável). Medir no aparelho com placa de áudio.

Blocos perdidos nesta VM: kohler 3,8 k · shovel 593 k · civic 1,19 M · vr6 2,01 M
(áudio sem dispositivo). Não é o jogo; é o container.

---

## 16/11 — aberto: no celular, os botões da pausa têm 34 px de altura

**Sintoma medido:** `testes/teste_hud.py` H6 → `cfg-som` 320,8 × **34 px**, os três botões
de qualidade 104,3 × **34 px**. Alvo de dedo recomendado: 44 px (Apple) / 48 px (Android);
corte do portão: 36 px. O botão de pausa do HUD (40 × 40) passa.

**Reproduzir:** `python3 teste_hud.py` (viewport 390 × 844, corrida largada, ESC).

**Quem conserta:** Designer de Interface (`hud.js` / `estilo.css`) — altura mínima 44 px
nos botões do cartão de pausa e de configurações.

**O resto do HUD no celular passou:** nada sai da tela (H1), pausa recebe o toque (H4),
cartão de pausa cabe inteiro (H5), 11 blocos de leitura sem sobreposição (H3).
Fluxo completo no celular (`teste_fluxo.py --mobile --shots`): 0 falha em 25 portões.

---

## 16/11 — corrigido no QA: `teste_fluxo.py` trocava de marcha em 6.900 rpm fixos

Carro da garagem padrão é o kohler, que corta em **3.421 rpm**: com o corte fixo em 6.900
o teste nunca trocava e media a corrida inteira em 1ª — ET 33,0 s e 49 km/h na meta.
Passou a trocar em `redline × 0,96`: mesma corrida dá **28,4 s e 92 km/h**. Era defeito do
teste, não do jogo.

---

## 16/11 — showroom funcionando; decisão pendente: são DOIS créditos que não se falam

`testes/teste_showroom.py` → 9/9 portões passam. Medido na página do jogo:

| portão | número |
|---|---|
| R2 entrada | carteira de exposição nasce com **250 Cr** |
| R3 gate de custo | Main Floor (500 Cr) recusada com 250 — correto |
| R4 custo | Hi-Rev cobra **100** (250 → 150) |
| R5 rende | 8 Cr/min: **0,10 → 1,20 Cr** em 9 s |
| R6 fecha | credita **uma vez** (150 → 151, `expo=1`); segundo fechar não credita |

**O que precisa de decisão do Designer de Sistemas:** o showroom grava em
`localStorage['arrancada_carteira']` (`{cr, expo}`) e a garagem em
`localStorage['arrancada.save.v2']` (`save.cr`). Nenhuma linha move um para o outro.
Medido depois de ganhar no showroom: **showroom 151 Cr · garagem 0 Cr**, e comprar o civic
(10.800 Cr) é recusado. Na tela da garagem o jogador vê 0 Cr enquanto tem 151 no showroom.

Se for desenho (showroom paga seção, corrida paga carro), falta dizer isso na tela — hoje
as duas carteiras usam a mesma unidade "Cr" e a garagem mostra "Vença corridas para juntar".
Se não for, é economia quebrada. Quem decide: Designer de Sistemas (`exposicao.js` ↔
`jogo.js`); o número está acima.



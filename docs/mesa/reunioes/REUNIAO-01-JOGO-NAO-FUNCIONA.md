# REUNIÃO 01 — "O JOGO NÃO TÁ FUNCIONANDO"

Aberta 17/11 03:55 (Brasília 22:55). Convocada pelo dono. Regente: Oráculo.
Regra da mesa: ninguém sai para executar antes de fechar problema, causa, método e
critério de saída. Depois cada um executa sua parte e todos voltam para verificar.

## 1. PROBLEMA (o que o dono vê)

1. Abre o site no Mac/iPhone, o login responde, e o jogo **trava na segunda tela**.
2. **Nenhum botão responde** depois disso — nem o botão de log fixo.
3. O carro 3D **não aparece**.

## 2. EVIDÊNCIA MEDIDA (não opinião)

| # | medição | de onde |
|---|---|---|
| E1 | sessão do Mac durou **2 s** e as batidas do log pararam, sem nenhum clique | log automático `logs/acessos-*.jsonl` |
| E2 | carregando a página inteira, a aba **morre (-9)** no ambiente de teste; bloqueando three.js/GLB/engine_sim ela sobrevive | 3 execuções |
| E3 | com o 3D fora do boot: login **0,3–1,4 s**, telas **0,7–0,9 s** ao toque, zero erro | teste 390×844 |
| E4 | garagem abria **vazia** (0 carro) — passou como "PASS" três vezes porque o QA media navegação, não conteúdo | varredura |
| E5 | depois do conserto: garagem **20 modelos**, ficha real (561 hp/540 Nm), **1,3 s** | teste |
| E6 | arte **96,1 MB → 5,2 MB** (WebP, −95%) | conversão |
| E7 | sob demanda, os **10/10 scripts do 3D carregam** (`scripts-ok`) e **`__iniciaJogo()` nunca chega a `montaCena`** — nenhuma marca `[BOOT]` impressa, sem erro visível | /tmp/teste3d2.log |

## 3. HIPÓTESES (rankeadas)

- **H1 (alta) — o boot morre antes da cena.** Em `jogo.js::inicia()` existe uma cadeia de
  `await` (carros.json, engines.json, import de `carros/`, `pecas/`) e os erros caem em
  `falhaFatal()`, que não aparece para o jogador. E7 mostra que a execução para antes do
  primeiro marcador de cena.
- **H2 (média) — a construção do cenário estoura a memória.** `Pista.monta()` desenha
  ~36.000 operações de canvas em texturas + geometria; em GPU fraca/software o processo é
  morto (E2).
- **H3 (baixa) — limite de memória do Safari** com texturas/sombra grandes (iPhone/Mac).

## 4. MÉTODO (decidido nesta mesa)

1. **Instrumentar `inicia()`**: marca de tempo em cada `await` e em cada etapa; expor
   `falhaFatal` como **faixa visível** para o jogador e como linha de log enviada ao servidor.
2. **Watchdog de boot**: se o 3D não ficar pronto em 8 s, cair para a interface com o passo
   que falhou escrito na tela — em vez de tela morta.
3. **Sondagem de capacidade** antes de montar a cena (WebGL2, limite de textura, memória) e
   três níveis de qualidade (baixo/médio/alto) escolhidos automaticamente.
4. **Orçamento da cena**: medir `Pista.monta()` em ms e reduzir até caber (E2/H2).

## 5. DIVISÃO (cada um executa só depois do método fechado)

| cargo | entrega | prova |
|---|---|---|
| **física (motor)** | instrumentação do boot + watchdog + níveis de qualidade | log com ms por etapa; boot ≤8 s no perfil fraco |
| **arte (palco)** | orçamento de `Pista.monta()` (geometria, textura, plateia) | ms medido antes/depois; triângulos e draw calls |
| **interface (painel/sistemas)** | faixa de erro visível + fallback de tela | screenshot do erro na tela e log recebido no servidor |
| **qa (testador)** | portão novo: clique só passa com **conteúdo medido**; teste de boot em perfil fraco | relatório com tabela PASS/FALHA por tela e por fluxo |
| **oráculo** | ata, pergunta ao GPT, números finais | este documento + resposta do GPT |

## 6. CRITÉRIO DE SAÍDA (só então a reunião fecha)

1. 3D pronto em **≤8 s** no perfil fraco e **≤3 s** no Mac, 3 execuções seguidas.
2. **Carro visível ≥5% do quadro** na corrida e na garagem.
3. **Nenhuma aba morta** em 3 execuções do fluxo completo (login → garagem → ver em 3D → largar).
4. QA verde com conteúdo medido em todas as 8 telas.
5. Log do dono sem buraco de batida durante o fluxo.

## 7. ATA — CAUSA ENCONTRADA (17/11 04:15)

**Causa confirmada (H1 refinada).** O boot do 3D era **agendado** com `setTimeout(..., 80)`
depois de a interface montar (`jogo.js`, fim de `inicia()`). Esse timer **nunca disparava**:
com o agendamento, a execução parava em "agendando cena" e a thread principal ficava presa —
nada respondia, nem o botão de log, e o carro nunca entrava. A prova veio de trocar o
agendamento por execução **síncrona**: com ela, a sequência inteira aparece no console
(`montaCena inicio → Pista.monta inicio → Pista.monta fim → montaCena fim → partículas`).

**H2 (cenário estourado) foi DESCARTADA:** `Pista.monta()` termina sem erro, e a cena
inteira monta em **1,3 s**.

**Correção aplicada:** `jogo.js` — a construção da cena passou a rodar **síncrona**, logo
após a interface montar, em vez de ficar pendurada num `setTimeout`.

**Medição:** cena montada em **1,3 s** após o clique em "VER EM 3D" (antes: nunca).
`21 itens` na vitrine, save lido, fichas aplicadas, HUD montado, garagem pintada, `api()`
publicada, partículas iniciadas.

**Pendente:** screenshot do carro em quadro (o renderizador por software do ambiente de
teste não fecha um quadro em 30 s) e verificação do dono no Mac/iPhone.

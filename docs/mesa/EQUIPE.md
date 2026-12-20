# EQUIPE DO DRAG RACER V4 (organograma vigente, 17/11)

Papéis definidos pelo dono. Muda por ordem dele, nunca por conveniência.

## Dono — Cleiton Pesse
Direção, gosto, decisão final de negócio. Diz o que o jogo tem de ser.

## Oráculo (regente)
Gerente geral de projeto. Convoca reunião, mantém pauta e ata, mede, aprova ou devolve
entrega, cuida de custo (placa) e responde ao dono com número. **Não** devolve decisão
técnica ao dono.

## GPT — CONSULTOR DA EQUIPE
Papel: **consultor**, não executivo. É chamado em **toda reunião de pauta** para dar
parecer sobre:
- problema e causa (o que a equipe não está enxergando),
- alternativas de método e riscos de cada uma,
- padrão criativo e de experiência (game feel, layout, narrativa),
- critério de saída ("o que você exigiria para dizer que funciona").

Regra de uso:
1. Recebe **evidência medida**, nunca pergunta vaga.
2. Responde com hipóteses alternativas rankeadas e o teste que separa uma da outra.
3. O parecer dele entra na ata como **"Parecer do consultor"**.
4. **Decisão continua na mesa**: o regente cruza o parecer com a medição. Se divergir
   da medição, vale a medição — e o motivo fica registrado.

## Cargos (executam)
| cargo | responde por |
|---|---|
| **física (motor)** | simulação, passo fixo, pneu, boot do 3D, performance de cena |
| **arte (palco)** | cenários, personagens, orçamento visual, plateia, shaders |
| **foto (lente)** | enquadramento, câmera, composição das artes |
| **interface (painel)** | telas, navegação, layout, tipografia, acessibilidade |
| **som (audio)** | motor (engine_sim), ambiente, mixagem |
| **sistemas (caixa)** | dados reais, catálogo, loja, economia, progressão |
| **QA (testador)** | portão de aceitação: clique com conteúdo medido, fluxos completos |

## Protocolo de reunião (ordem do dono)
1. Pauta = **um objetivo**. Uma reunião por pauta.
2. Convocados: os cargos que **executam** naquela pauta + **GPT como consultor**.
3. Antes de executar: fechar **problema → causa → método → critério de saída**.
4. Cada um executa sua parte.
5. Todos **voltam à mesa** para verificar o resultado contra o critério.
6. Ata em `mesa/reunioes/REUNIAO-NN-<pauta>.md`.

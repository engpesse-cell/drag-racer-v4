# 12 — REGRA DA HIPÓTESE (ordem do dono, 17/11)

> *"Sempre que você criar uma hipótese de algo, também pergunte pro chat gpt e inclua na
> pergunta: é isso mesmo? Ou não estou visualizando algo? Você iria também pra essa mesma
> hipótese? O que você faria?"*

Regra permanente do projeto. Vale para mim e para todos os cargos da frota.

## O gatilho

Toda vez que eu formar uma **hipótese de causa** — bug, travamento, comportamento
estranho, decisão de arquitetura com risco — **antes de reescrever código em cima dela**.

Não vale para o óbvio, para cálculo, nem para o que a medição resolve sozinha. Vale para
"acho que é X, então vou fazer Y".

## O bloco que vai para o GPT (padrão)

```
Contexto: <sistema, ambiente, aparelho de quem relatou>
SINTOMA: <fato observado, sem adjetivo>
MINHA HIPÓTESE: <causa defendida> + <solução adotada>
EVIDÊNCIAS QUE TENHO: <números, logs, o que morreu e quando>

PERGUNTAS:
1) É isso mesmo? Ou eu não estou visualizando algo? Outra causa plausível? Ranqueie por
   probabilidade e diga como descartar cada uma em 10 minutos.
2) Você iria para essa mesma hipótese e para essa mesma solução? Se não, o que faria?
3) O que você faria para PROVAR a causa sem depender do aparelho do dono?
4) Que testes eu deveria estar rodando e não estou? Que armadilhas de teste você vê?
```

## As cinco regras de execução

1. **Evidência antes da pergunta.** Hipótese sem número medido, log ou `arquivo:linha`
   não vira bloco — vira mais medição.
2. **Bloco pronto, nunca pergunta solta.** O dono copia e cola. Ele não é mensageiro de
   nada que eu possa resolver sozinho.
3. **Pergunta ao GPT não é pergunta ao dono.** Se a resposta está no código ou na
   documentação, é minha obrigação achar.
4. **Ao receber a resposta, cruzar com a medição.** O que ele apontar que eu não vi é
   testado primeiro — é aí que está o valor. O que ele confirmar entra com o número na
   frente.
5. **Nunca parar o que é seguro e reversível esperando resposta.** Corrijo o óbvio e mando
   a hipótese em paralelo.

## Precedente que justifica a regra (17/11)

- **Hipótese errada por método, não por falta de dado:** o portão do QA aprovava "a tela
  mudou" e a garagem abria vazia. Uma segunda opinião teria perguntado "você está medindo
  o conteúdo?" antes de três aprovações falsas.
- **Resposta do GPT desatualizada:** ele afirmou que o plano Plus não suportava MCP
  personalizado enquanto o servidor respondia 200 naquela conta. Ou seja: **a resposta dele
  é segunda opinião, não verdade** — sempre confrontar com medição antes de mudar rota.


## Extensão para ARTE e LAYOUT (ordem do dono, 17/11)

> *"A agente de arte também tem que consultar o chat gpt, pedindo sugestões de layout pra
> ficar o mais cara de jogo possível."*

O Diretor de Arte **não decide layout sozinho**. Antes de fechar a estrutura de uma tela,
ele monta o **dossiê de layout** (o que existe hoje: grid, hierarquia, tamanhos, cores,
o que funciona e o que está cru) e esse dossiê vira pergunta ao GPT com o mesmo
enquadramento da regra da hipótese:

1. Isso parece jogo de verdade? Ou parece página web com tema?
2. O que está fora de lugar na hierarquia, no peso visual e no ritmo da tela?
3. Que jogos fazem isso melhor, e o que exatamente eles fazem diferente?
4. Você iria por esse mesmo layout? O que faria?
5. O que eu deveria medir para provar que melhorou?

A resposta dele entra como **proposta**, e a decisão final continua sendo técnica: o que
não couber no orçamento de quadro, no tamanho de toque no celular e na legibilidade
medida, é descartado com o motivo escrito.

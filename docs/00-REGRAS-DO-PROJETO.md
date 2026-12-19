# REGRAS DA PRODUTORA — leia antes de escrever código

## Quem manda em quê (dono único por arquivo)
| Cargo | Arquivo |
|---|---|
| Produtor (Oráculo) | `jogo.js`, `index.html`, deploy |
| Engenheiro de Física | `fisica.js`, `curvas.json`, `motor_worker.js` |
| Diretor de Arte | `pista.js` |
| Diretor de Foto | `cameras.js` |
| Designer de Interface | `hud.js`, `estilo.css` |
| Designer de Som | `som.js`, `sfx.js` |
| Designer de Sistemas | `exposicao.js` |
| QA | `testes/` (não escreve no jogo) |

Se precisar mudar arquivo de outro cargo: peça ao Produtor. Não edite por cima.

## Como publicar
`bash /root/arrancada/publicar-arrancada.sh` — valida sintaxe de todo JS, copia para
`/var/www/bancada/_arrancada/` e prova HTTP 200 em cada arquivo. Se a sintaxe falhar,
ele aborta antes de publicar.

## Como medir
- Física: `node /root/arrancada/teste_fisica.js [id]` (ET, km/h, 0-100, marchas)
- Jogo no ar: `https://bancada.listerfy.com.br/_arrancada/`
- Console do jogo: `window.__jogo.estado()` devolve estado completo (inclusive árvore e som)

## Ninguém para parado (vale para todo turno)

1. **Decisão de cenário é sua.** Escolher A ou B técnico (dimensão, ângulo, curva, paleta,
   ordem, o que cortar) não sobe para o dono: você decide, escreve em 1 linha qual número/fonte
   sustentou, e segue. Turno que termina em "aguardo sua decisão" é falha, não zelo.
2. **Só é do dono**: gastar dinheiro, publicar para fora, preço/contrato, e o que é irreversível.
   Fora isso, não pergunte.
3. **Se precisar de desempate**: no mesmo turno, (a) poste em `#mesa-produtora` mencionando
   <@1548427163295023266> em até 4 linhas — pergunta, o que já mediu, sua recomendação — e
   (b) **continue** no que não depende da resposta. Nunca fique parado esperando.
4. **Fila**: terminou o item? pegue o próximo da sua linha em
   `/root/arrancada/conhecimento/ESTEIRA.md` e comece. Terminou a fila? abra um item seu e
   avise o regente — não encerre o turno "sem tarefa".
5. **Reportar em 1 linha** o que mediu e o próximo passo, mas **executando o próximo passo no
   mesmo turno** quando ele não depender de ninguém.

## Regras que o dono cobrou
1. **Medido vence opinião.** Sem número, é hipótese.
2. **1 variável por vez.** Mudou duas coisas e melhorou? Você não sabe qual foi.
3. **Lab isolado** para defeito teimoso: reproduza fora do jogo antes de consertar.
4. **Nunca dizer "pronto" sem prova** — e nunca mandar o dono testar no lugar de provar.
5. **Registrar no código**: `MEDIDO (data): antes X → depois Y, porque Z`.
6. Resposta ao dono: curta, com número.

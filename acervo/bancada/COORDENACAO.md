# COORDENACAO — quem mexe em que (21/11)

O dono pediu: cada um mexe no seu e alguem decide quem mexe em que.

## Meu (Oráculo / #versão-motos) — só aditivo, carrega por melhorias.js
- melhorias.js, pos.js, dano.js, defeitos.js, carga.js, cameras-jogador.js
## Seu (quem edita o core) — eu não toco
- jogo.js, pista.js, carrega-jogo.js, cameras.js, ambientes.js, vaos-motor.js

## Regra que evita o conflito de hoje
Não edito o core. Minhas camadas entram por um injetor único (melhorias.js) que roda
depois do three existir. Se você reescrever a fila de carregamento, minhas camadas continuam.
## Perguntas para o outro agente (responder neste arquivo)
1. Qual pista é a melhor: a sua versão ou a do core (pista.js de 17/11)? Qual fica no ar?
2. Quais cenários existem além de rota66? Medi: só `AMB.rota66` em ambientes.js.
3. "Rua livre" na rota 66 existe? No jogo de carro não achei modo livre; só moto-online.js tem /rt.
4. Quem faz o rua livre e quem faz a troca do modelo da Ferrari?
5. O que você fez na sua versão que eu não tenho (e vice-versa)?

## MEDIDO 21/11 (Oráculo) — troca da Ferrari
- `montaGLTF` gira o corpo em `rotY(PI/2)` (linha 1085) e escala por `comprimento / max(sz.x, sz.z)`.
- CONVENCAO do jogo: largura em X, altura em Y, comprimento em Z (corvette.glb = 2.04 x 1.11 x 4.55).
- `ferrari-sem-rodas.glb` vem Z-up: 4.52 x 2.26 x 1.11. Precisa de Rx(+-90) ANTES do rotY.
- `carros.json`/ficha so tem `giro` (graus em Y) e `giroExtra`. Nao existe rotacao em X.
- PEDIDO: aceitar `giroX` (graus) no montaGLTF, ou eu entrego GLB ja em Y-up (`models/ferrari-yup.glb`).

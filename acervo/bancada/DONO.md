# DONO ÚNICO — arquivos do jogo da arrancada

Ordem do dono (Cleiton, 21/11/2026): **um ambiente só** para o jogo definitivo
(`antigo.html` + núcleo). Nada de fork.

## Arquivos desta sessão (perfil oraculo / tópico do jogo)

- `jogo.js` — núcleo da corrida, HUD, câmeras, trânsito, queda do piloto
- `carrega-jogo.js` — FILA de carregamento do 3D
- `piloto.js` / `piloto-glb.js` — piloto
- `transito.js` — trânsito/carros e acidentes estilo Road Rash (facção do jogador)
- `carros/index.js`, `carros/hayabusa.js` — catálogo e ficha da moto

Leitura e teste: qualquer sessão pode. **Escrita: só esta.**

## Por quê (medido, não é opinião)

Em 21/11/2026 meus patches foram apagados **três vezes** por reescrita de arquivo:

| hora | arquivo | estado depois da reescrita |
|---|---|---|
| 12:54 | `carros/index.js` | perdeu `import busa` → moto fica `jogavel:false` |
| 13:20 | `jogo.js` | 93.527 B, **1** referência a `TRANSITO`, **0** a `PILOTO` |
| 13:41 | `carrega-jogo.js` | FILA sem `piloto.js` e sem `transito.js` |

O sintoma para o dono foi "cadê o piloto na moto" e "o piloto está torto" — o jogo
estava rodando **sem** o piloto montado e **sem** o trânsito, e sem erro no console.

## Regra

1. Antes de gravar, `stat` no arquivo. Se o mtime não é o da sua última escrita, **pare**.
2. Reaplique por patch mínimo (intenção), nunca restaurando versão antiga inteira.
3. Depois de qualquer bump, `grep` que os módulos continuam na FILA e que os `?v=` casam.

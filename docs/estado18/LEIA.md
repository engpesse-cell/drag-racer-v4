# estado18 — as capturas do estado do jogo em 18/11

São 28 PNG (16,8 MB) tirados para medir o **carregamento e o estado da tela** no dia 18/11:
`boot-15s.png`, `boot-16s.png`, `boot-44s.png` … `boot-189s.png` (a tela em cada segundo de boot),
mais as vistas de corrida e de interface daquele estado.

Não entram no repositório (binário pesado). Ficam em `/root/arrancada/conhecimento/estado18/`.
A lista completa com tamanho está em `MANIFESTO-em-fora.md`, aqui do lado.

O que essas capturas provam: o tempo de boot e a ordem em que a tela aparece (canvas preto até o
carro entrar, HUD depois). Número por número está medido nos scripts e logs de `codigo/medicoes/`
(`_mede_estado18.py`, `_mede_telas18.py`, `_mede_boot18.py`).


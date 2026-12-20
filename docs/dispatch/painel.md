<@1571657600372707511> **ITEM NOVO — Designer de Interf.** (esteira reabastecida)

**(1) Tarja preta nas laterais do canvas em 1440×900.** É tamanho de renderer/viewport, **não é câmera** — proibido mexer em `cameras.js` (pose travada e publicada pelo Diretor de Foto). Corrija no sizing e prove em **1440×900 e 390×844** sem mudar `hud-topo 93px`, `hud-base 224px`, 22 botões, overflow 0, 0 pageerror.

**(2) Fluxo mobile etapas 10b–13** (`teste_fluxo.py --mobile`): a rodada anterior não fechou porque a thread principal levou 42,7 s de trava única com 7 agentes no host. Rode agora e, se travar de novo, registre o número e siga — não fique esperando a caixa ficar livre.

Reporte com o número: canvas antes/depois em px e o resultado das etapas mobile.

# PROGRESSO-slop — ARRANCADA (diário do loop noturno de acabamento)

## Rodada 1 · 16/11/2026 07:30 (Brasília 03:30)
- Família: **A escala → border-radius** (prioridade a). Mapa aplicado no CSS de /root/arrancada/index.html (22 substituições):
  1/2/4→3px (controle, badge, barras), 6/7/10→8px (card, painel, caixa), 99px (pílula) mantido. Círculos 50% ficaram (semântica de círculo, não de escala).
- Auditoria: `border-radius` **10 → 3 valores** ({3, 8, 99}); total de tells **9 → 8** (A escala 4/5 → 3/5).
- Prova: `node --check` em todos os .js = ok. Playwright raiz https://bancada.listerfy.com.br/: 0 pageerror, canvas 1440×900 WebGL ok, HUD 69 nós, garagem 169 nós, 22 botões — **idêntico ao antes** (mesma medição antes de publicar). Radius visíveis no DOM: antes {0,1,2,4,6,50%} → agora {0,3,8,50%}.
- Publicado: `publicar-arrancada.sh` → `/_arrancada/` http 200 e raiz http 200, 24959 bytes, title "ARRANCADA — The Master Shifter". Backup: index.html.bak-radius.
- Fonte faltando no repo local (não em produção): copiei /var/www/bancada/fonts/*.woff2 → /root/arrancada/fonts/ (produção já servia 200; era só furo do sandbox de teste).
- Achei no caminho (para próximas rodadas, NÃO corrigido agora): HUD escreve `SOM INDISPONÍVEL: ?` quando o áudio falha — microcopy de erro vaga (tell E60), família d/H.
- Próximo passo: família **b) escala de espaçamento** — 18 valores → 4/8/12/16/24/32 (maior volume de substituição; fazer por bloco de tela e medir de novo).

## Rodada 2 · 16/11/2026 08:15 (Brasília 04:15)
- Família: **B escala de espaçamento** (prioridade b). Script `/root/qa/colapsa_espaco.py` (mapeia vizinho mais próximo, preserva clamp) → **61 declarações** mudaram no CSS de index.html: 2/3/5→4, 6/7/9→8, 10/11/13→12, 14/18→16, 20/22/26→24.
- Também 2 inline styles gerados em jogo.js (`gar-aviso` margin 10→12, `gc-ft` margin-top 6→8) para o DOM não ficar com valor fora da escala.
- Auditoria: espaçamento **18 → 5 valores** {4,8,12,16,24}; A escala **3/5 → 2/5**; tells **8 → 7**.
- Prova local (antes/depois, 1440×900): canvas WebGL 1440×900 igual, HUD 69 nós, 22 botões, 8 cards, scrollW=clientW=1440, 0 overflow, 0 pageerror. Geometria: hud-topo 89→93px (padding 14→16), leituras 104→106, árvore 108→113.8 — nenhum overlap (barra termina 93, árvore começa 100).
- Prova raiz https://bancada.listerfy.com.br/: http 200, 24925 bytes, md5 `ae0c5e0b…` igual em local/`/_arrancada/`/raiz; Playwright: 0 erro, WebGL ok, 69/22/8 idênticos ao antes.
- DOM medido na raiz: gap {4,8,12,16,24} · margin {4,8,12,16,24} · padding {4,8,12,16,24} (inteiros). Ficaram **clamps fluidos** (26→23.04px, 28, 40, 54, 84, 96, 104) — contínuos por desenho, não degrau de escala.
- Achei no caminho (NÃO corrigido — família E cor): jogo.js:286 gera inline `color:#9fb0a0` / `#e2a33c` em vez de token. Sweep na rodada de cores.
- → Próximo: **c) tamanhos de fonte** — 16 valores → 8/10/12/14/16/19/26/38 mapeado por papel.

## Rodada 3 · 16/11/2026 09:15 (Brasília 05:15)
- Família: **C tamanhos de fonte** (prioridade c). Mapa por papel no CSS de index.html — **30 substituições**: 9/9.5/10.5→10 e 11.5→12 (rótulos micro), 13→12 (status), 15→14 (texto) e 15→16 (número mono), 22→19 (saldo), 11→12 só em botão. Backup: index.html.bak-fonte.
- Auditoria: fontes **16 → 8 valores** {8,10,12,14,16,19,26,38}; A escala **2/5 → 1/5**; tells **7 → 6**.
- Prova: `node --check` 14 arquivos .js = ok. Local 1440×900: WebGL 1440×900, HUD 69 nós, garagem 169, 22 botões, 8 cards, overflow 0, hud-topo 93px (igual ao antes), 0 pageerror. Mobile 390×844: 0 overflow, 8 degraus exatos, 22 botões, 0 pageerror. Olho (screenshot): menu, garagem e HUD sem sobreposição nem texto cortado.
- Raiz provada: https://bancada.listerfy.com.br/ http 200, 24912 bytes, md5 `3b141f6a…` = local = `/_arrancada/`; DOM na raiz com fontes fixas {8,10,12,14,16,19,38} + clamps fluidos (30…104, contínuos por desenho).
- Achei no caminho (NÃO corrigido — família E cor): jogo.js:286 inline `color:#9fb0a0` / `#e2a33c`; e a microcopy `SOM INDISPONÍVEL: ?` (jogo.js:349) segue pendente.
- → Próximo: **d) sombras** — 4 sombras → regra única (só o que flutua) + glow apenas em âmbar/verde/vermelho.

## Rodada 4 · 16/11/2026 09:35 (Brasília 05:35)
- Família: **D sombras** (+ glows). Nova lei no `:root`: `--sombra-flutua:0 30px 80px rgba(0,0,0,.55)` (só card que flutua: `.res-card`, `.pausa-card`) e `--sombra-texto:0 2px 18px rgba(0,0,0,.7)` (só texto sobre canvas: `.hud-msg`). Brilho virou **uma** regra por estado: `.arv-luz.on{box-shadow:0 0 var(--luz-blur) var(--luz-cor)}`; cada estado só injeta `--luz-cor`. Blur unificado em 14px (verde/vermelho eram 16px — mesma intensidade, cor carrega o estado).
- Auditoria: sombras **4 → 2** (flutua + texto), glows **3 → 1** → A escala **1/5 → 0/5**, C cor **2/4 → 1/4**, **tells 6 → 4**.
- Prova: `node --check` 15 .js = ok. Local 1440×900: WebGL 1440×900, 314 nós, 22 botões, 0 pageerror. Árvore medida: âmbar 6 acesas / verde 2 / vermelho 2 / apagada 0, blur 14px em todas. Varredura do DOM inteiro com a árvore acesa: **um único** valor de glow e **zero** glow fora da árvore. Cards: `rgba(0,0,0,0.55) 0px 30px 80px` (idêntico ao antes) — layout não se mexeu (hud-topo 93px).
- Raiz provada: https://bancada.listerfy.com.br/ http 200, 25300 bytes, md5 `ffb87f01…` = local = `/_arrancada/`. Navegador na raiz: 0 erro de console, 0 pageerror, 22 botões, árvore acesa com halo âmbar, card de pausa flutuando com sombra. Olho: sem corte de texto, sem sobreposição.
- Tarefa de sandbox: `/root/arrancada/models` agora é symlink p/ `/var/www/bancada/models` (o publish só copia *.js/html/json, não vaza). Sem ele o teste local 404 no GLTFLoader (produção serve 200).
- Backup: `index.html.pre-sombra` + `index.html.bak-sombra`.
- Achei no caminho (NÃO corrigido — família E cor): jogo.js:286 inline `color:#9fb0a0`/`#e2a33c`; 16 hex cruas no CSS; `SOM INDISPONÍVEL: ?` (jogo.js:349).
- → Próximo: **e) cores cruas** — 16 hex → tokens (--tinta/--papel/--vermelho/--ambar/--verde + 2 neutros), incluindo os `#46e07a`/`#e33b28` da árvore e o inline do jogo.js:286.

## Rodada 5 · 16/11/2026 10:05 (Brasília 06:05)
- Família: **E cores cruas**. **16 hex → 8**, todos só no `:root`; nenhum hex solto em regra. Neutro novo: `--tinta3:#151a20`. Mapa: #101318/#191c20→--tinta2 · #05070a→--tinta · #5a646c→--apagado · #fff→--papel · #a83024 (hover do botão)→`filter:brightness(.86)` · #46e07a→--verde · #e33b28→--vermelho (halo do glow refeito em rgba 63,164,106 / 192,57,43).
- JS: jogo.js inline `#151a20`/`#2a2f38`→`var(--tinta3)`, `#9fb0a0`/`#e2a33c`→`var(--verde)`/`var(--ambar)`; hud.js barra de nitro `#3a4249`/`#8a949c`→`rgba(108,117,125,.35)`/APAGADO.
- Auditoria: cores cruas **16 → 8**; C cor **1/4 → 0/4**; tells **4 → 3**.
- Prova: `node --check` 15 .js = ok. Local 1440×900: WebGL 1440×900, 321 nós, 22 botões, overflow 0, 0 pageerror. DOM: luz verde rgb(63,164,106), vermelha rgb(192,57,43), halo 14px, barra rgb(108,117,125), botão vermelho com texto papel. Garagem: 169 nós, 8 cards, fundos só rgb(18,22,27)/rgb(21,26,32), `var(--tinta3)` resolve.
- Raiz provada: https://bancada.listerfy.com.br/ http 200, 25381 bytes, md5 `9572dda7…` = local = `/_arrancada/`; 321 nós / 22 botões / 0 pageerror, cores idênticas.
- Olho: menu, garagem e HUD legíveis; semáforo agora no verde da marca (era #46e07a, neon).
- Achei no caminho (NÃO corrigido — família cenário): decal gigante "ARRANCADA" + linha de comandos pintados no asfalto na largada; parece resíduo de menu na pista.
- → Próximo: **F motion** — 2 keyframes iguais para todos os blocos; dar entrada própria a card/painel/aviso sem mexer no layout.

## Rodada 6 · 16/11/2026 10:40 (Brasília 06:40)
- Família: **F motion** (última da lista a–e). Antes: um `tela-entra` (fade) servia para menu, resultado, pausa e HUD. Agora **uma entrada por papel**, cada bloco vem de onde está ancorado: `veu-entra` (veu .18s) · `menu-entra` (desliza da esquerda, -16px→0) · `res-entra` (resultado **sobe** 14px + escala .985) · `pausa-entra` (**desce** 14px) · `gar-entra` (grade sobe 10px) · `hud-topo-entra` (-12px de cima) · `hud-base-entra` (+12px de baixo). Nada passa de .28s; `expisca` (pisca do aviso) intacto. Backup: index.html.bak-motion.
- `prefers-reduced-motion: reduce` → `animation:none` (estado final direto): provado na raiz com emulação de reduced-motion (animationName = none, menu opacity 1).
- Auditoria: **F motion 1/2 → 0/2** (keyframes 2 → 8) · tells **3 → 2** · A/C/D/E/F todas 0.
- Prova (1440×900, local e raiz): `node --check` 15 .js ok; canvas WebGL 1440×900; 321 nós; 22 botões; garagem 8 cards; hud-topo **93px** e hud-base **224px** (idênticos ao antes → animação não mexe em layout); overflow 0; 0 pageerror. Meio do caminho (currentTime=130ms) medido no DOM: menu-in x=-2,0 · res-card y=+1,8 · pausa y=-3,1 · hud-topo y=-3,8 · hud-base y=+4,3 → **direções diferentes por papel**, não um fade só. Estado final: tudo opacity 1, transform none.
- Raiz provada: https://bancada.listerfy.com.br/ http 200, 27062 bytes, md5 `f8b8c8ce…` = local = `/_arrancada/`; fluxo clicado no ar (ENTRAR → garagem 8 cards → carro → ESC pausa → resultado VITÓRIA 6.842) com `gar-entra`/`pausa-entra`/`hud-*-entra`/`res-entra` lidos no computed style, botão CONTINUAR clicável, 0 erro de console.
- Cuidado medido: o headless com swiftshader roda a **3,4 fps** (7 quadros/2s), então animação curta aparece "parada" no screenshot — não é CSS quebrado (a garagem assentou em 3,9s e o card de pausa vai a opacity 1). Em GPU real são 60 fps.
- → Próximo: **I código** — 7 `catch(e){}` silenciosos (exposicao.js:46, hud.js:44/101, motor_worker.js:18/30/35/68) e 32 medidas mágicas de 3 dígitos; cada catch passa a registrar o motivo e seguir.

## Rodada 7 · 16/11/2026 12:10 (Brasília 08:10)
- Família: **I código** (era a única com tell restante). Dois tells fechados:
  1) **catch vazio (96)** — 10 `catch(e){}` mudos → novo `diag.js` (carregado antes de tudo na página e por `importScripts` no motor_worker): `falhou(onde, e)` grava lugar+motivo em `ARQ_DIAG.falhas()` e avisa no console, o jogo segue. Locais: carteira:gravar, cfg:ler/gravar, audio:suspender, save:apagar, evento:verde, motor:ccall/fn, fs:chdir/mkdir, render:es_render (este 1x só, para 40 blocos/s não virarem 40 avisos).
  2) **números mágicos (98)** — 32 medidas de 3 dígitos → **23 tokens nomeados** em rem no `:root` (`--larg-palco:73.75rem`=1180, `--hud-painel:14rem`=224…) e breakpoints em `em` (760→47.5em, 560→35em). Ganho real: layout herda o zoom/tamanho de fonte do usuário — e nenhum px solto sobrou.
- Auditoria: **I código 2/6 → 0/6 · TOTAL 2 → 0 tells** ("limpo"). A/C/D/E/F seguem 0.
- Achado no caminho e CORRIGIDO (era erro real): `Som.carrega` resolvia `resolve(ok, info)` — o 2º argumento de resolve é descartado pelo Promise, então a tela dizia **"SOM INDISPONÍVEL: ?"** sem motivo. Agora resolve objeto `{ok, info|erro}` e a falha tem causa (prova: `.mr` inexistente → `{ok:false, erro:".mr http 404"}`). Idem `ligaAudio`: boot em curso **não** é erro (espera até 12s em vez de alarmar), e toda falha entra no `diag`.
- Prova (1440×900 e 390×844, raiz): `node --check` 16 .js ok · 0 pageerror · canvas WebGL 1440×900/390×844 · 22 botões · 8 cards · hud-topo **93px**, hud-base **224px**, mostrador **180**, leituras **340**, leds **158**, menu **560**, botão **180**, resultado **611×439**, grade **1180** → **idênticos ao antes** em desktop e mobile; overflow 0; nós 321→**322** (só a tag do diag).
- Som provado no ar: `ctx running`, 2428 blocos renderizados, rpm vivo, **nenhum banner falso** em 10s de corrida (o teste antigo mostrava o "?"). Screenshot do HUD limpo.
- Publicado: `publicar-arrancada.sh` → raiz e `/_arrancada/` http 200, 29289 bytes, md5 `95818fbc…` = local = os dois links; `/diag.js` 200 em ambos. Backups: `index.html.pre-codigo`, `*.js.bak-codigo`.
- Próximo: família **J jogo** — (a) o canvas aparece com tarja preta nas laterais em 1440×900 (câmera/aspect, não CSS); (b) decal gigante "ARRANCADA" + comandos pintados no asfalto da largada (parece resíduo de menu na pista); (c) microcopy "som indisponível" ainda em caixa alta ocupando o centro — decidir se merece aviso de tela ou só registro.

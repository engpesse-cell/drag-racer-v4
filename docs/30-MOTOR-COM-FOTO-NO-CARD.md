# 30 — MOTOR COM FOTO NO CARD (loja) — 21/11/2026

Regra do dono: **o botão tem que ter a imagem ilustrando o que está escrito**. Motor virou item
de loja com dados próprios (`motores.json`); faltava a foto. Agora cada um dos **28 motores** tem
foto renderizada do próprio modelo 3D, e ela entra no card por `img/mini/motor_<id>.webp`.

## Caminho (ponta a ponta)

1. `/var/www/bancada/_lab/internos-lab.html?m=<id>` monta o motor com `motor-internos.js` e
   enquadra sozinho.
2. `/root/glbshot/internos_shot.py <id...>` lê o framebuffer (`gl.readPixels`) e grava
   `/root/glbshot/mot_<id>.png` (900×600). `Page.screenshot` estoura 60 s no swiftshader.
3. Conversão para card: **480×360, WebP q=84** em `img/mini/motor_<id>.webp`
   → **8 KB médio / 220 KB os 28** (o mesmo em PNG dava 55 KB cada, 1,5 MB no total).
4. `hub.js` → `montaMotor()` passa o caminho no 5º argumento de `botao()`.
   Bump sempre relendo o valor real (`hub.js?v=aro17`).

## Erros medidos (não repetir)

| Sintoma | Causa | Conserto |
|---|---|---|
| motor ocupando **28–54%** da altura | `dist = 0,8*maior/tan(14°)*1,15` | enquadrar pela silhueta |
| previsto 90% no cálculo, **40% no pixel** | 8 cantos da CAIXA não são a silhueta (canto de cilindro é vazio) | amostrar a caixa de **cada malha** e fechar no framebuffer |
| **18 de 29 cortados** na borda | aproximar 20% "no chute" | recuar até não cortar e **bisseccionar** entre corta/não corta |
| `supra` com 53% mesmo sem corte | recuava 5% por tentativa e parava longe | bisseção (foi para **87%**) |
| **Wankel renderizava VAZIO** | `f.raio`/`f.excent` ausentes no registro → `Box3` NaN | default 105/15 mm + emitir `raio`/`excent` no gerador |
| radial (layout `S`) saía **um tubo só** | `'S'` não existia em `montaBancos` | estrela de `n` bancos, todos no mesmo pino (`fase = 0`), girados `2π/n` |
| motores **todos brancos iguais** | metalness/cores parecidos | virabrequim escuro `0x76828f`, biela `0xa8b4c1`, pistão `0xdde2e8` |
| cards da mesma linha com **alturas diferentes** | título de 2 linhas empurrava o preço | `b{min-height:2.6em}` + `span{margin-top:auto}` + `grade{align-items:stretch}` |

## Prova (21/11)

- **28 motores** na loja, **28 fotos carregadas, 0 quebradas**, largura natural 480 px.
- Silhueta: **mín 81% · mediana 89% · máx 96%** da altura do quadro, **0 cortados**.
- Wankel `rx7`: 2 rotores triangulares em carcaça + came excêntrica, 1.168 tris.
- Radial 9 cilindros: 11.188 tris, curso medido **152,4 mm** = curso de ficha (divergência 0).
- 3 motores travados por nível no save de teste (xp 7000).

## Fotos dos carros (mesmo dia)

`studio_shot.py` (estúdio escondendo o mundo) fazia foto **de LADO** em carro montado no código:
`est["frente"]` estava fixo em `[1,0]`. Conserto: **sonda de orientação** — renderiza em +X e em
+Z escondendo o carro (diferença de buffer = silhueta da lataria), e o eixo da vista mais
**estreita** é o comprimento. No eixo Z o `+Z` é a **traseira** (lanternas acesas no corsa16) →
`frente = [0,-1]`. Também: pista/poste continuavam na foto quando moravam dentro de um grupo que
contém o carro → só fica visível o que desce do grupo do carro.

## Arquivos

- `/var/www/bancada/_lab/internos-lab.html` — enquadramento por silhueta + bisseção.
- `/root/glbshot/internos_shot.py` — lote por id, cache-buster por execução.
- `/root/glbshot/studio_shot.py` — foto de carro (3/4 frente) para os cards.
- `/var/www/bancada/pecas/gera-motores.py` — gerador do registro (agora com `raio`/`excent`).
- `/var/www/bancada/img/mini/motor_*.webp` — 28 cards (220 KB).

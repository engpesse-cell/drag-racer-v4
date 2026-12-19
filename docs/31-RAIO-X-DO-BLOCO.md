# 31 — Bloco do motor em RAIO X (21/11/2026)

Pedido do dono, verbatim: *"coloca o bloco/corpo do motor em raio X... o foco são os pistões e vira
brequim mas é legal ter o corpo e os compoentes tambem (meio transparente sabe)... adiciona cor e
textura, etc..."*

## 1. O que existia (e era mentira)
- `motor-xray.html` fazia o "raio x" com o **GLB do estúdio (`motor_estudio_i5.glb`) como fantasma**,
  fixo. Abria um V8 e o corpo fantasma era **o I5 de bancada**.
- `motor-internos.js` **não tinha bloco nenhum**: só pistão, biela, virabrequim e brilho de combustão
  — o mecanismo flutuava no vácuo.
- Conclusão: o corpo tinha de nascer do mesmo registro que gera os internos, senão nunca fecha.

## 2. Como ficou
`motor-internos.js` → `novoBloco()` monta a carcaça **paramétrica** (respeita `cyls`, `layout`,
`bore`, `curso`):

| peça | geometria | por quê |
|---|---|---|
| `camisa` | tubo aberto r=0,535·furo em volta de cada pistão | é o que deixa o pistão "dentro" |
| `bloco` (barris) | cilindro fechado? não: **cilindro aberto r=0,60·furo** por cilindro | barris redondos = cara de motor; caixote lido como placa |
| `bloco` (deck) | placa em cima dos barris | fecha o topo |
| `junta` | disco r=0,63·furo, 4 mm | linha de cor entre bloco e cabeçote |
| `cab` (cabeçote + tampa) | caixa 40 mm + tampa 36 mm | tampa pintada é o que dá cor ao conjunto |
| `carter` | caixa larga + panela + 2 nervuras por lado | virabrequim precisa de 2,6·R de largura |
| radial (`layout==='S'`) | **tambor** no centro, não caixa | caixa atravessava a estrela e engolia os 5 bancos |

Dois jogos de material no MESMO grupo, trocados por `setBloco('metal'|'vidro'|'off')`:
- `metal`: `MeshStandardMaterial` opaco, `map`+`bumpMap` de textura de fundição gerada em canvas
  (riscos + porosidade), cor por peça.
- `vidro`: transparente, `depthWrite:false`, `renderOrder=6`, **fresnel** em `onBeforeCompile`:
  `gl_FragColor.a *= mix(0.55, 1.7, pow(1-|dot(N,V)|, 2.3))`.
- Opacidades medidas: bloco **0,26** · camisa **0,10** · cabeçote **0,34** · cárter **0,34**.

**Padrão do `op.bloco` é `'off'`** — nada que já está no ar (motor-vivo, cards da loja) muda de cara
sem pedido. O `motor-xray.html` pede `vidro`/`metal` explicitamente.

## 3. Defeitos medidos e conserto
1. **Parecia placa solta**: cabeçote e cárter flutuavam. Causa: o cárter era posicionado em
   `CRANK_Y-(R+0,148)` e o fundo do bloco, girado 45°, ficava 0,09 m acima. Conserto: **medir
   `Box3` do bloco montado e soldar a panela no ponto mais baixo**.
2. **Virabrequim saindo para fora do cárter**: `z = 1,14·furo`. Medido: virabrequim tem **z ±0,098**
   e o bloco dava **±0,083** (corsa16) → furo de 15 mm. Conserto: `z = 2,6·R` (virabrequim é 2,4·R).
3. **Vidro invisível de frente**: com `mix(0.30, …)` a face de frente sumia e o pistão *parecia estar
   na frente* do bloco. Conserto: base 0,55.
4. **Câmera olhando pelo eixo do virabrequim** (`dir = (-0,82, 0,46, 0,62)`, -X dominante): mostrava a
   tampa do motor. Conserto: `(0,50, 0,52, 0,80)` — lateral 3/4, é aí que o V e os pistões aparecem.
5. **Bloco desligado mudava o zoom dos cards** — regressão pega por medição, não por olho:
   `Box3.setFromObject` e o amostrador de silhueta **ignoram `visible` do pai**; malha filha de grupo
   invisível continua `visible=true`. Conserto: `o.visible = (modo!=='off')` por malha e, no
   `_lab/internos-lab.html`, caixa montada só com malhas visíveis.
   Prova: card do corvette antes `(7,3,854,534) 38,7%` · depois `(7,3,854,534) 38,7%` → idêntico.
6. **Cobre virava tábua de ouro**: tampa `0xc26a12` estourava. Trocada por vermelho óxido `0x8f2d1a`.

## 4. Números finais (900×600, swiftshader)
| motor | tris |
|---|---|
| rx7 (Wankel 2 rotores) | 1.608 |
| corsa16 (linha 4) | 5.432 |
| audi_i5 | 6.744 |
| corvette (V8 7.0) | 10.728 |
| radial9 | 12.472 |

Zero erro de console. Botão do HUD alterna `vidro ↔ metal` (medido: `__estado().bloco`).

## 5. Ferramentas
- `/root/glbshot/xray_shot.py <ids>` — fotografia a página por `gl.readPixels` (Page.screenshot
  estoura 60 s com swiftshader). `--solido` para o modo metal.
- `folha_xray.png` 1620×720 — 5 motores em raio X + 1 no sólido.

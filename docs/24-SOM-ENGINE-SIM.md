# 24 — SOM DO MOTOR (engine_sim) — por que ficava mudo e como provar

Data: 21/11/2026. Medido no navegador (bancada.listerfy.com.br/antigo.html).

## As 3 causas, na ordem em que apareceram

1. **404 nos arquivos**
   `engine_sim.mr` e `themes/default.mr` não existiam no document root.
   Log do dono: `ligaAudio: motor não ficou pronto em 12s`.
   Arquivos vêm de `/root/esim-os/es/engine_sim.mr` e `/root/esim-os/assets/themes/*.mr`.

2. **`som.js` carregava tarde**
   `carrega-jogo.js` só injeta `som.js` depois; o modo moto abria antes e caía em
   `'sem Som (abra dentro do jogo)'`. Correção: `<script src="som.js">` estático no `antigo.html`.

3. **`es_load` travava (a causa silenciosa)**
   O wasm pré-carrega a biblioteca em **`/es`** (`/es/engine_sim.mr`, `types/`, `objects/`,
   `part-library/`, `sound-library/`...), mas o script principal roda em **`/assets`** e importa
   `engine_sim.mr` relativo → procurava `/assets/engine_sim.mr`, que não existe no preload.
   Resultado: `es_load` nunca retornava, sem erro, sem mensagem.
   Correção: em `motor_worker.js`, antes do `es_load`, copiar a árvore `/es` → `/assets`
   (`copiaEsParaAssets()`). Vale para carro e moto.

## Prova (números, não impressão)

- `ready` do motor: **4.271 ms** (módulo 83 ms, mr 10 ms, load 3.202 ms, aquece 721 ms).
- Nome do motor reconhecido: `Suzuki Hayabusa I4`, 4 cilindros.
- Página real: `Som.estado()` → `pronto:true`, `rodando:true`, `pela:"som-worklet"`, **735 blocos** renderizados.

## Como medir de novo

Página de bancada: `https://bancada.listerfy.com.br/_qa_worker.html` — sobe o worker real e
imprime `ready`/`block`/pcm. No jogo, no console:

```js
Som.estado()   // pronto, rodando, blocos, nivel, pela, diag
```

## Pitfall

Não adianta só copiar `.mr` para o servidor: o import é resolvido dentro do FS do wasm,
não por HTTP. O que manda é o caminho **virtual** (`/es` vs `/assets`).

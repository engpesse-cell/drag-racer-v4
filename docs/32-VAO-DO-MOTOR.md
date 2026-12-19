# 32 — VÃO DO MOTOR no corpo do carro (`vaos-motor.js`) — 21/11/2026

Pedido do dono: *"a posição do motor tem que ficar correta nos veiculos"* e *"avisa o responsavel
pelas modelagens pra especificar a posição do motor nos carros"*.

## Quem especifica
**Palco (#arte)** — dono das modelagens. Escreve `/var/www/bancada/vaos-motor.js`, arquivo de DADO,
só dele. **Caixa (#sistemas)** lê e grava `vaoMotor` na ficha `carros/<id>.js` e monta o grupo de
internos. Um número só: o do palco, porque foi medido no corpo. Dois cargos medindo = dois números e
o motor no lugar errado.

## Formato da entrada
```js
corsa16: {
  x: 0.65, y: 0.52, z: 0.00, ang: 0, esc: 0.90,     // referencial LOCAL da malha
  eixoLongo: 'x', frente: '+x',
  eixoDianteiro: { x: 1.05, y: 0.29, fonte: 'medido' },
  dNose: 1.081, dAxle: 0.40,                        // do para-choque e do eixo dianteiro
  folgas: { frente: .773, tras: 2.382, cima: .639, baixo: .043, esq: .471, dir: .471 },
  dentro: true, fonte: 'medido'
}
```

## Dois portões — os dois por número
1. **POSIÇÃO**: centro do vão entre **0,30 e 0,50 m atrás do eixo dianteiro** (motor dianteiro
   longitudinal). Em distância do para-choque, a janela é `balanço … balanço+0,60 m`, com
   `balanço = (comprimento − entre_eixos)/2`. Para o corsa16 (3,73 / 2,44): **0,645 a 1,245 m do bico**.
2. **CAIXA**: caixa do motor (0,495 × 0,495 × 0,540 m com `esc 0,90`) dentro do corpo com
   **≥ 0,02 m nos 6 eixos** — medida por raycast do ponto em ±comprimento, ±Y e ±lateral contra a
   geometria do próprio corpo.

**"Cabe" não é "está no lugar".** O 1º `corsa16` do palco passou o portão 2 com 6/6 verdes e estava
**1,1 m atrás** do cofre: no meio da cabine sobra espaço, então a caixa cabia lindamente no lugar
errado. Sempre os dois portões.

## Armadilhas medidas (21/11)
- **Sinal do referencial**: eu disse ao palco "frente = +X, logo motor em x negativo". Neste GLB o eixo
  dianteiro fica em **x ≈ +1,05**, então *atrás do eixo* continua sendo **x positivo**. Motor em x
  negativo = motor no banco de trás. O número certo é **x = +0,65**.
- **Raycast pega geometria interna**: no corvette e na ferrari o raio bate em berço/coxim/parede de
  fogo e devolve folga **negativa** em cima/baixo. Precisa filtrar por material de painel exterior.
- **Roda fundida no corpo**: no `corsa-b` não há nó com `wheel|tyre|rim|roda`; o eixo dianteiro não sai
  por nome. Sai por bbox + faixa medida (`+1,05…+1,16`) e o `dAxle` fica em faixa.
- **Escala**: o GLB do corsa mede **3,641 m** contra **3,73 m** da ficha (2,4% menor); o jogo escala por
  `comprimento / L`. Medir sempre no modelo, nunca na ficha.
- **Ferrari é V8 central-traseiro**: o vão fica **atrás da cabine**. A regra "atrás do eixo dianteiro"
  não vale para ele — `dAxle` medido a partir do eixo **traseiro**.

## Estado em 21/11 12:16
| carro | portão 1 (posição) | portão 2 (caixa) | consumível |
|---|---|---|---|
| corsa16 | OK — 0,40 m atrás do eixo, 1,081 m do bico | OK — 6/6, mínimo 0,043 (assoalho) | **sim** |
| corvette | pendente (eixo em Z não medido) | reprovado — cima −0,104 / baixo −0,180 | não |
| ferrari | pendente (vão atrás da cabine) | reprovado — baixo −0,177 | não |

## Ferramentas
`/root/glbshot/studio_shot.py <id> "#B3121B"` e `/root/glbshot/xray_shot.py [--solido] <id>` — os dois
tiram frame por `gl.readPixels` (no swiftshader `Page.screenshot` estoura 60 s).

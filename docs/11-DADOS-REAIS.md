# 11 — REGRA DOS DADOS REAIS (ordem do dono, 17/11)

**Tudo é real: fabricante real, modelo real, imagem real, especificação real e preço real.**
Vale para o carro, para a peça da loja, para o ambiente e para o personagem. Nada de
fabricante inventado, modelo fictício, número sem fonte ou preço chutado.

Motivo: o jogo é privado, entre amigos — licença de marca não é bloqueio (decisão do
dono). O que dá credibilidade ao jogo é o jogador reconhecer o carro e a peça.

## O que isso muda em cada área

### 1. Carros
- Fabricante e modelo reais, com ano/geração quando muda a ficha
  (ex.: **Chevrolet Corvette C6 Z06 2006-2013**, motor LS7).
- **Ficha de fonte**: potência, torque, peso, câmbio, relação final, pneus, Cd e área
  vêm do fabricante ou de medição — e o arquivo do carro guarda a fonte.
- **Curva de torque medida**, não desenhada a olho. Motor sem curva medida não entra
  jogável (a tela diz que falta).
- O catálogo atual tem **entradas inventadas** (marcas/modelos fictícios do kit) — elas
  saem ou viram ficha real com fonte. Um carro sem ficha real é reprovado.

### 2. Loja e preparação
- Peça de **marca real**: Garrett, BorgWarner, Holley, Edelbrock, Mishimoto, Brembo,
  Tilton, Exedy, ACT, ARP, K&N, AEM, TiAL, Turbosmart, Wilwood, Strange, Moser…
- Cada peça tem **especificação real** (vazão do turbo, medida do corpo de borboleta,
  diâmetro do coletor, kg da mola, torque de aperto) e **ganho declarado pelo
  fabricante**, não por nós.
- **Preço real de mercado** (novo e usado), com data e fonte da cotação.
- Peça que não existe em catálogo real não entra.

### 3. Arte
- Imagem de **modelo real**, com o **emblema do fabricante visível** — é o que faz o
  jogador reconhecer o carro. Saiu a regra de "sem marca na imagem".
- O que continua proibido: **marca inventada**, emblema deformado, texto de interface
  dentro da imagem (botão, título, HUD seguem em DOM).
- Critério novo do checklist: "o carro é reconhecivelmente o modelo certo?" — chassi,
  farol, grade, proporção.

### 4. Ambiente e personagem
- Ambiente pode ser alusivo, mas pista, distância e equipamento (árvore de largada,
  cronômetro, placar) seguem especificação real do esporte.
- Personagem pode ser fictício — é elenco, não produto.

## Consequência imediata (o que precisa ser feito)

1. **Auditar o catálogo**: quantos dos 21 carros têm ficha real com fonte? Os inventados
   saem ou são substituídos. Preciso da lista com "real / inventado / falta fonte".
2. **Auditar a loja**: as peças do laboratório (`pecas/catalogos.js`) são reais? Nome,
   spec e preço com fonte?
3. **Arte**: os próximos lotes pedem modelo real + emblema; some o negativo "no logo".
4. **Biblioteca de imagens**: cada ambiente/fase pede o carro real daquele contexto
   (Rota 66 = Mustang; Tóquio = Skyline/Supra; Dubai = hipercarro real; Saara = 4x4 real).

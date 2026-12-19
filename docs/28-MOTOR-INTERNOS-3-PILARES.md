# 28 — MOTOR 3D: OS 3 PILARES (21/11/2026)

Ordem do dono: revisar os modelos de motor, nivel "primeiro modelo genérico" — basta respeitar
**quantidade de cilindros, formato e movimento dos pistões**, e ser leve.

## Onde mora
- `motor-internos.js` — construtor único, paramétrico: `construirInternos({motor:'<carroId>'})`
  ou `construirInternos({cyls,bore,stroke,layout,angV,plano}`).
  Fichas em `INTERNOS_SPEC` (uma por carro) + `internosFicha(id)` + `internosLista()`.
- Animação: `G.userData.setAngulo(thetaRad, rpm)`. Crank gira `theta`; pistão segue a biela
  clássica: `y = R cos a + sqrt(ROD^2 - (R sin a)^2)`, `a = theta + fase`.
- Consumo: `motor-vivo.html?m=<carroId>` e `motor-xray.html?m=<carroId>`; sem `?m=` leem
  `arrancada.save.v3` (`sv.carro`) do jogo.

## Os 3 pilares (medidos, não olhados)
1. **Quantidade**: `cyls` da ficha = número de pistões gerados.
2. **Formato**: `layout` I / V(`angV`) / B (boxer ±90°) / R (Wankel). Bancos são grupos
   rotacionados sobre o eixo X do virabrequim; a matemática da biela é sempre a mesma por banco.
3. **Movimento**: curso medido no JS (min/max do pistão em 360°) tem de bater com o curso de
   fábrica. Script: `internos_shot.py` (mede os 21 e fotografa por readPixels).

## Números do dia (21/11)
21 motores, 0 divergência de curso, 29–113 malhas e 2,5 k–10 k triângulos por motor
(V8 LS7 = 9.952 tri; V-twin = 2.536; Wankel 2 rotores = 120 tri).

## Armadilhas
- **mm × 1000**: a ficha é em mm; passo/cx em metros é `bore * MM * 1.15`. Sem o `MM` o motor
  saía 482 m de comprimento e a câmera ia para 1.378 m.
- **Carcaça do estúdio**: `motor_v8_estudio.glb` e `motor_estudio_i5.glb` são blocos fixos.
  Boxer/6 em linha dentro do bloco do I5 escondiam os pistões → mostrar sem carcaça
  (`shellOk` em `motor-vivo.html`) e reenquadrar (lente 46 mm, pousar no piso).
- **Metalness alto** (0,82–0,95) deixava tudo preto dentro da carcaça escura: 0,42–0,60.
- **Não** voltar a decidir layout por `/v8/i.test(location.search)` — era o que fazia todo
  carro aparecer como V8 5.7 de catálogo.

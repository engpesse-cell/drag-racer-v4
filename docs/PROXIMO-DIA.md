# ARRANCADA · estado ao fim do dia 18/11/2026 (retomada)

## Onde o jogo está publicado
- **Raiz** `https://bancada.listerfy.com.br/` = **layout novo** (entrada, modo, concessionária, garagem,
  loja, staging, corrida demo, resultado, perfil público, desafio, evento). 0 erro de console, 0 404.
- **`/antigo.html`** = layout antigo (o do Lexus azul), preservado.
- **`/_arrancada/`** = motor de jogo real (three.js + engine_sim + som), intacto.

## Decisões travadas hoje
1. **MVP é 3D**, não 2D. O jogo já tem `pista.js` (set com arquibancada instanciada), `cameras.js`
   (lateral, cockpit, takes), 9 carrocerias e física. O desvio para 2D foi cancelado.
2. **Cenário do MVP** = a pista oficial com plateia (a que aparece na pré-corrida) + o visual de rua
   original do tutorial com a 458.
3. **Moeda = Cr (crédito)**, sem moeda de país. Está aplicado no layout novo.
4. **Moeda/handle**: perfil público social (garagem, peças, coroas, presença) — implementado no protótipo.
5. **Anúncio é passivo e opcional**: nunca trava corrida, nunca no meio do fluxo, só vídeo recompensado.
   Onde entra: desconto na inscrição de campeonato, entrada no Car Show, créditos.
6. **Sem "Rafa"**: token `{jogador}` no roteiro; o nome vem da entrada. Já ligado no jogo.
7. **Chefes são gente séria com vício de racha** (vida dupla), e o Sheik Rashid fechá os Emirados com a
   filha Selma como porteira.
8. **Nunca rodar `gltf-transform optimize` nos originais**: ele junta tudo em 2 nós e mata a edição.

## O que está pronto
- **19 telas** medidas em 678×322 e 1600×900 (0 overflow, 0 console, 0 404).
- **Roteiro completo**: 8 países, 18 retas, 55 adversários, 8 chefes, olheiros, falas antes/vitória/
  derrota/reencontro, flags de progressão. Dados em `proto-2026/dados/{campanha,capitulos,chefes,mundo}.json`
  (138 KB).
- **Arte**: 8 carros × 2 vistas + sprites + 9 pinturas, 40 peças, 6 aros, 3 postos, 3 frentistas, 3 bombas,
  12 retratos, 5 faixas de parallax, arte de final. Pacote webp ~0,84 MB para os carros.
- **Corsa 1.6 8v jogável no motor**: `carros/corsa16.js` com ficha GM real (92 cv @ 5.600, 127 Nm @ 2.800,
  980 kg, F17 WR final 4,188), curva ancorada nos pontos reais e marcada como estimada; modelo HD
  (707k→140k tri) com arte de vitrine renderizada do próprio modelo.
- **Conta Google**: reaproveitar o client OAuth do GymCrush (`869256619588-...apps.googleusercontent.com`).

## O que falta (ordem do caminho crítico)
1. **Rodas separadas** no Corsa HD (manter os 75 nós, agrupar por material `tire`/`rim`, pivô no cubo) —
   ~4 h. Sem isso não gira roda nem existe loja de roda.
2. **Matriz de customização** (nomear nós, zonas de pintura, âncoras de asa/splitter/saia/escape) — 4–6 h.
3. **Integrar o HUD novo na cena 3D real** (trocar `demo.js` pelo snapshot do motor) — primeiro marco.
4. **Capítulo 1 · Brasil** (3 retas, 10 corridas, flags, diálogos) — 45 h.
5. **Servidor**: ranking por pista, desafio por link, validação por re-simulação do log de inputs — 80 h.
6. **Duelo ao vivo** (WebSocket de sala; carros não interagem, então só sincronia de relógio) — 40 h.

## Armadilhas que já custaram tempo hoje
- `carros.json` tem **duas listas**: `vitrine` (o que a garagem desenha) e `carros` (física). Carro novo
  precisa entrar **nas duas** e também em `curvas.json` (a garagem tira HP/NM de lá).
- Navegador servindo `carros.json` do cache faz o carro "não existir" — cache-buster já aplicado nos
  fetches de `garagem-dom.js`.
- `trimesh.simplify_quadric_decimation` **destrói** malha com material; usar gltf-transform.
- `--compress meshopt` exige decoder no navegador; para render local, `--compress false`.
- FLUX não obedece "fundo preto puro": recortar piso por luminância e usar `mix-blend-mode: screen`.
- Marcação de pista se desenha em código (traço 3 m / vão 6 m = 192 px / 384 px a 64 px/m).

## Custo do dia
- Placa A40: ~2h20 no total, ≈ US$ 1,40. **Pod parado** ao fim do dia. Nenhum cron de jogo ativo.

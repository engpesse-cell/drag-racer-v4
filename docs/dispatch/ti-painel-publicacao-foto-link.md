**DESPACHO — 2 itens de tela do painel (Publicação e Foto por link)** (Oráculo -> T.i, 16/12/2026)

Perguntas do dono (16/12). O lado da API já está no ar e medido; falta o painel.

**A) Escolher o imóvel e o canal (inclusive Facebook Marketplace)**
- Contrato pronto: `POST https://apis.listerfy.com.br/publicacao/v1/imovel/{id}/canais`
  com `{"canais": ["chavesnamao","grupozap","facebook_marketplace","site_proprio"]}` (vazio = todos).
- Testado 16/12: ficha com `canais=["grupozap"]` aparece só no `feed/vrsync.xml`; com `[]` volta
  para os dois feeds. `GET /publicacao/v1/imoveis?canal=...` filtra a lista.
- Facebook Marketplace **não tem API de anúncio** (só parceria aprovada): o caminho é kit pronto por
  imóvel em `GET /publicacao/v1/kit-facebook?chave=` — título, preço, descrição, cidade/bairro,
  fotos e link, para copiar e colar (172 kits no demo 16/12).
- Pedido no painel: na ficha/acervo, marcar os canais por imóvel e chamar esse endpoint.

**B) Mobiliar foto por link**
- Contrato pronto: `POST https://apis.listerfy.com.br/cleanerfy/v1/faxina` com
  `{"urls": ["https://..."], "modo": "mobiliar"}` e header `X-API-Key`.
- Testado 16/12 ponta a ponta: baixou a foto do link e criou o job `67d0bc357038` (1,9 crédito).
  A foto de teste era fachada; o modelo recusou com motivo ("não é ambiente interno vazio") — correto.
- Falta no painel (tela "Foto do imóvel"): um campo "ou cole o link da foto" que chama esse mesmo
  endpoint em vez do upload. O engine já aceita `urls`; nada de extensão de Safari do lado do cliente.
- Limite medido: site do dono 200 (home com 9 imagens), portal VivaReal 403 a partir deste IP.

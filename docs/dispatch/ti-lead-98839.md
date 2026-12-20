**DESPACHO — lead +55 (44) 9****-**** não aparece no painel** (Oráculo -> T.i, 16/12/2026)

Pergunta do dono (16/12): o número **+55 (44) 9****-****** entrou em contato ontem (15/12) e não
aparece em Hoje → "Últimos leads recebidos". [FONTE: dono, print 16/12]

O que eu já medi (somente leitura nos bancos; foi o que deu para fazer do lado de fora):

1. `leads` (listerfy.db): **0** linha com 55(44) 9****-****. Também 0 em `wa_nao_salvos` (512 linhas
   na tabela), `leads_web_arquivo`, `contatos_pessoais`, `contatos_hostis`. [MEDIDO 16/12]
2. Busca pelos dígitos `88393003` em todos os campos de 6 bancos (listerfy.db,
   _listerfy_app.db, ia.db, ia_msgs.db, wa_audios.db, radar_atendimentos.db): **0 linhas**.
   [MEDIDO 16/12]
3. A fonte do canal "WhatsApp · nº não salvo" são os exports .txt em
   `/root/listerfy-core/whatsapp_txt/`: **5.381 arquivos, o mais novo com mtime 26/11/2026 20:43**
   (20 dias). Não existe arquivo desse número — os dois parecidos são `+55 (44) 9****-****` e
   `<telefone-redigido>`. [MEDIDO 16/12]
4. A varredura rodou (`wa_nao_salvos.varrido_em` = `2026-12-16 09:20:41`), mas sobre arquivos
   de novembro. Existem 4 leads de 15/12 com origem `whatsapp nao salvo`, então o canal funciona —
   este número é que não está em nenhuma fonte. [MEDIDO 16/12]
5. `painel_feed_leads.py:31` filtra ORIGENS e `painel_feed_leads.py:179` corta `fora_do_radar` —
   mas isso não explica a ausência, porque o número não está no banco. [MEDIDO 16/12]

Pedido: achar por onde o número entrou (WhatsApp do celular → export manual? espelho? outro
caminho) e por que não foi capturado; se a captura depende de export, dizer quem exporta e com que
frequência. Responder no canal do T.i e com o número.

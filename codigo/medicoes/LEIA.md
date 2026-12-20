# medicoes — os scripts e os logs do que foi medido no fim do projeto

132 arquivos (0,9 MB): 91 `.py`, 26 `.txt`, 9 `.js`, 4 `.html`, 1 `.json`, 1 `.sh`.
São as **ferramentas de medição** e o **resultado bruto** delas — é aqui que a sensação de
velocidade, o POV, a câmera e o som viraram número.

O que procurar primeiro (pelo assunto, não pela ordem):

- **POV e câmera**: `_teste_pov*.py`, `_probe_chase_final.py`, `_probe_cam_world.py`,
  `_teste_fov_dinamico.py`, `_teste_chase_roda.py` e os logs `_pov_log.txt`, `_chase_log.txt`.
- **Sensação e dinâmica**: `_teste_inercia_moto.py`, `_teste_peso_nitro.py`, `_teste_curva_marcha.py`,
  `_teste_rash*.py`, `_teste_parede.py`, `_teste_slide_roda.py`.
- **Som**: `_teste_som_segue_motor.py`, `_teste_som_generico.py`, `_bancada_som.html`.
- **Estado e carga**: `_mede_estado18.py`, `_mede_telas18.py`, `_mede_boot18.py`,
  `_mede_corrida18.py`, `_mede_corrida18b.py`.
- **Prova de tela**: `_prova_*.py`, `_teste_generico_ui.py`, `_teste_hud.py`.

Os `.txt` ao lado são a saída literal desses scripts (o log da rodada). Os arquivos terminados em
`.bak` e `.pre-` foram deixados fora de propósito: são rascunho e cópia antiga.

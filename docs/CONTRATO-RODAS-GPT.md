Reading additional input from stdin...
OpenAI Codex v0.169.0
--------
workdir: /tmp
model: gpt-6.1-sol
provider: openai
approval: never
sandbox: read-only
reasoning effort: none
reasoning summaries: none
session id: 01a1ea16-6548-78e0-865b-fbd4da9a1d16
--------
user
Continue a consultoria do jogo DRAG RACER V4. Responda em português, direto, sem introdução, e SÓ os dois itens abaixo (o resto já foi respondido).

1) O que eu não estou vendo na tese de 'carroceria sem roda, roda e pneu como peças separadas'? Pense em: recorte de caixa de roda casado com aro máximo, cambagem, curso de suspensão encostando no pneu, offset ET, freio (disco/pinça) que hoje está embutido na roda, para-lama e sombra.

2) CONTRATO DE ASSET, campo por campo, com nome e unidade. Para cada frente:
   a) CARROCERIA: quais campos ela obriga a declarar (âncoras de montagem por eixo, raio máximo de pneu que cabe, curso de suspensão, ET máximo, massa, centro de gravidade...).
   b) RODA (aro): campos do aro.
   c) PNEU: campos do pneu (medida, composto, curva de aderência, janela térmica, massa, inércia).
   d) FREIO: onde ele mora (na roda ou na carroceria) e por quê.
   Formato: lista de campos por frente, com unidade e faixa típica. Nada de prosa.
codex
Vou conferir o contexto disponível do DRAG RACER V4 e as referências técnicas para fechar os campos e as faixas.

web search: 
web search: site.wheel-size.com wheel offset ET explained positive negative ...
mcp: codex_apps/drag_racer_v4.visao_do_jogo started
mcp: codex_apps/drag_racer_v4.visao_do_jogo (failed)
MCP tool call requires approval, but approval policy is never
codex
1) **Pontos cegos da separação**

- **Caixa de roda × aro:** o recorte limita o **envelope externo do pneu**, não o diâmetro nominal do aro. Aro maior pode manter o mesmo diâmetro externo com perfil menor.
- **Compatibilidade combinada:** raio máximo e ET máximo isolados não resolvem; validar diâmetro externo × largura × ET × cambagem × esterço × suspensão.
- **Cambagem:** inclina aro e pneu juntos; altera folga superior, posição lateral e contato com o solo. Sprite lateral simplesmente achatado não representa essa geometria.
- **Suspensão:** testar compressão e extensão completas, inclusive combinadas com esterço e cambagem. Reservar espaço para deformação lateral e crescimento do pneu em velocidade.
- **ET:** declarar intervalo mínimo/máximo e convenção de sinal; ET positivo desloca o centro da roda para dentro. Espaçador reduz o ET efetivo: `ET_efetivo = ET_aro − espessura_espaçador`. [Referência de offset](https://assets.ecstuning.com/edoc/PDF_12846_Understanding_Wheel_Offset_Ver_2.pdf).
- **Freio embutido na arte:** separar disco e pinça antes de reutilizar a roda. Disco gira com o cubo; pinça acompanha a manga de eixo, sem girar com a roda.
- **Encaixe do freio:** diâmetro do aro não garante passagem da pinça; conferir perfil interno do barril e verso dos raios. [Referência de conferência Brembo](https://www.racetechnologies.com/node/3527).
- **Para-lama:** preservar borda frontal, interior da caixa e máscaras de oclusão independentes; roda precisa desaparecer corretamente atrás da carroceria.
- **Sombra:** separar sombra da carroceria, oclusão da caixa e contato do pneu; atualizar contato com altura da suspensão e deformação.
- **Arte lateral:** largura, ET e cambagem exigem projeção coerente ou variantes; deslocamento horizontal na imagem lateral representa posição longitudinal, não offset.
- **Física:** raio de rolamento altera relação final efetiva; massa e inércia alteram aceleração. Não contabilizar aro, pneu e freio novamente na massa da carroceria.

2) **CONTRATO DE ASSET**

- **Convenções comuns**
  - `schema_version` — inteiro; `1…N`.
  - `asset_id` — identificador; único.
  - `coordinate_system` — enum; `X=frente, Y=esquerda, Z=cima`.
  - `origin` — referência; carroceria no solo entre eixos; peças no centro do eixo de rotação.
  - `geometry_unit` — enum; `mm`.
  - `render_asset_id` — referência; imagem/malha.
  - `render_scale` — px/mm para sprites; único por projeção.
  - `render_pivot_px` — `[x,y]`, px; dentro dos limites da imagem.
  - `view_id` — enum; lateral esquerda/direita e demais vistas suportadas.
  - `collision_envelope_id` — referência; volume geométrico, separado da arte.
  - **Faixas abaixo:** referências iniciais propostas para carros de rua/preparados; exceções por categoria.

- **a) CARROCERIA — carro-base sem aro, pneu e freio**
  
  | Campo | Unidade | Faixa típica / domínio |
  |---|---|---|
  | `wheelbase` | mm | 2.000–3.200 |
  | `axles[].axle_id` | enum | dianteiro, traseiro |
  | `axles[].hub_mount_left/right` | `[x,y,z]`, mm | posição por lado; derivada do veículo |
  | `axles[].hub_orientation_left/right` | quaternion, adimensional | norma 1 |
  | `axles[].hub_face_spacing` | mm | 1.200–1.900; distância entre faces, não bitola dos pneus |
  | `axles[].bolt_count` | inteiro | 4–6 |
  | `axles[].bolt_circle_diameter` | mm | 98–140 |
  | `axles[].hub_pilot_diameter` | mm | 54–75 |
  | `axles[].tire_radius_max_static` | mm | 270–400; filtro inicial |
  | `axles[].tire_width_max_static` | mm | 165–355; filtro inicial |
  | `axles[].wheelhouse_envelope_id` | referência | volume livre completo da caixa |
  | `axles[].suspension_obstacle_envelope_id` | referência | amortecedor, mola, braços e manga |
  | `axles[].suspension_bump_max` | mm | 30–120 a partir da posição estática |
  | `axles[].suspension_droop_max` | mm | 20–100 a partir da posição estática |
  | `axles[].hub_pose_curve` | mm + ° por mm de curso | tabela de posição e orientação durante o curso |
  | `axles[].camber_adjustment_range` | ° | −5 a +1; negativo = topo para dentro |
  | `axles[].steering_angle_range` | ° | dianteiro: aproximadamente ±25–40; traseiro: 0 ou específico |
  | `axles[].et_allowed_range` | mm | −30 a +60; filtro condicionado à largura |
  | `axles[].spacer_thickness_max` | mm | 0–30 |
  | `axles[].tire_body_clearance_min` | mm | 10–20; proposta de margem do jogo |
  | `axles[].brake_mount_interface_id` | referência | interface da manga/cubo |
  | `axles[].fender_variant_id` | referência | original, alargado ou recortado |
  | `axles[].wheelhouse_background_id` | referência | interior escuro independente |
  | `axles[].fender_occlusion_mask_id` | referência | máscara por vista |
  | `base_mass_excluding_wheel_tire_brake` | kg | 600–1.800 |
  | `base_center_of_mass` | `[x,y,z]`, mm | X/Y conforme distribuição; Z: 350–650 |
  | `base_inertia_tensor` | kg·m² | matriz simétrica positiva; calculada por veículo |
  | `body_shadow_asset_id` | referência | sombra independente das rodas |

- **b) RODA — somente aro**
  
  | Campo | Unidade | Faixa típica / domínio |
  |---|---|---|
  | `bead_seat_diameter` | pol | 13–22 |
  | `bead_seat_width` | pol | 4–13 |
  | `outer_flange_diameter` | mm | medido na geometria; maior que o diâmetro nominal |
  | `overall_width` | mm | medida total incluindo bordas |
  | `offset_et` | mm | −30 a +60 |
  | `bolt_count` | inteiro | 4–6 |
  | `bolt_circle_diameter` | mm | 98–140 |
  | `center_bore_diameter` | mm | 54–80 |
  | `fastener_seat_type` | enum | cônico, esférico, plano |
  | `bead_profile` | enum | perfil homologado para o pneu |
  | `brake_clearance_envelope_id` | referência | barril interno + verso dos raios |
  | `mass` | kg | 4–18 por aro |
  | `spin_inertia` | kg·m² | 0,08–0,80; calculada na geometria |
  | `load_rating` | kg por roda | 400–1.000 |
  | `material` | enum | aço, alumínio, magnésio, compósito |
  | `rotation_axis_local` | vetor unitário | eixo do cubo |
  | `mirror_policy` | enum | espelhável, variantes esquerda/direita |
  | `tire_occlusion_mask_id` | referência | bordas que cobrem o talão |
  | `spoke_transparency_mask_id` | referência | vãos que revelam disco e pinça |

- **c) PNEU**
  
  | Campo | Unidade | Faixa típica / domínio |
  |---|---|---|
  | `size_system` | enum | métrico, diâmetro×largura de competição |
  | `section_width_nominal` | mm | 145–355 |
  | `aspect_ratio` | % | 25–80; nulo quando não aplicável |
  | `bead_seat_diameter` | pol | 13–22 |
  | `approved_rim_width_range` | pol | aproximadamente 4–13; específico por pneu |
  | `reference_rim_width` | pol | largura usada nas dimensões declaradas |
  | `section_width_actual` | mm | 145–380; na largura de referência |
  | `outer_radius_unloaded` | mm | 250–420 |
  | `loaded_radius_curve` | entradas N/bar; saída mm | tabela por carga e pressão |
  | `rolling_radius_curve` | entradas N/bar/km/h; saída mm | tabela independente do raio visual |
  | `radial_growth_curve` | km/h → mm | 0–30; dependente da construção |
  | `lateral_deflection_curve` | N → mm | 0–30; dependente da construção |
  | `construction` | enum | radial, diagonal |
  | `compound_id` | enum/ID | rua, semisslick, slick, drag |
  | `surface_grip_curves` | enum de superfície → curva | asfalto seco/molhado e superfícies do jogo |
  | `longitudinal_mu_curve` | slip adimensional → μ adimensional | slip 0–1; μ de pico proposto: 0,6–2,0 |
  | `lateral_mu_curve` | ângulo de deriva ° → μ adimensional | 0–20°; μ conforme composto/superfície |
  | `combined_slip_model_id` | referência | elipse ou mapa de aderência combinada |
  | `load_sensitivity_curve` | N → multiplicador adimensional | aproximadamente 0,6–1,2 |
  | `temperature_grip_curve` | °C → multiplicador adimensional | domínio proposto: −10 a 150 |
  | `temperature_optimal_window` | °C | rua: 20–70; competição: 50–110; calibrar por composto |
  | `pressure_operating_range` | bar manométrico | 0,7–3,0; específico por construção |
  | `pressure_grip_curve` | bar → multiplicador adimensional | calibrada dentro do intervalo permitido |
  | `heat_capacity` | J/K | 5.000–30.000 |
  | `cooling_coefficient` | W/K | 5–100; parâmetro inicial de calibração |
  | `wear_rate_curve` | condições → fração/s | ≥0; calibrada por composto |
  | `mass` | kg | 5–18 por pneu |
  | `spin_inertia` | kg·m² | 0,3–1,8; calculada ou medida |
  | `vertical_stiffness` | N/mm | 80–350 |
  | `load_rating` | kg por pneu | 300–1.000 |
  | `speed_rating` | km/h | 160–350; específico do pneu |
  | `directionality` | enum | simétrico, assimétrico, direcional |
  | `deformation_profile_id` | referência | perfil visual por carga/pressão |
  | `contact_shadow_profile_id` | referência | sombra por carga, altura e vista |

- **d) FREIO — asset independente, instalado no conjunto cubo/manga vinculado ao carro**
  - **Disco:** filho rotativo do cubo; acompanha esterço e suspensão.
  - **Pinça:** filha da manga; acompanha esterço e suspensão, sem rotação de rodagem.
  - **Motivo:** troca de aro preserva o freio; compatibilidade depende do espaço interno do aro; massa e inércia permanecem separadas.

  | Campo | Unidade | Faixa típica / domínio |
  |---|---|---|
  | `mount_interface_id` | referência | compatível com cubo/manga |
  | `axle_compatibility` | enum | dianteiro, traseiro, ambos |
  | `disc_outer_diameter` | mm | 220–420 |
  | `disc_thickness` | mm | 10–40 |
  | `disc_hat_offset` | mm | 15–80; relativo à face de montagem |
  | `disc_mass` | kg | 3–15 |
  | `disc_spin_inertia` | kg·m² | 0,02–0,25 |
  | `caliper_mass` | kg | 1–6 |
  | `caliper_mount_pose` | mm + quaternion | posição/orientação na manga |
  | `caliper_clearance_envelope_id` | referência | volume completo da pinça |
  | `wheel_clearance_min` | mm | 3–5; proposta inicial, validar por kit |
  | `piston_count` | inteiro | 1–8 |
  | `effective_piston_area` | mm² | 1.000–8.000; convenção hidráulica explícita |
  | `effective_friction_radius` | mm | 80–180 |
  | `pad_mu_temperature_curve` | °C → μ adimensional | μ aproximadamente 0,25–0,65 |
  | `brake_torque_pressure_curve` | bar → N·m | entrada 0–150; saída por conjunto |
  | `thermal_capacity` | J/K | 1.500–10.000 por conjunto |
  | `cooling_coefficient` | W/K | 5–150; parâmetro inicial |
  | `operating_temperature_window` | °C | 0–800; específico de material/pastilha |
  | `fade_multiplier_curve` | °C → adimensional | 0–1 |
  | `disc_render_asset_id` | referência | disco separado, rotativo |
  | `caliper_render_asset_id` | referência | pinça separada, sem giro de rodagem |
tokens used
21,846
1) **Pontos cegos da separação**

- **Caixa de roda × aro:** o recorte limita o **envelope externo do pneu**, não o diâmetro nominal do aro. Aro maior pode manter o mesmo diâmetro externo com perfil menor.
- **Compatibilidade combinada:** raio máximo e ET máximo isolados não resolvem; validar diâmetro externo × largura × ET × cambagem × esterço × suspensão.
- **Cambagem:** inclina aro e pneu juntos; altera folga superior, posição lateral e contato com o solo. Sprite lateral simplesmente achatado não representa essa geometria.
- **Suspensão:** testar compressão e extensão completas, inclusive combinadas com esterço e cambagem. Reservar espaço para deformação lateral e crescimento do pneu em velocidade.
- **ET:** declarar intervalo mínimo/máximo e convenção de sinal; ET positivo desloca o centro da roda para dentro. Espaçador reduz o ET efetivo: `ET_efetivo = ET_aro − espessura_espaçador`. [Referência de offset](https://assets.ecstuning.com/edoc/PDF_12846_Understanding_Wheel_Offset_Ver_2.pdf).
- **Freio embutido na arte:** separar disco e pinça antes de reutilizar a roda. Disco gira com o cubo; pinça acompanha a manga de eixo, sem girar com a roda.
- **Encaixe do freio:** diâmetro do aro não garante passagem da pinça; conferir perfil interno do barril e verso dos raios. [Referência de conferência Brembo](https://www.racetechnologies.com/node/3527).
- **Para-lama:** preservar borda frontal, interior da caixa e máscaras de oclusão independentes; roda precisa desaparecer corretamente atrás da carroceria.
- **Sombra:** separar sombra da carroceria, oclusão da caixa e contato do pneu; atualizar contato com altura da suspensão e deformação.
- **Arte lateral:** largura, ET e cambagem exigem projeção coerente ou variantes; deslocamento horizontal na imagem lateral representa posição longitudinal, não offset.
- **Física:** raio de rolamento altera relação final efetiva; massa e inércia alteram aceleração. Não contabilizar aro, pneu e freio novamente na massa da carroceria.

2) **CONTRATO DE ASSET**

- **Convenções comuns**
  - `schema_version` — inteiro; `1…N`.
  - `asset_id` — identificador; único.
  - `coordinate_system` — enum; `X=frente, Y=esquerda, Z=cima`.
  - `origin` — referência; carroceria no solo entre eixos; peças no centro do eixo de rotação.
  - `geometry_unit` — enum; `mm`.
  - `render_asset_id` — referência; imagem/malha.
  - `render_scale` — px/mm para sprites; único por projeção.
  - `render_pivot_px` — `[x,y]`, px; dentro dos limites da imagem.
  - `view_id` — enum; lateral esquerda/direita e demais vistas suportadas.
  - `collision_envelope_id` — referência; volume geométrico, separado da arte.
  - **Faixas abaixo:** referências iniciais propostas para carros de rua/preparados; exceções por categoria.

- **a) CARROCERIA — carro-base sem aro, pneu e freio**
  
  | Campo | Unidade | Faixa típica / domínio |
  |---|---|---|
  | `wheelbase` | mm | 2.000–3.200 |
  | `axles[].axle_id` | enum | dianteiro, traseiro |
  | `axles[].hub_mount_left/right` | `[x,y,z]`, mm | posição por lado; derivada do veículo |
  | `axles[].hub_orientation_left/right` | quaternion, adimensional | norma 1 |
  | `axles[].hub_face_spacing` | mm | 1.200–1.900; distância entre faces, não bitola dos pneus |
  | `axles[].bolt_count` | inteiro | 4–6 |
  | `axles[].bolt_circle_diameter` | mm | 98–140 |
  | `axles[].hub_pilot_diameter` | mm | 54–75 |
  | `axles[].tire_radius_max_static` | mm | 270–400; filtro inicial |
  | `axles[].tire_width_max_static` | mm | 165–355; filtro inicial |
  | `axles[].wheelhouse_envelope_id` | referência | volume livre completo da caixa |
  | `axles[].suspension_obstacle_envelope_id` | referência | amortecedor, mola, braços e manga |
  | `axles[].suspension_bump_max` | mm | 30–120 a partir da posição estática |
  | `axles[].suspension_droop_max` | mm | 20–100 a partir da posição estática |
  | `axles[].hub_pose_curve` | mm + ° por mm de curso | tabela de posição e orientação durante o curso |
  | `axles[].camber_adjustment_range` | ° | −5 a +1; negativo = topo para dentro |
  | `axles[].steering_angle_range` | ° | dianteiro: aproximadamente ±25–40; traseiro: 0 ou específico |
  | `axles[].et_allowed_range` | mm | −30 a +60; filtro condicionado à largura |
  | `axles[].spacer_thickness_max` | mm | 0–30 |
  | `axles[].tire_body_clearance_min` | mm | 10–20; proposta de margem do jogo |
  | `axles[].brake_mount_interface_id` | referência | interface da manga/cubo |
  | `axles[].fender_variant_id` | referência | original, alargado ou recortado |
  | `axles[].wheelhouse_background_id` | referência | interior escuro independente |
  | `axles[].fender_occlusion_mask_id` | referência | máscara por vista |
  | `base_mass_excluding_wheel_tire_brake` | kg | 600–1.800 |
  | `base_center_of_mass` | `[x,y,z]`, mm | X/Y conforme distribuição; Z: 350–650 |
  | `base_inertia_tensor` | kg·m² | matriz simétrica positiva; calculada por veículo |
  | `body_shadow_asset_id` | referência | sombra independente das rodas |

- **b) RODA — somente aro**
  
  | Campo | Unidade | Faixa típica / domínio |
  |---|---|---|
  | `bead_seat_diameter` | pol | 13–22 |
  | `bead_seat_width` | pol | 4–13 |
  | `outer_flange_diameter` | mm | medido na geometria; maior que o diâmetro nominal |
  | `overall_width` | mm | medida total incluindo bordas |
  | `offset_et` | mm | −30 a +60 |
  | `bolt_count` | inteiro | 4–6 |
  | `bolt_circle_diameter` | mm | 98–140 |
  | `center_bore_diameter` | mm | 54–80 |
  | `fastener_seat_type` | enum | cônico, esférico, plano |
  | `bead_profile` | enum | perfil homologado para o pneu |
  | `brake_clearance_envelope_id` | referência | barril interno + verso dos raios |
  | `mass` | kg | 4–18 por aro |
  | `spin_inertia` | kg·m² | 0,08–0,80; calculada na geometria |
  | `load_rating` | kg por roda | 400–1.000 |
  | `material` | enum | aço, alumínio, magnésio, compósito |
  | `rotation_axis_local` | vetor unitário | eixo do cubo |
  | `mirror_policy` | enum | espelhável, variantes esquerda/direita |
  | `tire_occlusion_mask_id` | referência | bordas que cobrem o talão |
  | `spoke_transparency_mask_id` | referência | vãos que revelam disco e pinça |

- **c) PNEU**
  
  | Campo | Unidade | Faixa típica / domínio |
  |---|---|---|
  | `size_system` | enum | métrico, diâmetro×largura de competição |
  | `section_width_nominal` | mm | 145–355 |
  | `aspect_ratio` | % | 25–80; nulo quando não aplicável |
  | `bead_seat_diameter` | pol | 13–22 |
  | `approved_rim_width_range` | pol | aproximadamente 4–13; específico por pneu |
  | `reference_rim_width` | pol | largura usada nas dimensões declaradas |
  | `section_width_actual` | mm | 145–380; na largura de referência |
  | `outer_radius_unloaded` | mm | 250–420 |
  | `loaded_radius_curve` | entradas N/bar; saída mm | tabela por carga e pressão |
  | `rolling_radius_curve` | entradas N/bar/km/h; saída mm | tabela independente do raio visual |
  | `radial_growth_curve` | km/h → mm | 0–30; dependente da construção |
  | `lateral_deflection_curve` | N → mm | 0–30; dependente da construção |
  | `construction` | enum | radial, diagonal |
  | `compound_id` | enum/ID | rua, semisslick, slick, drag |
  | `surface_grip_curves` | enum de superfície → curva | asfalto seco/molhado e superfícies do jogo |
  | `longitudinal_mu_curve` | slip adimensional → μ adimensional | slip 0–1; μ de pico proposto: 0,6–2,0 |
  | `lateral_mu_curve` | ângulo de deriva ° → μ adimensional | 0–20°; μ conforme composto/superfície |
  | `combined_slip_model_id` | referência | elipse ou mapa de aderência combinada |
  | `load_sensitivity_curve` | N → multiplicador adimensional | aproximadamente 0,6–1,2 |
  | `temperature_grip_curve` | °C → multiplicador adimensional | domínio proposto: −10 a 150 |
  | `temperature_optimal_window` | °C | rua: 20–70; competição: 50–110; calibrar por composto |
  | `pressure_operating_range` | bar manométrico | 0,7–3,0; específico por construção |
  | `pressure_grip_curve` | bar → multiplicador adimensional | calibrada dentro do intervalo permitido |
  | `heat_capacity` | J/K | 5.000–30.000 |
  | `cooling_coefficient` | W/K | 5–100; parâmetro inicial de calibração |
  | `wear_rate_curve` | condições → fração/s | ≥0; calibrada por composto |
  | `mass` | kg | 5–18 por pneu |
  | `spin_inertia` | kg·m² | 0,3–1,8; calculada ou medida |
  | `vertical_stiffness` | N/mm | 80–350 |
  | `load_rating` | kg por pneu | 300–1.000 |
  | `speed_rating` | km/h | 160–350; específico do pneu |
  | `directionality` | enum | simétrico, assimétrico, direcional |
  | `deformation_profile_id` | referência | perfil visual por carga/pressão |
  | `contact_shadow_profile_id` | referência | sombra por carga, altura e vista |

- **d) FREIO — asset independente, instalado no conjunto cubo/manga vinculado ao carro**
  - **Disco:** filho rotativo do cubo; acompanha esterço e suspensão.
  - **Pinça:** filha da manga; acompanha esterço e suspensão, sem rotação de rodagem.
  - **Motivo:** troca de aro preserva o freio; compatibilidade depende do espaço interno do aro; massa e inércia permanecem separadas.

  | Campo | Unidade | Faixa típica / domínio |
  |---|---|---|
  | `mount_interface_id` | referência | compatível com cubo/manga |
  | `axle_compatibility` | enum | dianteiro, traseiro, ambos |
  | `disc_outer_diameter` | mm | 220–420 |
  | `disc_thickness` | mm | 10–40 |
  | `disc_hat_offset` | mm | 15–80; relativo à face de montagem |
  | `disc_mass` | kg | 3–15 |
  | `disc_spin_inertia` | kg·m² | 0,02–0,25 |
  | `caliper_mass` | kg | 1–6 |
  | `caliper_mount_pose` | mm + quaternion | posição/orientação na manga |
  | `caliper_clearance_envelope_id` | referência | volume completo da pinça |
  | `wheel_clearance_min` | mm | 3–5; proposta inicial, validar por kit |
  | `piston_count` | inteiro | 1–8 |
  | `effective_piston_area` | mm² | 1.000–8.000; convenção hidráulica explícita |
  | `effective_friction_radius` | mm | 80–180 |
  | `pad_mu_temperature_curve` | °C → μ adimensional | μ aproximadamente 0,25–0,65 |
  | `brake_torque_pressure_curve` | bar → N·m | entrada 0–150; saída por conjunto |
  | `thermal_capacity` | J/K | 1.500–10.000 por conjunto |
  | `cooling_coefficient` | W/K | 5–150; parâmetro inicial |
  | `operating_temperature_window` | °C | 0–800; específico de material/pastilha |
  | `fade_multiplier_curve` | °C → adimensional | 0–1 |
  | `disc_render_asset_id` | referência | disco separado, rotativo |
  | `caliper_render_asset_id` | referência | pinça separada, sem giro de rodagem |

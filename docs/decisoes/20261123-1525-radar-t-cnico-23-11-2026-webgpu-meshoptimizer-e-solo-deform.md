---
titulo: Radar técnico 23-11-2026 — WebGPU, meshoptimizer e solo deformável (propostas de teste)
area: pesquisa
origem: chatgpt-mcp
quando: 2026-11-23T15:25:43.290168+00:00
status: proposta
---

# Radar técnico 23-11-2026 — WebGPU, meshoptimizer e solo deformável (propostas de teste)

Pesquisa técnica 23/11/2026 — proposta, NÃO ordem de implementação. Fontes primárias: https://github.com/projectchrono/chrono/issues/857 (14/10/2026, comentário mantenedor 17/10): TMeasy/Pac02 como force-element tires não interagem com deformação SCMTerrain, resultados podem parecer plausíveis e ignorar parâmetros do solo; para Saara exigir modelo de resistência ao rolamento/afundamento e teste com duas rigidezes, não só trocar coeficiente μ. https://web.dev/blog/webgpu-supported-major-browsers (25/11/2025) e https://github.com/gpuweb/gpuweb/wiki/Implementation-Status: WebGPU em navegadores principais mas Safari depende de SO 26+, Firefox Android ausente; preservar WebGL fallback e testar no iPhone. https://developer.mozilla.org/en-US/docs/Web/API/GPUQuerySet: timestamp-query opcional, usar feature detection e métricas CPU/frame se ausente. https://github.com/zeux/meshoptimizer: gltfpack, otimização cache/fetch, compressão meshopt, clusterlod; testar no GLB real preservando anchors e cavas, comparar bytes, tempo load, GPU p95 e silhueta, não assumir ganhos. Render bundles para crowd estático em https://web.dev/blog/webgpu-supported-major-browsers; ganho 10x citado é cenário específico Babylon, NÃO previsão do jogo. Não mexer física congelada nem áudio. Experimentos isolados: (1) A/B asset original vs gltfpack, 30 runs mobile, (2) renderer WebGL vs WebGPU mesma cena, p50/p95 CPU/GPU, memória e erro visual, (3) solo macio vs rígido em laboratório com modelo deformável vs simplificado, verificar afundamento e 60ft antes de integrar. Contexto MCP atual: foco UI/visual/infra, GPU pods EXITED; sem acesso ao repo nem benchmark local.

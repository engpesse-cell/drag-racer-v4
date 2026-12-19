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
session id: 01a1eabc-4b3e-7d30-905c-a6101bfcca37
--------
user
Consultoria DRAG RACER V4. Responda em português, em lista, com FÓRMULAS e números, sem introdução.

O DONO pediu um LABORATÓRIO DE INÉRCIA bem simples para lapidar mecânica: inércia, comportamento da suspensão, partículas (fumaça), e a função de BURNOUT (freio + acelerador ao mesmo tempo). Ele reclamou no jogo: 'inércia do carro pra trás e o carro embicando pra frente', 'só câmbio automático', 'sem som'.

O laboratório será uma página separada (HTML+canvas 2D, sem three.js) com sliders e leituras numéricas.

Entregue:
1) MODELO MÍNIMO de inércia longitudinal: equações (força motriz, arrasto, resistência de rolagem, transferência de carga, aceleração), com unidades e valores típicos para um carro de 1.395 kg RWD de 280 Nm.
2) PITCH (embicar/agachar): modelo de 1 grau de liberdade (mola+amortecedor) para o ângulo de arfagem; fórmula de theta(t), frequência natural, amortecimento, e valores típicos (Hz, zeta, graus por g).
3) TRANSFERÊNCIA DE CARGA: fórmula com altura do CG e entre-eixos, e como ela aparece nas rodas dianteira/traseira (kg).
4) BURNOUT (freio + acelerador): condição física para a roda traseira patinar com freio aplicado, como calcular o escorregamento, e o que deve acontecer com a temperatura/atrito e a fumaça ao longo do tempo.
5) PARTÍCULAS de fumaça: quantas partículas, taxa de emissão, vida, tamanho, cor e como amarrar ao escorregamento (não à velocidade).
6) Quais SLIDERS o laboratório deve ter (nome, faixa, unidade, valor padrão) para lapidar tudo isso rápido.
7) Quais LEITURAS numéricas mostrar na tela (nome, unidade) para o dono comparar com a sensação.
8) Os 5 erros de simulação que fazem o carro parecer 'de papel' e como evitar.
codex
Vou conferir as fórmulas e os valores de referência para manter o laboratório simples e fisicamente coerente.
web search: 
web search: site.mathworks.com vehicle body longitudinal load transfer slip ratio tire ...
mcp: codex_apps/drag_racer_v4.visao_do_jogo started
mcp: codex_apps/drag_racer_v4.visao_do_jogo (failed)
MCP tool call requires approval, but approval policy is never
web search: 
web search: https://www.mathworks.com/help/sdl/ref/tireroadinteractionmagicformula.html
codex
1. **Modelo mínimo de inércia longitudinal**

   - Página independente em **HTML + canvas 2D**, com carro visto de lado, rodas, CG, vetores de força e gráficos dos últimos **10 s**. Os valores abaixo são **pontos de partida para calibração**, não medições de um veículo específico.
   - Convenções: \(x>0\) para frente; \(a_x>0\) acelerando; \(\theta>0\) levantando o nariz. Trabalhar internamente em **m, s, kg, N e rad**.
   - Parâmetros iniciais:

     | Parâmetro | Valor |
     |---|---:|
     | Massa \(m\) | 1.395 kg |
     | Gravidade \(g\) | 9,81 m/s² |
     | Torque máximo \(T_e\) | 280 Nm |
     | Relação de 1ª \(i_g\) | 3,20 |
     | Diferencial \(i_d\) | 4,10 |
     | Eficiência \(\eta\) | 0,90 |
     | Raio efetivo \(r\) | 0,31 m |
     | Entre-eixos \(L\) | 2,65 m |
     | Altura do CG \(h\) | 0,55 m |
     | Peso estático dianteiro/traseiro | 55% / 45% |
     | \(C_d\), área frontal \(A\), ar \(\rho\) | 0,32; 2,10 m²; 1,225 kg/m³ |
     | Rolagem \(C_{rr}\) | 0,015 |

   - Torque no eixo traseiro e força motriz **solicitada**:

     \[
     T_d=u_aT_e(\mathrm{RPM})\,i_gi_d\eta,\qquad F_{\mathrm{sol}}=\frac{T_d}{r}
     \]

     Com acelerador \(u_a=1\) e motor no pico:

     \[
     T_d=3.306\ \mathrm{Nm},\qquad F_{\mathrm{sol}}=10.666\ \mathrm N
     \]

     **280 Nm é o pico**, não um torque constante em qualquer RPM.

   - Arrasto e resistência de rolagem, para movimento para frente:

     \[
     F_{\mathrm{ar}}=\tfrac12\rho C_dAv^2,\qquad
     F_{\mathrm{rr}}=C_{rr}mg=205\ \mathrm N
     \]

     A **100 km/h**: \(F_{\mathrm{ar}}\approx318\ \mathrm N\). Em movimento reverso, as resistências mudam de sinal para sempre se oporem ao movimento.

   - Aceleração e integração:

     \[
     ma_x=F_{x,r}+F_{x,f}-F_{\mathrm{ar}}-F_{\mathrm{rr}}
     \]

     \[
     v_{n+1}=v_n+a_x\Delta t,\qquad x_{n+1}=x_n+v_{n+1}\Delta t
     \]

     \(F_{x,r}\) e \(F_{x,f}\) são as forças reais dos pneus sobre o carro, incluindo frenagem. **Não descontar o torque de freio novamente nessa equação.**

   - Sem patinagem, \(F_{x,r}\approx F_{\mathrm{sol}}\); com patinagem, usar a curva do pneu do item 4. Com \(\mu=1\), transferência quase estática e baixa velocidade:

     \[
     a_x=\frac{\mu(0,45mg)-F_{\mathrm{rr}}}{m(1-\mu h/L)}
     \approx5,38\ \mathrm{m/s^2}=0,55g
     \]

     Portanto, os **10.666 N solicitados excedem a aderência** disponível.
   - Física a **120 Hz**: \(\Delta t=1/120\ \mathrm s\); desenho via `requestAnimationFrame`, com interpolação. Ao parar, resolver equilíbrio estático: resistência de rolagem não pode fazer o carro começar a andar para trás. [Referência de dinâmica longitudinal](https://www.mathworks.com/help/sdl/ref/vehiclebody.html).

2. **Pitch: arfagem com 1 grau de liberdade**

   - Modelo mínimo, desacoplado da carga vertical dinâmica:

     \[
     I_y\ddot\theta+c_\theta\dot\theta+k_\theta\theta=mh\,a_x(t)
     \]

     \(I_y\): kg·m²; \(k_\theta\): Nm/rad; \(c_\theta\): Nm·s/rad. Aqui o momento \(mh\,a_x\) é uma aproximação de calibração; não representa detalhes de anti-squat, anti-dive ou geometria da suspensão.

   - Frequência e amortecimento:

     \[
     \omega_n=\sqrt{\frac{k_\theta}{I_y}},\qquad
     f_n=\frac{\omega_n}{2\pi},\qquad
     \zeta=\frac{c_\theta}{2\sqrt{k_\theta I_y}}
     \]

   - Padrão coerente:

     \[
     I_y=2.500,\quad f_n=1,50\ \mathrm{Hz},\quad\zeta=0,70
     \]

     \[
     k_\theta=222.066\ \mathrm{Nm/rad},\quad
     c_\theta=32.987\ \mathrm{Nm\,s/rad}
     \]

   - Para um degrau \(a_x=a_0\), partindo de repouso, com \(0<\zeta<1\):

     \[
     \theta_\infty=\frac{mh a_0}{k_\theta},\qquad
     \omega_d=\omega_n\sqrt{1-\zeta^2}
     \]

     \[
     \theta(t)=\theta_\infty\left[
     1-e^{-\zeta\omega_nt}
     \left(\cos\omega_dt+
     \frac{\zeta}{\sqrt{1-\zeta^2}}\sin\omega_dt\right)\right]
     \]

     Essa fórmula vale para o degrau; no jogo, integrar a EDO com a aceleração variável.

   - Sensibilidade resultante:

     \[
     S_\theta=\frac{mhg}{k_\theta}\frac{180}{\pi}
     =1,94^\circ/g
     \]

     A \(+0,5g\): nariz sobe **0,97°**; a \(-0,5g\): nariz desce **0,97°**. Faixas úteis: **1–2 Hz**, \(\zeta=0,5–0,9\), **1–3°/g**. Assentamento aproximado: \(4/(\zeta\omega_n)=0,61\ \mathrm s\).

   - No canvas, manter os contatos dos pneus no chão e girar **a carroceria**. Para CG centralizado visualmente, \(0,97^\circ\) representa aproximadamente **±22 mm** nas extremidades separadas por 2,65 m. [Referência de suspensão e arfagem](https://www.mathworks.com/help/simulink/slref/automotive-suspension.html).

3. **Transferência de carga**

   - Aproximação quase estática, pista plana, sem aerodinâmica vertical:

     \[
     \Delta F_z=\frac{ma_xh}{L}
     \]

     \[
     F_{z,f}=0,55mg-\Delta F_z,\qquad
     F_{z,r}=0,45mg+\Delta F_z
     \]

   - Para mostrar “kg nas rodas”, converter força para **massa equivalente**:

     \[
     \Delta m=\frac{\Delta F_z}{g}
     =m\frac{a_x}{g}\frac hL
     \]

     | Situação | Transferência | Eixo dianteiro | Eixo traseiro |
     |---|---:|---:|---:|
     | Parado | 0 kg | 767,3 kg | 627,8 kg |
     | Acelerando \(+0,5g\) | 144,8 kg para trás | 622,5 kg | 772,5 kg |
     | Freando \(-0,5g\) | 144,8 kg para frente | 912,0 kg | 483,0 kg |

   - Em linha reta e piso simétrico, dividir cada eixo por **2** para obter cada roda.
   - **Não somar outra transferência calculada pelo ângulo visual.** Neste laboratório, a carga é quase estática e o pitch tem sua própria resposta temporal. Um modelo de suspensão vertical completo exigiria calcular as cargas pelas forças da suspensão.
   - Num burnout realmente parado, \(a_x\approx0\): não aplicar transferência proporcional ao acelerador ou à RPM. [Referência de cargas nos eixos](https://www.mathworks.com/help/sdl/ref/vehiclebody.html).

4. **Burnout: freio + acelerador simultâneos**

   - Manter duas entradas independentes \(u_a,u_b\in[0,1]\). O freio não pode cancelar automaticamente o acelerador.
   - Dinâmica do conjunto traseiro, com torques somados nas duas rodas:

     \[
     J_r\dot\omega=T_d-T_{b,r}-rF_{x,r}
     \]

     Padrão inicial: \(J_r=6\ \mathrm{kg\,m^2}\), incluindo inércia equivalente da transmissão no modelo simplificado.

   - Para iniciar patinagem com o carro inicialmente parado:

     \[
     T_d>T_{b,r}+r\mu_sF_{z,r}
     \]

     Para o carro permanecer parado, o eixo dianteiro precisa segurar a força traseira:

     \[
     F_{x,r}\le
     \min\left(\frac{T_{b,f,\max}}r,\ \mu_sF_{z,f}\right)
     \]

   - Exemplo com cargas estáticas, \(\mu_s=1\), \(\mu_{\mathrm{desl}}=0,8\):
     - \(F_{z,r}=6.158\ \mathrm N\).
     - Freio total **3.000 Nm**, distribuição **80% dianteira**: capacidade dianteira **2.400 Nm**, traseira **600 Nm**.
     - Início: \(3.306>600+0,31(6.158)=2.509\ \mathrm{Nm}\).
     - Patinando: \(F_{x,r}\approx0,8(6.158)=4.927\ \mathrm N\).
     - Capacidade dianteira: \(\min(7.742;\,7.527)=7.527\ \mathrm N\). Portanto, **pode sustentar o burnout parado**.

   - Escorregamento longitudinal regularizado:

     \[
     v_s=r\omega-v,\qquad
     \kappa=\frac{r\omega-v}{\max(|v|,v_\varepsilon)},
     \quad v_\varepsilon=0,5\ \mathrm{m/s}
     \]

     Mostrar \(100\kappa\%\). Em burnout parado, pode superar **100%**; mostrar também \(v_s\), que continua interpretável em baixa velocidade.

   - Curva simples para o pneu:

     \[
     F_{x,r}=F_{z,r}\mu(T)
     \sin\left[
     C\arctan\{B\kappa-E(B\kappa-\arctan B\kappa)\}
     \right]
     \]

     Início seco: \(B=10,\ C=1,9,\ E=0,97,\ \mu=1\). Incluir um ramo de aderência estática próximo de zero: com \(\omega=0\), o torque de freio se ajusta até sua capacidade, sem inverter artificialmente a roda. [Referência da curva e da regularização de slip](https://www.mathworks.com/help/sdl/ref/tireroadinteractionmagicformula.html).

   - Temperatura efetiva dos dois pneus traseiros:

     \[
     P_{\mathrm{slip}}=|F_{x,r}v_s|,\qquad
     C_T\dot T=\chi P_{\mathrm{slip}}-H(T-T_{\mathrm{amb}})
     \]

     Padrões **fenomenológicos para o jogo**: \(C_T=12.000\ \mathrm{J/K}\), \(\chi=0,70\), \(H=80\ \mathrm{W/K}\), \(T_{\mathrm{amb}}=25^\circ C\). Com **50 kW** de slip, aquecimento inicial: **2,9°C/s**.

   - Curva térmica inicial, interpolada linearmente:

     | \(T\) | 25°C | 80°C | 160°C |
     |---|---:|---:|---:|
     | \(\mu(T)\) de pico | 0,90 | 1,05 | 0,75 |

     Aquecer melhora aderência até a faixa ótima; superaquecimento reduz. Essa curva precisa ser calibrada para o pneu escolhido. A fumaça cresce com **potência dissipada e temperatura**, e a emissão cessa quando termina o slip.

   - Incluir limitador de RPM e acoplamento simplificado de embreagem/conversor: o motor não pode fornecer 280 Nm indefinidamente com rodas travadas nem acelerar as rodas sem limite.

5. **Partículas de fumaça**

   - Pool de **600 partículas**, compartilhado pelas duas rodas traseiras; padrão máximo de **180 partículas/s por roda**.
   - Por roda \(i\), usar sua potência \(P_i=|F_{x,i}v_{s,i}|\):

     \[
     q_i=q_{\max}
     \operatorname{clamp}\left(\frac{P_i}{25.000},0,1\right)
     \operatorname{clamp}\left(\frac{T_i-60}{40},0,1\right)
     \operatorname{clamp}\left(\frac{|v_{s,i}|-1}{4},0,1\right)
     \]

     Os limiares são **artísticos**, ajustáveis. Carro parado com rodas girando emite; carro rápido rolando sem slip não emite.

   - Vida: **0,8–1,6 s**, padrão **1,2 s**. Emissão máxima média: \(360\times1,2=432\) partículas vivas.
   - Diâmetro: **0,08–0,15 m** ao nascer, crescendo até **0,5–0,9 m**.
   - Cor: cinza claro **RGB(190,190,190)**, com variação ±15; opacidade máxima **0,18** por partícula.
   - Ao longo da vida normalizada \(u=t/\text{vida}\):

     \[
     d(u)=d_0+(d_1-d_0)u,\qquad
     \alpha(u)=\alpha_0\sin(\pi u)
     \]

   - Nascimento no contato pneu–pista; subida **0,3–0,8 m/s**, dispersão horizontal **±0,4 m/s**, vento ajustável. Ao soltar acelerador, partículas existentes continuam subindo e desaparecem.
   - Emissão independente do FPS: acumular \(q_i\Delta t\), emitir a parte inteira e preservar a fração.

6. **Sliders do laboratório**

   | Nome | Faixa | Unidade | Padrão |
   |---|---:|---|---:|
   | Acelerador | 0–100 | % | 0 |
   | Freio | 0–100 | % | 0 |
   | Massa | 900–2.000 | kg | 1.395 |
   | Torque máximo | 100–600 | Nm | 280 |
   | Relação da marcha selecionada | 0,70–4,50 | — | 3,20 |
   | Diferencial | 2,50–5,00 | — | 4,10 |
   | Eficiência | 0,75–0,98 | — | 0,90 |
   | Raio do pneu | 0,25–0,38 | m | 0,31 |
   | Altura do CG | 0,30–0,80 | m | 0,55 |
   | Entre-eixos | 2,20–3,20 | m | 2,65 |
   | Peso estático dianteiro | 40–65 | % | 55 |
   | \(C_dA\) | 0,40–1,00 | m² | 0,672 |
   | Rolagem \(C_{rr}\) | 0,005–0,030 | — | 0,015 |
   | Multiplicador de aderência | 0,30–1,50 | — | 1,00 |
   | Inércia rotacional traseira \(J_r\) | 2–15 | kg·m² | 6 |
   | Capacidade total de freio | 0–6.000 | Nm | 3.000 |
   | Distribuição dianteira do freio | 50–100 | % | 80 |
   | Inércia de pitch \(I_y\) | 1.500–4.000 | kg·m² | 2.500 |
   | Frequência de pitch | 0,70–2,50 | Hz | 1,50 |
   | Amortecimento \(\zeta\) | 0,20–1,20 | — | 0,70 |
   | Temperatura inicial — no reset | 20–160 | °C | 25 |
   | Capacidade térmica traseira \(C_T\) | 5–30 | kJ/K | 12 |
   | Resfriamento \(H\) | 20–200 | W/K | 80 |
   | Emissão máxima por roda | 0–300 | partículas/s | 180 |
   | Vida média da fumaça | 0,30–2,00 | s | 1,20 |
   | Escala de tamanho da fumaça | 0,50–2,00 | × | 1 |
   | Opacidade máxima | 0,03–0,35 | — | 0,18 |
   | Temperatura de início da fumaça | 30–120 | °C | 60 |
   | Vento horizontal | −5–5 | m/s | 0 |

   - Derivar \(k_\theta\) e \(c_\theta\) de \(I_y,f_n,\zeta\); mostrar **°/g** como leitura para evitar parâmetros contraditórios.
   - Controles adicionais: **manual/automático**, marcha **N/1/2/3/4/5/R**, subir/descer marcha, pausa, passo único, reset e presets **arrancada / frenagem / burnout**.
   - Áudio ligado/desligado e volume **0–100%, padrão 50%**: motor ligado à RPM, derrapagem ligada ao slip e som de troca ligado ao evento da marcha. Inicializar áudio após interação do usuário.

7. **Leituras numéricas na tela**

   | Leitura | Unidade |
   |---|---|
   | Tempo e passo físico | s / ms |
   | Posição e velocidade real | m / km/h |
   | Aceleração longitudinal | m/s² e g |
   | Marcha, RPM e torque do motor | — / rpm / Nm |
   | Torque motriz e de freio por eixo | Nm |
   | Força solicitada e força real de tração | N |
   | Arrasto e rolagem | N |
   | Rotação das rodas traseiras | rpm |
   | Velocidade periférica \(r\omega\) | km/h |
   | Slip \(\kappa\) e velocidade de slip \(v_s\) | % / m/s |
   | Cargas por eixo e roda | N e kg equivalentes |
   | Transferência longitudinal | kg equivalentes |
   | Ângulo e velocidade de pitch | ° / °/s |
   | Frequência, amortecimento e sensibilidade | Hz / — / °/g |
   | Temperatura e aderência atual | °C / — |
   | Potência dissipada nos pneus | kW |
   | Emissão e partículas vivas | partículas/s / quantidade |

   - Gráficos simultâneos de **aceleração, pitch, slip e temperatura**, com janela de **10 s**. Indicadores: **aderindo / patinando / travado**, burnout ativo e áudio ativo.

8. **Cinco erros que fazem o carro parecer “de papel”**

   1. **Alterar velocidade diretamente pelo pedal.**  
      Evitar `v = acelerador × vmax`. Integrar \(a=F/m\). Soltar o acelerador reduz força; a velocidade continua e decai pelas resistências.

   2. **Pitch invertido ou instantâneo.**  
      Usar \(\theta>0\) para nariz subindo e verificar o sinal da rotação no canvas. Aceleração positiva levanta a frente; frenagem abaixa. Integrar mola e amortecedor: com o padrão, \(0,5g\) gera aproximadamente **0,97°**, com acomodação em **0,61 s**.

   3. **Confundir RPM da roda com velocidade do carro.**  
      Integrar \(\omega\) e \(v\) separadamente. Resolver aderência, carga e freios. Isso permite **\(v=0\)** com **\(r\omega>0\)** no burnout, sem mover o carro artificialmente.

   4. **Física dependente do FPS e mau tratamento do repouso.**  
      Usar passo fixo de **8,33 ms**, equilíbrio estático e denominador de slip regularizado. Comparar execução a **30/60/120 FPS**: o mesmo comando deve produzir praticamente a mesma trajetória.

   5. **Feedback desconectado da física.**  
      Fumaça segue dissipação por slip; motor segue RPM; pneu segue escorregamento; troca segue marcha. Disponibilizar câmbio manual. Esses vínculos corrigem diretamente as sensações de **“só automático”**, **“sem som”** e carro sem peso.

   - A consulta ao briefing conectado do DRAG RACER V4 foi bloqueada pela política de aprovação da ferramenta; os números acima usam as premissas fornecidas e parâmetros explícitos de calibração.
tokens used
27,877
1. **Modelo mínimo de inércia longitudinal**

   - Página independente em **HTML + canvas 2D**, com carro visto de lado, rodas, CG, vetores de força e gráficos dos últimos **10 s**. Os valores abaixo são **pontos de partida para calibração**, não medições de um veículo específico.
   - Convenções: \(x>0\) para frente; \(a_x>0\) acelerando; \(\theta>0\) levantando o nariz. Trabalhar internamente em **m, s, kg, N e rad**.
   - Parâmetros iniciais:

     | Parâmetro | Valor |
     |---|---:|
     | Massa \(m\) | 1.395 kg |
     | Gravidade \(g\) | 9,81 m/s² |
     | Torque máximo \(T_e\) | 280 Nm |
     | Relação de 1ª \(i_g\) | 3,20 |
     | Diferencial \(i_d\) | 4,10 |
     | Eficiência \(\eta\) | 0,90 |
     | Raio efetivo \(r\) | 0,31 m |
     | Entre-eixos \(L\) | 2,65 m |
     | Altura do CG \(h\) | 0,55 m |
     | Peso estático dianteiro/traseiro | 55% / 45% |
     | \(C_d\), área frontal \(A\), ar \(\rho\) | 0,32; 2,10 m²; 1,225 kg/m³ |
     | Rolagem \(C_{rr}\) | 0,015 |

   - Torque no eixo traseiro e força motriz **solicitada**:

     \[
     T_d=u_aT_e(\mathrm{RPM})\,i_gi_d\eta,\qquad F_{\mathrm{sol}}=\frac{T_d}{r}
     \]

     Com acelerador \(u_a=1\) e motor no pico:

     \[
     T_d=3.306\ \mathrm{Nm},\qquad F_{\mathrm{sol}}=10.666\ \mathrm N
     \]

     **280 Nm é o pico**, não um torque constante em qualquer RPM.

   - Arrasto e resistência de rolagem, para movimento para frente:

     \[
     F_{\mathrm{ar}}=\tfrac12\rho C_dAv^2,\qquad
     F_{\mathrm{rr}}=C_{rr}mg=205\ \mathrm N
     \]

     A **100 km/h**: \(F_{\mathrm{ar}}\approx318\ \mathrm N\). Em movimento reverso, as resistências mudam de sinal para sempre se oporem ao movimento.

   - Aceleração e integração:

     \[
     ma_x=F_{x,r}+F_{x,f}-F_{\mathrm{ar}}-F_{\mathrm{rr}}
     \]

     \[
     v_{n+1}=v_n+a_x\Delta t,\qquad x_{n+1}=x_n+v_{n+1}\Delta t
     \]

     \(F_{x,r}\) e \(F_{x,f}\) são as forças reais dos pneus sobre o carro, incluindo frenagem. **Não descontar o torque de freio novamente nessa equação.**

   - Sem patinagem, \(F_{x,r}\approx F_{\mathrm{sol}}\); com patinagem, usar a curva do pneu do item 4. Com \(\mu=1\), transferência quase estática e baixa velocidade:

     \[
     a_x=\frac{\mu(0,45mg)-F_{\mathrm{rr}}}{m(1-\mu h/L)}
     \approx5,38\ \mathrm{m/s^2}=0,55g
     \]

     Portanto, os **10.666 N solicitados excedem a aderência** disponível.
   - Física a **120 Hz**: \(\Delta t=1/120\ \mathrm s\); desenho via `requestAnimationFrame`, com interpolação. Ao parar, resolver equilíbrio estático: resistência de rolagem não pode fazer o carro começar a andar para trás. [Referência de dinâmica longitudinal](https://www.mathworks.com/help/sdl/ref/vehiclebody.html).

2. **Pitch: arfagem com 1 grau de liberdade**

   - Modelo mínimo, desacoplado da carga vertical dinâmica:

     \[
     I_y\ddot\theta+c_\theta\dot\theta+k_\theta\theta=mh\,a_x(t)
     \]

     \(I_y\): kg·m²; \(k_\theta\): Nm/rad; \(c_\theta\): Nm·s/rad. Aqui o momento \(mh\,a_x\) é uma aproximação de calibração; não representa detalhes de anti-squat, anti-dive ou geometria da suspensão.

   - Frequência e amortecimento:

     \[
     \omega_n=\sqrt{\frac{k_\theta}{I_y}},\qquad
     f_n=\frac{\omega_n}{2\pi},\qquad
     \zeta=\frac{c_\theta}{2\sqrt{k_\theta I_y}}
     \]

   - Padrão coerente:

     \[
     I_y=2.500,\quad f_n=1,50\ \mathrm{Hz},\quad\zeta=0,70
     \]

     \[
     k_\theta=222.066\ \mathrm{Nm/rad},\quad
     c_\theta=32.987\ \mathrm{Nm\,s/rad}
     \]

   - Para um degrau \(a_x=a_0\), partindo de repouso, com \(0<\zeta<1\):

     \[
     \theta_\infty=\frac{mh a_0}{k_\theta},\qquad
     \omega_d=\omega_n\sqrt{1-\zeta^2}
     \]

     \[
     \theta(t)=\theta_\infty\left[
     1-e^{-\zeta\omega_nt}
     \left(\cos\omega_dt+
     \frac{\zeta}{\sqrt{1-\zeta^2}}\sin\omega_dt\right)\right]
     \]

     Essa fórmula vale para o degrau; no jogo, integrar a EDO com a aceleração variável.

   - Sensibilidade resultante:

     \[
     S_\theta=\frac{mhg}{k_\theta}\frac{180}{\pi}
     =1,94^\circ/g
     \]

     A \(+0,5g\): nariz sobe **0,97°**; a \(-0,5g\): nariz desce **0,97°**. Faixas úteis: **1–2 Hz**, \(\zeta=0,5–0,9\), **1–3°/g**. Assentamento aproximado: \(4/(\zeta\omega_n)=0,61\ \mathrm s\).

   - No canvas, manter os contatos dos pneus no chão e girar **a carroceria**. Para CG centralizado visualmente, \(0,97^\circ\) representa aproximadamente **±22 mm** nas extremidades separadas por 2,65 m. [Referência de suspensão e arfagem](https://www.mathworks.com/help/simulink/slref/automotive-suspension.html).

3. **Transferência de carga**

   - Aproximação quase estática, pista plana, sem aerodinâmica vertical:

     \[
     \Delta F_z=\frac{ma_xh}{L}
     \]

     \[
     F_{z,f}=0,55mg-\Delta F_z,\qquad
     F_{z,r}=0,45mg+\Delta F_z
     \]

   - Para mostrar “kg nas rodas”, converter força para **massa equivalente**:

     \[
     \Delta m=\frac{\Delta F_z}{g}
     =m\frac{a_x}{g}\frac hL
     \]

     | Situação | Transferência | Eixo dianteiro | Eixo traseiro |
     |---|---:|---:|---:|
     | Parado | 0 kg | 767,3 kg | 627,8 kg |
     | Acelerando \(+0,5g\) | 144,8 kg para trás | 622,5 kg | 772,5 kg |
     | Freando \(-0,5g\) | 144,8 kg para frente | 912,0 kg | 483,0 kg |

   - Em linha reta e piso simétrico, dividir cada eixo por **2** para obter cada roda.
   - **Não somar outra transferência calculada pelo ângulo visual.** Neste laboratório, a carga é quase estática e o pitch tem sua própria resposta temporal. Um modelo de suspensão vertical completo exigiria calcular as cargas pelas forças da suspensão.
   - Num burnout realmente parado, \(a_x\approx0\): não aplicar transferência proporcional ao acelerador ou à RPM. [Referência de cargas nos eixos](https://www.mathworks.com/help/sdl/ref/vehiclebody.html).

4. **Burnout: freio + acelerador simultâneos**

   - Manter duas entradas independentes \(u_a,u_b\in[0,1]\). O freio não pode cancelar automaticamente o acelerador.
   - Dinâmica do conjunto traseiro, com torques somados nas duas rodas:

     \[
     J_r\dot\omega=T_d-T_{b,r}-rF_{x,r}
     \]

     Padrão inicial: \(J_r=6\ \mathrm{kg\,m^2}\), incluindo inércia equivalente da transmissão no modelo simplificado.

   - Para iniciar patinagem com o carro inicialmente parado:

     \[
     T_d>T_{b,r}+r\mu_sF_{z,r}
     \]

     Para o carro permanecer parado, o eixo dianteiro precisa segurar a força traseira:

     \[
     F_{x,r}\le
     \min\left(\frac{T_{b,f,\max}}r,\ \mu_sF_{z,f}\right)
     \]

   - Exemplo com cargas estáticas, \(\mu_s=1\), \(\mu_{\mathrm{desl}}=0,8\):
     - \(F_{z,r}=6.158\ \mathrm N\).
     - Freio total **3.000 Nm**, distribuição **80% dianteira**: capacidade dianteira **2.400 Nm**, traseira **600 Nm**.
     - Início: \(3.306>600+0,31(6.158)=2.509\ \mathrm{Nm}\).
     - Patinando: \(F_{x,r}\approx0,8(6.158)=4.927\ \mathrm N\).
     - Capacidade dianteira: \(\min(7.742;\,7.527)=7.527\ \mathrm N\). Portanto, **pode sustentar o burnout parado**.

   - Escorregamento longitudinal regularizado:

     \[
     v_s=r\omega-v,\qquad
     \kappa=\frac{r\omega-v}{\max(|v|,v_\varepsilon)},
     \quad v_\varepsilon=0,5\ \mathrm{m/s}
     \]

     Mostrar \(100\kappa\%\). Em burnout parado, pode superar **100%**; mostrar também \(v_s\), que continua interpretável em baixa velocidade.

   - Curva simples para o pneu:

     \[
     F_{x,r}=F_{z,r}\mu(T)
     \sin\left[
     C\arctan\{B\kappa-E(B\kappa-\arctan B\kappa)\}
     \right]
     \]

     Início seco: \(B=10,\ C=1,9,\ E=0,97,\ \mu=1\). Incluir um ramo de aderência estática próximo de zero: com \(\omega=0\), o torque de freio se ajusta até sua capacidade, sem inverter artificialmente a roda. [Referência da curva e da regularização de slip](https://www.mathworks.com/help/sdl/ref/tireroadinteractionmagicformula.html).

   - Temperatura efetiva dos dois pneus traseiros:

     \[
     P_{\mathrm{slip}}=|F_{x,r}v_s|,\qquad
     C_T\dot T=\chi P_{\mathrm{slip}}-H(T-T_{\mathrm{amb}})
     \]

     Padrões **fenomenológicos para o jogo**: \(C_T=12.000\ \mathrm{J/K}\), \(\chi=0,70\), \(H=80\ \mathrm{W/K}\), \(T_{\mathrm{amb}}=25^\circ C\). Com **50 kW** de slip, aquecimento inicial: **2,9°C/s**.

   - Curva térmica inicial, interpolada linearmente:

     | \(T\) | 25°C | 80°C | 160°C |
     |---|---:|---:|---:|
     | \(\mu(T)\) de pico | 0,90 | 1,05 | 0,75 |

     Aquecer melhora aderência até a faixa ótima; superaquecimento reduz. Essa curva precisa ser calibrada para o pneu escolhido. A fumaça cresce com **potência dissipada e temperatura**, e a emissão cessa quando termina o slip.

   - Incluir limitador de RPM e acoplamento simplificado de embreagem/conversor: o motor não pode fornecer 280 Nm indefinidamente com rodas travadas nem acelerar as rodas sem limite.

5. **Partículas de fumaça**

   - Pool de **600 partículas**, compartilhado pelas duas rodas traseiras; padrão máximo de **180 partículas/s por roda**.
   - Por roda \(i\), usar sua potência \(P_i=|F_{x,i}v_{s,i}|\):

     \[
     q_i=q_{\max}
     \operatorname{clamp}\left(\frac{P_i}{25.000},0,1\right)
     \operatorname{clamp}\left(\frac{T_i-60}{40},0,1\right)
     \operatorname{clamp}\left(\frac{|v_{s,i}|-1}{4},0,1\right)
     \]

     Os limiares são **artísticos**, ajustáveis. Carro parado com rodas girando emite; carro rápido rolando sem slip não emite.

   - Vida: **0,8–1,6 s**, padrão **1,2 s**. Emissão máxima média: \(360\times1,2=432\) partículas vivas.
   - Diâmetro: **0,08–0,15 m** ao nascer, crescendo até **0,5–0,9 m**.
   - Cor: cinza claro **RGB(190,190,190)**, com variação ±15; opacidade máxima **0,18** por partícula.
   - Ao longo da vida normalizada \(u=t/\text{vida}\):

     \[
     d(u)=d_0+(d_1-d_0)u,\qquad
     \alpha(u)=\alpha_0\sin(\pi u)
     \]

   - Nascimento no contato pneu–pista; subida **0,3–0,8 m/s**, dispersão horizontal **±0,4 m/s**, vento ajustável. Ao soltar acelerador, partículas existentes continuam subindo e desaparecem.
   - Emissão independente do FPS: acumular \(q_i\Delta t\), emitir a parte inteira e preservar a fração.

6. **Sliders do laboratório**

   | Nome | Faixa | Unidade | Padrão |
   |---|---:|---|---:|
   | Acelerador | 0–100 | % | 0 |
   | Freio | 0–100 | % | 0 |
   | Massa | 900–2.000 | kg | 1.395 |
   | Torque máximo | 100–600 | Nm | 280 |
   | Relação da marcha selecionada | 0,70–4,50 | — | 3,20 |
   | Diferencial | 2,50–5,00 | — | 4,10 |
   | Eficiência | 0,75–0,98 | — | 0,90 |
   | Raio do pneu | 0,25–0,38 | m | 0,31 |
   | Altura do CG | 0,30–0,80 | m | 0,55 |
   | Entre-eixos | 2,20–3,20 | m | 2,65 |
   | Peso estático dianteiro | 40–65 | % | 55 |
   | \(C_dA\) | 0,40–1,00 | m² | 0,672 |
   | Rolagem \(C_{rr}\) | 0,005–0,030 | — | 0,015 |
   | Multiplicador de aderência | 0,30–1,50 | — | 1,00 |
   | Inércia rotacional traseira \(J_r\) | 2–15 | kg·m² | 6 |
   | Capacidade total de freio | 0–6.000 | Nm | 3.000 |
   | Distribuição dianteira do freio | 50–100 | % | 80 |
   | Inércia de pitch \(I_y\) | 1.500–4.000 | kg·m² | 2.500 |
   | Frequência de pitch | 0,70–2,50 | Hz | 1,50 |
   | Amortecimento \(\zeta\) | 0,20–1,20 | — | 0,70 |
   | Temperatura inicial — no reset | 20–160 | °C | 25 |
   | Capacidade térmica traseira \(C_T\) | 5–30 | kJ/K | 12 |
   | Resfriamento \(H\) | 20–200 | W/K | 80 |
   | Emissão máxima por roda | 0–300 | partículas/s | 180 |
   | Vida média da fumaça | 0,30–2,00 | s | 1,20 |
   | Escala de tamanho da fumaça | 0,50–2,00 | × | 1 |
   | Opacidade máxima | 0,03–0,35 | — | 0,18 |
   | Temperatura de início da fumaça | 30–120 | °C | 60 |
   | Vento horizontal | −5–5 | m/s | 0 |

   - Derivar \(k_\theta\) e \(c_\theta\) de \(I_y,f_n,\zeta\); mostrar **°/g** como leitura para evitar parâmetros contraditórios.
   - Controles adicionais: **manual/automático**, marcha **N/1/2/3/4/5/R**, subir/descer marcha, pausa, passo único, reset e presets **arrancada / frenagem / burnout**.
   - Áudio ligado/desligado e volume **0–100%, padrão 50%**: motor ligado à RPM, derrapagem ligada ao slip e som de troca ligado ao evento da marcha. Inicializar áudio após interação do usuário.

7. **Leituras numéricas na tela**

   | Leitura | Unidade |
   |---|---|
   | Tempo e passo físico | s / ms |
   | Posição e velocidade real | m / km/h |
   | Aceleração longitudinal | m/s² e g |
   | Marcha, RPM e torque do motor | — / rpm / Nm |
   | Torque motriz e de freio por eixo | Nm |
   | Força solicitada e força real de tração | N |
   | Arrasto e rolagem | N |
   | Rotação das rodas traseiras | rpm |
   | Velocidade periférica \(r\omega\) | km/h |
   | Slip \(\kappa\) e velocidade de slip \(v_s\) | % / m/s |
   | Cargas por eixo e roda | N e kg equivalentes |
   | Transferência longitudinal | kg equivalentes |
   | Ângulo e velocidade de pitch | ° / °/s |
   | Frequência, amortecimento e sensibilidade | Hz / — / °/g |
   | Temperatura e aderência atual | °C / — |
   | Potência dissipada nos pneus | kW |
   | Emissão e partículas vivas | partículas/s / quantidade |

   - Gráficos simultâneos de **aceleração, pitch, slip e temperatura**, com janela de **10 s**. Indicadores: **aderindo / patinando / travado**, burnout ativo e áudio ativo.

8. **Cinco erros que fazem o carro parecer “de papel”**

   1. **Alterar velocidade diretamente pelo pedal.**  
      Evitar `v = acelerador × vmax`. Integrar \(a=F/m\). Soltar o acelerador reduz força; a velocidade continua e decai pelas resistências.

   2. **Pitch invertido ou instantâneo.**  
      Usar \(\theta>0\) para nariz subindo e verificar o sinal da rotação no canvas. Aceleração positiva levanta a frente; frenagem abaixa. Integrar mola e amortecedor: com o padrão, \(0,5g\) gera aproximadamente **0,97°**, com acomodação em **0,61 s**.

   3. **Confundir RPM da roda com velocidade do carro.**  
      Integrar \(\omega\) e \(v\) separadamente. Resolver aderência, carga e freios. Isso permite **\(v=0\)** com **\(r\omega>0\)** no burnout, sem mover o carro artificialmente.

   4. **Física dependente do FPS e mau tratamento do repouso.**  
      Usar passo fixo de **8,33 ms**, equilíbrio estático e denominador de slip regularizado. Comparar execução a **30/60/120 FPS**: o mesmo comando deve produzir praticamente a mesma trajetória.

   5. **Feedback desconectado da física.**  
      Fumaça segue dissipação por slip; motor segue RPM; pneu segue escorregamento; troca segue marcha. Disponibilizar câmbio manual. Esses vínculos corrigem diretamente as sensações de **“só automático”**, **“sem som”** e carro sem peso.

   - A consulta ao briefing conectado do DRAG RACER V4 foi bloqueada pela política de aprovação da ferramenta; os números acima usam as premissas fornecidas e parâmetros explícitos de calibração.

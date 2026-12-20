#!/usr/bin/env python3
"""Turbo do EJ22 (22B) — modelo de 2 estados (linha de operacao do compressor), robusto
para rodar no dt do jogo (4 ms), e calibrado nos pontos reais do 22B.

Estado: w = giro do eixo do turbo (rad/s). Todo o resto e' algebra.

  compressor   PR   = 1 + K_PR * (w/W_MAX)^2                    (linha de operacao)
  motor        m_ar = VE(rpm) * rho(PR,T_plenum) * Vd * rpm/120  (kg/s)
  escape       m_exh = 1,06 * m_ar
  turbina      PR_t = 1 + K_BP * (m_exh/M_REF)^2                  (contrapressao sobe com a vazao)
               P_t  = m_exh * cp_e * T3 * eta_t * (1 - PR_t^-(ge-1)/ge)
  compressor   P_c  = m_ar * cp_a * T1 / eta_c * (PR^(ga-1)/ga - 1)
  eixo         dw/dt = (P_t - P_c - atrito*w) / (J * w)           <- o LAG mora aqui
  wastegate    abre quando PR > alvo e sangra gas da turbina (segura o boost)
  BOV          abre no pe fora com boost: PR cai em ~0,15 s (o "pshh"/surge do som)

Uso:
  python3 qa/modelo_turbo.py            # regime permanente + spool + calibracao
  python3 qa/modelo_turbo.py --varre    # varredura das 2 constantes de calibracao
"""
import math, sys

ATM, R, CP_AIR, CP_EXH = 101325.0, 287.05, 1005.0, 1150.0
GA, GE = 1.4, 1.33
VD = 2212e-6
W_MAX   = 13500.0          # rad/s (~129 mil rpm)
J_TC    = 2.0e-5           # kg.m^2 (GPT 18/11: 2,0e-5, faixa 1-4e-5; eu tinha 1,6e-4 = 8x)
K_PR    = 1.30             # PR - 1 no giro maximo (calibravel)
K_BP    = 2.20             # contrapressao no escape (calibravel)
M_REF   = 0.20             # kg/s de referencia da turbina
ETA_T, ETA_C, ETA_IC, ETA_IND = 0.66, 0.74, 0.72, 0.385
T_AMB, T_ESC = 298.15, 1123.0
FRIC    = 0.06             # N.m de atrito do eixo
BOOST_ALVO = 1.05e5        # Pa manometricos
K_TQ = 0.068 * 43e6 * ETA_IND / (4 * math.pi)   # J de trabalho por kg de ar e por radiano

def ve(rpm):
    x = rpm / 1000.0
    return max(0.55, min(0.95, 0.92 - 0.0125 * (x - 3.6) ** 2))
def pr_de(w):        return 1.0 + K_PR * (w / W_MAX) ** 2
def t_plenum(pr):
    tc = T_AMB * (1.0 + (pr ** ((GA - 1) / GA) - 1.0) / ETA_C)
    return tc - ETA_IC * (tc - T_AMB)
def m_motor(rpm, pr): return ve(rpm) * (pr * ATM / (R * t_plenum(pr))) * VD * rpm / 120.0
def p_c(m, pr):       return m * CP_AIR * T_AMB / ETA_C * (pr ** ((GA - 1) / GA) - 1.0)
def p_t(m_exh, pr_t):
    if pr_t <= 1.0: return 0.0
    return m_exh * CP_EXH * T_ESC * ETA_T * (1.0 - pr_t ** (-(GE - 1) / GE))
def torque_nm(m, rpm):
    return K_TQ * (m / (rpm / 120.0)) - (12.0 + 0.0085 * rpm)

W_ALVO = W_MAX * math.sqrt((BOOST_ALVO / ATM) / K_PR)   # giro que a wastegate segura

def passo(w, rpm, dt, wastegate_on):
    if wastegate_on:
        w = min(w, W_ALVO)          # wastegate = teto de giro do eixo
    pr = pr_de(w)
    m = m_motor(rpm, pr)
    me = 1.06 * m
    me_t = me
    pr_t = 1.0 + K_BP * (me / M_REF) ** 2
    net = p_t(me_t, pr_t) - p_c(m, pr) - FRIC * w
    # energia: E = 1/2 J w^2 ; dE/dt = net  ->  w novo sem divisao por w (GPT 18/11)
    e = 0.5 * J_TC * w * w + net * dt
    return max(0.0, math.sqrt(max(0.0, 2.0 * e / J_TC))), pr, m

def regime(rpm, w0=1000.0, k_pr=None, k_bp=None):
    global K_PR, K_BP
    kp, kb = K_PR, K_BP
    if k_pr: K_PR = k_pr
    if k_bp: K_BP = k_bp
    pr_alvo = 1.0 + BOOST_ALVO / ATM
    w = w0
    for _ in range(60000):
        wg = pr_de(w) > pr_alvo
        w, pr, m = passo(w, rpm, 2e-3, wg)
        if abs(w - w0) < 1e-4: break
        w0 = w
    K_PR, K_BP = kp, kb
    return w, pr, m, pr_de(w) > pr_alvo

def spool(rpm, t_max=10.0, dt=5e-4, j=None):
    global J_TC
    j_save = J_TC
    if j: J_TC = j
    pr_alvo = 1.0 + BOOST_ALVO / ATM
    w, t, t95 = 800.0, 0.0, None
    hist = []
    while t < t_max:
        wg = pr_de(w) > pr_alvo
        w, pr, m = passo(w, rpm, dt, wg)
        t += dt
        hist.append((t, (pr - 1) * ATM / 1e5, w * 60 / 2 / math.pi / 1000))
        if t95 is None and (pr - 1) * ATM >= 0.90 * BOOST_ALVO:
            t95 = t
    J_TC = j_save
    return hist, t95

def tabela(k_pr=K_PR, k_bp=K_BP, quiet=False):
    global K_PR, K_BP
    kp, kb = K_PR, K_BP
    K_PR, K_BP = k_pr, k_bp
    out = {}
    if not quiet:
        print(f"== REGIME PERMANENTE, PEDAL NO FUNDO (K_PR={k_pr:.2f} K_BP={k_bp:.2f}) ==")
        print(f"{'rpm':>5} {'boost bar':>9} {'Nm':>6} {'cv':>6} {'eixo kRPM':>9} {'WG':>4}")
    for rpm in list(range(1500, 3200, 500)) + [3200] + list(range(3500, 6801, 500)):
        w, pr, m, wg = regime(rpm)
        tq = torque_nm(m, rpm)
        cv = tq * rpm * 2 * math.pi / 60 / 735.5
        out[rpm] = ((pr - 1) * ATM / 1e5, tq, cv, w, wg)
        if not quiet:
            print(f"{rpm:5d} {(pr-1)*ATM/1e5:9.2f} {tq:6.0f} {cv:6.0f} "
                  f"{w*60/2/math.pi/1000:9.1f} {str(wg):>4}")
    K_PR, K_BP = kp, kb
    return out

if __name__ == "__main__":
    if "--varre" in sys.argv:
        print("varredura K_PR x K_BP -> (boost@2500 bar, Nm@3200, cv@6000)")
        for k_pr in (1.0, 1.3, 1.6):
            for k_bp in (1.6, 2.2, 3.0):
                t = tabela(k_pr, k_bp, quiet=True)
                print(f"  K_PR={k_pr:.1f} K_BP={k_bp:.1f} -> "
                      f"{t[2500][0]:5.2f} | {t[3200][1]:4.0f} Nm | {t[6000][2]:3.0f} cv")
        sys.exit(0)

    t = tabela()
    print(f"\nCALIBRACAO 3200 rpm: {t[3200][1]:.0f} Nm (alvo 363, erro {100*(t[3200][1]-363)/363:+.1f}%)")
    print(f"CALIBRACAO 6000 rpm: {t[6000][2]:.0f} cv (alvo 280, erro {100*(t[6000][2]-280)/280:+.1f}%)")
    for rpm in (3000, 3200, 4500):
        _, t90 = spool(rpm)
        print(f"spool {rpm} rpm (J={J_TC:.1e}) -> 90% do boost em {t90 if t90 is not None else float('nan'):.3f} s")
    print("\nsensibilidade da inercia (spool a 3000 rpm ate 90% do boost):")
    for j in (1.0e-5, 2.0e-5, 4.0e-5, 1.6e-4):
        _, t90 = spool(3000, j=j)
        print(f"  J={j:.1e} kg.m2 -> {t90 if t90 is not None else float('nan'):.2f} s")

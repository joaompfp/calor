"""Modelo de perdas e custo de aquecimento - casa de partida portuguesa.

T3 de 80 m2 uteis num apartamento de piso intermedio, anterior a 1990,
2,5 ocupantes. 80 m2 e o limite inferior do escalao mais frequente do parque
(80-99 m2, 19,6%, INE Censos 2021). Setpoint: 20 C, limite inferior da zona de conforto de
inverno da ISO 7730 (20-24 C).

Reproduz todos os numeros da calculadora. Correr: python3 calc.py

Quatro camadas de modelacao, por ordem de entrada no calculo:
  1. perdas por transmissao + ventilacao (regime estacionario)
  2. ganhos internos dos ocupantes e dos aparelhos, com factor de utilizacao
     da ISO 13790 (eta_H,gn), que depende da constante de tempo do edificio
  3. inercia termica da construcao: capacidade C_m, constante de tempo tau
  4. aquecimento intermitente: H horas por dia, com arrefecimento exponencial
     nas horas em que o sistema esta desligado
"""
import json
import math
from pathlib import Path
from typing import TypedDict

PLAN_DATA = json.loads(Path(__file__).with_name("plans.json").read_text(encoding="utf-8"))
PLANS = {plan["id"]: plan for plan in PLAN_DATA["plans"]}
REFERENCE_PLAN = PLANS[PLAN_DATA["default"]]

A, FLOORS, H_M = REFERENCE_PLAN["area"], 1, 2.6    # m2 uteis, pisos, pe direito por piso
FOOT = A / FLOORS                     # m2 de planta por piso
_W = math.sqrt(FOOT * 8 / 6.25)
_D = FOOT / _W
PERIM = 2 * (_W + _D)
def plan_glazing(plan):
    return round(sum(width * (top - bottom) for side in plan["windows"].values()
                     for _, width, bottom, top in side), 1)


A_WIN = plan_glazing(REFERENCE_PLAN)
V = A * H_M
U_WALL, U_ROOF, U_FLOOR, U_WIN = 1.5, 2.0, 1.0, 5.0   # W/m2K, pre-1990 sem isolamento
T_IN, T_OUT, T_GROUND = 20.0, 12.3, 14.0
ACH = 0.7                             # renovacoes/hora
TB_SHARE = 0.10                       # pontes termicas, fraccao das transmissoes

ISO_LOW, ISO_HIGH = 20.0, 24.0        # ISO 7730, conforto de inverno
ISO_S_LOW, ISO_S_HIGH = 23.0, 26.0    # ISO 7730 classe B, conforto de verao

# ---- ganhos internos (camada 2)
OCC, W_OCC = REFERENCE_PLAN["occupants"], 72.0                # pessoas, W sensiveis por pessoa (1,2 met)
OCC_HOURS = 15.0                      # h/dia em casa
APPL_WH = 2.5                         # kWh/dia electricos nao termicos
APPL_TO_HEAT = 0.75                   # fraccao libertada dentro de casa
GAIN_OCC = OCC * W_OCC * OCC_HOURS / 24
GAIN_APPL = APPL_WH * APPL_TO_HEAT * 1000 / 24
GAIN = GAIN_OCC + GAIN_APPL           # W medios

# ---- inercia termica (camada 3)
C_M_SPEC = 260.0                      # kJ/m2K, ISO 13790 construcao pesada
C_M = C_M_SPEC * 1000 * A / 3.6e6     # kWh/K
TAU_0 = 15.0                          # h, ISO 13790
A0 = 1.0
T_SETBACK = 17.0                      # C, temperatura apos desligar

# ---- aquecimento intermitente (camada 4)
HEAT_HRS = 24.0                       # h/dia com o sistema ligado


def glazing_and_faces(plan, detached):
    if detached:
        return A_WIN, PERIM * FLOORS
    width, depth = plan["size"]
    scale = math.sqrt(plan["area"] / (width * depth))
    length = sum(width if side in {"front", "back"} else depth for side in plan["windows"])
    return plan_glazing(plan), length * scale


def envelope_areas(win_m2=None, detached=False, plan=REFERENCE_PLAN):
    glazing, face_length = glazing_and_faces(plan, detached)
    facade_area = face_length * H_M
    aw = min(facade_area, glazing if win_m2 is None else win_m2)
    exposed_slab = FOOT if detached else 0.0
    return facade_area - aw, aw, exposed_slab


def load(T_in=T_IN, T_out=T_OUT, Uw=U_WALL, Ur=U_ROOF, Uf=U_FLOOR, Uwin=U_WIN, ach=ACH,
         ach_mech=0.0, hrs=0.0, win_m2=None, detached=False, plan=REFERENCE_PLAN):
    """Perdas brutas [W], sem ganhos internos.

    ach e a infiltracao natural; ach_mech e a ventilacao mecanica, da qual
    so a fraccao (1 - hrs) atravessa a envolvente como calor perdido.
    """
    d, df = T_in - T_out, T_in - T_GROUND
    awall, aw, exposed_slab = envelope_areas(win_m2, detached, plan)
    trans = awall * Uw * d + exposed_slab * Ur * d + exposed_slab * Uf * df + aw * Uwin * d
    ach_eff = ach + ach_mech * (1 - hrs)
    volume = V if detached else plan["area"] * H_M
    return trans * (1 + TB_SHARE) + 0.34 * ach_eff * volume * d


def flat_loss(T_in=T_IN, Uw=U_WALL, Uwin=U_WIN, ach=ACH, win_m2=None):
    """Perdas brutas de um apartamento de piso intermedio, duas fachadas.

    Sem telhado nem chao expostos; as paredes de meacao contam como
    adiabaticas. Serve so de comparacao com a casa isolada.
    """
    return load(T_in=T_in, Uw=Uw, Uwin=Uwin, ach=ach, win_m2=win_m2)


# ---- arrefecimento ----------------------------------------------------------
# Em Lisboa a media das maximas de Agosto e 28,8 C (IPMA 1991-2020), mas o que
# aquece a casa no Verao e sobretudo o sol: um plano vertical recebe 3,0 kWh/m2
# por dia, media das quatro orientacoes de Junho a Setembro (PVGIS, JRC).
COOL = dict(t_out_ref=28.8, sol_day=3.0, shgc=0.85, sol_roof=8.0,
            days=120, peak_sol=3.5, peak_roof=1.5)
SHADE = 1.0                           # fraccao do sol que entra, 1 = sem proteccao
EER, EER_HP, EER_OLD = 3.0, 3.5, 2.2  # kWh de frio por kWh electrico
AC_SHARE = 16.6                       # % dos alojamentos com AC, Censos 2021


class CoolingBalance(TypedDict):
    parts: dict[str, float]
    q_gross: float
    q_net: float
    gains: float
    H: float
    Cg: float
    sol_win: float
    sol_roof: float
    S: float
    t_eq: float


def cool_load(T_in=ISO_S_HIGH, T_out=COOL["t_out_ref"], Uw=U_WALL, Ur=U_ROOF, Uf=U_FLOOR,
              Uwin=U_WIN, ach=ACH, win_m2=None, shade=SHADE, shgc=COOL["shgc"], occ=OCC,
              appl_wh=APPL_WH, appl_to_heat=APPL_TO_HEAT, tb=TB_SHARE, detached=False, plan=REFERENCE_PLAN) -> CoolingBalance:
    """Balanco de arrefecimento [W] a uma temperatura interior.

    Positivo entra em casa, negativo sai. Ao contrario do Inverno, o chao
    ajuda: a 14 C absorve calor da casa todo o Verao. O telhado entra com um
    excesso sol-ar de 8 K, que e o que faz dos ultimos pisos fornos.
    """
    d_out, d_gnd = T_out - T_in, T_GROUND - T_in
    awall, aw, exposed_slab = envelope_areas(win_m2, detached, plan)
    c_roof, c_wall, c_win = exposed_slab * Ur, awall * Uw, aw * Uwin
    volume = V if detached else plan["area"] * H_M
    c_gnd, c_air = exposed_slab * Uf, 0.34 * ach * volume
    c_tb = tb * (c_roof + c_wall + c_win)
    H = c_roof + c_wall + c_win + c_tb + c_air
    sol_win = aw * COOL["sol_day"] * shgc * shade * 1000 / 24
    sol_roof = c_roof * COOL["sol_roof"]
    g_occ, g_appl = occ * W_OCC * OCC_HOURS / 24, appl_wh * appl_to_heat * 1000 / 24
    gains = g_occ + g_appl
    S = sol_win + sol_roof + gains
    parts = dict(roof=c_roof * d_out + sol_roof, walls=c_wall * d_out,
                 win=c_win * d_out + sol_win, floor=c_gnd * d_gnd,
                 air=c_air * d_out, tb=c_tb * d_out, gains=gains)
    inflow = (parts["roof"] + parts["walls"] + parts["win"] + parts["air"]
              + parts["tb"] + gains)
    credit = -parts["floor"]
    t_eq = (H * T_out + S + c_gnd * T_GROUND) / (H + c_gnd)
    return dict(parts=parts, q_gross=max(0.0, inflow), q_net=max(0.0, inflow - credit),
                gains=gains, H=H, Cg=c_gnd, sol_win=sol_win, sol_roof=sol_roof,
                S=S, t_eq=t_eq)


def cool_day(hours=HEAT_HRS, **kw):
    """Energia de um dia de arrefecimento [kWh], temperatura media e maxima.

    Com o aparelho desligado a casa sobe para a temperatura de equilibrio
    t_eq, que ja inclui o sol; nao sobe para a temperatura da rua.
    """
    b = cool_load(**kw)
    H, Cg, S = b["H"], b["Cg"], b["S"]
    T_in = kw.get("T_in", ISO_S_HIGH)
    T_out = kw.get("T_out", COOL["t_out_ref"])
    tau = C_M / ((H + Cg) / 1000)
    if hours >= 24:
        return b["q_net"] * 24 / 1000, T_in, T_in
    L = 24 - hours
    decay = math.exp(-L / tau)
    t_max = b["t_eq"] - (b["t_eq"] - T_in) * decay
    avg_off = b["t_eq"] - (b["t_eq"] - T_in) * (tau / L) * (1 - decay)
    t_avg = (avg_off * L + T_in * hours) / 24
    e = (H * (T_out - t_avg) + S - Cg * (t_avg - T_GROUND)) * 24 / 1000
    return max(0.0, e), t_avg, t_max


def cool_peak(**kw):
    """Potencia de pico [kW] para dimensionar o aparelho, com o sol no maximo."""
    b = cool_load(**kw)
    T_in = kw.get("T_in", ISO_S_HIGH)
    T_out = kw.get("T_out", COOL["t_out_ref"])
    q = (b["H"] * (T_out - T_in) + b["sol_win"] * COOL["peak_sol"]
         + b["sol_roof"] * COOL["peak_roof"] + b["gains"] - b["Cg"] * (T_in - T_GROUND))
    return max(0.0, q) / 1000


COOL_BASE = cool_load()
COOL_DAY = cool_day()[0]
COOL_SEASON = COOL_DAY * COOL["days"]
COOL_PEAK = cool_peak()


Q_GROSS = load()
Q = Q_GROSS - GAIN                    # potencia a fornecer, W
E_DAY_GROSS = Q_GROSS * 24 / 1000
E_DAY = Q * 24 / 1000                 # kWh/dia a fornecer, dia de projecto

A_WALL, _, _EXPOSED_SLAB = envelope_areas()
PARTS = {
    "Telhado": _EXPOSED_SLAB * U_ROOF * (T_IN - T_OUT),
    "Paredes": A_WALL * U_WALL * (T_IN - T_OUT),
    "Janelas": A_WIN * U_WIN * (T_IN - T_OUT),
    "Chao": _EXPOSED_SLAB * U_FLOOR * (T_IN - T_GROUND),
}
PARTS["Pontes termicas"] = TB_SHARE * sum(PARTS.values())
PARTS["Ar que entra"] = 0.34 * ACH * V * (T_IN - T_OUT)

HDD18 = 1330                          # graus-dia base 18, perfil tipo Porto
DAYS = 212
HDD = HDD18 + (T_IN - 18.0) * DAYS    # 1754 base 20
H_UA = Q_GROSS / (T_IN - T_OUT) / 1000    # kW/K equivalente ao diferencial de ar
TAU = C_M / H_UA                      # h


def day_energy(hours=HEAT_HRS, T_in=T_IN, q_gross=None, gain=GAIN):
    """Energia de um dia com o sistema ligado `hours` horas [kWh].

    Devolve (energia, temperatura media do dia, temperatura minima).

    Com o sistema desligado a casa arrefece exponencialmente para a rua,
    com constante de tempo tau. A temperatura media do dia e a media pesada
    das horas ligadas (a T_in) e das horas desligadas (a curva de descida).
    A energia do dia e a perda a essa temperatura media, menos os ganhos:
    em regime periodico e o mesmo que repor o calor perdido.
    """
    qg = Q_GROSS if q_gross is None else q_gross
    if T_in <= T_OUT:
        return 0.0, T_in, T_in
    hua = qg / (T_in - T_OUT) / 1000.0        # kW/K
    if hua <= 0:
        return 0.0, T_in, T_in
    tau = C_M / hua
    if hours >= 24.0:
        return max(0.0, (qg - gain) * 24 / 1000.0), T_in, T_in
    L = 24.0 - hours
    decay = math.exp(-L / tau)
    t_min = T_OUT + (T_in - T_OUT) * decay
    avg_off = T_OUT + (T_in - T_OUT) * (tau / L) * (1 - decay)
    t_avg = (avg_off * L + T_in * hours) / 24.0
    e = hua * (t_avg - T_OUT) * 24 - gain / 1000.0 * 24
    return max(0.0, e), t_avg, t_min


T_AVG, T_MIN = day_energy()[1], day_energy()[2]


def peak_power(hours=HEAT_HRS, T_in=T_IN):
    """Potencia media a entregar durante as horas em que o sistema esta ligado.

    Com 24 h e a potencia de regime continuo; com menos horas inclui a
    reposicao da inercia, e por isso e maior.
    """
    if 0 < hours < 24:
        e, _, _ = day_energy(hours, T_in)
        return e / hours
    return max(0.0, (load(T_in=T_in) - GAIN) / 1000)


def season_at(T_in, hours=HEAT_HRS):
    """Energia e potencia de uma epoca com a casa inteira a T_in.

    Mesma envolvente, mesmos ganhos e mesma convencao de graus-dia usada no
    resto do modelo. Com horas < 24, a base dos graus-dia passa a ser a
    temperatura media do dia, e nao o setpoint.
    """
    qg = load(T_in=T_in)
    q = qg - GAIN
    e_day, t_avg, t_min = day_energy(hours, T_in, qg)
    hua = qg / (T_in - T_OUT) / 1000 if T_in > T_OUT else 0.0
    hdd = max(0.0, HDD18 + (t_avg - 18.0) * DAYS)
    eg = hua * hdd * 24
    egn = GAIN / 1000 * DAYS * 24
    if eg <= 0:
        return dict(q=q, qg=qg, hdd=hdd, e=0.0, e_day=e_day, t_avg=t_avg, t_min=t_min)
    gamma = egn / eg
    a = A0 + (C_M / hua) / TAU_0
    eta = (a / (a + 1)) if abs(gamma - 1) < 1e-9 else (1 - gamma ** a) / (1 - gamma ** (a + 1))
    return dict(q=q, qg=qg, hdd=hdd, e=max(0.0, eg - eta * egn),
                e_day=e_day, t_avg=t_avg, t_min=t_min)


_SEASON = season_at(T_IN)
E_SEASON_GROSS = _SEASON["hdd"] * H_UA * 24
E_GN = GAIN / 1000 * DAYS * 24        # kWh de ganhos na epoca
GAMMA = E_GN / E_SEASON_GROSS
A_COEF = A0 + TAU / TAU_0
ETA = (1 - GAMMA ** A_COEF) / (1 - GAMMA ** (A_COEF + 1))
E_SEASON = E_SEASON_GROSS - ETA * E_GN
COAST_H = TAU * math.log((T_IN - T_OUT) / (T_SETBACK - T_OUT))


P_EL = 0.2105                         # ERSE nov-2026: 0,1711 + IVA 23% = 0,2105
P_GAS = 0.09
P_BUT, E_BUT = 39.0, 13 * 13.7        # EUR/botija (ERSE nov-2026: 39,85), kWh/botija
P_PEL, E_PEL = 0.35, 4.8              # EUR/kg, kWh/kg
P_WOOD, E_WOOD = 0.20, 4.0            # EUR/kg, kWh/kg

COOL_COSTS = {                        # EUR por kWh de frio
    "Ar condicionado": P_EL / EER,
    "Bomba de calor": P_EL / EER_HP,
    "A/C antigo": P_EL / EER_OLD,
}

SOURCES = [                           # nome, custo EUR/kWh final, rendimento
    ("Bomba de calor", P_EL, 3.50),
    ("Lenha", P_WOOD / E_WOOD, 0.70),
    ("Pellets", P_PEL / E_PEL, 0.85),
    ("Gas natural", P_GAS, 0.92),
    ("Eletricidade", P_EL, 1.00),
    ("Botija de butano", P_BUT / E_BUT, 0.85),
    ("Lareira aberta", P_WOOD / E_WOOD, 0.15),
]

# ---- valores medidos no parque, para comparacao (nao entram no calculo)
LIT = {
    "real_kwh_m2": (13, 23),          # ICESD 2020 / ODYSSEE 2023
    "real_kwh_dwelling": 1430,        # kWh/ano de energia final, ICESD 2020
    "temp_bedroom": 14.9,             # C, Magalhaes, Leal & Horta 2016
    "temp_living": 16.6,
    "gap": 0.95,                      # Magalhaes & Leal 2014
    "cold_2024": 15.7,                # % Eurostat, ilc_mdes01
}


def report():
    print(f"Casa de partida: apartamento T3 de piso intermedio, {A:.0f} m2 uteis, "
          f"planta {_W:.2f} x {_D:.2f} m, {V:.0f} m3")
    print(f"Setpoint {T_IN:.0f} C = limite inferior da zona de conforto ISO 7730 "
          f"({ISO_LOW:.0f}-{ISO_HIGH:.0f} C)")
    print(f"Perdas brutas: {Q_GROSS:.0f} W  ({Q_GROSS / A:.1f} W/m2)   "
          f"UA {Q_GROSS / (T_IN - T_OUT) / 1000:.4f} kW/K")
    for k, v in PARTS.items():
        print(f"  {k:16s} {v:6.0f} W  {100 * v / Q_GROSS:4.1f}%")
    print(f"\nGanhos internos: {GAIN:.0f} W = {GAIN_OCC:.0f} ocupantes + {GAIN_APPL:.0f} aparelhos"
          f"   ({GAIN / Q_GROSS * 100:.1f}% das perdas)")
    print(f"Potencia a fornecer: {Q:.0f} W  ({Q / 1000:.2f} kW)")
    print(f"Aquecedores de 2 kW necessarios: {math.ceil(Q / 2000)}")
    print(f"\nInercia: C_m {C_M:.2f} kWh/K   H {H_UA:.4f} kW/K   tau {TAU:.1f} h   "
          f"a {A_COEF:.2f}")
    print(f"  arrefecimento {T_IN:.0f} -> {T_SETBACK:.0f} C a {T_OUT:.0f} C fora: {COAST_H:.1f} h")
    print(f"\nEnergia: {E_DAY_GROSS:.1f} kWh/dia bruto -> {E_DAY:.1f} kWh/dia a fornecer (24 h)")
    print(f"Epoca: {E_SEASON_GROSS:.0f} kWh bruto -> {E_GN:.0f} kWh de ganhos "
          f"(gamma {GAMMA:.4f}) -> eta {ETA:.3f} -> {E_SEASON:.0f} kWh "
          f"= {E_SEASON / 1000:.1f} MWh ({E_SEASON / A:.0f} kWh/m2), HDD {HDD:.0f}")
    print("\nAquecimento intermitente (casa inteira a 20 C quando ligado):")
    for h in (24, 16, 12, 10, 8, 6, 4):
        e, ta, tm = day_energy(h)
        s = season_at(T_IN, h)
        print(f"  {h:2d} h/dia  {e:5.1f} kWh/dia  media {ta:4.1f} C  minimo {tm:4.1f} C"
              f"  {s['e'] / 1000:5.1f} MWh/epoca  {e * P_EL:5.2f} EUR/dia"
              f"  {e * P_EL * 30:5.0f} EUR/mes  {peak_power(h):4.1f} kW no periodo")
    print("\nCusto por dia (ordem crescente, 24 h):")
    for name, cost, eff in sorted(SOURCES, key=lambda s: E_DAY / s[2] * s[1]):
        d = E_DAY / eff * cost
        print(f"  {name:18s} {d:6.2f} EUR  {d * 30:6.0f} EUR/mes  {d * E_SEASON / E_DAY:7.0f} EUR/epoca"
              f"  ({cost / eff:.4f} EUR/kWh util)")
    print("\nQuantidades fisicas (24 h):")
    print(f"  lenha recuperador {E_DAY / 0.70 / E_WOOD:.1f} kg/dia")
    print(f"  pellets           {E_DAY / 0.85 / E_PEL:.1f} kg/dia")
    print(f"  lenha lareira     {E_DAY / 0.15 / E_WOOD:.1f} kg/dia")
    print(f"  butano            {E_DAY / 0.85 / E_BUT:.2f} botijas/dia = uma a cada "
          f"{24 / (E_DAY / 0.85 / E_BUT):.1f} h")
    print("\nEquivalencias de energia (24 h):")
    print(f"  maquinas lavar    {E_DAY / 0.9:.0f} (0,9 kWh/ciclo)")
    print(f"  carro eletrico    {E_DAY / 18 * 100:.0f} km (18 kWh/100 km)")
    print(f"\nPara comparacao, fora do modelo:")
    print(f"  consumo real de aquecimento {LIT['real_kwh_m2'][0]}-{LIT['real_kwh_m2'][1]} kWh/m2/ano,"
          f" ~{LIT['real_kwh_dwelling']} kWh/ano por alojamento")
    print(f"  este modelo: {E_SEASON / A:.0f} kWh/m2/ano, {E_SEASON:.0f} kWh/ano"
          f"  ({100 * LIT['real_kwh_dwelling'] / E_SEASON:.1f}% do conforto a 20 C)")
    print(f"  temperaturas medidas no inverno: {LIT['temp_bedroom']:.1f} C quartos,"
          f" {LIT['temp_living']:.1f} C salas")
    print(f"\nDegrau 14,9 -> 20 C (casa inteira, mesma envolvente, 24 h):")
    lo, hi = season_at(LIT["temp_bedroom"]), season_at(T_IN)
    for lab, c in (("medido", lo), ("minimo ISO", hi)):
        print(f"  {lab:11s} {c['q']:5.0f} W  {c['e_day']:5.1f} kWh/dia  "
              f"{c['e'] / 1000:5.1f} MWh/epoca  {c['e_day'] * P_EL * 30:5.0f} EUR/mes")
    dq, de, dE = hi["q"] - lo["q"], hi["e_day"] - lo["e_day"], hi["e"] - lo["e"]
    print(f"  {'degrau':11s} {dq:5.0f} W  {de:5.1f} kWh/dia  {dE / 1000:5.1f} MWh/epoca  "
          f"{de * P_EL * 30:5.0f} EUR/mes  ({dE / A:4.0f} kWh/m2)")
    print(f"  consumo real {LIT['real_kwh_dwelling']} kWh = "
          f"{100 * LIT['real_kwh_dwelling'] / hi['e']:.1f}% do conforto a 20 C, "
          f"{100 * LIT['real_kwh_dwelling'] / lo['e']:.1f}% da casa inteira a 14,9 C")
    print("\nVariantes (potencia a fornecer):")
    base = Q
    for lab, kw in [("22 C", dict(T_in=22.0)),
                    ("24 C", dict(T_in=24.0)),
                    ("vidro duplo", dict(Uwin=2.8)),
                    ("reabilitacao total", dict(Uw=0.5, Ur=0.25, Uf=0.5, Uwin=2.2, ach=0.5))]:
        q = load(**kw) - GAIN
        print(f"  {lab:24s} {q:6.0f} W  {100 * (q / base - 1):+.0f}%")
    _, c_hp, e_hp = next(s for s in SOURCES if s[0] == "Bomba de calor")
    res = E_DAY * P_EL
    full = (load(Uw=0.5, Ur=0.25, Uf=0.5, Uwin=2.2, ach=0.5) - GAIN) / base
    print(f"  reabilitar + bomba de calor: {res:.2f} -> {E_DAY * full * c_hp / e_hp:.2f} EUR/dia")


def fixture():
    """Valores de referencia para o teste de paridade app/test_model.mjs."""
    e_day = day_energy(24)[0]
    costs = {name: e_day / eff * cost for name, cost, eff in SOURCES}
    reab_q = load(Uw=0.5, Ur=0.25, Uf=0.5, Uwin=2.2, ach=0.5) - GAIN
    reab_e = reab_q * 24 / 1000
    med = season_at(LIT["temp_bedroom"])
    oito = season_at(T_IN, 8)
    return {
        "base": {
            "footprint": A / FLOORS, "qGross": Q_GROSS, "gains": GAIN, "qNet": Q,
            "eDay": e_day, "tau": TAU, "coastH": COAST_H,
            "eSeason": _SEASON["e"], "eSeasonM2": _SEASON["e"] / A,
            "hp": costs["Bomba de calor"], "wood": costs["Lenha"], "pellet": costs["Pellets"],
            "gas": costs["Gas natural"], "el": costs["Eletricidade"],
            "but": costs["Botija de butano"], "fire": costs["Lareira aberta"],
            "woodKg": e_day / 0.70 / E_WOOD,
            "butaneEveryH": 24 / (e_day / 0.85 / E_BUT),
            "heaters": math.ceil(Q / 2000),
            "km": e_day / 18 * 100,
        },
        "reab": {
            "qNet": reab_q,
            "el": reab_e * P_EL,
            "hp": reab_e * P_EL / 3.5,
        },
        "plantas": {
            key: {"qGross": load(plan=plan), "veraoQNet": cool_load(plan=plan, occ=plan["occupants"])["q_net"],
                  "facadeArea": glazing_and_faces(plan, False)[1] * H_M}
            for key, plan in PLANS.items()
        },
        "frio": {"qGross": load(T_out=0.0)},
        "moradia": {"qGross": load(detached=True), "veraoQNet": cool_load(detached=True)["q_net"]},
        "med": {
            "qNet": med["q"], "eSeason": med["e"],
            "degrau": _SEASON["e"] - med["e"],
        },
        "oito": {
            "eDay": oito["e_day"], "tAvg": oito["t_avg"], "tMin": oito["t_min"],
            "eSeason": oito["e"], "qPeak": peak_power(8), "el": oito["e_day"] * P_EL,
        },
        "cool": {
            "qNet": COOL_BASE["q_net"], "eDay": COOL_DAY, "eSeason": COOL_SEASON,
            "tEq": COOL_BASE["t_eq"], "qPeak": COOL_PEAK,
            "ac": COOL_DAY * COOL_COSTS["Ar condicionado"],
            "hp": COOL_DAY * COOL_COSTS["Bomba de calor"],
            "old": COOL_DAY * COOL_COSTS["A/C antigo"],
            "shade40": cool_load(shade=0.4)["q_net"],
            "hot": {k: round(v, 1) for k, v in cool_load(T_out=35.0)["parts"].items()},
        },
    }


if __name__ == "__main__":
    import sys
    if "--fixture" in sys.argv:
        out = Path(__file__).resolve().parent / "app" / "expected.json"
        out.write_text(json.dumps(fixture(), indent=2, ensure_ascii=False))
        print(f"escrito {out}")
    else:
        report()

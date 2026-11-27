"""Gera ficha.html: pagina 2, ficha tecnica do modelo de perdas e custo.
Todos os numeros vem de calc.py. Correr: python3 gen_ficha.py
"""
import math
import calc

CAR = "#A3122F"
INK = "#12100E"
MUT = "#6B6259"
RULE = "#DBD3C5"

T_IN, T_OUT, T_GROUND = calc.T_IN, calc.T_OUT, calc.T_GROUND
A, H, AW = calc.A, calc.H_M, calc.A_WIN
A_WALL, PERIM, V = calc.A_WALL, calc.PERIM, calc.V
Q_G = calc.Q_GROSS
G = calc.GAIN
Q = calc.Q
E_D = calc.E_DAY
E_A = calc.E_SEASON_GROSS
E_N = calc.E_SEASON
PARTS = calc.PARTS
UA = Q_G / (T_IN - T_OUT)


def num(v, dec=2):
    t = f"{v:,.{dec}f}"
    return t.replace(",", "\u00a0").replace(".", ",")


def integer(v):
    return num(v, 0)


# ---- tabela da envolvente: nome, area, U, dT, Q
ENV = [
    ("Cobertura", A, calc.U_ROOF, T_IN - T_OUT, PARTS["Cobertura"], "laje com telha, sem isolamento"),
    ("Paredes", A_WALL, calc.U_WALL, T_IN - T_OUT, PARTS["Paredes"], "tijolo duplo com caixa de ar"),
    ("Janelas", AW, calc.U_WIN, T_IN - T_OUT, PARTS["Janelas"], "vidro simples, caixilho de alumínio"),
    ("Pavimento", A, calc.U_FLOOR, T_IN - T_GROUND, PARTS["Pavimento"], "laje sobre o solo"),
    ("Ar que entra", None, None, T_IN - T_OUT, PARTS["Ar que entra"], f"{num(calc.ACH, 1)} renovações por hora"),
    ("Pontes térmicas", None, None, T_IN - T_OUT, PARTS["Pontes termicas"],
     f"{integer(100 * calc.TB_SHARE)}% da transmissão"),
]

COST = []
NAME = {"Eletricidade": "Electricidade", "Gas natural": "Gás natural"}
for name, price, eff in calc.SOURCES:
    day = E_D / eff * price
    name = NAME.get(name, name)
    COST.append((name, price, eff, price / eff, day, E_N / eff * price))
COST.sort(key=lambda r: r[4])
CMAX = COST[-1][4]

REHAB = dict(Uw=0.5, Ur=0.25, Uf=0.5, Uwin=2.2, ach=0.5)
Q_REHAB = calc.load(**REHAB) - G
Q_22 = calc.load(T_in=22.0) - G
Q_24 = calc.load(T_in=calc.ISO_HIGH) - G
Q_ROOF = calc.load(Ur=0.25, Uwin=2.8) - G
HP_DAY = E_D / 3.5 * calc.P_EL
EL_DAY = E_D * calc.P_EL
REHAB_EL = EL_DAY * Q_REHAB / Q
REHAB_HP = REHAB_EL / 3.5
COP_CARNOT = (273.15 + T_IN) / (T_IN - T_OUT)
WOOD_D = E_D / 0.70 / calc.E_WOOD
FIRE_D = E_D / 0.15 / calc.E_WOOD
PEL_D = E_D / 0.85 / calc.E_PEL
BUT_D = E_D / 0.85 / calc.E_BUT
H_AIR = 156 * 1.2 * 1005 / 3.6e6 / UA


def svg_diagram():
    o = ['<defs>'
         '<pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" '
         'patternTransform="rotate(45)">'
         f'<line x1="0" y1="0" x2="0" y2="7" stroke="{INK}" stroke-width="1" '
         'stroke-opacity="0.35"/></pattern>'
         '<marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="10" '
         'markerHeight="10" markerUnits="userSpaceOnUse" orient="auto-start-reverse">'
         f'<path d="M0,0 L10,5 L0,10 z" fill="{CAR}"/></marker>'
         '<marker id="gain" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="10" '
         'markerHeight="10" markerUnits="userSpaceOnUse" orient="auto-start-reverse">'
         f'<path d="M0,0 L10,5 L0,10 z" fill="{MUT}"/></marker>'
         '</defs>']

    def numeric(value):
        return f'<tspan font-family="DejaVu Sans Mono, monospace">{value}</tspan>'

    def label(x, y, text, size=13, color=MUT, anchor="start", value=False):
        family = "DejaVu Sans Mono, monospace" if value else "Lato, sans-serif"
        weight = "700" if value else "400"
        return (f'<text x="{x}" y="{y}" font-family="{family}" font-size="{size}" '
                f'font-weight="{weight}" fill="{color}" text-anchor="{anchor}">{text}</text>')

    # Corte da envolvente, sem fundos de cor.
    for x, y, width, height in ((250, 96, 468, 14), (250, 346, 468, 14),
                                (262, 110, 12, 236), (694, 110, 12, 236)):
        o.append(f'<rect x="{x}" y="{y}" width="{width}" height="{height}" '
                 f'fill="white" stroke="{INK}" stroke-width="1.8"/>')
        o.append(f'<rect x="{x}" y="{y}" width="{width}" height="{height}" '
                 'fill="url(#hatch)"/>')
    o.append(f'<rect x="692" y="210" width="16" height="58" fill="white" '
             f'stroke="{INK}" stroke-width="1.8"/>')
    o.append(f'<line x1="700" y1="210" x2="700" y2="268" stroke="{INK}" stroke-width="1"/>')
    o.append(f'<rect x="278" y="114" width="412" height="228" fill="none" stroke="{MUT}" '
             'stroke-width="1" stroke-dasharray="5 5"/>')
    o.append(label(290, 135, "FRONTEIRA DO SISTEMA"))

    # Legendas dos fluxos separadas das setas.
    def arrow(x0, y0, x1, y1, width, value, detail, lx, ly):
        return (f'<line class="flow" x1="{x0}" y1="{y0}" x2="{x1}" y2="{y1}" '
                f'stroke="{CAR}" stroke-width="{width}" marker-end="url(#ar)"/>'
                + label(lx, ly, value, 17, CAR, value=True)
                + label(lx, ly + 21, detail))

    o.append(arrow(484, 96, 484, 28, 4, f"{integer(PARTS['Cobertura'])} W",
                   f"cobertura · U {numeric(num(calc.U_ROOF))} · A {numeric(integer(A))} m²", 502, 40))
    o.append(arrow(706, 158, 940, 158, 4, f"{integer(PARTS['Paredes'])} W",
                   f"paredes · U {numeric(num(calc.U_WALL, 1))} · A {numeric(num(A_WALL, 1))} m²", 740, 122))
    o.append(arrow(708, 238, 940, 238, 3.5, f"{integer(PARTS['Janelas'])} W",
                   f"janelas · U {numeric(num(calc.U_WIN, 1))} · A {numeric(num(AW, 1))} m²", 740, 202))
    o.append(arrow(484, 360, 484, 427, 3, f"{integer(PARTS['Pavimento'])} W",
                   f"pavimento · U {numeric(num(calc.U_FLOOR, 1))} · solo {numeric(integer(T_GROUND))} °C", 502, 398))
    o.append(arrow(262, 264, 40, 264, 3, f"{integer(PARTS['Ar que entra'])} W",
                   f"ar · {numeric(num(calc.ACH, 1))} h⁻¹ · {numeric(integer(V))} m³", 24, 222))
    o.append(arrow(262, 346, 106, 394, 3, f"{integer(PARTS['Pontes termicas'])} W",
                   f"pontes · {numeric(integer(100 * calc.TB_SHARE))}% da transmissão", 24, 420))

    # Entradas de calor separadas, com as legendas alinhadas.
    o.append(f'<line class="input-flow" x1="294" y1="324" x2="294" y2="282" '
             f'stroke="{CAR}" stroke-width="5" marker-end="url(#ar)"/>')
    o.append(label(312, 296, 'Q<tspan font-size="13" dy="4">h</tspan>'
                   f'<tspan dy="-4"> = {integer(Q)} W</tspan>', 17, CAR, value=True))
    o.append(label(312, 317, "aquecimento"))
    o.append(f'<line class="input-flow" x1="674" y1="324" x2="674" y2="282" '
             f'stroke="{MUT}" stroke-width="3" marker-end="url(#gain)"/>')
    o.append(label(656, 296, 'Q<tspan font-size="13" dy="4">g</tspan>'
                   f'<tspan dy="-4"> = {integer(G)} W</tspan>', 17, MUT, "end", True))
    o.append(label(656, 317, "ocupantes e aparelhos", anchor="end"))

    o.append(f'<circle cx="484" cy="203" r="3" fill="{INK}"/>')
    o.append(label(484, 184, f"{integer(T_IN)} °C", 26, INK, "middle", True))
    o.append(label(484, 228, f"ar interior · {numeric(integer(V))} m³", anchor="middle"))
    o.append(label(484, 249, "a 1,2 kg/m³ e 1 005 J/kgK", anchor="middle"))

    o.append(label(24, 65, f"{integer(T_OUT)} °C", 26, INK, value=True))
    o.append(label(24, 87, "ar exterior"))
    o.append(label(940, 400, f"{integer(T_GROUND)} °C", 26, INK, "end", True))
    o.append(label(940, 423, "solo", anchor="end"))

    side = (PERIM / 2 + math.sqrt((PERIM / 2) ** 2 - 4 * A)) / 2
    o.append(f'<path d="M250,450 V462 H718 V450" fill="none" stroke="{MUT}" stroke-width="1"/>')
    o.append(label(484, 484, f"{numeric(num(side))} × {numeric(num(A / side, 1))} m · "
                   f"{numeric(integer(A))} m² · pé-direito {numeric(num(H))} m", anchor="middle"))

    return ('<svg class="cv" viewBox="0 0 960 490" xmlns="http://www.w3.org/2000/svg" '
            'role="img" aria-label="Volume de controlo da casa">' + "".join(o) + "</svg>")


def env_rows():
    out = []
    for name, area, u, dt, q, note in ENV:
        a = num(area, 1) if area else "-"
        uu = num(u, 2) if u else "-"
        out.append(f'''<tr>
  <td class="el"><b>{name}</b></td><td class="detail">{note}</td>
  <td class="r">{a}</td><td class="r">{uu}</td><td class="r">{integer(dt)}</td>
  <td class="r strong">{num(q, 1)}</td>
  <td class="r">{num(100 * q / Q_G, 1)}%</td>
</tr>''')
    out.append(f'''<tr class="tot">
  <td class="el"><b>Total</b></td><td class="detail">soma dos seis fluxos</td>
  <td class="r">-</td><td class="r">-</td><td class="r">10</td>
  <td class="r strong">{num(Q_G, 1)}</td><td class="r">100%</td>
</tr>''')
    return "\n".join(out)


def cost_rows():
    out = []
    for name, price, eff, unit, day, season in COST:
        out.append(f'''<tr>
  <td class="el"><b>{name}</b></td>
  <td class="r">{num(price, 4)}</td>
  <td class="r">{num(eff, 2)}</td>
  <td class="r">{num(unit, 4)}</td>
  <td class="r strong">{num(day)}</td>
  <td class="r">{integer(season)}</td>
</tr>''')
    return "\n".join(out)


def eq(no, sym, sub):
    return (f'<div class="eq"><div class="no">E{i(no)}</div>'
            f'<div><div class="sym">{sym}</div><div class="sub">{sub}</div></div></div>')


def i(v):
    return f"({v})"


HTML = f'''<!DOCTYPE html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<title>Ficha técnica · perdas e custo de aquecimento</title>
<style>
  * {{ margin:0; padding:0; box-sizing:border-box; }}
  :root {{ --paper:#FFFFFF; --ink:{INK}; --muted:{MUT}; --rule:{RULE}; --carmine:{CAR}; }}
  html, body {{ background:var(--paper); }}
  body {{ font-family:"Lato","DejaVu Sans",Arial,sans-serif; color:var(--ink);
         font-size:14.5px; line-height:1.45; font-variant-numeric:tabular-nums;
         -webkit-font-smoothing:antialiased; }}
  .plate {{ width:1500px; background:var(--paper); padding:48px 56px 40px; }}
  .numeric {{ font-family:"DejaVu Sans Mono",monospace; }}

  .kicker {{ display:flex; justify-content:space-between; align-items:baseline;
            font-size:13px; letter-spacing:.14em; text-transform:uppercase; font-weight:900;
            color:var(--carmine); border-bottom:2px solid var(--ink); padding-bottom:10px; }}
  .kicker .r {{ color:var(--muted); letter-spacing:.1em; }}

  h1 {{ font-size:40px; line-height:1.15; font-weight:900; letter-spacing:-.025em; margin-top:28px; }}
  h1 b {{ color:var(--carmine); }}
  h1 .numeric {{ font-size:.9em; letter-spacing:-.04em; }}
  .lead {{ font-size:17px; line-height:1.45; color:#3A352C; margin-top:16px; }}
  .lead b {{ font-weight:900; color:var(--ink); }}

  .meta {{ display:grid; grid-template-columns:1.05fr 1.05fr 1fr .8fr .8fr 1.4fr; margin-top:18px;
          border-top:1px solid var(--ink); border-bottom:1px solid var(--ink); }}
  .meta > div {{ min-width:0; padding:12px 16px 13px 0; }}
  .meta > div + div {{ border-left:1px solid var(--rule); padding-left:16px; }}
  .meta .k {{ font-size:13px; letter-spacing:.06em; text-transform:uppercase;
             color:var(--muted); font-weight:900; }}
  .meta .v {{ font-family:"DejaVu Sans Mono",monospace; font-size:14px; font-weight:700;
             white-space:nowrap; margin-top:4px; }}

  .sec {{ margin-top:52px; }}
  .sec-head {{ display:flex; align-items:baseline; gap:18px; border-top:1px solid var(--ink);
              padding-top:12px; }}
  .sec-head .n {{ font-family:"DejaVu Sans Mono",monospace; font-size:14px;
                 letter-spacing:.02em; color:var(--carmine); font-weight:700; }}
  .sec-head h2 {{ font-size:27px; line-height:1.2; font-weight:900; letter-spacing:-.015em; }}
  .sec-head .note {{ font-size:14.5px; color:var(--muted); margin-left:auto; text-align:right; }}

  .cv-block {{ display:grid; grid-template-columns:960px minmax(0,1fr); gap:36px;
              margin-top:14px; align-items:start; }}
  svg.cv {{ width:100%; height:auto; display:block; }}
  .side {{ padding-top:6px; }}
  .side h3 {{ font-size:13px; letter-spacing:.08em; text-transform:uppercase; color:var(--carmine);
             font-weight:900; }}
  .side .row {{ display:grid; grid-template-columns:minmax(0,1fr) auto; gap:12px; padding:8px 0;
               border-bottom:1px solid var(--rule); font-size:15px; }}
  .side .row span {{ color:var(--muted); }}
  .side .row b {{ font-family:"DejaVu Sans Mono",monospace; font-size:14px; text-align:right; }}
  .side .note {{ font-size:14.5px; line-height:1.5; color:var(--muted); margin-top:14px; }}
  .side .note b {{ color:var(--ink); }}

  .eqs {{ display:grid; grid-template-columns:repeat(2,minmax(0,1fr));
          grid-template-rows:repeat(6,auto); grid-auto-flow:column;
          gap:0 40px; margin-top:20px; border-top:1px solid var(--rule); }}
  .eq {{ display:grid; grid-template-columns:46px minmax(0,1fr); gap:12px; padding:13px 0 12px;
        border-bottom:1px solid var(--rule); min-width:0; }}
  .eq > div {{ min-width:0; }}
  .eq .no {{ font-family:"DejaVu Sans Mono",monospace; font-size:13px; color:var(--carmine);
            font-weight:700; padding-top:3px; }}
  .eq .sym {{ font-family:"DejaVu Sans Mono",monospace; font-size:20px; line-height:1.4; }}
  .eq .sym i {{ font-style:italic; }}
  .eq .sym sub, .eq .sym sup {{ font-size:13.5px; line-height:0; }}
  .eq .sub {{ font-family:"DejaVu Sans Mono",monospace; font-size:14px; color:var(--muted);
             margin-top:7px; line-height:1.5; }}
  .eq .sub b {{ color:var(--ink); }}

  table {{ width:100%; border-collapse:collapse; margin-top:16px; table-layout:fixed; }}
  caption {{ caption-side:top; text-align:left; font-size:14.5px; line-height:1.45;
             padding-bottom:12px; color:var(--muted); }}
  caption span {{ color:var(--carmine); font-weight:900; }}
  thead th {{ font-size:13.5px; line-height:1.35; letter-spacing:.04em; text-transform:uppercase;
             color:var(--muted); font-weight:900; text-align:left; vertical-align:top; padding:0 12px 8px 0;
             border-bottom:1px solid var(--ink); }}
  thead th .unit {{ display:block; font-weight:400; letter-spacing:0; text-transform:none; }}
  thead th.r {{ text-align:right; }}
  tbody td {{ padding:7px 12px 7px 0; border-bottom:1px solid var(--rule); font-size:14.5px;
             vertical-align:top; }}
  tbody td.r {{ text-align:right; font-family:"DejaVu Sans Mono",monospace;
                font-size:14.5px; white-space:nowrap; }}
  tbody td.strong {{ font-weight:700; }}
  tbody td.el b {{ font-size:16px; font-weight:900; display:block; }}
  tbody td.el small {{ display:block; font-size:13px; line-height:1.4;
                      color:var(--muted); margin-top:3px; }}
  tbody td.detail {{ font-size:14px; color:var(--muted); }}
  th:last-child, td:last-child {{ padding-right:0; }}
  tr.tot td {{ border-bottom:none; border-top:1px solid var(--ink); }}

  .two {{ display:grid; grid-template-columns:1.1fr 1fr; gap:40px; margin-top:14px; align-items:start; }}
  .note-p {{ font-size:15px; line-height:1.5; color:var(--muted); }}
  .note-p b {{ color:var(--ink); }}
  .note-p + .note-p {{ margin-top:10px; }}

  .balance {{ margin-top:16px; }}
  .balance-head, .balance-row {{ display:grid; grid-template-columns:minmax(0,1fr) 116px 64px; gap:12px; }}
  .balance-head {{ padding-bottom:8px; border-bottom:1px solid var(--ink); font-size:13px;
                   text-transform:uppercase; letter-spacing:.04em; font-weight:900; color:var(--muted); }}
  .balance-head span:not(:first-child), .balance-row dd {{ text-align:right; }}
  .balance-row {{ padding:7px 0; border-bottom:1px solid var(--rule); }}
  .balance-row dt b {{ display:block; font-size:16px; font-weight:900; }}
  .balance-row dt small {{ display:block; font-size:13.5px; line-height:1.4;
                          margin-top:3px; color:var(--muted); }}
  .balance-row dd {{ font-family:"DejaVu Sans Mono",monospace; white-space:nowrap; }}
  .balance-row dd:first-of-type {{ font-weight:700; }}
  .balance-row.tot {{ border-top:1px solid var(--ink); border-bottom:none; }}

  .limits {{ display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:0; margin-top:16px;
            border-top:1px solid var(--rule); }}
  .limits > div {{ padding:16px 28px 18px 0; }}
  .limits > div + div {{ border-left:1px solid var(--rule); padding-left:28px; }}
  .limits .k {{ font-size:13px; letter-spacing:.08em; text-transform:uppercase; color:var(--carmine);
               font-weight:900; }}
  .limits p {{ font-size:15px; line-height:1.5; color:#3A352C; margin-top:7px; }}
  .limits b {{ font-weight:900; }}

  .foot {{ margin-top:44px; border-top:2px solid var(--ink); padding-top:14px;
          display:flex; justify-content:space-between; gap:28px; font-size:13px; color:var(--muted); }}
  .foot b {{ color:var(--ink); }}
</style>
</head>
<body>
<div class="plate">

  <div class="kicker">
    <span>Ficha técnica · página 2 de 2</span>
    <span class="r">Modelo de perdas e custo · Novembro de 2026</span>
  </div>

  <h1>Balanço térmico · <b class="numeric">{num(Q/1000)} kW</b> · <span class="numeric">{num(E_D, 1)} kWh</span> por dia</h1>

  <div class="meta">
    <div><div class="k">Objecto</div><div class="v">2 assoalhadas · {integer(A)} m²</div></div>
    <div><div class="k">Interior</div><div class="v">{integer(T_IN)} °C · ISO 7730</div></div>
    <div><div class="k">Exterior</div><div class="v">{integer(T_OUT)} °C · solo {integer(T_GROUND)} °C</div></div>
    <div><div class="k">Perdas</div><div class="v">{num(Q_G/1000)} kW</div></div>
    <div><div class="k">A fornecer</div><div class="v">{num(Q/1000)} kW</div></div>
    <div><div class="k">Época</div><div class="v">{num(E_N/1000, 1)} MWh · {integer(E_N/A)} kWh/m²</div></div>
  </div>
  <p class="lead">Todas as equações da página 1, com os valores desta casa substituídos. Para outras áreas, outros U ou outra temperatura de conforto, trocam-se os números da tabela 1 e repetem-se as contas. O modelo é estacionário: dá a potência que mantém {integer(T_IN)} °C; a energia de aquecer uma casa fria de uma vez fica fora.</p>

  <div class="sec">
    <div class="sec-head"><span class="n">01</span><h2>O volume de controlo</h2>
      <span class="note">sistema, fronteira e fluxos</span></div>
    <div class="cv-block">
      <div>{svg_diagram()}</div>
      <div class="side">
        <h3>Condições de fronteira</h3>
        <div class="row"><span>Temperatura interior</span><b>{num(T_IN)} °C</b></div>
        <div class="row"><span>Temperatura exterior</span><b>{num(T_OUT)} °C</b></div>
        <div class="row"><span>Temperatura do solo</span><b>{num(T_GROUND)} °C</b></div>
        <div class="row"><span>Renovações de ar</span><b>{num(calc.ACH)} h⁻¹</b></div>
        <div class="row"><span>Volume interior</span><b>{integer(V)} m³</b></div>
        <div class="row"><span>Pontes térmicas</span><b>{integer(100*calc.TB_SHARE)}%</b></div>
        <div class="row"><span>UA equivalente</span><b>{num(UA, 1)} W/K</b></div>
        <p class="note"><b>Sistema:</b> o ar e a massa interior do apartamento. <b>Fronteira:</b> a face interior da envolvente, mais um plano fictício nas frinchas por onde entra o ar. O aquecimento e os ganhos entram como fluxos; as seis perdas saem. Não há acumulação: o dia é tratado como regime estacionário.</p>
      </div>
    </div>
  </div>

  <div class="sec">
    <div class="sec-head"><span class="n">02</span><h2>Equações</h2>
      <span class="note">com a substituição numérica</span></div>
    <div class="eqs">
      {eq(1, "0 = <i>Q</i><sub>h</sub> + <i>Q</i><sub>g</sub> − Σ<i>Q</i><sub>i</sub>",
          f"⇒ <i>Q</i><sub>h</sub> = {num(Q_G,1)} − {num(G,1)} = <b>{num(Q,1)} W</b>")}
      {eq(2, "<i>Q</i><sub>i</sub> = <i>U</i><sub>i</sub> · <i>A</i><sub>i</sub> · Δ<i>T</i><sub>i</sub>",
          f"parede: 1,50 × 71,6 × 10 = <b>1 074 W</b>")}
      {eq(3, "Σ<i>Q</i><sub>i</sub> = (1 + <i>f</i><sub>tb</sub>) Σ<i>U</i><sub>i</sub><i>A</i><sub>i</sub>Δ<i>T</i><sub>i</sub> + 0,34 <i>n V</i> Δ<i>T</i>",
          f"(1 + 0,10) × 3 084 + 371,3 = <b>{num(Q_G,1)} W</b>")}
      {eq(4, "<i>Q</i><sub>v</sub> = ρ <i>c</i><sub>p</sub> <i>n V</i> Δ<i>T</i> = 0,34 <i>n V</i> Δ<i>T</i>",
          f"0,34 × 0,70 × 156 × 10 = <b>{num(PARTS['Ar que entra'],1)} W</b>")}
      {eq(5, "<i>E</i><sub>d</sub> = <i>Q</i><sub>h</sub> · 24 / 1 000",
          f"{num(Q,1)} W × 24 h / 1 000 = <b>{num(E_D,1)} kWh</b>")}
      {eq(6, "HDD<sub>20</sub> = Σ máx(0; 20 − <i>T̄</i><sub>ext,d</sub>)",
          f"1 330 + (20 − 18) × 212 = <b>{integer(calc.HDD)} K·dia</b>")}
      {eq(7, "<i>E</i><sub>a</sub> = UA · HDD · 24",
          f"0,3764 × 1 754 × 24 = <b>{integer(E_A)} kWh</b>")}
      {eq(8, "Φ<sub>g</sub> = <i>N</i><sub>p</sub><i>w</i><sub>p</sub><i>t</i><sub>p</sub>/24 + <i>W</i><sub>el</sub><i>f</i><sub>el</sub>·1 000/24",
          f"90,0 + 78,1 = <b>{num(G,1)} W</b>")}
      {eq(9, "γ = <i>E</i><sub>g</sub>/<i>E</i><sub>a</sub> &nbsp;;&nbsp; <i>a</i> = <i>a</i><sub>0</sub> + τ/τ<sub>0</sub><br>η = (1 − γ<sup>a</sup>) / (1 − γ<sup>a+1</sup>)",
          f"γ = {num(calc.GAMMA,3)} ; a = 1 + 11,5/15 = {num(calc.A_COEF,2)} ; η = <b>{num(calc.ETA,3)}</b>")}
      {eq(10, "<i>E</i> = <i>E</i><sub>a</sub> − η<i>E</i><sub>g</sub>",
          f"15 844 − 0,995 × 855 = <b>{integer(E_N)} kWh</b> ({integer(E_N/A)} kWh/m²)")}
      {eq(11, "τ = <i>C</i><sub>m</sub>/<i>H</i> &nbsp;;&nbsp; <i>C</i><sub>m</sub> = <i>c</i><sub>m</sub> · <i>A</i><sub>f</sub>",
          f"260 kJ/m²K × 60 m² = {num(calc.C_M,2)} kWh/K; τ = <b>{num(calc.TAU,1)} h</b>")}
      {eq(12, "<i>C</i><sub>dia</sub> = (<i>E</i><sub>d</sub>/η<sub>s</sub>) · <i>p</i><br><i>C</i><sub>época</sub> = (<i>E</i>/η<sub>s</sub>) · <i>p</i>",
          f"bomba de calor: (86,3/3,5) × 0,2105 = <b>{num(HP_DAY)} €/dia</b>; época = {integer(E_N/3.5*calc.P_EL)} €")}
    </div>
    <p class="note-p" style="margin-top:14px">Notação: <i>Q</i> potência [W], <i>E</i> energia [kWh], <i>U</i> transmitância [W/m²K], <i>A</i> área [m²], Δ<i>T</i> diferença de temperatura [K], <i>n</i> renovações de ar por hora [h⁻¹], <i>V</i> volume [m³], τ constante de tempo [h], η factor de utilização [-]. O 0,34 é ρ<i>c</i><sub>p</sub> do ar, 1,2 kg/m³ × 1 005 J/kgK, convertido a Wh/m³K.</p>
  </div>

  <div class="sec">
    <div class="sec-head"><span class="n">03</span><h2>Geometria e envolvente</h2>
      <span class="note">áreas, transmitâncias e perdas</span></div>
    <table class="env-table">
      <caption><span>Tabela 1</span> · U típicos de construção anterior a 1990</caption>
      <colgroup><col style="width:15%"><col style="width:32%"><col style="width:10%">
        <col style="width:13%"><col style="width:9%"><col style="width:13%"><col style="width:8%"></colgroup>
      <thead><tr><th>Elemento</th><th>Hipótese</th><th class="r">A<span class="unit">m²</span></th>
        <th class="r">U<span class="unit">W/m²K</span></th><th class="r">ΔT<span class="unit">K</span></th>
        <th class="r">Q<span class="unit">W</span></th><th class="r">Quota<span class="unit">%</span></th></tr></thead>
      <tbody>{env_rows()}</tbody>
    </table>
    <div class="two">
      <div>
        <p class="note-p"><b>Áreas.</b> Perímetro {num(PERIM,1)} m × pé-direito {num(H,1)} m = {num(PERIM*H,1)} m² de parede bruta, menos {num(AW,1)} m² de janela, ficam {num(A_WALL,1)} m². Cobertura e pavimento valem {integer(A)} m² cada. Volume interior {integer(V)} m³.</p>
        <p class="note-p"><b>Transmissão.</b> Cada fluxo é <i>U·A·ΔT</i>. O pavimento usa 6 K, não 10: o solo está a {integer(T_GROUND)} °C. As pontes térmicas entram como {integer(100*calc.TB_SHARE)}% da soma das transmissões, prática de avaliação simplificada da ISO 13789; sem cálculo de ψ por nó. Os U não foram medidos: termografia e blower door dariam o valor real.</p>
      </div>
      <div>
        <p class="note-p"><b>Equivalente.</b> Dividindo o total pelos 10 K de diferença com o ar, sai um UA de {num(UA,1)} W/K. É este número que alimenta os graus-dia. Nele, o pavimento é tratado como se fosse movido pelo ar, uma aproximação com erro pequeno e de sinal incerto.</p>
        <p class="note-p"><b>Verificação.</b> {num(PARTS['Cobertura'],1)} + {num(PARTS['Paredes'],1)} + {num(PARTS['Janelas'],1)} + {num(PARTS['Pavimento'],1)} + {num(PARTS['Ar que entra'],1)} + {num(PARTS['Pontes termicas'],1)} = {num(Q_G,1)} W. Os arredondamentos fazem as percentagens somar 100,1%.</p>
      </div>
    </div>
  </div>

  <div class="sec">
    <div class="sec-head"><span class="n">04</span><h2>Energia da época</h2>
      <span class="note">{integer(calc.DAYS)} dias · {integer(calc.HDD)} graus-dia base {integer(T_IN)}</span></div>
    <div class="two">
      <div>
        <div class="balance">
          <div class="balance-head"><span>Passo</span><span>Valor</span><span>Unidade</span></div>
          <dl>
            <div class="balance-row"><dt><b>Perdas brutas da época</b><small>UA × HDD × 24</small></dt><dd>{integer(E_A)}</dd><dd>kWh</dd></div>
            <div class="balance-row"><dt><b>Ganhos internos</b><small>{num(G,1)} W × {integer(calc.DAYS)} dias × 24 h</small></dt><dd>{integer(calc.E_GN)}</dd><dd>kWh</dd></div>
            <div class="balance-row"><dt><b>Factor de utilização η</b><small>ISO 13790, γ = {num(calc.GAMMA,3)}</small></dt><dd>{num(calc.ETA,3)}</dd><dd>-</dd></div>
            <div class="balance-row"><dt><b>Ganhos aproveitados</b><small>η × ganhos</small></dt><dd>{integer(calc.ETA*calc.E_GN)}</dd><dd>kWh</dd></div>
            <div class="balance-row tot"><dt><b>Energia a fornecer</b><small>{integer(E_N/A)} kWh/m² de época</small></dt><dd>{integer(E_N)}</dd><dd>kWh</dd></div>
          </dl>
        </div>
      </div>
      <div>
        <p class="note-p"><b>Graus-dia.</b> 1 330 K·dia é a referência do Porto, base 18, em {integer(calc.DAYS)} dias de Outubro a Abril. Subir a base para {integer(T_IN)} não soma dias: soma {integer(T_IN-18)} K a cada um dos {integer(calc.DAYS)} dias. Daí 1 754 K·dia.</p>
        <p class="note-p"><b>Factor de utilização.</b> Numa casa que perde {num(E_A/1000,1)} MWh e só recebe {num(calc.E_GN/1000,2)} MWh de ganhos, γ é {num(calc.GAMMA,3)}: quase todo o ganho conta. η = {num(calc.ETA,3)} desconta a pequena parte que sobra nos dias amenos. Constante de tempo {num(calc.TAU,1)} h, a = {num(calc.A_COEF,2)}.</p>
        <p class="note-p"><b>Limite do método.</b> Os graus-dia tratam a época como uma soma de dias iguais. Um Inverno mais frio ou mais ameno move o total na proporção dos HDD, sem mudar a potência de projecto.</p>
      </div>
    </div>
  </div>

  <div class="sec">
    <div class="sec-head"><span class="n">05</span><h2>Custo do mesmo calor</h2>
      <span class="note">mesma energia útil, rendimentos por fonte</span></div>
    <table class="cost-table">
      <caption><span>Tabela 2</span> · preços ERSE de Novembro de 2026, com IVA</caption>
      <colgroup><col style="width:28%"><col style="width:15%"><col style="width:13%">
        <col style="width:16%"><col style="width:14%"><col style="width:14%"></colgroup>
      <thead><tr><th>Fonte</th><th class="r">Preço<span class="unit">€/unid.</span></th><th class="r">Rendimento</th>
        <th class="r">Calor útil<span class="unit">€/kWh</span></th><th class="r">Dia<span class="unit">€/dia</span></th>
        <th class="r">Época<span class="unit">€/época</span></th></tr></thead>
      <tbody>{cost_rows()}</tbody>
    </table>
    <div class="two">
      <div>
        <p class="note-p"><b>Preços.</b> Electricidade a {num(calc.P_EL,4)} €/kWh (0,1711 mais 23% de IVA). Gás natural a {num(calc.P_GAS)} €/kWh. Butano a {integer(calc.P_BUT)} € por botija de {num(calc.E_BUT,1)} kWh. Pellets a {num(calc.P_PEL)} €/kg e lenha a {integer(calc.P_WOOD*1000)} €/t.</p>
      </div>
      <div>
        <p class="note-p"><b>Rendimentos.</b> Bomba de calor {num(3.5,1)}, caldeira de condensação {integer(100*0.92)}%, salamandra {integer(85)}%, recuperador {integer(70)}%, botija {integer(85)}%, lareira aberta {integer(15)}%, resistência eléctrica {integer(100)}%. O COP {num(3.5,1)} tem fundamento: o limite de Carnot a {integer(T_IN)} e {integer(T_OUT)} °C é {num(COP_CARNOT,1)}, e um split real entrega 10 a 20% desse valor. Como a época inclui dias mais frios, {num(3.5,1)} é conservador.</p>
      </div>
    </div>
    <p class="note-p" style="margin-top:12px"><b>A botija perde para o radiador.</b> A botija custa {num(calc.P_BUT/calc.E_BUT,3)} € por kWh de combustível, mas {num(calc.P_BUT/calc.E_BUT/0.85,3)} € por kWh útil, contra {num(calc.P_EL,3)} € de um radiador. E o cálculo usa o poder calorífico superior; com o inferior (12,71 kWh/kg), o custo sobe a {num(calc.P_BUT/(13*12.71)/0.85,3)} €/kWh útil. A conclusão mantém-se. A lareira aberta, a 15%, precisa de {integer(FIRE_D)} kg de lenha por dia.</p>
  </div>

  <div class="sec">
    <div class="sec-head"><span class="n">06</span><h2>Cenários e limites</h2>
      <span class="note">potência e custo de energia</span></div>
    <table class="scenario-table">
      <caption><span>Tabela 3</span> · mesma casa, outras escolhas</caption>
      <colgroup><col style="width:44%"><col style="width:17%"><col style="width:10%">
        <col style="width:15%"><col style="width:14%"></colgroup>
      <thead><tr><th>Cenário</th><th class="r">Potência a fornecer</th><th class="r">Variação</th>
        <th class="r">Dia</th><th class="r">Época</th></tr></thead>
      <tbody>
        <tr><td class="el"><b>Base · {integer(T_IN)} °C</b><small>isolamento actual, bomba de calor</small></td>
          <td class="r strong">{num(Q,0)} W</td><td class="r">-</td>
          <td class="r strong">{num(HP_DAY)} €/dia</td><td class="r">{integer(E_N/3.5*calc.P_EL)} €</td></tr>
        <tr><td class="el"><b>{integer(calc.ISO_HIGH-2)} °C</b><small>meio da zona de conforto</small></td>
          <td class="r strong">{num(Q_22,0)} W</td><td class="r">+{integer(100*(Q_22/Q-1))}%</td>
          <td class="r">{num(E_D*(Q_22/Q)/3.5*calc.P_EL)} €/dia</td><td class="r">{integer(E_N*(Q_22/Q)/3.5*calc.P_EL)} €</td></tr>
        <tr><td class="el"><b>{integer(calc.ISO_HIGH)} °C</b><small>limite superior da norma</small></td>
          <td class="r strong">{num(Q_24,0)} W</td><td class="r">+{integer(100*(Q_24/Q-1))}%</td>
          <td class="r">{num(E_D*(Q_24/Q)/3.5*calc.P_EL)} €/dia</td><td class="r">{integer(E_N*(Q_24/Q)/3.5*calc.P_EL)} €</td></tr>
        <tr><td class="el"><b>Cobertura 0,25 e vidro duplo 2,8</b><small>obra pequena, sem tocar nas paredes</small></td>
          <td class="r strong">{num(Q_ROOF,0)} W</td><td class="r">−{integer(100*(1-Q_ROOF/Q))}%</td>
          <td class="r">{num(E_D*(Q_ROOF/Q)/3.5*calc.P_EL)} €/dia</td><td class="r">{integer(E_N*(Q_ROOF/Q)/3.5*calc.P_EL)} €</td></tr>
        <tr><td class="el"><b>Reabilitação total</b><small>paredes 0,5 · cobertura 0,25 · pavimento 0,5 · vidro 2,2 · 0,5 h⁻¹</small></td>
          <td class="r strong">{num(Q_REHAB,0)} W</td><td class="r">−{integer(100*(1-Q_REHAB/Q))}%</td>
          <td class="r strong">{num(REHAB_HP)} €/dia</td><td class="r">{integer(E_N*(Q_REHAB/Q)/3.5*calc.P_EL)} €</td></tr>
      </tbody>
    </table>
    <p class="note-p" style="margin-top:14px"><b>O que o cenário de reabilitação mede.</b> Reabilitar e manter o radiador desce a factura de {integer(EL_DAY*E_N/E_D)} para {integer(REHAB_EL*E_N/E_D)} € por época: {integer((EL_DAY-REHAB_EL)*E_N/E_D)} € por ano. É esse o número a comparar com 12 a 20 mil euros, cinco a nove anos de retorno. Trocar depois o radiador por uma bomba de calor leva a factura a {integer(REHAB_HP*E_N/E_D)} € por época. Comparar {num(REHAB_HP)} com {num(EL_DAY)} atribui ao isolamento o mérito das duas obras.</p>
  </div>

  <div class="sec">
    <div class="sec-head"><span class="n">07</span><h2>Validade</h2>
      <span class="note">limites do modelo</span></div>
    <div class="limits">
      <div><div class="k">Regime</div><p>Estação estacionária, aquecimento 24 h por dia. Aquecer por intermitência gasta menos energia e pede mais potência; o modelo não distingue os dois casos.</p></div>
      <div><div class="k">Fronteiras</div><p>Sem ganhos solares, sem água quente sanitária (15 a 25% de uma factura real), sem termos fixos, sem potência contratada, sem custo de equipamento.</p></div>
      <div><div class="k">Dados</div><p>U, inércia e renovações de ar são valores típicos, não medições. Numa casa concreta, a termografia e o ensaio de estanquidade mudam o resultado, às vezes em 30%.</p></div>
    </div>
  </div>

  <div class="foot">
    <span><b>Reprodução:</b> python3 calc.py imprime todos os valores; gen_ficha.py e gen_placa10.py geram as duas páginas.</span>
    <span>ISO 7730 · ISO 13790 · ISO 6946 · ISO 13789</span>
  </div>

</div>
</body>
</html>
'''

if __name__ == "__main__":
    open(__file__.rsplit("/", 1)[0] + "/ficha.html", "w").write(HTML)
    print("ficha.html escrito", len(HTML), "bytes")

"""Gera placa10.html: infografia do custo de aquecimento, pagina 1 de 2.
Todos os numeros vem de calc.py. Correr: python3 gen_placa10.py
Pagina 2 (ficha tecnica) esta em gen_ficha.py.
"""
import math
import calc

Q_GROSS = calc.Q_GROSS
GAIN = calc.GAIN
GAIN_OCC = calc.GAIN_OCC
Q = calc.Q
E_DAY = calc.E_DAY
E_SEASON = calc.E_SEASON
PARTS = calc.PARTS
T_IN, T_OUT = calc.T_IN, calc.T_OUT

CAR = "#A3122F"
INK = "#12100E"
MUT = "#6B6259"
RULE = "#DBD3C5"
ROOF = "#C4733F"
ROOF_D = "#8E4A26"

LOSS = [("1", "Telhado", "sem isolamento", PARTS["Cobertura"]),
        ("2", "Paredes", "tijolo com caixa de ar", PARTS["Paredes"]),
        ("3", "Janelas", "vidro simples", PARTS["Janelas"]),
        ("4", "Chão", "laje sobre o solo", PARTS["Pavimento"]),
        ("5", "Ar", "frinchas e ventilação", PARTS["Ar que entra"]),
        ("6", "Cantos", "pontes térmicas", PARTS["Pontes termicas"])]

def num(v, dec=2):
    """Formato português: vírgula decimal, espaço nos milhares."""
    t = f"{v:,.{dec}f}"
    return t.replace(",", "\u00a0").replace(".", ",")


def integer(v):
    return num(v, 0)


SOURCE = {name: (price, eff) for name, price, eff in calc.SOURCES}
WOOD_D = E_DAY / SOURCE["Lenha"][1] / calc.E_WOOD
PEL_D = E_DAY / SOURCE["Pellets"][1] / calc.E_PEL
FIRE_D = E_DAY / SOURCE["Lareira aberta"][1] / calc.E_WOOD
BUT_D = E_DAY / SOURCE["Botija de butano"][1] / calc.E_BUT
BUT_H = 24 / BUT_D
HP_SCOP = SOURCE["Bomba de calor"][1]

SUBS = {"Bomba de calor": f"ar condicionado · {num(HP_SCOP, 1)} kWh de calor por kWh eléctrico",
        "Lenha": f"recuperador fechado · {integer(WOOD_D)} kg de lenha por dia",
        "Pellets": f"salamandra · {integer(PEL_D)} kg de pellets por dia",
        "Gas natural": f"caldeira de condensação · {integer(100 * SOURCE['Gas natural'][1])}% de rendimento",
        "Eletricidade": f"radiador ou convector · {integer(100 * SOURCE['Eletricidade'][1])}% de rendimento",
        "Botija de butano": f"botija a {integer(calc.P_BUT)} € · uma a cada {integer(BUT_H)} horas",
        "Lareira aberta": f"lareira sem recuperador · {integer(FIRE_D)} kg/dia"}
NAMES = {"Bomba de calor": "Bomba de calor", "Lenha": "Lenha", "Pellets": "Pellets",
         "Gas natural": "Gás natural", "Eletricidade": "Electricidade",
         "Botija de butano": "Botija de butano", "Lareira aberta": "Lareira aberta"}

COST = []
for name, price, eff in calc.SOURCES:
    d = E_DAY / eff * price
    COST.append((NAMES[name], SUBS[name], d, d * 30))
COST.sort(key=lambda r: r[2])
CMAX = COST[-1][2]

base = Q
q24 = calc.load(T_in=calc.ISO_HIGH) - GAIN
# Mesmo cenário de reabilitação total de calc.report(), sempre líquido de ganhos.
REHAB = dict(Uw=0.5, Ur=0.25, Uf=0.5, Uwin=2.2, ach=0.5)
qfull = calc.load(**REHAB) - GAIN
el = E_DAY * calc.P_EL
rehab = el * qfull / base
hp = rehab / HP_SCOP

# Unidades das equivalências da placa 8; os totais vêm da energia de calc.
HEATER_KW, HEATERS = 2.0, 2
WASH_KWH, WASH_C = 0.9, 40
CAR_KWH_100 = 18.0
KM_LIS_FARO = 275.0
H_HEATER = E_DAY / HEATER_KW
WASHES = int(round(E_DAY / WASH_KWH))
KM = E_DAY / CAR_KWH_100 * 100
GAIN_PCT = 100 * GAIN / Q_GROSS
SIDE_LONG = (calc.PERIM / 2 + math.sqrt((calc.PERIM / 2) ** 2 - 4 * calc.A)) / 2
SIDE_SHORT = calc.A / SIDE_LONG


# ---------------------------------------------------------------- corte da casa
# 2D, tipo casa de bonecas: 70 px por metro
S = 70.0
GX0, GX1 = 190.0, 750.0          # faces exteriores das paredes
WT = 21.0                         # espessura da parede
GY = 508.0                        # linha do chao
WH = 2.60 * S                     # altura da parede
ROOF_RISE = 1.80 * S
WALL_TOP = GY - WH                # 326
RIDGE = WALL_TOP - ROOF_RISE      # 200
RT = 16.0                         # espessura da cobertura
PART = 470.0                      # divisoria
DOOR_TOP = GY - 2.05 * S
WIN_T, WIN_B = GY - 1.95 * S, GY - 1.15 * S


def svg_arrow(a, b, w, color=CAR):
    dx, dy = b[0] - a[0], b[1] - a[1]
    ln = math.hypot(dx, dy)
    ux, uy = dx / ln, dy / ln
    nx, ny = -uy, ux
    hl = min(ln * 0.55, w * 1.45)
    hw = w * 0.92
    bx, by = b[0] - ux * hl, b[1] - uy * hl
    o = (f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{bx:.1f}" y2="{by:.1f}" '
         f'stroke="{color}" stroke-width="{w:.2f}" stroke-linecap="butt"/>')
    o += (f'<polygon points="{b[0]:.1f},{b[1]:.1f} '
          f'{bx + nx * hw:.1f},{by + ny * hw:.1f} '
          f'{bx - nx * hw:.1f},{by - ny * hw:.1f}" fill="{color}"/>')
    return o


def svg_wave(a, b, w, color=CAR):
    """Seta ondulada para o ar."""
    x0, y0 = a
    x1, y1 = b
    n = 4
    step = (x1 - x0) / n
    d = f"M{x0:.1f},{y0:.1f}"
    for i in range(n):
        cx = x0 + step * (i + 0.5)
        d += f" Q{cx:.1f},{y0 - 13 if i % 2 == 0 else y0 + 13:.1f} {x0 + step * (i + 1):.1f},{y0:.1f}"
    o = f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{w:.2f}" stroke-linecap="round"/>'
    o += (f'<polygon points="{x1},{y1} {x1 + 16},{y1 - w * 1.1:.1f} {x1 + 16},{y1 + w * 1.1:.1f}" '
          f'fill="{color}"/>')
    return o


def badge(p, n, r=15):
    return (f'<circle cx="{p[0]:.1f}" cy="{p[1]:.1f}" r="{r}" fill="{INK}"/>'
            f'<text x="{p[0]:.1f}" y="{p[1] + 1:.1f}" font-family="Lato, DejaVu Sans, sans-serif" '
            f'font-size="15" fill="#FFFFFF" text-anchor="middle" '
            f'dominant-baseline="middle" font-weight="900">{n}</text>')


def lbl(x, y, s, size=17, color=CAR, anchor="start", weight="900"):
    return (f'<text x="{x:.1f}" y="{y:.1f}" font-family="Lato, DejaVu Sans, sans-serif" '
            f'font-size="{size}" fill="{color}" text-anchor="{anchor}" '
            f'dominant-baseline="middle" font-weight="{weight}">{s}</text>')


def drawing():
    o = ['<defs>'
         '<pattern id="cut" width="7" height="7" patternUnits="userSpaceOnUse" '
         'patternTransform="rotate(45)">'
         '<line x1="0" y1="0" x2="0" y2="7" stroke="#12100E" stroke-width="1.1" '
         'stroke-opacity="0.30"/></pattern>'
         '</defs>']

    RID = (GX0 + GX1) / 2          # cumeada ao centro

    # ---------------- interior
    o.append(f'<rect x="{GX0}" y="{WALL_TOP}" width="{GX1 - GX0}" height="{GY - WALL_TOP}" fill="#FDF7E7"/>')
    o.append(f'<rect x="{GX0}" y="{GY}" width="{GX1 - GX0}" height="14" fill="#F1E7D0"/>')

    # mobilia
    o.append(f'<rect x="250" y="468" width="88" height="40" rx="4" fill="#F6EBD4" stroke="#8A7F6C" stroke-width="2"/>')
    o.append(f'<rect x="540" y="466" width="112" height="42" rx="6" fill="#F6EBD4" stroke="#8A7F6C" stroke-width="2"/>')
    o.append(f'<rect x="540" y="456" width="112" height="12" rx="5" fill="#EFE1C4" stroke="#8A7F6C" stroke-width="2"/>')

    # ---------------- paredes cortadas (hachuradas)
    def wall(x, y, w, h):
        return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#FBF3E0" '
                f'stroke="{INK}" stroke-width="2.6"/>'
                f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="url(#cut)" stroke="none"/>')

    o.append(wall(GX0, WALL_TOP, WT, GY - WALL_TOP))
    o.append(wall(GX1 - WT, WALL_TOP, WT, GY - WALL_TOP))
    o.append(wall(PART, WALL_TOP, 12, GY - WALL_TOP))

    # porta na parede esquerda
    o.append(f'<rect x="{GX0}" y="{DOOR_TOP}" width="{WT}" height="{GY - DOOR_TOP}" fill="#FDF7E7"/>')
    o.append(f'<line x1="{GX0}" y1="{DOOR_TOP}" x2="{GX0 + WT}" y2="{DOOR_TOP}" stroke="{INK}" stroke-width="2.6"/>')
    o.append(f'<path d="M{GX0 + WT:.1f},{GY - 4:.1f} L{GX0 + WT + 52:.1f},{GY - 62:.1f}" '
             f'fill="none" stroke="{INK}" stroke-width="2.2" stroke-dasharray="6 5"/>')

    # janela na parede direita
    o.append(f'<rect x="{GX1 - 62}" y="{WIN_T}" width="62" height="{WIN_B - WIN_T}" fill="#C3DADF" '
             f'stroke="{INK}" stroke-width="2.6"/>')
    o.append(f'<line x1="{GX1 - 31}" y1="{WIN_T}" x2="{GX1 - 31}" y2="{WIN_B}" stroke="{INK}" stroke-width="1.8"/>')

    # ---------------- cobertura (macica, assente nas paredes)
    o.append(f'<polygon points="{GX0 - 20},{WALL_TOP} {RID:.0f},{RIDGE} {GX1 + 20},{WALL_TOP}" '
             f'fill="{ROOF}" stroke="{INK}" stroke-width="2.8" stroke-linejoin="round"/>')
    o.append(f'<line x1="{GX0 - 20}" y1="{WALL_TOP}" x2="{GX1 + 20}" y2="{WALL_TOP}" '
             f'stroke="{INK}" stroke-width="2.6"/>')

    # ---------------- laje e solo
    o.append(f'<rect x="{GX0 - 22}" y="{GY}" width="{GX1 - GX0 + 44}" height="16" fill="#EDE2C9" '
             f'stroke="{INK}" stroke-width="2.6"/>')
    o.append(f'<rect x="{GX0 - 22}" y="{GY}" width="{GX1 - GX0 + 44}" height="16" fill="url(#cut)" stroke="none"/>')
    o.append(f'<line x1="60" y1="{GY + 16}" x2="880" y2="{GY + 16}" stroke="{INK}" stroke-width="2.4"/>')
    ticks = "".join(f'<line x1="{x}" y1="{GY + 16}" x2="{x - 12}" y2="{GY + 32}" '
                    f'stroke="{INK}" stroke-width="1.6" stroke-opacity="0.45"/>'
                    for x in range(70, 890, 26))
    o.append(ticks)

    # ---------------- setas (largura proporcional a perda)
    k = 22.0 / PARTS["Cobertura"]
    w_roof, w_wall = PARTS["Cobertura"] * k, PARTS["Paredes"] * k
    w_win, w_flr = PARTS["Janelas"] * k, PARTS["Pavimento"] * k
    w_air, w_tb = PARTS["Ar que entra"] * k, PARTS["Pontes termicas"] * k

    o.append(svg_arrow((RID, 196), (RID, 108), w_roof))                 # 1 telhado
    o.append(svg_arrow((750, 344), (836, 344), w_wall))                 # 2 paredes
    o.append(svg_arrow((700, 399), (836, 399), w_win))                  # 3 janelas
    o.append(svg_arrow((380, 526), (380, 596), w_flr))                  # 4 chao
    o.append(svg_wave((196, 462), (104, 462), w_air))                   # 5 ar
    o.append(svg_arrow((206, 512), (144, 574), w_tb))                   # 6 cantos

    # ---------------- badges
    o.append(badge((RID, 82), "1"))
    o.append(lbl(RID + 24, 96, f"{integer(PARTS['Cobertura'])} W"))
    o.append(badge((850, 344), "2"))
    o.append(lbl(850, 316, f"{integer(PARTS['Paredes'])} W", 17, CAR, "middle"))
    o.append(badge((850, 399), "3"))
    o.append(lbl(850, 433, f"{integer(PARTS['Janelas'])} W", 17, CAR, "middle"))
    o.append(badge((380, 622), "4"))
    o.append(lbl(380, 654, f"{integer(PARTS['Pavimento'])} W", 17, CAR, "middle"))
    o.append(badge((80, 462), "5"))
    o.append(lbl(80, 496, f"{integer(PARTS['Ar que entra'])} W", 17, CAR, "middle"))
    o.append(badge((122, 594), "6"))
    o.append(lbl(122, 626, f"{integer(PARTS['Pontes termicas'])} W", 17, CAR, "middle"))

    # ---------------- temperaturas
    o.append(lbl(96, 236, f"{integer(T_OUT)} °C", 26, INK))
    o.append(lbl(96, 264, "na rua", 14, MUT, "start", "700"))
    o.append(lbl(300, 356, f"{integer(T_IN)} °C", 26, CAR))
    o.append(lbl(300, 384, "em casa", 14, MUT, "start", "700"))

    return ('<svg class="iso" viewBox="0 0 900 690" xmlns="http://www.w3.org/2000/svg">'
            + "".join(o) + "</svg>")


# ---------------------------------------------------------------- pictogramas
def ico_heater():
    fins = "".join(f'<rect x="{22 + i * 12}" y="46" width="7" height="26" rx="3" fill="{CAR}" opacity="0.9"/>'
                   for i in range(5))
    return (f'<svg viewBox="0 0 100 100" class="pict">'
            f'<path d="M26 34 q7 -10 14 0 t14 0" fill="none" stroke="{CAR}" stroke-width="3.2" stroke-linecap="round"/>'
            f'<path d="M44 22 q7 -10 14 0 t14 0" fill="none" stroke="{CAR}" stroke-width="3.2" '
            f'stroke-linecap="round" opacity="0.55"/>'
            f'<rect x="14" y="40" width="72" height="40" rx="7" fill="#fff" stroke="{INK}" stroke-width="3.4"/>'
            f'{fins}</svg>')


def ico_washer():
    return (f'<svg viewBox="0 0 100 100" class="pict">'
            f'<rect x="16" y="12" width="68" height="76" rx="9" fill="#fff" stroke="{INK}" stroke-width="3.4"/>'
            f'<rect x="24" y="19" width="20" height="7" rx="2" fill="{CAR}" opacity="0.85"/>'
            f'<circle cx="70" cy="23" r="3.4" fill="{CAR}"/>'
            f'<circle cx="50" cy="60" r="22" fill="none" stroke="{INK}" stroke-width="3.4"/>'
            f'<circle cx="50" cy="60" r="14" fill="#C3DADF" stroke="{INK}" stroke-width="2.6"/>'
            f'<path d="M40 62 q5 -7 10 0 t10 0" fill="none" stroke="{INK}" stroke-width="2.2" opacity="0.6"/>'
            f'</svg>')


def ico_car():
    return (f'<svg viewBox="0 0 100 100" class="pict">'
            f'<path d="M8 68 L8 56 Q8 50 15 49 L24 48 L36 33 Q39 30 44 30 L68 30 Q74 30 77 35 '
            f'L85 49 L92 52 Q95 54 95 58 L95 68 Q95 71 92 71 L88 71 A10 10 0 0 0 68 71 '
            f'L32 71 A10 10 0 0 0 12 71 L11 71 Q8 71 8 68 Z" '
            f'fill="#fff" stroke="{INK}" stroke-width="3.4" stroke-linejoin="round"/>'
            f'<path d="M32 46 L41 34 L52 34 L52 46 Z" fill="#C3DADF" stroke="{INK}" stroke-width="2"/>'
            f'<path d="M57 34 L66 34 Q70 34 72 38 L76 46 L57 46 Z" fill="#C3DADF" stroke="{INK}" stroke-width="2"/>'
            f'<circle cx="32" cy="71" r="9" fill="{INK}"/><circle cx="32" cy="71" r="3.6" fill="#fff"/>'
            f'<circle cx="68" cy="71" r="9" fill="{INK}"/><circle cx="68" cy="71" r="3.6" fill="#fff"/>'
            f'<path d="M50 52 L44 61 L50 61 L47 69 L57 58 L51 58 Z" fill="{CAR}"/>'
            f'</svg>')


def hours_chart():
    full = int(H_HEATER // 24)
    rest = H_HEATER - full * 24
    labels = ["1.º dia", "2.º dia", "3.º dia"]
    rows = []
    for d in range(full + (1 if rest > 0.05 else 0)):
        h = 24 if d < full else rest
        pct = 100 * h / 24
        if pct > 34:
            tag = f'<em class="in" style="right:calc({100 - pct:.3f}% + 10px)">{h:.0f} h</em>'
        else:
            tag = (f'<em class="out" style="left:calc({pct:.1f}% + 10px)">'
                   f'{h:.0f} h</em>')
        rows.append(f'<div class="hrow"><span>{labels[d]}</span>'
                    f'<div class="hbar"><i style="width:{pct:.1f}%"></i>{tag}</div></div>')
    return f'<div class="hchart">{"".join(rows)}</div>'


def wash_grid():
    cells = "".join('<i></i>' for _ in range(WASHES))
    return f'<div class="wgrid">{cells}</div>'


def km_strip():
    p_faro = 100 * KM_LIS_FARO / KM
    return (f'<div class="km">'
            f'<div class="kmline">'
            f'<span class="dot" style="left:0"></span>'
            f'<span class="dot mid" style="left:{p_faro:.1f}%"></span>'
            f'<span class="dot end" style="left:100%"></span>'
            f'</div>'
            f'<div class="kmlab">'
            f'<span class="up" style="left:0">Lisboa</span>'
            f'<span class="down" style="left:{p_faro:.1f}%">Faro · {integer(KM_LIS_FARO)} km</span>'
            f'<span class="up end" style="left:100%">+{integer(KM - KM_LIS_FARO)} km</span>'
            f'</div></div>')


# ---------------------------------------------------------------- blocos html
def loss_rows():
    mx = max(v for _, _, _, v in LOSS)
    out = []
    for n, name, sub, v in LOSS:
        pct = 100 * v / Q_GROSS
        out.append(f'''<div class="lrow">
  <div class="lnum">{n}</div>
  <div class="lname">{name}<small>{sub}</small></div>
  <div class="lbar"><i style="width:{100 * v / mx:.2f}%"></i></div>
  <div class="lpct">{num(pct, 1)}<span>%</span></div>
</div>''')
    return "\n".join(out)


def cost_rows():
    out = []
    for name, sub, day, month in COST:
        pct = 100 * day / CMAX
        out.append(f'''<div class="crow">
  <div class="cname">{name}<small>{sub}</small></div>
  <div class="ctrack"><i style="width:{pct:.2f}%"></i></div>
  <div class="cday">{num(day)}<span> €</span></div>
  <div class="cmonth">{integer(month)}<span> €</span></div>
</div>''')
    return "\n".join(out)


TICKS = "".join(
    f'<div class="tick{" start" if v == 0 else ""}" style="left:{100 * v / CMAX:.3f}%"><b>{v}</b></div>'
    for v in range(0, 26, 5))
TICKS += f'<div class="tick end" style="left:100%"><b>{num(CMAX)}</b></div>'

T_LO, T_HI = 0.0, 26.0


def tx(t):
    return 100 * (t - T_LO) / (T_HI - T_LO)


HTML = f'''<!DOCTYPE html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<title>O calor que sai de uma casa sem isolamento</title>
<style>
  * {{ margin:0; padding:0; box-sizing:border-box; }}
  :root {{ --paper:#FFFFFF; --ink:{INK}; --muted:{MUT}; --rule:{RULE};
           --carmine:{CAR}; --band:#F7E6E9; }}
  html, body {{ background:var(--paper); }}
  body {{ font-family:"Lato","DejaVu Sans",Arial,sans-serif; color:var(--ink);
         -webkit-font-smoothing:antialiased; font-variant-numeric:tabular-nums; }}
  .plate {{ width:1500px; background:var(--paper); padding:50px 56px 40px; }}

  .kicker {{ display:flex; justify-content:space-between; align-items:baseline;
            font-size:14px; letter-spacing:.2em; text-transform:uppercase;
            font-weight:900; color:var(--carmine); border-bottom:4px solid var(--ink);
            padding-bottom:10px; }}
  .kicker .r {{ color:var(--muted); letter-spacing:.14em; }}

  h1 {{ font-size:94px; line-height:.94; font-weight:900; letter-spacing:-.038em;
       margin-top:30px; max-width:1200px; }}
  h1 b {{ color:var(--carmine); }}
  .deck {{ font-size:28px; line-height:1.45; color:#3A352C; margin-top:24px; max-width:1220px; }}
  .deck b {{ font-weight:900; color:var(--ink); }}

  .tbar {{ margin-top:40px; position:relative; height:112px; }}
  .tbar .band {{ position:absolute; top:44px; height:24px;
                left:{tx(calc.ISO_LOW):.1f}%; width:{tx(calc.ISO_HIGH) - tx(calc.ISO_LOW):.1f}%; background:var(--band); }}
  .tbar .axis {{ position:absolute; top:56px; left:0; right:0; border-top:3px solid var(--ink); }}
  .tbar .tick {{ position:absolute; top:50px; width:2px; height:14px; background:var(--ink); }}
  .tbar .tick b {{ position:absolute; top:20px; left:-50%; font-size:15px;
                  color:var(--muted); font-weight:700; }}
  .tbar .mark {{ position:absolute; top:40px; }}
  .tbar .mark i {{ position:absolute; left:-2px; width:4px; height:24px; background:var(--ink); }}
  .tbar .mark span {{ position:absolute; left:0; transform:translateX(-50%); top:52px;
                     white-space:nowrap; font-size:18px; font-weight:900; }}
  .tbar .mark.out span {{ top:-28px; }}
                 color:var(--muted); font-weight:700; }}
  .tbar .mark.in i {{ background:var(--carmine); }}
  .tbar .mark.in span {{ color:var(--carmine); }}
  .tbar .zona {{ position:absolute; top:6px; left:{tx(calc.ISO_LOW):.1f}%;
                width:{tx(calc.ISO_HIGH) - tx(calc.ISO_LOW):.1f}%; text-align:center; font-size:14px;
                font-weight:900; color:var(--carmine); white-space:nowrap; }}

  .sec {{ margin-top:62px; }}
  .sec-head {{ display:flex; align-items:baseline; gap:20px; border-top:4px solid var(--ink);
              padding-top:14px; }}
  .sec-head .n {{ font-size:18px; letter-spacing:.06em; color:var(--carmine); font-weight:900; }}
  .sec-head h2 {{ font-size:52px; font-weight:900; letter-spacing:-.024em; }}
  .sec-head .note {{ font-size:16px; color:var(--muted); margin-left:auto; }}

  .draw {{ display:grid; grid-template-columns:800px 1fr; gap:52px; margin-top:20px;
          align-items:start; }}
  svg.iso {{ width:100%; height:auto; display:block; }}
  .cap {{ font-size:18.5px; line-height:1.5; color:var(--muted); margin-top:10px; max-width:760px; }}
  .cap b {{ color:var(--ink); }}
  .lrow {{ display:grid; grid-template-columns:36px 1fr 70px 86px; gap:16px;
          align-items:center; padding:16px 0; border-bottom:1px solid var(--rule); }}
  .lrow:first-child {{ border-top:2px solid var(--ink); }}
  .lnum {{ width:32px; height:32px; border-radius:50%; background:var(--ink); color:#fff;
          font-size:16px; font-weight:900; display:flex; align-items:center;
          justify-content:center; }}
  .lname {{ font-size:26px; font-weight:900; line-height:1.1; }}
  .lname small {{ display:block; font-size:16px; font-weight:400; color:var(--muted);
                 margin-top:3px; }}
  .lbar {{ height:10px; background:#EFEADE; }}
  .lbar i {{ display:block; height:10px; background:var(--carmine); }}
  .lpct {{ font-size:23px; font-weight:900; text-align:right; }}
  .lpct span {{ font-size:16px; }}
  .ltot {{ margin-top:22px; font-size:19px; color:var(--muted); line-height:1.5; }}
  .ltot b {{ color:var(--ink); font-weight:900; }}

  .hyp {{ display:grid; grid-template-columns:repeat(3,1fr); gap:0; margin-top:26px;
         border-top:2px solid var(--ink); border-bottom:1px solid var(--rule); }}
  .hyp > div {{ padding:22px 34px 26px 0; }}
  .hyp > div + div {{ border-left:1px solid var(--rule); padding-left:34px; }}
  .hyp .k {{ font-size:13.5px; letter-spacing:.13em; text-transform:uppercase;
            color:var(--carmine); font-weight:900; }}
  .hyp p {{ font-size:19.5px; line-height:1.5; color:#3A352C; margin-top:10px; max-width:390px; }}
  .hyp b {{ color:var(--ink); font-weight:900; }}

  .equiv {{ display:grid; grid-template-columns:1fr 1fr 1fr; gap:0; margin-top:20px;
           border-top:2px solid var(--ink); }}
  .eq {{ padding:26px 34px 0 0; }}
  .eq + .eq {{ border-left:1px solid var(--rule); padding-left:34px; }}
  .eq .top {{ display:flex; align-items:flex-start; gap:18px; }}
  svg.pict {{ width:104px; height:104px; flex:0 0 104px; }}
  .eq .big {{ font-size:64px; font-weight:900; letter-spacing:-.04em; line-height:.9;
             padding-top:8px; }}
  .eq .big span {{ display:block; font-size:22px; letter-spacing:0; margin-top:6px;
                  font-weight:700; }}
  .eq .viz {{ margin-top:20px; min-height:118px; }}
  .eq .t {{ font-size:19px; line-height:1.5; color:#3A352C; margin-top:16px; max-width:380px; }}
  .eq .u {{ font-size:15px; color:var(--muted); margin-top:8px; font-weight:700; }}

  .hchart {{ display:flex; flex-direction:column; gap:8px; }}
  .hrow {{ display:grid; grid-template-columns:60px 1fr; gap:10px; align-items:center; }}
  .hrow span {{ font-size:13px; letter-spacing:.06em; text-transform:uppercase;
                color:var(--muted); font-weight:900; }}
  .hbar {{ position:relative; height:30px; background:#EFEADE; }}
  .hbar i {{ display:block; height:30px; background:var(--carmine); }}
  .hbar em {{ position:absolute; right:10px; top:0; line-height:30px; font-style:normal;
             font-size:15px; font-weight:900; color:#fff; }}
  .hbar em.out {{ right:auto; color:var(--carmine); }}
  .wgrid {{ display:grid; grid-template-columns:repeat(12, 12px); gap:4px; }}
  .wgrid i {{ width:12px; height:12px; background:var(--carmine); display:block; }}
  .km {{ padding-top:8px; }}
  .kmline {{ position:relative; height:4px; background:var(--ink); margin:44px 0 0; }}
  .kmline .dot {{ position:absolute; top:-7px; width:18px; height:18px; border-radius:50%;
                 background:#fff; border:4px solid var(--ink); margin-left:-9px; }}
  .kmline .dot.mid {{ border-color:var(--carmine); }}
  .kmline .dot.end {{ border-color:var(--carmine); }}
  .kmlab {{ position:relative; height:60px; margin-top:10px; }}
  .kmlab span {{ position:absolute; font-size:14.5px; font-weight:700; color:var(--muted);
                transform:translateX(-50%); white-space:nowrap; }}
  .kmlab span.up {{ bottom:26px; }}
  .kmlab span.down {{ top:0; }}
  .kmlab span:first-child {{ transform:none; }}
  .kmlab span.end {{ transform:translateX(-100%); color:var(--carmine); font-weight:900; }}

  .axiswrap {{ display:grid; grid-template-columns:320px 1fr 128px 106px; gap:20px; margin-top:26px; }}
  .axis {{ position:relative; height:30px; }}
  .axis .base {{ position:absolute; left:0; right:0; top:14px; border-top:3px solid var(--ink); }}
  .axis .tick {{ position:absolute; top:2px; }}
  .axis .tick::before {{ content:""; position:absolute; top:12px; width:2px; height:8px;
                        background:var(--ink); }}
  .axis .tick b {{ position:absolute; left:0; transform:translateX(-50%); font-size:14px;
                  color:var(--muted); font-weight:700; white-space:nowrap; }}
  .axis .tick.start b {{ transform:none; }}
  .axis .tick.end b {{ transform:translateX(-100%); }}
  .chead {{ display:grid; grid-template-columns:320px 1fr 128px 106px; gap:20px;
           margin-top:6px; font-size:13px; letter-spacing:.14em; text-transform:uppercase;
           color:var(--muted); font-weight:900; }}
  .chead .r {{ text-align:right; }}
  .crow {{ display:grid; grid-template-columns:320px 1fr 128px 106px; gap:20px;
          align-items:center; padding:13px 0; border-bottom:1px solid var(--rule); }}
  .crow:first-child {{ border-top:1px solid var(--rule); }}
  .cname {{ font-size:25px; font-weight:900; line-height:1.15; }}
  .cname small {{ display:block; font-size:16px; font-weight:400; color:var(--muted);
                 margin-top:4px; line-height:1.35; }}
  .ctrack {{ position:relative; height:34px; background:#F1ECE1; }}
  .ctrack i {{ position:absolute; left:0; top:0; height:34px; background:var(--carmine); }}
  .cday {{ font-size:30px; font-weight:900; text-align:right; }}
  .cday span, .cmonth span {{ font-size:15px; font-weight:700; }}
  .cmonth {{ font-size:19px; color:var(--muted); text-align:right; font-weight:700; }}
  .cnote {{ font-size:17.5px; color:var(--muted); margin-top:18px; line-height:1.55;
           max-width:1040px; }}
  .cnote b {{ color:var(--ink); }}

  .cascada {{ display:grid; grid-template-columns:1fr 178px 1fr 178px 1fr; align-items:stretch;
             border-top:3px solid var(--ink); border-bottom:3px solid var(--ink);
             margin-top:20px; }}
  .cs {{ padding:24px 24px 26px 0; }}
  .cs .k {{ font-size:12.5px; letter-spacing:.13em; text-transform:uppercase;
           color:var(--muted); font-weight:900; }}
  .cs .v {{ font-size:68px; font-weight:900; letter-spacing:-.045em; margin-top:8px;
           line-height:1; }}
  .cs .v span {{ font-size:22px; letter-spacing:0; }}
  .cs .d {{ font-size:18px; line-height:1.5; color:#3A352C; margin-top:12px; max-width:300px; }}
  .cs.good .v {{ color:var(--carmine); }}
  .delta {{ border-left:1px solid var(--rule); padding:24px 0 24px 20px; }}
  .delta .p {{ font-size:42px; font-weight:900; color:var(--carmine); letter-spacing:-.03em; }}
  .delta .w {{ font-size:15px; color:var(--muted); margin-top:6px; line-height:1.4; }}

  .foot {{ margin-top:52px; border-top:4px solid var(--ink); padding-top:18px;
          display:grid; grid-template-columns:1fr 1fr; gap:52px; font-size:17px;
          line-height:1.6; color:var(--muted); }}
  .foot b {{ color:var(--ink); }}
  .foot p + p {{ margin-top:10px; }}
  .tb {{ margin-top:26px; display:grid; grid-template-columns:repeat(6,1fr);
        border:3px solid var(--ink); }}
  .tb div {{ padding:10px 14px 11px; border-right:1px solid var(--rule); }}
  .tb div:last-child {{ border-right:none; }}
  .tb .k {{ font-size:12px; letter-spacing:.14em; text-transform:uppercase;
           color:var(--muted); font-weight:900; }}
  .tb .v {{ font-size:18px; font-weight:900; margin-top:4px; }}
  .tb .norma .v {{ font-size:15px; white-space:nowrap; }}
</style>
</head>
<body>
<div class="plate">

  <div class="kicker">
    <span>O calor de uma casa sem isolamento</span>
    <span class="r">Página 1 de 2 · Portugal · Inverno de 2026</span>
  </div>

  <h1>Esta casa pede <b>dois aquecedores de {integer(HEATER_KW)} kW</b>, com pouca folga</h1>
  <p class="deck">Duas assoalhadas de {integer(calc.A)} m², construídas antes de 1990, sem isolamento. Com <b>{integer(T_OUT)} °C na rua</b> e <b>{integer(T_IN)} °C em casa</b> (limite inferior da <b>ISO 7730</b>), a casa perde <b>{num(Q_GROSS/1000)} kW</b>. Ocupantes e aparelhos devolvem <b>{integer(GAIN)} W</b>; ficam <b>{num(Q/1000)} kW a fornecer</b>, contra <b>{num(HEATERS * HEATER_KW)} kW</b> de dois aquecedores. Repor um dia custa <b>{num(E_DAY, 1)} kWh</b>, entre <b>{num(COST[0][2])} e {num(CMAX)} €</b>.</p>

  <div class="tbar">
    <div class="band"></div>
    <div class="axis"></div>
    {''.join(f'<div class="tick" style="left:{tx(t):.1f}%"><b>{t}</b></div>' for t in (0, 5, 10, 15, 20, 25))}
    <div class="zona">zona de conforto · ISO 7730 · {integer(calc.ISO_LOW)} a {integer(calc.ISO_HIGH)} °C</div>
    <div class="mark out" style="left:{tx(T_OUT):.1f}%"><i></i><span>{integer(T_OUT)} °C na rua</span></div>
    <div class="mark in" style="left:{tx(T_IN):.1f}%"><i></i><span>{integer(T_IN)} °C em casa</span></div>
  </div>

  <div class="sec">
    <div class="sec-head"><span class="n">01</span><h2>O calor sai por seis pontos</h2>
      <span class="note">{integer(Q_GROSS)} W repartidos</span></div>
    <div class="draw">
      <div>
        {drawing()}
        <p class="cap"><b>Cada seta tem a largura da perda que representa</b>, na mesma escala.</p>
      </div>
      <div>
        {loss_rows()}
        <p class="ltot">Total <b>{num(Q_GROSS/1000)} kW</b>, antes dos {integer(GAIN)} W de ganhos internos.</p>
      </div>
    </div>
  </div>

  <div class="sec">
    <div class="sec-head"><span class="n">02</span><h2>Hipóteses</h2>
      <span class="note">ganhos, inércia, envolvente</span></div>
    <div class="hyp">
      <div><div class="k">Ganhos internos</div>
        <p>Duas pessoas durante {integer(calc.OCC_HOURS)} h por dia, mais {num(calc.APPL_WH, 1)} kWh de aparelhos e luz: <b>{integer(GAIN)} W</b>, {num(GAIN_PCT, 1)}% das perdas, já descontados.</p></div>
      <div><div class="k">Inércia</div>
        <p>Guarda <b>{num(calc.C_M, 2)} kWh por grau</b>: desligado o aquecimento, desce aos {integer(calc.T_SETBACK)} °C em {num(calc.COAST_H, 1)} h. A inércia atrasa o arrefecimento, não reduz a energia em regime contínuo.</p></div>
      <div><div class="k">Envolvente</div>
        <p>Solo a {integer(calc.T_GROUND)} °C, <b>{num(calc.ACH, 1)} renovações de ar por hora</b> e pontes térmicas a {integer(100 * calc.TB_SHARE)}% da transmissão. U típicos, sem medição.</p></div>
    </div>
  </div>

  <div class="sec">
    <div class="sec-head"><span class="n">03</span><h2>Noutras unidades</h2>
      <span class="note">{num(E_DAY, 1)} kWh por dia</span></div>
    <div class="equiv">
      <div class="eq">
        <div class="top">{ico_heater()}<div class="big">{integer(H_HEATER)}<span>horas de um aquecedor de {integer(HEATER_KW)} kW</span></div></div>
        <div class="viz">{hours_chart()}</div>
        <div class="t">{integer(H_HEATER)} horas seguidas, um dia e {integer(H_HEATER - 24)} horas. Manter {integer(T_IN)} °C exige {num(Q/1000)} kW contínuos; dois aquecedores dão {num(HEATERS * HEATER_KW)} kW.</div>
        <div class="u">{num(E_DAY, 1)} kWh ÷ {integer(HEATER_KW)} kW</div>
      </div>
      <div class="eq">
        <div class="top">{ico_washer()}<div class="big">{WASHES}<span>máquinas de lavar</span></div></div>
        <div class="viz">{wash_grid()}</div>
        <div class="t">Cada quadrado é um ciclo de {num(WASH_KWH, 1)} kWh a {integer(WASH_C)} °C: {integer(WASHES)} por dia, um a cada {integer(24 * 60 / WASHES)} minutos.</div>
        <div class="u">{num(E_DAY, 1)} ÷ {num(WASH_KWH, 1)} kWh por ciclo</div>
      </div>
      <div class="eq">
        <div class="top">{ico_car()}<div class="big">{integer(KM)}<span>km num carro eléctrico</span></div></div>
        <div class="viz">{km_strip()}</div>
        <div class="t">Lisboa-Faro são {integer(KM_LIS_FARO)} km. Sobram {integer(KM - KM_LIS_FARO)} km, quase a viagem de volta, a {integer(CAR_KWH_100)} kWh por 100 km.</div>
        <div class="u">{num(E_DAY, 1)} ÷ {integer(CAR_KWH_100)} × 100</div>
      </div>
    </div>
  </div>

  <div class="sec">
    <div class="sec-head"><span class="n">04</span><h2>Sete fontes, sete preços</h2>
      <span class="note">preços ERSE com IVA · mesmo calor entregue</span></div>
    <div class="axiswrap">
      <div></div>
      <div class="axis"><div class="base"></div>{TICKS}</div>
      <div></div><div></div>
    </div>
    <div class="chead"><span>Fonte de calor</span><span>€ por dia, na mesma escala</span><span class="r">Por dia</span><span class="r">Por mês</span></div>
    {cost_rows()}
    <p class="cnote"><b>As barras medem todas o mesmo calor entregue</b>, de 0 a {num(CMAX)} €, para o mesmo calor entregue em casa, já com o rendimento de cada aparelho. Uma botija a {integer(calc.P_BUT)} € dá {num(SOURCE['Botija de butano'][0] / SOURCE['Botija de butano'][1], 3)} € por kWh útil; um radiador eléctrico, a {num(calc.P_EL, 3)} €. Mês de 30 dias a este ritmo.</p>
  </div>

  <div class="sec">
    <div class="sec-head"><span class="n">05</span><h2>A mesma casa, em três estados</h2>
      <span class="note">mesmo conforto, três facturas</span></div>
    <div class="cascada">
      <div class="cs bad"><div class="k">Hoje · radiador eléctrico</div>
        <div class="v">{num(el)}<span> €/dia</span></div>
        <div class="d">Cada kWh de calor custa um kWh de electricidade.</div></div>
      <div class="delta"><div class="p">-{round(100 * (1 - qfull / base))}%</div>
        <div class="w">só isolamento, mesmo radiador</div></div>
      <div class="cs"><div class="k">Reabilitada · mesmo radiador</div>
        <div class="v">{num(rehab)}<span> €/dia</span></div>
        <div class="d">Paredes a {num(REHAB['Uw'], 1)} W/m²K, telhado a {num(REHAB['Ur'])}, chão a {num(REHAB['Uf'], 1)}, vidro duplo a {num(REHAB['Uwin'], 1)}.</div></div>
      <div class="delta"><div class="p">-{round(100 * (1 - hp / rehab))}%</div>
        <div class="w">depois, bomba de calor em vez do radiador</div></div>
      <div class="cs good"><div class="k">Reabilitada · bomba de calor</div>
        <div class="v">{num(hp)}<span> €/dia</span></div>
        <div class="d">{num(HP_SCOP, 1)} kWh de calor por kWh eléctrico. Menos {round(100 * (1 - hp / el))}% do que hoje.</div></div>
    </div>
  </div>

  <div class="foot">
    <div>
      <p><b>Método.</b> Transmissão (U · A · ΔT) mais ventilação (0,34 · n · V · ΔT), com pontes térmicas a {integer(100 * calc.TB_SHARE)}% da transmissão. U de construção anterior a 1990: paredes {num(calc.U_WALL, 1)}, telhado {num(calc.U_ROOF, 1)}, pavimento {num(calc.U_FLOOR, 1)}, vidro simples {num(calc.U_WIN, 1)} W/m²K, sem medição.</p>
      <p><b>Regime.</b> Estacionário, 24 h por dia, a manter {integer(T_IN)} °C, o limite inferior da zona de conforto da ISO 7730. A {integer(calc.ISO_HIGH)} °C a potência sobe para {num(q24 / 1000)} kW, mais {integer(100 * (q24 / Q - 1))}%. Os {num(E_DAY, 1)} kWh são o dia de projecto a {integer(T_OUT)} °C; a época usa graus-dia.</p>
    </div>
    <div>
      <p><b>Época.</b> {integer(calc.A)} m², {num(SIDE_LONG)} por {num(SIDE_SHORT)} m, pé-direito {num(calc.H_M)} m, {integer(calc.A_WIN)} m² de janela. {integer(calc.DAYS)} dias, {integer(calc.HDD)} graus-dia base {integer(T_IN)}, {integer(E_SEASON)} kWh ({num(E_SEASON / 1000, 1)} MWh; {integer(E_SEASON / calc.A)} kWh/m²).</p>
      <p><b>Preços.</b> ERSE, Novembro de 2026, com IVA: electricidade {num(calc.P_EL, 4)} €/kWh, gás natural {num(calc.P_GAS)} €/kWh, butano {integer(calc.P_BUT)} € por botija, pellets {num(calc.P_PEL)} €/kg, lenha {integer(calc.P_WOOD * 1000)} €/t. Equações, rendimentos e ganhos internos na página 2.</p>
    </div>
  </div>

  <div class="tb">
    <div><div class="k">Objecto</div><div class="v">2 assoalhadas</div></div>
    <div><div class="k">Área</div><div class="v">{integer(calc.A)} m²</div></div>
    <div><div class="k">Interior</div><div class="v">{integer(T_IN)} °C</div></div>
    <div><div class="k">Exterior</div><div class="v">{integer(T_OUT)} °C</div></div>
    <div><div class="k">Regime</div><div class="v">24 h por dia</div></div>
    <div class="norma"><div class="k">Norma</div><div class="v">ISO 7730 · ISO 13790</div></div>
  </div>

</div>
</body>
</html>
'''

if __name__ == "__main__":
    open(__file__.rsplit("/", 1)[0] + "/placa10.html", "w").write(HTML)
    print("placa10.html escrito", len(HTML), "bytes")

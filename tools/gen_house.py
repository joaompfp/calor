"""Desenha a casa em corte (2D) e as ancoras das setas.

Casa terrea, um piso, corte pela sala. So badges numerados: os valores em
watt ficam na lista da seccao 01 e na legenda da figura, para nao colidirem
quando mudam.

Escreve:
  app/house.svg        corte da casa, com etiquetas de temperatura
  app/house-metodo.svg corte com o volume de controlo tracejado
  app/house-geo.js     posicoes das setas e dos badges (EL)
  app/index.html       injeta o corte entre os marcadores CASA:INICIO / CASA:FIM

Correr: python3 tools/gen_house.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP = ROOT / "app"

# geometria em px (viewBox 900 x 640)
GROUND = 470.0
SLAB = 14.0
TOP = 330.0
LEFT, RIGHT = 250.0, 730.0
WALL = 18.0
RIDGE_X, RIDGE_Y = 490.0, 208.0
EAVE_L, EAVE_R = 232.0, 748.0
DOOR_TOP, WIN_TOP, WIN_BOT = 392.0, 352.0, 424.0

INK = "#1a1a1a"
CREAM = "#FBF3E0"
CREAM_D = "#F1E7D0"
GLASS = "#C3DADF"
ROOF_A = "#C4733F"
ROOF_B = "#A85E31"
WOOD = "#D8C6A2"
WOOD_D = "#C0A87C"
RED = "#b3312d"

DEFS = ('<defs>'
        '<pattern id="cut" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
        '<line x1="0" y1="0" x2="0" y2="7" stroke="#1a1a1a" stroke-width="1.1" stroke-opacity="0.26"/></pattern>'
        '<pattern id="soil" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">'
        '<line x1="0" y1="0" x2="0" y2="11" stroke="#8A7F6C" stroke-width="1" stroke-opacity="0.3"/></pattern>'
        '</defs>')


def rect(x, y, w, h, fill, sw=2.0, stroke=INK, extra=""):
    return (f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" '
            f'fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{extra}/>')


def line(x1, y1, x2, y2, sw=2.0, stroke=INK, extra=""):
    return (f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" '
            f'stroke="{stroke}" stroke-width="{sw}"{extra}/>')


def shell():
    """Solo, laje, paredes e telhado."""
    o = []
    # solo
    o.append(f'<rect x="60" y="{GROUND:.1f}" width="780" height="46" fill="url(#soil)" opacity="0.5"/>')
    o.append(line(60, GROUND, 840, GROUND, sw=2.6))
    # laje
    o.append(rect(LEFT, GROUND, RIGHT - LEFT, SLAB, CREAM_D, sw=2.2))
    o.append(rect(LEFT, GROUND, RIGHT - LEFT, SLAB, "url(#cut)", sw=0, stroke="none"))
    # parede esquerda, com vao de porta
    o.append(rect(LEFT, TOP, WALL, DOOR_TOP - TOP, CREAM, sw=2.2))
    o.append(rect(LEFT, TOP, WALL, DOOR_TOP - TOP, "url(#cut)", sw=0, stroke="none"))
    o.append(line(LEFT, GROUND, LEFT + WALL, GROUND, sw=2.2))
    # parede direita, com vao de janela
    o.append(rect(RIGHT - WALL, TOP, WALL, WIN_TOP - TOP, CREAM, sw=2.2))
    o.append(rect(RIGHT - WALL, TOP, WALL, WIN_TOP - TOP, "url(#cut)", sw=0, stroke="none"))
    o.append(rect(RIGHT - WALL, WIN_BOT, WALL, GROUND - WIN_BOT, CREAM, sw=2.2))
    o.append(rect(RIGHT - WALL, WIN_BOT, WALL, GROUND - WIN_BOT, "url(#cut)", sw=0, stroke="none"))
    # janela
    o.append(rect(RIGHT - WALL - 2, WIN_TOP, WALL + 4, WIN_BOT - WIN_TOP, "#FFFFFF", sw=1.4))
    o.append(rect(RIGHT - WALL + 1, WIN_TOP + 3, WALL - 2, WIN_BOT - WIN_TOP - 6, GLASS, sw=1.2))
    o.append(line(RIGHT - WALL / 2, WIN_TOP, RIGHT - WALL / 2, WIN_BOT, sw=1.2))
    # porta: ombreira e piso
    o.append(line(LEFT, DOOR_TOP, LEFT + WALL, DOOR_TOP, sw=2.4))
    o.append(line(LEFT, GROUND, LEFT + WALL, GROUND, sw=2.4))
    # telhado
    a, b, c = (EAVE_L, TOP), (RIDGE_X, RIDGE_Y), (EAVE_R, TOP)
    o.append(f'<path d="M{a[0]},{a[1]} L{b[0]},{b[1]} L{c[0]},{c[1]} Z" fill="{ROOF_A}" stroke="none"/>')
    o.append(f'<path d="M{a[0]},{a[1]} L{b[0]},{b[1] + 11} L{c[0]},{c[1]}" fill="none" '
             f'stroke="{ROOF_B}" stroke-width="1.4" opacity="0.55"/>')
    o.append(f'<path d="M{a[0]},{a[1]} L{b[0]},{b[1]} L{c[0]},{c[1]}" fill="none" '
             f'stroke="{INK}" stroke-width="3.0" stroke-linejoin="round"/>')
    # telhas
    for k in range(1, 9):
        f = k / 8
        px = a[0] + (b[0] - a[0]) * f
        py = a[1] + (b[1] - a[1]) * f
        o.append(line(px, py + 3, px + 5, py + 9, sw=1.2, stroke=ROOF_B, extra=' opacity="0.45"'))
        px2 = b[0] + (c[0] - b[0]) * f
        py2 = b[1] + (c[1] - b[1]) * f
        o.append(line(px2, py2 + 3, px2 - 5, py2 + 9, sw=1.2, stroke=ROOF_B, extra=' opacity="0.45"'))
    # chamine, atras da agua esquerda
    o.append(rect(382, 222, 34, 62, "#B97049", sw=2.2))
    return o


def interior():
    """Pavimento, mobilia e etiquetas de temperatura."""
    o = [rect(LEFT + WALL, TOP, RIGHT - LEFT - 2 * WALL, GROUND - TOP, CREAM, sw=0, stroke="none")]
    # sofá
    o.append(rect(296, 424, 96, 26, WOOD, sw=1.8))
    o.append(rect(296, 406, 96, 20, WOOD_D, sw=1.8))
    o.append(rect(296, 400, 12, 50, WOOD_D, sw=1.6))
    # mesa
    o.append(rect(500, 424, 74, 6, WOOD_D, sw=1.8))
    o.append(rect(508, 430, 5, 40, WOOD_D, sw=1.4))
    o.append(rect(561, 430, 5, 40, WOOD_D, sw=1.4))
    # tapete
    o.append(rect(420, 448, 120, 4, WOOD_D, sw=1.2, extra=' opacity="0.5"'))
    return o


def labels_temp(with_ids=True):
    o = []
    idin = ' id="tIn"' if with_ids else ""
    idout = ' id="tOut"' if with_ids else ""
    o.append(f'<text{idin} x="330" y="362" font-family="Inter, sans-serif" font-size="27" '
             f'font-weight="700" fill="{RED}">20 °C</text>')
    o.append('<text x="330" y="383" font-family="Inter, sans-serif" font-size="14" '
             'font-weight="600" fill="#5A5550">ar interior</text>')
    o.append(f'<text{idout} x="96" y="250" font-family="Inter, sans-serif" font-size="17" '
             f'font-weight="700" fill="{INK}">12,3 °C na rua</text>')
    return o


def flat_shell():
    o = [rect(250, 155, 480, 395, "#e6e2d9", sw=1.5)]
    for top in (165, 435):
        o.append(rect(267, top, 446, 97, "#dddcd2", sw=1.1, stroke="#c0b9aa"))
        for x in (295, 631):
            o.append(rect(x, top + 21, 57, 49, "#bac8c8", sw=1.2, stroke="#9daaa7"))
        o.append(f'<text x="490" y="{top+53}" text-anchor="middle" font-family="Inter, sans-serif" font-size="17" fill="#4c4f47">Apartamento vizinho</text>')
    o.append(rect(250, 278, 480, 153, CREAM, sw=1.2))
    for y in (269, 430):
        o.append(rect(224, y, 516, 12, CREAM_D, sw=1.7))
        o.append(rect(224, y, 516, 12, "url(#cut)", sw=0, stroke="none"))
    for x in (250, 712):
        for start, end in ((281, 309), (377, 430)):
            o.append(rect(x, start, 18, end-start, CREAM_D, sw=1.6))
            o.append(rect(x, start, 18, end-start, "url(#cut)", sw=0, stroke="none"))
        o.append(rect(x-1, 310, 20, 66, GLASS, sw=1.3))
        o.append(line(x+9, 312, x+9, 375, sw=1.2))
    o.append(rect(445, 402, 93, 26, WOOD, sw=1.2))
    o.append(rect(449, 387, 86, 17, WOOD_D, sw=1.2))
    o.append(rect(444, 382, 11, 46, WOOD_D, sw=1.2))
    return o


def svg_house():
    flat = '\n'.join(flat_shell())
    detached = '\n'.join(shell() + interior())
    return "\n".join([DEFS, f'<g class="cut-flat">{flat}</g>',
                      f'<g class="cut-house">{detached}</g>', *labels_temp()])


PHI = {"roof": "telhado", "walls": "paredes", "win": "janelas",
       "floor": "chão", "air": "ar", "tb": "pontes"}

# ancoras: seta (x1,y1)->(x2,y2), badge (bx,by), etiqueta Φ (tx,ty)
EL = {
    "roof":  dict(num=1, a=(RIDGE_X, RIDGE_Y), b=(RIDGE_X, 130), badge=(RIDGE_X, 102), t=(RIDGE_X, 102)),
    "walls": dict(num=2, a=(LEFT, 340), b=(190, 340), badge=(163, 340), t=(163, 340)),
    "win":   dict(num=3, a=(RIGHT, 388), b=(790, 388), badge=(817, 388), t=(817, 388)),
    "floor": dict(num=4, a=(RIDGE_X, GROUND + SLAB), b=(RIDGE_X, 545), badge=(RIDGE_X, 570), t=(RIDGE_X, 570)),
    "air":   dict(num=5, a=(LEFT + WALL, 455), b=(185, 455), badge=(158, 455), t=(158, 455), wave=True),
    "tb":    dict(num=6, a=(RIGHT, GROUND), b=(780, 520), badge=(807, 538), t=(807, 538)),
}


FLAT_EL = {
    "walls": dict(num=2, a=(250, 397), b=(186, 397), badge=(155, 397), t=(125, 385)),
    "win": dict(num=3, a=(730, 341), b=(789, 341), badge=(815, 341), t=(810, 319)),
    "air": dict(num=5, a=(250, 341), b=(182, 341), badge=(152, 341), t=(127, 317), wave=True),
    "tb": dict(num=6, a=(733, 433), b=(786, 461), badge=(813, 475), t=(805, 482)),
}


def svg_metodo(flat=False):
    o = flat_shell() if flat else shell()
    anchors = FLAT_EL if flat else EL
    for k, e in anchors.items():
        x1, y1 = e["a"]
        x2, y2 = e["b"]
        dx, dy = x2 - x1, y2 - y1
        L = (dx * dx + dy * dy) ** 0.5 or 1
        ux, uy = dx / L, dy / L
        head = 13
        bx, by = x2 - ux * head, y2 - uy * head
        o.append(line(x1, y1, bx, by, sw=5, stroke=RED))
        px, py = -uy, ux
        o.append(f'<polygon points="{x2:.1f},{y2:.1f} {bx + px * 6:.1f},{by + py * 6:.1f} '
                 f'{bx - px * 6:.1f},{by - py * 6:.1f}" fill="{RED}"/>')
        tx, ty = e["t"]
        o.append(f'<text x="{tx:.1f}" y="{ty:.1f}" text-anchor="middle" '
                 f'font-family="JetBrains Mono, monospace" font-size="18" font-weight="600" '
                 f'fill="{RED}">Φ {PHI[k]}</text>')
    # fronteira do volume de controlo
    m = 10
    top, bottom = (281, 430) if flat else (TOP, GROUND)
    o.append(rect(LEFT + WALL + m, top + m, RIGHT - LEFT - 2 * WALL - 2 * m,
                  bottom - top - 2 * m, "none", sw=1.7, stroke=RED,
                  extra=' stroke-dasharray="8 6"'))
    return "\n".join(o)


def method_diagram():
    flat, detached = svg_metodo(True), svg_metodo()
    return "\n".join([DEFS, f'<g class="cut-flat">{flat}</g>',
                      f'<g class="cut-house">{detached}</g>', *labels_temp()])


js = ("// Gerado por tools/gen_house.py. Nao editar a mao.\n"
      "export const EL = " + json.dumps(EL, ensure_ascii=False, indent=2) + ";\n"
      "export const FLAT_EL = " + json.dumps(FLAT_EL, ensure_ascii=False, indent=2) + ";\n")

(APP / "house.svg").write_text(svg_house(), encoding="utf-8")
(APP / "house-metodo.svg").write_text(method_diagram(), encoding="utf-8")
(APP / "house-geo.js").write_text(js, encoding="utf-8")

html_path = APP / "index.html"
html = html_path.read_text(encoding="utf-8")
start, end = '<!-- CASA:INICIO -->', '<!-- CASA:FIM -->'
block = (f'{start}\n        <svg id="house" viewBox="0 0 900 640" xmlns="http://www.w3.org/2000/svg" '
         f'data-dwelling="flat" role="img" aria-label="Corte do apartamento com os fluxos de calor">\n'
         f'          {svg_house()}\n'
         f'          <g id="arrows"></g>\n'
         f'          <g id="labels"></g>\n'
         f'        </svg>\n        {end}')
if start in html:
    pre, rest = html.split(start, 1)
    _, post = rest.split(end, 1)
    html = pre + block + post
else:
    i = html.index('<svg id="house"')
    j = html.index('</svg>', i) + len('</svg>')
    html = html[:i] + block + html[j:]
html_path.write_text(html, encoding="utf-8")

print("escrito: house.svg, house-metodo.svg, house-geo.js, index.html")
print(json.dumps(EL, ensure_ascii=False, indent=1))

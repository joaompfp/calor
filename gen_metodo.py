"""Gera app/metodo/index.html: estrutura e prosa fixa, com marcadores que o
metodo.js preenche a partir do modelo. As equacoes simbolicas ficam em KaTeX
pre-renderizado; as notas numericas sao escritas em JS.

Correr: python3 gen_metodo.py
"""
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "app" / "metodo" / "index.html"


def katex(items):
    """Renderiza uma lista de TeX para HTML, via node + KaTeX local."""
    p = subprocess.run(
        ["node", str(ROOT / "tools" / "katex_render.mjs")],
        input=json.dumps(items), capture_output=True, text=True, check=True,
    )
    return json.loads(p.stdout)


EQS = [
    ("E1", r"\Phi_T=\sum_i U_i\,A_i\,\Delta\theta_i"),
    ("E2", r"\Phi_V=\rho\,c_p\,n\,V\,\Delta\theta/3600"),
    ("E3", r"\Phi_{tb}=f_{tb}\,\Phi_T"),
    ("E4", r"\Phi_L=\Phi_T+\Phi_V+\Phi_{tb}"),
    ("E5", r"\Phi_g=n_p\,\Phi_p\,h_{oc}/24+E_{ap}\,f_{ap}\times1000/24"),
    ("E6", r"\Phi_H=\Phi_L-\Phi_g"),
    ("E7", r"H=\Phi_L/\Delta\theta"),
    ("E8", r"C_m=\frac{c_m\,A_f}{3{,}6\times10^{6}}"),
    ("E9", r"\tau=1000\,C_m/H"),
    ("E10", r"\theta_i(t)=\theta_e+(\theta_{i0}-\theta_e)\,e^{-t/\tau}"),
    ("E11", r"\theta_{min}=\theta_e+(\theta_i-\theta_e)\,e^{-(24-h)/\tau}"),
    ("E12", r"\theta_{avg}=\left[\theta_e+(\theta_i-\theta_e)\frac{\tau}{L}\left(1-e^{-L/\tau}\right)\right]\frac{L}{24}+\theta_i\frac{h}{24}"),
    ("E13", r"Q_{H,dia}=\frac{H\,(\theta_{avg}-\theta_e)\times24}{1000}-Q_g"),
    ("E14", r"\gamma=Q_g/Q_L"),
    ("E15", r"\eta=\frac{1-\gamma^{a}}{1-\gamma^{a+1}}\quad a=1+\tau/15"),
    ("E16", r"Q_H=\frac{H\cdot HDD\cdot24}{1000}-\eta\,Q_g"),
    ("E17", r"HDD_T=HDD_{18}+(\theta_{avg}-18)\,d"),
    ("E18", r"C=\frac{Q_{util}}{\eta_{sist}}\,p"),
]
EQ_HTML = katex([e[1] for e in EQS])

# Verao: o mesmo formalismo com o sinal trocado.
COOL_EQS = [
    ("C1", r"\Phi_{cond}=\sum_i U_i\,A_i\,(\theta_e-\theta_i)"),
    ("C2", r"\Phi_{V}=0{,}34\,n\,V\,(\theta_e-\theta_i)"),
    ("C3", r"\Phi_{sol,vaos}=\frac{A_v\,g\,I\,s\times1000}{24}"),
    ("C4", r"\Phi_{cob}=A_c\,U_c\,\Delta\theta_{sa}"),
    ("C5", r"\Phi_{ch}=A_p\,U_p\,(\theta_i-\theta_g)"),
    ("C6", r"\Phi_{ac}=H\,(\theta_e-\theta_i)+\Phi_{sol}+\Phi_g-C_g\,(\theta_i-\theta_g)"),
    ("C7", r"\theta_{eq}=\frac{H\,\theta_e+\Phi_{sol}+\Phi_g+C_g\,\theta_g}{H+C_g}"),
    ("C8", r"Q_{Verao}=Q_{ac,\,dia}\,d"),
    ("C9", r"C=\frac{Q}{EER}\,p"),
]
COOL_HTML = katex([e[1] for e in COOL_EQS])
COOL_BLOCK = "".join(
    f'<div class="eqn"><div class="eqn-id">{eid}</div><div><div class="eqn-f">{html}</div>'
    f'<div class="eqn-n" id="note-{eid}"></div></div></div>'
    for (eid, _), html in zip(COOL_EQS, COOL_HTML)
)

SYMBOLS = [
    ("Fluxo de calor", "Φ", "W", "A potência que atravessa a fronteira num instante."),
    ("Energia", "Q", "kWh", "O que se acumula ao longo do tempo: potência × horas."),
    ("Transmitância térmica", "U", "W/(m²·K)", "Quanto calor passa por metro quadrado e por grau de diferença."),
    ("Área", "A", "m²", "Área de cada elemento da envolvente, ou área útil do pavimento."),
    ("Temperatura", "θ", "°C", "Temperatura do ar ou superfície."),
    ("Diferença de temperatura", "Δθ", "K", "Graus entre dentro e fora; o motor de todas as perdas."),
    ("Renovações de ar", "n", "ren/h", "Quantas vezes o volume interior é trocado por ar de fora numa hora."),
    ("Volume interior", "V", "m³", "Área útil × pé direito."),
    ("Massa volúmica do ar", "ρ", "kg/m³", "1,2 kg por metro cúbico, a 20 °C."),
    ("Calor específico do ar", "c_p", "J/(kg·K)", "1 005 J para aquecer 1 kg de ar em 1 K."),
    ("Coeficiente global de perdas", "H", "W/K", "Soma de todas as condutâncias, incluindo o ar."),
    ("Capacidade térmica útil", "C_m", "kWh/K", "Calor que a construção guarda por grau de aquecimento."),
    ("Constante de tempo", "τ", "h", "Tempo que a casa leva a perder 63% da diferença para o exterior."),
    ("Horas de aquecimento", "h", "h/dia", "Horas por dia com o sistema ligado; nas restantes a casa arrefece."),
    ("Horas de ocupação", "h_oc", "h/dia", "Horas por dia com as pessoas em casa, para os ganhos internos."),
    ("Razão de ganhos", "γ", "adimensional", "Ganhos internos divididos pelas perdas da época."),
    ("Factor de utilização", "η", "adimensional", "Fracção dos ganhos que reduz o aquecimento necessário."),
    ("Graus-dia", "HDD", "K·dia", "Soma, dia a dia, de quanto a temperatura média ficou abaixo da base."),
]

SYM_ROWS = "\n".join(
    f'<tr><td>{nome}</td><td class="r" data-label="Símbolo"><span class="sym">{sym}</span></td>'
    f'<td class="r val" data-label="Unidade">{uni}</td>'
    f'<td class="why" data-label="O que é">{desc}</td></tr>'
    for nome, sym, uni, desc in SYMBOLS
)

# Cada valor depende do estado e leva a chave que o metodo.js preenche.
CASA_ROWS = [
    ("Área útil", '<span data-v="area"></span> m²',
     "Os Censos colocam 51,9% dos alojamentos familiares clássicos entre 60 e 119 m². Os 80 m² são a área útil escolhida para o apartamento de partida.",
     "INE, Censos 2021"),
    ("Planta", '<span data-v="typology"></span>',
     "As plantas de T0 a T5 são exemplos. Ao escolher uma planta, mudam as dimensões e as fachadas exteriores. A área útil, os vãos e a ocupação podem ser ajustados.",
     "INE, Censos 2021"),
    ("Tipo de casa", '<span data-v="dwelling">Apartamento (piso intermédio)</span>',
     "Em 2024, 49% das pessoas em Portugal viviam em apartamentos e 51% em moradias. Todos os apartamentos estão num piso intermédio. Nos cálculos do Verão, aplica-se a mesma radiação média aos vãos de todas as orientações.",
     "Eurostat, EU-SILC 2024"),
    ("Ocupantes", '<span data-v="occ"></span>',
     "10,34 milhões de pessoas em 4,14 milhões de alojamentos ocupados.",
     "INE, Censos 2021"),
    ("Época construtiva", "antes de 1990",
     "As exigências de isolamento só chegaram em 1990, com o RCCTE. Metade do parque é anterior a 1980 (50,2%) e a construção dos anos 80 também é anterior à regra.",
     "INE, Censos 2021"),
    ("Paredes", 'U <span data-v="uWall"></span> W/m²K',
     "Tijolo duplo com caixa de ar e reboco, sem isolamento.",
     "valor típico, EN ISO 6946"),
    ("Telhado", '<span data-v="uRoof"></span>',
     "Na moradia, laje inclinada com telha. No apartamento, a laje superior é partilhada.",
     "valor típico"),
    ("Pavimento", '<span data-v="uFloor"></span>',
     "Na moradia, laje sobre o solo. No apartamento, a laje inferior é partilhada.",
     "valor típico"),
    ("Janelas", '<span data-v="winTxt"></span>',
     "Vidro simples em caixilho de alumínio. 60% do parque tem vidro simples, num inquérito sem representatividade estatística.",
     "ADENE 2019 (proxy)"),
    ("Ar", '<span data-v="ach"></span> ren/h',
     "Frestas de caixilharia antiga, sem ventilação mecânica.",
     "valor típico"),
    ("Emissor", "radiador eléctrico",
     "28,4% dos alojamentos usam aparelhos móveis; 64,8% de quem aquece usa aquecedor eléctrico independente.",
     "INE, Censos 2021; ICESD 2020"),
    ("Temperatura exterior", '<span data-v="tOut"></span> °C',
     "Normal de referência do IPMA para Portugal continental, 1991-2020: o ponto de partida, não a ponta de frio.",
     "IPMA"),
    ("Temperatura do solo", '<span data-v="tGround"></span>',
     "Temperatura estimada a pouca profundidade, usada para a moradia.",
     "valor típico"),
]

def glue_last(s):
    """Junta as duas ultimas palavras com espaco inseparavel."""
    parts = s.rsplit(" ", 1)
    return "&nbsp;".join(parts) if len(parts) == 2 else s


CASA_TBL = "\n".join(
    f'<tr><td>{a}</td><td class="r val" data-label="Valor">{b}</td>'
    f'<td class="why" data-label="Porquê e fonte">{c} <span class="src">{glue_last(d)}</span></td></tr>'
    for a, b, c, d in CASA_ROWS
)


REFS = [
    ("Eurostat, <i>ilc_lvho01</i>: população por tipo de habitação (Portugal, 2024).",
     "https://ec.europa.eu/eurostat/databrowser/view/ilc_lvho01/default/table"),
    ("INE, <i>O que nos dizem os Censos sobre a habitação</i> (2023).",
     "https://www.ine.pt/ngt_server/attachfileu.jsp?look_parentBoui=597930440&att_display=n&att_download=y"),
    ("INE, <i>Censos 2021. O parque habitacional: análise e evolução 2011-2021</i> (2024).",
     "https://www.ine.pt/ngt_server/attachfileu.jsp?look_parentBoui=665568526"),
    ("INE, <i>Censos 2021, Quadro 3.07</i> (área útil) e <i>Quadro 3.03</i> (sistema de aquecimento).",
     "https://www.ine.pt/investigadores/Quadros_2021/Q307.zip"),
    ("INE, <i>Estatísticas da Construção e Habitação 2017</i>, estimativas do parque por tipologia.",
     "https://www.oldwww.animar-dl.pt/site/assets/files/5202/ech_2017.pdf"),
    ("INE, DGEG, ADENE, <i>Inquérito ao Consumo de Energia no Sector Doméstico 2020</i> (2021).",
     "https://www.ine.pt/ngt_server/attachfileu.jsp?look_parentBoui=527966984"),
    ("Magalhães, S. M. C.; Leal, V. M. S. (2014). A methodology for estimating space heating and hot water "
     "energy consumption. <i>Energy and Buildings</i> 70, 167–179.",
     "https://doi.org/10.1016/j.enbuild.2013.11.054"),
    ("Magalhães, S.; Leal, V.; Horta, I. (2016). Predicting and characterizing indoor temperatures in "
     "residential buildings: a monitoring campaign in Northern Portugal. <i>Energy and Buildings</i> 119, 293–308.",
     "https://doi.org/10.1016/j.enbuild.2016.03.064"),
    ("Horta, A.; Gouveia, J. P.; Schmidt, L.; Sousa, J. C.; Palma, P. (2019). Energy poverty in Portugal: "
     "combining vulnerability mapping with household interviews. <i>Energy and Buildings</i> 203, 109423.",
     "https://doi.org/10.1016/j.enbuild.2019.109423"),
    ("Gouveia, J. P.; Palma, P.; Simões, S. G. (2019). Energy poverty vulnerability index. "
     "<i>Energy Reports</i> 5, 187–201.",
     "https://doi.org/10.1016/j.egyr.2018.12.004"),
    ("Eurostat, <i>ilc_mdes01</i>: incapacidade de manter a casa adequadamente quente (série 2017–2025).",
     "https://ec.europa.eu/eurostat/databrowser/view/ilc_mdes01/default/table"),
    ("ODYSSEE-MURE, <i>Portugal. Energy efficiency trends and policies</i> (2023).",
     "https://www.odyssee-mure.eu/publications/efficiency-trends-policies-profiles/portugal.html"),
    ("ISO 7730:2005, <i>Ergonomics of the thermal environment</i>; ISO 13790:2008, "
     "<i>Energy performance of buildings. Calculation of energy use for space heating and cooling</i>.", None),
    ("ERSE, preços de electricidade e gás, Novembro de 2026; botija de butano a 39 €.",
     "https://www.erse.pt"),
]

REF_HTML = "\n".join(
    f'<li>{r}' + (f' <a href="{u}" rel="noopener">{u.split("//")[-1][:44]}…</a>' if u else "") + "</li>"
    for r, u in REFS
)

METODO_SVG = (ROOT / "app" / "house-metodo.svg").read_text(encoding="utf-8")

HTML = f"""<!DOCTYPE html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Como se calcula · Aquecer e arrefecer uma casa</title>
<meta name="description" content="As equações, as grandezas, a casa de partida e as fontes do modelo de perdas, aquecimento e arrefecimento. Com o volume de controlo e os limites do cálculo.">
<link rel="canonical" href="https://joao.date/calor/metodo/">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&family=Crimson+Pro:ital,wght@0,400;0,600;0,700&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/calor/vendor/katex/katex.min.css">
<link rel="stylesheet" href="/calor/style.css">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%23b3312d'/%3E%3Cpath d='M7 18l9-7 9 7v7H7z' fill='none' stroke='%23fff' stroke-width='2.2'/%3E%3C/svg%3E">
</head>
<body>

<header class="site-header">
  <nav class="nav container">
    <a href="/" class="brand">joao.date</a>
    <ul class="nav-links">
      <li><a href="/textos/">Textos</a></li>
      <li><a href="/projectos/">Projectos</a></li>
      <li><a href="/calor/" class="active">calor</a></li>
    </ul>
  </nav>
</header>

<nav class="subnav" aria-label="Calculadora do calor">
  <div class="wrap subnav-in">
    <a href="/calor/" data-carry>Calculadora</a>
    <a href="/calor/plantas/" data-carry>Plantas</a>
    <a href="/calor/metodo/" class="on" aria-current="page">Método</a>
    <a href="/calor/investimento/" data-carry>Investimento</a>
  </div>
</nav>

<main id="main">
<div class="wrap">
  <article class="doc">

    <p class="eyebrow">Método</p>
    <h1>Como se calcula</h1>
    <p class="deck">As equações, as grandezas, a casa de partida e as fontes. Serve para refazer as contas ou para as discutir com números.</p>

    <div class="cfg" id="cfg" hidden>
      <span class="cfg-k">Segue a calculadora</span>
      <b data-cfg></b>
      <a href="/calor/">mudar</a>
    </div>

    <section>
      <h2><span>01</span> Casa de partida</h2>
      <p>O cenário de partida é um apartamento T3 de 80 m² em piso intermédio. A tabela mostra a configuração escolhida na calculadora e a origem dos valores de referência.</p>
      <div class="tblwrap">
        <table class="tbl">
          <tr><th>Parâmetro</th><th class="r">Valor</th><th>Porquê e fonte</th></tr>
          {CASA_TBL}
        </table>
      </div>
      <p id="p-flat">O apartamento troca calor com o exterior pelas fachadas, vãos e renovação de ar.</p>
      <p id="p-cold"></p>
      <p>As casas-tipo da calculadora usam estes parâmetros com as variações que existem no parque: área e ocupantes, vidro duplo com caldeira a gás, recuperador de lenha e construção posterior a 2006 com bomba de calor. Todas são avaliadas à mesma temperatura, para que a diferença entre elas venha só da casa e do sistema.</p>
    </section>

    <section>
      <h2><span>02</span> Volume de controlo</h2>
      <p id="p-air">O sistema é o ar dentro da casa.</p>
      <figure>
        <svg id="methodDiagram" data-dwelling="flat" viewBox="40 40 840 590" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Volume de controlo do apartamento em corte">{METODO_SVG}</svg>
        <figcaption>A linha a tracejado delimita o volume de controlo. As setas mostram as saídas de calor em condições de Inverno.</figcaption>
      </figure>
      <p>As grandezas usadas no resto da página:</p>
      <div class="tblwrap">
        <table class="tbl">
          <tr><th>Grandeza</th><th class="r">Símbolo</th><th class="r">Unidade</th><th>O que é</th></tr>
          {SYM_ROWS}
        </table>
      </div>
      <p id="p-units">Φ é potência, em watts; Q é energia, em kWh.</p>
    </section>

    <section id="sec-cool" hidden>
      <h2><span>03</span> Equações de Verão</h2>
      <p>A carga de arrefecimento inclui o calor que entra pela envolvente, a renovação de ar, o sol e os ganhos internos. As parcelas do telhado e do solo só se aplicam à moradia.</p>
      <div class="eqlist">
        {COOL_BLOCK}
      </div>
    </section>

    <section id="sec-eq">
      <h2><span>03</span> Equações</h2>
      <p>As perdas são uma rede de condutâncias em paralelo. U = 1,5 W/m²K quer dizer que cada metro quadrado de parede perde 1,5 W por cada grau de diferença entre os dois lados.</p>
      <div class="eqlist">
        {"".join(f'<div class="eqn"><div class="eqn-id">{eid}</div><div><div class="eqn-f">{html}</div><div class="eqn-n" id="note-{eid}"></div></div></div>' for (eid, _), html in zip(EQS, EQ_HTML))}
      </div>
    </section>

    <section id="sec-season">
      <h2><span>04</span> Época de aquecimento</h2>
      <p id="p-hdd1">Os graus-dia somam, ao longo dos dias da época, quanto a temperatura média ficou abaixo da base.</p>
      <p id="p-hdd2">Subir o setpoint não acrescenta dias: acrescenta kelvin a cada dia.</p>
      <p id="p-hdd3">Aquecer só parte do dia baixa a temperatura média e, com ela, a base dos graus-dia.</p>
      <p class="small" id="season-ground" hidden>Na moradia, a estimativa sazonal aplica ao chão a mesma variação de temperatura exterior que ao resto da envolvente. É uma aproximação: no cálculo diário, o chão troca calor com o solo.</p>
    </section>

    <section>
      <h2><span>05</span> Preços e rendimentos</h2>
      <p id="p-price">Todas as fontes são convertidas para euros por kWh de calor entregue.</p>
      <div class="tblwrap">
        <table class="tbl">
          <tr><th>Fonte</th><th class="r">Preço</th><th class="r">Rendimento</th><th class="r unit">€/kWh útil</th><th class="r unit">€/dia</th></tr>
          <tbody id="priceRows"></tbody>
        </table>
      </div>
      <p class="small" id="p-butane">A botija de 13 kg é contada pelo poder calorífico superior.</p>
    </section>

    <section>
      <h2><span>06</span> Limites do modelo</h2>
      <ul>
        <li><b>Regime periódico.</b> A casa arrefece exponencialmente nas horas em que o sistema está desligado, com uma só capacidade térmica. Assume-se que está no setpoint durante as horas ligadas: a rampa de subida não é simulada e, na prática, ocupa parte da janela, pelo que a temperatura média fica um pouco abaixo da estimada. Todas as salas estão à mesma temperatura; aquecer uma sala de cada vez não está no modelo: para isso, reduza a área útil.</li>
        <li><b>Sem águas quentes.</b> Numa factura real, o aquecimento de águas acrescenta 15 a 25%. Também não entram termos fixos, potência contratada nem o custo dos equipamentos.</li>
        <li id="lim-sol"><b>Sem sol.</b> Não há ganhos solares. Numa casa com boa exposição a sul, a época fica mais barata do que o modelo diz.</li>
        <li id="lim-cool" hidden><b>Sol a mais.</b> No Verão o modelo assume 3,0 kWh/m² por dia num plano vertical, média das quatro orientações e de Junho a Setembro (PVGIS), e um factor solar de 0,85 para vidro simples, sem protecção. Uma janela a oeste sem toldo recebe mais do que a média, a norte muito menos. O excesso sol-ar do telhado entra como 8 K fixos, média do dia.</li>
        <li><b>U típicos.</b> As transmitâncias são de construção sem isolamento, não medidas. Numa casa concreta, a termografia e um teste de porta fechada dizem o que é preciso mudar.</li>
        <li id="lim-neighbours"><b>Temperatura dos vizinhos.</b> Se as fracções ou espaços comuns estiverem mais frios, o apartamento pode perder calor por paredes e lajes partilhadas.</li>
        <li><b>Inverno de referência.</b> <span data-v="hdd"></span> graus-dia base 18 e <span data-v="days"></span> dias. Num Inverno mais frio, como o de Bragança, o total sobe para 2 000.</li>
      </ul>
      <p id="p-ladder-lead">Os 14,9 °C medidos são uma média dos quartos, não um termostato. Para os comparar com o mínimo de conforto, a casa é mantida uniformemente às duas temperaturas, com a mesma envolvente e os mesmos ganhos.</p>
      <div class="tblwrap">
        <table class="tbl">
          <tr><th>Temperatura interior</th><th class="r">Potência</th><th class="r">Por dia</th><th class="r" id="thEpoca">Época</th><th class="r" id="thSis">Radiadores</th></tr>
          <tbody id="ladderRows"></tbody>
        </table>
      </div>
      <p class="small" id="p-ladder"></p>
      <p id="p-bench"></p>
    </section>

    <section>
      <h2><span>07</span> Reproduzir</h2>
      <p><b>calc.py</b> imprime todos os números do caso de partida. <b>app/model.js</b> é a mesma conta no browser, e <b>test_model.mjs</b> compara as duas implementações com tolerância de um cêntimo. Esta página lê o modelo e a configuração que vier da calculadora.</p>
      <p class="small">A calculadora não guarda dados nem envia nada: os valores viajam no endereço do browser.</p>
    </section>

    <section>
      <h2><span>08</span> Fontes</h2>
      <ol class="refs">
        {REF_HTML}
      </ol>
    </section>

    <p class="back"><a href="/calor/" data-carry>Voltar à calculadora</a> · <a href="https://github.com/joaompfp/calor">Código no GitHub</a></p>
  </article>
</div>
</main>

<noscript><p class="noscript">Esta página calcula no browser. Precisa de JavaScript.</p></noscript>
<script type="module" src="/calor/metodo.js"></script>
</body>
</html>
"""

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(HTML, encoding="utf-8")
print(f"escrito {OUT} ({len(HTML)} caracteres, {len(EQS)} equacoes)")

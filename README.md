# calor

Calculadora de conforto térmico em Portugal: quanto custa manter uma casa a uma temperatura de conforto, quanto falta em relação ao que as famílias gastam de facto, e quanto custa melhorar a casa.

No ar em https://joao.date/calor/ (método em /calor/metodo/, investimento em /calor/investimento/).

A cena 3D preenche o ecrã. A vista Exterior mostra uma moradia com materiais fotográficos e céu HDR. Interior mostra a posição do aparelho; Aparelho aproxima a câmara e Camadas compara o isolamento de referência com o escolhido. A caixa Ajustar casa reúne a temperatura, a área, o horário, o isolamento e o equipamento. Os resultados vêm do mesmo cálculo e o cenário mantém-se no endereço. Sem WebGL2, continua disponível o corte 2D.

## O que a página responde

A casa de partida é um T3 de 80 m² úteis num piso, construção anterior a 1990, 2,5 ocupantes, sem isolamento, com vidro simples. É o escalão de área mais frequente do parque (80-99 m², 19,6% dos alojamentos, INE Censos 2021) e o tipo de construção da maioria dos edifícios.

Com 20 °C dentro e 12,3 °C na rua (normal de referência do IPMA, 1991-2020), o modelo dá 3,62 kW de perda líquida, 86,9 kWh por dia, 19,9 MWh por época e 248 kWh/m². A radiador eléctrico são 18,29 € por dia e 549 € por mês; com bomba de calor, 5,23 € por dia.

No Verão o sinal inverte: com 26 °C dentro e 28,8 °C na rua, o modelo calcula a carga de arrefecimento, com o sol pelas janelas e pela cobertura e o chão a aliviar.

## Como se reproduz

Tudo o que aparece na página sai de `calc.py`. A versão que corre no browser é `app/model.js`, uma porta linha a linha, e o teste compara as duas.

```
python3 calc.py                  # imprime o caso base e as variantes
python3 calc.py --fixture        # reescreve app/expected.json
node app/test_model.mjs          # paridade Python/JS
```

Para abrir a app local, servir `app/` no caminho `/calor/`:

```bash
site=$(mktemp -d) && ln -s "$PWD/app" "$site/calor" && python3 -m http.server --bind 127.0.0.1 --directory "$site" 8791
```

A calculadora abre em http://127.0.0.1:8791/calor/. O teste `python3 tools/check_house.py` usa um servidor temporário próprio. Requer Playwright para Python e Chromium (`python3 -m playwright install chromium` ou `CHROME=/caminho/para/chromium`). `CALOR_URL` permite testar uma instalação externa e `CHK_OUT` grava imagens numa pasta indicada.

A cena é servida pelo próprio site, com Three.js 0.183.2 e meshoptimizer 1.2.0 (MIT). Os materiais, o céu HDR e os modelos CC0 estão em [`app/media/casa/`](app/media/casa/README.md), com os créditos dos autores.

Publicar no site Hugo de produção:

```
npm install --prefix tools --no-save --no-package-lock --ignore-scripts katex@0.19.1 && ./publish.sh
# SITE=/outra/pasta ./publish.sh para outro destino
```

O `publish.sh` regenera a página método, versiona os assets com hash de conteúdo, corre o teste de paridade e copia para `static/calor/` e `public/calor/`.

## Estrutura

```
calc.py               modelo em Python, fonte única dos números
app/model.js          o mesmo modelo em JS, usado pela página
app/expected.json     fixture gerada pelo calc.py, lida pelo teste
app/index.html        calculadora
app/metodo/           equações, grandezas, casa de partida, fontes
app/investimento/     custo das obras, com retorno
app/style.css         folha de estilos das três páginas
app/test_model.mjs    teste de paridade
gen_metodo.py         gera app/metodo/index.html (equações em KaTeX)
tools/gen_house.py    desenha o corte da casa em SVG
tools/version_assets.py  mete hash do conteúdo nos URLs de CSS e JS
app/house-view.js     controlos da maquete e ligação ao cenário
app/house-render.js   perspectiva, iluminação e composição do viewport
app/house-materials.js texturas e materiais a partir das digitalizações CC0
app/house-site.js     terreno, pátio e árvores
app/settings-panel.js caixa flutuante, separadores e foco
app/house-flux.js     setas e legenda dos fluxos
app/house-envelope.js comparação do isolamento e legenda das camadas
app/house-shell.js    corte, exterior e camadas da envolvente
app/house-objects.js  aparelhos instalados e em pormenor
app/house-mesh.js     primitivas de geometria e materiais
tools/check_house.py  teste de navegador: 3D, 2D, navegação e layout
publish.sh            build e publicação
```

Ficam também os dois painéis impressos que antecederam a app, `placa10.png` e `ficha.png`, com os geradores `gen_placa10.py` e `gen_ficha.py`. Estão congelados no caso base de 20 °C.

## Modelo, em resumo

Quatro camadas, por ordem de entrada no cálculo:

1. Perdas em regime estacionário: condução pela envolvente (telhado, paredes, chão, vãos), pontes térmicas a 10% da transmissão e ar de renovação a 0,7 renovação por hora.
2. Ganhos internos dos ocupantes e dos aparelhos, com factor de utilização da ISO 13790.
3. Inércia: capacidade térmica da construção, constante de tempo e curva de arrefecimento com o aquecimento desligado.
4. Aquecimento intermitente: horas por dia com o sistema ligado, com o arrefecimento exponencial nas horas em que está desligado.

Arrefecimento: condução e ventilação somam em vez de subtrair, o sol entra pelas janelas com factor solar 0,85 e pela cobertura como excesso sol-ar de 8 K, e a bomba de calor trabalha como máquina reversível com EER 3,5.

## Fontes

ISO 7730:2005 (conforto térmico, zona de inverno 20-24 °C e de Verão 23-26 °C), ISO 13790:2008 (ganhos e inércia), INE Censos 2021 (área, ocupação, sistema de aquecimento, parque construído), IPMA 1991-2020 (temperaturas de referência), ERSE (tarifas de electricidade e gás), PVGIS do JRC (radiação solar), Magalhães e Leal (2014, necessidade de aquecimento do parque) e Magalhães, Leal e Horta (2016, temperaturas interiores medidas).

A lista completa, com ligações e o ponto do texto onde cada uma entra, está em https://joao.date/calor/metodo/.

## Limites

Regime estacionário, com aquecimento contínuo por omissão. Sem cálculo de psi-values (as pontes térmicas são 10% da transmissão), sem recuperação de calor nas paredes, sem consumo de águas sanitárias, sem ganhos solares de Inverno. Os U são valores típicos de construção da época, não medições: numa casa real resolvem-se com termografia e teste de porta.

Está tudo escrito na página método, incluindo os cinco pontos onde o modelo erra por excesso ou por defeito.
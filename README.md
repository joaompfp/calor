# calor

Calculadora de conforto térmico em Portugal: quanto custa manter uma casa a uma temperatura de conforto, quanto falta em relação ao que as famílias gastam de facto, e quanto custa melhorar a casa.

No ar em https://joao.date/calor/ (método em /calor/metodo/, investimento em /calor/investimento/).

A cena 3D abre no corte de um apartamento T3. Em "Escolher planta", o seletor tem oito opções: T0, T1, dois T2 (passante e de esquina), T3, T4, T5 e moradia isolada. Cada planta tem as suas divisões, portas e vãos; mudar a planta muda a área útil, os vãos e a ocupação de partida, e com eles todas as contas. As vistas são Exterior e Interior, com opção para mostrar os fluxos de calor. Em Isolamento, a maquete mostra os caixilhos de vidro duplo e o revestimento isolante das fachadas. Na moradia, o corte deixa também ver o isolamento sob as telhas e no pavimento. As espessuras são ilustrativas. Um corte 2D (planta desenhada em SVG) substitui o 3D quando WebGL2 não está disponível; a moradia tem corte 2D próprio.

Os aquecedores móveis e as unidades interiores aparecem na sala. No aquecimento a gás, a maquete mostra a caldeira na zona da cozinha e os radiadores de água na sala e nos quartos. As posições são ilustrativas; o cálculo térmico continua a abranger toda a habitação.

Em https://joao.date/calor/plantas/ podes abrir um JPG ou PNG de um apartamento ou escolher um esquema do catálogo, já à escala. Para uma imagem própria, marca o contorno, indica uma medida conhecida e confirma como o apartamento confina com o exterior. As medições e o balanço térmico correm no browser, sem enviar a imagem, sem a guardar no endereço e sem recorrer a IA. A página recebe as temperaturas, os preços e o isolamento do cenário de origem; a estimativa da planta fica nessa página.

## O que a página responde

O cenário de partida é um apartamento T3 de 80 m² úteis em piso intermédio, sem isolamento e com vidro simples, com 2,5 ocupantes. O Eurostat (EU-SILC 2024, `ilc_lvho01`) regista 49% das pessoas em apartamentos em Portugal. Os Censos 2021 colocam 51,9% dos alojamentos familiares clássicos entre 60 e 119 m². A cada planta corresponde uma área útil, uma soma de vãos e uma ocupação de partida. Escolher a planta no seletor muda esses três valores, e com eles todas as contas. A área e os restantes valores continuam ajustáveis.

Com 20 °C dentro e 12,3 °C na rua (referência IPMA, 1991-2020), o apartamento pede 1,21 kW após os ganhos internos, 29,2 kWh por dia e 6,7 MWh por época. O custo mensal estimado é de 184 € com radiador eléctrico ou 53 € com bomba de calor.

No apartamento de piso intermédio contam as fachadas com vãos: duas nas plantas passantes (T3, T4, T5 e um dos T2), uma no T0 e no T1, e duas no T2 de esquina, frontal e lateral. Paredes e lajes partilhadas são tratadas como estando à mesma temperatura. A moradia tem quatro fachadas, cobertura e pavimento sobre o solo. No Verão, a radiação pelos vãos conta em todos os cenários; os ganhos da cobertura e a troca pelo pavimento só entram na moradia.

## Como se reproduz

Tudo o que aparece na página sai de `calc.py`. A versão que corre no browser é `app/model.js`, uma porta linha a linha, e o teste compara as duas.

```
python3 calc.py                  # imprime o caso base e as variantes
python3 calc.py --fixture        # reescreve app/expected.json
node app/test_model.mjs          # paridade Python/JS
node app/test_apartment.mjs      # plantas: vãos, acessos, equipamento e paridade
```

Para abrir a app local, servir `app/` no caminho `/calor/`:

```bash
site=$(mktemp -d) && ln -s "$PWD/app" "$site/calor" && python3 -m http.server --bind 127.0.0.1 --directory "$site" 8791
```

A calculadora abre em http://127.0.0.1:8791/calor/. Os testes `python3 tools/check_house.py`, `python3 tools/check_retrofit.py`, `python3 tools/check_app.py` e `python3 tools/check_import.py` usam um servidor temporário próprio. Requerem Playwright para Python e Chromium (`python3 -m playwright install chromium` ou `CHROME=/caminho/para/chromium`). O teste de importação usa também Pillow para gerar um PNG. `CALOR_URL` permite testar uma instalação externa e `CHK_OUT` grava imagens numa pasta indicada.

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
app/plantas/          importação local, medição e estimativa de apartamentos
app/style.css         folha de estilos partilhada
app/test_model.mjs    teste de paridade
gen_metodo.py         gera app/metodo/index.html (equações em KaTeX)
tools/gen_house.py    desenha o corte da casa em SVG
tools/version_assets.py  mete hash do conteúdo nos URLs de CSS e JS
plans.json                 fonte do catálogo: plantas, vãos, portas, varandas
app/plan-data.js           catálogo em JS, gerado de plans.json no publish
app/plan-picker.js         galeria das plantas (miniaturas) e desenho do corte 2D
app/apartment-plan.js      geometria da planta: partições e fachadas
app/apartment-interior.js  divisões e mobiliário
app/apartment-equipment.js posições e suportes dos aparelhos por divisão
app/apartment-building.js  fachadas e caixa de escadas de cada planta
app/house-view.js     controlos da cena e ligação ao cenário
app/house-render.js   perspectiva, iluminação e composição do viewport
app/house-materials.js texturas e materiais a partir das digitalizações CC0
app/house-site.js     terreno, pátio e árvores
app/settings-panel.js caixa flutuante, separadores e foco
app/house-flux.js     setas e legenda dos fluxos
app/house-envelope.js estado visual e descrição das obras na envolvente
app/house-fabric.js   pormenores de caixilharia e de revestimento isolante
app/house-shell.js    corte, exterior e camadas da envolvente
app/house-objects.js  aparelhos instalados na maquete
app/house-mesh.js     primitivas de geometria e materiais
tools/check_house.py  teste de navegador: 3D, 2D, navegação e layout
publish.sh            build e publicação
```

Ficam também os dois painéis impressos que antecederam a app, `placa10.png` e `ficha.png`, com os geradores `gen_placa10.py` e `gen_ficha.py`. Estão congelados no caso base de 20 °C.

## Modelo, em resumo

Quatro camadas, por ordem de entrada no cálculo:

1. Perdas em regime estacionário: condução pelas áreas expostas da envolvente, pontes térmicas a 10% da transmissão e ar de renovação a 0,7 renovação por hora.
2. Ganhos internos dos ocupantes e dos aparelhos, com factor de utilização da ISO 13790.
3. Inércia: capacidade térmica da construção, constante de tempo e curva de arrefecimento com o aquecimento desligado.
4. Aquecimento intermitente: horas por dia com o sistema ligado, com o arrefecimento exponencial nas horas em que está desligado.

Arrefecimento: ao calor que atravessa a envolvente e entra com a renovação de ar somam-se os ganhos internos e solares. A bomba de calor reversível usa EER 3,5 neste cenário.

## Fontes

ISO 7730:2005 (conforto térmico, zona de inverno 20-24 °C e de Verão 23-26 °C), ISO 13790:2008 (ganhos e inércia), INE Censos 2021 (área, ocupação, sistema de aquecimento, parque construído), IPMA 1991-2020 (temperaturas de referência), ERSE (tarifas de electricidade e gás), PVGIS do JRC (radiação solar), Magalhães e Leal (2014, necessidade de aquecimento do parque) e Magalhães, Leal e Horta (2016, temperaturas interiores medidas).

A lista completa, com ligações e o ponto do texto onde cada uma entra, está em https://joao.date/calor/metodo/.

## Limites

Regime estacionário, com aquecimento contínuo por omissão. Sem cálculo de psi-values (as pontes térmicas são 10% da transmissão), sem recuperação de calor nas paredes, sem consumo de águas sanitárias, sem ganhos solares de Inverno. Os U são valores típicos de construção da época, não medições: numa casa real resolvem-se com termografia e teste de porta.

Está tudo escrito na página método, incluindo os cinco pontos onde o modelo erra por excesso ou por defeito.

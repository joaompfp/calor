"""Exercise the floor-plan importer in Chromium. CALOR_URL can point at production."""
import json
import os
from io import BytesIO
from math import isclose
from urllib.parse import parse_qs, urlsplit

from PIL import Image, ImageDraw
from playwright.sync_api import expect, sync_playwright

from check_house import EXPECT, ROOT, check_layout, shot, site, watch

PLANS = {plan['id']: plan for plan in json.loads((ROOT / 'plans.json').read_text())['plans']}


def screen(page, point):
    info = page.locator('#scan').evaluate('''c => {
      const r=c.getBoundingClientRect();
      return {x:r.x+c.clientLeft,y:r.y+c.clientTop,w:c.clientWidth,h:c.clientHeight,
              width:c.width,height:c.height, origin:c.dataset.origin.split(',').map(Number)};
    }''')
    x, y = point
    return (info['x'] + (x-info['origin'][0])*info['w']/info['width'],
            info['y'] + (y-info['origin'][1])*info['h']/info['height'])


def tap(page, point):
    page.locator('#scan').scroll_into_view_if_needed()
    page.touchscreen.tap(*screen(page, point))


def metric(page, key):
    return float(page.locator('#measurements').get_attribute(f'data-{key}'))


def cost(page, exposure='flat', equipment='el'):
    return float(page.locator(f'[data-exposure={exposure}] [data-equipment={equipment}]').get_attribute('data-euros'))


def open_import(page, base):
    response = page.goto(f'{base}plantas/', wait_until='domcontentloaded')
    assert response.status == 200
    expect(page.locator('script[src="/js/u/script.js"]')).to_have_count(0)
    expect(page.locator('[data-exposure=flat]')).to_be_visible()
    page.evaluate('document.fonts.ready')
    expect(page.get_by_role('button', name='Escolher ficheiro Planta própria')).to_be_visible()


def example_catalogue(browser, base):
    page = browser.new_page(viewport={'width': 1440, 'height': 980}, reduced_motion='reduce')
    errors = watch(page)
    open_import(page, base)
    picker = page.get_by_role('combobox', name='Exemplos do Calor')
    expect(picker).to_have_value('t3')
    assert isclose(cost(page), EXPECT['base']['el']*30, abs_tol=.10)
    options = picker.locator('option:not(:disabled)').evaluate_all('options => options.map(o => o.value)')
    assert options == ['t0', 't1', 't2-passante', 't2-esquina', 't3', 't4', 't5'], options
    seen = set()
    for id_ in options:
        picker.select_option(id_)
        expect(page.locator('#work')).to_have_attribute('data-plan', id_)
        expect(page.locator('[data-exposure=flat]')).to_be_visible()
        assert isclose(metric(page, 'area'), PLANS[id_]['area'])
        assert isclose(metric(page, 'facade') * 2.6, EXPECT['plantas'][id_]['facadeArea'], abs_tol=.06)
        pixels = page.locator('#scan').evaluate('c => c.toDataURL()')
        assert pixels not in seen, id_
        seen.add(pixels)
    picker.select_option('t3')
    expect(page.locator('#work')).to_have_attribute('data-plan', 't3')
    expect(page.locator('[data-exposure=flat]')).to_be_visible()
    for width in (320, 390, 768, 1024, 1440):
        page.set_viewport_size({'width': width, 'height': 920})
        check_layout(page)
        for selector in ('#file', '#example', '#scan', '#scale-value', '#target', '#result'):
            r = page.locator(selector).bounding_box()
            assert r and 0 <= r['x'] < r['x'] + r['width'] <= width + 1, (selector, r)
    shot(page, 'import-desktop')
    page.set_viewport_size({'width': 390, 'height': 850})
    shot(page, 'import-mobile')
    assert not errors, errors
    page.close()
    print('Catálogo: todos os esquemas e fachadas, cálculo de referência e layout 320-1440 px.')


def local_file(browser, base):
    context = browser.new_context(viewport={'width': 390, 'height': 820}, has_touch=True,
                                  is_mobile=True, reduced_motion='reduce')
    page = context.new_page()
    issues = watch(page)
    open_import(page, base)
    jump = page.get_by_role('link', name='Ver estimativa')
    expect(jump).to_be_in_viewport(ratio=1)
    jump.click()
    expect(page.get_by_role('heading', name='Estimativa')).to_be_in_viewport()
    requests = []
    page.on('request', lambda req: requests.append(req.url) if req.url.startswith(('http:', 'https:')) else None)
    context.set_offline(True)
    file = page.locator('#file')
    file.set_input_files({'name': 'bad.jpg', 'mimeType': 'image/jpeg', 'buffer': b'INVALID IMAGE'})
    expect(page.locator('#status')).to_contain_text('Formato inválido')
    im = Image.new('RGB', (800, 480), 'white')
    draw = ImageDraw.Draw(im)
    draw.rectangle((68, 68, 735, 405), outline='#101010', width=4)
    draw.line((399, 68, 399, 405), fill='#101010', width=4)
    raw = BytesIO()
    im.save(raw, format='PNG')
    file.set_input_files({'name': 'plan.png', 'mimeType': 'image/png', 'buffer': raw.getvalue()})
    expect(page.locator('#scan')).to_be_visible()
    tap(page, (71, 71))
    before = screen(page, (733, 403))
    expect(page.locator('#hint')).to_have_text('Marca o canto oposto.')
    assert screen(page, (733, 403)) == before
    tap(page, (733, 403))
    expect(page.locator('#scale-value')).to_be_enabled()
    assert page.locator('[data-exposure]').count() == 0
    page.locator('#scale-type').select_option('line')
    page.get_by_role('button', name='Marcar na planta').click()
    tap(page, (71, 72))
    tap(page, (733, 72))
    page.locator('#scale-value').fill('10')
    expect(page.locator('#result')).to_have_text('Indica que lados dão para a rua.')
    page.get_by_role('checkbox', name='Cima').check()
    page.get_by_role('checkbox', name='Baixo').check()
    assert 45 < metric(page, 'area') < 52
    assert 19 < metric(page, 'facade') < 21
    expect(page.locator('[data-exposure]')).to_have_count(2)
    assert cost(page, 'roof') > cost(page) > 0
    initial = cost(page)
    height = 2.6
    area = metric(page, 'area')
    facade = metric(page, 'facade') * height
    windows = area * .15
    gross = ((facade-windows)*1.5 + windows*5)*1.1 + .34*.7*area*height
    gain = (2.5*72*15 + 2500*.75)/24
    assert isclose(initial, (gross*(20-12.3)-gain)*24/1000*.2105*30)
    page.locator('#target').fill('17')
    assert cost(page) < initial
    page.locator('#above').select_option('flat')
    expect(page.locator('[data-exposure]')).to_have_count(1)
    page.get_by_text('Hipóteses e valores editáveis', exact=True).click()
    page.locator('#windows').fill('999')
    expect(page.locator('#result')).to_contain_text('tem de caber')
    page.locator('#windows').fill('7')
    page.locator('#season').select_option('cool')
    assert cost(page, equipment='ac') > 0
    page.locator('#outdoor').fill('25')
    assert cost(page, equipment='ac') > 0
    page.locator('#price').fill('.30')
    assert cost(page, equipment='ac') > 0
    plan = page.locator('#example')
    plan.select_option('t2-esquina')
    expect(page.locator('#scale-value')).to_have_value('65')
    expect(page.locator('#above')).to_have_value('flat')
    expect(page.locator('#outdoor')).to_have_value('25')
    assert 'plan.png' not in page.url
    outline = page.get_by_role('button', name='Marcar contorno')
    outline.press('Enter')
    canvas = page.locator('#scan')
    expect(canvas).to_be_focused()
    canvas.press('ArrowLeft')
    canvas.press('Enter')
    expect(page.locator('#hint')).to_have_text('Marca o canto oposto.')
    canvas.press('Escape')
    expect(outline).to_have_attribute('aria-pressed', 'false')
    assert cost(page, equipment='ac') > 0
    assert not requests, requests
    assert not issues, issues
    context.close()
    print('Sem rede: JPG inválido, PNG, dois toques, escala, fachadas e alterações de Inverno/Verão.')


def navigation(browser, base):
    page = browser.new_page(viewport={'width': 320, 'height': 820}, reduced_motion='reduce')
    errors = watch(page)
    page.goto(f'{base}?ti=17&pel=.30&h=8&sys=gas', wait_until='domcontentloaded')
    link = page.locator('.subnav').get_by_role('link', name='Plantas')
    expect(link).to_be_in_viewport(ratio=1)
    link.click(trial=True)
    page.evaluate('document.fonts.ready')
    check_layout(page)
    link.click()
    expect(page.get_by_role('heading', name='Importar uma planta')).to_be_visible()
    expect(page.locator('#target')).to_have_value('17')
    expect(page.locator('#price')).to_have_value('0.3')
    expect(page.locator('#hours')).to_have_value('8')
    expect(page.locator('[data-equipment=gas]')).to_be_visible()
    source_query = parse_qs(urlsplit(page.url).query)
    for label in ('Método', 'Investimento', 'Plantas', 'Calculadora'):
        page.locator('.subnav').get_by_role('link', name=label, exact=True).click()
        assert parse_qs(urlsplit(page.url).query) == source_query, (label, page.url)
        check_layout(page)
    assert not errors, errors
    page.close()
    print('Navegação pública: as quatro páginas preservam o cenário de origem.')


if __name__ == '__main__':
    with site() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROME'),
                                     args=['--no-sandbox', '--disable-webgl'])
        example_catalogue(browser, base)
        local_file(browser, base)
        navigation(browser, base)
        browser.close()

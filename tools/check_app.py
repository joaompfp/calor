"""Check calculator, equations and investment against the same selected home."""
import os
from urllib.parse import urlencode

from check_house import (
    EXPECT, FLAT_MONTH, SUMMER_MONTH, check_layout, expect, navigate, site, sync_playwright, watch,
)


def check_scenario(browser, base, width, dwelling, summer):
    page = browser.new_page(viewport={"width": width,"height": 920},reduced_motion="reduce")
    errors = watch(page)
    params = {"tipo": dwelling, "a": 120, "ti": 26 if summer else 17,
              "to": 28.8 if summer else 12.3, "sys": "ac" if summer else "el"}
    resp = page.goto(base+"?"+urlencode(params),wait_until="domcontentloaded")
    assert resp.ok, resp.status
    house = dwelling == 'house'
    expect(page.locator('#sceneDwelling')).to_have_text('Moradia' if house else 'Apartamento T3')
    expect(page.locator('#sceneIn')).to_have_text(f'{params["ti"]} °C')
    expect(page.locator('#stageArea')).to_have_text('120 m²')
    expect(page.locator('#defLede')).to_contain_text(f'{params["ti"]} °C')
    expect(page.locator('#hyp1')).to_contain_text('120 m²')
    expect(page.locator('#lossList')).to_contain_text('Paredes')
    assert ('Telhado' in page.locator('#lossList').text_content()) == house
    state = page.url
    check_layout(page)

    navigate(page,state,'Método')
    expect(page.locator('#methodDiagram')).to_have_attribute('data-dwelling',dwelling)
    expect(page.locator('#methodDiagram .cut-'+dwelling)).to_be_visible()
    shared = page.locator('#methodDiagram .cut-'+('flat' if house else 'house'))
    expect(shared).to_be_hidden()
    expect(page.locator('#methodDiagram #tIn')).to_have_text(f'{params["ti"]} °C')
    expect(page.locator('[data-v=area]')).to_have_text('120')
    expect(page.locator('.eqn:visible .katex')).to_have_count(9 if summer else 18)
    expect(page.locator('[data-v=uRoof]')).to_have_text('U 2,00 W/m²K' if house else 'Laje partilhada')
    if summer and not house:
        expect(page.locator('#note-C4')).to_contain_text('0 W')
        expect(page.locator('#note-C5')).to_contain_text('0 W')

    navigate(page,state,'Investimento')
    expect(page.locator('#invH1')).to_contain_text(f'{params["ti"]} °C')
    expect(page.locator('#invDeck')).to_contain_text('Moradia' if house else 'Apartamento')
    if summer:
        expect(page.locator('#coolRows tr')).to_have_count(3 if house else 2)
        assert ('Isolar o telhado' in page.locator('#coolRows').inner_text()) == house
    else:
        expect(page.locator('#measRows .mrow')).to_have_count(5 if house else 4)
        assert ('Isolar o telhado' in page.locator('#measRows').inner_text()) == house
        expect(page.locator('#pacRows .prow')).to_have_count(6)
        assert 'NaN' not in page.locator('#pacRows').inner_text()
    assert not errors, errors
    page.close()


def baseline(browser, base):
    page=browser.new_page()
    page.goto(base,wait_until="domcontentloaded")
    expect(page.locator('#eurMonth')).to_have_text(FLAT_MONTH)
    expect(page.locator('#eM2')).to_have_text(str(round(EXPECT['base']['eSeasonM2'])))
    page.locator('#seasonTop [data-season=cool]').click()
    expect(page.locator('#eurMonth')).to_have_text(SUMMER_MONTH)
    page.close()


if __name__ == '__main__':
    with site() as base, sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--disable-webgl'])
        baseline(browser,base)
        for width, dwelling in ((390,'flat'),(1440,'house')):
            for summer in (False,True):
                check_scenario(browser,base,width,dwelling,summer)
                print(f'{width}px {dwelling} {"Verão" if summer else "Inverno"}: três páginas, mesmo cenário e obras aplicáveis',flush=True)
        browser.close()

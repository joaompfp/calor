"""Check painted 3D retrofit changes using the actual preset and view controls."""
import os
from base64 import b64decode
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from check_house import loaded, settle, site, view, watch

PRESETS = ('hoje', 'meio', 'reab')
CAPTIONS = ('Envolvente de referência da maquete', 'vidro duplo com caixilhos novos', 'isolamento exterior das paredes')


def changed_pixels(page, a, b, rect):
    return page.evaluate('''async ([first, second, [x, y, w, h]]) => {
      const canvas = new OffscreenCanvas(w, h);
      const ctx = canvas.getContext('2d');
      async function pixels(frame) {
        const image = new Image();
        image.src = `data:image/png;base64,${frame}`;
        await image.decode();
        ctx.drawImage(image, x, y, w, h, 0, 0, w, h);
        return ctx.getImageData(0, 0, w, h).data;
      }
      const a = await pixels(first), b = await pixels(second);
      let changed = 0;
      for (let i=0; i<a.length; i+=4) {
        const d = Math.abs(a[i]-b[i]) + Math.abs(a[i+1]-b[i+1]) + Math.abs(a[i+2]-b[i+2]);
        if (d > 45) changed++;
      }
      return changed;
    }''', [a, b, rect])


def activate(locator, touch):
    if touch:
        locator.tap(timeout=15000)
    else:
        locator.click(timeout=15000)


def compare(browser, base, plan, w, h, views):
    is_mobile = w < 600
    page = browser.new_page(viewport={'width': w, 'height': h}, is_mobile=is_mobile,
                            has_touch=is_mobile, reduced_motion='reduce')
    errors = watch(page)
    cdp = page.context.new_cdp_session(page)
    params = '?tipo=house' if plan == 'house' else f'?planta={plan}'
    page.goto(base + params, wait_until='domcontentloaded')
    loaded(page)
    figure, panel = page.locator('#houseFigure'), page.locator('#dock')
    expect(figure).to_have_attribute('data-plan', plan)
    for name in views:
        view(page, name)
        images, prices = [], []
        activate(page.locator('#adjust'), is_mobile)
        activate(page.get_by_role('tab', name='Isolamento'), is_mobile)
        for i, key in enumerate(PRESETS):
            button = page.locator(f'[data-preset={key}]')
            activate(button, is_mobile)
            expect(button).to_have_attribute('aria-pressed', 'true')
            caption = page.locator('#envelopeCaption')
            expect(caption).to_contain_text(CAPTIONS[i])
            roof = 'isolamento sob as telhas'
            if plan == 'house' and i:
                expect(caption).to_contain_text(roof)
                if key == 'reab':
                    expect(caption).to_contain_text('isolamento do pavimento')
            else:
                expect(caption).not_to_contain_text(roof)
            if is_mobile:
                assert page.evaluate('document.documentElement.scrollWidth') == w
                assert page.evaluate('''() => [...document.querySelectorAll('#ladder .lbar i')].every(
                  bar => bar.getBoundingClientRect().right <= bar.parentElement.getBoundingClientRect().right
                )''')
                expect(panel).to_be_in_viewport(ratio=1)
                header = page.locator('.stage-header').bounding_box()
                assert panel.bounding_box()['y'] - (header['y'] + header['height']) >= 200
            prices.append(page.locator('#eurMonth').inner_text())
            expect(figure).to_have_attribute('data-view', name)
            settle(page)
            shot = cdp.send('Page.captureScreenshot', {'format':'png', 'captureBeyondViewport':False})['data']
            images.append(shot)
            if out := os.environ.get('CHK_OUT'):
                (Path(out) / f'{plan}-{name}-{key}.png').write_bytes(b64decode(shot))
        activate(page.get_by_role('button', name='Fechar ajustes'), is_mobile)
        expect(panel).to_be_hidden()
        assert len(set(prices)) == len(PRESETS), (plan, name, prices)
        # Sample only the scene between the header, price and the open panel.
        region = [0, 208, w, 225] if is_mobile else [120, 262, 770, 483]
        counts = [changed_pixels(page, images[i], images[i+1], region) for i in range(len(images)-1)]
        assert min(counts) >= (125 if is_mobile else 300), (plan, name, counts)
        print(f'{plan} {w}px {name}: {counts} pixels alterados; preços {prices}', flush=True)
    assert not errors, errors
    page.close()


if __name__ == '__main__':
    with site() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROME'), args=['--enable-unsafe-swiftshader'])
        compare(browser, base, 't3', 1440, 900, ('cut', 'whole'))
        compare(browser, base, 't0', 390, 844, ('cut',))
        compare(browser, base, 'house', 1440, 900, ('cut', 'whole'))
        browser.close()

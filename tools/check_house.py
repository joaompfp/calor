"""Teste de navegador da calculadora e da maquete. Ver README."""
import os
import re
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.parse import parse_qs, urlencode, urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = os.environ.get("CHK_OUT")


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


@contextmanager
def site():
    if url := os.environ.get("CALOR_URL"):
        yield url.rstrip("/") + "/"
        return
    with TemporaryDirectory(prefix="calor-test-") as path:
        (Path(path) / "calor").symlink_to(ROOT / "app", target_is_directory=True)
        with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=path)) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                yield f"http://127.0.0.1:{server.server_port}/calor/"
            finally:
                server.shutdown()
                thread.join()


def check_layout(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), page.viewport_size


def watch(page):
    problems = []
    page.on("pageerror", lambda exc: problems.append(str(exc)))
    page.on("console", lambda msg: problems.append(msg.text) if msg.type == "error" else None)
    page.on("response", lambda res: problems.append(f"{res.status}: {res.url}")
            if res.status >= 400 and "/calor/" in res.url else None)
    return problems


def settle(page):
    page.evaluate("document.fonts.ready.then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))")


def shot(page, name):
    if OUT:
        page.screenshot(path=str(Path(OUT) / f"calor-{name}.png"))


def set_slider(page, name, value):
    slider = page.locator(f"#c-{name}")
    slider.fill(str(value))
    expect(slider).to_have_value(str(value))


def season(page, name):
    page.locator("#seasonTop").get_by_role("button", name=name, exact=True).click()


def verify_marks(page, selector, labels, disjoint=False):
    markers = page.locator(selector).filter(visible=True)
    expect(markers).to_have_text(labels)
    settle(page)
    bounds = page.locator("#modelFrame").bounding_box()
    seen = []
    for marker in markers.all():
        rect = marker.bounding_box()
        assert bounds["x"] <= rect["x"] and bounds["y"] <= rect["y"], rect
        assert rect["x"] + rect["width"] <= bounds["x"] + bounds["width"], rect
        assert rect["y"] + rect["height"] <= bounds["y"] + bounds["height"], rect
        if disjoint:
            for other in seen:
                assert any(rect[k] + rect[size] <= other[k] or other[k] + other[size] <= rect[k]
                           for k, size in (("x", "width"), ("y", "height"))), (rect, other)
        seen.append(rect)


def verify_badges(page):
    expect(page.locator("#modelLegend li:visible")).to_have_count(6)
    verify_marks(page, "#modelBadges .flux-badge", [str(n) for n in range(1, 7)])


def verify_detail(page):
    # The canvas must contain an actual, legible render rather than a blank element.
    canvas = page.locator("#modelDetail canvas")
    expect(canvas).to_be_visible()
    settle(page)
    width, height = canvas.evaluate("""(el) => {
        const { width: w, height: h } = el;
        const pixels = el.getContext('2d').getImageData(0,0,w,h).data;
        let left = w, right = -1, top = h, bottom = -1;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            if (pixels[4*(y*w+x)+3] < 96) continue;
            left = Math.min(left,x); right = Math.max(right,x);
            top = Math.min(top,y); bottom = Math.max(bottom,y);
        }
        return [(right-left+1)*el.clientWidth/w, (bottom-top+1)*el.clientHeight/h];
    }""")
    assert width >= 45 and height >= 40, (width, height)
    return canvas.evaluate("(el) => el.toDataURL()")


def equipment(browser, base):
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    errors = watch(page)
    page.goto(base, wait_until="domcontentloaded")
    expect(page.locator("#modelEquipment")).to_be_in_viewport(ratio=1)
    images = set()
    for season_name, ids in (("Inverno", ("el", "hp", "wood", "pellet", "gas", "but", "fire")),
                             ("Verão", ("ac", "old"))):
        season(page, season_name)
        page.get_by_role("button", name="Mudar aparelho", exact=True).click()
        for system in ids:
            page.locator(f"[data-sys={system}]").click()
            expect(page.locator("#modelEquipment")).to_have_attribute("data-system", system)
            dual = system in ("hp", "ac")
            verify_marks(page, "#modelDevicePins .model-pin", ["A", "B"] if dual else ["A"], disjoint=True)
            expect(page.locator("#modelLocationA")).to_have_text(
                "Unidade interior" if dual else "Na janela" if system == "old" else "Na casa")
            expect(page.locator("#modelLocationB")).to_be_visible(visible=dual)
            image = verify_detail(page)
            assert image not in images, system
            images.add(image)
            if system == "ac":
                page.locator(".lab-intro").scroll_into_view_if_needed()
                shot(page, "split-mobile")
    assert not errors, errors
    print("Aparelhos: pormenor em 3D e posição assinalada no corte a 390 px")
    page.close()


def scenario(page, base):
    page.goto(base, wait_until="domcontentloaded")
    canvas = page.locator("#modelCanvas canvas")
    expect(canvas).to_be_visible()
    expect(page.locator("#house")).to_be_hidden()
    expect(page.locator("#eurMonth")).to_have_text("549")
    expect(page.locator("#jumpResults")).to_contain_text("Défice de aquecimento")
    expect(page.locator("#modelDevice")).to_have_text("Radiador eléctrico")
    expect(page.locator("#modelCycle")).to_have_text("Rendimento: 100%.")
    verify_marks(page, "#modelDevicePins .model-pin", ["A"])
    expect(page.locator("#modelLayers")).to_be_hidden()
    expect(page.locator("#c-tOut")).to_have_value("12.3")
    check_layout(page)
    settle(page)
    shot(page, "inverno")
    before = canvas.screenshot()
    page.get_by_role("button", name="Exterior", exact=True).click()
    expect(page.locator("#houseFigure")).to_have_attribute("data-view", "whole")
    expect(page.locator("#modelDevicePins")).to_be_hidden()
    settle(page)
    shot(page, "exterior")
    assert canvas.screenshot() != before
    page.get_by_role("button", name="Corte", exact=True).click()
    page.get_by_role("button", name="Rodar a casa").press("Enter")
    settle(page)
    assert canvas.screenshot() != before
    page.get_by_role("button", name="Corte", exact=True).click()
    page.get_by_role("button", name="Fluxos de calor").click()
    verify_badges(page)
    expect(page.locator("#modelDevicePins")).to_be_hidden()
    expect(page.locator('#modelLegend li[data-direction="out"]:visible')).to_have_count(6)
    before = canvas.screenshot()
    season(page, "Verão")
    expect(page.locator("#modelFrame")).to_have_attribute("data-mode", "cool")
    expect(page.locator("#eurMonth")).to_have_text("151")
    expect(page.locator("#jumpResults")).to_contain_text("5,9 °C acima do alvo")
    expect(page.locator('#modelLegend li[data-direction="in"]:visible')).to_have_count(5)
    expect(page.locator('#modelLegend li[data-direction="out"]:visible')).to_have_count(1)
    settle(page)
    assert canvas.screenshot() != before
    before = canvas.screenshot()
    page.get_by_role("tab", name="Casa", exact=True).press("ArrowRight")
    expect(page.get_by_role("tab", name="Isolamento")).to_be_focused()
    view = page.locator("#houseFigure")
    layers = page.locator("#modelEnvelope")
    expect(view).to_have_attribute("data-view", "layers")
    expect(layers.locator('[data-change="base"]:visible')).to_have_count(5)
    page.get_by_role("button", name="Fluxos de calor").click()
    settle(page)
    before = canvas.screenshot()
    page.get_by_role("button", name="Reabilitação", exact=True).click()
    expect(layers.locator('[data-change="lower"]:visible')).to_have_count(4)
    expect(layers.locator('[data-part="roof"] s')).to_have_text("2,00")
    expect(layers.locator('[data-part="roof"] b')).to_have_text("0,25")
    assert page.locator("#eurMonth").inner_text() != "151"
    settle(page)
    assert canvas.screenshot() != before
    before = canvas.screenshot()
    set_slider(page, "shade", 0.4)
    expect(layers.locator('[data-part="shade"] b')).to_have_text("40%")
    settle(page)
    assert canvas.screenshot() != before
    set_slider(page, "tbShare", 0.16)
    detail = page.locator("#modelDetail canvas")
    settle(page)
    before = detail.screenshot()
    page.get_by_role("button", name="Mudar aparelho", exact=True).click()
    expect(page.get_by_role("tab", name="Aparelhos")).to_be_focused()
    page.locator("[data-sys=hp]").click()
    expect(page.locator("#modelDevice")).to_have_text("Bomba de calor")
    expect(page.locator("#modelCycle")).to_have_text("Retira 3,5 kWh de calor por kWh eléctrico.")
    settle(page)
    assert detail.screenshot() != before
    shot(page, "verao")
    page.get_by_role("button", name="Fluxos de calor").click()
    verify_badges(page)
    page.locator("#jumpResults").click()
    expect(page.locator("#real-h")).to_be_visible()
    scenario_url = page.url
    params = parse_qs(urlsplit(scenario_url).query)
    assert params['sys'] == ['hp'] and params['tb'] == ['0.16'] and params['sh'] == ['0.4'], params
    for label in ("Método", "Investimento", "Calculadora"):
        page.locator(".subnav").get_by_role("link", name=label, exact=True).click()
        expect(page.get_by_role("link", name="Código no GitHub")).to_have_attribute("href", "https://github.com/joaompfp/calor")
        assert parse_qs(urlsplit(page.url).query) == params, page.url
        if label != "Calculadora":
            expect(page.locator("#cfg")).to_contain_text("Bomba de calor")
            assert parse_qs(urlsplit(page.locator("#cfg a").get_attribute("href")).query) == params
        check_layout(page)
    expect(page.locator("#modelDevice")).to_have_text("Bomba de calor")
    page.get_by_role("tab", name="Isolamento").click()
    expect(page.locator('#modelEnvelope [data-part="shade"] b')).to_have_text("40%")
    expect(page.locator("#c-tbShare")).to_have_value("0.16")
    print("WebGL: corte, exterior, rotação, fluxos, Verão, isolamento, sombra e bomba de calor")
    print("Estado: Método, Investimento e regresso com todos os parâmetros do cenário")


def responsive(browser, base):
    for width in (320, 390, 768, 899, 900, 1024, 1199, 1200):
        page = browser.new_page(viewport={"width": width, "height": 568 if width == 320 else 844},
                                is_mobile=width < 600, has_touch=width < 600, reduced_motion="reduce")
        errors = watch(page)
        page.goto(base, wait_until="domcontentloaded")
        expect(page.locator("#modelCanvas canvas")).to_be_visible()
        check_layout(page)
        if width < 600:
            expect(page.locator("#mobileCost")).to_have_text(re.compile(r"549 €/mês"))
            expect(page.locator("#mobileCost")).to_be_in_viewport(ratio=1)
            if width == 390:
                shot(page, "mobile")
            page.get_by_role("button", name="Fluxos de calor").click()
            verify_badges(page)
            page.get_by_role("link", name="Configurar a casa").click()
            expect(page.locator("#tab-casa")).to_be_focused()
            gap = page.locator("#jumpResults").inner_text()
            set_slider(page, "tIn", 17)
            expect(page.locator("#sceneIn")).to_have_text("17 °C")
            expect(page.locator("#jumpResults")).not_to_have_text(gap)
            page.locator("#jumpResults").click()
            expect(page.locator("#defLede")).to_contain_text("17 °C")
            page.get_by_role("link", name="Configurar a casa").click()
            set_slider(page, "tOut", 29)
            expect(page.locator("#modelFrame")).to_have_attribute("data-mode", "cool")
            expect(page.locator("#modelFrame")).to_have_attribute("data-light", "sun")
        assert not errors, errors
        page.close()
    print("Layout: 320, 390, 768, 899, 900, 1024, 1199, 1200 e 1440 px; custo à vista no telemóvel")


def comparison(browser, base, width):
    mobile = width < 600
    page = browser.new_page(viewport={"width": width, "height": 844 if mobile else 1050},
                            is_mobile=mobile, has_touch=mobile, reduced_motion="reduce")
    errors = watch(page)
    page.goto(base + "?a=120&ti=17&h=12&pel=0.3&cop=4.2&sys=hp", wait_until="domcontentloaded")
    frame = page.locator("#modelFrame")
    canvas = frame.locator("canvas")
    compare = page.locator("#modelCompare")
    layers = page.locator("#modelEnvelope")
    reference = compare.get_by_role("button", name=re.compile(r"^Isolamento de referência"))
    chosen = compare.get_by_role("button", name=re.compile(r"^Isolamento escolhido"))
    ref_cost = page.locator("#modelReferenceCost")
    new_cost = page.locator("#modelSelectedCost")
    monthly = page.locator("#eurMonth")
    page.get_by_role("button", name="Camadas", exact=True).click()
    expect(compare).to_be_visible()
    settle(page)
    assert abs(ref_cost.bounding_box()["y"] - new_cost.bounding_box()["y"]) <= 1
    if mobile:
        assert layers.bounding_box()["y"] < page.locator("#modelEquipment").bounding_box()["y"]
    expect(ref_cost).to_have_text(monthly.inner_text())
    expect(new_cost).to_have_text(monthly.inner_text())
    verify_marks(page, "#modelLayerPins .model-pin", ["1", "2", "3", "4"], disjoint=True)
    page.get_by_role("button", name="Mudar isolamento", exact=True).click()
    expect(page.get_by_role("tab", name="Isolamento")).to_be_focused()
    page.get_by_role("button", name="Reabilitação", exact=True).click()
    scenario_url = page.url
    amount = monthly.inner_text()
    expect(new_cost).to_have_text(amount)
    expect(ref_cost).not_to_have_text(amount)
    expect(layers.locator('[data-change="lower"]:visible')).to_have_count(4)
    # Reload the calculator independently with just the comparator's fields reset.
    peek = browser.new_page()
    params = parse_qs(urlsplit(scenario_url).query)
    for param in ("uw", "ur", "uf", "uwin", "sh"):
        params.pop(param)
    peek.goto(base + "?" + urlencode(params, doseq=True), wait_until="domcontentloaded")
    expect(ref_cost).to_have_text(peek.locator("#eurMonth").inner_text())
    peek.close()
    frame.scroll_into_view_if_needed()
    settle(page)
    shot(page, f"camadas-escolhido-{width}")
    after = canvas.screenshot()
    reference.press("Enter")
    expect(reference).to_be_focused()
    expect(reference).to_have_attribute("aria-pressed", "true")
    expect(layers.locator('[data-change="base"]:visible')).to_have_count(4)
    verify_marks(page, "#modelLayerPins .model-pin", ["1", "2", "3", "4"], disjoint=True)
    assert canvas.screenshot() != after
    expect(monthly).to_have_text(amount)
    assert page.url == scenario_url, page.url
    check_layout(page)
    shot(page, f"camadas-referencia-{width}")
    chosen.click()
    expect(chosen).to_have_attribute("aria-pressed", "true")
    expect(layers.locator('[data-part="roof"] b')).to_have_text("0,25")
    before = ref_cost.inner_text(), new_cost.inner_text()
    page.get_by_role("tab", name="Casa", exact=True).click()
    set_slider(page, "tIn", 20)
    expect(ref_cost).not_to_have_text(before[0])
    expect(new_cost).not_to_have_text(before[1])
    expect(new_cost).to_have_text(monthly.inner_text())
    season(page, "Verão")
    reference.click()
    page.get_by_role("button", name="Mudar isolamento", exact=True).click()
    set_slider(page, "shade", 0.4)
    expect(chosen).to_have_attribute("aria-pressed", "true")
    expect(layers.locator('[data-part="shade"] b')).to_have_text("40%")
    expect(new_cost).to_have_text(monthly.inner_text())
    check_layout(page)
    assert not errors, errors
    page.close()
    print(f"Camadas a {width} px: comparação visual e custo exacto sem alterar o cenário")


def fallback(browser, base):
    for reason in ("WebGL2 indisponível", "módulo 3D indisponível"):
        page = browser.new_page()
        errors = watch(page)
        if reason.startswith("WebGL2"):
            page.add_init_script("""const getContext = HTMLCanvasElement.prototype.getContext;
               HTMLCanvasElement.prototype.getContext = function(type, ...args) {
                 return type === 'webgl2' ? null : getContext.apply(this, [type, ...args]);
               };""")
        else:
            page.route("**/house-view.js*", lambda route: route.fulfill(
                status=200, content_type="text/javascript", body='throw new Error("renderer unavailable in test");'))
        page.goto(base, wait_until="domcontentloaded")
        expect(page.locator("#house")).to_be_visible()
        expect(page.locator("#modelTools")).to_be_hidden()
        expect(page.locator("#modelCompare")).to_be_hidden()
        expect(page.locator("#modelEquipment")).to_be_hidden()
        season(page, "Verão")
        expect(page.locator("#eurMonth")).to_have_text("151")
        assert not errors, errors
        print(f"2D: {reason}, os cálculos continuam activos")
        page.close()


def main():
    with site() as base, sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROME"), args=["--enable-unsafe-swiftshader"])
        desktop = browser.new_page(viewport={"width": 1440, "height": 950}, reduced_motion="reduce")
        errors = watch(desktop)
        scenario(desktop, base)
        assert not errors, errors
        desktop.close()
        equipment(browser, base)
        for width in (320, 390, 1440):
            comparison(browser, base, width)
        responsive(browser, base)
        fallback(browser, base)
        browser.close()


if __name__ == "__main__":
    main()

"""Teste de navegador da calculadora e da maquete. Ver README."""
import os
import re
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.parse import parse_qs, urlsplit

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


def verify_badges(page):
    expect(page.locator("#modelBadges .flux-badge:visible")).to_have_text([str(n) for n in range(1, 7)])
    expect(page.locator("#modelLegend li:visible")).to_have_count(6)
    settle(page)
    bounds = page.locator("#modelFrame").bounding_box()
    for marker in page.locator("#modelBadges .flux-badge:visible").all():
        rect = marker.bounding_box()
        assert bounds["x"] <= rect["x"] and bounds["y"] <= rect["y"], rect
        assert rect["x"] + rect["width"] <= bounds["x"] + bounds["width"], rect
        assert rect["y"] + rect["height"] <= bounds["y"] + bounds["height"], rect


def scenario(page, base):
    page.goto(base, wait_until="domcontentloaded")
    canvas = page.locator("#modelCanvas canvas")
    expect(canvas).to_be_visible()
    expect(page.locator("#house")).to_be_hidden()
    expect(page.locator("#eurMonth")).to_have_text("549")
    expect(page.locator("#jumpResults")).to_contain_text("Défice de aquecimento")
    expect(page.locator("#modelStatus")).to_contain_text("Electricidade")
    expect(page.locator("#c-tOut")).to_have_value("12.3")
    check_layout(page)
    settle(page)
    shot(page, "inverno")
    before = canvas.screenshot()
    page.get_by_role("button", name="Exterior", exact=True).click()
    expect(page.locator("#houseFigure")).to_have_attribute("data-view", "whole")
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
    page.get_by_role("button", name="Reabilitação", exact=True).click()
    expect(page.locator("#modelStatus")).to_contain_text("Melhoria térmica: paredes, telhado, chão, vidros")
    assert page.locator("#eurMonth").inner_text() != "151"
    settle(page)
    assert canvas.screenshot() != before
    set_slider(page, "shade", 0.4)
    set_slider(page, "tbShare", 0.16)
    expect(page.locator("#modelStatus")).to_contain_text("40% da radiação")
    page.get_by_role("tab", name="Aparelhos").click()
    page.locator("[data-sys=hp]").click()
    expect(page.locator("#modelStatus")).to_contain_text("Bomba de calor")
    verify_badges(page)
    shot(page, "verao")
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
    expect(page.locator("#modelStatus")).to_contain_text("Protecção solar: 40%")
    page.get_by_role("tab", name="Isolamento").click()
    expect(page.locator("#c-tbShare")).to_have_value("0.16")
    print("WebGL: corte, exterior, rotação, fluxos, Verão, isolamento, sombra e bomba de calor")
    print("Estado: Método, Investimento e regresso com todos os parâmetros do cenário")


def responsive(browser, base):
    for width in (320, 390, 768, 899, 900, 1024):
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
    print("Layout: 320, 390, 768, 899, 900, 1024 e 1440 px; custo à vista no telemóvel")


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
        responsive(browser, base)
        fallback(browser, base)
        browser.close()


if __name__ == "__main__":
    main()

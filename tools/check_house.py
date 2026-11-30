"""Browser acceptance of the fullscreen calculator. See README for setup."""
import json
import os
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
EXPECT = json.loads((ROOT / "app/expected.json").read_text(encoding="utf-8"))
FLAT_MONTH = str(round(EXPECT["base"]["el"]*30))
SUMMER_MONTH = str(round(EXPECT["cool"]["ac"]*30))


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


def watch(page):
    problems = []
    page.on("pageerror", lambda exc: problems.append(str(exc)))
    page.on("console", lambda msg: problems.append(msg.text) if msg.type == "error" else None)
    page.on("response", lambda res: problems.append(f"{res.status}: {res.url}")
            if res.status >= 400 and "/calor/" in res.url else None)
    return problems


def settle(page):
    page.evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")


def shot(page, name):
    if OUT:
        page.screenshot(path=str(Path(OUT) / f"calor-{name}.jpg"), quality=90)


def loaded(page):
    expect(page.locator("#houseFigure")).to_have_attribute("data-materials", "ready", timeout=30000)
    expect(page.locator("#modelCanvas canvas")).to_be_visible(timeout=30000)
    settle(page)


def check_layout(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), page.viewport_size


def disjoint(one, other):
    return any(one[key]+one[size] <= other[key] or other[key]+other[size] <= one[key]
               for key, size in (("x", "width"), ("y", "height")))


def full_stage(page):
    viewport = page.viewport_size
    assert page.locator("#modelFrame").bounding_box() == {"x":0,"y":0,**viewport}, viewport
    for sel in (".scene-cost", "#adjust", "#modelTools", "#jumpResults", "#seasonTop"):
        expect(page.locator(sel)).to_be_in_viewport(ratio=1)
    items = [(sel,page.locator(sel).bounding_box()) for sel in (".scene-cost", "#adjust", "#modelTools")]
    for i,(name,one) in enumerate(items):
        for other_name,other in items[:i]:
            assert disjoint(one,other), (viewport, name, other_name, one, other)
    check_layout(page)


def view(page, name):
    page.locator(f"#modelTools [data-view={name}]").click()
    expect(page.locator("#houseFigure")).to_have_attribute("data-view",name)
    settle(page)


def marks(page, parent, css, texts):
    items = page.locator(f"#{parent} {css}").filter(visible=True)
    expect(items).to_have_text(texts)
    settle(page)
    bounds = page.locator("#modelFrame").bounding_box()
    for member in items.all():
        rect = member.bounding_box()
        for key,size in (("x","width"),("y","height")):
            assert bounds[key] <= rect[key] <= bounds[key]+bounds[size]-rect[size], (parent,rect,bounds)


def navigate(page, href, label):
    page.locator(".subnav").get_by_role("link", name=label, exact=True).click()
    assert parse_qs(urlsplit(page.url).query) == parse_qs(urlsplit(href).query)
    expect(page.get_by_role("link", name="Código no GitHub")).to_have_attribute("href", "https://github.com/joaompfp/calor")
    check_layout(page)


def scenario(browser, base):
    page = browser.new_page(viewport={"width":1440,"height":950},reduced_motion="reduce")
    errors = watch(page)
    page.goto(base,wait_until="domcontentloaded")
    loaded(page)
    expect(page.locator("#houseFigure")).to_have_attribute("data-view", "cut")
    expect(page.locator("#houseFigure")).to_have_attribute("data-dwelling", "flat")
    expect(page.locator("#eurMonth")).to_have_text(FLAT_MONTH)
    expect(page.locator("#sceneDwelling")).to_have_text("Apartamento")
    marks(page,"modelRoomPins",".model-room",["Quarto 1","Quarto 2","Quarto 3","Sala","WC","Cozinha","Patamar"])
    expect(page.locator("#dock")).to_be_hidden()
    full_stage(page)
    shot(page,"desktop")
    view(page,"whole")
    marks(page,"modelRoomPins",".model-room",["1.º andar"])
    shot(page,"exterior")
    canvas = page.locator("#modelCanvas canvas")
    before = canvas.screenshot()
    page.get_by_role("button", name="Rodar em 3D").press("Enter")
    settle(page)
    assert canvas.screenshot() != before
    view(page,"cut")
    marks(page,"modelDevicePins",".model-pin",["A"])
    page.locator("#modelFlux").click()
    expect(page.locator('#modelLegend li[data-direction=out]:visible')).to_have_count(4)
    marks(page,"modelBadges",".flux-badge",["2","3","5","6"])
    page.locator("#modelFlux").click()
    page.locator("#adjust").click()
    expect(page.locator("#tab-casa")).to_be_focused()
    page.get_by_role("button", name="Diminuir: Temperatura desejada").click()
    expect(page.locator("#sceneIn")).to_have_text("19 °C")
    entry = page.get_by_role("textbox", name="Temperatura desejada (°C)")
    entry.fill("17,5")
    entry.press("Enter")
    expect(page.locator("#sceneIn")).to_have_text("17,5 °C")
    area = page.get_by_role("textbox",name="Área útil (m²)")
    area.fill("120")
    area.press("Enter")
    expect(page.locator("#dockSum")).to_contain_text("120 m² · 17,5 °C")
    expect(page.locator("#eurMonth")).not_to_have_text(FLAT_MONTH)
    page.locator("#tab-casa").press("ArrowRight")
    expect(page.locator("#tab-env")).to_be_focused()
    expect(page.locator("#houseFigure")).to_have_attribute("data-view","layers")
    page.locator("[data-preset=reab]").click()
    expect(page.locator('#modelEnvelope [data-part=roof]')).to_be_hidden()
    expect(page.locator('#modelEnvelope [data-part=floor]')).to_be_hidden()
    expect(page.locator('#modelEnvelope [data-part=walls] b')).to_have_text("0,50")
    scenario = page.url
    price = page.locator("#eurMonth").inner_text()
    expect(page.locator("#modelSelectedCost")).to_have_text(price)
    expect(page.locator("#modelReferenceCost")).not_to_have_text(price)
    page.keyboard.press("Escape")
    expect(page.locator("#dock")).to_be_hidden()
    expect(page.locator("#adjust")).to_be_focused()
    page.locator("[data-envelope=reference]").click()
    expect(page.locator('#modelEnvelope [data-part=walls] b')).to_have_text("1,50")
    expect(page.locator("#eurMonth")).to_have_text(price)
    assert page.url == scenario
    page.locator("[data-envelope=chosen]").click()
    marks(page,"modelLayerPins",".model-pin",["2","4"])
    shot(page,"isolamento")
    page.locator("#seasonTop").get_by_role("button",name="Verão").click()
    expect(page.locator("#modelFrame")).to_have_attribute("data-mode","cool")
    page.locator("#modelEditInsulation").click()
    page.locator("#c-shade").fill("0.4")
    expect(page.locator('#modelEnvelope [data-part=shade] b')).to_have_text("40%")
    page.locator("#tab-apar").click()
    expect(page.locator("#houseFigure")).to_have_attribute("data-view","device")
    page.locator("[data-sys=hp]").click()
    expect(page.locator("#modelDevice")).to_have_text("Bomba de calor")
    expect(page.locator("#modelCycle")).to_have_text("Retira 3,5 kWh de calor por kWh eléctrico.")
    settle(page)
    shot(page,"equipamento")
    page.locator("#closeAdjust").click()
    view(page,"cut")
    marks(page,"modelDevicePins",".model-pin",["A","B"])
    page.locator("#modelFlux").click()
    expect(page.locator('#modelLegend li[data-direction=in]:visible')).to_have_count(4)
    expect(page.locator('#modelLegend li[data-direction=out]:visible')).to_have_count(0)
    page.locator("#jumpResults").click()
    expect(page.locator("#defLede")).to_contain_text("26 °C")
    scenario = page.url
    assert parse_qs(urlsplit(scenario).query)["sh"] == ["0.4"]
    for label in ("Método","Investimento","Calculadora"):
        navigate(page,scenario,label)
        if label != "Calculadora":
            expect(page.locator("#cfg")).to_contain_text("Bomba de calor")
    expect(page.locator("#sceneIn")).to_have_text("26 °C")
    loaded(page)
    page.locator("#adjust").click()
    selector = page.get_by_label("Tipo de casa")
    selector.select_option("house")
    expect(page.locator("#houseFigure")).to_have_attribute("data-dwelling","house")
    expect(page.locator("#houseFigure")).to_have_attribute("data-view","whole")
    expect(page.locator("#sceneDwelling")).to_have_text("Moradia")
    assert parse_qs(urlsplit(page.url).query)["tipo"] == ["house"]
    page.locator("#closeAdjust").click()
    page.locator("#modelFlux").click()
    expect(page.locator('#modelLegend li[data-direction=in]:visible')).to_have_count(5)
    expect(page.locator('#modelLegend li[data-direction=out]:visible')).to_have_count(1)
    scenario = page.url
    navigate(page,scenario,"Método")
    expect(page.locator("#methodDiagram")).to_have_attribute("data-dwelling","house")
    navigate(page,scenario,"Investimento")
    expect(page.locator('#coolRows tr')).to_have_count(3)
    expect(page.locator('#coolRows')).to_contain_text('Isolar o telhado')
    assert not errors, errors
    print("Desktop: viewport inteiro, rotação, fluxos, isolamento, aparelho, edição directa e navegação com cenário",flush=True)
    page.close()


def responsive(browser, base):
    page = browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,reduced_motion="reduce")
    errors = watch(page)
    page.goto(base,wait_until="domcontentloaded")
    loaded(page)
    for width,height in ((390,844),(320,568),(768,844),(1024,768)):
        page.set_viewport_size({"width":width,"height":height})
        settle(page)
        full_stage(page)
        if width in (320,390):
            pins = page.locator("#modelRoomPins .model-room:visible")
            expect(pins).to_have_count(7)
            occupied = [node.bounding_box() for node in pins.all()]
            for idx,rect in enumerate(occupied):
                for earlier in occupied[:idx]:
                    assert disjoint(rect,earlier), (width,rect,earlier)
                assert disjoint(rect,page.locator('#modelEquipment').bounding_box()), (width,rect)
        if width == 390:
            shot(page,"telemovel")
        page.locator("#adjust").click()
        expect(page.locator("#dock")).to_be_in_viewport(ratio=1)
        expect(page.locator("#closeAdjust")).to_be_in_viewport(ratio=1)
        if width in (320,390):
            expect(page.locator("#share")).to_be_in_viewport(ratio=1)
            page.get_by_role("button",name="Aumentar: Área útil").click()
            expect(page.locator("#stageArea")).to_have_text("85 m²" if width==390 else "90 m²")
            if width == 390:
                shot(page,"ajustes-telemovel")
        page.locator("#closeAdjust").click()
        expect(page.locator("#dock")).to_be_hidden()
        check_layout(page)
    assert not errors, errors
    print("Layout: 320, 390, 768, 1024 e 1440 px sem colisão entre o preço e os controlos",flush=True)
    page.close()


def fallback(browser, base):
    for reason in ("WebGL2", "módulo 3D"):
        page = browser.new_page(viewport={"width":390,"height":844})
        errors = watch(page)
        if reason == "WebGL2":
            page.add_init_script("""const original = HTMLCanvasElement.prototype.getContext;
                HTMLCanvasElement.prototype.getContext = function(type, ...args) {
                  return type === 'webgl2' ? null : original.apply(this, [type, ...args]);
                };""")
        else:
            page.route("**/house-view.js*",lambda route:route.fulfill(
                status=200,content_type="text/javascript",body='throw new Error("3D indisponível no teste")'))
        page.goto(base,wait_until="domcontentloaded")
        expect(page.locator("#house")).to_be_visible()
        expect(page.locator("#modelTools")).to_be_hidden()
        page.locator("#seasonTop").get_by_role("button",name="Verão").click()
        expect(page.locator("#eurMonth")).to_have_text(SUMMER_MONTH)
        expect(page.locator("#house")).to_have_attribute('data-dwelling','flat')
        expect(page.locator("#house .cut-house")).to_be_hidden()
        expect(page.locator("#house .cut-flat")).to_be_visible()
        expect(page.locator("#labels .lbl-num")).to_have_text(["2","3","5","6"])
        page.locator("#adjust").click()
        expect(page.locator("#dock")).to_be_visible()
        assert not errors,errors
        page.close()
    print("Sem WebGL2 ou sem módulo 3D: corte 2D, ajustes e cálculo activos",flush=True)


if __name__ == "__main__":
    with site() as base, sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get("CHROME"),args=["--enable-unsafe-swiftshader"])
        scenario(browser,base)
        responsive(browser,base)
        fallback(browser,base)
        browser.close()

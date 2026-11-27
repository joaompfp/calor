"""Verifica as tres paginas num Chromium headless: consola, CSS, valores, KaTeX, overflow.

Correr com o servidor local em 8791:
  cd ~/.hermes/cache/scratch/serve && python3 -m http.server 8791
  python3 tools/check_app.py
"""
import os
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8791"
OUT = os.environ.get("CHK_OUT", ".")
CHROME = os.environ.get(
    "CHROME",
    os.path.expanduser("~/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome"),
)


def main():
    problems = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME)
        for label, w, h in [("desktop", 1440, 1000), ("tablet", 820, 1000), ("mobile", 390, 844)]:
            pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=1)
            pg.on("console", lambda m: problems.append(f"console {m.type}: {m.text}")
                  if m.type in ("error", "warning") else None)
            pg.on("pageerror", lambda e: problems.append(f"pageerror: {e}"))
            bad = []
            pg.on("response", lambda r: bad.append((r.status, r.url))
                  if r.status >= 400 and "/img/" not in r.url else None)
            pg.goto(f"{BASE}/calor/", wait_until="networkidle")
            info = pg.evaluate("""() => ({
              h1: document.querySelector('h1').textContent.replace(/\\s+/g,' ').trim(),
              qnet: document.getElementById('qNet').textContent,
              eday: document.getElementById('eDay').textContent,
              eseason: document.getElementById('eSeason').textContent,
              em2: document.getElementById('eM2').textContent,
              heaters: document.getElementById('heaters').textContent,
              laundry: document.getElementById('laundry').textContent,
              km: document.getElementById('km').textContent,
              csHoje: document.getElementById('csHoje').textContent,
              csReab: document.getElementById('csReab').textContent,
              csHp: document.getElementById('csHp').textContent,
              cap: document.getElementById('houseCap').textContent.replace(/\\s+/g,' ').trim(),
              prices: [...document.querySelectorAll('#priceList .prow')].map(r => [r.querySelector('.nm b').textContent, r.querySelector('.d').textContent]),
              types: [...document.querySelectorAll('.trow')].map(r => [r.querySelector('.nm b').textContent, r.querySelector('.sys').textContent, r.querySelector('.d').textContent, r.querySelector('.m').textContent]),
              docW: document.documentElement.scrollWidth,
              winW: window.innerWidth,
              height: document.body.scrollHeight
            })""")
            if bad:
                problems.append(f"{label} index http>=400: {bad}")
            if info["docW"] > info["winW"] + 1:
                problems.append(f"{label} index overflow horizontal: {info['docW']} > {info['winW']}")
            for key, want in (("qnet", "4,42"), ("eday", "106,0"), ("eseason", "24,2"),
                              ("em2", "242"), ("heaters", "3"), ("laundry", "118")):
                if info[key] != want:
                    problems.append(f"{label} index {key}={info[key]!r} esperado {want!r}")
            if "669" not in info["h1"] or "24 h" not in info["h1"]:
                problems.append(f"{label} index h1 inesperado: {info['h1']}")
            print(label, "index", {k: info[k] for k in ("h1", "qnet", "eday", "eseason", "em2", "docW", "winW")})
            pg.screenshot(path=f"{OUT}/calor_{label}.png")

            if label == "desktop":
                pg.click('.trow[data-type="t3gas"]')
                pg.wait_for_timeout(400)
                after = pg.evaluate("""() => ({
                  h1: document.getElementById('eurMonth').textContent,
                  sys: document.getElementById('heroSys').textContent,
                  url: location.search
                })""")
                print("clique T3 gás:", after)
                if after["h1"] != "287" or after["sys"] != "Gás natural":
                    problems.append(f"clique na casa-tipo nao aplicou: {after}")

                pg.goto(f"{BASE}/calor/?h=8", wait_until="networkidle")
                oito = pg.evaluate("""() => ({
                  h1: document.querySelector('h1').textContent.replace(/\\s+/g,' ').trim(),
                  deck: document.getElementById('deck').textContent,
                  avg: document.getElementById('avgNote').textContent,
                  shown: !document.getElementById('avgNote').hidden,
                  month: document.getElementById('eurMonth').textContent,
                  qlabel: document.getElementById('qLabel').textContent,
                  qnet: document.getElementById('qNet').textContent,
                  heaters: document.getElementById('heaters').textContent
                })""")
                print("8 h:", oito)
                if oito["month"] != "462" or "intermitente" not in oito["deck"]:
                    problems.append(f"cenario 8 h inesperado: {oito}")
                if not oito["shown"] or "17,7" not in oito["avg"]:
                    problems.append(f"nota de temperatura ausente: {oito}")
                if oito["qlabel"] != "Potência média no período" or oito["qnet"] != "9,14" or oito["heaters"] != "5":
                    problems.append(f"potencia do periodo inesperada: {oito}")

            # metodo
            bad.clear()
            pg.goto(f"{BASE}/calor/metodo/", wait_until="networkidle")
            m = pg.evaluate("""() => ({
              katex: document.querySelectorAll('.katex').length,
              eqs: document.querySelectorAll('.eqn').length,
              h1: document.querySelector('h1').textContent.trim(),
              docW: document.documentElement.scrollWidth,
              winW: window.innerWidth,
              height: document.body.scrollHeight
            })""")
            if bad:
                problems.append(f"{label} metodo http>=400: {bad}")
            if m["docW"] > m["winW"] + 1:
                problems.append(f"{label} metodo overflow horizontal: {m['docW']} > {m['winW']}")
            if m["eqs"] != 18:
                problems.append(f"{label} metodo equacoes={m['eqs']} esperado 18")
            print(label, "metodo", m)
            pg.screenshot(path=f"{OUT}/metodo_{label}.png")

            # investimento
            bad.clear()
            pg.goto(f"{BASE}/calor/investimento/", wait_until="networkidle")
            inv = pg.evaluate("""() => ({
              h1: document.querySelector('h1').textContent.trim(),
              rows: document.querySelectorAll('.mrow').length,
              docW: document.documentElement.scrollWidth,
              winW: window.innerWidth,
              height: document.body.scrollHeight
            })""")
            if bad:
                problems.append(f"{label} investimento http>=400: {bad}")
            if inv["docW"] > inv["winW"] + 1:
                problems.append(f"{label} investimento overflow horizontal: {inv['docW']} > {inv['winW']}")
            print(label, "investimento", inv)
            pg.screenshot(path=f"{OUT}/invest_{label}.png")
            pg.close()
        b.close()

    print("\nPROBLEMAS:" if problems else "\nSem problemas de consola, rede ou overflow.")
    for x in problems:
        print(" -", x)


if __name__ == "__main__":
    main()

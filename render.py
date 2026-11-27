from playwright.sync_api import sync_playwright
import sys, os

src = sys.argv[1] if len(sys.argv) > 1 else "placa.html"
out = sys.argv[2] if len(sys.argv) > 2 else "placa.png"
scale = float(sys.argv[3]) if len(sys.argv) > 3 else 2.0
base = os.path.dirname(os.path.abspath(__file__)) + "/"
url = "file://" + (src if src.startswith("/") else base + src)

exe = None
for c in ["/home/joao/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell",
          "/home/joao/.cache/ms-playwright/chromium-1248/chrome-linux/chrome"]:
    if os.path.exists(c):
        exe = c
        break

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=exe) if exe else p.chromium.launch()
    pg = b.new_page(viewport={"width": 1500, "height": 1200}, device_scale_factor=scale)
    pg.goto(url)
    pg.wait_for_timeout(900)
    h = pg.evaluate("document.querySelector('.plate').getBoundingClientRect().height")
    pg.set_viewport_size({"width": 1500, "height": int(h) + 2})
    pg.wait_for_timeout(400)
    pg.locator(".plate").screenshot(path=out)
    print("height", h, "->", out)
    b.close()

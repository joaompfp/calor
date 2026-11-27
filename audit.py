
from playwright.sync_api import sync_playwright
import json, os

EXE = None
for c in ["/home/joao/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell",
          "/home/joao/.cache/ms-playwright/chromium-1248/chrome-linux/chrome"]:
    if os.path.exists(c):
        EXE = c; break

JS = r"""
() => {
  const out = {clipped: [], svg_out: [], svg_overlap: [], outside_plate: [], height: 0};
  const plate = document.querySelector('.plate');
  out.height = plate.getBoundingClientRect().height;
  const pr = plate.getBoundingClientRect();

  document.querySelectorAll('.eq .sym,.eq .sub,td,th,.cname b,.lname,caption,.side .row b,.meta .v,.tb .v,.hrow span').forEach(e => {
    if (e.scrollWidth > e.clientWidth + 1) out.clipped.push([e.tagName, (e.className||''), e.textContent.trim().slice(0,60), e.scrollWidth, e.clientWidth]);
  });
  document.querySelectorAll('.eq .sym').forEach(e => {
    if (e.scrollHeight > e.clientHeight + 2) out.clipped.push(['V', 'eq.sym', e.textContent.trim().slice(0,40), e.scrollHeight, e.clientHeight]);
  });

  document.querySelectorAll('svg').forEach((svg, si) => {
    const v = svg.viewBox.baseVal;
    const texts = [...svg.querySelectorAll('text')];
    texts.forEach(t => {
      const b = t.getBBox();
      if (b.x < -1 || b.x + b.width > v.width + 1 || b.y < -2 || b.y + b.height > v.height + 1)
        out.svg_out.push([si, t.textContent.slice(0,40), Math.round(b.x), Math.round(b.y), Math.round(b.width)]);
    });
    for (let i=0;i<texts.length;i++) for (let j=i+1;j<texts.length;j++) {
      const a = texts[i].getBBox(), b = texts[j].getBBox();
      const ox = Math.min(a.x+a.width, b.x+b.width) - Math.max(a.x, b.x);
      const oy = Math.min(a.y+a.height, b.y+b.height) - Math.max(a.y, b.y);
      if (ox > 2 && oy > 2) out.svg_overlap.push([texts[i].textContent.slice(0,28), texts[j].textContent.slice(0,28), Math.round(ox), Math.round(oy)]);
    }
  });

  // texto ou caixa que sai da placa na horizontal
  document.querySelectorAll('.plate *').forEach(e => {
    const r = e.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    if (r.left < pr.left - 1 || r.right > pr.right + 1)
      out.outside_plate.push([e.tagName, e.className.toString().slice(0,30), e.textContent.trim().slice(0,44), Math.round(r.left), Math.round(r.right)]);
  });
  return out;
}
"""

base = os.path.dirname(os.path.abspath(__file__)) + "/"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=EXE)
    pg = b.new_page(viewport={"width":1500,"height":1200}, device_scale_factor=1)
    for f in ("placa10.html", "ficha.html"):
        pg.goto("file://" + base + f)
        pg.wait_for_timeout(600)
        r = pg.evaluate(JS)
        print("=====", f, "height", round(r["height"]))
        for k in ("clipped","svg_out","svg_overlap","outside_plate"):
            print(" ", k, len(r[k]))
            for row in r[k][:8]:
                print("    ", row)
    b.close()

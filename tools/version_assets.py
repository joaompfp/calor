"""Versiona os assets da calculadora com um hash do conteudo.

O nginx serve .css/.js com Cache-Control immutable durante 7 dias. Sem
versionamento, um HTML novo apanha CSS e JS antigos do cache do browser e o
cabecalho aparece sem estilos. Correr antes de publicar.
"""
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP = ROOT / "app"
FILES = ["style.css", "app.js", "model.js", "house-geo.js", "shared.js", "invest.js", "metodo.js"]
PAGES = ["index.html", "metodo/index.html", "investimento/index.html"]
PAT = re.compile(r"\?v=[0-9a-f]{10}")


def strip(text):
    return PAT.sub("", text)


def digest():
    h = hashlib.sha1()
    for name in FILES:
        h.update(strip((APP / name).read_text(encoding="utf-8")).encode())
    for name in PAGES:
        h.update(strip((APP / name).read_text(encoding="utf-8")).encode())
    return h.hexdigest()[:10]


def patch(path, pairs):
    text = path.read_text(encoding="utf-8")
    out = strip(text)
    for old, new in pairs:
        out = out.replace(old, new)
    if out != text:
        path.write_text(out, encoding="utf-8")
        return True
    return False


def main():
    v = digest()
    changed = []
    for name in PAGES:
        if patch(APP / name, [
            ('"/calor/style.css"', f'"/calor/style.css?v={v}"'),
            ('"/calor/app.js"', f'"/calor/app.js?v={v}"'),
            ('"/calor/invest.js"', f'"/calor/invest.js?v={v}"'),
            ('"/calor/metodo.js"', f'"/calor/metodo.js?v={v}"'),
            ('"/calor/vendor/katex/katex.min.css"', f'"/calor/vendor/katex/katex.min.css?v={v}"'),
        ]):
            changed.append(name)
    for name in ["app.js", "shared.js", "invest.js", "metodo.js"]:
        pairs = [
            ("from './model.js'", f"from './model.js?v={v}'"),
            ("from './shared.js'", f"from './shared.js?v={v}'"),
        ]
        if name == "app.js":
            pairs.append(("from './house-geo.js'", f"from './house-geo.js?v={v}'"))
        if patch(APP / name, pairs):
            changed.append(name)
    print(f"versao {v}; alterados: {', '.join(changed) or 'nada'}")


if __name__ == "__main__":
    main()

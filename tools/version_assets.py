"""Versiona os assets da calculadora com um hash do conteudo.

O nginx serve .css/.js com Cache-Control immutable durante 7 dias. Sem
versionamento, um HTML novo apanha CSS e JS antigos do cache do browser e o
cabecalho aparece sem estilos. Correr antes de publicar.
"""
import hashlib
import json
import re
from pathlib import Path
from posixpath import dirname, relpath

ROOT = Path(__file__).resolve().parent.parent
APP = ROOT / "app"
MODULES = ["app.js", "settings-panel.js", "model.js", "house-geo.js", "shared.js", "invest.js", "metodo.js",
           "house-view.js", "house-shell.js", "house-objects.js", "house-flux.js", "house-mesh.js",
           "house-render.js", "house-envelope.js", "house-materials.js", "house-fabric.js", "house-site.js",
           "plan-data.js", "apartment-plan.js", "apartment-equipment.js", "apartment-interior.js", "apartment-building.js", "plan-picker.js",
           "plantas/import.js", "plantas/editor.js", "plantas/scan.js", "plantas/scan-view.js",
           "plantas/examples.js", "plantas/estimate.js"]
FILES = ["style.css", "lab.css", "plantas/import.css", *MODULES]
PAGES = ["index.html", "metodo/index.html", "investimento/index.html", "plantas/index.html"]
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


def generate_plans():
    data = json.loads((ROOT / "plans.json").read_text(encoding="utf-8"))
    module = "// Gerado a partir de plans.json por tools/version_assets.py.\nexport default "
    module += json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
    path = APP / "plan-data.js"
    if not path.exists() or path.read_text(encoding="utf-8") != module:
        path.write_text(module, encoding="utf-8")


def main():
    generate_plans()
    v = digest()
    changed = []
    web_assets = [*FILES, "vendor/katex/katex.min.css"]
    links = [(f'"/calor/{asset}"', f'"/calor/{asset}?v={v}"') for asset in web_assets]
    for name in PAGES:
        if patch(APP / name, links):
            changed.append(name)
    for name in MODULES:
        imports = []
        for asset in MODULES:
            path = relpath(asset, dirname(name) or ".")
            path = path if path.startswith("../") else f"./{path}"
            imports.append((f"'{path}'", f"'{path}?v={v}'"))
        if patch(APP / name, imports):
            changed.append(name)
    print(f"versao {v}; alterados: {', '.join(changed) or 'nada'}")


if __name__ == "__main__":
    main()

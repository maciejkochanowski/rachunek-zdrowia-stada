"""Builds v2/index.html from v2/src, the v1.1 model (src/model.js) and spec/model-spec.json."""
import json
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parent
page = (here / "src" / "index.src.html").read_text(encoding="utf-8")
spec = json.loads((root / "spec" / "model-spec.json").read_text(encoding="utf-8"))
parts = {
    "/*SPEC*/": json.dumps(spec, ensure_ascii=False, separators=(",", ":")),
    "/*MODEL*/": (root / "src" / "model.js").read_text(encoding="utf-8"),
    "/*ENGINE*/": (here / "src" / "engine.js").read_text(encoding="utf-8"),
    "/*I18N*/": (here / "src" / "i18n.js").read_text(encoding="utf-8"),
    "/*APP*/": (here / "src" / "app.js").read_text(encoding="utf-8"),
}
for k, v in parts.items():
    assert page.count(k) == 1, k
    page = page.replace(k, v)
(here / "index.html").write_text(page, encoding="utf-8")
print(f"v2/index.html: {len(page)} characters")

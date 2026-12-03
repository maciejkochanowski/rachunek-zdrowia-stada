"""Składa index.html z plików w src/."""
from pathlib import Path

src = Path(__file__).parent / "src"
page = (src / "index.src.html").read_text(encoding="utf-8")
model = (src / "model.js").read_text(encoding="utf-8")
app = (src / "app.js").read_text(encoding="utf-8")
out = page.replace("/*MODEL*/", model).replace("/*APP*/", app)
(Path(__file__).parent / "index.html").write_text(out, encoding="utf-8")
print(f"index.html: {len(out)} znaków")

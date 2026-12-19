"""Check the complete, intentionally small publication set."""
from hashlib import sha256
from pathlib import Path
import subprocess
import re
from html.parser import HTMLParser

base = Path(__file__).resolve().parent
public = {"index.html", "style.css", "pulse.svg", "lab.js", "physics.js", ".nojekyll"}
# Only these reviewed outputs of the J3R guide belong on the public site.
guide = {
    "docs/j3r/index.html": "08d26bbcb3482ef7ba9ea5d7c3c512b1bb6ec903e5f16f05019aee49bc0bc643",
    "docs/j3r/J3R-testpoints.pdf": "95d2eaf61697198180d52b407db261ea27dd98aeb6650d8c35f591fa99620a55",
    "docs/j3r/J3R-testpoints-front.png": "58daa5ea5f9d9989fb4bda13292cc583332b43402b32bc9cc99833efd4df14bf",
    "docs/j3r/J3R-testpoints-back.png": "031c0aa2730a6b684d9797c1dfb98b4e32f3587bb1a27e573036fe59e134937f",
}
expected = set(guide) | {"README.md", "check.py", "test-models.cjs"} | {"docs/"+name for name in public}
files = set(subprocess.check_output(["git","ls-files","--cached","--others","--exclude-standard"],cwd=base,text=True).splitlines())
assert files == expected, files ^ expected
for name in files:
    path = base / name
    assert path.is_file() and not path.is_symlink()
    if name in guide:
        data = path.read_bytes()
        if path.suffix == ".html":
            data = data.replace(b"\r\n", b"\n")
        assert sha256(data).hexdigest() == guide[name], name
        if path.suffix != ".html":
            assert data.startswith(b"%PDF-" if path.suffix == ".pdf" else b"\x89PNG\r\n\x1a\n")
            continue
    else:
        assert path.stat().st_size < 64000
    text = path.read_text(encoding="utf-8")
    assert not re.search(r'(?i)(?:[A-Z]:[\\/]+Users[\\/]|/home/[a-z0-9]|BEGIN [A-Z ]{0,10}PRIVATE KEY|gh[pousr]_[a-z0-9]{20,}|github_pat_[a-z0-9_]{20,})', text),name

class Page(HTMLParser):
    def __init__(self, is_guide=False):
        super().__init__()
        self.is_guide = is_guide
        self.ids = set()
        self.links = set()

    def handle_starttag(self,tag,attrs):
        a = dict(attrs)
        if "id" in a:
            assert a["id"] not in self.ids
            self.ids.add(a["id"])
        if "src" in a or tag == "link":
            assert not self.is_guide and a.get("src",a.get("href")) in public
        if tag == "a":
            self.links.add(a["href"])
            if not self.is_guide:
                assert a["href"].startswith(("#","https://")) or a["href"] == "j3r/"

lab = Page()
lab.feed((base/"docs/index.html").read_text(encoding="utf-8"))
assert "j3r/" in lab.links
ids = lab.ids
assert {"id","noise","line","crosstalk","ground","layers"} <= ids
js="\n".join((base/"docs"/name).read_text(encoding="utf-8") for name in public if name.endswith(".js"))
assert set(re.findall(r"\$\('([a-zA-Z0-9]+)'\)",js)) <= ids
assert not re.search(r'\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|eval)\b',js)

map_html = (base/"docs/j3r/index.html").read_text(encoding="utf-8")
page = Page(is_guide=True)
page.feed(map_html)
assert {"boardF", "boardB", "tabs", "black", "probe", "export", "unit"} <= page.ids
assert page.links == {"../"} | {Path(name).name for name in guide}
assert map_html.count("<script>") == 1
assert "connect-src 'none'" in map_html
assert not re.search(r'\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|eval)\b', map_html)
print("Verified", len(files), "files,", len(ids), "lab IDs and", len(page.ids), "guide IDs")

"""Check the complete, intentionally small publication set."""
from pathlib import Path
import subprocess
import re
from html.parser import HTMLParser

base = Path(__file__).resolve().parent
public = {"index.html", "style.css", "pulse.svg", "lab.js", "physics.js", ".nojekyll"}
expected = {"README.md", "check.py", "test-models.cjs"} | {"docs/"+name for name in public}
files = set(subprocess.check_output(["git","ls-files","--cached","--others","--exclude-standard"],cwd=base,text=True).splitlines())
assert files == expected, files ^ expected
for name in files:
    path = base / name
    assert path.is_file() and not path.is_symlink()
    assert path.stat().st_size < 64000
    text = path.read_text(encoding="utf-8")
    assert not re.search(r'(?i)(?:[A-Z]:[\\/]+Users[\\/]|/home/[a-z0-9]|BEGIN [A-Z ]{0,10}PRIVATE KEY|gh[pousr]_[a-z0-9]{20,}|github_pat_[a-z0-9_]{20,})', text),name

ids = set()
class Page(HTMLParser):
    def handle_starttag(self,tag,attrs):
        a = dict(attrs)
        if "id" in a:
            assert a["id"] not in ids
            ids.add(a["id"])
        if "src" in a or tag == "link":
            assert a.get("src",a.get("href")) in public
        if tag == "a":
            assert a["href"].startswith(("#","https://"))
Page().feed((base/"docs/index.html").read_text(encoding="utf-8"))
assert {"id","noise","line","crosstalk","ground","layers"} <= ids
js="\n".join((base/"docs"/name).read_text(encoding="utf-8") for name in public if name.endswith(".js"))
assert set(re.findall(r"\$\('([a-zA-Z0-9]+)'\)",js)) <= ids
assert not re.search(r'\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|eval)\b',js)
print("Verified",len(files),"files and",len(ids),"unique page IDs")

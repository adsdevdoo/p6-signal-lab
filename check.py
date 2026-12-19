"""Check the complete, intentionally small publication set."""
from base64 import b64encode
from hashlib import sha256
from pathlib import Path
import json
import subprocess
import re
from html.parser import HTMLParser

base = Path(__file__).resolve().parent
public = {"index.html", "style.css", "pulse.svg", "lab.js", "physics.js", ".nojekyll"}
# Only these reviewed outputs of the J3R guides belong on the public site.
guide = {
    "docs/j3r/index.html": "db6cabc0047615db68c6493d02b1ae9606dd5ea67cbe55587f58655453f5fba0",
    "docs/j3r/J3R-testpoints.pdf": "95d2eaf61697198180d52b407db261ea27dd98aeb6650d8c35f591fa99620a55",
    "docs/j3r/J3R-testpoints-front.png": "58daa5ea5f9d9989fb4bda13292cc583332b43402b32bc9cc99833efd4df14bf",
    "docs/j3r/J3R-testpoints-back.png": "031c0aa2730a6b684d9797c1dfb98b4e32f3587bb1a27e573036fe59e134937f",
    "docs/j3r/assembly/index.html": "43be52d606e0d01e7bdb9641ba2eec035743a9ed8c55f317d2a96e27e1325851",
    "docs/j3r/assembly/J3R-assembly.pdf": "7a8e1bc47587292a3a0947c7faf5b61c743d25844514e3e717a01e26ebf56643",
    "docs/j3r/assembly/J3R-front.png": "7f23aa412a6047a25a0c487cc6598d4fced0aa880d828ecc47529e48dcc3c01d",
    "docs/j3r/assembly/J3R-back.png": "8c294b5a4df645e7302f5bb1fed057935780e0818575985b8906afa185ee4a22",
    "docs/j3r/jumpers/index.html": "879656b3f186d1f1fef650f343f473805bdeb58f14a7273307e8b9c4b0514fd5",
    "docs/j3r/maps/index.html": "46a8bffb40eb1013153f32c8cb11913298165e59e529bae2dfb1121c812838c1",
    "docs/j3r/bom/index.html": "8596ce22c17d7efa5a7167a40d0513a780b5c686839177ac383b6043c0544b10",
}
guide_paths = {"j3r/", "j3r/assembly/", "j3r/jumpers/", "j3r/maps/"}
expected = set(guide) | {"README.md", "check.py", "test-models.cjs", "test-jumpers.cjs"} | {"docs/"+name for name in public}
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
        self.frames = []

    def handle_starttag(self,tag,attrs):
        a = dict(attrs)
        if "id" in a:
            assert a["id"] not in self.ids
            self.ids.add(a["id"])
        if tag == "iframe":
            assert self.is_guide and a.get("title") and "srcdoc" not in a
            self.frames.append(a["src"])
        elif "src" in a or tag == "link":
            assert not self.is_guide and a.get("src",a.get("href")) in public
        if tag == "a":
            self.links.add(a["href"])
            if not self.is_guide:
                assert a["href"].startswith(("#","https://")) or a["href"] in guide_paths

lab = Page()
lab.feed((base/"docs/index.html").read_text(encoding="utf-8"))
assert guide_paths <= lab.links
ids = lab.ids
assert {"id","noise","line","crosstalk","ground","layers"} <= ids
js="\n".join((base/"docs"/name).read_text(encoding="utf-8") for name in public if name.endswith(".js"))
assert set(re.findall(r"\$\('([a-zA-Z0-9]+)'\)",js)) <= ids
assert not re.search(r'\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|eval)\b',js)

def check_guide(directory, required_ids, navigation, frames=()):
    folder = Path("docs") / directory
    html = (base/folder/"index.html").read_text(encoding="utf-8")
    page = Page(is_guide=True)
    page.feed(html)
    assert required_ids <= page.ids
    assets = {Path(name).name for name in guide if Path(name).parent == folder}
    assert tuple(page.frames) == frames
    if frames:
        assert "frame-src 'self'" in html
        assert all((base/folder/src/"index.html").is_file() for src in frames)
        assert page.links == navigation
    else:
        assert page.links == navigation | assets
    assert html.count("<script>") == 1
    script = html.split("<script>")[1].split("</script>")[0]
    digest = b64encode(sha256(script.encode()).digest()).decode()
    assert f"script-src 'sha256-{digest}'" in html
    assert "connect-src 'none'" in html
    assert not re.search(r'\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|eval)\b', html)
    print("Verified", directory, len(page.ids), "unique IDs")

check_guide("j3r", {"boardF", "boardB", "tabs", "black", "probe", "export", "unit"}, {"../", "assembly/", "jumpers/", "maps/#testpoints"})
check_guide("j3r/assembly", {"sF", "sB", "board", "F", "B", "query", "unit", "meter"}, {"../", "../../", "../jumpers/", "../maps/#assembly"})
check_guide("j3r/jumpers", {"cpu", "role", "mode", "jp1", "jp2", "jp3", "locator", "feedback"}, {
    "../", "../../", "../assembly/", "#review", "../maps/#jumpers",
    "https://datasheets.chipdb.org/Intel/x86/Pentium%20Pro/24276903.PDF#page=16",
    "https://datasheets.chipdb.org/Intel/x86/Pentium%20Pro/24276903.PDF#page=103",
    "https://datasheets.chipdb.org/Intel/x86/Pentium%20Pro/24357001.pdf#page=17",
    "https://www.kentie.net/article/deskproupgrade/vrm8.2.pdf#page=9",
    "https://www.synthmind.com/29063401.pdf#page=68",
})
check_guide("j3r/bom", {"query", "matches", "csv", "print", "smd", "tht", "dnp", "pcb"}, {"../../", "../maps/#bom"})

# Reconcile the ranges and both quantity columns against the independent assembly map.
assembly = (base/"docs/j3r/assembly/index.html").read_text(encoding="utf-8")
positions = json.loads(assembly.split("const data=")[1].split(", colors=")[0])
bom = (base/"docs/j3r/bom/index.html").read_text(encoding="utf-8")
seen = set()
for group, expected_count in {"smd": 141, "tht": 4, "dnp": 0, "pcb": 0}.items():
    block = bom.split(f'<tbody id="{group}">')[1].split('</tbody>')[0]
    subtotal = 0
    for kind, row in re.findall(r'<tr data-kind="(\w+)">(.*?)</tr>', block, re.S):
        cells = re.findall(r'<td[^>]*>([^<]*)</td>', row)
        assert len(cells) == 6
        count = 0
        for side, ranges in zip("FB", cells[2:4]):
            if ranges == "—":
                continue
            for span in ranges.split(", "):
                prefix, first, last = re.fullmatch(r"([A-Z_]+)(\d+)(?:–(\d+))?", span).groups()
                for number in range(int(first), int(last or first) + 1):
                    ref = prefix + str(number).zfill(len(first))
                    pos = positions[ref]
                    assert ref not in seen and pos["k"] == kind, ref
                    assert pos["s"] in (side, "*") and pos["fitted"] == (group == "smd"), ref
                    assert group == ("smd" if pos["fitted"] else "tht" if kind in {"SOCKET8","JP"}
                                     else "dnp" if kind == "DNP" else "pcb"), ref
                    seen.add(ref)
                    count += group in {"smd", "tht"}
        assert cells[-2:] == [str(count), str(count*5)], row
        subtotal += count
    assert subtotal == expected_count
    assert re.findall(r'<td class="qty"[^>]*>(\d+)</td>', block)[:2] == [str(subtotal),str(5*subtotal)]
assert seen == positions.keys() and len(seen) == 154
assert "145 деталей" in bom and "725 деталей" in bom
print("Verified", len(seen), "J3R positions, 145 / 725 parts")

check_guide("j3r/maps", {
    "tab-assembly", "tab-jumpers", "tab-testpoints", "tab-bom",
    "panel-assembly", "panel-jumpers", "panel-testpoints", "panel-bom", "board", "standalone",
}, {"../../", "#assembly", "#jumpers", "#testpoints", "#bom", "../bom/", "../assembly/", "../jumpers/", "../"},
    frames=("../assembly/", "../jumpers/", "../", "../bom/"))
print("Verified", len(files), "files and", len(ids), "lab IDs")

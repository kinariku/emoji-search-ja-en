"""Generate portable UTF-8 emoji data from pinned Unicode/CLDR files."""
import gzip
import hashlib
import json
import pathlib
import re
import urllib.request
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parents[1]
RAW = ROOT / "raw"
ROOT.joinpath("src").mkdir(exist_ok=True)
RAW.mkdir(exist_ok=True)
CLDR = "https://raw.githubusercontent.com/unicode-org/cldr/release-48-2"
URLS = {"LICENSE": f"{CLDR}/LICENSE",
        "emoji-test.txt": "https://www.unicode.org/Public/17.0.0/emoji/emoji-test.txt",
        **{f"{folder}-{lang}.xml": f"{CLDR}/common/{folder}/{lang}.xml"
           for folder in ["annotations", "annotationsDerived"] for lang in ["en", "ja"]}}
def read(name):
    path = RAW / name
    if not path.exists():
        with urllib.request.urlopen(URLS[name], timeout=30) as response:
            path.write_bytes(response.read())
    raw = path.read_bytes()
    expected = json.loads((ROOT / "sources.sha256.json").read_text())[name]
    if hashlib.sha256(raw).hexdigest() != expected:
        raise ValueError(f"Source hash mismatch: {name}")
    return raw
def bare(s):
    return s.replace("\ufe0f", "")
def annotations(lang):
    tags, names = {}, {}
    for folder in ["annotationsDerived", "annotations"]:
        for e in ET.fromstring(read(f"{folder}-{lang}.xml")).iter("annotation"):
            key, val = bare(e.attrib["cp"]), (e.text or "").strip()
            if val in ("", "↑↑↑", "∅∅∅"): continue
            if e.get("type") == "tts": names[key] = val
            else: tags[key] = val.split(" | ")
    return tags, names
ja, jn = annotations("ja")
en, en_n = annotations("en")
group, rows = "", []
for line in read("emoji-test.txt").decode().splitlines():
    if line.startswith("# group: "): group = line[9:]
    if group in ("Flags", "Component"): continue
    m = re.match(r"^([0-9A-F ]+)\s*;\s*fully-qualified\s*#\s*(\S+) E[\d.]+ (.+)", line)
    if not m or any(0x1F3FB <= int(code, 16) <= 0x1F3FF for code in m[1].split()): continue
    emoji, k = m[2], bare(m[2])
    rows.append([emoji, jn.get(k, ""), en_n.get(k, m[3]), ja.get(k, []), en.get(k, [])])
assert 1600 <= len(rows) <= 1900, len(rows)
assert len({bare(r[0]) for r in rows}) == len(rows)
data = ROOT / "src" / "data.js"
data.write_text("// Generated. Unicode-derived data: see UNICODE-LICENSE.txt.\nexport default " + json.dumps(rows, ensure_ascii=False, separators=(",", ":")) + ";\n")
(ROOT / "UNICODE-LICENSE.txt").write_bytes(read("LICENSE"))
print(f"{len(rows)} glyphs; {data.stat().st_size:,} bytes raw; {len(gzip.compress(data.read_bytes())):,} bytes gzip")

(ROOT / "src" / "aliases.js").write_text("// Generated from aliases.json.\nexport default " +
    json.dumps(json.loads((ROOT / "aliases.json").read_text()), ensure_ascii=False, separators=(",", ":")) + ";\n")

# Same source records for the dependency-free Kotlin renderer.
(ROOT / "kotlin").mkdir(exist_ok=True)
extra = {bare(row[0]): row[1:3] for row in json.loads((ROOT / "aliases.json").read_text())}
with (ROOT / "kotlin" / "emoji-index.tsv").open("w") as out:
    for glyph, j, e, jt, et in rows:
        aj, ae = extra.get(bare(glyph), ([], []))
        fields = [glyph, j, e, "\x1f".join(jt), "\x1f".join(et), "\x1f".join(aj), "\x1f".join(ae)]
        assert not any("\t" in f or "\n" in f for f in fields)
        out.write("\t".join(fields) + "\n")

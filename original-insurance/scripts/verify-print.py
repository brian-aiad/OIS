"""Check Chromium output from qa-print.mjs with Python 3 and pypdf."""
import re
import sys
import json
from collections import Counter
from pathlib import Path

from pypdf import PdfReader


def clean(text):
    # The embedded font sometimes extracts spaces inside words and ligatures.
    return re.sub(r"\s+", "", text).replace("ﬁ", "fi").replace("ﬂ", "fl")


directory = Path(sys.argv[1] if len(sys.argv) > 1 else "../output/print")
counts = Counter()
errors = []
for row in json.loads((directory / "manifest.json").read_text(encoding="utf8")):
    name = row["name"]
    pages = [clean(p.extract_text()) for p in PdfReader(directory / (name + ".pdf")).pages]
    kind = "guide" if row["guide"] else "article"
    counts[kind, name.rsplit("-", 1)[1], len(pages)] += 1
    missing = [
        block[:60] for block in row["blocks"] + ["(310) 538-8666"]
        if not any(clean(block) in page for page in pages)
    ]
    controls = ("Skiptocontent", "Iralcontenido", "Saltaralcontenido")
    if (missing or len(pages) != (1 if row["guide"] else 2)
            or any(len(page) < 160 for page in pages)
            or any(token in page for token in controls for page in pages)):
        errors.append((name, list(map(len, pages)), missing))

print(counts)
if errors or counts["guide", "Letter", 1] != 90 or counts["article", "Letter", 2] != 24:
    raise SystemExit(f"Unexpected print output: {errors}")

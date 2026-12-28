#!/usr/bin/env python3
"""Builds index.html, one self-contained file, from template.html + content.py + assets/.

Run:  python3 build.py
Then replace public/portfolio/index.html in the Lovable project with index.html.
"""
import base64, html, pathlib
from content import CASES, SYSTEMS, WORKFLOWS, FAQ

ROOT = pathlib.Path(__file__).parent
MIME = {".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp"}
TOOL_NAMES = {"x": "X", "youtube": "YouTube", "linkedin": "LinkedIn", "calendar": "Google Calendar"}
e = html.escape


def uri(path):
    data = base64.b64encode(path.read_bytes()).decode()
    return f"data:{MIME[path.suffix]};base64,{data}"


def tools(keys):
    return "".join(
        f'<span class="tool t-{k}" role="img" aria-label="{TOOL_NAMES.get(k, k.title())}" title="{TOOL_NAMES.get(k, k.title())}"></span>'
        for k in keys)


def case(c):
    quote = ""
    if c.get("quote"):
        quote = f'<blockquote>{e(c["quote"])}<cite>{e(c["quote_by"])}</cite></blockquote>'
    metric = (f'<s>{e(c["before"])}</s><strong>{e(c["after"])}</strong>' if c.get("before")
              else f'<strong>{e(c["after"])}</strong>')
    wins = "".join(f"<li>{e(w)}</li>" for w in c["results"])
    return f'''<article class="case">
  <div class="case-copy">
    <p class="who">{e(c["client"])}</p>
    <h3 class="metric">{metric}<span>{e(c["unit"])}</span></h3>
    <dl><div><dt>The problem</dt><dd>{e(c["problem"])}</dd></div><div><dt>What we built</dt><dd>{e(c["built"])}</dd></div></dl>
    <ul class="wins">{wins}</ul>
    {quote}
    <div class="tools">{tools(c["tools"])}</div>
  </div>
  <div class="win" data-play>{c["screen"]}</div>
</article>'''


def system(i, s):
    steps = "".join(f"<li>{e(x)}</li>" for x in s["steps"])
    return f'''<article class="sys"><span class="tile">{i}</span><div><h3>{e(s["name"])}</h3><p>{e(s["text"])}</p></div>
  <ol>{steps}</ol><p class="for"><b>Built for</b> {e(s["for"])}</p></article>'''


def workflow(w):
    steps = "".join(f"<li><b>{e(t)}</b>{e(d)}</li>" for t, d in w["steps"])
    return f'''<details class="wf" data-dept="{w["dept"]}"><summary>
  <span class="wf-name">{e(w["name"])}<small>{e(w["dept"])}</small></span>
  <span class="tools">{tools(w["tools"])}</span>
  <span class="ba"><s>{e(w["before"])}</s><b>{e(w["after"])}</b></span><i class="plus" aria-hidden="true"></i></summary>
  <ol class="wf-steps">{steps}</ol></details>'''


out = (ROOT / "template.html").read_text()
icon_css = "".join(f".t-{p.stem}{{background-image:url({uri(p)})}}" for p in sorted((ROOT / "assets/icons").glob("*.svg")))
depts = ["Marketing", "Sales", "Operations"]
filters = f'<button aria-pressed="true" data-f="all">All <i>{len(WORKFLOWS)}</i></button>' + "".join(
    f'<button aria-pressed="false" data-f="{d}">{d} <i>{sum(w["dept"] == d for w in WORKFLOWS)}</i></button>' for d in depts)
for key, value in {
    "ICON_CSS": icon_css,
    "LOGO": uri(ROOT / "assets/logo.png"),
    "BG": uri(ROOT / "assets/site-bg.webp"),
    "PHOTO": uri(ROOT / "assets/umaima.webp"),
    "CASES": "\n".join(map(case, CASES)),
    "SYSTEMS": "\n".join(system(i, s) for i, s in enumerate(SYSTEMS, 1)),
    "FILTERS": filters,
    "WORKFLOWS": "\n".join(map(workflow, WORKFLOWS)),
    "FAQ": "\n".join(f"<details><summary>{e(q)}<i class='plus' aria-hidden='true'></i></summary><p>{e(a)}</p></details>" for q, a in FAQ),
}.items():
    out = out.replace("{{" + key + "}}", value)
assert "{{" not in out, "unfilled placeholder"
assert "\u2014" not in out, "em dash in page"
(ROOT / "index.html").write_text(out)
print(f"index.html {len(out) // 1024} KB")

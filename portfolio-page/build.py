#!/usr/bin/env python3
"""Builds index.html, one self-contained file, from template.html + content.py + assets/.

Run:  python3 build.py
Then replace public/portfolio/index.html in the Lovable project with index.html.
"""
import base64, html, pathlib
from content import FLAGSHIPS, SYSTEMS, STACK, PROCESS

ROOT = pathlib.Path(__file__).parent
MIME = {".svg": "image/svg+xml", ".png": "image/png"}
NAMES = {"linkedin": "LinkedIn", "calendar": "Google Calendar", "ghl": "GoHighLevel", "clickup": "ClickUp", "n8n": "n8n"}
ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10v10M7 17 17 7"/></svg>'
e = html.escape


def uri(path):
    return f"data:{MIME[path.suffix]};base64,{base64.b64encode(path.read_bytes()).decode()}"


def tools(keys):
    return '<ul class="tools">' + "".join(
        f'<li><span class="tool t-{k}"></span>{NAMES.get(k, k.title())}</li>' for k in keys) + "</ul>"


def quote(c):
    return f'<blockquote>{e(c["quote"])}<cite>{e(c["quote_by"])}</cite></blockquote>' if c.get("quote") else ""


def link(c):
    return f'<a class="live" href="{c["link"]}" target="_blank" rel="noopener">View it live {ARROW}</a>' if c["link"] else ""


def flagship(c):
    facts = "".join(f"<div><dt>{e(l)}</dt><dd>{e(n)}</dd></div>" for n, l in c["facts"])
    return f'''<article class="flag"><div class="flag-head"><div><p class="kind">{e(c["kind"])}<span>{e(c["status"])}</span></p>
<h3>{e(c["name"])}</h3></div><div><p>{e(c["text"])}</p>{link(c)}</div></div>
<figure>{c["diagram"]}<figcaption>{e(c["caption"])}</figcaption></figure>
<div class="flag-foot"><dl>{facts}</dl>{tools(c["tools"])}</div>{quote(c)}</article>'''


def system(c):
    steps = "".join(f"<li><b>{e(t)}</b><span>{e(d)}</span></li>" for t, d in c["steps"])
    return f'''<article class="card"><p class="kind">{e(c["kind"])}</p><h3>{e(c["name"])}</h3><p>{e(c["text"])}</p>
<ol>{steps}</ol>{quote(c)}<div class="card-foot">{tools(c["tools"])}{link(c)}</div></article>'''


out = (ROOT / "template.html").read_text()
for key, value in {
    "ICON_CSS": "".join(f".t-{p.stem}{{background-image:url({uri(p)})}}" for p in sorted((ROOT / "assets/icons").iterdir())),
    "LOGO": uri(ROOT / "assets/logo.png"),
    "ARROW": ARROW,
    "FLAGSHIPS": "\n".join(map(flagship, FLAGSHIPS)),
    "SYSTEMS": "\n".join(map(system, SYSTEMS)),
    "STACK": "".join(f"<div><dt>{e(a)}</dt><dd>{e(b)}</dd></div>" for a, b in STACK),
    "PROCESS": "".join(f"<li><h3>{e(a)}</h3><p>{e(b)}</p></li>" for a, b in PROCESS),
}.items():
    out = out.replace("{{" + key + "}}", value)
assert "{{" not in out, "unfilled placeholder"
assert "\u2014" not in out, "em dash in page"
(ROOT / "index.html").write_text(out)
print(f"index.html {len(out) // 1024} KB")

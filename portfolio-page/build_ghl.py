#!/usr/bin/env python3
"""Splits index.html into standalone GoHighLevel Custom Code blocks in ghl/.

Run build.py first, then:  python3 build_ghl.py
Every block carries its own CSS, scoped under .asf so GHL styles and these never clash.
ghl/copy-sections.html has a copy button for each block.
"""
import html, json, pathlib, re

ROOT = pathlib.Path(__file__).parent
OUT = ROOT / "ghl"
page = (ROOT / "index.html").read_text()
css = re.sub(r"/\*.*?\*/", "", re.search(r"<style>(.*?)</style>", page, re.S)[1], flags=re.S)
S = ".asf.asf"


def split_rules(text):
    """Yield (selector, body) for each top-level rule."""
    depth = start = 0
    for i, ch in enumerate(text):
        if ch == "{":
            if depth == 0:
                sel, body_at = text[start:i].strip(), i + 1
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                yield sel, text[body_at:i].strip()
                start = i + 1


def scope(text, used):
    out = []
    for sel, body in split_rules(text):
        if sel.startswith("@media"):
            inner = scope(body, used)
            if inner:
                out.append(f"{sel}{{{inner}}}")
            continue
        if sel == "html" or (sel.startswith(".t-") and sel[3:] not in used):
            continue
        if sel.startswith(".t-"):  # outrank .tool in later blocks, which resets the background
            sel = ".tool" + sel
        if sel in (":root", "body"):
            out.append(f"{S}{{{body}}}")
            continue
        out.append(",".join(f"{S} {p.strip()}" for p in sel.split(",")) + f"{{{body}}}")
    return "\n".join(out)


# GHL wraps blocks in padded, width-limited columns and styles bare tags; undo both.
# These come before the page CSS so any page rule still wins.
RESET = f"""body{{overflow-x:clip}}
{S}{{width:100vw;max-width:none;margin:0 0 0 calc(50% - 50vw);text-align:left}}
{S} p,{S} li,{S} b,{S} span,{S} dt,{S} dd,{S} a{{color:inherit;text-decoration:none}}
{S} h1,{S} h2,{S} h3,{S} h4{{color:var(--fg);text-transform:none;font-family:inherit}}"""
FONTS = re.search(r'<link href="https://fonts\.googleapis[^>]+>', page)[0]


def hero_map():
    """The page draws the hero diagram with a script; blocks ship it ready drawn."""
    left = [("CRM", "New lead"), ("Inbox", "Client email"), ("Calls", "Transcript"), ("Calendar", "Next meeting")]
    right = [("Sales agent", "Proposal drafted"), ("Content agent", "Week planned"),
             ("Delivery agent", "Project built"), ("Reporting agent", "Brief sent")]
    wires = nodes = ""
    for r, side in enumerate((left, right)):
        for i, (title, sub) in enumerate(side):
            y, x, hy = 20 + i * 106, 480 * r, 172 + i * 32
            cy = y + 41
            d = f"M408 {hy}C450 {hy} 440 {cy} 480 {cy}" if r else f"M160 {cy}C200 {cy} 190 {hy} 232 {hy}"
            wires += (f'<path class="wire" d="{d}"/><circle class="dot" r="3.5"><animateMotion dur="2.8s" '
                      f'begin="{1.4 * r + i * .45:.2f}s" repeatCount="indefinite" path="{d}"/></circle>')
            nodes += (f'<rect class="box" x="{x}" y="{y}" width="160" height="82" rx="18"/><text x="{x + 20}" y="{y + 37}">{title}</text>'
                      f'<text class="sub" x="{x + 20}" y="{y + 57}">{sub}</text>')
    return wires, nodes


wires, nodes = hero_map()
top = re.search(r'<div class="top">.*?(?=<main>)', page, re.S)[0]
top = top.replace('<g id="wires"></g>', f"<g>{wires}</g>").replace('<g id="nodes"></g>', f"<g>{nodes}</g>")
top = top.replace("<header>", "<!-- MENU: delete from here if your GHL page already has a menu -->\n<header>").replace("</header>", "</header>\n<!-- MENU ends -->")
sections = re.findall(r"<section.*?</section>", page, re.S)
flags = re.findall(r'<article class="flag">.*?</article>', sections[0], re.S)
head = re.search(r'<div class="head">.*?</div>', sections[0], re.S)[0]
footer = re.search(r"<footer>.*?</footer>", page, re.S)[0]
assert len(sections) == 4 and len(flags) == 3


def paper(inner, pad, attrs=""):
    return f'<section class="paper"{attrs} style="{pad}"><div class="wrap">{inner}</div></section>'


hero = top
content_os = paper(head + flags[0], "padding-bottom:18px", ' id="work"')
crm = paper(flags[1], "padding-block:18px")
clip_it = paper(flags[2], "padding-top:18px")
BLOCKS = [
    ("1-hero-and-content-os", "Menu, hero and Content OS", hero + "\n" + content_os),
    ("2-crm-and-clip-it", "CRM Intelligence Layer and Clip It", crm + "\n" + clip_it),
    ("3-more-systems-and-process", "More systems, stack and process", sections[1] + "\n" + sections[2]),
    ("4-book-a-call", "Book a call and footer", sections[3] + "\n" + footer),
]

OUT.mkdir(exist_ok=True)
built = []
for slug, title, body in BLOCKS:
    used = set(re.findall(r"\bt-(\w+)", body))
    code = f"<!-- AI Savvy Founders portfolio: {title} -->\n{FONTS}\n<style>\n{RESET}\n{scope(css, used)}\n</style>\n<div class=\"asf\">\n{body}\n</div>\n"
    (OUT / f"{slug}.html").write_text(code)
    built.append((title, code))
    print(f"{slug}.html {len(code) // 1024} KB")

rows = "".join(f'<li><span>{i}</span><b>{html.escape(t)}</b><button data-i="{i - 1}">Copy code</button></li>' for i, (t, _) in enumerate(built, 1))
data = json.dumps([c for _, c in built]).replace("</", "<\\/").replace("<!--", "<\\u0021--")
(OUT / "copy-sections.html").write_text(f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Portfolio sections for GoHighLevel</title>
<style>body{{margin:0;background:#fff9f1;color:#271512;font:16px/1.6 Manrope,system-ui,sans-serif}}main{{max-width:680px;margin:auto;padding:56px 20px}}h1{{font:300 38px/1.1 Literata,Georgia,serif;margin:0 0 12px}}p{{color:#6d5851;margin:0 0 28px}}ul{{list-style:none;margin:0;padding:0}}li{{display:flex;align-items:center;gap:16px;padding:16px 0;border-top:1px solid #e8dbd1}}span{{color:#7a1f2b;font-weight:600;width:16px}}b{{flex:1;font-weight:600}}button{{font:500 15px Manrope,system-ui,sans-serif;background:#7a1f2b;color:#fff9f1;border:0;border-radius:99px;padding:12px 20px;cursor:pointer;min-width:118px}}button.ok{{background:#3a211d}}</style></head>
<body><main><h1>Portfolio sections for GoHighLevel</h1><p>Copy each one into its own Custom Code element, in this order.</p><ul>{rows}</ul></main>
<script>const C={data};document.querySelectorAll('button').forEach(b=>b.onclick=async()=>{{const t=C[b.dataset.i];let ok=true;try{{await navigator.clipboard.writeText(t)}}catch(e){{const a=document.createElement('textarea');a.value=t;document.body.append(a);a.select();ok=document.execCommand('copy');a.remove()}}b.textContent=ok?'Copied':'Copy failed';b.classList.toggle('ok',ok);setTimeout(()=>{{b.textContent='Copy code';b.classList.remove('ok')}},2500)}})</script></body></html>''')

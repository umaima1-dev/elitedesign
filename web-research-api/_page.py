"""Safe page fetching + parsing helpers (underscore name: not a Vercel route)."""
import ipaddress
import re
import socket
from typing import Optional
from urllib.parse import urljoin, urlparse
from urllib.robotparser import RobotFileParser

import httpx
from bs4 import BeautifulSoup

UA = "WebResearchTrial/0.1"
MAX_BYTES = 2_000_000
MAX_REDIRECTS = 3
SOCIAL = ("linkedin.com", "facebook.com", "instagram.com", "twitter.com", "x.com", "youtube.com")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
# Only mailbox names that belong to a company, never a person.
SHARED_BOX = {"info", "sales", "contact", "hello", "enquiries", "inquiries", "support", "office", "admin", "marketing", "hr", "careers"}


class FetchError(Exception):
    def __init__(self, status: int, code: str, detail: str = ""):
        self.status, self.code, self.detail = status, code, detail


def check_url(url: str) -> str:
    """Reject anything that is not a public http(s) URL (SSRF guard)."""
    p = urlparse(url)
    if p.scheme not in ("http", "https") or not p.hostname:
        raise FetchError(400, "bad_url", "only http(s) URLs")
    if p.port not in (None, 80, 443):
        raise FetchError(400, "bad_port", "only ports 80/443")
    host = p.hostname
    try:
        infos = socket.getaddrinfo(host, None)
    except socket.gaierror:
        raise FetchError(502, "dns_failed", host)
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if not ip.is_global:
            raise FetchError(400, "private_address", "blocked non-public address")
    return url


def _get(client: httpx.Client, url: str, max_bytes: int):
    """GET with manual redirects so every hop is re-checked."""
    for _ in range(MAX_REDIRECTS + 1):
        check_url(url)
        with client.stream("GET", url, follow_redirects=False) as r:
            if r.status_code in (301, 302, 303, 307, 308) and r.headers.get("location"):
                url = urljoin(url, r.headers["location"])
                continue
            ctype = r.headers.get("content-type", "").lower()
            body = b""
            for chunk in r.iter_bytes():
                body += chunk
                if len(body) > max_bytes:
                    break
            return url, r.status_code, ctype, body[:max_bytes], r.encoding
    raise FetchError(502, "too_many_redirects")


def robots_allows(client: httpx.Client, url: str) -> bool:
    p = urlparse(url)
    robots_url = f"{p.scheme}://{p.netloc}/robots.txt"
    try:
        _, status, _, body, _ = _get(client, robots_url, 300_000)
    except FetchError:
        return True  # unreachable robots.txt: the page fetch will report its own error
    if status >= 500:
        return False  # server trouble on robots.txt: be polite, do not fetch
    if status >= 400:
        return True  # no robots.txt
    rp = RobotFileParser()
    rp.parse(body.decode("utf-8", "replace").splitlines())
    return rp.can_fetch(UA, url)


def fetch_html(url: str, timeout: float = 8.0):
    with httpx.Client(headers={"User-Agent": UA, "Accept": "text/html,application/xhtml+xml"}, timeout=timeout) as c:
        check_url(url)
        if not robots_allows(c, url):
            raise FetchError(403, "robots_disallowed", "robots.txt forbids this page")
        final, status, ctype, body, enc = _get(c, url, MAX_BYTES)
    if status in (401, 403, 429) or status >= 500:
        raise FetchError(502, "blocked_or_error", f"site answered {status}")
    if status >= 400:
        raise FetchError(404, "not_found", f"site answered {status}")
    if "html" not in ctype and "xml" not in ctype:
        raise FetchError(415, "not_html", ctype or "unknown content type")
    return final, status, body.decode(enc or "utf-8", "replace")


def parse_page(html: str, url: str, find: Optional[list] = None, max_chars: int = 8000, max_links: int = 50):
    soup = BeautifulSoup(html, "html.parser")
    title = (soup.title.string or "").strip() if soup.title and soup.title.string else None
    desc = None
    m = soup.find("meta", attrs={"name": "description"}) or soup.find("meta", attrs={"property": "og:description"})
    if m and m.get("content"):
        desc = m["content"].strip()
    lang = soup.html.get("lang") if soup.html else None

    links_raw = []
    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        if href.startswith(("#", "javascript:")):
            continue
        links_raw.append((urljoin(url, href), " ".join(a.get_text(" ").split())[:100]))

    emails, socials = set(), set()
    for href, _ in links_raw:
        if href.startswith("mailto:"):
            emails.add(href[7:].split("?")[0].lower())
        elif any(s in (urlparse(href).hostname or "") for s in SOCIAL):
            socials.add(href)
    if soup.head:
        soup.head.decompose()
    for t in soup(["script", "style", "noscript", "template", "svg"]):
        t.decompose()
    for t in soup.find_all(["nav", "footer", "header", "aside"]):
        t.extract()  # drop boilerplate from body text; links were already read above
    headings = [h.get_text(" ", strip=True) for h in soup.find_all(["h1", "h2", "h3"])][:25]
    text = re.sub(r"\s+", " ", soup.get_text(" ", strip=True))
    for e in EMAIL_RE.findall(text):
        emails.add(e.lower())
    shared = sorted(e for e in emails if e.split("@")[0] in SHARED_BOX)

    host = urlparse(url).hostname or ""
    seen, links = set(), []
    for href, label in links_raw:
        if href in seen or not href.startswith("http"):
            continue
        seen.add(href)
        links.append({"url": href, "text": label, "internal": (urlparse(href).hostname or "") == host})
        if len(links) >= max_links:
            break

    out = {
        "url": url, "title": title, "description": desc, "lang": lang,
        "headings": headings,
        "text": text[:max_chars], "text_truncated": len(text) > max_chars, "text_chars": len(text),
        "links": links,
        "socials": sorted(socials)[:15],
        "shared_emails": shared,
    }
    if find:
        hits = []
        for term in find:
            for mt in re.finditer(re.escape(term), text, re.I):
                s, e = max(0, mt.start() - 160), min(len(text), mt.end() + 160)
                hits.append({"term": term, "extract": text[s:e]})
                if len(hits) >= 20:
                    break
        out["matches"] = hits
    return out

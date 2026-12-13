"""Small web-research API for a Vercel trial.

Endpoints (all but /health need header  X-API-Key: <API_KEY env var>):
  GET /health
  GET /search?q=...&max=10&backend=auto   -> ddgs (metasearch library)
  GET /gdelt?q=...&timespan=7d&max=25     -> GDELT DOC 2.0 news search
  GET /fetch?url=...&find=ADNOC&find=EPC  -> read + parse one web page

Errors are honest: a blocked or rate-limited engine is NOT returned as an
empty 200, so the caller can fall back to manual input.
"""
import hmac
import os

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException, Query

from _page import FetchError, fetch_html, parse_page

app = FastAPI(title="web-research-api", version="0.1.0")


class StripPrefix:
    """If the host forwards /api/index/health, serve it as /health."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http":
            path = scope["path"]
            for pre in ("/api/index", "/api"):
                if path == pre or path.startswith(pre + "/"):
                    scope = dict(scope)
                    scope["path"] = path[len(pre):] or "/"
                    if "raw_path" in scope:
                        scope["raw_path"] = scope["path"].encode()
                    break
        await self.app(scope, receive, send)


app.add_middleware(StripPrefix)

GDELT_URL = "https://api.gdeltproject.org/api/v2/doc/doc"
UA = "WebResearchTrial/0.1 (+contact: set-your-own)"


def require_key(x_api_key: str = Header(default="")) -> None:
    expected = os.environ.get("API_KEY", "")
    # Fail closed: no key configured means nobody gets in.
    if not expected or not hmac.compare_digest(x_api_key, expected):
        raise HTTPException(401, {"error": "unauthorized"})


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/search", dependencies=[Depends(require_key)])
def search(
    q: str = Query(min_length=2, max_length=300),
    max: int = Query(10, ge=1, le=30),
    backend: str = Query("auto", pattern="^[a-z,]{2,60}$"),
):
    try:
        from ddgs import DDGS
        from ddgs.exceptions import DDGSException, RatelimitException, TimeoutException
    except ImportError as e:  # pragma: no cover
        raise HTTPException(500, {"error": "ddgs_not_installed", "detail": str(e)})

    try:
        rows = DDGS(timeout=8).text(q, max_results=max, backend=backend)
    except RatelimitException:
        raise HTTPException(429, {"error": "rate_limited", "engine": backend})
    except TimeoutException:
        raise HTTPException(504, {"error": "timeout", "engine": backend})
    except DDGSException as e:
        # ddgs reports "blocked" and "no hits" with the same message.
        raise HTTPException(502, {"error": "blocked_or_empty", "detail": str(e)[:200]})

    results = [
        {"url": r.get("href"), "title": r.get("title"), "snippet": r.get("body")}
        for r in rows
        if r.get("href")
    ]
    return {"query": q, "source": "ddgs", "count": len(results), "results": results}


@app.get("/gdelt", dependencies=[Depends(require_key)])
def gdelt(
    q: str = Query(min_length=2, max_length=300),
    timespan: str = Query("7d", pattern=r"^\d{1,3}(min|h|d|w|m)$"),
    max: int = Query(25, ge=1, le=250),
):
    params = {
        "query": q,
        "mode": "artlist",
        "format": "json",
        "maxrecords": max,
        "timespan": timespan,
        "sort": "datedesc",
    }
    try:
        r = httpx.get(GDELT_URL, params=params, headers={"User-Agent": UA}, timeout=9)
    except httpx.TimeoutException:
        raise HTTPException(504, {"error": "timeout", "engine": "gdelt"})
    except httpx.HTTPError as e:
        raise HTTPException(502, {"error": "network", "detail": str(e)[:200]})

    if r.status_code == 429:
        # GDELT allows ~1 request per 5 s; caller should back off.
        raise HTTPException(429, {"error": "rate_limited", "engine": "gdelt"})
    if r.status_code != 200:
        raise HTTPException(502, {"error": "upstream_status", "status": r.status_code})
    try:
        data = r.json()
    except ValueError:
        # GDELT answers plain text for bad queries (e.g. "query too short").
        raise HTTPException(400, {"error": "bad_query", "detail": r.text[:200]})

    arts = [
        {
            "url": a.get("url"),
            "title": a.get("title"),
            "domain": a.get("domain"),
            "language": a.get("language"),
            "seen": a.get("seendate"),
        }
        for a in data.get("articles", [])
    ]
    return {
        "query": q,
        "source": "gdelt",
        "attribution": "GDELT Project, https://gdeltproject.org/",
        "count": len(arts),
        "results": arts,
    }


@app.get("/fetch", dependencies=[Depends(require_key)])
def fetch(
    url: str = Query(min_length=8, max_length=2000),
    find: list[str] = Query(default=[], max_length=5),
    max_chars: int = Query(8000, ge=500, le=30000),
):
    """Read one public page: title, headings, text, links, socials, shared mailboxes.

    `find` returns +-160 character extracts around each term (evidence snippets).
    Respects robots.txt, blocks private addresses, never works around blocks.
    """
    try:
        final, status, html = fetch_html(url)
    except FetchError as e:
        raise HTTPException(e.status, {"error": e.code, "detail": e.detail})
    except httpx.TimeoutException:
        raise HTTPException(504, {"error": "timeout"})
    except httpx.HTTPError as e:
        raise HTTPException(502, {"error": "network", "detail": str(e)[:200]})
    data = parse_page(html, final, find=[f for f in find if f.strip()], max_chars=max_chars)
    data["status"] = status
    return data

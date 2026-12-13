# web-research-api (trial)

FastAPI on Vercel serverless. Two research sources behind one key-protected API.

## Deploy
```bash
npm i -g vercel
cd web-research-api
vercel            # first deploy, accept defaults
vercel env add API_KEY production   # paste a long random string
vercel --prod
```

## Use
```bash
curl -H "X-API-Key: $KEY" "https://<your-app>.vercel.app/search?q=%22ADNOC%22+supplier+contract&max=10"
curl -H "X-API-Key: $KEY" "https://<your-app>.vercel.app/gdelt?q=%22ADNOC%22+awarded&timespan=1m"
curl -H "X-API-Key: $KEY" "https://<your-app>.vercel.app/fetch?url=https://example.com/clients&find=ADNOC"
```

`/fetch` reads one public page: title, description, headings, text (capped by `max_chars`), links,
social links, shared mailboxes (info@, sales@ ... never personal), and with `find=` it returns
160-character extracts around each term, ready to use as evidence. It respects robots.txt, blocks
private/internal addresses, follows at most 3 redirects, reads at most 2 MB, and handles HTML only
(no PDFs, no JavaScript-rendered pages).

## Status codes
200 results · 401 bad key · 429 rate limited · 502 blocked or empty (ddgs cannot tell) · 504 timeout.
Treat 429/502/504 as "fall back to manual input", never as "no results".

## Caveats
- `ddgs` impersonates a browser; this conflicts with a "never disguise the client" rule. Trial only.
- Vercel IPs are shared cloud IPs, so DuckDuckGo may challenge them often.
- Vercel Hobby is non-commercial use.
- GDELT: about 1 request per 5 s, cite the GDELT Project.

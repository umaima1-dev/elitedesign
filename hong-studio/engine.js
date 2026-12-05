/* Slide renderer: draws one 1080x1350 carousel slide on a canvas. Four looks from Hong's brand kit and posted feed. */
(() => {
  "use strict";
  const W = 1080, H = 1350;
  const C = { oxblood: "#5B0612", linen: "#F6F3ED", ink: "#141010", charcoal: "#4A4444", blush: "#F4B6C2" };
  const HEAD = "'Instrument Serif','Cormorant Garamond',Georgia,serif";
  const BODY = "'Lato','Helvetica Neue',Arial,sans-serif";
  const LABEL = "'Jost','Helvetica Neue',Arial,sans-serif";

  const LOOKS = [
    {"id": "joa", "name": "Joa studio", "sub": "Black and beige, condensed capitals, white cards", "group": "design", "recipe": "Dark and beige alternating slides. Cover: a two-part headline (the setup, then the payoff as the *accent word*), a short bracketed subline in body. Then one or two point slides with a photo, then numbered topic slides, then a close."},
    {"id": "maxxing", "name": "Maxxing", "sub": "Cream, tight serif, oxblood italics, tilted photos", "group": "design", "recipe": "Warm cream slides. Cover: a headline with one *accent phrase*, a short italic subline in body. Then point slides, then numbered topic slides, each with a short question as the label, a one to four word heading and a text block, then a close."},
    {"id": "editorial2", "name": "Editorial sand", "sub": "Sand pages, heavy serif, full-photo cover", "group": "design", "recipe": "Sand slides with a full-photo cover and close. Cover: a headline with a *accent phrase* and a short italic subline. Point slides, then topic slides with a small label, a one to four word heading and a text block, then a close."},
    {"id": "workflow", "name": "Workflow club", "sub": "Photo cover, beige and maroon, heavy sans", "group": "design", "recipe": "Photo cover, then beige and maroon slides. Cover: a punchy headline, the payoff as the *accent phrase*. Point slides, then topic slides with a small label, a one to four word heading and a bold lead sentence with a few short lines, then a close."},
    {"id": "collage", "name": "Founders collage", "sub": "Deep maroon, white serif, framed photo collage", "group": "design", "recipe": "Deep maroon slides with photo collages. Cover: a centred headline with an *accent phrase*. Point slides, then topic slides with a small label, a one to four word heading and a few short lines, then a close."},
    {"id": "notes", "name": "iPhone notes", "sub": "A Notes card over a blurred photo, yellow highlight", "group": "design", "recipe": "Each slide is a note card over a blurred photo. Cover: one headline with a *highlighted phrase*. Point slides, then numbered topic slides, each with a label, a short heading and a few lines, then a close."},
    {"id": "editorial", "name": "Editorial caption", "sub": "Bright photo, text beside a thin rule", "group": "design", "recipe": "One idea per slide with a short headline and one or two lines. Cover, then point slides, then a close."},
    {"id": "note", "name": "Sticky note", "sub": "Cream note card taped over the photo", "group": "design", "recipe": "One idea per slide, written like a note to her reader. Cover, then point slides, then a close."},
    {"id": "poster", "name": "Poster", "sub": "Giant capitals on a maroon-washed photo", "group": "design", "recipe": "Very short capitals headlines, a few words per slide, with a line of body underneath. Cover, then point slides, then a close."},
    {"id": "feed", "name": "Her feed", "sub": "Dark photo, white serif, blush accents (how she posts now)", "group": "text"},
    {"id": "quote", "name": "Big quote", "sub": "One centred italic line over the photo", "group": "text"},
    {"id": "bar", "name": "Caption bar", "sub": "Photo on top, cream bar with the words below", "group": "text"},
    {"id": "polaroid", "name": "Polaroid", "sub": "Photo in a white frame with a caption underneath", "group": "text"},
    {"id": "magazine", "name": "Magazine cover", "sub": "Handle as the masthead, headline bottom-left", "group": "text"},
    {"id": "bignum", "name": "Big number", "sub": "A huge italic numeral beside the headline", "group": "text"},
    {"id": "highlighter", "name": "Highlighter", "sub": "Each headline line on a cream strip", "group": "text"},
    {"id": "minimal", "name": "Minimal", "sub": "Clean photo, small text in the corner", "group": "text"},
    {"id": "studio", "name": "Studio photo", "sub": "Full-bleed photo, white serif text from the bottom", "group": "text"},
    {"id": "box", "name": "Photo and box", "sub": "Black text box over your photo", "group": "text"}
  ];
  const SCHEME = {
    linen: { bg: C.linen, ink: C.ink, body: C.charcoal, em: C.oxblood, label: "#7A6358", line: "rgba(20,16,16,.16)", foot: "#7A6358" },
    oxblood: { bg: C.oxblood, ink: "#F6F3ED", body: "#EBDCD6", em: "#F2C9C0", label: "#D9B8AD", line: "rgba(246,243,237,.28)", foot: "#D9B8AD" },
    studio: { ink: "#FFFFFF", body: "#F7F1EC", em: C.blush, label: "#F1E6DF", line: "rgba(255,255,255,.35)", foot: "rgba(255,255,255,.8)" },
    feed: { ink: "#FFFFFF", body: "#F4ECE7", em: C.blush, label: "#F1E6DF", line: "rgba(255,255,255,.35)", foot: "rgba(255,255,255,.78)" },
    box: { ink: "#FFFFFF", body: "#F1EAE5", em: C.blush, label: "#E6D9D1", line: "rgba(255,255,255,.3)", foot: "rgba(255,255,255,.8)", box: "#0B0909" }
  };

  const plain = s => String(s == null ? "" : s).replace(/\*/g, "");
  const sub = (s, o) => String(s == null ? "" : s).replace(/KEYWORD/g, (o && o.keyword) || "ULTIMATE");

  function runs(s) {
    const out = []; const re = /\*([^*]+)\*/g; let last = 0, m;
    while ((m = re.exec(s))) { if (m.index > last) out.push({ t: s.slice(last, m.index), em: false }); out.push({ t: m[1], em: true }); last = re.lastIndex; }
    if (last < s.length) out.push({ t: s.slice(last), em: false });
    return out;
  }
  const setFont = (ctx, fam, size, weight, style) => { ctx.font = `${style || "normal"} ${weight || 400} ${size}px ${fam}`; };
  const spacing = (ctx, px) => { if ("letterSpacing" in ctx) ctx.letterSpacing = px + "px"; };

  function layout(ctx, text, size, maxW, fam, weight) {
    const segs = [];
    runs(text).forEach(r => r.t.split(/(\s+)/).forEach(p => { if (p !== "") segs.push({ t: p, em: r.em, sp: /^\s+$/.test(p) }); }));
    const words = []; let cur = null;
    segs.forEach(sg => { if (sg.sp) { cur = null; } else { if (!cur) { cur = { segs: [], w: 0 }; words.push(cur); } cur.segs.push(sg); } });
    spacing(ctx, 0); setFont(ctx, fam, size, weight);
    const sw = ctx.measureText(" ").width;
    words.forEach(w => { w.w = w.segs.reduce((a, sg) => { setFont(ctx, fam, size, weight, sg.em ? "italic" : "normal"); return a + ctx.measureText(sg.t).width; }, 0); });
    const lines = []; let line = { words: [], w: 0 };
    words.forEach(w => {
      const add = (line.words.length ? sw : 0) + w.w;
      if (line.words.length && line.w + add > maxW) { lines.push(line); line = { words: [w], w: w.w }; }
      else { line.words.push(w); line.w += add; }
    });
    if (line.words.length) lines.push(line);
    return { lines, sw };
  }
  function fit(ctx, text, max, min, maxW, maxLines, maxH, fam, weight, lh) {
    let size = max, lay;
    for (; size >= min; size -= 4) { lay = layout(ctx, text, size, maxW, fam, weight); if (lay.lines.length <= maxLines && lay.lines.length * size * lh <= maxH) break; }
    if (size < min) { size = min; lay = layout(ctx, text, size, maxW, fam, weight); }
    return { lay, size, lh, h: lay.lines.length * size * lh };
  }
  function drawLines(ctx, p, x, y, w, align, sc, fam, weight) {
    p.lay.lines.forEach((ln, i) => {
      let cx = align === "center" ? x + (w - ln.w) / 2 : x;
      const base = y + i * p.size * p.lh + p.size * 0.86;
      ln.words.forEach(wd => {
        wd.segs.forEach(sg => {
          setFont(ctx, fam, p.size, weight, sg.em ? "italic" : "normal");
          ctx.fillStyle = sg.em ? sc.em : (p.color || sc.ink);
          ctx.fillText(sg.t, cx, base);
          cx += ctx.measureText(sg.t).width;
        });
        cx += p.lay.sw;
      });
    });
  }
  function cover(ctx, img, x, y, w, h, fy, zoom, fx) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height; if (!iw || !ih) return;
    const k = Math.max(w / iw, h / ih) * (zoom || 1), dw = iw * k, dh = ih * k;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.drawImage(img, x + (w - dw) * (fx == null ? 0.5 : fx), y + (h - dh) * (fy == null ? 0.5 : fy), dw, dh); ctx.restore();
  }
  const isNum = k => /^\d{1,2}$/.test(String(k || "").trim());

  /* ---------- Brand-kit look: linen, champagne, oxblood, maroon-washed photos ---------- */
  const KIT = {
    linen: { bg: C.linen, ink: C.ink, body: C.charcoal, em: C.oxblood, label: "#8A6E5F", line: "rgba(20,16,16,.18)", num: "#A68979", foot: "#8A6E5F", btnBg: C.oxblood, btnInk: C.linen },
    champagne: { bg: "#F9F2E5", ink: C.ink, body: C.charcoal, em: C.oxblood, label: "#8A6E5F", line: "rgba(91,6,18,.35)", num: "#A68979", foot: "#8A6E5F", btnBg: C.oxblood, btnInk: C.linen },
    oxblood: { bg: C.oxblood, ink: "#F6F3ED", body: "#EBDCD6", em: "#F0D9C8", label: "#D9B8AD", line: "rgba(246,243,237,.3)", num: "#D9B8AD", foot: "#D9B8AD", btnBg: "#F9F2E5", btnInk: C.oxblood },
    photo: { ink: "#F6F3ED", body: "#F1E6DF", em: "#F0D9C8", label: "#E6CFC4", line: "rgba(246,243,237,.35)", num: "#E6CFC4", foot: "rgba(246,243,237,.8)", btnBg: "#F9F2E5", btnInk: C.oxblood }
  };
  const KH = "Belleza,Optima,'Gill Sans',sans-serif", KE = "'Playfair Display',Georgia,serif";
  function kLayout(ctx, text, size, maxW, fam, weight, ls, efam) {
    const words = []; let cur = null;
    runs(text).forEach(r => r.t.split(/(\s+)/).forEach(p => { if (p === "") return; if (/^\s+$/.test(p)) { cur = null; return; } if (!cur) { cur = { segs: [], w: 0 }; words.push(cur); } cur.segs.push({ t: p, em: r.em }); }));
    const fnt = em => em ? `italic 400 ${size}px ${efam || fam}` : `normal ${weight} ${size}px ${fam}`;
    spacing(ctx, ls); ctx.font = fnt(false); const sw = ctx.measureText(" ").width;
    words.forEach(w => { w.w = w.segs.reduce((a, sg) => { ctx.font = fnt(sg.em); return a + ctx.measureText(sg.t).width; }, 0); });
    const lines = []; let line = { words: [], w: 0 };
    words.forEach(w => { const add = (line.words.length ? sw : 0) + w.w; if (line.words.length && line.w + add > maxW) { lines.push(line); line = { words: [w], w: w.w }; } else { line.words.push(w); line.w += add; } });
    if (line.words.length) lines.push(line);
    spacing(ctx, 0); return { lines, sw, fnt, ls };
  }
  function kFit(ctx, text, max, min, maxW, maxLines, fam, weight, ls, efam, lh) {
    let size = max, lay; for (; size >= min; size -= 2) { lay = kLayout(ctx, text, size, maxW, fam, weight, ls, efam); if (lay.lines.length <= maxLines) break; }
    return { lay, size, lh, h: lay.lines.length * size * lh };
  }
  function kDraw(ctx, p, x, y, sc, color) {
    spacing(ctx, p.lay.ls);
    p.lay.lines.forEach((ln, i) => { let cx = x; const base = y + i * p.size * p.lh + p.size * 0.9;
      ln.words.forEach(wd => { wd.segs.forEach(sg => { ctx.font = p.lay.fnt(sg.em); ctx.fillStyle = sg.em ? sc.em : color; ctx.fillText(sg.t, cx, base); cx += ctx.measureText(sg.t).width; }); cx += p.lay.sw; }); });
    spacing(ctx, 0);
  }
  function drawKit(ctx, slides, i, o) {
    const s = slides[i], n = slides.length;
    const hasPhoto = !!(s.photo && o.photo && o.photo(s.photo));
    let bg = s.bg || (s.photo ? "photo" : s.type === "cta" ? "oxblood" : "linen");
    let split = bg === "split"; if (split) bg = "linen";
    const sc = KIT[bg] || KIT.linen, img = s.photo && o.photo ? o.photo(s.photo) : null;
    ctx.save(); ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
    let top = 0;
    if (bg === "photo") {
      if (img) cover(ctx, img, 0, 0, W, H, s.fy == null ? 0.25 : s.fy, s.zoom, s.fx);
      else { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#AFA09C"); g.addColorStop(1, "#7C6A63"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
      ctx.fillStyle = "rgba(61,13,13," + (s.wash == null ? 0.5 : s.wash) + ")"; ctx.fillRect(0, 0, W, H);
      const g = ctx.createLinearGradient(0, H * 0.35, 0, H); g.addColorStop(0, "rgba(40,6,10,0)"); g.addColorStop(1, "rgba(40,6,10,.72)"); ctx.fillStyle = g; ctx.fillRect(0, H * 0.35, W, H * 0.65);
    } else {
      ctx.fillStyle = sc.bg; ctx.fillRect(0, 0, W, H);
      if (bg === "champagne") { ctx.strokeStyle = "rgba(91,6,18,.4)"; ctx.lineWidth = 2; ctx.strokeRect(48, 48, W - 96, H - 96); }
      if (split) { top = 520; if (img) cover(ctx, img, 0, 0, W, top, s.fy == null ? 0.2 : s.fy, s.zoom, s.fx); else { ctx.fillStyle = "#AFA09C"; ctx.fillRect(0, 0, W, top); } }
    }
    const x0 = 96, tw = W - 192;
    // top label
    const label = sub(s.label || s.kicker, o);
    if (label && !isNum(label) && !split) { ctx.font = `500 26px ${LABEL}`; spacing(ctx, 6); ctx.fillStyle = sc.label; ctx.fillText(label.toUpperCase(), x0, 130); spacing(ctx, 0); }
    // content blocks
    const parts = []; let total = 0;
    if (split && label && !isNum(label)) { parts.push({ k: "label", h: 26, t: label.toUpperCase() }); total += 26 + 26; }
    if (s.num) { parts.push({ k: "num", h: 130, t: String(s.num) }); total += 130; }
    if (s.rule) { parts.push({ k: "rule", h: 44 }); total += 44; }
    const cfg = s.type === "cover" ? [124, 72] : [98, 60];
    const title = kFit(ctx, sub(s.title, o), cfg[0], cfg[1], tw, 6, KH, 400, 1.5, KE, 1.2);
    parts.push({ k: "title", p: title, h: title.h }); total += title.h;
    if (s.type === "list") {
      const items = (s.items || []).filter(Boolean).slice(0, 6); parts.push({ k: "gap", h: 40 }); total += 40;
      items.forEach((t, ix) => { const p = kFit(ctx, sub(t, o), 42, 34, tw - 90, 2, LATO, 300, 0, LATO, 1.3); const h = Math.max(104, p.h + 50); parts.push({ k: "item", p, h, ix }); total += h; });
      parts.push({ k: "line", h: 1 }); total += 1;
    } else if (s.body) {
      const body = kFit(ctx, sub(s.body, o), 46, 34, tw - (bg === "photo" ? 80 : 0), 8, LATO, 300, 0.2, LATO, 1.55);
      parts.push({ k: "gap", h: 36 }); parts.push({ k: "body", p: body, h: body.h }); total += 36 + body.h;
    }
    const btn = sub(s.button, o);
    if (btn) { parts.push({ k: "gap", h: 52 }); parts.push({ k: "btn", t: btn, h: 84 }); total += 52 + 84; }
    let y;
    if (split) y = top + 56;
    else if (bg === "photo") y = 1176 - total;
    else y = Math.max(200, 150 + (1236 - 150 - total) / 2 - 20);
    parts.forEach(pt => {
      if (pt.k === "label") { ctx.font = `500 22px ${LABEL}`; spacing(ctx, 6); ctx.fillStyle = sc.label; ctx.fillText(pt.t, x0, y + 20); spacing(ctx, 0); y += pt.h + 26; }
      else if (pt.k === "num") { ctx.font = `italic 400 124px ${KE}`; ctx.fillStyle = sc.num; ctx.fillText(pt.t, x0, y + 104); y += pt.h; }
      else if (pt.k === "rule") { ctx.fillStyle = sc.em; ctx.fillRect(x0, y + 8, 72, 3); y += pt.h; }
      else if (pt.k === "title") { kDraw(ctx, pt.p, x0, y, sc, sc.ink); y += pt.h; }
      else if (pt.k === "body") { kDraw(ctx, pt.p, x0, y, sc, sc.body); y += pt.h; }
      else if (pt.k === "gap") y += pt.h;
      else if (pt.k === "item") {
        ctx.strokeStyle = sc.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + tw, y); ctx.stroke();
        ctx.font = `italic 400 44px ${KE}`; ctx.fillStyle = sc.em; ctx.fillText(String(pt.ix + 1), x0, y + 62);
        kDraw(ctx, pt.p, x0 + 90, y + 22, sc, sc.ink); y += pt.h;
      } else if (pt.k === "line") { ctx.strokeStyle = sc.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + tw, y); ctx.stroke(); }
      else if (pt.k === "btn") {
        ctx.font = `500 30px ${LABEL}`; spacing(ctx, 3); const t = pt.t.toUpperCase(), w = ctx.measureText(t).width + 88;
        ctx.fillStyle = sc.btnBg; ctx.beginPath(); ctx.roundRect(x0, y, w, 76, 38); ctx.fill(); ctx.fillStyle = sc.btnInk; ctx.fillText(t, x0 + 44, y + 49); spacing(ctx, 0); y += pt.h;
      }
    });
    // footer
    ctx.strokeStyle = sc.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, 1236); ctx.lineTo(W - x0, 1236); ctx.stroke();
    ctx.font = `500 24px ${LABEL}`; spacing(ctx, 3); ctx.fillStyle = sc.foot; ctx.fillText((o.handle || "@honglemakeupartist").toUpperCase(), x0, 1286);
    const right = i === 0 ? "SWIPE  →" : String(i + 1).padStart(2, "0") + " / " + String(n).padStart(2, "0"); const rw = ctx.measureText(right).width; ctx.fillText(right, W - x0 - rw, 1286);
    spacing(ctx, 0); ctx.restore();
  }
  const LATO = "'Lato','Helvetica Neue',Arial,sans-serif";


  /* ---------- Photo templates: photo + text only, the way her feed is built ---------- */
  const SERIF = "'Instrument Serif',Georgia,serif", ITALIC = "'Playfair Display',Georgia,serif", BELL = "Belleza,Optima,sans-serif";
  const OX = C.oxblood, BLUSH = C.blush, INK = C.ink, CHAR = C.charcoal;
  function pWrap(ctx, text, size, maxW, fam, ls, efam, wt) {
    const f = em => em ? "italic 400 " + size + "px " + (efam || fam) : (wt || 400) + " " + size + "px " + fam;
    ctx.letterSpacing = ls + "px"; ctx.font = f(0); const sw = ctx.measureText(" ").width;
    const lines = [];
    String(text || "").split("\n").forEach(para => {
      const words = []; let cur = null;
      runs(para).forEach(r => r.t.split(/(\s+)/).forEach(p => { if (!p) return; if (/^\s+$/.test(p)) { cur = null; return; } if (!cur) { cur = { segs: [], w: 0 }; words.push(cur); } cur.segs.push([p, r.em]); }));
      words.forEach(w => { w.w = w.segs.reduce((a, [t, em]) => { ctx.font = f(em); return a + ctx.measureText(t).width; }, 0); });
      let ln = { words: [], w: 0 };
      words.forEach(w => { const add = (ln.words.length ? sw : 0) + w.w; if (ln.words.length && ln.w + add > maxW) { lines.push(ln); ln = { words: [w], w: w.w }; } else { ln.words.push(w); ln.w += add; } });
      if (ln.words.length) lines.push(ln);
    });
    ctx.letterSpacing = "0px"; return { lines, sw, f, size };
  }
  function pFit(ctx, text, max, min, maxW, maxLines, fam, ls, efam, wt) { let s = max, L; for (; s >= min; s -= 2) { L = pWrap(ctx, text, s, maxW, fam, ls, efam, wt); if (L.lines.length <= maxLines) break; } return L; }
  function pBlock(ctx, L, x, y, lh, col, em, align, maxW, ls) {
    ctx.letterSpacing = (ls || 0) + "px";
    L.lines.forEach((ln, i) => { let cx = align === "center" ? x + (maxW - ln.w) / 2 : x; const b = y + i * L.size * lh + L.size * 0.86; ln.words.forEach(w => { w.segs.forEach(([t, e]) => { ctx.font = L.f(e); ctx.fillStyle = e ? em : col; ctx.fillText(t, cx, b); cx += ctx.measureText(t).width; }); cx += L.sw; }); });
    ctx.letterSpacing = "0px"; return L.lines.length * L.size * lh;
  }
  const pH = (L, lh) => L ? L.lines.length * L.size * lh : 0;
  function pFoot(ctx, i, n, col, o) {
    setFont(ctx, LABEL, 22, 500); spacing(ctx, 3); ctx.fillStyle = col;
    ctx.fillText((o.handle || "@honglemakeupartist").toUpperCase(), 96, 1288);
    const r = i === 0 ? "SWIPE  →" : pad2(i + 1) + " / " + pad2(n); ctx.fillText(r, W - 96 - ctx.measureText(r).width, 1288); spacing(ctx, 0);
  }
  function pPhoto(ctx, img, s, x, y, w, h) {
    if (img) cover(ctx, img, x, y, w, h, s.fy == null ? 0.3 : s.fy, s.zoom, s.fx);
    else { const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, "#C7B9B2"); g.addColorStop(1, "#8D7A71"); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); }
  }
  // fields shared by every template: list items become numbered lines of body text
  function tf(s, o) {
    const label = (s.label ? ((s.kicker ? sub(s.kicker, o).trim() + "  " : "") + sub(s.label, o).trim()) : sub(s.kicker || "", o).trim());
    const title = sub(s.title || "", o);
    let body = sub(s.body || "", o);
    if (s.type === "list" && s.items && s.items.length) body = s.items.filter(Boolean).map((t, k) => (k + 1) + "   " + sub(t, o)).join("\n");
    return { label, title, body, cover: s.type === "cover", cta: s.type === "cta" };
  }
  const T = {
    // Editorial caption: bright photo, text bottom-left beside a thin rule
    editorial(ctx, s, i, n, o, img) {
      const f = tf(s, o); pPhoto(ctx, img, s, 0, 0, W, H);
      const g = ctx.createLinearGradient(0, H * 0.42, 0, H); g.addColorStop(0, "rgba(20,12,12,0)"); g.addColorStop(1, "rgba(20,12,12,.78)"); ctx.fillStyle = g; ctx.fillRect(0, H * 0.42, W, H * 0.58);
      ctx.fillStyle = "rgba(20,12,12,.08)"; ctx.fillRect(0, 0, W, H);
      const x = 140, mw = 800;
      const Tt = pFit(ctx, f.title, f.cover ? 112 : 88, 52, mw, 5, SERIF, 0, ITALIC);
      const B = f.body ? pFit(ctx, f.body, 38, 28, mw - 20, 7, BODY, 0.2, BODY, 300) : null;
      const th = pH(Tt, 1.08), bh = pH(B, 1.5), total = (f.label ? 64 : 0) + th + (B ? 30 + bh : 0);
      let y = Math.max(120, 1160 - total);
      ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.fillRect(96, y, 3, total);
      if (f.label) { setFont(ctx, LABEL, 24, 500); spacing(ctx, 6); ctx.fillStyle = BLUSH; ctx.fillText(f.label.toUpperCase(), x, y + 24); spacing(ctx, 0); y += 64; }
      pBlock(ctx, Tt, x, y, 1.08, "#fff", BLUSH, "left", mw, 0); y += th;
      if (B) { y += 30; pBlock(ctx, B, x, y, 1.5, "#F3EBE6", BLUSH, "left", mw, 0.2); }
      pFoot(ctx, i, n, "rgba(255,255,255,.8)", o);
    },
    // Sticky note: a cream card taped over a bright photo
    note(ctx, s, i, n, o, img) {
      const f = tf(s, o); pPhoto(ctx, img, s, 0, 0, W, H); ctx.fillStyle = "rgba(30,18,16,.16)"; ctx.fillRect(0, 0, W, H);
      const cw = 800, pad = 64;
      const Tt = pFit(ctx, f.title, f.cover ? 96 : 74, 44, cw - pad * 2, 5, SERIF, 0, ITALIC);
      const B = f.body ? pFit(ctx, f.body, 38, 28, cw - pad * 2, 8, BODY, 0.1, BODY, 300) : null;
      const th = pH(Tt, 1.1), bh = pH(B, 1.5);
      const ch = pad * 2 + (f.label ? 54 : 0) + th + (B ? 28 + bh : 0) + (f.cta ? 70 : 0);
      const cx = (W - cw) / 2, cy = Math.max(110, 1150 - ch), tilt = s.tilt != null ? s.tilt : (i % 2 ? 1.2 : -1.2);
      ctx.save(); ctx.translate(W / 2, cy + ch / 2); ctx.rotate(tilt * Math.PI / 180); ctx.translate(-W / 2, -(cy + ch / 2));
      ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 36; ctx.shadowOffsetY = 14; ctx.fillStyle = "rgba(249,242,229,.96)"; ctx.fillRect(cx, cy, cw, ch); ctx.shadowColor = "transparent";
      ctx.fillStyle = "rgba(166,137,121,.55)"; ctx.save(); ctx.translate(W / 2, cy); ctx.rotate(-2 * Math.PI / 180); ctx.fillRect(-90, -22, 180, 44); ctx.restore();
      let y = cy + pad;
      if (f.label) { setFont(ctx, LABEL, 22, 500); spacing(ctx, 5); ctx.fillStyle = "#8A6E5F"; ctx.fillText(f.label.toUpperCase(), cx + pad, y + 18); spacing(ctx, 0); y += 54; }
      pBlock(ctx, Tt, cx + pad, y, 1.1, INK, OX, "left", cw - pad * 2, 0); y += th;
      if (B) { y += 28; pBlock(ctx, B, cx + pad, y, 1.5, CHAR, OX, "left", cw - pad * 2, 0.1); y += bh; }
      if (f.cta) { setFont(ctx, ITALIC, 40, 400, "italic"); ctx.fillStyle = OX; ctx.fillText("Hong x", cx + pad, y + 56); }
      ctx.restore(); pFoot(ctx, i, n, "rgba(255,255,255,.85)", o);
    },
    // Poster: giant stacked uppercase lines over a maroon-washed photo
    poster(ctx, s, i, n, o, img) {
      const f = tf(s, o); pPhoto(ctx, img, s, 0, 0, W, H);
      ctx.fillStyle = "rgba(61,13,13," + (s.wash == null ? 0.55 : s.wash) + ")"; ctx.fillRect(0, 0, W, H);
      const toks = []; runs(f.title).forEach(r => r.t.split(/\s+/).filter(Boolean).forEach(w => toks.push({ w, em: r.em })));
      const lines = []; let cur = null;
      toks.forEach(t => { if (t.em) { lines.push({ t: t.w, i: true }); cur = null; } else if (cur && (cur.t + " " + t.w).length <= 13) { cur.t += " " + t.w; } else { cur = { t: t.w }; lines.push(cur); } });
      const x = 96, mw = W - 192; let size = f.cover ? 190 : 150;
      const meas = () => lines.some(l => { ctx.font = (l.i ? "italic 400 " + size + "px " + ITALIC : "400 " + size + "px " + BELL); spacing(ctx, l.i ? 0 : 2); return ctx.measureText(l.i ? l.t : l.t.toUpperCase()).width > mw; });
      while (size > 48 && (meas() || lines.length * size * 1.02 > 640)) size -= 4;
      const lh = size * 1.02;
      const B = f.body ? pFit(ctx, f.body, 40, 28, mw - 80, 6, BODY, 0.2, BODY, 300) : null;
      const total = lines.length * lh + (f.label ? 70 : 0) + (B ? 40 + pH(B, 1.5) : 0) + (f.cta ? 116 : 0);
      let y = Math.max(130, (1236 - total) / 2 + 30);
      if (f.label) { setFont(ctx, LABEL, 26, 500); spacing(ctx, 7); ctx.fillStyle = BLUSH; ctx.fillText(f.label.toUpperCase(), x, y + 20); y += 70; }
      lines.forEach(l => { ctx.font = (l.i ? "italic 400 " + size + "px " + ITALIC : "400 " + size + "px " + BELL); spacing(ctx, l.i ? 0 : 2); ctx.fillStyle = l.i ? BLUSH : "#F6F3ED"; ctx.fillText(l.i ? l.t : l.t.toUpperCase(), x, y + size * 0.86); y += lh; });
      spacing(ctx, 0);
      if (B) { y += 40; y += pBlock(ctx, B, x, y, 1.5, "#F1E6DF", BLUSH, "left", mw, 0.2); }
      if (f.cta) { y += 40; const t = (o.handle || "@honglemakeupartist").toUpperCase(); setFont(ctx, LABEL, 30, 500); spacing(ctx, 3); const w = ctx.measureText(t).width + 88; ctx.fillStyle = "#F9F2E5"; ctx.beginPath(); ctx.roundRect(x, y, w, 78, 39); ctx.fill(); ctx.fillStyle = OX; ctx.fillText(t, x + 44, y + 50); spacing(ctx, 0); }
      pFoot(ctx, i, n, "rgba(246,243,237,.8)", o);
    },
    // Caption bar: the photo on top, a cream bar with the words underneath
    bar(ctx, s, i, n, o, img) {
      const f = tf(s, o); const ph = 760;
      ctx.fillStyle = "#F9F2E5"; ctx.fillRect(0, 0, W, H); pPhoto(ctx, img, s, 0, 0, W, ph);
      const x = 96, mw = W - 192; let y = ph + 54;
      if (f.label) { setFont(ctx, LABEL, 24, 500); spacing(ctx, 6); ctx.fillStyle = "#8A6E5F"; ctx.fillText(f.label.toUpperCase(), x, y + 22); spacing(ctx, 0); y += 50; }
      const Tt = pFit(ctx, f.title, f.cover ? 84 : 70, 44, mw, 3, SERIF, 0, ITALIC);
      y += pBlock(ctx, Tt, x, y, 1.06, INK, OX, "left", mw, 0);
      if (f.body) { const B = pFit(ctx, f.body, 34, 26, mw, Math.max(2, Math.floor((1240 - y - 20) / 46)), BODY, 0.1, BODY, 300); y += 16; pBlock(ctx, B, x, y, 1.4, CHAR, OX, "left", mw, 0.1); }
      setFont(ctx, LABEL, 22, 500); spacing(ctx, 3); ctx.fillStyle = "#8A6E5F"; ctx.fillText((o.handle || "@honglemakeupartist").toUpperCase(), 96, 1300);
      const r = i === 0 ? "SWIPE  →" : pad2(i + 1) + " / " + pad2(n); ctx.fillText(r, W - 96 - ctx.measureText(r).width, 1300); spacing(ctx, 0);
    },
    // Big quote: one line of italic serif, centred over a softly darkened photo
    quote(ctx, s, i, n, o, img) {
      const f = tf(s, o); pPhoto(ctx, img, s, 0, 0, W, H);
      ctx.fillStyle = "rgba(24,14,14," + (s.wash == null ? 0.46 : s.wash) + ")"; ctx.fillRect(0, 0, W, H);
      const mw = 840, x = (W - mw) / 2;
      const Tt = pFit(ctx, f.title, f.cover ? 124 : 104, 52, mw, 6, ITALIC, 0, ITALIC);
      const B = f.body ? pFit(ctx, f.body, 36, 28, mw - 40, 6, BODY, 0.2, BODY, 300) : null;
      const total = 120 + pH(Tt, 1.12) + (B ? 44 + pH(B, 1.5) : 0) + (f.label ? 70 : 0);
      let y = Math.max(110, (1236 - total) / 2);
      setFont(ctx, SERIF, 190, 400); ctx.fillStyle = BLUSH; const q = "“"; ctx.fillText(q, (W - ctx.measureText(q).width) / 2, y + 120); y += 120;
      y += pBlock(ctx, Tt, x, y, 1.12, "#FFFFFF", BLUSH, "center", mw, 0);
      if (f.label) { y += 26; setFont(ctx, LABEL, 24, 500); spacing(ctx, 6); ctx.fillStyle = "#F1E6DF"; const t = f.label.toUpperCase(), w = ctx.measureText(t).width; ctx.fillText(t, (W - w) / 2, y + 22); spacing(ctx, 0); y += 44; }
      if (B) { y += 26; pBlock(ctx, B, x + 20, y, 1.5, "#F4ECE7", BLUSH, "center", mw - 40, 0.2); }
      pFoot(ctx, i, n, "rgba(255,255,255,.8)", o);
    },
    // Polaroid: the photo in a white frame with a caption underneath, tilted on a warm backdrop
    polaroid(ctx, s, i, n, o, img) {
      const f = tf(s, o);
      const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#C9B6A8"); g.addColorStop(1, "#9C8478"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const cw = 880, cx = (W - cw) / 2, cy = 110, ch = 1090, m = 36;
      ctx.save(); ctx.translate(W / 2, cy + ch / 2); ctx.rotate((i % 2 ? 1.4 : -1.4) * Math.PI / 180); ctx.translate(-W / 2, -(cy + ch / 2));
      ctx.shadowColor = "rgba(0,0,0,.38)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18; ctx.fillStyle = "#FBF8F3"; ctx.fillRect(cx, cy, cw, ch); ctx.shadowColor = "transparent";
      pPhoto(ctx, img, s, cx + m, cy + m, cw - m * 2, 720);
      let y = cy + m + 720 + 34; const mw = cw - m * 2;
      if (f.label) { setFont(ctx, LABEL, 22, 500); spacing(ctx, 5); ctx.fillStyle = "#8A6E5F"; ctx.fillText(f.label.toUpperCase(), cx + m, y + 18); spacing(ctx, 0); y += 42; }
      const Tt = pFit(ctx, f.title, 58, 36, mw, 2, SERIF, 0, ITALIC);
      y += pBlock(ctx, Tt, cx + m, y, 1.08, INK, OX, "left", mw, 0);
      if (f.body) { const B = pFit(ctx, f.body, 28, 22, mw, Math.max(1, Math.floor((cy + ch - m - y - 6) / 36)), BODY, 0.1, BODY, 300); pBlock(ctx, B, cx + m, y + 8, 1.3, CHAR, OX, "left", mw, 0.1); }
      ctx.restore(); pFoot(ctx, i, n, "rgba(255,255,255,.9)", o);
    },
    // Magazine cover: the handle as masthead, headline bottom-left
    magazine(ctx, s, i, n, o, img) {
      const f = tf(s, o); pPhoto(ctx, img, s, 0, 0, W, H);
      const g = ctx.createLinearGradient(0, H * 0.45, 0, H); g.addColorStop(0, "rgba(10,8,8,0)"); g.addColorStop(1, "rgba(10,8,8,.72)"); ctx.fillStyle = g; ctx.fillRect(0, H * 0.45, W, H * 0.55);
      const gt = ctx.createLinearGradient(0, 0, 0, 340); gt.addColorStop(0, "rgba(10,8,8,.5)"); gt.addColorStop(1, "rgba(10,8,8,0)"); ctx.fillStyle = gt; ctx.fillRect(0, 0, W, 340);
      const hand = (o.handle || "@honglemakeupartist").replace("@", "").toUpperCase();
      let msz = 112; setFont(ctx, BELL, msz, 400); spacing(ctx, 8); while (ctx.measureText(hand).width > W - 160 && msz > 44) { msz -= 4; setFont(ctx, BELL, msz, 400); }
      ctx.fillStyle = "#F6F3ED"; ctx.fillText(hand, (W - ctx.measureText(hand).width) / 2, 170); spacing(ctx, 0);
      ctx.fillStyle = "rgba(246,243,237,.7)"; ctx.fillRect(96, 200, W - 192, 2);
      const x = 96, mw = 760;
      const Tt = pFit(ctx, f.title, f.cover ? 112 : 90, 52, mw, 5, SERIF, 0, ITALIC);
      const B = f.body ? pFit(ctx, f.body, 34, 26, mw, 5, BODY, 0.2, BODY, 300) : null;
      const total = (f.label ? 58 : 0) + pH(Tt, 1.04) + (B ? 24 + pH(B, 1.5) : 0);
      let y = 1190 - total;
      if (f.label) { setFont(ctx, LABEL, 24, 500); spacing(ctx, 6); ctx.fillStyle = BLUSH; ctx.fillText(f.label.toUpperCase(), x, y + 22); spacing(ctx, 0); y += 58; }
      y += pBlock(ctx, Tt, x, y, 1.04, "#FFFFFF", BLUSH, "left", mw, 0);
      if (B) { y += 24; pBlock(ctx, B, x, y, 1.5, "#F4ECE7", BLUSH, "left", mw, 0.2); }
      pFoot(ctx, i, n, "rgba(255,255,255,.8)", o);
    },
    // Big number: a huge italic numeral beside the headline (cover and close fall back to a plain headline)
    bignum(ctx, s, i, n, o, img) {
      const f = tf(s, o); pPhoto(ctx, img, s, 0, 0, W, H);
      ctx.fillStyle = "rgba(24,14,14,.5)"; ctx.fillRect(0, 0, W, H);
      const num = /^\d{1,2}$/.test(f.label) ? pad2(f.label) : null;
      const x = 96, mw = 860;
      if (num) { setFont(ctx, ITALIC, 400, 400, "italic"); ctx.fillStyle = "rgba(244,182,194,.92)"; ctx.fillText(num, x - 10, 470); }
      const Tt = pFit(ctx, f.title, num ? 84 : (f.cover ? 124 : 96), 50, mw, 5, SERIF, 0, ITALIC);
      const B = f.body ? pFit(ctx, f.body, 38, 28, mw - 40, 7, BODY, 0.2, BODY, 300) : null;
      const total = (f.label && !num ? 58 : 0) + pH(Tt, 1.05) + (B ? 30 + pH(B, 1.5) : 0);
      let y = num ? 540 : Math.max(120, 1190 - total);
      if (f.label && !num) { setFont(ctx, LABEL, 24, 500); spacing(ctx, 6); ctx.fillStyle = BLUSH; ctx.fillText(f.label.toUpperCase(), x, y + 22); spacing(ctx, 0); y += 58; }
      y += pBlock(ctx, Tt, x, y, 1.05, "#FFFFFF", BLUSH, "left", mw, 0);
      if (B) { y += 30; pBlock(ctx, B, x, y, 1.5, "#F4ECE7", BLUSH, "left", mw - 40, 0.2); }
      pFoot(ctx, i, n, "rgba(255,255,255,.8)", o);
    },
    // Highlighter: each headline line sits on a cream strip, like a marked-up caption
    highlighter(ctx, s, i, n, o, img) {
      const f = tf(s, o); pPhoto(ctx, img, s, 0, 0, W, H);
      const g = ctx.createLinearGradient(0, H * 0.4, 0, H); g.addColorStop(0, "rgba(10,8,8,0)"); g.addColorStop(1, "rgba(10,8,8,.6)"); ctx.fillStyle = g; ctx.fillRect(0, H * 0.4, W, H * 0.6);
      const x = 96, mw = 820, size = 0;
      const Tt = pFit(ctx, f.title, f.cover ? 92 : 76, 46, mw - 48, 5, SERIF, 0, ITALIC);
      const B = f.body ? pFit(ctx, f.body, 36, 28, mw, 6, BODY, 0.2, BODY, 300) : null;
      const lh = Tt.size * 1.28, total = (f.label ? 56 : 0) + Tt.lines.length * lh + (B ? 34 + pH(B, 1.5) : 0);
      let y = Math.max(120, 1190 - total);
      if (f.label) { setFont(ctx, LABEL, 24, 500); spacing(ctx, 6); ctx.fillStyle = "#F4ECE7"; ctx.fillText(f.label.toUpperCase(), x, y + 22); spacing(ctx, 0); y += 56; }
      Tt.lines.forEach(ln => { ctx.fillStyle = "rgba(249,242,229,.96)"; ctx.fillRect(x - 4, y, ln.w + 48, lh - 6); pBlock(ctx, { lines: [ln], sw: Tt.sw, f: Tt.f, size: Tt.size }, x + 20, y + (lh - 6 - Tt.size) / 2 - Tt.size * 0.02, 1, INK, OX, "left", mw, 0); y += lh; });
      if (B) { y += 34; pBlock(ctx, B, x, y, 1.5, "#F4ECE7", BLUSH, "left", mw, 0.2); }
      pFoot(ctx, i, n, "rgba(255,255,255,.8)", o);
    },
    // Minimal: the photo stays clean, a small block of text sits in the corner
    minimal(ctx, s, i, n, o, img) {
      const f = tf(s, o); pPhoto(ctx, img, s, 0, 0, W, H);
      const g = ctx.createLinearGradient(0, H * 0.62, 0, H); g.addColorStop(0, "rgba(10,8,8,0)"); g.addColorStop(1, "rgba(10,8,8,.5)"); ctx.fillStyle = g; ctx.fillRect(0, H * 0.62, W, H * 0.38);
      const x = 96, mw = 560;
      const Tt = pFit(ctx, f.title, f.cover ? 76 : 62, 38, mw, 5, SERIF, 0, ITALIC);
      const B = f.body ? pFit(ctx, f.body, 28, 22, mw, 6, BODY, 0.2, BODY, 300) : null;
      const total = (f.label ? 44 : 0) + pH(Tt, 1.08) + (B ? 18 + pH(B, 1.45) : 0);
      let y = 1210 - total;
      if (f.label) { setFont(ctx, LABEL, 20, 500); spacing(ctx, 5); ctx.fillStyle = BLUSH; ctx.fillText(f.label.toUpperCase(), x, y + 18); spacing(ctx, 0); y += 44; }
      y += pBlock(ctx, Tt, x, y, 1.08, "#FFFFFF", BLUSH, "left", mw, 0);
      if (B) { y += 18; pBlock(ctx, B, x, y, 1.45, "#F4ECE7", BLUSH, "left", mw, 0.2); }
      pFoot(ctx, i, n, "rgba(255,255,255,.8)", o);
    }
  };

  /* ---------- Design templates: full slide designs (backgrounds, cards, photo frames, headers) ---------- */
  const ANTON = "Anton,Impact,sans-serif", FRAUNCES = "Fraunces,Georgia,serif", INTER = "Inter,'Helvetica Neue',Arial,sans-serif", HAND = "Caveat,cursive";
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  const upCase = t => String(t || "").split(/(\*[^*]+\*)/).map(p => /^\*/.test(p) ? p : p.toUpperCase()).join("");
  const allEm = t => (/\*/.test(t) ? t : "*" + t + "*");
  const lit = (ctx, t, x, y, font, col, ls, align, w) => { setFont2(ctx, font); spacing(ctx, ls || 0); ctx.fillStyle = col; const m = ctx.measureText(t).width; const px = align === "center" ? x + (w - m) / 2 : align === "right" ? x + w - m : x; ctx.fillText(t, px, y); spacing(ctx, 0); return m; };
  const setFont2 = (ctx, font) => { ctx.font = font; };
  const counter = (i, n, sep) => pad2(i + 1) + (sep || " / ") + pad2(n);
  function allPhotos(o, img) { const list = (o.photoList ? o.photoList() : []).filter(Boolean); const out = img ? [img] : []; list.forEach(p => { if (p !== img) out.push(p); }); for (let k = 0; out.length && out.length < 4; k++) out.push(out[k % out.length]); return out; }
  function ph(ctx, img, x, y, w, h, r, s, opt) {
    opt = opt || {}; ctx.save();
    if (opt.tilt) { ctx.translate(x + w / 2, y + h / 2); ctx.rotate(opt.tilt * Math.PI / 180); ctx.translate(-(x + w / 2), -(y + h / 2)); }
    if (opt.shadow !== false) { ctx.shadowColor = "rgba(0,0,0,.32)"; ctx.shadowBlur = 34; ctx.shadowOffsetY = 14; }
    const b = opt.border || 0;
    if (b) { ctx.fillStyle = opt.borderCol || "#FFFFFF"; rr(ctx, x - b, y - b, w + b * 2, h + b * 2, r + 3); ctx.fill(); }
    else if (opt.shadow !== false) { ctx.fillStyle = "#000"; rr(ctx, x, y, w, h, r); ctx.fill(); }
    ctx.shadowColor = "transparent"; ctx.save(); rr(ctx, x, y, w, h, r); ctx.clip();
    if (img) cover(ctx, img, x, y, w, h, (s && s.fy != null && opt.own) ? s.fy : (opt.fy == null ? 0.3 : opt.fy), opt.own && s ? s.zoom : 1, opt.own && s ? s.fx : 0.5);
    else { const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, "#D5C4B8"); g.addColorStop(1, "#9C8478"); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); }
    ctx.restore(); ctx.restore();
  }
  function blurBg(ctx, img, dark) {
    const c = document.createElement("canvas"); c.width = 36; c.height = 45; const cx = c.getContext("2d");
    if (img) cover(cx, img, 0, 0, 36, 45, 0.3); else { cx.fillStyle = "#6B5A52"; cx.fillRect(0, 0, 36, 45); }
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; ctx.drawImage(c, -60, -75, W + 120, H + 150); ctx.fillStyle = "rgba(20,12,10," + (dark || 0.38) + ")"; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  // title block: returns height
  function tb(ctx, text, x, y, w, align, o) {
    const L = pFit(ctx, o.upper ? upCase(text) : text, o.max, o.min, w, o.lines || 4, o.fam, o.ls || 0, o.efam || SERIF, o.wt);
    return pBlock(ctx, L, x, y, o.lh || 1.05, o.col, o.em, align, w, o.ls || 0);
  }
  const th = (ctx, text, w, o) => { const L = pFit(ctx, o.upper ? upCase(text) : text, o.max, o.min, w, o.lines || 4, o.fam, o.ls || 0, o.efam || SERIF, o.wt); return pH(L, o.lh || 1.05); };
  // card/body paragraphs: first paragraph bold, rest regular. returns end y
  function paras(ctx, body, x, y, w, maxH, col, o) {
    o = o || {}; const ps = String(body || "").split("\n").map(t => t.trim()).filter(Boolean); if (!ps.length) return y;
    const fam = o.fam || INTER, align = o.align || "left";
    let size = o.max || 32, best;
    for (; size >= (o.min || 22); size -= 2) {
      const Ls = ps.map((t, k) => pWrap(ctx, t, size, w, fam, 0, fam, k === 0 && !o.flat ? 700 : 400)); const gap = size * 0.55;
      const h = Ls.reduce((a, L) => a + pH(L, 1.38), 0) + gap * (ps.length - 1); best = { Ls, h, gap, size };
      if (h <= maxH) break;
    }
    let yy = y; best.Ls.forEach(L => { yy += pBlock(ctx, L, x, yy, 1.38, col, col, align, w, 0) + best.gap; });
    return yy - best.gap;
  }
  const paraH = (ctx, body, w, maxH, o) => { o = o || {}; const ps = String(body || "").split("\n").map(t => t.trim()).filter(Boolean); if (!ps.length) return 0; const fam = o.fam || INTER; let size = o.max || 32, h = 0; for (; size >= (o.min || 22); size -= 2) { const Ls = ps.map((t, k) => pWrap(ctx, t, size, w, fam, 0, fam, k === 0 && !o.flat ? 700 : 400)); h = Ls.reduce((a, L) => a + pH(L, 1.38), 0) + size * 0.55 * (ps.length - 1); if (h <= maxH) break; } return h; };
  function bodyOf(f, s, o) { return f.body; }
  function badge(ctx, cx, cy, r, text, bg, fg) { ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); lit(ctx, text, cx - r, cy + r * 0.36, "600 " + Math.round(r * 0.95) + "px " + LABEL, fg, 0, "center", r * 2); }
  function pill2(ctx, text, x, y, h, bg, fg, font, padX, align, w) { setFont2(ctx, font); spacing(ctx, 2); const tw = ctx.measureText(text).width, pw = tw + padX * 2; const px = align === "center" ? x + (w - pw) / 2 : align === "right" ? x + w - pw : x; ctx.fillStyle = bg; rr(ctx, px, y, pw, h, h / 2); ctx.fill(); ctx.fillStyle = fg; ctx.fillText(text, px + padX, y + h * 0.66); spacing(ctx, 0); return px; }
  // the text of a slide for design templates: label (small caps), number, heading
  function df(s, o) { const f = tf(s, o); const num = /^\d{1,2}$/.test(String(s.kicker || "").trim()) ? pad2(s.kicker) : ""; const label = s.label ? sub(s.label, o) : (num ? "" : f.label); return { title: f.title, body: f.body, label, num, type: s.type, cover: s.type === "cover", cta: s.type === "cta", list: s.type === "list", topic: s.type === "topic" }; }

  // A. Joa studio: black and beige, condensed capitals with a serif accent, white cards
  T.joa = function (ctx, s, i, n, o, img) {
    const f = df(s, o), dark = f.cover || f.topic || f.list || (!f.cta && i % 2 === 0), bg = dark ? "#141010" : "#E9E2D8", ink = dark ? "#FFFFFF" : "#141010", acc = dark ? "#E3A0AC" : "#7A1228";
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = dark ? "rgba(255,255,255,.12)" : "rgba(20,16,16,.12)"; ctx.lineWidth = 2; ctx.strokeRect(36, 36, W - 72, H - 72);
    lit(ctx, "@" + (o.handle || "@honglemakeupartist").replace("@", "").toUpperCase(), 72, 84, "600 17px " + INTER, ink, 3); lit(ctx, counter(i, n), 72, 84, "600 17px " + INTER, ink, 3, "right", W - 144);
    if (i < n - 1) lit(ctx, "SWIPE →", 0, 1296, "600 17px " + INTER, ink, 4, "center", W);
    const mw = 900, x = 90;
    const T1 = { fam: ANTON, efam: SERIF, col: ink, em: acc, upper: true, ls: 1, lh: 1.02 };
    if (f.cover) {
      let y = 150; y += tb(ctx, f.title, x, y, mw, "center", { ...T1, max: 150, min: 70, lines: 4 }) + 40;
      const h = Math.max(380, Math.min(760, 1130 - y)); ph(ctx, img, 150, y, 780, h, 6, s, { own: 1 }); y += h + 34;
      if (f.body) tb(ctx, f.body, x, y, mw, "center", { fam: SERIF, efam: SERIF, col: ink, em: acc, max: 52, min: 34, lines: 2, wt: 400, lh: 1.1 });
    } else if (f.topic || f.list) {
      let y = 150; const label = (f.label || "").toUpperCase();
      if (f.num) badge(ctx, 72 + 28, y + 28, 28, String(+f.num), "#8A1F34", "#fff");
      lit(ctx, label, f.num ? 72 + 78 : 72, y + 36, "600 18px " + INTER, ink, 2);
      y += 100; y += tb(ctx, allEm(f.title), x, y, mw, "center", { fam: SERIF, efam: SERIF, col: acc, em: acc, max: 128, min: 70, lines: 3, lh: 1.04 }) + 34;
      if (img && f.topic) { ph(ctx, img, 72, y, 936, 300, 6, s, { own: 1 }); y += 334; }
      const items = (s.items || []).filter(Boolean).map((t, k) => (k + 1) + "   " + sub(t, o)).join("\n");
      const text = f.list ? (items || f.body) : f.body, cardH = Math.min(1210 - y, 640), pad = 40;
      const ph2 = paraH(ctx, text, 936 - pad * 2, cardH - pad * 2, { max: 34, min: 22, flat: f.list }), h = Math.max(160, ph2 + pad * 2);
      ctx.fillStyle = "#FBF8F3"; rr(ctx, 72, y, 936, h, 8); ctx.fill(); paras(ctx, text, 72 + pad, y + pad, 936 - pad * 2, cardH - pad * 2, "#2A2220", { max: 34, min: 22, flat: f.list });
    } else if (f.cta) {
      ctx.save(); ctx.beginPath(); ctx.arc(W / 2, 250, 84, 0, 7); ctx.clip(); if (img) cover(ctx, img, W / 2 - 84, 166, 168, 168, 0.25); else { ctx.fillStyle = "#B7A49A"; ctx.fillRect(0, 0, W, H); } ctx.restore();
      let y = 400; y += tb(ctx, f.title, x, y, mw, "center", { fam: SERIF, efam: SERIF, col: ink, em: acc, max: 104, min: 54, lines: 4, wt: 400 }) + 30;
      if (f.body) { y = paras(ctx, f.body, 150, y, 780, 300, "#3A302C", { max: 32, min: 24, align: "center", flat: true }) + 40; }
      pill2(ctx, (o.handle || "@honglemakeupartist"), 0, y, 74, "#141010", "#fff", "500 28px " + LABEL, 40, "center", W);
    } else {
      let y = 170; y += tb(ctx, f.title, x, y, mw, "center", { ...T1, max: 96, min: 54, lines: 4, fam: dark ? ANTON : SERIF, upper: dark, wt: 400 }) + 40;
      const hh = Math.min(640, 1130 - y - (f.body ? 160 : 0)); if (hh > 220) { ph(ctx, img, 190, y, 700, hh, 8, s, { own: 1 }); y += hh + 36; }
      if (f.body) paras(ctx, f.body, 150, y, 780, 1230 - y, ink, { max: 32, min: 24, align: "center" });
    }
  };

  // B. Maxxing: warm cream, tight serif, oxblood italics, round number badges, tilted photo collage
  T.maxxing = function (ctx, s, i, n, o, img) {
    const f = df(s, o), ink = "#141010", acc = "#7A1228"; ctx.fillStyle = "#F4F0E9"; ctx.fillRect(0, 0, W, H);
    lit(ctx, "Hong Le", 72, 76, "600 19px " + INTER, ink, 0); lit(ctx, o.handle || "@honglemakeupartist", 0, 76, "500 19px " + INTER, "#5A4D48", 0, "center", W); lit(ctx, counter(i, n), 72, 76, "500 19px " + INTER, "#5A4D48", 1, "right", W - 144);
    const mw = 880, x = 100, pics = allPhotos(o, img);
    if (f.cover) {
      let y = 150; y += tb(ctx, f.title, x, y, mw, "center", { fam: SERIF, efam: SERIF, col: ink, em: acc, max: 132, min: 70, lines: 4, lh: 1.0 }) + 24;
      if (f.body) tb(ctx, f.body, x, y, mw, "center", { fam: SERIF, efam: SERIF, col: acc, em: acc, max: 44, min: 30, lines: 1, lh: 1.1, wt: 400 });
      ph(ctx, pics[0], 330, 760, 560, 440, 4, s, { own: 1, shadow: 1 }); ph(ctx, pics[1], 60, 800, 280, 380, 4, s, { tilt: -6 }); ph(ctx, pics[2], 760, 830, 260, 360, 4, s, { tilt: 6 });
    } else if (f.topic || f.list) {
      let y = 150; if (f.num) badge(ctx, 100 + 30, y + 30, 30, String(+f.num), acc, "#fff");
      lit(ctx, (f.label || "").toUpperCase(), f.num ? 100 + 80 : 100, y + 38, "600 17px " + INTER, acc, 2);
      y += 110; y += tb(ctx, allEm(f.title), 100, y, mw, "left", { fam: SERIF, efam: SERIF, col: acc, em: acc, max: 136, min: 70, lines: 3, lh: 1.02 }) + 30;
      if (img && f.topic) { ph(ctx, img, 100, y, 880, 300, 4, s, { own: 1 }); y += 336; }
      const items = (s.items || []).filter(Boolean).map((t, k) => (k + 1) + "   " + sub(t, o)).join("\n");
      paras(ctx, f.list ? (items || f.body) : f.body, 100, y, 880, 1220 - y, "#2A2220", { max: 32, min: 22, flat: f.list });
    } else if (f.cta) {
      let y = 220; y += tb(ctx, f.title, x, y, mw, "center", { fam: SERIF, efam: SERIF, col: ink, em: acc, max: 118, min: 58, lines: 4, lh: 1.0 }) + 30;
      if (f.body) y = paras(ctx, f.body, 160, y, 760, 260, "#3A302C", { max: 32, min: 24, align: "center", flat: true }) + 40;
      pill2(ctx, o.handle || "@honglemakeupartist", 0, Math.min(y, 880), 74, "#141010", "#fff", "500 28px " + LABEL, 40, "center", W);
      ph(ctx, pics[0], 50, 950, 280, 340, 4, s, { tilt: -6 }); ph(ctx, pics[1], 750, 950, 280, 340, 4, s, { tilt: 5 });
    } else {
      let y = 170; y += tb(ctx, f.title, 100, y, mw, "left", { fam: SERIF, efam: SERIF, col: ink, em: acc, max: 112, min: 56, lines: 4, lh: 1.02 }) + 34;
      if (f.body) y = paras(ctx, f.body, 100, y, 880, 280, "#2A2220", { max: 34, min: 24, flat: true }) + 36;
      const hh = 1200 - y; if (hh > 220) ph(ctx, img, 100, y, 880, Math.min(hh, 620), 4, s, { own: 1, tilt: -1 });
    }
  };

  // C. Editorial: sand background, heavy serif, oxblood dot labels, full-photo cover and close
  T.editorial2 = function (ctx, s, i, n, o, img) {
    const f = df(s, o), ink = "#2A1712", acc = "#7A1228", full = f.cover || f.cta;
    if (full) { pPhoto(ctx, img, s, 0, 0, W, H); const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "rgba(20,10,8,.25)"); g.addColorStop(1, "rgba(20,10,8,.72)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); } else { ctx.fillStyle = "#F3EADF"; ctx.fillRect(0, 0, W, H); }
    const hi = full ? "#FFFFFF" : ink;
    lit(ctx, "HONG LE", 0, 76, "700 18px " + INTER, hi, 4, "center", W); lit(ctx, counter(i, n), 72, 76, "500 17px " + INTER, hi, 2, "right", W - 144);
    if (i < n - 1) { const t = f.cover ? "SWIPE →" : "SWIPE"; setFont2(ctx, "700 16px " + INTER); spacing(ctx, 3); const w = ctx.measureText(t).width + 44; ctx.fillStyle = full ? "#B8344A" : "#FFFFFF"; rr(ctx, W - 72 - w, 1240, w, 46, 23); ctx.fill(); ctx.fillStyle = full ? "#fff" : ink; ctx.fillText(t, W - 72 - w + 22, 1270); spacing(ctx, 0); }
    const mw = 900, x = 90, H1 = { fam: FRAUNCES, efam: FRAUNCES, wt: 800, col: hi, em: full ? "#F4B6C2" : acc, lh: 1.03 };
    if (f.cover) {
      let y = 560; const L = th(ctx, f.title, mw, { ...H1, max: 118, min: 60, lines: 4 }); y = Math.max(160, 1000 - L); y += tb(ctx, f.title, x, y, mw, "center", { ...H1, max: 118, min: 60, lines: 4 }) + 20;
      if (f.body) tb(ctx, f.body, x, y, mw, "center", { fam: FRAUNCES, efam: FRAUNCES, wt: 400, col: "#fff", em: "#fff", max: 46, min: 30, lines: 2, lh: 1.1 });
    } else if (f.cta) {
      let h = th(ctx, f.title, mw, { ...H1, max: 100, min: 54, lines: 4 }) + (f.body ? 40 + paraH(ctx, f.body, 800, 280, { max: 30, min: 22, flat: true }) : 0) + 130; let y = Math.max(150, 1180 - h);
      y += tb(ctx, f.title, x, y, mw, "center", { ...H1, max: 100, min: 54, lines: 4 }) + 30;
      if (f.body) y = paras(ctx, f.body, 140, y, 800, 280, "#F4ECE7", { max: 30, min: 22, align: "center", flat: true }) + 36;
      pill2(ctx, o.handle || "@honglemakeupartist", 0, y, 70, "#F3EADF", ink, "500 26px " + LABEL, 38, "center", W);
    } else if (f.topic || f.list) {
      let y = 160; ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(72 + 7, y + 11, 7, 0, 7); ctx.fill(); lit(ctx, (f.label || "").toUpperCase(), 72 + 26, y + 17, "700 16px " + INTER, acc, 2);
      y += 70; y += tb(ctx, allEm(f.title), 72, y, 936, "left", { fam: FRAUNCES, efam: FRAUNCES, wt: 700, col: ink, em: ink, max: 140, min: 70, lines: 3, lh: 1.0 }) + 30;
      if (img && f.topic) { ph(ctx, img, 72, y, 936, 320, 10, s, { own: 1 }); y += 356; }
      const items = (s.items || []).filter(Boolean).map((t, k) => (k + 1) + "   " + sub(t, o)).join("\n");
      paras(ctx, f.list ? (items || f.body) : f.body, 72, y, 936, 1210 - y, "#3A2A24", { max: 32, min: 22, flat: f.list });
    } else {
      let y = 170; y += tb(ctx, f.title, 72, y, 936, "left", { ...H1, max: 108, min: 56, lines: 5 }) + 30;
      if (f.body) y = paras(ctx, f.body, 72, y, 936, 260, "#4A3A34", { max: 34, min: 24, flat: true }) + 34;
      const hh = 1200 - y; if (hh > 220) ph(ctx, img, 72, y, 936, Math.min(hh, 600), 10, s, { own: 1 });
    }
  };

  // D. Workflow club: full-photo cover, then beige and maroon slides, heavy sans with serif accent, yellow pill
  T.workflow = function (ctx, s, i, n, o, img) {
    const f = df(s, o), light = !f.cover && !f.cta && i % 2 === 1, dark = !light; let ink, acc;
    if (f.cover) { pPhoto(ctx, img, s, 0, 0, W, H); const g = ctx.createLinearGradient(0, H * 0.3, 0, H); g.addColorStop(0, "rgba(14,8,8,0)"); g.addColorStop(1, "rgba(14,8,8,.85)"); ctx.fillStyle = "rgba(14,8,8,.18)"; ctx.fillRect(0, 0, W, H); ctx.fillStyle = g; ctx.fillRect(0, H * 0.3, W, H * 0.7); ink = "#FFFFFF"; acc = "#FFFFFF"; }
    else if (light) { ctx.fillStyle = "#E8DFD8"; ctx.fillRect(0, 0, W, H); ink = "#1B1214"; acc = "#1B1214"; }
    else { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#2C1115"); g.addColorStop(1, "#1E0B0E"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ink = "#F3E9E4"; acc = "#F3E9E4"; }
    lit(ctx, "HONG", 0, 66, "800 17px " + INTER, ink, 3, "center", W); lit(ctx, "LE", 0, 90, "800 17px " + INTER, ink, 3, "center", W); lit(ctx, counter(i, n, "/"), 72, 76, "500 15px " + INTER, ink, 1, "right", W - 144);
    if (i < n - 1) { const t = f.cover ? "SWIPE →" : "SWIPE"; setFont2(ctx, "700 15px " + INTER); spacing(ctx, 2); const w = ctx.measureText(t).width + 40; ctx.fillStyle = f.cover ? "#F6C84C" : light ? "#141010" : "#F3E9E4"; rr(ctx, W - 72 - w, 1246, w, 42, 21); ctx.fill(); ctx.fillStyle = f.cover ? "#141010" : light ? "#fff" : "#1B1214"; ctx.fillText(t, W - 72 - w + 20, 1272); spacing(ctx, 0); }
    const H1 = { fam: INTER, efam: SERIF, wt: 800, col: ink, em: acc, ls: -1.5, lh: 1.02 }, mw = 880, x = 100;
    if (f.cover) {
      const L = th(ctx, f.title, mw, { ...H1, max: 110, min: 54, lines: 4 }); let y = 1130 - L - (f.body ? 70 : 0); y += tb(ctx, f.title, x, y, mw, "center", { ...H1, max: 110, min: 54, lines: 4 }) + 24;
      if (f.body) tb(ctx, f.body, x, y, mw, "center", { fam: SERIF, efam: SERIF, col: "#fff", em: "#fff", max: 52, min: 32, lines: 1, wt: 400 });
    } else if (f.topic || f.list) {
      let y = 190; lit(ctx, (f.label || "").toUpperCase(), 0, y, "600 15px " + INTER, ink, 3, "center", W); y += 40;
      y += tb(ctx, allEm(f.title), x, y, mw, "center", { fam: SERIF, efam: SERIF, col: acc, em: acc, max: 112, min: 56, lines: 3, lh: 1.04 }) + 34;
      if (img && f.topic) { ph(ctx, img, 130, y, 820, 330, 6, s, { own: 1 }); y += 366; }
      const items = (s.items || []).filter(Boolean).map((t, k) => (k + 1) + "   " + sub(t, o)).join("\n");
      paras(ctx, f.list ? (items || f.body) : f.body, 130, y, 820, 1210 - y, ink, { max: 30, min: 22, align: "center", flat: f.list });
    } else if (f.cta) {
      const pics = allPhotos(o, img); ph(ctx, pics[0], 70, 190, 280, 380, 8, s, { tilt: -4, border: 8 }); ph(ctx, pics[1], 400, 150, 280, 400, 8, s, { border: 8 }); ph(ctx, pics[2], 730, 200, 280, 370, 8, s, { tilt: 4, border: 8 });
      let y = 680; y += tb(ctx, f.title, x, y, mw, "center", { ...H1, max: 96, min: 50, lines: 3 }) + 26;
      if (f.body) y = paras(ctx, f.body, 140, y, 800, 280, ink, { max: 30, min: 22, align: "center", flat: true }) + 30;
      pill2(ctx, o.handle || "@honglemakeupartist", 0, Math.min(y, 1150), 66, "#F6C84C", "#141010", "600 24px " + LABEL, 34, "center", W);
    } else {
      let y = 200; y += tb(ctx, f.title, x, y, mw, "center", { ...H1, max: 100, min: 52, lines: 4 }) + 34;
      const hh = Math.min(520, 1180 - y - (f.body ? 190 : 0)); if (hh > 220) { ph(ctx, img, 230, y, 620, hh, 8, s, { own: 1 }); y += hh + 34; }
      if (f.body) paras(ctx, f.body, 150, y, 780, 1230 - y, ink, { max: 30, min: 22, align: "center", flat: true });
    }
  };

  // E. Founders collage: deep maroon, white serif, tilted white-framed photos, cream Next button
  T.collage = function (ctx, s, i, n, o, img) {
    const f = df(s, o), pics = allPhotos(o, img), g = ctx.createRadialGradient(W / 2, H * 0.42, 60, W / 2, H * 0.5, 900); g.addColorStop(0, "#58101C"); g.addColorStop(1, "#14050A"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    lit(ctx, "hl", 72, 100, "italic 400 46px " + SERIF, "#F3E9E0", 0); lit(ctx, counter(i, n), 72, 84, "500 17px " + INTER, "#E3CFC6", 2, "right", W - 144);
    if (i < n - 1) pill2(ctx, "Next →", 0, 1228, 54, "#F3E9E0", "#2A1012", "600 20px " + INTER, 30, "center", W);
    const mw = 860, x = 110, H1 = { fam: SERIF, efam: SERIF, col: "#FFFFFF", em: "#F4B6C2", wt: 400, lh: 1.02 };
    if (f.cover) {
      let y = 170; y += tb(ctx, f.title, x, y, mw, "center", { ...H1, max: 128, min: 60, lines: 4 }) + 24;
      if (f.body) tb(ctx, f.body, x, y, mw, "center", { fam: INTER, efam: INTER, col: "#E3CFC6", em: "#E3CFC6", max: 28, min: 22, lines: 1, wt: 400 });
      ph(ctx, pics[0], 60, 760, 330, 420, 6, s, { tilt: -5, border: 10, own: 1 }); ph(ctx, pics[1], 400, 840, 290, 340, 6, s, { border: 10 }); ph(ctx, pics[2], 700, 720, 320, 440, 6, s, { tilt: 6, border: 10 });
    } else if (f.topic || f.list) {
      let y = 160; lit(ctx, (f.label || "").toUpperCase(), 0, y, "600 16px " + INTER, "#E3CFC6", 3, "center", W); y += 50;
      y += tb(ctx, allEm(f.title), x, y, mw, "center", { ...H1, max: 136, min: 64, lines: 3 }) + 30;
      if (img && f.topic) { ph(ctx, img, 190, y, 700, 330, 6, s, { own: 1, border: 8, tilt: -1.5 }); y += 380; }
      const items = (s.items || []).filter(Boolean).map((t, k) => (k + 1) + "   " + sub(t, o)).join("\n");
      paras(ctx, f.list ? (items || f.body) : f.body, 150, y, 780, 1200 - y, "#F3E9E0", { max: 30, min: 22, align: "center", flat: f.list });
    } else if (f.cta) {
      let y = 170; y += tb(ctx, f.title, x, y, mw, "center", { ...H1, max: 100, min: 52, lines: 4 }) + 24;
      if (f.body) y = paras(ctx, f.body, 150, y, 780, 230, "#F3E9E0", { max: 28, min: 20, align: "center", flat: true }) + 28;
      pill2(ctx, o.handle || "@honglemakeupartist", 0, y, 66, "#F3E9E0", "#2A1012", "600 24px " + LABEL, 34, "center", W);
      ph(ctx, pics[0], 70, 930, 320, 290, 6, s, { tilt: -5, border: 10, own: 1 }); ph(ctx, pics[1], 690, 920, 320, 300, 6, s, { tilt: 5, border: 10 });
    } else {
      let y = 170; y += tb(ctx, f.title, x, y, mw, "center", { ...H1, max: 112, min: 56, lines: 4 }) + 30;
      if (f.body) y = paras(ctx, f.body, 150, y, 780, 220, "#E3CFC6", { max: 30, min: 22, align: "center", flat: true }) + 36;
      const hh = 1190 - y; if (hh > 220) ph(ctx, img, 250, y, 580, Math.min(hh, 520), 6, s, { own: 1, border: 10, tilt: -1.5 });
    }
  };

  // F. iPhone notes: blurred photo, white Notes card, yellow highlighter on the accent words
  T.notes = function (ctx, s, i, n, o, img) {
    const f = df(s, o); const dispo = f.cover ? 0 : 1;
    if (f.cover) { pPhoto(ctx, img, s, 0, 0, W, H); ctx.fillStyle = "rgba(20,12,10,.14)"; ctx.fillRect(0, 0, W, H); } else blurBg(ctx, img, 0.34);
    const cw = 900, cx = 90, pad = 48, ink = "#111111";
    const TT = { fam: INTER, efam: INTER, wt: 800 };
    const titleText = f.title, bodyText = f.list ? ((s.items || []).filter(Boolean).map((t, k) => (k + 1) + "   " + sub(t, o)).join("\n") || f.body) : f.body;
    const Lt = pFit(ctx, allEmIf(titleText, f), f.cover ? 76 : 70, 36, cw - pad * 2, 4, INTER, -0.5, INTER, 800);
    const bh = bodyText ? paraH(ctx, bodyText, cw - pad * 2, 560, { max: 34, min: 20, flat: f.list }) : 0;
    const head = 120 + (f.label ? 44 : 0);
    const ch = head + pH(Lt, 1.16) + (bodyText ? 26 + bh : 0) + pad;
    const cy = f.cover ? 90 : Math.max(120, (H - ch) / 2 - 10);
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.4)"; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20; ctx.fillStyle = "#FFFFFF"; rr(ctx, cx, cy, cw, ch, 38); ctx.fill(); ctx.restore();
    lit(ctx, "‹ Notes", cx + pad, cy + 62, "500 28px " + INTER, "#D99A00", 0);
    ctx.strokeStyle = "#D99A00"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx + cw - pad - 14, cy + 52, 15, 0, 7); ctx.stroke(); [-7, 0, 7].forEach(d => { ctx.fillStyle = "#D99A00"; ctx.beginPath(); ctx.arc(cx + cw - pad - 14 + d, cy + 52, 2.2, 0, 7); ctx.fill(); });
    lit(ctx, (o.handle || "@honglemakeupartist") + " · " + (i + 1) + "/" + n, cx, cy + 104, "400 19px " + INTER, "#8A8A8E", 0, "center", cw);
    let y = cy + 140; if (f.label) { lit(ctx, sub(f.label, o), cx + pad, y + 10, "500 22px " + INTER, "#6B6B70", 0); y += 44; }
    // highlighted title
    Lt.lines.forEach((ln, k) => {
      let px = cx + pad; const by = y + k * Lt.size * 1.16;
      ln.words.forEach(wd => { wd.segs.forEach(([t, em]) => { ctx.font = Lt.f(em).replace("italic ", ""); const w = ctx.measureText(t).width; if (em) { ctx.fillStyle = "#FFE45C"; ctx.fillRect(px - 4, by + Lt.size * 0.12, w + 8, Lt.size * 1.0); } ctx.fillStyle = ink; ctx.fillText(t, px, by + Lt.size * 0.86); px += w; }); px += Lt.sw; });
    });
    y += pH(Lt, 1.16);
    if (bodyText) { y += 26; paras(ctx, bodyText, cx + pad, y, cw - pad * 2, 560, "#1D1D1F", { max: 34, min: 20, flat: f.list }); }
  };
  const allEmIf = (t, f) => t;

  function draw(ctx, lookId, slides, i, o) {
    o = o || {};
    if (T[lookId]) { const s = slides[i]; const img = s.photo && o.photo ? o.photo(s.photo) : null; ctx.save(); ctx.textBaseline = "alphabetic"; ctx.textAlign = "left"; T[lookId](ctx, s, i, slides.length, o, img); ctx.restore(); return; }
    if (lookId === "kit") return drawKit(ctx, slides, i, o);
    const s = slides[i], n = slides.length, sc = SCHEME[lookId] || SCHEME.linen;
    const photoLook = lookId === "studio" || lookId === "box" || lookId === "feed";
    const img = s.photo && o.photo ? o.photo(s.photo) : null;
    ctx.save(); ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";

    // background
    let panel = 0;
    if (photoLook) {
      if (img) cover(ctx, img, 0, 0, W, H, s.fy == null ? 0.3 : s.fy, s.zoom, s.fx);
      else { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#C7B9B2"); g.addColorStop(1, "#8D7A71"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
      ctx.fillStyle = lookId === "box" ? "rgba(20,16,16,.12)" : lookId === "feed" ? "rgba(34,24,22," + (s.wash == null ? 0.3 : s.wash) + ")" : "rgba(20,16,16,.34)"; ctx.fillRect(0, 0, W, H);
      if (lookId === "studio" || lookId === "feed") { const g = ctx.createLinearGradient(0, H * 0.3, 0, H); g.addColorStop(0, "rgba(10,8,8,0)"); g.addColorStop(1, lookId === "feed" ? "rgba(10,8,8,.7)" : "rgba(10,8,8,.62)"); ctx.fillStyle = g; ctx.fillRect(0, H * 0.3, W, H * 0.7); }
    } else {
      ctx.fillStyle = sc.bg; ctx.fillRect(0, 0, W, H);
      if (img) { panel = 620; cover(ctx, img, 0, 0, W, panel, 0.28); if (lookId === "oxblood") { ctx.fillStyle = "rgba(61,13,13,.28)"; ctx.fillRect(0, 0, W, panel); } }
    }

    // text
    const leftFeed = lookId === "feed" && s.align === "left";
    const align = photoLook && !leftFeed ? "center" : "left";
    const tw = leftFeed ? 700 : photoLook ? (lookId === "box" ? 800 : 860) : W - 192;
    const x0 = leftFeed ? 96 : photoLook ? (W - tw) / 2 : 96;
    const parts = []; let total = 0;
    const gap = (a, b) => b;
    if (s.quote) { parts.push({ kind: "quote", h: 96 }); total += 96; }
    const kick = sub(s.kicker, o);
    if (kick) {
      if (s.type === "point" && isNum(kick)) { parts.push({ kind: "num", h: 96, text: pad2(kick) }); total += 96 + 6; }
      else { parts.push({ kind: "label", h: 30, text: kick.toUpperCase() }); total += 30 + 30; }
    }
    const tcfg = { cover: [132, 76, 6], point: [100, 62, 5], list: [86, 58, 3], cta: [116, 66, 5] }[s.type] || [100, 62, 5];
    const avail = photoLook ? 760 : (panel ? 420 : 780);
    const title = fit(ctx, sub(s.title, o), tcfg[0], tcfg[1], tw - (lookId === "box" ? 0 : 0), tcfg[2], avail * 0.62, HEAD, 400, 1.04);
    title.color = sc.ink; parts.push({ kind: "title", p: title, h: title.h }); total += title.h;
    if (s.underline) { parts.push({ kind: "brush", h: 40 }); total += 40; }
    if (s.paras && s.paras.length) {
      s.paras.forEach((t, ix) => { const p = fit(ctx, sub(t, o), 62, 38, tw, 5, 400, HEAD, 400, 1.14); p.color = sc.ink; total += 34; parts.push({ kind: "gap", h: 34 }); parts.push({ kind: "para", p, h: p.h }); total += p.h; });
    } else if (s.type === "list") {
      const items = (s.items || []).filter(Boolean).slice(0, 6);
      total += 36; parts.push({ kind: "gap", h: 36 });
      items.forEach(t => { parts.push({ kind: "item", text: sub(t, o), h: 80 }); total += 80; });
    } else if (s.body) {
      const bsize = s.type === "cover" ? 38 : 42;
      const body = fit(ctx, sub(s.body, o), bsize, 30, tw, 7, 420, BODY, 300, 1.5);
      body.color = sc.body; total += 34; parts.push({ kind: "gap", h: 34 }); parts.push({ kind: "body", p: body, h: body.h }); total += body.h;
    }
    if (s.pill) { total += 30; parts.push({ kind: "gap", h: 30 }); parts.push({ kind: "pill", h: 76 }); total += 76; }
    const pad = lookId === "box" ? 56 : 0;
    let y;
    if (photoLook) y = lookId === "box" ? (H - 150 - total - pad * 2) : lookId === "feed" ? (s.pos === "top" ? 170 : s.pos === "mid" ? Math.max(150, (H - total) / 2 - 20) : H - 170 - total) : (H - 190 - total);
    else if (panel) y = panel + 64;
    else y = Math.max(170, (H - 90 - 170 - total) / 2 + 150);
    if (lookId === "box") {
      const bw = tw + pad * 2, bx = (W - bw) / 2, by = y - pad;
      ctx.fillStyle = sc.box; ctx.fillRect(bx, by, bw, total + pad * 2);
    }
    parts.forEach(pt => {
      if (pt.kind === "num") {
        setFont(ctx, HEAD, 96, 400, "italic"); ctx.fillStyle = sc.em; spacing(ctx, 0);
        const w = ctx.measureText(pt.text).width; ctx.fillText(pt.text, align === "center" ? x0 + (tw - w) / 2 : x0, y + 78); y += pt.h + 6;
      } else if (pt.kind === "label") {
        setFont(ctx, LABEL, 26, 500); spacing(ctx, 5); ctx.fillStyle = sc.label;
        const w = ctx.measureText(pt.text).width; ctx.fillText(pt.text, align === "center" ? x0 + (tw - w) / 2 : x0, y + 24); spacing(ctx, 0); y += pt.h + 30;
      } else if (pt.kind === "title") { drawLines(ctx, pt.p, x0, y, tw, align, sc, HEAD, 400); y += pt.h; }
      else if (pt.kind === "body") { drawLines(ctx, pt.p, x0, y, tw, align, sc, BODY, 300); y += pt.h; }
      else if (pt.kind === "gap") { y += pt.h; }
      else if (pt.kind === "para") { drawLines(ctx, pt.p, x0, y, tw, align, sc, HEAD, 400); y += pt.h; }
      else if (pt.kind === "quote") { setFont(ctx, HEAD, 170, 400, "normal"); ctx.fillStyle = sc.em; const w = ctx.measureText("\u201C").width; ctx.fillText("\u201C", align === "center" ? x0 + (tw - w) / 2 : x0, y + 130); y += pt.h; }
      else if (pt.kind === "brush") { ctx.save(); ctx.strokeStyle = sc.em; ctx.lineCap = "round"; ctx.lineWidth = 9; ctx.globalAlpha = 0.9; const cx0 = leftFeed ? x0 : x0 + tw * 0.28, cx1 = leftFeed ? x0 + tw * 0.5 : x0 + tw * 0.72, by = y + 20; ctx.beginPath(); ctx.moveTo(cx0, by + 4); ctx.quadraticCurveTo((cx0 + cx1) / 2, by - 8, cx1, by + 2); ctx.stroke(); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx0 + 40, by + 12); ctx.quadraticCurveTo((cx0 + cx1) / 2, by + 4, cx1 - 30, by + 10); ctx.stroke(); ctx.restore(); y += pt.h; }
      else if (pt.kind === "pill") { const t = o.handle || "@honglemakeupartist"; setFont(ctx, LABEL, 34, 500); spacing(ctx, 1); const w = ctx.measureText(t).width + 70; const px = x0 + (tw - w) / 2; ctx.fillStyle = sc.em; ctx.beginPath(); ctx.roundRect(px, y, w, 64, 32); ctx.fill(); ctx.fillStyle = "#2A1A1A"; ctx.fillText(t, px + 35, y + 43); spacing(ctx, 0); y += pt.h; }
      else if (pt.kind === "item") {
        const idx = parts.filter(q => q.kind === "item").indexOf(pt) + 1;
        ctx.strokeStyle = sc.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + tw, y); ctx.stroke();
        setFont(ctx, HEAD, 44, 400, "italic"); ctx.fillStyle = sc.em; spacing(ctx, 0); ctx.fillText(String(idx), x0, y + 54);
        setFont(ctx, BODY, 38, 400); ctx.fillStyle = sc.ink; ctx.fillText(pt.text, x0 + 64, y + 52); y += pt.h;
      }
    });

    // footer
    setFont(ctx, LABEL, 24, 500); spacing(ctx, 2); ctx.fillStyle = sc.foot;
    ctx.fillText(o.handle || "@honglemakeupartist", 96, 1262);
    const right = i === 0 ? "SWIPE  →" : `${i + 1} / ${n}`; const rw = ctx.measureText(right).width; ctx.fillText(right, W - 96 - rw, 1262);
    spacing(ctx, 0);
    ctx.restore();
  }
  function pad2(s) { return String(s).trim().padStart(2, "0"); }

  window.Engine = { W, H, LOOKS, draw, plain, sub, FONTS: ["400 40px Anton", "800 40px Fraunces", "700 40px Fraunces", "800 40px Inter", "600 40px Inter", "400 40px Inter", "700 40px Caveat", "400 40px Belleza", "italic 400 40px 'Playfair Display'", "400 40px 'Instrument Serif'", "italic 400 40px 'Instrument Serif'", "300 40px Lato", "400 40px Lato", "500 40px Jost"] };
})();

/* Slide renderer: draws one 1080x1350 carousel slide on a canvas. Four looks from Hong's brand kit and posted feed. */
(() => {
  "use strict";
  const W = 1080, H = 1350;
  const C = { oxblood: "#5B0612", linen: "#F6F3ED", ink: "#141010", charcoal: "#4A4444", blush: "#F4B6C2" };
  const HEAD = "'Instrument Serif','Cormorant Garamond',Georgia,serif";
  const BODY = "'Lato','Helvetica Neue',Arial,sans-serif";
  const LABEL = "'Jost','Helvetica Neue',Arial,sans-serif";

  const LOOKS = [
    { id: "linen", name: "Linen", sub: "Light and editorial, one oxblood word" },
    { id: "oxblood", name: "Oxblood", sub: "Deep red, her signature colour" },
    { id: "studio", name: "Studio photo", sub: "Full-bleed photo, white serif text" },
    { id: "box", name: "Photo and box", sub: "Black text box over your photo" },
    { id: "feed", name: "Hong's feed", sub: "Her posted style: dark photo, white serif, blush accents" }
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

  function draw(ctx, lookId, slides, i, o) {
    o = o || {};
    const s = slides[i], n = slides.length, sc = SCHEME[lookId] || SCHEME.linen;
    const photoLook = lookId === "studio" || lookId === "box" || lookId === "feed";
    const img = s.photo && o.photo ? o.photo(s.photo) : null;
    ctx.save(); ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";

    // background
    let panel = 0;
    if (photoLook) {
      if (img) cover(ctx, img, 0, 0, W, H, s.fy == null ? 0.3 : s.fy, s.zoom, s.fx);
      else { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#C7B9B2"); g.addColorStop(1, "#8D7A71"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
      ctx.fillStyle = lookId === "box" ? "rgba(20,16,16,.12)" : lookId === "feed" ? "rgba(34,24,22," + (s.wash == null ? 0.38 : s.wash) + ")" : "rgba(20,16,16,.34)"; ctx.fillRect(0, 0, W, H);
      if (lookId === "studio" || lookId === "feed") { const g = ctx.createLinearGradient(0, H * 0.3, 0, H); g.addColorStop(0, "rgba(10,8,8,0)"); g.addColorStop(1, lookId === "feed" ? "rgba(10,8,8,.8)" : "rgba(10,8,8,.62)"); ctx.fillStyle = g; ctx.fillRect(0, H * 0.3, W, H * 0.7); }
    } else {
      ctx.fillStyle = sc.bg; ctx.fillRect(0, 0, W, H);
      if (img) { panel = 620; cover(ctx, img, 0, 0, W, panel, 0.28); if (lookId === "oxblood") { ctx.fillStyle = "rgba(61,13,13,.28)"; ctx.fillRect(0, 0, W, panel); } }
    }

    // text
    const align = photoLook ? "center" : "left";
    const tw = photoLook ? (lookId === "box" ? 800 : 860) : W - 192;
    const x0 = photoLook ? (W - tw) / 2 : 96;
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
    if (s.type === "list") {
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
    if (photoLook) y = lookId === "box" ? (H - 150 - total - pad * 2) : lookId === "feed" ? (s.top ? 150 : H - 170 - total) : (H - 190 - total);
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
      else if (pt.kind === "quote") { setFont(ctx, HEAD, 170, 400, "normal"); ctx.fillStyle = sc.em; const w = ctx.measureText("\u201C").width; ctx.fillText("\u201C", align === "center" ? x0 + (tw - w) / 2 : x0, y + 130); y += pt.h; }
      else if (pt.kind === "brush") { ctx.save(); ctx.strokeStyle = sc.em; ctx.lineCap = "round"; ctx.lineWidth = 9; ctx.globalAlpha = 0.9; const cx0 = x0 + tw * 0.28, cx1 = x0 + tw * 0.72, by = y + 20; ctx.beginPath(); ctx.moveTo(cx0, by + 4); ctx.quadraticCurveTo((cx0 + cx1) / 2, by - 8, cx1, by + 2); ctx.stroke(); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx0 + 40, by + 12); ctx.quadraticCurveTo((cx0 + cx1) / 2, by + 4, cx1 - 30, by + 10); ctx.stroke(); ctx.restore(); y += pt.h; }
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

  window.Engine = { W, H, LOOKS, draw, plain, sub, FONTS: ["400 40px 'Instrument Serif'", "italic 400 40px 'Instrument Serif'", "300 40px Lato", "400 40px Lato", "500 40px Jost"] };
})();

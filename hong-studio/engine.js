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
    { id: "kit", name: "Brand kit", sub: "Linen, oxblood and champagne from her brand kit" },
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

  function draw(ctx, lookId, slides, i, o) {
    o = o || {};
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

  window.Engine = { W, H, LOOKS, draw, plain, sub, FONTS: ["400 40px Belleza", "italic 400 40px 'Playfair Display'", "400 40px 'Instrument Serif'", "italic 400 40px 'Instrument Serif'", "300 40px Lato", "400 40px Lato", "500 40px Jost"] };
})();

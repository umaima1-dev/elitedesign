(() => {
"use strict";
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const E = window.Engine, H = window.HONG;
const KEY = "hong-studio-v1";
const st = { look: "maxxing", slides: [], sel: 0, keyword: "ULTIMATE", handle: "@honglemakeupartist", photos: {}, lastCarouselText: "", hooks: [] };
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {}
const defKws = () => H.keywords.map(k => ({ word: k.word, live: !!k.live }));
const cfg = { voice: saved.voice || H.voice, facts: saved.facts || H.facts, kws: Array.isArray(saved.kws) ? saved.kws : (saved.live ? H.keywords.map(k => ({ word: k.word, live: !!saved.live[k.word] })) : defKws()) };
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} };

/* ---------- Claude access (same pattern as the reference page) ---------- */
let sampleFn = null, sampleWhy = "";
const samplePromise = (async () => {
  if (!window.claude) { sampleWhy = "no-claude"; return null; }
  try { const s = await window.claude.use("sample"); if (!s) sampleWhy = "null"; return s; } catch (e) { sampleWhy = "err"; return null; }
})();
async function ready() { if (!sampleFn) sampleFn = await samplePromise; return !!sampleFn; }
async function ask(prompt, o) {
  if (!(await ready())) throw { code: "no_claude" };
  return sampleFn.json(prompt, Object.assign({ modelTier: "default" }, o || {}));
}
function errText(e) {
  const c = (e && (e.code || e.name || e.message)) || "";
  if (c === "no_claude") return "Writing needs Claude, and this page cannot reach it here. Click Duplicate (top right), then open your copy. It runs on your own Claude plan.";
  if (/rate/i.test(c)) return "Claude is busy or you hit a limit. Wait a minute and try again.";
  if (/not_granted/i.test(c)) return "You need to allow this page to use Claude when it asks. Try again and click Allow.";
  if (/disabled/i.test(c)) return "Claude calls are switched off for this page. Duplicate it and use your copy.";
  return "That did not work (" + (c || "unknown error") + "). Try again.";
}
function msg(id, text, err) { const m = $("#" + id); m.className = "msg" + (text ? " on" : "") + (err ? " err" : ""); m.textContent = text || ""; }
async function run(btn, msgId, fn) {
  const label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span>Writing…'; msg(msgId, "");
  try { await fn(); } catch (e) { msg(msgId, errText(e), true); console.error(e); }
  btn.disabled = false; btn.innerHTML = label;
}

/* ---------- Prompts ---------- */
const liveKw = () => cfg.kws.filter(k => k.live);
const RULES = `HARD RULES
- Write as Hong, first person, in the voice below. Australian English. Prices in AUD.
- Never invent client stories, results, statistics, prices, dates, product names or testimonials. Where a fact is needed and was not given, write [CONFIRM: what is needed].
- Never use the phrase "most people". Never use em dashes. No corporate marketing words.
- Never frame Asian eyes or features as a defect. Eyelid tape is a choice.
- Never sell bridal bookings. Do not quote a price unless it was typed in the request.
- Only use these comment keywords (links are live): ${liveKw().map(k => k.word).join(", ") || "none"}. Use one keyword at most per piece.`;
const base = () => `${cfg.voice}\n\nFACTS YOU MAY USE\n${cfg.facts}\n\n${RULES}`;
const COVERS = H.covers.map(c => "- " + c).join("\n");

function carouselPrompt(o) {
  const shapes = {
    teach: "Reframe and teach. Cover names a permission or a reframe. Then her own admission, the concrete symptoms, the truth that tutorials were not made for her features, why less lid space changes placement, then 2 to 5 named techniques. Last slide reassures, introduces her and asks for a follow and a share.",
    story: "Personal story. Where she was, the fear in quotes (\"I genuinely thought makeup just didn't suit me\"), the concrete symptoms, the cause (tutorials made on other faces), the turn (different does not mean less beautiful), permission for the reader. Last slide is a gentle close with a share ask (send this to someone who felt this too). Use only details given in the topic, never invent her history.",
    intro: "Intro for new followers. Cover speaks to someone who does not follow her yet. Who she helps, the reframe, what she teaches, then follow, save, share.",
    offer: "Offer. Name the doubt the reader has, picture the outcome, what is included as a list, then the comment keyword. Use only offer details given below."
  }[o.type] || ("Custom type chosen by Hong: " + (o.otherType || "her choice, pick the shape that fits the topic best") + ". Keep her voice, the reframe and the slide rules below.");
  return `${base()}

REAL COVER LINES THAT WORKED FOR HER (copy the shapes, do not copy the words)
${COVERS}

TASK
Write a ${o.count}-slide Instagram carousel for Hong.
Topic: ${o.topic || "(pick the strongest topic from her voice: the reframe that it was never their eyes)"}
Shape: ${shapes}
Goal: ${o.goal}
${o.type === "offer" ? "Offer details: " + (o.offer || "none given, so use [CONFIRM: price and deadline]") : ""}
Keyword for the last slide: ${o.keyword === "none" ? "none, ask for a follow and a share" : o.keyword}

${templateBlock(o.template)}
SLIDE RULES
- 8 to 40 words per slide, never over 45. Short lines.
- Slide 1 type "cover": a big headline only, no body. Last slide type "cta".
- Technique slides give one action in the imperative plus the reason in one clause.
- Middle slides use type "point" with kicker as a two digit number ("01"), or type "list" with 3 to 5 short items.
- In every title put *stars* round exactly one accent word. No emoji on slides.
- Each slide has a photo_note: one short line describing a clean photo Hong should use (a shot of her, a close-up of an eye, brush at the lid, behind the scenes).

Return JSON only: {"slides":[{"type":"cover|point|topic|list|cta","kicker":"","label":"","title":"","body":"","items":[],"photo_note":""}]}`;
}
function templateBlock(id) {
  const t = E.LOOKS.find(l => l.id === id); if (!t || t.group !== "design") return "";
  return `DESIGN TEMPLATE CHOSEN: ${t.name}. Write the slides to fit this design.
${t.recipe}
Slide types: "cover" (headline in title, optional short subline in body), "point" (a statement in title, one or two short lines in body, optional photo), "topic" (kicker is a two digit number like "01", label is a short question or section name, title is a one to four word heading, body is a bold lead sentence on the first line then one or two short paragraphs separated by a new line), "list" (title plus 3 to 5 items), "cta" (title, body with the follow and share ask).
Use "topic" slides for the main teaching points and keep the cover and close as described.
`;
}
function captionPrompt(o) {
  return `${base()}

CAPTION TYPES (pick the closest one${o.type.startsWith("custom: ") ? ", or follow this custom type Hong typed: " + o.type.slice(8) : (o.type !== "auto" ? ": use " + o.type : "")})
- intro: new-follower intro. "Hi I'm Hong and if you're seeing this you're not following me yet." Who she helps, the reframe in two lines, follow, save, share.
- teach: reframe and teach. Hook naming the frustration, two or three symptoms, "it's not you, it's the technique", two to five named techniques, a question, follow/save/share.
- story: personal story. Where she was, the fear in quotes, what helped, kindness to past Hong, permission for the reader, a closing line and a question.
- tape demo: eyelid taping reel. One line on the eye shape, "Can you see the difference?", what the tape does (lift, space, symmetry), a not-just-for-Asian-eyes line if it fits, keyword CTA naming the tape used.
- proof: proof reel. Two to four short lines about what happened and why it matters, one line of teaching, keyword CTA.
- offer: name the doubt, picture the outcome, offer in ✨ bullets, price and deadline only if given, keyword CTA.

STRUCTURE
Hook line that speaks to one reader or names one frustration. Short one or two sentence paragraphs with blank lines. The reframe that blames the education, not the eyes. One call to action only. Three to five lowercase hashtags at the end from: #asianmakeup #asianmakeupartist #asianmakeupeducation #asianmakeuptutorial #hoodedeyemakeup #monolidmakeup #asianbridalmakeup #makeupeducation #onlinemakeupschool. One to four emoji in total.
Reels: 60 to 220 words. Carousels: 120 to 320 words. Never repeat slide text word for word, add what the slides could not fit.

TASK
Format: ${o.format}
Keyword: ${o.keyword === "none" ? "none, ask for a follow, save or share" : o.keyword}
${o.offer ? "Offer details: " + o.offer : ""}
Content to write the caption for:
"""
${o.src}
"""

Return JSON only: {"type_used":"","versions":[{"label":"A (her usual tone)","caption":""},{"label":"B (shorter, punchier)","caption":""}],"confirm":["things Hong must check before posting, such as a price, date or link"]}`;
}
function hooksPrompt(o) {
  return `${base()}

HOOK FORMULAS (from her best performing posts)
1. Permission: "I wish more Asian women knew this… You were NEVER the problem."
2. Why it fails on you: "This is why makeup looks good on others but not on you."
3. Call-out: "I hate to be the one to tell you this, but…"
4. Teaching backwards: "I teach Asian eye makeup backwards. And once you understand why…"
5. Concrete symptom: the eyeshadow disappears when you open your eyes, panda eyes by midday.
6. Own admission: "For years I thought I was bad at makeup."
7. Question repetition: "How many times have you…? How many times have you…?"
8. Reframe: "It's not that you're doing it wrong. You were never taught how to place it for your features."
9. Story opener: a short, true-feeling moment from her life (only if it is not an invented fact, otherwise use [CONFIRM:]).
10. Insider: "IYKYK" or "your hooded eye friend".
(Also strong for reels: POV split, "What I see as a makeup artist vs what my Asian client sees", 3.88M plays.)

TASK
Write 10 reel hooks, one per formula in order, for this idea.
Idea: ${o.topic}
Audience: ${o.aud}
Each hook is what appears as the first line on screen and what she says in the first 3 seconds. Under 18 words each.

Return JSON only: {"hooks":[{"formula":"short name","hook":""}]}`;
}
function scriptPrompt(o) {
  const fmt = {
    pov: "POV text on screen. Short stacked fragments on screen over footage, almost no talking, trending-audio friendly.",
    talk: "Talking to camera. Warm, direct, one person on the other side of the lens. 30 to 45 seconds.",
    tut: "Tutorial with voiceover. One technique shown step by step, each step an imperative plus the reason.",
    proof: "Proof reel. A model or client reaction, what happened, one line of teaching, keyword CTA.",
    react: "Reaction demo (her most common reel). On-screen text only over footage of a model before and after eyelid tape. Beat one is a POV or question line, then the tape going on, then the model's first reaction (leave her words as [CONFIRM: model's real reaction]), then a not-just-for-Asian-eyes or choice line, then a keyword CTA."
  }[o.fmt] || ("Custom format chosen by Hong: " + (o.fmtOther || "her choice") + ". Keep her voice and the beat rules.");
  return `${base()}

TASK
Write a Reel script for Hong from this hook.
Hook: ${o.hook}
Idea: ${o.topic}
Audience: ${o.aud}
Format: ${fmt}
Beats: 5 to 8, total 20 to 40 seconds. Beat one is the hook. The last beat is one CTA (follow, save, share or a keyword: ${liveKw().map(k => k.word).join(", ") || "none"}). For any shot that would need a real client or result, say [CONFIRM: ...] instead of inventing it.

Return JSON only: {"title":"","beats":[{"time":"0-3s","on_screen":"","say":"","shot":""}],"caption_starter":"the first two lines of the caption"}`;
}
function slideEditPrompt(slide, instr, all) {
  return `${base()}

Here is the whole carousel so far:
${all}

Rewrite only slide ${st.sel + 1}. Instruction: ${instr}
Current slide: ${JSON.stringify(slide)}
Keep one *accent* word in the title, 8 to 40 words in total, same type unless the instruction says otherwise.
Return JSON only: {"type":"cover|point|list|cta","kicker":"","title":"","body":"","items":[],"photo_note":""}`;
}

/* ---------- Helpers ---------- */
const copy = async (text, btn) => {
  try { await navigator.clipboard.writeText(text); } catch (e) { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch (_) {} t.remove(); }
  if (btn) { const o = btn.textContent; btn.textContent = "Copied"; setTimeout(() => btn.textContent = o, 1200); }
};
const el = (tag, attrs, html) => { const n = document.createElement(tag); Object.entries(attrs || {}).forEach(([k, v]) => k === "class" ? n.className = v : n.setAttribute(k, v)); if (html != null) n.innerHTML = html; return n; };
/* Every dropdown gets an "Other" option with a text box, so nothing is fixed. */
const OTHER = "__other__";
function addOther(sel) {
  if (!sel.querySelector('option[value="' + OTHER + '"]')) sel.appendChild(new Option("Other (type your own)", OTHER));
  let inp = document.getElementById(sel.id + "-o");
  if (!inp) {
    inp = el("input", { type: "text", id: sel.id + "-o", placeholder: "Type your own", style: "display:none;margin-top:8px" });
    sel.insertAdjacentElement("afterend", inp);
    sel.addEventListener("change", () => { inp.style.display = sel.value === OTHER ? "block" : "none"; if (sel.value === OTHER) inp.focus(); });
  }
  inp.style.display = sel.value === OTHER ? "block" : "none";
}
const val = id => { const s = $("#" + id); return s.value === OTHER ? ($("#" + id + "-o").value.trim() || "") : s.value; };
const kwVal = id => { const v = val(id); return v === "none" || !v ? "none" : (isOther(id) ? v.replace(/[^A-Za-z0-9]/g, "").toUpperCase() || "none" : v); };
const isOther = id => $("#" + id).value === OTHER;
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const noBan = s => String(s || "").replace(/most people/gi, "most makeup artists").replace(/—/g, ",");
function cleanSlides(arr, count) {
  return (arr || []).slice(0, 14).map((s, i, a) => ({
    type: ["cover", "point", "topic", "list", "cta"].includes(s.type) ? s.type : (i === 0 ? "cover" : i === a.length - 1 ? "cta" : "point"),
    kicker: noBan(s.kicker), label: noBan(s.label), title: noBan(s.title), body: noBan(s.body),
    items: (s.items || []).map(noBan), photo_note: noBan(s.photo_note), photo: ""
  }));
}
const slidesAsText = () => st.slides.map((s, i) => `Slide ${i + 1} (${s.type}): ${E.plain(s.title)}${s.body ? "\n" + E.plain(s.body) : ""}${s.items && s.items.length ? "\n" + s.items.join("\n") : ""}`).join("\n\n");
function kwOptions(sel, withNone) {
  sel.innerHTML = (withNone ? '<option value="none">No keyword (follow or save)</option>' : "") + liveKw().map(k => `<option value="${esc(k.word)}">${esc(k.word)}</option>`).join("");
  addOther(sel);
}

/* ---------- Tabs ---------- */
$$(".tab").forEach(b => b.onclick = () => {
  $$(".tab").forEach(x => x.classList.toggle("on", x === b));
  $$(".page").forEach(p => p.classList.toggle("on", p.id === "p-" + b.dataset.tab));
});
{ const c = $("#c-count"); for (let n = 5; n <= 12; n++) c.add(new Option(n + " slides", n, false, n === 9)); }
function refreshKw() { kwOptions($("#c-kw"), true); kwOptions($("#k-kw"), true); const k = $("#c-kw"); if (liveKw()[0] && !k.dataset.set) { k.value = "none"; } }
refreshKw();
{ ["c-count", "c-type", "c-goal", "k-format", "k-type", "h-aud", "h-fmt"].forEach(id => addOther($("#" + id))); }
$("#c-type").onchange = () => { $("#c-offerwrap").style.display = $("#c-type").value === "offer" ? "block" : "none"; };

/* ---------- Photos (in memory; kept per tab) ---------- */
const imgCache = {};
const STARTERS = (window.STARTER_PHOTOS || []);
STARTERS.forEach(p => { st.photos[p.id] = p.data; });
const sid = n => "s-" + n;
// give slides without a chosen photo a sensible starter photo, so every template can be seen with pictures
function autoPhotos(force) {
  if (!STARTERS.length) return;
  const cur = E.LOOKS.find(l => l.id === st.look) || {}, design = cur.group === "design";
  const pool = ["model-ivory", "eye-brush", "lash-closeup", "eye-closeup", "foundation", "eye-brush-2"].map(sid);
  let k = 0, t = 0;
  st.slides.forEach((s, i) => {
    if (s.photo && !s._auto && !force) return; if (s.photo && !s._auto) return;
    let id = "";
    if (s.type === "cover") id = sid("hong-chair");
    else if (s.type === "cta") id = sid("hong-smile");
    else if (!design || s.type !== "topic" || (t++ % 2 === 0)) id = pool[k++ % pool.length];
    s.photo = id; s._auto = !!id;
  });
}
function getImg(id) { const p = st.photos[id]; if (!p) return null; if (!imgCache[id]) { const i = new Image(); i.onload = () => render(); i.src = p; imgCache[id] = i; return null; } return imgCache[id].complete && imgCache[id].naturalWidth ? imgCache[id] : null; }
function addPhotos(files) {
  [...files].forEach(f => { const r = new FileReader(); r.onload = () => { const id = "p" + Date.now() + Math.random().toString(36).slice(2, 6); st.photos[id] = r.result; const s = st.slides[st.sel]; if (s) { s.photo = id; s._auto = false; } renderAll(); }; r.readAsDataURL(f); });
}
$("#f-file").onchange = e => { addPhotos(e.target.files); e.target.value = ""; };
$("#f-nophoto").onclick = () => { st.slides[st.sel].photo = ""; st.slides[st.sel]._auto = false; renderAll(); };
$("#f-allphoto").onclick = () => { const p = st.slides[st.sel].photo; st.slides.forEach(s => { s.photo = p; s._auto = false; }); renderAll(); };

/* ---------- Editor ---------- */
const stage = $("#stage"), sctx = stage.getContext("2d");
const drawOpts = () => ({ keyword: st.keyword, handle: st.handle, photo: getImg, photoList: () => Object.keys(st.photos).map(getImg).filter(Boolean) });
let fontsReady = false;
async function loadFonts() { try { await Promise.all(E.FONTS.map(f => document.fonts.load(f))); } catch (e) {} fontsReady = true; }
function drawTo(ctx, i, scale) { ctx.save(); if (scale !== 1) ctx.scale(scale, scale); E.draw(ctx, st.look, st.slides, i, drawOpts()); ctx.restore(); }
function render() { if (!st.slides.length) return; sctx.clearRect(0, 0, E.W, E.H); drawTo(sctx, st.sel, 1); const th = $$("#strip .th canvas"); th.forEach((c, i) => { const x = c.getContext("2d"); x.clearRect(0, 0, c.width, c.height); drawTo(x, i, c.width / E.W); }); }
function renderStrip() {
  const s = $("#strip"); s.innerHTML = "";
  st.slides.forEach((_, i) => { const d = el("div", { class: "th" + (i === st.sel ? " on" : "") }); const c = el("canvas", { width: 216, height: 270 }); d.appendChild(c); d.onclick = () => { st.sel = i; renderAll(); }; s.appendChild(d); });
}
function renderInspector() {
  const s = st.slides[st.sel]; if (!s) return;
  $("#looks").innerHTML = ""; E.LOOKS.forEach(l => { const b = el("button", { class: "look" + (l.id === st.look ? " on" : ""), title: l.sub }, l.name); b.onclick = () => { st.look = l.id; autoPhotos(); renderAll(); renderPicker(); }; $("#looks").appendChild(b); });
  $("#f-label").value = s.label || ""; $("#f-labelwrap").style.display = ["topic", "list"].includes(s.type) ? "" : "none";
  $("#types").innerHTML = ""; [["cover", "Cover"], ["point", "Point"], ["topic", "Topic"], ["list", "List"], ["cta", "Close"]].forEach(([k, n]) => { const b = el("button", { class: s.type === k ? "on" : "" }, n); b.onclick = () => { s.type = k; renderAll(); }; $("#types").appendChild(b); });
  $("#f-kicker").value = s.kicker || ""; $("#f-title").value = s.title || ""; $("#f-body").value = s.body || ""; $("#f-items").value = (s.items || []).join("\n");
  $("#f-bodywrap").style.display = s.type === "list" ? "none" : ""; $("#f-itemswrap").style.display = s.type === "list" ? "" : "none";
  $("#f-note").textContent = s.photo_note ? "Photo idea: " + s.photo_note : "Photo idea: a clean photo with no text on it.";
  const lib = $("#lib"); lib.innerHTML = "";
  Object.keys(st.photos).forEach(id => { const im = el("img", { src: st.photos[id], class: s.photo === id ? "on" : "" }); im.onclick = () => { s.photo = id; s._auto = false; renderAll(); }; lib.appendChild(im); });
}
function renderAll() { $("#ed").classList.toggle("on", st.slides.length > 0); renderStrip(); renderInspector(); render(); }
function bind(id, key, tr) { $(id).oninput = e => { const s = st.slides[st.sel]; s[key] = tr ? tr(e.target.value) : e.target.value; render(); }; }
bind("#f-kicker", "kicker"); bind("#f-label", "label"); bind("#f-title", "title"); bind("#f-body", "body"); bind("#f-items", "items", v => v.split("\n").filter(x => x.trim()));
$("#s-up").onclick = () => { if (st.sel > 0) { const a = st.slides; [a[st.sel - 1], a[st.sel]] = [a[st.sel], a[st.sel - 1]]; st.sel--; renderAll(); } };
$("#s-down").onclick = () => { const a = st.slides; if (st.sel < a.length - 1) { [a[st.sel + 1], a[st.sel]] = [a[st.sel], a[st.sel + 1]]; st.sel++; renderAll(); } };
$("#s-dup").onclick = () => { st.slides.splice(st.sel + 1, 0, JSON.parse(JSON.stringify(st.slides[st.sel]))); st.sel++; renderAll(); };
$("#s-del").onclick = () => { if (st.slides.length > 1) { st.slides.splice(st.sel, 1); st.sel = Math.min(st.sel, st.slides.length - 1); renderAll(); } };
$("#f-askgo").onclick = () => run($("#f-askgo"), "c-msg", async () => {
  const instr = $("#f-ask").value.trim(); if (!instr) return;
  const r = await ask(slideEditPrompt(st.slides[st.sel], instr, slidesAsText()));
  const n = cleanSlides([r], 1)[0]; n.photo = st.slides[st.sel].photo; n._auto = st.slides[st.sel]._auto; st.slides[st.sel] = n; $("#f-ask").value = ""; renderAll();
});

function loadSlides(arr) { st.slides = cleanSlides(arr); autoPhotos(); st.sel = 0; st.keyword = kwVal("c-kw") === "none" ? "ULTIMATE" : kwVal("c-kw"); renderAll(); $("#ed").scrollIntoView({ behavior: "smooth", block: "start" }); }
$("#c-demo").onclick = async () => { await loadFonts(); loadSlides((E.LOOKS.find(l => l.id === st.look) || {}).group === "design" ? H.demo9 : H.demo); };
$("#c-go").onclick = () => run($("#c-go"), "c-msg", async () => {
  await loadFonts();
  const o = { topic: $("#c-topic").value.trim(), type: isOther("c-type") ? "other" : $("#c-type").value, otherType: isOther("c-type") ? val("c-type") : "", count: Math.min(20, Math.max(3, parseInt(val("c-count"), 10) || 9)), goal: val("c-goal") || "Followers", keyword: kwVal("c-kw"), offer: $("#c-offer").value.trim(), template: st.look };
  const r = await ask(carouselPrompt(o), { modelTier: "default" });
  if (!r || !Array.isArray(r.slides) || !r.slides.length) throw { code: "empty" };
  loadSlides(r.slides);
});
$("#c-paste").onclick = () => $("#dlg").showModal();
$("#dlg-x").onclick = () => $("#dlg").close();
$("#dlg-ok").onclick = async () => {
  const blocks = $("#dlg-t").value.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean); if (!blocks.length) return;
  const arr = blocks.map((b, i) => { const ls = b.split("\n"); return { type: i === 0 ? "cover" : i === blocks.length - 1 ? "cta" : "point", kicker: (i > 0 && i < blocks.length - 1) ? String(i).padStart(2, "0") : "", title: ls[0], body: i === 0 ? "" : ls.slice(1).join(" "), items: [], photo_note: "" }; });
  $("#dlg").close(); await loadFonts(); loadSlides(arr);
};

/* ---------- Downloads ---------- */
async function save(filename, blob) {
  try { const d = window.claude && await window.claude.use("downloads"); if (d && d.save) { await d.save({ filename, data: blob }); return; } } catch (e) {}
  const a = el("a", { href: URL.createObjectURL(blob), download: filename }); document.body.appendChild(a); a.click(); a.remove();
}
function pngBlob(i) { const c = document.createElement("canvas"); c.width = E.W; c.height = E.H; drawTo(c.getContext("2d"), i, 1); return new Promise(r => c.toBlob(r, "image/png")); }
$("#d-png").onclick = async () => save(`hong-slide-${String(st.sel + 1).padStart(2, "0")}.png`, await pngBlob(st.sel));
$("#d-zip").onclick = () => run($("#d-zip"), "c-msg", async () => {
  if (!window.JSZip) throw { code: "no JSZip (check your connection)" };
  const z = new JSZip(); for (let i = 0; i < st.slides.length; i++) z.file(`hong-slide-${String(i + 1).padStart(2, "0")}.png`, await pngBlob(i));
  await save("hong-carousel.zip", await z.generateAsync({ type: "blob" }));
});
$("#d-cap").onclick = () => {
  $("#k-format").value = "Carousel"; $("#k-src").value = slidesAsText(); $('.tab[data-tab="cap"]').click(); $("#k-go").click();
};

/* ---------- Captions ---------- */
function outCard(label, text, extra) {
  const d = el("div", { class: "res" }); d.innerHTML = `<span class="tag">${esc(label)}</span><pre>${esc(text)}</pre>`;
  const a = el("div", { class: "acts" }); const b = el("button", { class: "btn ghost sm" }, "Copy"); b.onclick = () => copy(text, b); a.appendChild(b); if (extra) a.appendChild(extra); d.appendChild(a); return d;
}
$("#k-go").onclick = () => run($("#k-go"), "k-msg", async () => {
  const src = $("#k-src").value.trim(); if (!src) throw { code: "Paste a script, slide text or an idea first" };
  const r = await ask(captionPrompt({ format: val("k-format") || "Reel", type: isOther("k-type") ? ("custom: " + (val("k-type") || "auto")) : $("#k-type").value, keyword: kwVal("k-kw"), offer: $("#k-offer").value.trim(), src }));
  const out = $("#k-out"); out.innerHTML = "";
  (r.versions || []).forEach(v => out.appendChild(outCard(v.label || "Caption", noBan(v.caption))));
  if ((r.confirm || []).length) { const d = el("div", { class: "res" }); d.innerHTML = `<span class="tag">Check before posting</span><pre>${esc(r.confirm.map(c => "• " + c).join("\n"))}</pre>`; out.appendChild(d); }
});

/* ---------- Hooks and scripts ---------- */
$("#h-go").onclick = () => run($("#h-go"), "h-msg", async () => {
  const topic = $("#h-topic").value.trim(); if (!topic) throw { code: "Type an idea first" };
  const r = await ask(hooksPrompt({ topic, aud: val("h-aud") || "Asian women with hooded or monolid eyes" }));
  const out = $("#h-out"); out.innerHTML = ""; $("#s-out").innerHTML = "";
  (r.hooks || []).forEach(h => {
    const text = noBan(h.hook); const b = el("button", { class: "btn sm" }, "Write the script"); b.onclick = () => writeScript(text, b);
    out.appendChild(outCard(h.formula || "Hook", text, b));
  });
});
async function writeScript(hook, btn) {
  await run(btn, "h-msg", async () => {
    const r = await ask(scriptPrompt({ hook, topic: $("#h-topic").value.trim(), aud: val("h-aud") || "Asian women with hooded or monolid eyes", fmt: isOther("h-fmt") ? "other" : $("#h-fmt").value, fmtOther: val("h-fmt") }));
    const out = $("#s-out"); out.innerHTML = "";
    const d = el("div", { class: "res" }); let html = `<span class="tag">Reel script</span><h3 style="font-size:26px;margin-bottom:8px">${esc(noBan(r.title || hook))}</h3>`;
    (r.beats || []).forEach(b => { html += `<div class="beat"><b>${esc(b.time)}</b><div><div><strong>On screen:</strong> ${esc(noBan(b.on_screen))}</div><div><strong>Say:</strong> ${esc(noBan(b.say))}</div><div class="note"><strong>Shot:</strong> ${esc(noBan(b.shot))}</div></div></div>`; });
    d.innerHTML = html;
    const plain = (r.beats || []).map(b => `${b.time}\nOn screen: ${noBan(b.on_screen)}\nSay: ${noBan(b.say)}\nShot: ${noBan(b.shot)}`).join("\n\n");
    const a = el("div", { class: "acts" }); const c = el("button", { class: "btn ghost sm" }, "Copy script"); c.onclick = () => copy(plain, c); a.appendChild(c);
    if (r.caption_starter) { const k = el("button", { class: "btn ghost sm" }, "Write the caption"); k.onclick = () => { $("#k-format").value = "Reel"; $("#k-src").value = plain; $('.tab[data-tab="cap"]').click(); $("#k-go").click(); }; a.appendChild(k); }
    d.appendChild(a); out.appendChild(d); d.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

/* ---------- Voice tab ---------- */
function renderVoice() {
  $("#v-voice").value = cfg.voice; $("#v-facts").value = cfg.facts;
  const w = $("#v-kws"); w.innerHTML = "";
  cfg.kws.forEach((k, idx) => {
    const r = el("div", { class: "kw" }, `<b>${esc(k.word)}</b>`);
    const l = el("label", { style: "margin:0 0 0 auto;display:flex;gap:6px;align-items:center" });
    const c = el("input", { type: "checkbox" }); c.checked = !!k.live;
    c.onchange = () => { k.live = c.checked; persist(); refreshKw(); };
    l.appendChild(c); l.appendChild(document.createTextNode("Link is live")); r.appendChild(l);
    const x = el("button", { class: "btn ghost sm", title: "Remove" }, "Remove");
    x.onclick = () => { cfg.kws.splice(idx, 1); persist(); renderVoice(); refreshKw(); };
    r.appendChild(x); w.appendChild(r);
  });
  if (!cfg.kws.length) w.appendChild(el("div", { class: "note" }, "No keywords yet. Add one below."));
}
$("#v-voice").oninput = e => { cfg.voice = e.target.value; persist(); };
$("#v-facts").oninput = e => { cfg.facts = e.target.value; persist(); };
$("#v-reset").onclick = () => { cfg.voice = H.voice; cfg.facts = H.facts; cfg.kws = defKws(); persist(); renderVoice(); refreshKw(); };
function addKw() {
  const inp = $("#v-newkw"); const w = inp.value.trim().replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (!w) return;
  if (!cfg.kws.some(k => k.word === w)) cfg.kws.push({ word: w, live: $("#v-newlive").checked });
  inp.value = ""; persist(); renderVoice(); refreshKw();
}
$("#v-addkw").onclick = addKw;
$("#v-newkw").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); addKw(); } };
renderVoice();

/* ---------- Template picker (design templates and text templates) ---------- */
function previewSlides(group) { return group === "design" ? H.demo9 : H.demo; }
function previewWithPhotos(group) {
  const pool = ["model-ivory", "eye-brush", "lash-closeup", "eye-closeup", "foundation", "eye-brush-2"].map(sid); let k = 0;
  return previewSlides(group).map(s => ({ ...s, photo: !STARTERS.length ? "" : s.type === "cover" ? sid("hong-chair") : s.type === "cta" ? sid("hong-smile") : (group === "design" && s.type === "topic" && k++ % 2) ? "" : pool[k++ % pool.length] }));
}
function renderPicker() {
  const host = $("#tpl-picker"); if (!host) return; host.innerHTML = "";
  host.appendChild(el("div", { class: "tpl-h" }, `<b>Templates</b><span>Pick a template first. Claude writes the slides to fit it.</span>`));
  const grid = el("div", { class: "tpl-grid" });
  E.LOOKS.forEach(l => {
    const g = l.group;
    const c = el("button", { class: "tpl" + (l.id === st.look ? " on" : ""), type: "button", title: l.sub });
    const row = el("div", { class: "tpl-prev" });
    const idx = g === "design" ? [0, 3] : [0, 1];
    idx.forEach(k => { const cv = el("canvas", { width: 160, height: 200 }); row.appendChild(cv); try { const x = cv.getContext("2d"); x.save(); x.scale(160 / 1080, 200 / 1350); E.draw(x, l.id, previewWithPhotos(g), k, { handle: st.handle, keyword: "TAPE", photo: getImg, photoList: () => STARTERS.map(p => getImg(p.id)).filter(Boolean) }); x.restore(); } catch (e) {} });
    c.appendChild(row); c.appendChild(el("div", { class: "tpl-n" }, `<b>${esc(l.name)}</b><span>${esc(l.sub)}</span>`));
    c.onclick = () => { st.look = l.id; renderPicker(); if (st.slides.length) { autoPhotos(); renderAll(); } };
    grid.appendChild(c);
  });
  host.appendChild(grid);
}

/* ---------- Boot ---------- */
(async () => {
  await loadFonts();
  await Promise.all(STARTERS.map(p => new Promise(r => { const i = new Image(); i.onload = r; i.onerror = r; i.src = p.data; imgCache[p.id] = i; })));
  renderPicker();
  st.slides = cleanSlides(H.demo9); autoPhotos(); renderAll();
  const ok = await ready();
  if (!ok) { const m = $("#gmsg"); m.className = "msg on"; m.innerHTML = "You can design and edit carousels here now. To <strong>write</strong> with Claude (carousels, captions, hooks, scripts), click <strong>Duplicate</strong> at the top and use your own copy. It runs on your own Claude plan."; }
  window.__studio = { st, loadSlides, render };
})();
})();

#!/usr/bin/env node
/* Renders Hong carousel slides to 1080x1350 PNGs using the Creative Studio engine.
   Usage: node render.js slides.json out_dir [look] [photos_dir]
   slides.json: {"handle":"@honglemakeupartist","slides":[{type,kicker,label,title,body,items,photo}]}
   Needs: npm i playwright (and npx playwright install chromium). Internet is needed once for Google Fonts. */
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const [, , slidesFile, outDir, look = "maxxing", photosArg] = process.argv;
if (!slidesFile || !outDir) { console.error("usage: node render.js slides.json out_dir [look] [photos_dir]"); process.exit(1); }
const photosDir = photosArg || path.join(__dirname, "..", "assets", "photos");
const data = JSON.parse(fs.readFileSync(slidesFile, "utf8"));
const photos = {};
fs.readdirSync(photosDir).filter(f => /\.(jpe?g|png|webp)$/i.test(f)).forEach(f => {
  const id = path.basename(f, path.extname(f));
  const mime = /png$/i.test(f) ? "image/png" : /webp$/i.test(f) ? "image/webp" : "image/jpeg";
  photos[id] = "data:" + mime + ";base64," + fs.readFileSync(path.join(photosDir, f)).toString("base64");
});
const engine = fs.readFileSync(path.join(__dirname, "engine.js"), "utf8");
const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Belleza&family=Playfair+Display:ital@1&family=Instrument+Serif:ital@0;1&family=Jost:wght@400;500&family=Lato:wght@300;400;700&family=Anton&family=Fraunces:ital,wght@0,400;0,700;0,800;1,700;1,800&family=Inter:wght@400;500;600;700;800&family=Caveat:wght@700&display=swap" rel="stylesheet">
</head><body><script>${engine.replace(/<\/script>/g, "<\\/script>")}</script></body></html>`;
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent(html, { waitUntil: "networkidle" }).catch(() => {});
  const files = await p.evaluate(async ({ slides, look, photos, handle }) => {
    const E = window.Engine;
    await Promise.all(E.FONTS.map(f => document.fonts.load(f).catch(() => {})));
    const imgs = {};
    await Promise.all(Object.entries(photos).map(([id, src]) => new Promise(r => { const i = new Image(); i.onload = r; i.onerror = r; i.src = src; imgs[id] = i; })));
    const ids = Object.keys(imgs), out = [];
    // slides without a photo get one from the pool (cover and close first)
    slides.forEach((s, k) => { if (!s.photo && ids.length) s.photo = k === 0 && imgs["hong-chair"] ? "hong-chair" : k === slides.length - 1 && imgs["hong-smile"] ? "hong-smile" : ids[k % ids.length]; });
    for (let i = 0; i < slides.length; i++) {
      const c = document.createElement("canvas"); c.width = E.W; c.height = E.H;
      E.draw(c.getContext("2d"), look, slides, i, { handle, keyword: "", photo: id => imgs[id] || null, photoList: () => ids.map(k => imgs[k]) });
      out.push(c.toDataURL("image/png"));
    }
    return out;
  }, { slides: data.slides, look, photos, handle: data.handle || "@honglemakeupartist" });
  files.forEach((d, i) => fs.writeFileSync(path.join(outDir, "slide-" + String(i + 1).padStart(2, "0") + ".png"), Buffer.from(d.split(",")[1], "base64")));
  console.log("Wrote " + files.length + " slides to " + outDir + " using look '" + look + "'");
  await b.close();
})();

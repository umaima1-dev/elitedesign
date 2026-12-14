"""Render an AI Savvy animated carousel.

usage:
  python render_carousel.py ai-beyond-writing.html              # every slide: MP4 loop + PNG still + preview + contact sheet
  python render_carousel.py ai-beyond-writing.html --stills     # PNG stills only (fast layout check)
  python render_carousel.py ai-beyond-writing.html --only 3,5   # just some slides (1-based)
  python render_carousel.py ai-beyond-writing.html --peek 3 1.0,2.5,4.0   # one slide at chosen times -> peek strip
Outputs land in export/<html-name>/.
"""
import sys, subprocess, shutil, pathlib, argparse
from playwright.sync_api import sync_playwright
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("html"); ap.add_argument("--fps", type=int, default=30)
ap.add_argument("--stills", action="store_true"); ap.add_argument("--only", default="")
ap.add_argument("--peek", nargs=2, metavar=("SLIDE", "TIMES"))
a = ap.parse_args()
root = pathlib.Path(__file__).parent.resolve()
src = (root / a.html).resolve()
out = root / "export" / src.stem; out.mkdir(parents=True, exist_ok=True)
W, H = 1080, 1350

def open_slide(pg, i):
    pg.goto(src.as_uri() + f"?s={i}", wait_until="domcontentloaded")
    pg.wait_for_function("document.fonts.status==='loaded' && [...document.images].every(im=>im.complete)")
    pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(300)

def frame(pg, t, path):
    pg.evaluate(f"CAROUSEL.seek({t})")
    pg.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
    pg.screenshot(path=str(path), clip={"x": 0, "y": 0, "width": W, "height": H})

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/opt/pw-browsers/chromium")
    pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
    pg.set_default_timeout(120000)
    pg.goto(src.as_uri() + "?s=0", wait_until="domcontentloaded"); pg.wait_for_function("window.CAROUSEL")
    n = pg.evaluate("CAROUSEL.count")

    if a.peek:
        i = int(a.peek[0]) - 1; ts = [float(x) for x in a.peek[1].split(",")]
        open_slide(pg, i); ims = []
        for t in ts:
            fp = out / f"peek-{i+1:02d}-{t:.2f}.png"; frame(pg, t, fp); ims.append(Image.open(fp).convert("RGB").resize((432, 540)))
        strip = Image.new("RGB", (432 * len(ims), 540)); [strip.paste(im, (k * 432, 0)) for k, im in enumerate(ims)]
        strip.save(out / "peek.jpg", quality=88); print("OK", out / "peek.jpg"); b.close(); sys.exit()

    todo = [int(x) - 1 for x in a.only.split(",")] if a.only else list(range(n))
    for i in todo:
        open_slide(pg, i); D = pg.evaluate(f"CAROUSEL.dur({i})")
        still = out / f"slide-{i+1:02d}.png"; frame(pg, D - 0.9, still)
        if a.stills: print("still", still.name); continue
        fr = root / "frames" / f"{src.stem}-{i+1:02d}"
        if fr.exists(): shutil.rmtree(fr)
        fr.mkdir(parents=True)
        nf = int(round(D * a.fps))
        frame(pg, 0, fr / "warm.png")
        for k in range(nf):
            frame(pg, k / a.fps, fr / f"f_{k:04d}.png")
        mp4 = out / f"slide-{i+1:02d}.mp4"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(a.fps), "-i", str(fr / "f_%04d.png"),
                        "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(mp4)], check=True)
        shutil.rmtree(fr); print("OK", mp4.name, f"{D}s", flush=True)
    b.close()

# contact sheet of stills
pngs = sorted(out.glob("slide-*.png"))
if pngs:
    th = [Image.open(f).convert("RGB").resize((360, 450)) for f in pngs]
    cols = 5; rows = (len(th) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * 372 + 12, rows * 462 + 12), "#0d0708")
    for k, im in enumerate(th): sheet.paste(im, (12 + (k % cols) * 372, 12 + (k // cols) * 462))
    sheet.save(out / "contact-sheet.jpg", quality=88); print("OK contact-sheet.jpg")
# one preview video, every slide back to back (each loop played once)
mp4s = sorted(out.glob("slide-*.mp4"))
if mp4s and not a.stills and not a.only:
    lst = out / "concat.txt"; lst.write_text("".join(f"file '{m.name}'\n" for m in mp4s))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(out / "carousel-preview.mp4")], check=True, cwd=out)
    lst.unlink(); print("OK carousel-preview.mp4")

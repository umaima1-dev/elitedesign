"""Turn the animated object sources into frame sequences the carousel can seek frame-accurately.
Each object loops over PERIOD seconds at FPS; frames saved as assets/objects/<name>/f_000.png (RGBA)."""
import sys, pathlib
from PIL import Image
root = pathlib.Path(__file__).parent
sys.path.insert(0, str(root / "assets/objects/src"))
import objects_src as O
FPS, PERIOD, SIZE = 30, 6, 400
N = FPS * PERIOD
for name, fn in [("report", O.report), ("research", O.research), ("tray", O.tray)]:
    d = root / "assets/objects" / name; d.mkdir(parents=True, exist_ok=True)
    for i in range(N):
        fn(i / N).resize((SIZE, SIZE), Image.Resampling.LANCZOS).save(d / f"f_{i:03d}.png", optimize=False)
    print("OK", name, N, "frames", flush=True)

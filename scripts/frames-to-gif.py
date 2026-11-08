"""Turns the frames from scripts/record-demo.mjs into docs/demo.gif (Pillow only, no ffmpeg).

Each frame name says how long it is shown (0007_1200.png = 1.2 s). Split-screen pairs
(0021_1800_left.png + 0021_1800_right.png) are joined: phone on the left, back office on the right.
Usage: python scripts/frames-to-gif.py [width]
"""
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent.parent
frames_dir = root / ".demo-frames"
out = root / "docs" / "demo.gif"
width = int(sys.argv[1]) if len(sys.argv) > 1 else 960
CANVAS = (1280, 800)
PAPER = (242, 243, 246)  # --c-chalk
INK = (19, 20, 26)

pattern = re.compile(r"^(\d{4})_(\d+)(?:_(left|right))?\.png$")
groups: dict[str, dict] = {}
for f in sorted(frames_dir.glob("*.png")):
    m = pattern.match(f.name)
    if not m:
        continue
    key, ms, side = m.groups()
    g = groups.setdefault(key, {"ms": int(ms)})
    g[side or "full"] = f
if not groups:
    sys.exit("No frames found: run scripts/record-demo.mjs first.")


def label(draw: ImageDraw.ImageDraw, xy: tuple[int, int], text: str) -> None:
    try:
        font = ImageFont.truetype("arialbd.ttf", 18)
    except OSError:
        font = ImageFont.load_default()
    draw.text(xy, text, fill=INK, font=font)


def split(left_path: Path, right_path: Path) -> Image.Image:
    """Phone and back office side by side on one canvas, each scaled to fit."""
    canvas = Image.new("RGB", CANVAS, PAPER)
    draw = ImageDraw.Draw(canvas)
    top = 44
    phone = Image.open(left_path).convert("RGB")
    office = Image.open(right_path).convert("RGB")
    ph = CANVAS[1] - top - 24
    phone = phone.resize((round(phone.width * ph / phone.height), ph), Image.LANCZOS)
    ow = CANVAS[0] - phone.width - 3 * 24
    office = office.resize((ow, round(office.height * ow / office.width)), Image.LANCZOS)
    canvas.paste(phone, (24, top))
    canvas.paste(office, (48 + phone.width, top))
    label(draw, (24, 14), "Customer, phone")
    label(draw, (48 + phone.width, 14), "Back office, live")
    return canvas


frames: list[Image.Image] = []
durations: list[int] = []
for key in sorted(groups):
    g = groups[key]
    img = split(g["left"], g["right"]) if "left" in g else Image.open(g["full"]).convert("RGB")
    img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
    frames.append(img)
    durations.append(g["ms"])

# One shared palette (built from a few frames) keeps colours stable between frames.
sample = Image.new("RGB", (width, frames[0].height * 3))
for i, idx in enumerate([0, len(frames) // 2, len(frames) - 1]):
    sample.paste(frames[idx], (0, frames[0].height * i))
palette = sample.quantize(colors=255, method=Image.Quantize.MEDIANCUT)
quantized = [f.quantize(palette=palette, dither=Image.Dither.FLOYDSTEINBERG) for f in frames]
out.parent.mkdir(exist_ok=True)
quantized[0].save(out, save_all=True, append_images=quantized[1:], duration=durations, loop=0, optimize=True)
print(f"{len(frames)} frames -> {out} ({out.stat().st_size / 1e6:.1f} MB, {sum(durations) / 1000:.0f} s)")

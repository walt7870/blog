"""Side-by-side figure: original | VTracer | Unlimited SVG, labelled.

python compose.py <out.png> <original.png> <vtracer_render.png> <model_render.png> [--padded]
--padded: the model render covers the 2048x2048 padded canvas; crop back to the source aspect.
"""
import sys

from PIL import Image, ImageDraw, ImageFont

out, orig_p, vt_p, md_p = sys.argv[1:5]
padded = "--padded" in sys.argv
orig = Image.open(orig_p).convert("RGB")
vt = Image.open(vt_p).convert("RGB")
md = Image.open(md_p).convert("RGB")
if padded:
    s = md.width / max(orig.size)
    w, h = round(orig.width * s), round(orig.height * s)
    l, t = (md.width - w) // 2, (md.height - h) // 2
    md = md.crop((l, t, l + w, t + h))
W = 420
H = round(orig.height * W / orig.width)
font = ImageFont.truetype("/System/Library/Fonts/Hiragino Sans GB.ttc", 22)
gap, top = 16, 44
canvas = Image.new("RGB", (W * 3 + gap * 2, H + top), (245, 249, 248))
d = ImageDraw.Draw(canvas)
for i, (img, label) in enumerate([(orig, "原图"), (vt, "VTracer 描边"), (md, "Unlimited SVG 重绘")]):
    x = i * (W + gap)
    canvas.paste(img.resize((W, H), Image.Resampling.LANCZOS), (x, top))
    d.text((x + W // 2, top // 2), label, font=font, fill=(38, 61, 69), anchor="mm")
canvas.save(out, optimize=True)
print(out, canvas.size)

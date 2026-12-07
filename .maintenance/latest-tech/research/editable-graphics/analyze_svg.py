"""Structure + fidelity report for an SVG produced from a raster test image.

python analyze_svg.py <source.png> <file.svg> <render.png> [--padded]
--padded: the SVG covers the model's 2048x2048 gray-padded canvas; the render is
cropped back to the source's aspect before comparing.
"""
import json
import re
import sys
import xml.etree.ElementTree as ET
from collections import Counter

import numpy as np
from PIL import Image
from skimage.metrics import structural_similarity

src_path, svg_path, render_path = sys.argv[1:4]
padded = "--padded" in sys.argv
svg_text = open(svg_path, encoding="utf-8").read()
root = ET.fromstring(svg_text)
strip = lambda t: t.split("}")[-1]

tags = Counter(strip(e.tag) for e in root.iter())
max_depth = 0
group_children = []


def walk(node, depth):
    global max_depth
    max_depth = max(max_depth, depth)
    for child in node:
        if strip(child.tag) == "g":
            group_children.append(len(child))
            walk(child, depth + 1)
        else:
            walk(child, depth)


walk(root, 0)
ids = [e.get("id") for e in root.iter() if e.get("id")]
texts = [("".join(e.itertext())).strip() for e in root.iter() if strip(e.tag) == "text"]
path_cmds = sum(len(re.findall(r"[MLCQAZHVSTmlcqazhvst]", e.get("d", ""))) for e in root.iter() if strip(e.tag) == "path")

src = Image.open(src_path).convert("RGB")
ren = Image.open(render_path).convert("RGB")
if padded:
    scale = 2048 / max(src.size)
    w, h = round(src.width * scale), round(src.height * scale)
    left, top = (2048 - w) // 2, (2048 - h) // 2
    ren = ren.crop((left, top, left + w, top + h))
ren = ren.resize(src.size, Image.Resampling.LANCZOS)
a = np.asarray(src, dtype=np.float32) / 255
b = np.asarray(ren, dtype=np.float32) / 255
ssim = structural_similarity(a, b, channel_axis=2, data_range=1.0)
mae = float(np.abs(a - b).mean() * 255)

report = {
    "svg": svg_path,
    "bytes": len(svg_text.encode()),
    "elements": dict(tags.most_common()),
    "group_count": tags.get("g", 0),
    "max_group_depth": max_depth,
    "ids_sample": ids[:12],
    "id_count": len(ids),
    "text_elements": texts[:20],
    "path_commands": path_cmds,
    "ssim": round(float(ssim), 4),
    "mean_abs_err_0_255": round(mae, 2),
}
print(json.dumps(report, ensure_ascii=False, indent=1))

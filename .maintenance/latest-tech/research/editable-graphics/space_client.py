"""Convert one image with the public Unlimited-SVG ZeroGPU demo Space.

Mirrors the Space's own studio: pad to 2048x2048 on gray (official recipe),
POST the JPEG to /upload, then stream /generate, continuing with partial_svg
until the model emits </svg> or stops. Greedy decoding (temperature 0).
python space_client.py <image> <out_dir> [max_takes]
"""
import io
import json
import sys
import time
from pathlib import Path

import requests
from gradio_client import Client
from PIL import Image, ImageOps

BASE = "https://akhaliq-unlimited-svg-zerogpu.hf.space"
img_path, out_dir = Path(sys.argv[1]), Path(sys.argv[2])
max_takes = int(sys.argv[3]) if len(sys.argv) > 3 and sys.argv[3].isdigit() else 12
out_dir.mkdir(parents=True, exist_ok=True)

with Image.open(img_path) as im:
    padded = ImageOps.pad(im.convert("RGB"), (2048, 2048), method=Image.Resampling.BICUBIC, color=(127, 127, 127))
buf = io.BytesIO()
padded.save(buf, "JPEG", quality=95)
up = requests.post(f"{BASE}/upload", data=buf.getvalue(), headers={"content-type": "image/jpeg"}, timeout=120)
up.raise_for_status()
server_path = up.json()["path"]

client = Client("akhaliq/Unlimited-SVG-ZeroGPU", verbose=False)
partial_file = out_dir / f"{img_path.stem}.partial.txt"
svg = partial_file.read_text(encoding="utf-8") if partial_file.exists() and "--resume" in sys.argv else ""
takes = []
for take in range(max_takes):
    t0, n, done, err = time.time(), 0, None, None
    job = client.submit(server_path, 0.0, 0, svg, api_name="/generate")
    for msg in job:
        item = json.loads(msg)
        if "add" in item:
            svg += item["add"]
            n = item["tokens"]
        elif "done" in item:
            done = item
        elif "error" in item:
            err = item["error"]
    elapsed = time.time() - t0
    takes.append({"take": take, "tokens": n, "seconds": round(elapsed, 1), "done": done, "error": err})
    print(json.dumps(takes[-1]), flush=True)
    (out_dir / f"{img_path.stem}.partial.txt").write_text(svg, encoding="utf-8")
    if err or "</svg>" in svg or n == 0:
        break

complete = "</svg>" in svg
if complete:
    svg = svg[svg.find("<svg"): svg.find("</svg>") + len("</svg>")]
    (out_dir / f"{img_path.stem}.svg").write_text(svg, encoding="utf-8")
summary = {"image": str(img_path), "complete": complete, "chars": len(svg), "takes": takes,
           "total_tokens": sum(t["tokens"] for t in takes),
           "gen_seconds": round(sum(t["seconds"] for t in takes), 1)}
(out_dir / f"{img_path.stem}.stats.json").write_text(json.dumps(summary, indent=1, ensure_ascii=False))
print("SUMMARY", json.dumps(summary, ensure_ascii=False))

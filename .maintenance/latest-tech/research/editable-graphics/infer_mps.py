"""Run baidu/Unlimited-SVG on Apple Silicon (MPS).

Same preprocessing and greedy decoding as the official infer_hf.py; the only
changes are redirecting the hard-coded CUDA calls to MPS and recording timing.
Usage: python infer_mps.py <image> <out_dir>
"""
import json
import re
import sys
import time
from pathlib import Path
from tempfile import TemporaryDirectory
from xml.etree import ElementTree

import torch

DEV = "mps"
torch.Tensor.cuda = lambda self, *a, **k: self.to(DEV)
torch.nn.Module.cuda = lambda self, *a, **k: self.to(DEV)
_Autocast = torch.autocast


class _MpsAutocast(_Autocast):
    def __init__(self, device_type, *a, **k):
        super().__init__(DEV if device_type == "cuda" else device_type, *a, **k)


torch.autocast = _MpsAutocast

from PIL import Image, ImageOps  # noqa: E402
from huggingface_hub import snapshot_download  # noqa: E402
from safetensors import safe_open  # noqa: E402
from safetensors.torch import load_file  # noqa: E402
from transformers import AutoModel, AutoTokenizer  # noqa: E402

image_path, out_dir = sys.argv[1], Path(sys.argv[2])
out_dir.mkdir(parents=True, exist_ok=True)
stem = Path(image_path).stem


def flatten_alpha(image):
    if image.mode not in ("RGBA", "LA", "PA") and "transparency" not in image.info:
        return image.convert("RGB")
    rgba = image.convert("RGBA")
    white = Image.new("RGB", rgba.size, (255, 255, 255))
    white.paste(rgba, mask=rgba.getchannel("A"))
    return white


t_load = time.time()
model_path = snapshot_download("baidu/Unlimited-SVG")
tokenizer = AutoTokenizer.from_pretrained(model_path, trust_remote_code=True)
options = {"low_cpu_mem_usage": True}
weights = list(Path(model_path).glob("model*.safetensors"))
if len(weights) == 1:
    with safe_open(weights[0], framework="pt", device="cpu") as shard:
        if shard.metadata() is None:
            options = {"low_cpu_mem_usage": False, "state_dict": load_file(weights[0])}
model = AutoModel.from_pretrained(
    model_path, trust_remote_code=True, use_safetensors=True,
    torch_dtype=torch.bfloat16, attn_implementation="eager", **options,
).eval().to(DEV)
options = None
import gc; gc.collect(); torch.mps.empty_cache()


# The SAM-style encoder builds a (heads, HW, HW) bias for its global-attention
# blocks: at 2048x2048 input that is 16384^2 x 12 heads ≈ 6 GB in one tensor,
# too large for a 24 GB Mac. Compute the same attention in query chunks.
def _chunked_forward(self, x, chunk=2048):
    import sys as _s
    rel = _s.modules[type(self).__module__].add_decomposed_rel_pos
    B, H, W, _ = x.shape
    qkv = self.qkv(x).reshape(B, H * W, 3, self.num_heads, -1).permute(2, 0, 3, 1, 4)
    q, k, v = qkv.reshape(3, B * self.num_heads, H * W, -1).unbind(0)
    if not self.use_rel_pos:
        out = torch.nn.functional.scaled_dot_product_attention(
            q.view(B, self.num_heads, H * W, -1), k.view(B, self.num_heads, H * W, -1),
            v.view(B, self.num_heads, H * W, -1))
    else:
        rel_h, rel_w = rel(q, self.rel_pos_h, self.rel_pos_w, (H, W), (H, W))
        qh = q.view(B, self.num_heads, H * W, -1)
        kh = k.view(B, self.num_heads, H * W, -1)
        vh = v.view(B, self.num_heads, H * W, -1)
        rel_h = rel_h.view(B, self.num_heads, H * W, H, 1)
        rel_w = rel_w.view(B, self.num_heads, H * W, 1, W)
        parts = []
        for s in range(0, H * W, chunk):
            e = min(s + chunk, H * W)
            bias = (rel_h[:, :, s:e] + rel_w[:, :, s:e]).reshape(B, self.num_heads, e - s, H * W)
            parts.append(torch.nn.functional.scaled_dot_product_attention(qh[:, :, s:e], kh, vh, attn_mask=bias))
        out = torch.cat(parts, dim=2)
    out = out.view(B, self.num_heads, H, W, -1).permute(0, 2, 3, 1, 4).reshape(B, H, W, -1)
    return self.proj(out)


for _m in model.modules():
    if type(_m).__name__ == "Attention" and hasattr(_m, "rel_pos_h"):
        type(_m).forward = _chunked_forward
        break
load_s = time.time() - t_load

stats = {}
original_generate = model.generate


def generate(*args, **kwargs):
    kwargs.pop("temperature", None)
    kwargs.update(max_new_tokens=30000, no_repeat_ngram_size=0,
                  do_sample=False, repetition_penalty=1)
    from transformers.generation.streamers import BaseStreamer

    class FileStreamer(BaseStreamer):
        def __init__(self):
            self.f = open(out_dir / f"{stem}.stream.txt", "w", encoding="utf-8")
            self.n = 0
            self.first = True

        def put(self, value):
            if self.first:  # the prompt
                self.first = False
                return
            self.n += value.numel()
            self.f.write(tokenizer.decode(value.reshape(-1).tolist()))
            if self.n % 200 == 0:
                self.f.flush()
                print(f"PROGRESS {self.n} tok {self.n / (time.time() - t0):.1f} tok/s", flush=True)

        def end(self):
            self.f.close()

    kwargs["streamer"] = FileStreamer()
    t0 = time.time()
    out = original_generate(*args, **kwargs)
    stats["generate_s"] = time.time() - t0
    prompt_len = kwargs["input_ids"].shape[1] if "input_ids" in kwargs else args[0].shape[1]
    stats["new_tokens"] = int(out.shape[1] - prompt_len)
    return out


model.generate = generate
with TemporaryDirectory() as directory:
    prepared = Path(directory) / "input.png"
    with Image.open(image_path) as image:
        ImageOps.pad(
            flatten_alpha(ImageOps.exif_transpose(image)), (2048, 2048),
            method=Image.Resampling.BICUBIC, color=(127, 127, 127),
        ).save(prepared)
    with torch.inference_mode():
        raw = model.infer(
            tokenizer, prompt="<image> SVG:", image_file=str(prepared),
            output_path=directory, base_size=2048, image_size=2048,
            crop_mode=False, eval_mode=True,
        )

(out_dir / f"{stem}.raw.txt").write_text(raw, encoding="utf-8")
stats.update(load_s=round(load_s, 1), image=image_path)
if "generate_s" in stats and stats.get("new_tokens"):
    stats["tok_per_s"] = round(stats["new_tokens"] / stats["generate_s"], 2)
match = re.search(r"<svg\b.*?</svg>", raw, re.DOTALL)
stats["complete_svg"] = bool(match)
if match:
    svg = match.group()
    try:
        ElementTree.fromstring(svg)
        stats["xml_ok"] = True
    except ElementTree.ParseError as exc:
        stats["xml_ok"] = f"parse error: {exc}"
    (out_dir / f"{stem}.svg").write_text(svg, encoding="utf-8")
(out_dir / f"{stem}.stats.json").write_text(json.dumps(stats, indent=1))
print("STATS", json.dumps(stats))

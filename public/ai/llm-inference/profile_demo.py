"""用 torch.profiler 分别看一次训练和一次推理，只需要 CPU 和 PyTorch。

python profile_demo.py train               # 数据读取故意很慢
python profile_demo.py train --fast-data   # 对照组
python profile_demo.py infer
"""
import argparse
import time

import torch
from torch import nn
from torch.nn import functional as F
from torch.profiler import ProfilerActivity, profile, record_function, schedule

DIM, HEADS = 512, 8


class Block(nn.Module):
    """一层单向注意力 + 前馈，推理时保存 K、V。"""

    def __init__(self):
        super().__init__()
        self.qkv = nn.Linear(DIM, 3 * DIM, bias=False)
        self.out = nn.Linear(DIM, DIM, bias=False)
        self.ffn = nn.Sequential(nn.Linear(DIM, 4 * DIM), nn.GELU(), nn.Linear(4 * DIM, DIM))

    def forward(self, x, cache=None):
        b, t, _ = x.shape
        q, k, v = (y.view(b, t, HEADS, -1).transpose(1, 2) for y in self.qkv(x).chunk(3, -1))
        if cache is not None:  # 解码：把新的 K、V 接到旧的后面
            k, v = torch.cat([cache[0], k], 2), torch.cat([cache[1], v], 2)
        attn = F.scaled_dot_product_attention(q, k, v, is_causal=cache is None)
        x = x + self.out(attn.transpose(1, 2).reshape(b, t, DIM))
        return x + self.ffn(x), (k, v)


def load_batch(delay):
    with record_function("data"):
        time.sleep(delay)  # 代替读盘、解码、分词
        return torch.randn(8, 128, DIM), torch.randn(8, 128, DIM)


def train(delay):
    model = nn.ModuleList([Block() for _ in range(2)])
    opt = torch.optim.AdamW(model.parameters(), lr=1e-4)
    with profile(
        activities=[ProfilerActivity.CPU],
        schedule=schedule(wait=1, warmup=1, active=3, repeat=1),
        on_trace_ready=lambda p: p.export_chrome_trace("train_trace.json"),
    ) as prof:
        for _ in range(5):  # 跳过 1 步，预热 1 步，记录 3 步
            x, target = load_batch(delay)
            with record_function("forward"):
                for block in model:
                    x, _ = block(x)
                loss = F.mse_loss(x, target)
            with record_function("backward"):
                loss.backward()
            with record_function("optimizer"):
                opt.step()
                opt.zero_grad()
            prof.step()  # 告诉 profiler 一步结束了
    report(prof, ["data", "forward", "backward", "optimizer"])


@torch.inference_mode()
def infer():
    model = nn.ModuleList([Block() for _ in range(2)]).eval()

    def run(x, caches):
        new = []
        for block, cache in zip(model, caches):
            x, kv = block(x, cache)
            new.append(kv)
        return x, new

    prompt, token = torch.randn(1, 1024, DIM), torch.randn(1, 1, DIM)
    _, warm = run(prompt, [None, None])  # 两条路径各预热一次，不记录
    run(token, warm)
    with profile(activities=[ProfilerActivity.CPU], record_shapes=True, with_flops=True) as prof:
        with record_function("prefill"):
            _, caches = run(prompt, [None, None])
        with record_function("decode"):
            for _ in range(32):
                _, caches = run(token, caches)
    prof.export_chrome_trace("infer_trace.json")
    report(prof, ["prefill", "decode"])


def report(prof, phases):
    rows = prof.key_averages()
    for row in rows:
        if row.key in phases:
            print(f"阶段 {row.key:<10} 合计 {row.cpu_time_total / 1000:8.1f} ms，{row.count} 次")
    print(rows.table(sort_by="self_cpu_time_total", row_limit=8))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["train", "infer"])
    parser.add_argument("--fast-data", action="store_true")
    args = parser.parse_args()
    torch.manual_seed(0)
    torch.set_num_threads(4)
    train(0.0 if args.fast_data else 0.2) if args.mode == "train" else infer()

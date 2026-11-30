import pathlib
out=pathlib.Path(__file__).resolve().parents[2]/'public/ai/llm-architecture/comparison-timeline.svg'
R='comparison-timeline'
LANES=[('注意力与 KV','blue'),('FFN','green'),('层的混合','violet'),('多模态','amber')]
X0,LW,W=76,218,960
# (年, 内容)；字符串表示横跨四列的骨架节点；列表为 (列, 月, 名称, 说明, 是否发布公告)
rows=[
 ('2017','06 月 · Transformer 论文：之后各项改动的起点'),
 ('2019',[(0,'11 月','MQA','多个 Q 头共用一组 K、V',0)]),
 ('2020',[(1,'02 月','SwiGLU','带门控的 FFN',0),(3,'10 月','ViT','图像切块后当 token',0)]),
 ('2021',[(1,'01 月','Switch','简化 MoE 的专家路由',0)]),
 ('2023','02 月 · LLaMA：Pre-Norm、RMSNorm、SwiGLU、RoPE 用在同一个模型里'),
 ('2023',[(3,'04 月','LLaVA','视觉编码器接语言模型',0),(0,'05 月','GQA','Q 头分组共用 K、V',0),(2,'12 月','Mamba','状态按输入决定取舍',0)]),
 ('2024',[(1,'01 月','Mixtral','8 个专家每次选 2 个',0),(2,'03 月','Jamba','Mamba 与注意力混合',0),(0,'05 月','DeepSeek-V2','MLA：缓存压缩向量',0),(2,'07 月','Gemma 2','局部与全局注意力交替',0),(3,'09 月','Qwen2-VL','动态分辨率、M-RoPE',0),(2,'12 月','Gated DeltaNet','门控加 delta 规则',0),(1,'12 月','DeepSeek-V3','总参 671B，激活 37B',0)]),
 ('2025',[(3,'04 月','Llama 4 发布','原生多模态、早期融合',1),(2,'09 月','Qwen3-Next 发布','线性层与注意力层混合',1),(2,'10 月','Kimi Linear','KDA 层与 MLA 层混合',0)]),
 ('2026',[(2,'02 月','Qwen3.5 发布','混合架构，多模态早期融合',1),(0,'04 月','DeepSeek-V4 预览','按 token 压缩＋稀疏注意力',1)]),
]
b=[]
for i,(n,c) in enumerate(LANES):
    x=X0+i*LW
    b.append(f'<rect x="{x}" y="96" width="{LW-8}" height="34" rx="6" class="{c}"/><text x="{x+(LW-8)/2:g}" y="119" text-anchor="middle" class="t">{n}</text>')
y=144; last=None
for year,c in rows:
    b.append(f'<path d="M24 {y-6}H{W-24}" class="line"/>')
    if year!=last: b.append(f'<text x="24" y="{y+22}" class="t">{year}</text>')
    last=year
    if isinstance(c,str):
        b.append(f'<rect x="{X0}" y="{y}" width="{4*LW-8}" height="34" rx="6" class="gray"/><text x="{X0+12}" y="{y+22}" class="s">{c}</text>')
        y+=46; continue
    used=[0]*4
    for lane,m,name,desc,rel in c:
        x=X0+lane*LW; yy=y+used[lane]*58; used[lane]+=1
        cls=LANES[lane][1]+(' rel' if rel else '')
        b.append(f'<rect x="{x}" y="{yy}" width="{LW-8}" height="50" rx="6" class="{cls}"/><text x="{x+9}" y="{yy+20}" class="n">{m} {name}</text><text x="{x+9}" y="{yy+40}" class="s">{desc}</text>')
    y+=max(used)*58+12
H=y+40
b.append(f'<text x="24" y="{H-18}" class="s">实线框按论文首版提交月份，虚线框按官方发布公告。只列代表性节点；间距不按时间比例，同一年跨列比先后看月份。</text>')
css=f'''#{R}-root text {{ font-family: Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif; fill: #172b3a; }}
#{R}-root .h {{ font-size: 26px; font-weight: 700; }}
#{R}-root .t {{ font-size: 17px; font-weight: 700; }}
#{R}-root .n {{ font-size: 15px; font-weight: 700; }}
#{R}-root .s {{ font-size: 14px; fill: #475569; }}
#{R}-root .blue {{ fill: #eff6ff; stroke: #60a5fa; stroke-width: 2; }}
#{R}-root .green {{ fill: #ecfdf5; stroke: #20a28c; stroke-width: 2; }}
#{R}-root .violet {{ fill: #f5f3ff; stroke: #9b87f5; stroke-width: 2; }}
#{R}-root .amber {{ fill: #fffbeb; stroke: #e0a63a; stroke-width: 2; }}
#{R}-root .gray {{ fill: #f1f5f9; stroke: #cbd5e1; stroke-width: 2; }}
#{R}-root .rel {{ stroke-dasharray: 7 5; }}
#{R}-root .line {{ stroke: #e2e8f0; stroke-width: 1.5; fill: none; }}'''
open(out,'w').write(f'''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" aria-labelledby="{R}-title {R}-desc" id="{R}-root">
<title id="{R}-title">大模型架构演进时间线（2017—2026）</title>
<desc id="{R}-desc">按年份从上到下，分注意力与 KV、FFN、层的混合、多模态四列。起点是 2017 年的 Transformer；注意力一列依次是 MQA、GQA、DeepSeek-V2 的 MLA、DeepSeek-V4；FFN 一列是 SwiGLU、Switch、Mixtral、DeepSeek-V3；层的混合一列是 Mamba、Jamba、Gemma 2、Gated DeltaNet、Qwen3-Next、Kimi Linear、Qwen3.5；多模态一列是 ViT、LLaVA、Qwen2-VL、Llama 4。</desc>
<defs><style>
{css}
</style></defs>
<rect width="{W}" height="{H}" fill="#f8fafc"/>
<text x="24" y="46" class="h">架构改动出现的先后</text>
<text x="24" y="76" class="s">从上往下是时间；同一列自上而下看一条线怎样推进，同一年横向看几条线在同时改什么。</text>
'''+'\n'.join(b)+'\n</svg>\n')
print(W,H)

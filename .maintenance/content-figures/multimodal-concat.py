import pathlib
out=pathlib.Path(__file__).resolve().parents[2]/'public/ai/llm-architecture/multimodal-sequence-concat.svg'
R='multimodal-concat'
def box(x,y,w,cls,label,tc='s'):
    return f'<rect x="{x}" y="{y}" width="{w}" height="40" rx="6" class="{cls}"/><text x="{x+w/2:g}" y="{y+26}" text-anchor="middle" class="{tc}">{label}</text>'
def title(y,t): return f'<text x="32" y="{y}" class="t">{t}</text>'
slots=[(152,'占位'),(228,'占位'),(304,'…'),(380,'占位')]
words=['这张','能','报','多少？']
def tail(y,cls):
    s=box(466,y,110,cls,'视觉结束')
    for i,w in enumerate(words): s+=box(588+i*76,y,70,cls,w)
    return s
b=[]
b.append(title(122,'① 对话模板：一张图先只写 1 个占位符'))
b.append(box(32,136,110,'blue','视觉开始')+box(152,136,298,'gray','image_pad（编号 151655）')+tail(136,'blue'))
b.append(title(214,'② 处理器：按图像 token 数把它展开成 256 个'))
b.append(box(32,228,110,'blue','视觉开始')+''.join(box(x,228,70,'gray',l) for x,l in slots)+tail(228,'blue'))
b.append(title(306,'③ 查词嵌入表：每个编号换成一个 3584 维向量'))
b.append(box(32,320,110,'blue','向量')+''.join(box(x,320,70,'gray',l) for x,l in slots)+''.join(box(x,320,w,'blue','向量') for x,w in [(466,110),(588,70),(664,70),(740,70),(816,70)]))
for x in (187,263,415): b.append(f'<path d="M{x} 420V364" class="edge"/>')
b.append(''.join(box(x,422,70,'amber',l) for x,l in [(152,'图 1'),(228,'图 2'),(304,'…'),(380,'图 256')]))
b.append('<path d="M492 442H456" class="edge"/><rect x="494" y="404" width="434" height="76" rx="8" class="node"/><text x="512" y="434" class="s">图像这一路：448×448 的图 → 视觉编码器</text><text x="512" y="461" class="s">→ 2×2 合并并投影 → [256, 3584]</text>')
b.append(title(520,'④ 按位置替换后，进入语言模型的是同一条序列'))
b.append(box(32,534,110,'blue','向量')+''.join(box(x,534,70,'amber',l) for x,l in [(152,'图 1'),(228,'图 2'),(304,'…'),(380,'图 256')])+''.join(box(x,534,w,'blue','向量') for x,w in [(466,110),(588,70),(664,70),(740,70),(816,70)]))
b.append('<text x="32" y="608" class="s">蓝色来自词嵌入表，橙色来自图像，灰色是等待替换的位置。文字切分为示意，模板里的其他内容未画出。</text>')
css=f'''#{R}-root text {{ font-family: Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif; fill: #172b3a; }}
#{R}-root .h {{ font-size: 26px; font-weight: 700; }}
#{R}-root .t {{ font-size: 18px; font-weight: 600; }}
#{R}-root .s {{ font-size: 15px; fill: #475569; }}
#{R}-root .node {{ fill: #fff; stroke: #cbd5e1; stroke-width: 2; }}
#{R}-root .blue {{ fill: #eff6ff; stroke: #60a5fa; stroke-width: 2; }}
#{R}-root .amber {{ fill: #fffbeb; stroke: #e0a63a; stroke-width: 2; }}
#{R}-root .gray {{ fill: #f1f5f9; stroke: #94a3b8; stroke-width: 2; stroke-dasharray: 6 4; }}
#{R}-root .edge {{ fill: none; stroke: #b7791f; stroke-width: 2.5; marker-end: url(#{R}-arrow); }}'''
svg=f'''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="960" height="632" viewBox="0 0 960 632" role="img" aria-labelledby="{R}-title {R}-desc" id="{R}-root">
<title id="{R}-title">图像向量和文字向量拼进同一条序列</title>
<desc id="{R}-desc">对话模板里一张图先写成 1 个 image_pad 占位符；处理器按图像 token 数展开成 256 个；全部编号查词嵌入表得到向量；再把 256 个占位位置的向量依次换成视觉编码器和投影层输出的图像向量，前后的文字向量不变，整条序列一起进入语言模型。</desc>
<defs><style>
{css}
</style><marker id="{R}-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#b7791f"/></marker></defs>
<rect width="960" height="632" fill="#f8fafc"/>
<text x="32" y="46" class="h">图和问题怎样排进同一条序列</text>
<text x="32" y="78" class="s">以 Qwen2.5-VL-7B 为例：一张 448×448 的图，后面跟着问题“这张能报多少？”</text>
''' + '\n'.join(b) + '\n</svg>\n'
open(out,'w').write(svg)

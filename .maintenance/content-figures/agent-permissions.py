"""AI 代人操作后台：两张机制图。运行：python3 .maintenance/content-figures/agent-permissions.py"""
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'public' / 'architecture'
FILL = {'blue': ('#eff6ff', '#60a5fa'), 'green': ('#ecfdf5', '#20a28c'),
        'orange': ('#fff7ed', '#f59e0b'), 'gray': ('#ffffff', '#94a3b8')}


def svg(name, height, title, desc, body):
    return f'''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="960" height="{height}" viewBox="0 0 960 {height}" role="img" aria-labelledby="{name}-title {name}-desc" id="{name}">
<title id="{name}-title">{title}</title>
<desc id="{name}-desc">{desc}</desc>
<defs><style>
#{name} text {{ font-family: Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif; fill: #172b3a; }}
#{name} .h {{ font-size: 26px; font-weight: 700; }}
#{name} .t {{ font-size: 19px; font-weight: 600; }}
#{name} .s {{ font-size: 16px; fill: #475569; }}
#{name} .a {{ fill: none; stroke: #3b82f6; stroke-width: 2.5; marker-end: url(#{name}-a); }}
#{name} .n {{ fill: none; stroke: #d97706; stroke-width: 2.5; stroke-dasharray: 8 6; marker-end: url(#{name}-n); }}
</style>
<marker id="{name}-a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#3b82f6"/></marker>
<marker id="{name}-n" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#d97706"/></marker></defs>
<rect width="960" height="{height}" fill="#f8fafc"/>
<text x="32" y="46" class="h">{title}</text>
{body}
</svg>
'''


def box(x, y, w, h, kind, title, *lines):
    fill, stroke = FILL[kind]
    cx = x + w / 2
    top = y + h / 2 - (len(lines) * 24) / 2 + 6
    parts = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="{fill}" stroke="{stroke}" stroke-width="2"/>',
             f'<text x="{cx}" y="{top}" text-anchor="middle" class="t">{title}</text>']
    parts += [f'<text x="{cx}" y="{top + 26 + i * 23}" text-anchor="middle" class="s">{line}</text>' for i, line in enumerate(lines)]
    return ''.join(parts)


def arrow(d, cls='a'):
    return f'<path d="{d}" class="{cls}"/>'


def label(x, y, text, anchor='middle'):
    return f'<text x="{x}" y="{y}" text-anchor="{anchor}" class="s">{text}</text>'


one = ''.join([
    box(32, 82, 272, 76, 'blue', '管理页面', '人点击按钮'),
    box(344, 82, 272, 76, 'blue', 'AI 工具（MCP）', '用本人的连接调用'),
    box(656, 82, 272, 76, 'blue', '聊天助手', '本人发来一句话'),
    arrow('M168 158V192H400V218'), arrow('M480 158V218'), arrow('M792 158V192H560V218'),
    box(290, 222, 380, 98, 'green', '同一份操作定义', '检查权限与防越权、校验参数', 'AI 发起的修改先试运行'),
    arrow('M480 320V362'),
    box(290, 366, 380, 76, 'gray', '这次需要本人确认吗', '页面点击本身就是确认'),
    arrow('M290 404H168V500'), label(180, 458, '不需要', 'start'),
    arrow('M670 404H792V500'), label(780, 458, '需要', 'end'),
    box(32, 504, 272, 98, 'green', '执行并记审计', '注明经由哪个 AI 连接'),
    box(656, 504, 272, 98, 'orange', '生成待确认操作', '明细由服务端计算', '默认 10 分钟内有效'),
    arrow('M656 553H620'),
    box(344, 504, 272, 98, 'blue', '只有发起人能确认', '确认时重新检查权限', '并重新执行校验'),
    arrow('M344 553H308'),
    arrow('M480 602V640', 'n'), label(480, 668, '拒绝、过期、权限已收回或账号已停用：不执行'),
])

two = ''.join([
    label(32, 82, '以“让助手在代码仓库里建一个分支”为例，任何一道不通过就停下。', 'start'),
    box(32, 106, 400, 76, 'blue', '① 平台权限', '角色里有“用本人授权操作仓库”吗'),
    box(32, 218, 400, 76, 'blue', '② 操作名单（可选）', '通配的所有者也要在名单里才能写'),
    box(32, 330, 400, 76, 'green', '③ 本人授权', '本人托管了令牌，范围刚好够用'),
    box(32, 442, 400, 76, 'green', '④ 开放的操作', '只提供列出的操作，没有合并和删除'),
    box(32, 554, 400, 76, 'orange', '⑤ 本人确认', '看完整内容后点确认'),
    arrow('M232 182V214'), arrow('M232 294V326'), arrow('M232 406V438'), arrow('M232 518V550'), arrow('M232 630V668'),
    box(92, 672, 280, 64, 'gray', '以本人身份调用仓库接口'),
    arrow('M432 144H504', 'n'), arrow('M432 256H504', 'n'), arrow('M432 368H504', 'n'), arrow('M432 480H504', 'n'), arrow('M432 592H504', 'n'),
    box(508, 106, 420, 76, 'gray', '看不到这项操作', '角色收回后，下一次调用就生效'),
    box(508, 218, 420, 76, 'gray', '只能读', '写权限按名单单独收紧'),
    box(508, 330, 420, 76, 'gray', '当场发授权入口', '授权后接着原请求；超范围的令牌不保存'),
    box(508, 442, 420, 76, 'gray', '拒绝', '令牌能做的事再多，平台也不代做'),
    box(508, 554, 420, 76, 'gray', '不执行', '拒绝或过期，仓库不会有任何改动'),
])

(OUT / 'agent-one-operation.svg').write_text(svg(
    'agent-op', 696, '三个入口共用一份操作，确认放在执行之前',
    '管理页面、AI 工具和聊天助手调用同一份操作定义，统一检查权限、防越权和参数。不需要确认的直接执行并记审计；需要确认的生成待确认操作，只有发起人本人能确认，确认时重新检查权限。拒绝、过期、权限收回或账号停用时不执行。', one), encoding='utf-8')
(OUT / 'agent-delegation-gates.svg').write_text(svg(
    'agent-gates', 760, '代用本人授权要过的五道门',
    '依次检查平台权限、可选的操作名单、本人托管的授权及其范围、平台开放的操作清单和本人确认。任何一道不通过就停止：看不到操作、只能读、发授权入口、拒绝或不执行。全部通过才以本人身份调用仓库接口。', two), encoding='utf-8')

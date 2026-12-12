"""AI 原生协作平台两篇文章的四张图。运行：python3 .maintenance/content-figures/ai-native-platform.py

输出：
  public/ai/ai-native-platform/request-gates.svg   方法论篇：一次请求经过的关口
  public/ai/ai-native-platform/rule-checks.svg     方法论篇：规则落在哪一道检查上
  public/architecture/ai-platform-architecture.svg 项目篇：组件关系与数据流
  public/architecture/ai-platform-feedback-loop.svg 项目篇：一条反馈从提交到验收
文字宽度按中文 1 个字号、ASCII 0.58 个字号估算，超出所在方框时直接报错。
"""
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[2] / 'public'
FILL = {'blue': ('#eff6ff', '#60a5fa'), 'green': ('#ecfdf5', '#20a28c'),
        'orange': ('#fff7ed', '#f59e0b'), 'gray': ('#ffffff', '#94a3b8'),
        'violet': ('#f5f3ff', '#8b5cf6'), 'shell': ('#f1f5f9', '#94a3b8')}
LINE = {'a': '#3b82f6', 'n': '#d97706', 'g': '#64748b', 'v': '#7c3aed'}
SIZE = {'h': 26, 't': 18, 's': 15, 'k': 13}


def width(text, size, bold=False):
    w = sum(size if ord(c) > 0x2e7f else size * 0.58 for c in text)
    return w * (1.06 if bold else 1)


class Fig:
    def __init__(self, name, w, h, title, desc):
        self.name, self.w, self.h, self.title, self.desc, self.o = name, w, h, title, desc, []

    def text(self, x, y, t, cls='s', anchor='middle', limit=None):
        if limit is not None:
            need = width(t, SIZE[cls], cls in ('h', 't'))
            assert need <= limit, f'{self.name}: 「{t}」宽 {need:.0f} 超过 {limit:.0f}'
        self.o.append(f'<text x="{x}" y="{y}" text-anchor="{anchor}" class="{cls}">{escape(t)}</text>')

    def box(self, x, y, w, h, kind, title, *lines, dash=False):
        fill, stroke = FILL[kind]
        d = ' stroke-dasharray="7 5"' if dash else ''
        self.o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="{fill}" stroke="{stroke}" stroke-width="2"{d}/>')
        n = len(lines)
        block = 22 + n * 22
        top = y + (h - block) / 2 + 17
        assert top - 17 >= y + 4 and top + n * 22 <= y + h, f'{self.name}: 「{title}」行数超出方框高度'
        cx = x + w / 2
        self.text(cx, top, title, 't', limit=w - 20)
        for i, line in enumerate(lines):
            self.text(cx, top + 25 + i * 22, line, 's', limit=w - 20)

    def group(self, x, y, w, h, label):
        fill, stroke = FILL['shell']
        self.o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="{fill}" stroke="{stroke}" stroke-width="1.5" stroke-dasharray="6 5"/>')
        self.text(x + 16, y + 24, label, 'k', 'start', limit=w - 32)

    def arrow(self, d, k='a', dash=False):
        ds = ' stroke-dasharray="8 6"' if dash else ''
        self.o.append(f'<path d="{d}" fill="none" stroke="{LINE[k]}" stroke-width="2.5"{ds} marker-end="url(#{self.name}-{k})"/>')

    def label(self, x, y, t, anchor='middle', limit=None, cls='k'):
        self.text(x, y, t, cls, anchor, limit)

    def dot(self, x, y, kind):
        if kind == 'block':
            self.o.append(f'<circle cx="{x}" cy="{y}" r="6" fill="#dc2626"/>')
        else:
            self.o.append(f'<circle cx="{x}" cy="{y}" r="5.5" fill="#ffffff" stroke="#64748b" stroke-width="2"/>')

    def save(self, rel):
        n = self.name
        css = [f"#{n} text {{ font-family: Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif; fill: #172b3a; }}",
               f"#{n} .h {{ font-size: {SIZE['h']}px; font-weight: 700; }}",
               f"#{n} .t {{ font-size: {SIZE['t']}px; font-weight: 600; }}",
               f"#{n} .s {{ font-size: {SIZE['s']}px; fill: #475569; }}",
               f"#{n} .k {{ font-size: {SIZE['k']}px; fill: #475569; }}"]
        mk = ''.join(f'<marker id="{n}-{k}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="{c}"/></marker>' for k, c in LINE.items())
        out = f'''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="{self.w}" height="{self.h}" viewBox="0 0 {self.w} {self.h}" role="img" aria-labelledby="{n}-title {n}-desc" id="{n}">
<title id="{n}-title">{escape(self.title)}</title>
<desc id="{n}-desc">{escape(self.desc)}</desc>
<defs><style>
''' + '\n'.join(css) + f'''
</style>{mk}</defs>
<rect width="{self.w}" height="{self.h}" fill="#f8fafc"/>
<text x="32" y="46" class="h">{escape(self.title)}</text>
''' + '\n'.join(self.o) + '\n</svg>\n'
        path = ROOT / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(out)


# 1. 一次请求经过的关口 -------------------------------------------------------
f = Fig('request-gates', 960, 600, '一次请求经过的关口',
        'IM 助手和成员的 AI 工具只持有平台授权；网关依次核对身份、按权限与授权范围的交集列出能力、按操作类型决定直接执行或本人确认，再附签名断言转发给子系统，并写入审计。')
f.box(32, 84, 260, 104, 'blue', 'AI 入口', 'IM 助手、成员的 AI 工具', '只持有平台为本人签发的授权')
f.box(350, 84, 260, 104, 'green', '① 身份', '令牌摘要 → 授权 → 本人账号', '过期、停用、撤销即失效')
f.box(668, 84, 260, 104, 'green', '② 能力目录', '本人当前权限 ∩ 授权范围', '只列出交集里的能力')
f.arrow('M292 136H344')
f.arrow('M610 136H662')
f.box(668, 244, 260, 110, 'green', '③ 要不要确认', '查看、改本人内容：直接执行', '删除·改权限·对外·批量：确认')
f.arrow('M798 188V238')
f.box(350, 244, 250, 110, 'green', '④ 委托转发', '附平台签名的调用人断言', 'Ed25519 · 60 秒 · 受众与工具')
f.arrow('M668 299H606')
f.label(634, 290, '直接执行')
f.box(32, 244, 260, 110, 'violet', '子系统', '用平台的 JWKS 验签', '只按断言里的人过滤数据')
f.arrow('M350 299H298')
f.box(668, 420, 260, 104, 'orange', '本人确认', '在原对话答复，或点 IM 卡片', '确认时按当前权限重新校验')
f.arrow('M798 354V414')
f.label(806, 388, '需要确认', 'start')
f.arrow('M668 472H560V360')
f.label(614, 462, '同意后')
f.box(32, 420, 470, 104, 'gray', '调用审计', '人 · 授权 · 系统 · 能力 · 结果 · 耗时', '不记参数原文，凭据不进日志')
f.arrow('M430 354V414', 'g')
f.arrow('M32 566H70', 'n', dash=True)
f.label(80, 571, '任何一关不通过：返回错误结果并说明缺什么权限、找谁开通、去哪里重新连接', 'start', limit=860, cls='s')
f.save('ai/ai-native-platform/request-gates.svg')


# 2. 规则落在哪一道检查上 -----------------------------------------------------
f = Fig('rule-checks', 960, 620, '规则落在哪一道检查上',
        '同一组规则分别由开发脚本、单元测试、Agent 门禁、行为基线和评审检查；越往右越晚、越贵。会造成损坏的拦下，其余只提醒并写明怎么继续。')
cols = [
    ('开发脚本', '写代码时', [('block', '文件放错目录'), ('block', '依赖方向反了'), ('block', '核心出现企业取值')]),
    ('单元测试', '提交前', [('block', '接口没登记操作'), ('block', '能力清单漏项'), ('block', '规范示例与代码不符')]),
    ('Agent 门禁', '合并请求', [('block', '改授权凭据或发布'), ('block', '删测试、加跳过'), ('block', '说明缺四段之一'),
                            ('note', '超过规模上限'), ('note', '断言变少')]),
    ('行为基线', '升级与发布前', [('block', '接口快照变化'), ('block', '路由与菜单变化'), ('note', '有意改变用脚本更新')]),
    ('评审', '合并前', [('judge', '语义上的削弱'), ('judge', '检查本身失效'), ('judge', '指令当资料看')]),
]
x0, cw, gap = 24, 176, 8
f.arrow('M40 92H920', 'g')
f.label(480, 82, '越往右越晚发现，返工越贵')
for i, (name, when, items) in enumerate(cols):
    x = x0 + i * (cw + gap)
    kind = 'violet' if name == '评审' else ('blue' if name == 'Agent 门禁' else 'green')
    f.box(x, 108, cw, 76, kind, name, when)
    fill, stroke = FILL['gray']
    f.o.append(f'<rect x="{x}" y="196" width="{cw}" height="300" rx="8" fill="{fill}" stroke="{stroke}" stroke-width="1.5"/>')
    for j, (k, t) in enumerate(items):
        y = 230 + j * 52
        if k == 'judge':
            f.o.append(f'<rect x="{x + 12}" y="{y - 7}" width="12" height="12" rx="2" fill="#8b5cf6"/>')
        else:
            f.dot(x + 18, y - 1, k)
        f.text(x + 32, y + 5, t, 's', 'start', limit=cw - 40)
f.dot(48, 540, 'block')
f.label(62, 545, '拦下：位置、依赖、授权凭据、发布文件、删测试', 'start', limit=420, cls='s')
f.dot(500, 540, 'note')
f.label(514, 545, '提醒：超 10 个文件或 500 行、断言变少，写明怎么继续', 'start', limit=420, cls='s')
f.o.append('<rect x="42" y="569" width="12" height="12" rx="2" fill="#8b5cf6"/>')
f.label(62, 580, '判断：门禁看不出的语义问题，由评审 Agent 和负责人处理', 'start', limit=860, cls='s')
f.save('ai/ai-native-platform/rule-checks.svg')


# 3. 平台架构 -----------------------------------------------------------------
f = Fig('ai-platform-architecture', 960, 636, '平台的组件与数据流',
        '四个入口经平台的身份与授权、MCP 网关、审计和事件投递连到各子系统；任务协作系统把任务派给执行机上的执行 Agent，执行 Agent 向代码仓库提交合并请求，主机发布代理拉取产物替换平台。')
ents = [('桌面 Agent 工作台', '电脑 · 网页 · 手机'), ('成员的 AI 工具', 'Claude Code · Codex'),
        ('IM 助手', '私聊 · 群 · 卡片'), ('浏览器控制台', '授权 · 审计 · 管理')]
for i, (t, s) in enumerate(ents):
    f.box(24, 92 + i * 84, 196, 70, 'blue', t, s)
    f.arrow(f'M220 {127 + i * 84}H264')
f.group(268, 74, 424, 344, '统一授权与协作平台（单进程）')
f.box(284, 108, 184, 92, 'green', '身份与授权', 'IM 登录 · 角色权限点', '签发 · 续期 · 撤销')
f.box(492, 108, 184, 92, 'green', 'MCP 网关', '按授权列出能力', '原地确认 · 附断言')
f.arrow('M468 154H486')
f.box(284, 214, 190, 74, 'gray', '调用审计', '不记参数原文')
f.box(486, 214, 190, 74, 'green', '事件与通知', '订阅 · 投递 · 消息')
f.box(284, 302, 392, 98, 'green', '插件', '服务器与 GPU · 云费用 · IM 文档与日程', '代码仓库 · 共享密钥目录 · 交付授权')
subs = [('任务协作系统', '任务 · 项目 · 闭环'), ('评测与测试数据', '实时语音服务'),
        ('VPN 与模型网关', '算法流水线 · 模型交付'), ('企业 IM 开放平台', '登录 · 事件 · 卡片')]
for i, (t, s) in enumerate(subs):
    f.box(736, 92 + i * 84, 196, 70, 'violet', t, s)
for i in range(3):
    f.arrow(f'M676 {140 + i * 6}C705 {140 + i * 6} 705 {127 + i * 84} 730 {127 + i * 84}')
f.arrow('M736 316C706 316 706 251 682 251', 'v', dash=True)
f.label(712, 340, '事件')
f.arrow('M736 379H682', 'g')
f.label(709, 400, '长连接')
f.group(24, 452, 912, 160, '研发与发布')
f.box(40, 494, 240, 92, 'orange', '主机发布代理', '轮询产物 · 核对哈希', '先换辅助程序 · 失败换回')
f.box(360, 494, 240, 92, 'gray', '代码仓库与流水线', '只从主干发布 · 编译校验', '发布人点一次')
f.box(680, 494, 240, 92, 'violet', '执行机 · 执行 Agent', '专用账号 · 只开合并请求', '实现与评审分开')
f.arrow('M680 540H606')
f.label(641, 530, '开合并请求')
f.arrow('M360 540H286')
f.label(321, 530, '产物')
f.arrow('M160 494V442H310V424')
f.label(168, 435, '替换平台', 'start')
f.arrow('M934 127H946V540H926', 'v', dash=True)
f.label(928, 440, '派任务', 'end')
f.save('architecture/ai-platform-architecture.svg')


# 4. 一条反馈从提交到验收 -----------------------------------------------------
f = Fig('ai-platform-feedback-loop', 960, 650, '一条反馈从提交到验收',
        '反馈经平台建任务，执行 Agent 写目标合同并实现，流水线与 Agent 门禁检查、评审 Agent 只读评审，失败或打回回到实现；负责人看四段说明合并，主干发布后平台核对线上已包含，再请提交人验收。处理不了的转人工。')
f.o.append('<rect x="560" y="64" width="14" height="14" rx="3" fill="#ecfdf5" stroke="#20a28c" stroke-width="2"/>')
f.label(580, 76, '平台', 'start')
f.o.append('<rect x="630" y="64" width="14" height="14" rx="3" fill="#eff6ff" stroke="#60a5fa" stroke-width="2"/>')
f.label(650, 76, 'Agent 与检查', 'start')
f.o.append('<rect x="752" y="64" width="14" height="14" rx="3" fill="#fff7ed" stroke="#f59e0b" stroke-width="2"/>')
f.label(772, 76, '人', 'start')
X = [24, 342, 660]
W = 276
f.box(X[0], 98, W, 104, 'orange', '成员提交反馈', 'IM 私聊、群截图、AI 工具', '或工作台的反馈命令')
f.box(X[1], 98, W, 104, 'green', '建任务', '当场回任务链接 · 按项目归属', '每人每小时 20 条 · 去重')
f.box(X[2], 98, W, 104, 'blue', '写目标合同', '验收标准逐条编号', '允许改的目录 · 不做什么')
f.arrow('M300 150H336')
f.arrow('M618 150H654')
f.box(X[2], 262, W, 104, 'blue', '实现', '先写会失败的检查，再改', '任务分支 · 草稿合并请求')
f.arrow('M798 202V256')
f.box(X[1], 262, W, 104, 'blue', '流水线与 Agent 门禁', '格式 · 测试 · 目录清单', '敏感文件 · 删测试 · 四段说明')
f.arrow('M660 300H624')
f.arrow('M618 334H654', 'n', dash=True)
f.label(636, 352, '失败')
f.box(X[0], 262, W, 104, 'blue', '评审 Agent（只读）', '先看目标、差异和流水线', '逐条给证据 · 指令当资料')
f.arrow('M342 300H306')
f.arrow('M162 366V384H798V372', 'n', dash=True)
f.label(480, 402, '打回，回到实现')
f.box(X[0], 426, W, 104, 'orange', '负责人合并', '看问题、原因、解决、验证', '在卡片上用本人授权合并')
f.arrow('M110 366V420')
f.label(102, 396, '通过', 'end')
f.box(X[1], 426, W, 104, 'green', '主干发布', '主机拉取 · 核对哈希', '健康检查失败自动换回')
f.box(X[2], 426, W, 104, 'orange', '核对与验收', '平台确认线上已包含这次合并', '提交人验收 · 负责人改完成')
f.arrow('M300 478H336')
f.arrow('M618 478H654')
f.o.append('<rect x="24" y="556" width="912" height="72" rx="8" fill="#fff7ed" stroke="#f59e0b" stroke-width="2" stroke-dasharray="7 5"/>')
f.label(44, 584, '转人工：目标写不清；同一问题返工两轮仍不过；要改授权、凭据、计费、数据迁移或发布脚本；', 'start', limit=880, cls='s')
f.label(44, 610, '需求有歧义；超过 10 个文件或 500 行；评审无法判断。由负责人接手，之后同样经过合并与验收。', 'start', limit=880, cls='s')
f.save('architecture/ai-platform-feedback-loop.svg')
print('ok')

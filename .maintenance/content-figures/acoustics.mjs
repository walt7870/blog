import { writeFileSync } from 'node:fs'
const OUT = new URL('../../public/acoustics/', import.meta.url).pathname
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const T = (x, y, s, c = 's', extra = '') => `<text x="${x}" y="${y}" class="${c}"${extra}>${esc(s)}</text>`
const R = (x, y, w, h, c, rx = 8) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" class="${c}"/>`
// 带文字的框，data-node 供越框检查
const N = (id, x, y, w, h, c, title, lines = []) => `<g data-node="${id}">${R(x, y, w, h, c)}${T(x + 14, y + 29, title, 't')}${lines.map((l, i) => T(x + 14, y + 54 + i * 22, l)).join('')}</g>`
function svg(id, h, title, desc, head, sub, body) {
  const p = `#${id}-root`
  writeFileSync(OUT + id + '.svg', `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="960" height="${h}" viewBox="0 0 960 ${h}" role="img" aria-labelledby="${id}-title ${id}-desc" id="${id}-root">
<title id="${id}-title">${esc(title)}</title>
<desc id="${id}-desc">${esc(desc)}</desc>
<defs><style>
${p} text { font-family: Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif; fill: #172b3a; }
${p} .h { font-size: 26px; font-weight: 700; }
${p} .t { font-size: 18px; font-weight: 600; }
${p} .s { font-size: 15px; fill: #475569; }
${p} .blue { fill: #eff6ff; stroke: #60a5fa; stroke-width: 2; }
${p} .green { fill: #ecfdf5; stroke: #20a28c; stroke-width: 2; }
${p} .violet { fill: #f5f3ff; stroke: #8b7cf6; stroke-width: 2; }
${p} .amber { fill: #fffbeb; stroke: #d9a22b; stroke-width: 2; }
${p} .gray { fill: #f1f5f9; stroke: #cbd5e1; stroke-width: 2; }
${p} .out { fill: none; stroke: #3b82f6; stroke-width: 2.5; marker-end: url(#${id}-a); }
${p} .back { fill: none; stroke: #20a28c; stroke-width: 2.5; stroke-dasharray: 8 6; marker-end: url(#${id}-b); }
${p} .line { fill: none; stroke: #94a3b8; stroke-width: 1.5; }
</style><marker id="${id}-a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#3b82f6"/></marker><marker id="${id}-b" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#20a28c"/></marker></defs>
<rect width="960" height="${h}" fill="#f8fafc"/>
${T(32, 46, head, 'h')}
${T(32, 78, sub)}
${body}</svg>
`)
}

// 1 掩码式语音增强
{
  let b = ''
  b += N('in', 32, 112, 196, 82, 'gray', '带噪语音', ['麦克风波形'])
  b += N('feat', 270, 112, 196, 82, 'blue', '时频表示', ['分帧后做 STFT'])
  b += N('net', 508, 112, 196, 82, 'violet', '神经网络', ['看当前帧和历史帧'])
  b += N('mask', 746, 112, 182, 82, 'amber', '掩码或增益', ['每个时频块一个值'])
  b += '<path d="M230 153H264" class="out"/><path d="M468 153H502" class="out"/><path d="M706 153H740" class="out"/>'
  b += N('mul', 508, 262, 196, 82, 'green', '逐块相乘', ['带噪频谱 × 掩码'])
  b += N('inv', 270, 262, 196, 82, 'blue', '逆变换', ['时频块变回波形'])
  b += N('o', 32, 262, 196, 82, 'gray', '增强后语音', ['交给通话或 ASR'])
  b += '<path d="M837 196V303H710" class="out"/><path d="M506 303H472" class="out"/><path d="M268 303H234" class="out"/>'
  b += '<path d="M368 196V232H570V256" class="back"/>' + T(380, 224, '原带噪频谱')
  // 示意频带
  const gains = [0.95, 0.9, 0.15, 0.1, 0.8, 0.2]
  b += T(32, 388, '一帧里 6 个频带的增益（示意值）：', 't')
  gains.forEach((g, i) => { const x = 360 + i * 94; b += `<rect x="${x}" y="368" width="78" height="26" rx="4" fill="#20a28c" fill-opacity="${0.12 + g * 0.5}"/>` + T(x + 39, 386, g.toFixed(2), 's', ' text-anchor="middle"') })
  b += T(32, 424, '接近 1 的频带原样保留，接近 0 的频带压低。判错时被压掉的是语音，留下的是噪声。')
  svg('se-mask-flow', 450, '掩码式语音增强的处理过程', '带噪波形分帧做短时傅里叶变换，神经网络根据时频表示估计每个时频块的掩码或增益，与带噪频谱相乘后做逆变换，得到增强后的语音。', '模型型语音增强：估计“每一块留多少”', '最常见的结构。网络输出的是掩码或增益，再作用到原来的带噪频谱上。', b)
}

// 2 VAD 结构演进
{
  let b = ''
  const rows = [
    ['gray', '能量阈值', '这一帧有多响', '比较帧能量和噪声底。响的非语音挡不住。', 'e'],
    ['amber', '统计模型：WebRTC VAD', '6 个频带上，更像语音还是噪声', '每个频带用 2 个高斯分量分别描述噪声和语音。', 'g'],
    ['blue', '循环网络：如 LSTM', '当前帧 + 一个不断更新的状态', '历史压进状态里；流式使用时每路会话保存状态。', 'r'],
    ['green', '卷积与记忆块：MarbleNet、FSMN', '固定长度的前后若干帧', '看多远由结构决定；看未来帧要多等同样长的时间。', 'c'],
    ['violet', '分割模型：pyannote', '一整段窗口，一次输出多路结果', '同时给出“有没有人说”“几个人”“哪里重叠”。', 's'],
  ]
  rows.forEach(([c, name, see, note], i) => {
    const y = 108 + i * 96
    b += N('r' + i, 32, y, 330, 80, c, name, [see])
    // 小示意：当前帧与可见范围
    for (let k = 0; k < 10; k++) {
      const x = 390 + k * 22
      const on = i < 2 ? k === 6 : i === 2 ? k === 6 : i === 3 ? k >= 3 && k <= 7 : true
      const past = i === 2 && k < 6
      b += `<rect x="${x}" y="${y + 14}" width="18" height="28" rx="3" fill="${on ? '#3b82f6' : past ? '#bfdbfe' : '#e2e8f0'}"/>`
    }
    b += T(390, y + 68, note)
  })
  b += '<rect x="32" y="598" width="18" height="18" rx="3" fill="#3b82f6"/>' + T(58, 613, '直接参与这次判断的帧') + '<rect x="260" y="598" width="18" height="18" rx="3" fill="#bfdbfe"/>' + T(286, 613, '经由状态间接影响的历史帧') + T(520, 613, '格子数量只表示“看多大范围”。')
  svg('vad-model-evolution', 640, 'VAD 结构怎样利用上下文', '从能量阈值、高斯混合模型、循环网络、卷积与记忆块到分割模型，依次比较判断一帧时能利用哪些帧。', 'VAD 结构的几种做法：判断时能看到多少', '自上而下大致按出现先后排列。新结构没有淘汰旧结构，能量门限和 WebRTC VAD 仍在使用。', b)
}

// 3 三个判断
{
  let b = ''
  const x0 = 236, w = 172
  const cols = [['电视在播新闻', '背景声'], ['小林对家人说', '“晚饭吃什么”'], ['小林对音箱说', '“把音量调小”'], ['客人对音箱说', '“放首歌”']]
  cols.forEach(([a, c], i) => { b += N('c' + i, x0 + i * (w + 4), 106, w, 70, 'gray', a, []) + T(x0 + i * (w + 4) + 14, 160, c) })
  const rows = [
    ['VAD', '有没有人声', [1, 1, 1, 1]],
    ['目标说话人 VAD', '是不是小林在说', [0, 1, 1, 0]],
    ['设备指向检测', '是不是在对设备说', [0, 0, 1, 1]],
  ]
  rows.forEach(([name, q, v], r) => {
    const y = 196 + r * 80
    b += N('q' + r, 32, y, 196, 68, 'blue', name, []) + T(46, y + 54, q)
    v.forEach((on, i) => { const x = x0 + i * (w + 4); b += `<g data-node="v${r}${i}">${R(x, y, w, 68, on ? 'green' : 'gray')}${T(x + w / 2, y + 40, on ? '是' : '否', 't', ' text-anchor="middle"')}</g>` })
  })
  b += T(32, 458, '前提：小林登记过声音。每一行是理想判断结果，实际模型输出分数，需要门限，也会判错。')
  svg('vad-device-directed', 484, 'VAD、目标说话人 VAD 和设备指向检测回答不同的问题', '客厅里四段声音：电视、小林对家人说话、小林对音箱说话、客人对音箱说话。VAD 对四段都判为有人声；目标说话人 VAD 只对小林的两段判为是；设备指向检测只对说给音箱的两段判为是。', '同一间客厅，三个不同的问题', '四段声音依次出现，看每个判断放行哪几段。', b)
}

// 4 对齐方式
{
  let b = ''
  const frames = 8, chars = ['打', '开', '空', '调'], cell = 40
  const gx = [72, 548], top = 188
  const grid = (ox) => {
    let s = ''
    chars.forEach((c, u) => { s += T(ox - 28, top + (3 - u) * cell + 26, c, 't') })
    for (let t = 0; t < frames; t++) s += T(ox + t * cell + cell / 2, top + 4 * cell + 22, t + 1, 's', ' text-anchor="middle"')
    s += T(ox + frames * cell / 2, top + 4 * cell + 46, '编码器帧（时间 →）', 's', ' text-anchor="middle"')
    return s
  }
  b += T(32, 128, '传导器（Transducer）', 't') + T(32, 154, '在格点上走一条路：向右读下一帧，向上写一个字')
  b += grid(gx[0])
  for (let t = 0; t <= frames; t++) b += `<path d="M${gx[0] + t * cell} ${top}v${4 * cell}" class="line" stroke-opacity=".45"/>`
  for (let u = 0; u <= 4; u++) b += `<path d="M${gx[0]} ${top + u * cell}h${frames * cell}" class="line" stroke-opacity=".45"/>`
  // 路径：读 2 帧，写打；读 1 帧，写开；读 3 帧，写空、调
  const moves = 'RRURUPRRRUURR'.replace('P', '')
  let px = gx[0], py = top + 4 * cell
  for (const m of moves) {
    const nx = m === 'R' ? px + cell : px, ny = m === 'U' ? py - cell : py
    b += `<path d="M${px} ${py}L${nx} ${ny}" fill="none" stroke="${m === 'U' ? '#20a28c' : '#3b82f6'}" stroke-width="5" stroke-linecap="round"/>`
    px = nx; py = ny
  }
  b += `<circle cx="${gx[0]}" cy="${top + 4 * cell}" r="6" fill="#172b3a"/><circle cx="${px}" cy="${py}" r="6" fill="#172b3a"/>`
  b += T(500, 128, '注意力解码器', 't') + T(500, 154, '每写一个字，给全部帧分配一次权重（每行合计 1）')
  b += grid(gx[1])
  const att = [
    [0.10, 0.60, 0.25, 0.05, 0, 0, 0, 0],
    [0, 0.10, 0.30, 0.50, 0.10, 0, 0, 0],
    [0, 0, 0, 0.05, 0.25, 0.55, 0.15, 0],
    [0, 0, 0, 0, 0.05, 0.20, 0.55, 0.20],
  ]
  att.forEach((row, u) => row.forEach((v, t) => { b += `<rect x="${gx[1] + t * cell + 1}" y="${top + (3 - u) * cell + 1}" width="${cell - 2}" height="${cell - 2}" rx="4" fill="${v ? '#d97706' : '#e2e8f0'}" fill-opacity="${v ? 0.15 + v * 1.3 > 1 ? 1 : 0.15 + v * 1.3 : 0.7}"/>` }))
  b += '<path d="M32 438h40" stroke="#3b82f6" stroke-width="5"/>' + T(80, 443, '输出空白：前进一帧') + '<path d="M260 438h40" stroke="#20a28c" stroke-width="5"/>' + T(308, 443, '输出一个字')
  b += '<rect x="500" y="429" width="18" height="18" rx="3" fill="#d97706"/>' + T(526, 443, '颜色越深，这个字越依赖这一帧')
  b += T(32, 478, '路径只能向右和向上，写字顺序不会倒退。') + T(500, 478, '结构本身不限制下一行的位置，顺序靠训练学出来。')
  svg('asr-alignment-paths', 504, '传导器和注意力解码器怎样把帧和字对上', '左图是传导器的格点：横轴是编码器帧，纵轴是已写出的字，一条只向右或向上的路径从左下走到右上。右图是注意力权重：每个字对应一行权重，分布在若干帧上，权重集中的位置大体随时间向后移动。', '“打开空调”：两种对齐方式', '同样的 8 帧音频和 4 个字。路径和权重都是手工画的示意。', b)
}

// 5 WaveNet 空洞因果卷积
{
  let b = ''
  const n = 16, x = i => 214 + i * 46
  const ys = [452, 378, 304, 230, 156]
  const names = ['输入采样点', '第 1 层，间隔 1', '第 2 层，间隔 2', '第 3 层，间隔 4', '第 4 层，间隔 8']
  const need = [new Set(), new Set(), new Set(), new Set(), new Set([n - 1])]
  for (let l = 4; l > 0; l--) { const d = 2 ** (l - 1); for (const i of need[l]) { need[l - 1].add(i); need[l - 1].add(i - d) } }
  for (let l = 4; l > 0; l--) { const d = 2 ** (l - 1); for (const i of need[l]) for (const j of [i, i - d]) b += `<path d="M${x(j)} ${ys[l - 1]}L${x(i)} ${ys[l]}" stroke="#3b82f6" stroke-width="2"/>` }
  ys.forEach((y, l) => { b += T(32, y + 5, names[l]); for (let i = 0; i < n; i++) b += `<circle cx="${x(i)}" cy="${y}" r="9" fill="${need[l].has(i) ? '#3b82f6' : '#e2e8f0'}"/>` })
  b += T(x(0) - 8, 486, '较早') + T(x(15), 486, '刚生成的点', 's', ' text-anchor="end"')
  b += `<circle cx="${x(15) + 40}" cy="${ys[0]}" r="10" fill="#fff" stroke="#20a28c" stroke-width="3" stroke-dasharray="5 3"/>`
  b += `<path d="M${x(15) + 8} ${ys[4] + 4}C${x(15) + 52} ${ys[4] + 70} ${x(15) + 44} ${ys[1]} ${x(15) + 41} ${ys[0] - 16}" class="back"/>`
  b += T(944, 118, '输出：下一个点', 's', ' text-anchor="end"')
  b += T(32, 526, '4 层就覆盖 16 个点。生成时，虚线里的新点要先算出来，放回输入，才能算再下一个点。')
  svg('wavenet-dilated-conv', 552, 'WaveNet 的空洞因果卷积和自回归生成', '最下层是 16 个音频采样点，向上四层卷积的间隔依次为 1、2、4、8，最上层的一个输出依赖全部 16 个输入点且不使用未来的点。输出的下一个采样点再放回输入，继续生成。', '只看过去，一层比一层看得远', '蓝色连线是算出最上层右端这个输出时用到的值。', b)
}

// 6 口型驱动两条路线
{
  let b = ''
  b += T(32, 126, '路线一：驱动一个已经做好的角色', 't')
  b += N('a1', 32, 142, 200, 104, 'gray', '文本 → TTS', ['合成语音', '同时给出时间信息'])
  b += N('a2', 278, 142, 262, 104, 'blue', '口型参数序列', ['视位编号 + 起始时间', '或逐帧的表情系数'])
  b += N('a3', 586, 142, 176, 104, 'violet', '渲染引擎', ['2D 或 3D 角色', '按参数摆姿势'])
  b += N('a4', 808, 142, 120, 104, 'green', '画面', ['角色在说话'])
  b += '<path d="M234 194H272" class="out"/><path d="M542 194H580" class="out"/><path d="M764 194H802" class="out"/>'
  b += T(32, 298, '路线二：直接生成或修改人脸像素', 't')
  b += N('b0', 32, 314, 200, 80, 'gray', '语音', ['任意来源的音频'])
  b += N('b1', 32, 410, 200, 80, 'gray', '人脸视频或照片', ['提供长相和姿态'])
  b += N('b2', 278, 350, 262, 104, 'amber', '生成模型', ['改写嘴部区域（视频配音）', '或让一张照片动起来'])
  b += N('b3', 586, 350, 176, 104, 'blue', '输出帧', ['逐帧人脸图像', '需要 GPU 推理'])
  b += N('b4', 808, 350, 120, 104, 'green', '画面', ['真人样貌'])
  b += '<path d="M234 354H255V384H272" class="out"/><path d="M234 450H255V420H272" class="out"/><path d="M542 402H580" class="out"/><path d="M764 402H802" class="out"/>'
  b += T(32, 530, '两条路线都要让画面跟着播放时钟走；打断时，音频队列和画面队列一起清掉。')
  svg('avatar-lipsync-routes', 556, '数字人口型驱动的两条路线', '第一条路线由 TTS 给出语音和带时间戳的口型参数，渲染引擎驱动已经制作好的 2D 或 3D 角色。第二条路线把语音和人脸视频或照片交给生成模型，直接输出人脸图像帧。', '声音怎样变成嘴型', '区别在于模型交出的是控制参数，还是图像本身。', b)
}

// 7 Moshi 多路 token
{
  let b = ''
  const cx = i => 300 + i * 150, w = 136
  const steps = ['第 s−1 步', '第 s 步', '第 s+1 步']
  steps.forEach((s, i) => { b += T(cx(i) + w / 2, 124, s, 't', ' text-anchor="middle"') })
  b += T(800, 124, '每步 80 ms', 's')
  const rows = [
    ['amber', '自己的文字', '内心独白，1 个', ['PAD', '“你”', '“好”']],
    ['green', '自己的语义 token', '1 个', null],
    ['green', '自己的声学 token', '7 个，晚一步', null],
    ['blue', '用户的语义 token', '1 个', null],
    ['blue', '用户的声学 token', '7 个，晚一步', null],
  ]
  rows.forEach(([c, name, sub, vals], r) => {
    const y = 142 + r * 66
    b += N('n' + r, 32, y, 240, 56, 'gray', name, []) + T(46, y + 49, sub)
    for (let i = 0; i < 3; i++) {
      const label = vals ? vals[i] : r % 2 === 0 ? `来自第 ${['s−2', 's−1', 's'][i]} 帧` : `第 ${['s−1', 's', 's+1'][i]} 帧`
      b += `<g data-node="m${r}${i}">${R(cx(i), y, w, 56, c)}${T(cx(i) + w / 2, y + 34, label, 's', ' text-anchor="middle"')}</g>`
    }
  })
  b += '<path d="M752 150H762V320H752" class="line"/>' + T(772, 210, '上三行由模型生成') + T(772, 232, '语义和声学经') + T(772, 254, 'Mimi 解码成声音')
  b += '<path d="M752 346H762V460H752" class="line"/>' + T(772, 392, '下两行填入麦克风') + T(772, 414, '实际听到的内容')
  b += '<path d="M300 490H730" class="out"/>' + T(300, 518, '时间 Transformer（大）沿步推进，读过去所有列')
  b += '<path d="M284 150V456" class="back"/>' + T(300, 546, '深度 Transformer（小）在一列内部，自上而下逐个预测这一步的 token')
  svg('moshi-multistream', 570, 'Moshi 每个时间步同时处理自己和用户两路音频 token', '每个 80 毫秒时间步是一列，包含模型自己的一个文字 token、一个语义 token、七个声学 token，以及用户的一个语义 token、七个声学 token，声学 token 比语义 token 晚一步。模型生成自己的部分，用户部分由麦克风实际输入填入。', 'Moshi：一列里同时有“说”和“听”', '把对话切成固定节拍，两路声音并排放在同一条序列里，序列里没有“轮到谁”的标记。', b)
}

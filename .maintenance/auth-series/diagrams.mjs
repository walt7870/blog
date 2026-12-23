// Generates the SVG figures for docs/design/auth/. Run: node .maintenance/auth-series/diagrams.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const out = new URL('../../public/auth/', import.meta.url);
mkdirSync(out, { recursive: true });

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const font = "Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif";

function svg(id, w, h, title, desc, heading, sub, body) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="${id}-title ${id}-desc" id="${id}-root">
<title id="${id}-title">${esc(title)}</title>
<desc id="${id}-desc">${esc(desc)}</desc>
<defs><style>
#${id}-root text { font-family: ${font}; fill: #172b3a; }
#${id}-root .h { font-size: 26px; font-weight: 700; }
#${id}-root .t { font-size: 19px; font-weight: 600; }
#${id}-root .s { font-size: 15px; fill: #475569; }
#${id}-root .k { font-size: 13px; font-weight: 700; letter-spacing: .04em; fill: #64748b; }
#${id}-root .node { fill: #fff; stroke: #cbd5e1; stroke-width: 2; }
#${id}-root .blue { fill: #eff6ff; stroke: #60a5fa; stroke-width: 2; }
#${id}-root .green { fill: #ecfdf5; stroke: #20a28c; stroke-width: 2; }
#${id}-root .red { fill: #fff1f2; stroke: #e88191; stroke-width: 2; }
#${id}-root .amber { fill: #fffbeb; stroke: #e0a63a; stroke-width: 2; }
#${id}-root .violet { fill: #f5f3ff; stroke: #9b87f5; stroke-width: 2; }
#${id}-root .edge { fill: none; stroke: #64748b; stroke-width: 2; marker-end: url(#${id}-arrow); }
#${id}-root .dash { fill: none; stroke: #94a3b8; stroke-width: 2; stroke-dasharray: 7 6; marker-end: url(#${id}-arrow); }
#${id}-root .front { fill: none; stroke: #d97706; stroke-width: 2.5; marker-end: url(#${id}-front); }
#${id}-root .back { fill: none; stroke: #3b82f6; stroke-width: 2.5; marker-end: url(#${id}-back); }
#${id}-root .mid { text-anchor: middle; }
#${id}-root .line { stroke: #cbd5e1; stroke-width: 1.5; }
</style><marker id="${id}-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#64748b"/></marker><marker id="${id}-front" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#d97706"/></marker><marker id="${id}-back" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#3b82f6"/></marker></defs>
<rect width="${w}" height="${h}" fill="#f8fafc"/>
<text x="32" y="46" class="h">${esc(heading)}</text>
<text x="32" y="78" class="s">${esc(sub)}</text>
${body}
</svg>
`;
}

// A box with a title line and optional sub lines; `node` names the group so tests can find it.
function box(node, x, y, w, h, cls, title, lines = [], kicker) {
  let ty = y + (kicker ? 52 : 36);
  let t = `<g data-node="${node}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" class="${cls}"/>`;
  if (kicker) t += `<text x="${x + 18}" y="${y + 26}" class="k">${esc(kicker)}</text>`;
  t += `<text x="${x + 18}" y="${ty}" class="t">${esc(title)}</text>`;
  lines.forEach((l, i) => { t += `<text x="${x + 18}" y="${ty + 28 + i * 23}" class="s">${esc(l)}</text>`; });
  return t + '</g>';
}
const edge = (d, cls = 'edge') => `<path d="${d}" class="${cls}"/>`;
const label = (x, y, text, w) => `<rect x="${x - 6}" y="${y - 18}" width="${w ?? text.length * 15 + 12}" height="26" rx="4" fill="#f8fafc"/><text x="${x}" y="${y}" class="s">${esc(text)}</text>`;

const text = (x, y, value, cls = 's', mid = false) => `<text x="${x}" y="${y}" class="${cls}${mid ? ' mid' : ''}">${esc(value)}</text>`;
const pill = (x, y, w, cls, value) => `<rect x="${x}" y="${y}" width="${w}" height="34" rx="17" class="${cls}"/>` + text(x + w / 2, y + 23, value, 's', true);

const actors = (names, bottom) => names.map(([x, name, cls]) => `<rect x="${x - 95}" y="104" width="190" height="48" rx="8" class="${cls}"/>${text(x, 135, name, 't', true)}<path d="M${x} 152V${bottom}" class="line"/>`).join('');
const step = (y, from, to, cls, value) => {
  const dir = Math.sign(to - from);
  const mid = (from + to) / 2;
  return edge(`M${from + 6 * dir} ${y}H${to - 8 * dir}`, cls) + `<rect x="${mid - value.length * 7.6}" y="${y - 32}" width="${value.length * 15.2}" height="24" rx="4" fill="#f8fafc"/>` + text(mid, y - 14, value, 's', true);
};

const figures = {
  'series-map': svg('series-map', 960, 452, '专题六篇的阅读路线', '先分清认证与授权，再走通授权码流程、加上三道防护，之后用 OpenID Connect 完成登录，管理令牌的有效期，最后扩展到单点登录与选型。',
    '沿一次授权，从出发走到收回', '上排把令牌安全地拿到手，下排弄清是谁、能用多久、怎样用到整个公司。',
    [
      box('01', 32, 112, 272, 124, 'blue', '分清两件事', ['认证：你是谁', '授权：你能做什么'], '01 全景'),
      box('02', 344, 112, 272, 124, 'node', '走完两次跳转', ['授权码走浏览器', '令牌走服务器'], '02 授权码流程'),
      box('03', 656, 112, 272, 124, 'red', '守住这段路', ['防截走、防掉包', '防送错地址'], '03 三道防护'),
      box('04', 656, 292, 272, 124, 'green', '确认来的是谁', ['检查 ID Token', '建立自己的会话'], '04 登录'),
      box('05', 344, 292, 272, 124, 'amber', '管好有效期', ['停用后多久生效', '续期、存放与退出'], '05 令牌与会话'),
      box('06', 32, 292, 272, 124, 'violet', '用到整个公司', ['登录一次进多个系统', '按场景选方案'], '06 单点登录'),
      edge('M304 174H342'), edge('M616 174H654'), edge('M792 236V290'), edge('M656 354H618'), edge('M344 354H306'),
    ].join('\n')),

  'four-roles': svg('four-roles', 960, 500, 'OAuth 2.0 的四个角色', '小周在授权服务器登录并同意，授权服务器把访问令牌签发给快印，快印带着令牌向相册接口取照片；小周的密码只提交给授权服务器。',
    '密码只交给拾光，快印拿到的是一张令牌', '橙色是小周亲自参与的一步，蓝色是应用与服务器之间的往来。',
    [
      box('user', 32, 128, 250, 108, 'amber', '小周', ['决定给不给、给多少'], '资源所有者'),
      box('as', 630, 128, 298, 108, 'node', '拾光登录系统', ['核对身份、征求同意、签发令牌'], '授权服务器'),
      box('client', 32, 340, 250, 108, 'blue', '快印', ['想读照片的应用'], '客户端'),
      box('rs', 630, 340, 298, 108, 'green', '拾光相册接口', ['保存照片，检查令牌'], '资源服务器'),
      edge('M282 172H628', 'front'), label(372, 160, '① 登录并同意（密码只到这里）', 214),
      edge('M700 236V288H200V338', 'back'), label(400, 282, '② 签发访问令牌', 122),
      edge('M282 382H628', 'back'), label(384, 372, '③ 带令牌请求照片', 132),
      edge('M630 422H284', 'back'), label(414, 444, '④ 返回照片', 82),
    ].join('\n')),

  'code-flow': svg('code-flow', 960, 690, '授权码流程的五步', '前三步经过浏览器：快印发起请求、小周在拾光登录并同意、授权码随跳转回到快印。后两步由服务器直接完成：快印用授权码换令牌，再带令牌调用相册接口。',
    '授权码走浏览器，令牌走服务器', '橙色经过浏览器，沿途可能被看到；蓝色是服务器之间的直接请求。',
    [
      actors([[127, '小周的浏览器', 'amber'], [362, '快印服务器', 'blue'], [597, '拾光登录系统', 'node'], [832, '拾光相册接口', 'green']], 640),
      step(206, 362, 127, 'front', '① 跳转到拾光'),
      step(258, 127, 597, 'front', '① 带着 client_id、scope、state、code_challenge'),
      step(316, 127, 597, 'front', '② 小周登录并点同意'),
      step(374, 597, 127, 'front', '③ 跳转回快印，带授权码和 state'),
      step(426, 127, 362, 'front', '③ 交出授权码'),
      `<path d="M32 456H928" class="line"/>`,
      step(506, 362, 597, 'back', '④ 授权码 + 密钥 + verifier'),
      step(554, 597, 362, 'back', '④ 访问令牌'),
      step(608, 362, 832, 'back', '⑤ 请求头带访问令牌，取照片'),
      text(32, 668, '令牌只出现在横线以下。浏览器里最多留下一张用过即失效的授权码。'),
    ].join('\n')),

  'three-attacks': svg('three-attacks', 960, 560, '授权码路上的三种攻击与防护', '截走由 PKCE 防护，因为攻击者没有 code_verifier；掉包由 state 防护，因为会话里没有对应的值；送错地址由授权服务器逐字符比较回调地址来防护。',
    '同一张授权码，三种出事的方式', '每一行从左到右：攻击者做了什么，本来会怎样，在哪里被拦下。',
    [
      ...[
        ['red', '截走', ['另一个应用抢先接住', '小周的授权码'], '拿去换令牌，', '读到小周的照片', 'PKCE', ['换令牌要交 code_verifier，', '攻击者只见过它的哈希值'], 112],
        ['amber', '掉包', ['攻击者把自己的授权码', '做成链接发给小周'], '小周的账户绑上了', '攻击者的相册', 'state', ['回调带的值与小周会话里', '保存的不一致，流程停止'], 258],
        ['violet', '送错地址', ['构造链接，把回调指向', '已被接管的旧子域'], '拾光亲手把授权码', '送到攻击者那里', '回调地址精确匹配', ['与登记的地址逐字符比较，', '对不上就不跳转'], 404],
      ].flatMap(([cls, name, how, r1, r2, guard, why, y]) => [
        box(name, 32, y, 256, 116, cls, name, how),
        edge(`M288 ${y + 58}H350`), text(362, y + 52, r1), text(362, y + 76, r2),
        edge(`M512 ${y + 58}H574`, 'dash'), box(`${name}-guard`, 584, y, 344, 116, 'green', guard, why),
      ]),
    ].join('\n')),

  'two-tokens': svg('two-tokens', 960, 440, 'ID Token 与访问令牌的去向', '拾光登录系统在一次换令牌的响应里返回两张票。ID Token 由快印检查后用于建立会话，访问令牌由快印原样带去调用相册接口。',
    '一次响应两张票，各走各的路', '收件人决定用途：ID Token 写给快印，访问令牌写给接口。',
    [
      box('as', 32, 190, 220, 100, 'node', '拾光登录系统', ['换令牌时一起返回']),
      box('id', 330, 112, 260, 108, 'green', 'ID Token', ['aud = 快印', '写明谁登录了']),
      box('at', 330, 270, 260, 108, 'blue', '访问令牌', ['读者 = 相册接口', '写明能做什么']),
      box('app', 668, 112, 260, 108, 'green', '快印自己检查', ['通过后建立会话', '到此为止']),
      box('api', 668, 270, 260, 108, 'blue', '相册接口检查', ['快印不解析', '原样放进请求头']),
      edge('M252 222H290V166H328'), edge('M252 258H290V324H328'), edge('M590 166H666'), edge('M590 324H666'),
      text(32, 416, '两张票不能互换：接口不收 ID Token，快印也不拿访问令牌判断谁登录了。'),
    ].join('\n')),

  'revoke-window': svg('revoke-window', 960, 470, '停用账号后的空窗', '访问令牌有效期 10 分钟。续期时检查账号，停用后最多再用一个有效期；续期时不检查账号，令牌会一直续下去。',
    '停用以后，还能用多久', '每一格是一张有效期 10 分钟的访问令牌，竖线是停用账号的时刻。',
    [
      text(32, 126, '续期时检查账号', 't'),
      ...[0, 1, 2].map(i => `<rect x="${60 + i * 200}" y="146" width="194" height="52" rx="6" class="${i === 2 ? 'amber' : 'blue'}"/>` + text(157 + i * 200, 178, i === 2 ? '最后一张' : `第 ${i + 1} 张`, 's', true)),
      `<rect x="660" y="146" width="268" height="52" rx="6" class="green"/>`, text(794, 178, '续期被拒，访问断开', 's', true),
      `<path d="M500 134V226" stroke="#e11d48" stroke-width="3"/>`, text(500, 250, '停用', 't', true),
      `<path d="M504 222H652" class="edge"/>`, text(588, 250, '空窗：最多 10 分钟', 's', true),
      text(32, 312, '续期时不检查账号', 't'),
      ...[0, 1, 2, 3].map(i => `<rect x="${60 + i * 200}" y="332" width="194" height="52" rx="6" class="${i > 1 ? 'red' : 'blue'}"/>` + text(157 + i * 200, 364, i > 1 ? '照样续期' : `第 ${i + 1} 张`, 's', true)),
      `<path d="M862 358H922" class="edge"/>`, `<path d="M500 320V404" stroke="#e11d48" stroke-width="3"/>`, text(500, 430, '停用', 't', true), text(700, 430, '没有终点，直到刷新令牌自己过期或被吊销', 's', true),
    ].join('\n')),

  'sso': svg('sso', 960, 560, '单点登录中的会话与票据', '小周在身份提供方登录一次并建立会话。打开考勤和报销时，身份提供方分别签发收件人不同的 ID Token，两个系统各自检查并建立自己的会话。',
    '登录一次，各拿各的票', '共用的只有身份提供方那里的登录；票和会话都由每个系统自己持有。',
    [
      box('user', 32, 236, 200, 104, 'amber', '小周的浏览器', ['只输入一次密码']),
      box('idp', 330, 218, 260, 140, 'node', '身份提供方', ['自己域名下的登录会话', '第二次认出小周，', '不再询问密码']),
      box('hr', 700, 112, 228, 128, 'blue', '考勤系统', ['检查 aud = 考勤', '建立自己的会话']),
      box('exp', 700, 336, 228, 128, 'green', '报销系统', ['检查 aud = 报销', '建立自己的会话']),
      edge('M232 288H328', 'front'),
      edge('M590 256H640V176H698', 'back'), label(596, 160, '票：给考勤', 84),
      edge('M590 320H640V400H698', 'back'), label(596, 428, '票：给报销', 84),
      `<path d="M814 242V334" class="dash"/>`, label(826, 294, '拿错票会被拒', 100),
      text(32, 520, '身份提供方失守会影响所有系统，所以它需要最严格的多因素认证和单独的应急入口。'),
    ].join('\n')),
};

for (const [name, content] of Object.entries(figures)) writeFileSync(new URL(`${name}.svg`, out), content);
console.log(Object.keys(figures).join('\n'));

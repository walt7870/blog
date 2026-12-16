// 个人主页“可展示系统”与各系统说明页的结构数据：入口地址、分类色、截图和引导页。
// 文案（名称、简介、能力、适合谁、接入步骤、更新日志）在 site/i18n/<语言>.json 的 systems / access / changelog 段。
// 公开系统直接给入口；成员系统的“登录后使用”指向各自的统一登录入口（未登录时跳 sso.niuwancheng.cn）。
// 文案只写已上线、可核实的能力；不写供应商、内部端口、服务器地址与密钥。
// access: open = 打开即用；invite = 页面公开、使用需邀请；member = 统一登录且由管理员开通
// links: 子导航里链到系统自带页面（官网、使用指南、下载、更新日志）；接入与下载、更新日志页由 i18n 的 access / changelog 段决定是否生成。
// 引导页的取舍与内容来源见 .maintenance/apps-guides.md。

export const systems = [
  { id: 'blog', tone: 'green', access: 'open', open: '/blog/', shot: 'blog.jpg', shotUrl: 'www.niuwancheng.cn/blog/' },
  { id: 'games', tone: 'violet', access: 'open', open: '/blog/games/', shot: 'games.jpg', shotUrl: 'www.niuwancheng.cn/blog/games/' },
  { id: 'news', tone: 'blue', access: 'open', open: 'https://news.niuwancheng.cn/knology-news/', shot: 'news.jpg', shotUrl: 'news.niuwancheng.cn' },
  {
    id: 'reading-quest', tone: 'orange', access: 'open', open: '/read/play/', shot: 'read.jpg', shotUrl: 'www.niuwancheng.cn/read/play/',
    links: [{ key: 'site', href: '/read/', zhOnly: true }],
  },
  { id: 'jiaobian', tone: 'teal', access: 'invite', open: '/jiaobian/', shot: 'jiaobian.jpg', shotUrl: 'www.niuwancheng.cn/jiaobian/' },
  {
    id: 'note', tone: 'green', access: 'invite', open: '/note/site/', deep: 'https://note.niuwancheng.cn/note/api/v1/auth/sso',
    shot: 'note.jpg', shotUrl: 'www.niuwancheng.cn/note/site/',
    links: [
      { key: 'guide', href: '/note/site/guide/', zhOnly: true },
      { key: 'download', href: '/note/download/', zhOnly: true },
      { key: 'changelog', href: '/note/site/changelog/', zhOnly: true },
    ],
  },
  {
    id: 'flow', tone: 'blue', access: 'member', deep: 'https://flow.niuwancheng.cn/',
    links: [{ key: 'guide', href: '/ai-native-mcp/', zhOnly: true }],
  },
  { id: 'memhub', tone: 'violet', access: 'member', deep: '/memhub/sso' },
  {
    id: 'tunnel', tone: 'teal', access: 'member', deep: 'https://tunnel.niuwancheng.cn/auth/aid/start',
    links: [{ key: 'guide', href: 'https://tunnel.niuwancheng.cn/guide', zhOnly: true }],
  },
  { id: 'remotedesk', tone: 'blue', access: 'member', deep: 'https://desk.niuwancheng.cn/' },
  { id: 'voice-hub', tone: 'pink', access: 'member', deep: 'https://voice-hub.niuwancheng.cn/' },
  { id: 'tangguomama', tone: 'orange', access: 'member', deep: 'https://tgmm.niuwancheng.cn/tangguomama/admin/' },
];

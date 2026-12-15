import type { DefaultTheme } from 'vitepress';
import { topicGroups } from './topics.ts';

export const nav: DefaultTheme.NavItem[] = [
  ...topicGroups.map(group => ({
    text: group.title, activeMatch: group.activeMatch,
    items: group.topics.map(({ text, link }) => ({ text, link })),
  })),
  {
    text: '阅读', activeMatch: '^/docs/reading(/|$)',
    items: [
      { text: '阅读笔记', link: '/docs/reading/' },
      { text: '每日资讯', link: 'https://niuwancheng.cn/knology-news/' },
      { text: '雅思词汇 · 词光', link: 'https://www.niuwancheng.cn/word-atlas/' },
    ],
  },
  {
    text: '关于我', activeMatch: '^/(profile|projects)(/|$)',
    items: [
      { text: '个人概览', link: '/profile/' },
      { text: '能力与技术栈', link: '/profile/capabilities' },
      { text: '项目实践', link: '/projects/' },
      { text: '休闲一下', link: '/games/', target: '_blank', rel: 'noopener' },
    ],
  },
  // 回到个人主页（站点首页，不属于博客 base），在当前标签打开
  { text: '主页', link: 'https://www.niuwancheng.cn/', target: '_self', rel: '' },
];

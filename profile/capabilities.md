---
title: 能力与技术栈
layout: page
pageClass: portfolio-page
sidebar: false
docHeader: false
---

<script setup>
import { withBase } from 'vitepress'
import CapabilityMap from '../.vitepress/theme/components/portfolio/CapabilityMap.vue'
</script>

<div class="cap-page">
  <header>
    <h1>能力与技术栈</h1>
    <p>分两层：AI Native 技术栈是当前的主要方向，通识能力是它依赖的工程与管理底座。每一项都列出做过的事和对应案例，数字与适用范围在案例页里。</p>
    <p><a :href="withBase('/profile/')">个人概览</a> · <a :href="withBase('/projects/')">全部项目案例</a></p>
  </header>
  <CapabilityMap detailed />
</div>

<style scoped>
.cap-page { width: min(1080px, 100% - 32px); margin: 0 auto; padding: 40px 0 80px; }
.cap-page h1 { margin: 0 0 10px; font-size: 32px; font-weight: 800; line-height: 1.3; }
.cap-page header { margin-bottom: 32px; }
.cap-page header p { margin: 6px 0 0; color: var(--vp-c-text-2); font-size: 15px; line-height: 1.8; }
.cap-page header a { color: var(--vp-c-brand-1); }
</style>

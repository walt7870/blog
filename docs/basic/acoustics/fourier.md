---
title: 傅里叶变换与频谱
description: 用旋转的圆、缠绕动画、调音台和滑动窗口理解傅里叶变换：怎样从一段波形里找出频率，怎样得到语音的时频图。
author: Walt
date: 2026-11-29
---

<script setup>
import FourierCircles from '../../../.vitepress/theme/components/study/FourierCircles.vue'
import FourierWinding from '../../../.vitepress/theme/components/study/FourierWinding.vue'
import FourierMixer from '../../../.vitepress/theme/components/study/FourierMixer.vue'
import FourierSpectrogram from '../../../.vitepress/theme/components/study/FourierSpectrogram.vue'
import QuickCheck from '../../../.vitepress/theme/components/study/QuickCheck.vue'

const questions = [
  { ask: '缠绕速度调到某个值时，重心明显偏向一边，说明什么？', options: ['录音音量太大', '信号里含有这个频率', '缠得太快了'], answer: 1, why: '波峰每次都落在圆的同一侧，抵消不掉。', hint: '回到绕圈动画，比较停在 3 和停在 5 时的图形。' },
  { ask: '低通滤波把频谱上高处的柱子去掉后，噪声会完全消失吗？', options: ['会', '不会'], answer: 1, why: '和有用声音处在同一频段的噪声还留着。', hint: '在调音台里勾上噪声，看橙线左边的柱子。' },
  { ask: '想看清一声很短的爆破音发生在哪一刻，窗口应该怎么选？', options: ['短一些', '长一些'], answer: 0, why: '短窗时间定位准，代价是相近的频率分不开。', hint: '切换两种窗长，观察“咔嗒”那条竖线的宽度。' },
]
</script>

# 01.1 傅里叶变换与频谱

麦克风录下的只是气压随时间的起伏。可是人耳能听出高音和低音，降噪能单独压掉嗡嗡声，这些都需要知道**一段波形里有哪些频率**。接着[声音与信号基础](./sound-fundamentals)，下面用四个可以动手的图回答这个问题。

## 复杂的波能用简单的波拼出来吗

最简单的波，是一个匀速旋转的点的高度。把几个这样的圆首尾相接，看看能画出什么。

<FourierCircles />

方波有棱有角，却能由一串光滑的正弦波逼近。拐角处的小尖刺会随圆的增多变窄，但不会完全消失。

## 反过来，怎样找出里面的频率

拿到混合好的波形，要反推用了哪些圆。办法是换一个速度把波形缠到圆上：速度不对，波峰散落在各个方向；速度对上了，波峰总落在同一侧。

<FourierWinding />

把每个速度下重心偏出的距离连成线，就是这段声音的**频谱**。傅里叶变换做的就是这件事：对每个频率缠一次，记下重心。重心的方向还记录了这个频率从哪个位置起步，叫作相位。

两个高峰旁边还有一些矮的起伏。只录下有限的一段，一个频率的能量就会散到附近，这叫频谱泄漏。这段声音里两个波恰好都走了整数个周期，所以在其他整数位置上正好看不出来；换成 3.4 Hz 这样的信号，整数位置上也会有读数。

::: details 把缠绕写成公式
电脑里的声音是 `N` 个样本 `x[0] … x[N−1]`。第 `k` 个频率的结果是：

```text
X[k] = Σ(n=0…N−1)  x[n] · ( cos(2πkn/N) − i·sin(2πkn/N) )
```

- `cos` 和 `sin` 给出第 `n` 个样本缠到圆上的方向，`k` 是整段时间里缠的圈数。
- 乘上 `x[n]` 是按样本大小决定离圆心多远，求和再除以 `N` 就是重心。
- `i` 用来把横、纵两个坐标记在同一个数里。

取 `N = 8`、`x[n] = cos(2πn/8)`（整段正好一个周期），算得 `X[1] = 4`。对 `0 < k < N/2`，振幅是 `2|X[k]|/N = 2×4/8 = 1`，与原波形一致。

设采样率为 `fs`，第 `k` 个结果对应频率 `k·fs/N`，最高只能到 `fs/2`。超过它的成分如果没有先滤掉，会以别的频率出现，叫混叠。

直接按定义计算大约需要 `N²` 次运算。快速傅里叶变换（FFT）复用重复的中间结果，把量级降到 `N·log N`，结果相同。
:::

## 拆开以后能做什么

频率分开了，就可以只改其中一部分，再拼回波形。比如只保留低于某个频率的部分、去掉更高的部分，这叫低通滤波。

<FourierMixer />

这里直接把柱子清零，是为了看清原理。实际降噪和滤波要让增益平缓过渡，否则波形容易出现拖尾和振铃，见[降噪与前处理](./noise-reduction)。

## 声音一直在变，怎么办

对整段录音做一次变换，能知道出现过哪些频率，却看不出先后。做法是每次只取一小段，做一次变换得到一列颜色，然后把窗口向后挪一点。这样排出来的图叫时频图，也叫语谱图。

<FourierSpectrogram />

窗口长，频率分得细、时间看得粗；窗口短则相反。语音识别常用约 25 毫秒的窗、每 10 毫秒移动一次，常见做法是把频率按接近听觉的梅尔刻度合并、再取对数，得到模型的输入特征；也有模型直接处理波形。

## 这个想法从哪里来

<ol class="history">
<li><b>1753</b><span>丹尼尔·伯努利提出，弦的振动可以看成许多正弦振动叠加。</span></li>
<li><b>1807</b><span>傅里叶研究热传导，主张用正弦级数表示相当任意的函数；拉格朗日等人质疑其严谨性。</span></li>
<li><b>1822</b><span>傅里叶出版《热的解析理论》。</span></li>
<li><b>1829</b><span>狄利克雷给出级数收敛的一组充分条件。</span></li>
<li><b>1965</b><span>库利与图基发表快速傅里叶变换算法；高斯早年已用过类似思路。</span></li>
</ol>

他要解决的是热怎样传导。正弦形状的温度分布随时间只会按固定节奏衰减，形状不变，非常好算；于是只要把任意初始温度拆成许多正弦，分别计算再加起来就行。**把难题拆成一组容易单独处理的部分**，正是上面每张图里的做法。

## 试一试

<QuickCheck :questions="questions" />

傅里叶变换回答的是“里面有哪些频率”：旋转的圆说明复杂波形能由简单波叠加，缠绕找出每个频率的分量，滑动窗口让结果带上时间。下一步可以回到[声音与信号基础](./sound-fundamentals)继续看常见数字处理，或到[降噪与前处理](./noise-reduction)看频谱怎样用于降噪。

<style scoped>
.vp-doc .history { margin: 20px 0; padding: 0; list-style: none; }
.vp-doc .history li { position: relative; display: grid; grid-template-columns: 56px minmax(0, 1fr); gap: 22px; margin: 0; padding: 0 0 16px; }
.history li::before { content: ''; position: absolute; left: 64px; top: 8px; width: 12px; height: 12px; border-radius: 50%; background: var(--vp-c-brand-1); }
.history li:not(:last-child)::after { content: ''; position: absolute; left: 69px; top: 22px; bottom: -6px; width: 2px; background: var(--vp-c-divider); }
.history b { color: var(--vp-c-brand-1); font-family: var(--vp-font-family-mono); }
</style>

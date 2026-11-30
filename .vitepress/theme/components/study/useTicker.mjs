import { onBeforeUnmount, onMounted, ref } from 'vue'

/** 只在图进入视口且处于播放状态时逐帧回调；系统要求减少动态效果时默认暂停。 */
export function useTicker(step) {
  const el = ref(null)
  const playing = ref(false)
  let visible = false, frame = 0, last = 0, observer
  const loop = now => {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
    last = now
    if (playing.value && visible) step(dt)
    frame = visible ? requestAnimationFrame(loop) : 0
  }
  onMounted(() => {
    playing.value = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible && !frame) { last = 0; frame = requestAnimationFrame(loop) }
    })
    observer.observe(el.value)
  })
  onBeforeUnmount(() => { observer?.disconnect(); cancelAnimationFrame(frame) })
  return { el, playing }
}

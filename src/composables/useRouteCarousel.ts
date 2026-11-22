import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { ScenerySlide } from '@/data/scenery'

/** 景观 id 与路线 slug 分离；背景、文案、队列共享一个状态。 */
export function useRouteCarousel(slides: ScenerySlide[]) {
  if (new Set(slides.map(slide => slide.id)).size !== slides.length) throw new Error('轮播景观标识不能重复')
  const activeIndex = ref(0)
  const canNavigate = computed(() => slides.length > 1)
  const current = computed(() => slides[activeIndex.value])
  const upcoming = computed(() => Array.from({ length: Math.max(0, slides.length - 1) }, (_, offset) => {
    const index = (activeIndex.value + offset + 1) % slides.length
    return { slide: slides[index]!, index }
  }))
  const progress = computed(() => slides.length ? (activeIndex.value + 1) / slides.length : 0)
  const elapsedProgress = ref(0)
  /** 默认不自动播放：由用户主动开启，避免首屏文案在 4 条路线之间无提示地跳变（WCAG 2.2.2）。 */
  const playing = ref(false)
  /** 用户手动暂停（WCAG 2.2.2）；与 hover / 焦点 / 弹层等临时暂停分开记录。 */
  const userPaused = ref(false)
  /** 临时暂停原因的数量，供界面判断「正在自动播放」 */
  const holdCount = ref(0)
  const autoPlaying = computed(() => canNavigate.value && playing.value && !userPaused.value)
  const loading = ref(false)
  const imageFailed = ref(false)
  const reasons = new Set<string>()
  const pending = new Set<() => void>()
  const decodes = new Map<string, Promise<boolean>>()
  let requestedIndex = 0
  let requestId = 0
  let disposed = false
  let clickBlockedUntil = 0
  let gesture: { x: number; y: number; id: number; target: Element | null } | null = null
  let frame = 0
  let elapsed = 0
  let lastTime = 0
  let observer: IntersectionObserver | null = null
  let motion: MediaQueryList | null = null
  const duration = 8000

  function setPaused(reason: string, paused: boolean) {
    if (paused) reasons.add(reason)
    else reasons.delete(reason)
    holdCount.value = reasons.size
  }
  /** 播放 / 暂停按钮：默认静止，用户主动点播放才开始；减少动态效果时仍允许手动播放。 */
  function togglePlay() {
    if (!canNavigate.value) return
    if (autoPlaying.value) { userPaused.value = true; return }
    // 用户主动点「播放」时清掉悬停 / 焦点带来的临时暂停，否则按钮点了却不会动。
    reasons.delete('hover')
    reasons.delete('focus')
    holdCount.value = reasons.size
    userPaused.value = false
    playing.value = true
  }
  function decodeCover(slide: ScenerySlide): Promise<boolean> {
    if (disposed || !slide.presentation.cover.src) return Promise.resolve(false)
    const cached = decodes.get(slide.id)
    if (cached) return cached
    const decoded = new Promise<boolean>(resolve => {
      const image = new Image()
      let settled = false
      const finish = (ok = false) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        image.onload = null
        image.onerror = null
        pending.delete(cancel)
        resolve(ok)
      }
      const cancel = () => { finish(false); image.removeAttribute('srcset'); image.removeAttribute('src') }
      const timer = setTimeout(cancel, 4000)
      pending.add(cancel)
      image.onload = () => {
        if (typeof image.decode === 'function') image.decode().then(() => finish(true), () => finish(true))
        else finish(true)
      }
      image.onerror = cancel
      image.sizes = '100vw'
      if (slide.presentation.cover.srcset) image.srcset = slide.presentation.cover.srcset
      image.src = slide.presentation.cover.src
    })
    decodes.set(slide.id, decoded)
    void decoded.then(ok => { if (!ok && decodes.get(slide.id) === decoded) decodes.delete(slide.id) })
    return decoded
  }
  function warmNext() {
    if (canNavigate.value && !disposed) void decodeCover(slides[(activeIndex.value + 1) % slides.length]!)
  }
  async function goTo(index: number) {
    if (!canNavigate.value || disposed) return
    const nextIndex = ((index % slides.length) + slides.length) % slides.length
    requestedIndex = nextIndex
    const id = ++requestId
    if (nextIndex === activeIndex.value) { loading.value = false; return }
    loading.value = true
    const decoded = await decodeCover(slides[nextIndex]!)
    if (disposed || id !== requestId) return
    imageFailed.value = !decoded
    activeIndex.value = nextIndex
    loading.value = false
    elapsed = 0
    elapsedProgress.value = 0
    setPaused('credit', false)
    warmNext()
  }
  const previous = () => goTo(requestedIndex - 1)
  const next = () => goTo(requestedIndex + 1)

  function onKeydown(event: KeyboardEvent) {
    if (!canNavigate.value || event.altKey || event.ctrlKey || event.metaKey) return
    if ((event.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"], dialog')) return
    if (event.key === 'ArrowLeft') { event.preventDefault(); void previous() }
    if (event.key === 'ArrowRight') { event.preventDefault(); void next() }
    if (event.key === 'Home') { event.preventDefault(); void goTo(0) }
    if (event.key === 'End') { event.preventDefault(); void goTo(slides.length - 1) }
  }
  function cancelGesture() {
    const saved = gesture
    gesture = null
    if (saved?.target?.hasPointerCapture(saved.id)) saved.target.releasePointerCapture(saved.id)
  }
  function onPointerdown(event: PointerEvent) {
    if (!canNavigate.value || disposed || !event.isPrimary || event.button !== 0) return
    const target = event.target instanceof Element ? event.target : null
    if (target?.closest('input, textarea, select, summary, .hero-credit, dialog')) return
    // H-P1-12：手机上的风景卡轨道可原生横滑，在轨道里滑动不再同时切换首屏
    const rail = target?.closest('.hero-rail-viewport')
    if (event.pointerType === 'touch' && rail && getComputedStyle(rail).overflowX !== 'hidden' && rail.scrollWidth > rail.clientWidth + 1) return
    const card = target?.closest('.hero-route-card')
    if (target?.closest('button, a') && !(event.pointerType === 'touch' && card)) return
    cancelGesture()
    const captureTarget = event.pointerType === 'touch' ? null : event.currentTarget as Element
    gesture = { x: event.clientX, y: event.clientY, id: event.pointerId, target: captureTarget }
    captureTarget?.setPointerCapture(event.pointerId)
  }
  function onPointerup(event: PointerEvent) {
    if (!gesture || gesture.id !== event.pointerId) return
    const dx = event.clientX - gesture.x
    const dy = event.clientY - gesture.y
    cancelGesture()
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.4) return
    clickBlockedUntil = performance.now() + 450
    if (dx < 0) void next()
    else void previous()
  }
  function captureClick(event: MouseEvent) {
    if (performance.now() >= clickBlockedUntil) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  function tick(time: number) {
    if (disposed) return
    const delta = lastTime ? Math.min(time - lastTime, 100) : 0
    lastTime = time
    if (autoPlaying.value && !reasons.size && !loading.value) {
      elapsed += delta
      elapsedProgress.value = Math.min(1, elapsed / duration)
      if (elapsed >= duration) { elapsed = 0; void next() }
    }
    frame = requestAnimationFrame(tick)
  }
  const visibilityChanged = () => setPaused('visibility', document.hidden)
  const motionChanged = () => { if (motion?.matches) { playing.value = false; userPaused.value = false } }
  onMounted(() => {
    motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches) playing.value = false
    motion.addEventListener('change', motionChanged)
    document.addEventListener('visibilitychange', visibilityChanged)
    visibilityChanged()
    const stage = document.querySelector('.home-page .hero')
    if (stage && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(entries => setPaused('offscreen', !entries[0]?.isIntersecting), { threshold: .2 })
      observer.observe(stage)
    }
    warmNext()
    frame = requestAnimationFrame(tick)
  })
  onBeforeUnmount(() => {
    disposed = true
    requestId++
    cancelAnimationFrame(frame)
    observer?.disconnect()
    document.removeEventListener('visibilitychange', visibilityChanged)
    motion?.removeEventListener('change', motionChanged)
    pending.forEach(cancel => cancel())
    pending.clear()
    decodes.clear()
    cancelGesture()
  })
  return { activeIndex, current, upcoming, progress, elapsedProgress, playing, userPaused, autoPlaying, holdCount, togglePlay, setPaused, canNavigate, loading, imageFailed, goTo, previous, next, onKeydown, onPointerdown, onPointerup, cancelGesture, captureClick }
}

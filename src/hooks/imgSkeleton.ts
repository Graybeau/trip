/**
 * imgSkeletonRef —— P2-2 图片骨架（原 v-img-skeleton 指令的 React 19 ref 回调版）。
 *
 * 用法：
 *   <img ref={imgSkeletonRef()} … />       // 骨架挂在父元素
 *   <img ref={imgSkeletonRef(true)} … />   // 骨架挂在 img 自身
 */
const CLASS = 'is-img-loading'

function targetOf(el: HTMLImageElement, self: boolean): HTMLElement | null {
  return self ? el : el.parentElement
}

function createSkeletonRef(self: boolean) {
  return (el: HTMLImageElement | null) => {
    if (!el) return
    const target = targetOf(el, self)
    if (!target) return

    let currentSrc = el.currentSrc || el.src
    const done = () => target.classList.remove(CLASS)

    const arm = () => {
      el.removeEventListener('load', done)
      el.removeEventListener('error', done)
      currentSrc = el.currentSrc || el.src
      if (el.complete && el.naturalWidth > 0) {
        done()
        return
      }
      target.classList.add(CLASS)
      el.addEventListener('load', done, { once: true })
      el.addEventListener('error', done, { once: true })
    }

    arm()

    const mo = new MutationObserver(() => {
      const nextSrc = el.currentSrc || el.src
      if (nextSrc !== currentSrc && !(el.complete && el.naturalWidth > 0)) arm()
    })
    mo.observe(el, { attributes: true, attributeFilter: ['src', 'srcset'] })

    return () => {
      mo.disconnect()
      el.removeEventListener('load', done)
      el.removeEventListener('error', done)
      done()
    }
  }
}

const selfRef = createSkeletonRef(true)
const parentRef = createSkeletonRef(false)

export function imgSkeletonRef(self = false) {
  return self ? selfRef : parentRef
}

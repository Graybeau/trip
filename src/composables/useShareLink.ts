import { onBeforeUnmount, ref } from 'vue'

export type ShareCopyStatus = '' | 'copied' | 'manual'

/**
 * 复制「当前这条路线」的分享链接。
 * 传入的 url 必须已由 tripShareUrl(slug) 生成，A/B 线各自指向自己的详情页；
 * 剪贴板不可用时把链接暴露成只读输入框，供手动复制（配合 trip.shareFailed / shareUrlAria 文案）。
 */
export function useShareLink() {
  const status = ref<ShareCopyStatus>('')
  const fallbackUrl = ref('')
  let timer = 0

  async function copy(url: string) {
    window.clearTimeout(timer)
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
      await navigator.clipboard.writeText(url)
      fallbackUrl.value = ''
      status.value = 'copied'
    } catch {
      fallbackUrl.value = url
      status.value = 'manual'
    }
    // 成功提示短暂显示；失败时保留手动输入框，不自动消失
    timer = window.setTimeout(() => {
      if (status.value === 'copied') status.value = ''
    }, 2400)
  }

  function reset() {
    window.clearTimeout(timer)
    status.value = ''
    fallbackUrl.value = ''
  }

  onBeforeUnmount(() => window.clearTimeout(timer))

  return { status, fallbackUrl, copy, reset }
}

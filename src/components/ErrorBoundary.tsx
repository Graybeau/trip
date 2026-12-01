import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { t } from '@/i18n'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

/**
 * 路由与懒加载分块的容错边界：捕获渲染异常或动态 import 失败，
 * 避免白屏并提供重试 / 回首页操作（保留暖纸色安全外观）。
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) console.error('[ErrorBoundary]', error, info)
  }

  private handleRetry = () => {
    this.setState({ hasError: false })
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div className="trip-page missing-trip">
        <main id="main-content" tabIndex={-1} aria-labelledby="error-boundary-title">
          <div className="wrap">
            <h1 id="error-boundary-title">{t('common.loadErrorTitle')}</h1>
            <p className="lede">{t('common.loadErrorDesc')}</p>
            <div className="mt-6 flex flex-wrap gap-4">
              <Button variant="unstyled" size="none" className="missing-trip-link" onClick={this.handleRetry}>
                {t('common.retry')}
              </Button>
              <a className="missing-trip-link" href="/">{t('trip.missingBack')}</a>
            </div>
          </div>
        </main>
      </div>
    )
  }
}

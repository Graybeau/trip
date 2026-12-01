import { useRouteVariants } from '@/composables/useRouteVariants'
import { RouteSwitch } from './RouteSwitch'

/** 路线总览：A/B…N 线选择卡；单线路线整块不渲染 */
export function TripOverview() {
  const { hasOverview } = useRouteVariants()
  if (!hasOverview) return null

  return (
    <section id="overview" className="overview">
      <div className="wrap">
        <RouteSwitch />
      </div>
    </section>
  )
}

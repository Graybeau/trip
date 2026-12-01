import { useTripData } from '@/composables/useTripData'

export function TripFooter() {
  const { footer, presentation } = useTripData()

  return (
    <footer>
      <div className="wrap">
        <div className="big">
          {presentation.footerLine.before}
          <em>{presentation.footerLine.emphasis}</em>
          <br />
          {presentation.footerLine.after}
        </div>
        <div className="fine">{footer.fine}</div>
      </div>
    </footer>
  )
}

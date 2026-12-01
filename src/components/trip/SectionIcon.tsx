type IconName = 'itinerary' | 'cost' | 'refund' | 'vehicle' | 'faq' | 'tips' | 'image'

export function SectionIcon({ name }: { name: IconName }) {
  return (
    <svg className="section-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {name === 'itinerary' && (
        <>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M3 10h18M8 3v4M16 3v4" />
          <path d="M8 14h2M8 18h6" />
        </>
      )}
      {name === 'cost' && (
        <>
          <path d="M4 8h16l-1.5 11a2 2 0 0 1-2 1.8H7.5a2 2 0 0 1-2-1.8L4 8Z" />
          <path d="M8 8V6a4 4 0 0 1 8 0v2M9.5 13h5" />
        </>
      )}
      {name === 'refund' && (
        <>
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <path d="m7.4 9 1.4 1.4L11.8 7.4" />
          <path d="M15 9.4h2.4" />
          <path d="m7.4 15 1.4 1.4 3-3" />
          <path d="M15 15.4h2.4" />
        </>
      )}
      {name === 'vehicle' && (
        <>
          <path d="M5 16.5h14M5 16.5v2M19 16.5v2" />
          <path d="M4 16.5v-3.2l1.6-4.4A2 2 0 0 1 7.5 7.5h9a2 2 0 0 1 1.9 1.4l1.6 4.4v3.2" />
          <path d="M4 13h16M7.5 16.5h.01M16.5 16.5h.01" />
        </>
      )}
      {name === 'faq' && (
        <>
          <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5 8.6 8.6 0 0 1-3.2-.6L5 20.5l1.6-4A7.5 7.5 0 1 1 20 11.5Z" />
          <path d="M10 10a2 2 0 1 1 3.1 1.7c-.8.5-1.1 1-1.1 1.8" />
          <path d="M12 16h.01" />
        </>
      )}
      {name === 'tips' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 8h.01" />
        </>
      )}
      {name === 'image' && (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="8.5" cy="9" r="1.5" />
          <path d="m4 17 5-5 3.5 3.5L16 12l4 4" />
        </>
      )}
    </svg>
  )
}

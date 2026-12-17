function PuttingLine() {
  return (
    <svg aria-hidden viewBox="0 0 172 36" width="172" height="36" fill="currentColor">
      <path d="M4 29h129m16 0h19" stroke="currentColor" strokeOpacity=".55" strokeLinecap="round" />
      <ellipse cx="141" cy="29" rx="7" ry="1.7" />
      <path d="M144 28V3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M144 3l16 5-16 5z" />
      <circle className="putting-ball" cx="9" cy="24" r="4.5" />
    </svg>
  )
}

export function FullPageLoading({ label }: { label?: string }) {
  return (
    <div className="club-loading-screen" role="status">
      <div className="flex flex-col items-center gap-3 text-club-gold">
        <PuttingLine />
        {label ? <span className="text-white">{label}</span> : <span className="sr-only">Opening page</span>}
      </div>
    </div>
  )
}

export function SectionLoading({ label }: { label: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-2 py-8 text-club-green">
      <PuttingLine />
      <span className="text-base font-medium text-club-ink">{label}</span>
    </div>
  )
}

/** Two inks overlapping: what one person brings, plus what everyone else does. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <circle cx="12" cy="14" r="11" className="fill-ink-blue" />
      <circle cx="21" cy="19" r="10" className="fill-ink-tomato" />
      <path
        d="M22.95 9.2a11 11 0 0 1-11.7 15.77A10 10 0 0 1 22.95 9.2z"
        className="fill-[#2b1550] dark:fill-background"
      />
    </svg>
  )
}

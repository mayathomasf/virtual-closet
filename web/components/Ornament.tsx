// A little gold divider with a coat hanger in the middle, ——⌒——, like the
// ornaments under products in a boutique. Sits under the "Armoire" logo.

export default function Ornament({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden className={`flex items-center justify-center gap-2 text-gold ${className}`}>
      <span className="mt-3 h-px w-12 bg-linear-to-r from-transparent to-gold" />
      <svg
        viewBox="0 0 48 28"
        className="h-6 w-10"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* The hook: a curl at the top, then down to the shoulders */}
        <path d="M20.5 6.5a3.5 3.5 0 1 1 3.5 3.5v2" />
        {/* The shoulders and the bar along the bottom */}
        <path d="M24 12 4.5 23.2c-1.6.9-1 2.3.6 2.3h37.8c1.6 0 2.2-1.4.6-2.3Z" />
      </svg>
      <span className="mt-3 h-px w-12 bg-linear-to-l from-transparent to-gold" />
    </div>
  )
}

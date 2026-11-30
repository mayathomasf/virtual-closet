// A little gold divider, ——❦——, like the ones under products in a boutique.

export default function Ornament({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden className={`flex items-center justify-center gap-2 text-gold ${className}`}>
      <span className="h-px w-10 bg-linear-to-r from-transparent to-gold" />
      <span className="text-sm leading-none">❦</span>
      <span className="h-px w-10 bg-linear-to-l from-transparent to-gold" />
    </div>
  )
}

// Draws a saved outfit the way it was arranged in the planner. Positions are
// fractions of the canvas, so the same collage works as a tiny calendar
// thumbnail or a big picture on the Day view.

import { COLLAGE_ASPECT, categoryLabel, type PlanWithItems } from '@/lib/types'

export default function Collage({
  plan,
  className = '',
}: {
  plan: Pick<PlanWithItems, 'items' | 'layout'>
  className?: string
}) {
  return (
    <div
      className={`relative overflow-hidden bg-white ${className}`}
      style={{ aspectRatio: COLLAGE_ASPECT }}
    >
      {plan.items.map((item) => {
        const spot = plan.layout[item.id]
        if (!spot || !item.url) return null
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={item.id}
            src={item.url}
            alt={item.name ?? categoryLabel(item.category)}
            loading="lazy"
            draggable={false}
            className="absolute block"
            style={{
              left: `${spot.x * 100}%`,
              top: `${spot.y * 100}%`,
              width: `${spot.w * 100}%`,
              zIndex: spot.z,
            }}
          />
        )
      })}
    </div>
  )
}

import AppHeader from '@/components/AppHeader'
import OutfitPlanner from '@/components/OutfitPlanner'
import { requireUser } from '@/lib/auth'

type Props = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

// Outfit Planner (Screen 6). /plan?date=2026-12-01 plans an outfit for that day.
export default async function PlanPage({ searchParams }: Props) {
  const user = await requireUser()
  const { date } = await searchParams
  const initialDate = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : ''

  return (
    <main className="min-h-screen bg-stone-100 px-4 py-8 text-stone-900">
      <AppHeader email={user.email} />
      <OutfitPlanner initialDate={initialDate} />
    </main>
  )
}

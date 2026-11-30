import AppPage from '@/components/AppPage'
import OutfitPlanner from '@/components/OutfitPlanner'
import { requireUser } from '@/lib/auth'
import { isRealDate, UUID } from '@/lib/plans'

// Outfit Planner (Screen 6).
//   /plan?date=2026-12-01   plans a new outfit for that day
//   /plan?edit=<plan id>    edits a saved outfit
export default async function PlanPage({ searchParams }: PageProps<'/plan'>) {
  const user = await requireUser()
  const { date, edit } = await searchParams
  const initialDate = isRealDate(date) ? date : ''
  const editId = typeof edit === 'string' && UUID.test(edit) ? edit : null

  return (
    <AppPage email={user.email}>
      {/* key: start fresh when switching between outfits */}
      <OutfitPlanner key={editId ?? 'new'} initialDate={initialDate} editId={editId} />
    </AppPage>
  )
}

import { notFound } from 'next/navigation'
import AppHeader from '@/components/AppHeader'
import DayView from '@/components/DayView'
import { requireUser } from '@/lib/auth'
import { isRealDate } from '@/lib/plans'

// Day view (Screen 3). /day/2026-12-01 lists that day's outfits.
export default async function DayPage({ params }: PageProps<'/day/[date]'>) {
  const user = await requireUser()
  const { date } = await params
  if (!isRealDate(date)) notFound()

  return (
    <main className="min-h-screen bg-stone-100 px-4 py-8 text-stone-900">
      <AppHeader email={user.email} />
      {/* key: start fresh when the arrows move to another day */}
      <DayView key={date} date={date} />
    </main>
  )
}

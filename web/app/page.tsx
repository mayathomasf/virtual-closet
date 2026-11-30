import AppPage from '@/components/AppPage'
import WeekCalendar from '@/components/WeekCalendar'
import { requireUser } from '@/lib/auth'

// Home page (Screen 2): the week calendar.
export default async function HomePage() {
  const user = await requireUser()

  return (
    <AppPage email={user.email}>
      <WeekCalendar />
    </AppPage>
  )
}
import AddItemForm from '@/components/AddItemForm'
import AppPage from '@/components/AppPage'
import { requireUser } from '@/lib/auth'

// Add Item page (Screen 5).
export default async function AddItemPage() {
  const user = await requireUser()

  return (
    <AppPage email={user.email}>
      <AddItemForm />
    </AppPage>
  )
}
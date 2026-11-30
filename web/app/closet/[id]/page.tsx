import { notFound } from 'next/navigation'
import AppHeader from '@/components/AppHeader'
import EditItemForm from '@/components/EditItemForm'
import { requireUser } from '@/lib/auth'
import { ITEM_COLUMNS } from '@/lib/items'
import { UUID } from '@/lib/plans'
import { addImageUrls } from '@/lib/storage'
import { createClient } from '@/lib/supabase/server'
import type { Item } from '@/lib/types'

// Edit Item page. /closet/<item id> changes an item's details or deletes it.
export default async function EditItemPage({ params }: PageProps<'/closet/[id]'>) {
  const user = await requireUser()
  const { id } = await params
  if (!UUID.test(id)) notFound()

  const supabase = await createClient()
  const { data } = await supabase
    .from('items')
    .select(ITEM_COLUMNS)
    .eq('id', id)
    .eq('user_id', user.sub)
    .maybeSingle()
  if (!data) notFound()

  const [item] = await addImageUrls(supabase, [data as Item])

  return (
    <main className="min-h-screen bg-stone-100 px-4 py-8 text-stone-900">
      <AppHeader email={user.email} />
      <EditItemForm item={item} />
    </main>
  )
}

'use client'

// Edit Item: change an item's category, name, brand or size, or delete it
// (which also deletes its photo and takes it out of any outfits).

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import ItemFields, { type ItemFieldValues } from '@/components/ItemFields'
import { categoryLabel, type ItemWithUrl } from '@/lib/types'
import { goToLogin } from '@/lib/goToLogin'
import { ui } from '@/lib/ui'

export default function EditItemForm({ item }: { item: ItemWithUrl }) {
  const router = useRouter()
  const [fields, setFields] = useState<ItemFieldValues>({
    category: item.category,
    name: item.name ?? '',
    brand: item.brand ?? '',
    size: item.size ?? '',
  })
  const [status, setStatus] = useState<'idle' | 'saving' | 'deleting'>('idle')
  const [error, setError] = useState<string | null>(null)

  // Send the user to the login page if their session ran out
  function loggedOut(res: Response) {
    if (res.status !== 401) return false
    goToLogin()
    return true
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!fields.category) return setError('Pick a category.')
    setError(null)
    setStatus('saving')
    try {
      const res = await fetch(`/api/items/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields),
      })
      if (loggedOut(res)) return
      const result: { error?: string } = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(result.error ?? `Saving failed (${res.status})`)
      router.push(`/closet?category=${fields.category}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Saving failed.')
      setStatus('idle')
    }
  }

  async function handleDelete() {
    const what = item.name ?? `this ${categoryLabel(item.category).toLowerCase()} item`
    if (!window.confirm(`Delete ${what}? It will also be removed from any outfits it's in.`)) return
    setError(null)
    setStatus('deleting')
    try {
      const res = await fetch(`/api/items/${item.id}`, { method: 'DELETE' })
      if (loggedOut(res)) return
      // 404 means it's already gone, which is what we wanted anyway
      if (!res.ok && res.status !== 404) throw new Error(`Deleting failed (${res.status})`)
      router.push(`/closet?category=${item.category}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Deleting failed.')
      setStatus('idle')
    }
  }

  const busy = status !== 'idle'

  return (
    <form
      onSubmit={handleSubmit}
      className={ui.formCard}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className={ui.pageTitle}>Edit Item</h2>
        <Link
          href={`/closet?category=${item.category}`}
          className={ui.buttonSecondary}
        >
          Cancel
        </Link>
      </div>

      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-stone-100">
        {item.url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.url} alt={item.name ?? categoryLabel(item.category)} className="h-full w-full object-contain" />
        )}
      </div>

      <ItemFields values={fields} onChange={setFields} />

      {error && (
        <p role="alert" className={ui.errorText}>
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className={ui.buttonPrimaryFull}
      >
        {status === 'saving' ? 'Saving…' : 'Save changes'}
      </button>

      <button
        type="button"
        onClick={handleDelete}
        disabled={busy}
        className={ui.buttonDangerFull}
      >
        {status === 'deleting' ? 'Deleting…' : 'Delete item'}
      </button>
    </form>
  )
}

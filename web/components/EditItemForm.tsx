'use client'

// Edit Item: change an item's category, name, brand or size, or delete it
// (which also deletes its photo and takes it out of any outfits).

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import ItemFields, { type ItemFieldValues } from '@/components/ItemFields'
import { categoryLabel, type ItemWithUrl } from '@/lib/types'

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
    window.location.href = '/login'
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
      className="mx-auto mt-8 max-w-md space-y-5 rounded-2xl bg-white p-6 shadow-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Edit item</h2>
        <Link
          href={`/closet?category=${item.category}`}
          className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm hover:bg-stone-50"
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
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-lg bg-stone-900 py-2 font-medium text-white disabled:opacity-50"
      >
        {status === 'saving' ? 'Saving…' : 'Save changes'}
      </button>

      <button
        type="button"
        onClick={handleDelete}
        disabled={busy}
        className="w-full rounded-lg border border-red-200 py-2 font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
      >
        {status === 'deleting' ? 'Deleting…' : 'Delete item'}
      </button>
    </form>
  )
}

'use client'

// The Closet from Screen 4: category tabs and a grid of your clothes.
// Loads items from GET /api/items. "Select" lets you tick several items and
// delete them together (DELETE /api/items).

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { CATEGORIES, categoryLabel, type Category, type ItemWithUrl } from '@/lib/types'
import { goToLogin } from '@/lib/goToLogin'
import { ui } from '@/lib/ui'

export type Tab = Category | 'all'
const TABS: Tab[] = ['all', ...CATEGORIES]

export default function ClosetGrid({ initialCategory }: { initialCategory: Tab }) {
  const [category, setCategory] = useState<Tab>(initialCategory)
  const [items, setItems] = useState<ItemWithUrl[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  // Select mode: tapping an item ticks it instead of opening it
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  // Load the items whenever the tab changes.
  useEffect(() => {
    let ignore = false // stops a slow, older request from overwriting a newer one
    const query = category === 'all' ? '' : `?category=${category}`

    fetch(`/api/items${query}`)
      .then(async (res) => {
        if (res.status === 401) {
          goToLogin()
          return
        }
        if (!res.ok) throw new Error(`GET /api/items failed: ${res.status}`)
        const body: { items: ItemWithUrl[] } = await res.json()
        if (!ignore) {
          setItems(body.items)
          setStatus('ready')
        }
      })
      .catch(() => {
        if (!ignore) setStatus('error')
      })

    return () => {
      ignore = true
    }
  }, [category])

  function chooseTab(tab: Tab) {
    if (tab === category) return
    setCategory(tab)
    setStatus('loading')
    setSelected(new Set()) // only tick what you can see
    // Keep the address bar in sync, so refreshing the page stays on this tab
    window.history.replaceState(null, '', tab === 'all' ? '/closet' : `/closet?category=${tab}`)
  }

  function toggle(id: string) {
    setSelected((old) => {
      const next = new Set(old)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function stopSelecting() {
    setSelecting(false)
    setSelected(new Set())
    setDeleteError(null)
  }

  const allSelected = items.length > 0 && selected.size === items.length

  async function deleteSelected() {
    const ids = [...selected]
    const what = ids.length === 1 ? 'this item' : `these ${ids.length} items`
    if (
      !window.confirm(
        `Delete ${what}? They'll also be taken out of any outfits they're in. This can't be undone.`
      )
    )
      return

    setDeleting(true)
    setDeleteError(null)
    try {
      const res = await fetch('/api/items', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      })
      if (res.status === 401) {
        goToLogin()
        return
      }
      const result: { deleted?: string[]; error?: string } = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(result.error ?? `Deleting failed (${res.status})`)

      const gone = new Set(result.deleted ?? ids)
      setItems((old) => old.filter((item) => !gone.has(item.id)))
      stopSelecting()
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'Deleting failed.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section className="mx-auto mt-8 max-w-5xl">
      <div className="flex items-center justify-between gap-3">
        <h2 className={ui.pageTitle}>My Closet</h2>
        <div className="flex items-center gap-2">
          {selecting ? (
            <button type="button" onClick={stopSelecting} disabled={deleting} className={ui.buttonSecondary}>
              Cancel
            </button>
          ) : (
            <>
              {items.length > 0 && (
                <button type="button" onClick={() => setSelecting(true)} className={ui.buttonSecondary}>
                  Select
                </button>
              )}
              <Link href="/closet/add" className={ui.buttonPrimarySmall}>
                + Add Item
              </Link>
            </>
          )}
        </div>
      </div>

      <div role="tablist" aria-label="Categories" className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={tab === category}
            onClick={() => chooseTab(tab)}
            className={`shrink-0 rounded-full px-3 py-1 text-sm ${
              tab === category
                ? 'bg-rosewood text-white'
                : 'border border-petal bg-lace hover:bg-blush'
            }`}
          >
            {tab === 'all' ? 'All' : categoryLabel(tab)}
          </button>
        ))}
      </div>

      {status === 'error' && (
        <p role="alert" className={`mt-4 ${ui.errorText}`}>
          Couldn&apos;t load your closet. Try refreshing the page.
        </p>
      )}

      {status === 'ready' && items.length === 0 && (
        <p className={`mt-10 text-center ${ui.muted}`}>
          Nothing here yet.{' '}
          <Link href="/closet/add" className={ui.link}>
            Add an item
          </Link>
        </p>
      )}

      <ul
        className={`mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 ${
          status === 'loading' ? 'opacity-60' : ''
        } ${selecting ? 'pb-28' : ''}`}
      >
        {items.map((item) => {
          const label = item.name ?? categoryLabel(item.category)
          const isSelected = selected.has(item.id)

          // The photo and its caption, the same in both modes
          const tile = (
            <>
              <div className="aspect-square bg-blush/40">
                {item.url && (
                  // A plain <img> is fine here: the photos are already small
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.url} alt={label} loading="lazy" className="h-full w-full object-contain" />
                )}
              </div>
              <div className="px-2 py-1.5 text-xs">
                <p className="truncate text-mocha">{label}</p>
                {(item.brand || item.size) && (
                  <p className="truncate text-latte">
                    {[item.brand, item.size && `Size ${item.size}`].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
            </>
          )

          return (
            <li key={item.id}>
              {selecting ? (
                // Select mode: tap to tick or untick
                <button
                  type="button"
                  onClick={() => toggle(item.id)}
                  aria-pressed={isSelected}
                  className={`relative block w-full overflow-hidden rounded-xl border bg-lace text-left ${
                    isSelected ? 'border-rosewood ring-2 ring-rosewood' : 'border-petal/70 hover:border-rose'
                  }`}
                >
                  <span
                    aria-hidden
                    className={`absolute right-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-bold ${
                      isSelected ? 'border-rosewood bg-rosewood text-lace' : 'border-rose bg-lace/90 text-transparent'
                    }`}
                  >
                    ✓
                  </span>
                  {tile}
                </button>
              ) : (
                // Tap an item to edit or delete it
                <Link
                  href={`/closet/${item.id}`}
                  className="block overflow-hidden rounded-xl border border-petal/70 bg-lace hover:border-rose"
                >
                  {tile}
                </Link>
              )}
            </li>
          )
        })}
      </ul>

      {/* The bar along the bottom while selecting */}
      {selecting && (
        <div className={`fixed inset-x-4 bottom-4 z-20 mx-auto max-w-md p-3 ${ui.card}`}>
          {deleteError && (
            <p role="alert" className={`mb-2 ${ui.errorText}`}>
              {deleteError}
            </p>
          )}
          <div className="flex items-center justify-between gap-3">
            <div className="text-sm">
              <p className="font-medium text-cocoa">{selected.size} selected</p>
              <button
                type="button"
                onClick={() => setSelected(allSelected ? new Set() : new Set(items.map((item) => item.id)))}
                disabled={deleting}
                className={ui.link}
              >
                {allSelected ? 'Select none' : 'Select all'}
              </button>
            </div>
            <button
              type="button"
              onClick={deleteSelected}
              disabled={deleting || selected.size === 0}
              className={`${ui.buttonPrimarySmall} bg-red-700 hover:bg-red-800 disabled:hover:bg-red-700`}
            >
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
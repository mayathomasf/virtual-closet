'use client'

// The Outfit Planner (Screen 6). Swipe through a row of clothes for each
// category, tap to add pieces to the collage, arrange them (drag to move,
// slider to resize, "Bring forward"), then save to a date with an optional
// label using POST /api/plans.

import Link from 'next/link'
import WeatherLine from '@/components/WeatherLine'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  CATEGORIES,
  COLLAGE_ASPECT,
  categoryLabel,
  type Category,
  type ItemWithUrl,
  type LayoutSpot,
  type PlanWithItems,
} from '@/lib/types'

type Layout = Record<string, LayoutSpot> // keyed by item id

// Where a new piece first lands, roughly where it's worn
const START_SPOT: Record<Category, Omit<LayoutSpot, 'z'>> = {
  tops: { x: 0.25, y: 0.08, w: 0.5 },
  bottoms: { x: 0.25, y: 0.4, w: 0.5 },
  dresses: { x: 0.2, y: 0.08, w: 0.6 },
  outerwear: { x: 0.05, y: 0.05, w: 0.5 },
  shoes: { x: 0.35, y: 0.75, w: 0.3 },
  accessories: { x: 0.68, y: 0.05, w: 0.28 },
  other: { x: 0.6, y: 0.6, w: 0.3 },
}

const MIN_WIDTH = 0.1
const MAX_WIDTH = 0.9

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

// Pieces from back to front
const backToFront = (layout: Layout) =>
  Object.keys(layout).sort((a, b) => layout[a].z - layout[b].z)

// Renumber z as 1, 2, 3… in the given order, so the numbers stay small no
// matter how often you rearrange.
const numberLayers = (layout: Layout, ids: string[]): Layout =>
  Object.fromEntries(ids.map((id, i) => [id, { ...layout[id], z: i + 1 }]))

const restack = (layout: Layout) => numberLayers(layout, backToFront(layout))

// Move one piece one layer forward (+1) or backward (-1), by swapping it with
// the piece next to it in the stack.
function shiftLayer(layout: Layout, id: string, step: 1 | -1): Layout {
  const ids = backToFront(layout)
  const i = ids.indexOf(id)
  const j = i + step
  if (j < 0 || j >= ids.length) return layout
  ;[ids[i], ids[j]] = [ids[j], ids[i]]
  return numberLayers(layout, ids)
}

const inputClass =
  'mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900'
const smallButton =
  'rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm hover:bg-stone-50'

// editId: the saved outfit being edited (/plan?edit=<id>), or null for a new one
export default function OutfitPlanner({
  initialDate,
  editId,
}: {
  initialDate: string
  editId: string | null
}) {
  const router = useRouter()
  const [items, setItems] = useState<ItemWithUrl[]>([])
  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [layout, setLayout] = useState<Layout>({})
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [date, setDate] = useState(initialDate)
  const [label, setLabel] = useState('')
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canvasRef = useRef<HTMLDivElement>(null)
  // What a finger/mouse is doing right now: moving a piece (and where on it
  // it grabbed), or resizing one with its corner handle
  const drag = useRef<
    { mode: 'move'; id: string; grabX: number; grabY: number } | { mode: 'resize'; id: string } | null
  >(null)

  // Load the whole closet once, plus the saved outfit when editing one.
  useEffect(() => {
    let ignore = false

    async function getJson<T>(url: string): Promise<T> {
      const res = await fetch(url)
      if (res.status === 401) {
        window.location.href = '/login'
        throw new Error('Not logged in')
      }
      if (!res.ok) throw new Error(`GET ${url} failed: ${res.status}`)
      return res.json()
    }

    Promise.all([
      getJson<{ items: ItemWithUrl[] }>('/api/items'),
      editId ? getJson<{ plan: PlanWithItems }>(`/api/plans/${editId}`) : null,
    ])
      .then(([closet, saved]) => {
        if (ignore) return
        setItems(closet.items)
        if (saved) {
          setDate(saved.plan.date)
          setLabel(saved.plan.label ?? '')
          // Only pieces still in the closet (restack also renumbers the layers)
          const stillThere = new Set(closet.items.map((item) => item.id))
          setLayout(
            restack(
              Object.fromEntries(
                Object.entries(saved.plan.layout).filter(([id]) => stillThere.has(id))
              )
            )
          )
        }
        setLoadStatus('ready')
      })
      .catch(() => {
        if (!ignore) setLoadStatus('error')
      })
    return () => {
      ignore = true
    }
  }, [editId])

  const itemsById = new Map(items.map((item) => [item.id, item]))
  const pickedIds = Object.keys(layout)
  // Search: keep items whose name or brand contains what you typed (any capitals)
  const query = search.trim().toLowerCase()
  const matches = (item: ItemWithUrl) =>
    !query || [item.name, item.brand].some((text) => text?.toLowerCase().includes(query))

  const rows = CATEGORIES.map((category) => ({
    category,
    items: items.filter((item) => item.category === category && matches(item)),
  })).filter((row) => row.items.length > 0)

  // Tap a piece in a row: add it to the collage, or take it out again.
  function toggleItem(item: ItemWithUrl) {
    setError(null)
    if (layout[item.id]) return removeItem(item.id)
    if (pickedIds.length >= 30) return setError('An outfit can have up to 30 pieces.')
    setLayout({ ...layout, [item.id]: { ...START_SPOT[item.category], z: pickedIds.length + 1 } })
    setSelectedId(item.id)
  }

  function removeItem(id: string) {
    const rest = { ...layout }
    delete rest[id]
    setLayout(restack(rest))
    if (selectedId === id) setSelectedId(null)
  }

  // ---- Dragging (works for mouse, finger and pen via pointer events) ----

  // Pressing on a piece starts moving it.
  function startMove(event: PointerEvent<HTMLDivElement>, id: string) {
    const canvas = canvasRef.current
    if (!canvas) return
    event.stopPropagation() // don't let the canvas treat this as "tap on empty space"
    const box = canvas.getBoundingClientRect()
    const spot = layout[id]
    drag.current = {
      mode: 'move',
      id,
      grabX: event.clientX - box.left - spot.x * box.width,
      grabY: event.clientY - box.top - spot.y * box.height,
    }
    // Keep getting move events even if the pointer slips off the piece
    event.currentTarget.setPointerCapture(event.pointerId)
    setSelectedId(id)
  }

  // Pressing on the corner handle starts resizing instead.
  function startResize(event: PointerEvent<HTMLSpanElement>, id: string) {
    event.stopPropagation() // don't also start moving the piece
    drag.current = { mode: 'resize', id }
    // Send the move events to the piece itself, which handles both modes
    event.currentTarget.parentElement?.setPointerCapture(event.pointerId)
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const canvas = canvasRef.current
    const current = drag.current
    if (!canvas || !current) return
    const box = canvas.getBoundingClientRect()
    const pointerX = (event.clientX - box.left) / box.width // 0 to 1 across the canvas
    const pointerY = (event.clientY - box.top) / box.height

    setLayout((layoutNow) => {
      const spot = layoutNow[current.id]
      if (!spot) return layoutNow
      if (current.mode === 'resize') {
        // The top-left corner stays put; the width follows the handle,
        // without going past the right edge of the canvas
        const w = clamp(pointerX - spot.x, MIN_WIDTH, Math.min(MAX_WIDTH, 1 - spot.x))
        return { ...layoutNow, [current.id]: { ...spot, w } }
      }
      const x = clamp(pointerX - current.grabX / box.width, 0, 1 - spot.w)
      const y = clamp(pointerY - current.grabY / box.height, 0, 0.95)
      return { ...layoutNow, [current.id]: { ...spot, x, y } }
    })
  }

  function endDrag() {
    drag.current = null
  }

  // ---- Saving ----

  async function save() {
    if (!date) return setError('Pick a date.')
    if (pickedIds.length === 0) return setError('Add at least one piece to the outfit.')
    setError(null)
    setSaving(true)

    // Round to 4 decimals: plenty of precision, and tidier in the database
    const round = (n: number) => Math.round(n * 10000) / 10000
    const cleanLayout = Object.fromEntries(
      Object.entries(layout).map(([id, s]) => [id, { x: round(s.x), y: round(s.y), w: round(s.w), z: s.z }])
    )

    try {
      // A new outfit is created with POST; an edited one is replaced with PATCH
      const res = await fetch(editId ? `/api/plans/${editId}` : '/api/plans', {
        method: editId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date,
          label: label.trim() || null,
          // Back-to-front order, so item_ids matches the stacking order
          item_ids: Object.keys(cleanLayout).sort((a, b) => cleanLayout[a].z - cleanLayout[b].z),
          layout: cleanLayout,
        }),
      })
      if (res.status === 401) {
        window.location.href = '/login'
        return
      }
      const result: { error?: string } = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(result.error ?? `Saving failed (${res.status})`)
      // Show the day it was saved to, so you can see it straight away
      router.push(`/day/${date}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Saving failed.')
      setSaving(false)
    }
  }

  // ---- Page ----

  if (loadStatus === 'error') {
    return (
      <p role="alert" className="mx-auto mt-8 max-w-5xl text-sm text-red-700">
        {editId
          ? "Couldn't load this outfit. It may have been deleted. Go back and try again."
          : "Couldn't load your closet. Try refreshing the page."}
      </p>
    )
  }
  if (loadStatus === 'ready' && items.length === 0) {
    return (
      <p className="mx-auto mt-10 max-w-5xl text-center text-sm text-stone-500">
        Your closet is empty.{' '}
        <Link href="/closet/add" className="font-medium text-stone-900 underline">
          Add some clothes
        </Link>{' '}
        first, then come back to plan an outfit.
      </p>
    )
  }

  const selected = selectedId ? layout[selectedId] : null

  return (
    <section className="mx-auto mt-8 grid max-w-5xl gap-6 md:grid-cols-[minmax(0,24rem)_1fr]">
      {/* Left on a laptop, top on a phone: the collage and its controls */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">{editId ? 'Edit Outfit' : 'Plan Outfit'}</h2>
            {/* The forecast for the chosen date, so you can dress for it */}
            {date && <WeatherLine date={date} className="mt-0.5" />}
          </div>
          <Link
            href={editId ? `/day/${date}` : '/'}
            onClick={(e) => {
              // Don't throw away an outfit in progress without asking
              if (pickedIds.length > 0 && !window.confirm('Leave without saving?')) {
                e.preventDefault()
              }
            }}
            className={smallButton}
          >
            Cancel
          </Link>
        </div>

        <div
          ref={canvasRef}
          onPointerDown={() => setSelectedId(null)}
          className="relative w-full overflow-hidden rounded-2xl border border-stone-200 bg-white"
          style={{ aspectRatio: COLLAGE_ASPECT }}
        >
          {pickedIds.length === 0 && (
            <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-stone-400">
              Tap clothes below to add them here
            </p>
          )}
          {pickedIds.map((id) => {
            const item = itemsById.get(id)
            const spot = layout[id]
            if (!item) return null
            return (
              <div
                key={id}
                onPointerDown={(e) => startMove(e, id)}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                className={`absolute cursor-grab touch-none select-none active:cursor-grabbing ${
                  id === selectedId ? 'rounded-md outline-2 outline-offset-2 outline-stone-900 outline-dashed' : ''
                }`}
                style={{
                  left: `${spot.x * 100}%`,
                  top: `${spot.y * 100}%`,
                  width: `${spot.w * 100}%`,
                  zIndex: spot.z,
                }}
              >
                {item.url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.url}
                    alt={item.name ?? categoryLabel(item.category)}
                    draggable={false}
                    className="pointer-events-none block w-full"
                  />
                )}
                {id === selectedId && (
                  // Corner handle: drag it to make the piece bigger or smaller
                  <span
                    onPointerDown={(e) => startResize(e, id)}
                    aria-hidden
                    className="absolute -bottom-2 -right-2 flex size-7 cursor-nwse-resize touch-none items-center justify-center rounded-full border-2 border-white bg-stone-900 text-xs text-white shadow"
                  >
                    ⤡
                  </span>
                )}
              </div>
            )
          })}
        </div>

        {/* Controls for the selected piece */}
        <div className="min-h-20 rounded-xl bg-white p-3">
          {selected && selectedId ? (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setLayout(shiftLayer(layout, selectedId, 1))}
                  disabled={selected.z === pickedIds.length}
                  className={`${smallButton} disabled:opacity-40`}
                >
                  Bring forward
                </button>
                <button
                  type="button"
                  onClick={() => setLayout(shiftLayer(layout, selectedId, -1))}
                  disabled={selected.z === 1}
                  className={`${smallButton} disabled:opacity-40`}
                >
                  Send backward
                </button>
                <button
                  type="button"
                  onClick={() => removeItem(selectedId)}
                  className={`${smallButton} text-red-700`}
                >
                  Remove
                </button>
              </div>
              <p className="text-xs text-stone-500">Drag the ⤡ corner to resize.</p>
            </div>
          ) : pickedIds.length > 0 ? (
            <p className="text-sm text-stone-500">
              Drag pieces to move them. Tap one to resize it or change its layer.
            </p>
          ) : null}
        </div>
      </div>

      {/* Right on a laptop, below on a phone: the clothes and the save form */}
      <div className="min-w-0 space-y-5">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or brand"
          aria-label="Search your closet by name or brand"
          className={inputClass}
        />

        <div className={`space-y-4 ${loadStatus === 'loading' ? 'animate-pulse opacity-60' : ''}`}>
          {loadStatus === 'loading' && <div className="h-28 rounded-xl bg-stone-200" />}
          {loadStatus === 'ready' && rows.length === 0 && (
            <p className="text-sm text-stone-500">Nothing in your closet matches “{search.trim()}”.</p>
          )}
          {rows.map((row) => (
            <div key={row.category}>
              <h3 className="text-sm font-medium">
                {categoryLabel(row.category)}{' '}
                <span className="font-normal text-stone-400">{row.items.length}</span>
              </h3>
              {/* A row you swipe sideways through (or scroll sideways on a
                  laptop). Items never shrink, so a long row runs off the edge. */}
              <ul className="mt-2 flex snap-x gap-2 overflow-x-auto overscroll-x-contain pb-2">
                {row.items.map((item) => {
                  const inOutfit = Boolean(layout[item.id])
                  const name = item.name ?? categoryLabel(item.category)
                  return (
                    <li key={item.id} className="shrink-0 snap-start">
                      <button
                        type="button"
                        onClick={() => toggleItem(item)}
                        aria-pressed={inOutfit}
                        aria-label={`${inOutfit ? 'Remove' : 'Add'} ${name}`}
                        className={`relative block size-20 overflow-hidden rounded-xl border-2 bg-white ${
                          inOutfit ? 'border-stone-900' : 'border-transparent'
                        }`}
                      >
                        {item.url && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.url} alt="" loading="lazy" className="h-full w-full object-contain" />
                        )}
                        {inOutfit && (
                          <span className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-stone-900 text-xs text-white">
                            ✓
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
          <label className="block">
            <span className="text-sm font-medium">
              Label <span className="font-normal text-stone-400">(optional)</span>
            </span>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              maxLength={50}
              placeholder="e.g. class, dinner, gym"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium">Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className={inputClass} />
          </label>

          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={save}
            disabled={saving || pickedIds.length === 0}
            className="w-full rounded-lg bg-stone-900 py-2 font-medium text-white disabled:opacity-50"
          >
            {saving ? 'Saving…' : editId ? 'Save changes' : 'Save outfit'}
          </button>
        </div>
      </div>
    </section>
  )
}

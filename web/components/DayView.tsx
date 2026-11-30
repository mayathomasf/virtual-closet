'use client'

// The Day view (Screen 3): one day's outfits, big enough to see, with
// Edit / Delete on each and "+ Plan Outfit". Loads from GET /api/plans.

import Link from 'next/link'
import { useEffect, useState } from 'react'
import Collage from '@/components/Collage'
import WeatherLine from '@/components/WeatherLine'
import { addDays, toISODate } from '@/lib/dates'
import { categoryLabel, type PlanWithItems } from '@/lib/types'


// A fixed locale, so the server and the browser write the date the same way.
// The Date is built from the date's own numbers, so timezones don't matter.
const longDate = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

const smallButton =
  'rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm hover:bg-stone-50'

export default function DayView({ date }: { date: string }) {
  const [plans, setPlans] = useState<PlanWithItems[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [y, m, d] = date.split('-').map(Number)
  const day = new Date(y, m - 1, d)
  const previousDay = toISODate(addDays(day, -1))
  const nextDay = toISODate(addDays(day, 1))

  useEffect(() => {
    let ignore = false
    fetch(`/api/plans?from=${date}&to=${date}`)
      .then(async (res) => {
        if (res.status === 401) {
          window.location.href = '/login'
          return
        }
        if (!res.ok) throw new Error(`GET /api/plans failed: ${res.status}`)
        const body: { plans: PlanWithItems[] } = await res.json()
        if (!ignore) {
          setPlans(body.plans)
          setStatus('ready')
        }
      })
      .catch(() => {
        if (!ignore) setStatus('error')
      })
    return () => {
      ignore = true
    }
  }, [date])

  // Coming from a calendar thumbnail (/day/<date>#<plan id>): once the
  // outfits have loaded, scroll to the one that was tapped.
  useEffect(() => {
    if (status !== 'ready') return
    const id = window.location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView({ block: 'start' })
  }, [status])

  async function deletePlan(plan: PlanWithItems) {
    if (!window.confirm(`Delete "${plan.label ?? 'Outfit'}"? The clothes stay in your closet.`)) return
    setError(null)
    setDeletingId(plan.id)
    try {
      const res = await fetch(`/api/plans/${plan.id}`, { method: 'DELETE' })
      if (res.status === 401) {
        window.location.href = '/login'
        return
      }
      // 404 means it's already gone, which is what we wanted anyway
      if (!res.ok && res.status !== 404) throw new Error(`Deleting failed (${res.status})`)
      setPlans((current) => current.filter((p) => p.id !== plan.id))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Deleting failed.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section className="mx-auto mt-8 max-w-5xl">
      <Link href="/" className="text-sm text-stone-500 hover:underline">
        ← Back to calendar
      </Link>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={`/day/${previousDay}`} aria-label="Previous day" className={smallButton}>
            ←
          </Link>
          <h2 className="text-lg font-semibold">{longDate.format(day)}</h2>
          <Link href={`/day/${nextDay}`} aria-label="Next day" className={smallButton}>
            →
          </Link>
        </div>
        <Link
          href={`/plan?date=${date}`}
          className="rounded-lg bg-stone-900 px-3 py-1.5 text-sm font-medium text-white"
        >
          + Plan Outfit
        </Link>
      </div>

      {/* Forecasts only reach about two weeks ahead, so far-off days show nothing */}
      <WeatherLine date={date} className="mt-3" />

      {status === 'error' && (
        <p role="alert" className="mt-6 text-sm text-red-700">
          Couldn&apos;t load this day&apos;s outfits. Try refreshing the page.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-6 text-sm text-red-700">
          {error}
        </p>
      )}

      {status === 'loading' && (
        <div className="mt-6 aspect-[3/4] w-full max-w-xs animate-pulse rounded-2xl bg-stone-200" />
      )}

      {status === 'ready' && plans.length === 0 && (
        <p className="mt-10 text-center text-sm text-stone-500">
          No outfits planned for this day yet.{' '}
          <Link href={`/plan?date=${date}`} className="font-medium text-stone-900 underline">
            Plan one
          </Link>
        </p>
      )}

      <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {plans.map((plan) => (
          <li
            key={plan.id}
            id={plan.id}
            className="scroll-mt-4 rounded-2xl bg-white p-4 shadow-sm"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="truncate font-semibold">{plan.label ?? 'Outfit'}</h3>
              <span className="shrink-0 text-xs text-stone-400">
                {plan.items.length} {plan.items.length === 1 ? 'piece' : 'pieces'}
              </span>
            </div>

            <Collage plan={plan} className="mt-3 rounded-xl border border-stone-100" />

            {/* What's in it, front to back */}
            <ul className="mt-3 space-y-0.5 text-sm text-stone-600">
              {[...plan.items].reverse().map((item) => (
                <li key={item.id} className="truncate">
                  {item.name ?? categoryLabel(item.category)}
                  {item.brand && <span className="text-stone-400"> · {item.brand}</span>}
                </li>
              ))}
            </ul>

            <div className="mt-4 flex gap-2">
              <Link href={`/plan?edit=${plan.id}`} className={smallButton}>
                Edit
              </Link>
              <button
                type="button"
                onClick={() => deletePlan(plan)}
                disabled={deletingId === plan.id}
                className={`${smallButton} text-red-700 disabled:opacity-50`}
              >
                {deletingId === plan.id ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

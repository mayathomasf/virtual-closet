import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { LayoutSpot } from '@/lib/types'

const DATE = /^\d{4}-\d{2}-\d{2}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_ITEMS = 30 // same limit as the check in schema.sql

// GET /api/plans?from=2026-11-16&to=2026-11-22
// Returns the logged-in user's outfit plans between two dates (inclusive).
// (Step 9 adds item thumbnails to each plan.)
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims) {
    return NextResponse.json({ error: 'Not logged in' }, { status: 401 })
  }

  const from = request.nextUrl.searchParams.get('from') ?? ''
  const to = request.nextUrl.searchParams.get('to') ?? ''
  if (!DATE.test(from) || !DATE.test(to) || from > to) {
    return NextResponse.json(
      { error: 'Use ?from=YYYY-MM-DD&to=YYYY-MM-DD' },
      { status: 400 }
    )
  }

  // Row Level Security already limits this to the user's own plans. The
  // user_id filter is extra: it lets Postgres use the (user_id, date) index.
  const { data, error } = await supabase
    .from('plans')
    .select('id, date, label, item_ids, layout, created_at')
    .eq('user_id', auth.claims.sub)
    .gte('date', from)
    .lte('date', to)
    .order('date')
    .order('created_at')

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ plans: data })
}

// Is this a real date like 2026-02-30? (Postgres would reject it anyway,
// but this gives a clearer error.)
function isRealDate(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
}

const isNumberBetween = (n: unknown, min: number, max: number): n is number =>
  typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max

// POST /api/plans  (JSON: { date, label?, item_ids, layout })
// Saves one outfit plan for a day. See schema.sql for what layout looks like.
export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims) {
    return NextResponse.json({ error: 'Not logged in' }, { status: 401 })
  }

  let body: { date?: unknown; label?: unknown; item_ids?: unknown; layout?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Send the plan as JSON' }, { status: 400 })
  }

  if (!isRealDate(body.date)) {
    return NextResponse.json({ error: 'Pick a date (YYYY-MM-DD)' }, { status: 400 })
  }

  let label: string | null = null
  if (body.label !== undefined && body.label !== null) {
    if (typeof body.label !== 'string' || body.label.trim().length > 50) {
      return NextResponse.json({ error: 'Keep the label under 50 characters' }, { status: 400 })
    }
    label = body.label.trim() || null
  }

  const itemIds = body.item_ids
  if (
    !Array.isArray(itemIds) ||
    itemIds.length === 0 ||
    itemIds.length > MAX_ITEMS ||
    !itemIds.every((id) => typeof id === 'string' && UUID.test(id)) ||
    new Set(itemIds).size !== itemIds.length
  ) {
    return NextResponse.json(
      { error: `An outfit needs 1 to ${MAX_ITEMS} different items` },
      { status: 400 }
    )
  }

  // Rebuild the layout from item_ids, so it only ever holds clean numbers
  // for the items actually in the outfit.
  const rawLayout = (body.layout ?? {}) as Record<string, Partial<LayoutSpot> | undefined>
  if (typeof rawLayout !== 'object' || Array.isArray(rawLayout)) {
    return NextResponse.json({ error: 'layout must be an object' }, { status: 400 })
  }
  const layout: Record<string, LayoutSpot> = {}
  for (const id of itemIds as string[]) {
    const spot = rawLayout[id]
    if (
      !spot ||
      !isNumberBetween(spot.x, 0, 1) ||
      !isNumberBetween(spot.y, 0, 1) ||
      !isNumberBetween(spot.w, 0.05, 1) ||
      !isNumberBetween(spot.z, 0, MAX_ITEMS) ||
      !Number.isInteger(spot.z)
    ) {
      return NextResponse.json({ error: `Missing or bad position for item ${id}` }, { status: 400 })
    }
    layout[id] = { x: spot.x, y: spot.y, w: spot.w, z: spot.z }
  }

  // user_id fills itself in (default auth.uid()). The RLS policy checks
  // that every item id belongs to this user.
  const { data: plan, error } = await supabase
    .from('plans')
    .insert({ date: body.date, label, item_ids: itemIds, layout })
    .select('id, date, label, item_ids, layout, created_at')
    .single()

  if (error) {
    if (error.code === '42501') {
      // "violates row-level security policy": an id that isn't one of your items
      return NextResponse.json(
        { error: "Some of those items aren't in your closet anymore. Refresh and try again." },
        { status: 400 }
      )
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ plan }, { status: 201 })
}

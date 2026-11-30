import { NextResponse, type NextRequest } from 'next/server'
import {
  addPlanItems,
  isRealDate,
  NOT_YOUR_ITEMS,
  parsePlanInput,
  PLAN_COLUMNS,
} from '@/lib/plans'
import { createClient } from '@/lib/supabase/server'
import type { Plan } from '@/lib/types'

// GET /api/plans?from=2026-11-16&to=2026-11-22
// Returns the logged-in user's outfit plans between two dates (inclusive),
// each with its items and their photo links.
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims) {
    return NextResponse.json({ error: 'Not logged in' }, { status: 401 })
  }

  const from = request.nextUrl.searchParams.get('from') ?? ''
  const to = request.nextUrl.searchParams.get('to') ?? ''
  if (!isRealDate(from) || !isRealDate(to) || from > to) {
    return NextResponse.json(
      { error: 'Use ?from=YYYY-MM-DD&to=YYYY-MM-DD' },
      { status: 400 }
    )
  }

  // Row Level Security already limits this to the user's own plans. The
  // user_id filter is extra: it lets Postgres use the (user_id, date) index.
  const { data, error } = await supabase
    .from('plans')
    .select(PLAN_COLUMNS)
    .eq('user_id', auth.claims.sub)
    .gte('date', from)
    .lte('date', to)
    .order('date')
    .order('created_at')

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  try {
    const plans = await addPlanItems(supabase, auth.claims.sub, data as Plan[])
    return NextResponse.json({ plans })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Loading items failed' }, { status: 500 })
  }
}

// POST /api/plans  (JSON: { date, label?, item_ids, layout })
// Saves one outfit plan for a day. See schema.sql for what layout looks like.
export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims) {
    return NextResponse.json({ error: 'Not logged in' }, { status: 401 })
  }

  const parsed = parsePlanInput(await request.json().catch(() => null))
  if ('error' in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }

  // user_id fills itself in (default auth.uid()). The RLS policy checks
  // that every item id belongs to this user.
  const { data: plan, error } = await supabase
    .from('plans')
    .insert(parsed.plan)
    .select(PLAN_COLUMNS)
    .single()

  if (error) {
    // 42501 = "violates row-level security policy": an item that isn't yours
    if (error.code === '42501') {
      return NextResponse.json({ error: NOT_YOUR_ITEMS }, { status: 400 })
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ plan }, { status: 201 })
}

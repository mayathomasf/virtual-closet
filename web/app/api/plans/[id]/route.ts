import { NextResponse, type NextRequest } from 'next/server'
import { addPlanItems, NOT_YOUR_ITEMS, parsePlanInput, PLAN_COLUMNS, UUID } from '@/lib/plans'
import { createClient } from '@/lib/supabase/server'
import type { Plan } from '@/lib/types'

const notFound = () => NextResponse.json({ error: 'Outfit not found' }, { status: 404 })

// Shared start of every handler: the logged-in user and a valid plan id.
async function start(ctx: RouteContext<'/api/plans/[id]'>) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  const { id } = await ctx.params
  return { supabase, userId: auth?.claims?.sub, id: UUID.test(id) ? id : null }
}

// GET /api/plans/<id>  -> one plan with its items (used when editing it)
export async function GET(_request: NextRequest, ctx: RouteContext<'/api/plans/[id]'>) {
  const { supabase, userId, id } = await start(ctx)
  if (!userId) return NextResponse.json({ error: 'Not logged in' }, { status: 401 })
  if (!id) return notFound()

  const { data, error } = await supabase
    .from('plans')
    .select(PLAN_COLUMNS)
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data) return notFound()

  try {
    const [plan] = await addPlanItems(supabase, userId, [data as Plan])
    return NextResponse.json({ plan })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Loading items failed' }, { status: 500 })
  }
}

// PATCH /api/plans/<id>  (JSON: { date, label?, item_ids, layout })
// Replaces the plan with the edited version. Same checks as POST.
export async function PATCH(request: NextRequest, ctx: RouteContext<'/api/plans/[id]'>) {
  const { supabase, userId, id } = await start(ctx)
  if (!userId) return NextResponse.json({ error: 'Not logged in' }, { status: 401 })
  if (!id) return notFound()

  const parsed = parsePlanInput(await request.json().catch(() => null))
  if ('error' in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }

  const { data: plan, error } = await supabase
    .from('plans')
    .update(parsed.plan)
    .eq('id', id)
    .eq('user_id', userId)
    .select(PLAN_COLUMNS)
    .maybeSingle()

  if (error) {
    if (error.code === '42501') {
      return NextResponse.json({ error: NOT_YOUR_ITEMS }, { status: 400 })
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  if (!plan) return notFound()
  return NextResponse.json({ plan })
}

// DELETE /api/plans/<id>  -> removes the outfit (the clothes stay in the closet)
export async function DELETE(_request: NextRequest, ctx: RouteContext<'/api/plans/[id]'>) {
  const { supabase, userId, id } = await start(ctx)
  if (!userId) return NextResponse.json({ error: 'Not logged in' }, { status: 401 })
  if (!id) return notFound()

  const { data, error } = await supabase
    .from('plans')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
    .select('id')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data || data.length === 0) return notFound()
  return NextResponse.json({ deleted: id })
}

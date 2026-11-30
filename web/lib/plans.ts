// Server-side helpers shared by the /api/plans routes.

import type { createClient } from '@/lib/supabase/server'
import { addImageUrls } from '@/lib/storage'
import type { Item, LayoutSpot, Plan, PlanWithItems } from '@/lib/types'

type Supabase = Awaited<ReturnType<typeof createClient>>

export const PLAN_COLUMNS = 'id, date, label, item_ids, layout, created_at'
const ITEM_COLUMNS = 'id, category, name, brand, size, image_path, created_at'

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE = /^\d{4}-\d{2}-\d{2}$/
const MAX_ITEMS = 30 // same limit as the check in schema.sql

// Is this a real date like 2026-12-01 (and not 2026-02-30)?
export function isRealDate(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
}

const isNumberBetween = (n: unknown, min: number, max: number): n is number =>
  typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max

export type PlanInput = Pick<Plan, 'date' | 'label' | 'item_ids' | 'layout'>

// Checks the JSON sent to POST /api/plans or PATCH /api/plans/[id]:
// { date, label?, item_ids, layout }. Returns the clean plan, or an error
// message to send back.
export function parsePlanInput(body: unknown): { plan: PlanInput } | { error: string } {
  if (typeof body !== 'object' || body === null) return { error: 'Send the plan as JSON' }
  const { date, label, item_ids: itemIds, layout } = body as Record<string, unknown>

  if (!isRealDate(date)) return { error: 'Pick a date (YYYY-MM-DD)' }

  let cleanLabel: string | null = null
  if (label !== undefined && label !== null) {
    if (typeof label !== 'string' || label.trim().length > 50) {
      return { error: 'Keep the label under 50 characters' }
    }
    cleanLabel = label.trim() || null
  }

  if (
    !Array.isArray(itemIds) ||
    itemIds.length === 0 ||
    itemIds.length > MAX_ITEMS ||
    !itemIds.every((id) => typeof id === 'string' && UUID.test(id)) ||
    new Set(itemIds).size !== itemIds.length
  ) {
    return { error: `An outfit needs 1 to ${MAX_ITEMS} different items` }
  }

  // Rebuild the layout from item_ids, so it only ever holds clean numbers
  // for the items actually in the outfit.
  if (typeof layout !== 'object' || layout === null || Array.isArray(layout)) {
    return { error: 'layout must be an object' }
  }
  const rawLayout = layout as Record<string, Partial<LayoutSpot> | undefined>
  const cleanLayout: Record<string, LayoutSpot> = {}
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
      return { error: `Missing or bad position for item ${id}` }
    }
    cleanLayout[id] = { x: spot.x, y: spot.y, w: spot.w, z: spot.z }
  }

  return { plan: { date, label: cleanLabel, item_ids: itemIds as string[], layout: cleanLayout } }
}

// The error to show when the RLS policy rejects a plan: one of its items
// isn't the user's (most likely it was just deleted).
export const NOT_YOUR_ITEMS =
  "Some of those items aren't in your closet anymore. Refresh and try again."

// Adds `items` to each plan: its clothes, in back-to-front order, each with a
// photo link. One query for all the plans' items together, not one per plan.
export async function addPlanItems(
  supabase: Supabase,
  userId: string,
  plans: Plan[]
): Promise<PlanWithItems[]> {
  const ids = [...new Set(plans.flatMap((plan) => plan.item_ids))]
  if (ids.length === 0) return plans.map((plan) => ({ ...plan, items: [] }))

  const { data, error } = await supabase
    .from('items')
    .select(ITEM_COLUMNS)
    .eq('user_id', userId)
    .in('id', ids)
  if (error) throw error

  const items = await addImageUrls(supabase, (data ?? []) as Item[])
  const byId = new Map(items.map((item) => [item.id, item]))

  return plans.map((plan) => ({
    ...plan,
    items: plan.item_ids.flatMap((id) => byId.get(id) ?? []),
  }))
}

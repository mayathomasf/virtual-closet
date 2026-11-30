import { NextResponse, type NextRequest } from 'next/server'
import { ITEM_COLUMNS, parseItemDetails } from '@/lib/items'
import { UUID } from '@/lib/plans'
import { BUCKET } from '@/lib/storage'
import { createClient } from '@/lib/supabase/server'

const notFound = () => NextResponse.json({ error: 'Item not found' }, { status: 404 })

// Shared start of both handlers: the logged-in user and a valid item id.
async function start(ctx: RouteContext<'/api/items/[id]'>) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  const { id } = await ctx.params
  return { supabase, userId: auth?.claims?.sub, id: UUID.test(id) ? id : null }
}

// PATCH /api/items/<id>  (JSON: { category, name?, brand?, size? })
// Changes an item's details. The photo stays the same.
export async function PATCH(request: NextRequest, ctx: RouteContext<'/api/items/[id]'>) {
  const { supabase, userId, id } = await start(ctx)
  if (!userId) return NextResponse.json({ error: 'Not logged in' }, { status: 401 })
  if (!id) return notFound()

  const body: unknown = await request.json().catch(() => null)
  if (typeof body !== 'object' || body === null) {
    return NextResponse.json({ error: 'Send the item as JSON' }, { status: 400 })
  }
  const parsed = parseItemDetails((field) => (body as Record<string, unknown>)[field])
  if ('error' in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }

  const { data: item, error } = await supabase
    .from('items')
    .update(parsed.details)
    .eq('id', id)
    .eq('user_id', userId)
    .select(ITEM_COLUMNS)
    .maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!item) return notFound()
  return NextResponse.json({ item })
}

// DELETE /api/items/<id>
// Deletes the item and its photo. A trigger in schema.sql also takes it out
// of every outfit it was in.
export async function DELETE(_request: NextRequest, ctx: RouteContext<'/api/items/[id]'>) {
  const { supabase, userId, id } = await start(ctx)
  if (!userId) return NextResponse.json({ error: 'Not logged in' }, { status: 401 })
  if (!id) return notFound()

  // Delete the row first: if that fails, the photo is still there too.
  const { data, error } = await supabase
    .from('items')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
    .select('image_path')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data || data.length === 0) return notFound()

  // Then the photo. If this fails the item is still gone from the app; the
  // leftover file is only wasted space, so log it rather than fail.
  const { error: storageError } = await supabase.storage.from(BUCKET).remove([data[0].image_path])
  if (storageError) console.error(`Couldn't delete photo ${data[0].image_path}:`, storageError.message)

  return NextResponse.json({ deleted: id })
}

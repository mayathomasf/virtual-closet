// Rules for an item's details, shared by the API routes (POST /api/items,
// PATCH /api/items/[id]) and the forms (Add Item, Edit Item).

import { isCategory, type Category } from '@/lib/types'

export const ITEM_COLUMNS = 'id, category, name, brand, size, image_path, created_at'

// Longest allowed length of each optional text field (same as schema.sql)
export const MAX_LENGTH = { name: 100, brand: 50, size: 20 } as const

export type ItemDetails = {
  category: Category
  name: string | null
  brand: string | null
  size: string | null
}

// Checks category, name, brand and size. `get` reads one field, from form
// data or JSON. Blank optional fields become null (empty).
export function parseItemDetails(
  get: (field: string) => unknown
): { details: ItemDetails } | { error: string } {
  const category = String(get('category') ?? '')
  if (!isCategory(category)) return { error: 'Pick a category' }

  const text = (field: keyof typeof MAX_LENGTH) => String(get(field) ?? '').trim() || null
  const details: ItemDetails = { category, name: text('name'), brand: text('brand'), size: text('size') }

  for (const [field, max] of Object.entries(MAX_LENGTH) as [keyof typeof MAX_LENGTH, number][]) {
    if ((details[field]?.length ?? 0) > max) {
      return { error: `Keep the ${field} under ${max} characters` }
    }
  }
  return { details }
}

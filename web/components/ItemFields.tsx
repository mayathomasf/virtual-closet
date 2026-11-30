'use client'

// The Category, Name, Brand and Size boxes, shared by Add Item and Edit Item.

import { MAX_LENGTH } from '@/lib/items'
import { CATEGORIES, categoryLabel, type Category } from '@/lib/types'
import { ui } from '@/lib/ui'

// What the boxes hold while you type ('' = nothing picked or typed yet)
export type ItemFieldValues = { category: Category | ''; name: string; brand: string; size: string }

export const emptyItemFields: ItemFieldValues = { category: '', name: '', brand: '', size: '' }

const Optional = () => <span className={ui.optional}>(optional)</span>

export default function ItemFields({
  values,
  onChange,
}: {
  values: ItemFieldValues
  onChange: (values: ItemFieldValues) => void
}) {
  const set = (field: keyof ItemFieldValues) => (value: string) => onChange({ ...values, [field]: value })

  return (
    <>
      <label className="block">
        <span className={ui.fieldLabel}>Category</span>
        <select
          value={values.category}
          onChange={(e) => set('category')(e.target.value)}
          required
          className={ui.input}
        >
          <option value="" disabled>
            Choose one…
          </option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {categoryLabel(c)}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className={ui.fieldLabel}>
          Name <Optional />
        </span>
        <input
          value={values.name}
          onChange={(e) => set('name')(e.target.value)}
          maxLength={MAX_LENGTH.name}
          placeholder="e.g. White linen shirt"
          className={ui.input}
        />
      </label>

      <div className="grid grid-cols-[2fr_1fr] gap-3">
        <label className="block">
          <span className={ui.fieldLabel}>
            Brand <Optional />
          </span>
          <input
            value={values.brand}
            onChange={(e) => set('brand')(e.target.value)}
            maxLength={MAX_LENGTH.brand}
            placeholder="e.g. Zara"
            className={ui.input}
          />
        </label>
        <label className="block">
          <span className={ui.fieldLabel}>
            Size <Optional />
          </span>
          <input
            value={values.size}
            onChange={(e) => set('size')(e.target.value)}
            maxLength={MAX_LENGTH.size}
            placeholder="e.g. M"
            className={ui.input}
          />
        </label>
      </div>
    </>
  )
}

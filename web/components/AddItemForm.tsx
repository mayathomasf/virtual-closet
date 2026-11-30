'use client'

// The Add Item screen (Screen 5). Pick one photo or several at once. Each
// photo becomes a card with its own Before/After toggle and details. The
// backgrounds are removed in the browser one photo at a time, and the original
// can always be saved, so a slow or bad cutout never blocks adding an item.
// "Save" uploads the cards one by one with POST /api/items.

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import ItemFields, { emptyItemFields, type ItemFieldValues } from '@/components/ItemFields'
import { removePhotoBackground } from '@/lib/backgroundRemoval'
import { shrinkImage } from '@/lib/images'
import { goToLogin } from '@/lib/goToLogin'
import { CATEGORIES, categoryLabel, type Category } from '@/lib/types'
import { ui } from '@/lib/ui'

const MAX_PHOTOS = 20 // photos in one batch

// A photo ready to upload, plus a temporary URL for showing it on the page
type Photo = { blob: Blob; url: string }

type Cutout =
  | { state: 'none' }
  | { state: 'working'; downloadPercent: number | null }
  | { state: 'done'; photo: Photo }
  | { state: 'failed' }

// One card = one photo on its way into the closet
type Draft = {
  key: number
  fileName: string
  original: Photo | null // null while the photo is being prepared
  unreadable: boolean // the browser couldn't open this file
  cutout: Cutout
  version: 'before' | 'after'
  fields: ItemFieldValues
  saving: boolean
  error: string | null
}

// Shows transparent areas of the cutout as a light checkerboard
const checkerboard = {
  backgroundImage: 'repeating-conic-gradient(#f7e3e6 0% 25%, #fffcf8 0% 50%)',
  backgroundSize: '24px 24px',
}

// What gets saved: the cutout if it's ready and chosen, otherwise the original
function chosenPhoto(draft: Draft) {
  return draft.version === 'after' && draft.cutout.state === 'done' ? draft.cutout.photo : draft.original
}

export default function AddItemForm() {
  const router = useRouter()
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [saving, setSaving] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const nextKey = useRef(0)
  const removed = useRef(new Set<number>()) // cards removed or saved: skip their cutouts
  const urls = useRef(new Set<string>()) // every preview URL, freed when you leave the page
  const alive = useRef(true)
  // Background removal is heavy, so the photos wait in line and go one at a time.
  const cutoutQueue = useRef<Promise<void>>(Promise.resolve())

  // The category every card shares, or '' if they differ. New photos start with it.
  const commonCategory: Category | '' =
    drafts.length > 0 && drafts.every((d) => d.fields.category === drafts[0].fields.category)
      ? drafts[0].fields.category
      : ''

  useEffect(() => {
    alive.current = true
    const all = urls.current
    return () => {
      alive.current = false
      all.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [])

  function toPhoto(blob: Blob): Photo {
    const url = URL.createObjectURL(blob)
    urls.current.add(url)
    return { blob, url }
  }

  function freePhoto(photo: Photo | null) {
    if (!photo) return
    URL.revokeObjectURL(photo.url)
    urls.current.delete(photo.url)
  }

  // Change one card
  function update(key: number, change: Partial<Draft> | ((draft: Draft) => Partial<Draft>)) {
    setDrafts((old) =>
      old.map((d) => (d.key === key ? { ...d, ...(typeof change === 'function' ? change(d) : change) } : d))
    )
  }

  function removeDraft(draft: Draft) {
    removed.current.add(draft.key)
    freePhoto(draft.original)
    if (draft.cutout.state === 'done') freePhoto(draft.cutout.photo)
    setDrafts((old) => old.filter((d) => d.key !== draft.key))
  }

  async function cutOut(key: number, photo: Blob) {
    if (!alive.current || removed.current.has(key)) return
    update(key, { cutout: { state: 'working', downloadPercent: null } })
    try {
      const result = await removePhotoBackground(photo, (percent) =>
        update(key, { cutout: { state: 'working', downloadPercent: percent } })
      )
      if (!alive.current || removed.current.has(key)) return
      update(key, { cutout: { state: 'done', photo: toPhoto(result) } })
    } catch (e) {
      console.error('Background removal failed:', e)
      update(key, { cutout: { state: 'failed' }, version: 'before' })
    }
  }

  async function handleFiles(list: FileList | null) {
    if (!list || list.length === 0) return
    setError(null)

    const room = MAX_PHOTOS - drafts.length
    const files = Array.from(list).slice(0, Math.max(room, 0))
    if (list.length > files.length) {
      setError(`You can add up to ${MAX_PHOTOS} photos at a time. Save these first, then add more.`)
    }

    // New cards straight away, so you can see each photo is on its way
    const added: Draft[] = files.map((file) => ({
      key: nextKey.current++,
      fileName: file.name,
      original: null,
      unreadable: false,
      cutout: { state: 'none' },
      version: 'after',
      fields: { ...emptyItemFields, category: commonCategory },
      saving: false,
      error: null,
    }))
    setDrafts((old) => [...old, ...added])

    for (const [i, file] of files.entries()) {
      const { key } = added[i]
      let small: Blob
      try {
        small = await shrinkImage(file)
      } catch {
        update(key, { unreadable: true })
        continue
      }
      if (!alive.current || removed.current.has(key)) continue
      update(key, { original: toPhoto(small) })
      cutoutQueue.current = cutoutQueue.current.then(() => cutOut(key, small))
    }
  }

  function setCategoryForAll(category: Category) {
    setDrafts((old) => old.map((d) => ({ ...d, fields: { ...d.fields, category } })))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const toSave = drafts.filter((d) => !d.unreadable)
    if (toSave.length === 0) return setError('Choose a photo first.')
    if (toSave.some((d) => !d.original)) return setError('Wait a moment, the photos are still being prepared.')
    if (toSave.some((d) => !d.fields.category)) {
      for (const d of toSave) if (!d.fields.category) update(d.key, { error: 'Pick a category.' })
      return setError(toSave.length === 1 ? 'Pick a category.' : 'Pick a category for every item.')
    }

    setError(null)
    setSaving({ done: 0, total: toSave.length })
    let failed = 0

    // One at a time, so one bad photo doesn't stop the rest
    for (const [i, draft] of toSave.entries()) {
      const photo = chosenPhoto(draft)!
      update(draft.key, { saving: true, error: null })

      const body = new FormData()
      body.append('image', photo.blob, photo.blob.type === 'image/png' ? 'item.png' : 'item.jpg')
      body.append('category', draft.fields.category)
      body.append('name', draft.fields.name)
      body.append('brand', draft.fields.brand)
      body.append('size', draft.fields.size)

      try {
        const res = await fetch('/api/items', { method: 'POST', body })
        if (res.status === 401) {
          goToLogin()
          return
        }
        const result: { error?: string } = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(result.error ?? `Saving failed (${res.status})`)
        removeDraft(draft) // saved: take its card off the list
      } catch (e) {
        failed++
        update(draft.key, { saving: false, error: e instanceof Error ? e.message : 'Saving failed.' })
      }
      setSaving({ done: i + 1, total: toSave.length })
    }

    if (failed === 0) {
      // Back to the closet, on the tab for what you added (if it's all one kind)
      const categories = new Set(toSave.map((d) => d.fields.category))
      router.push(categories.size === 1 ? `/closet?category=${toSave[0].fields.category}` : '/closet')
      return
    }
    setSaving(null)
    setError(
      failed === toSave.length
        ? "Couldn't save. Check the messages below and try again."
        : `${toSave.length - failed} saved to your closet. ${failed} couldn't be saved; see below.`
    )
  }

  const busy = saving !== null
  const single = drafts.length === 1
  const anyWorking = drafts.some((d) => d.cutout.state === 'working' || d.cutout.state === 'none')
  const savable = drafts.filter((d) => !d.unreadable).length

  let buttonText = savable > 1 ? `Save all ${savable}` : 'Save to closet'
  if (saving) buttonText = saving.total > 1 ? `Saving ${saving.done + 1} of ${saving.total}…` : 'Saving…'
  else if (single && drafts[0].version === 'after' && drafts[0].cutout.state === 'working') {
    buttonText = 'Save original now'
  }

  return (
    <form onSubmit={handleSubmit} className={ui.formCard}>
      <h2 className={ui.pageTitle}>Add Item</h2>

      <label className="block">
        <span className={ui.fieldLabel}>
          Photos <span className={ui.optional}>(pick one or several)</span>
        </span>
        <input
          type="file"
          accept="image/*"
          multiple
          disabled={busy || drafts.length >= MAX_PHOTOS}
          onChange={(e) => {
            handleFiles(e.target.files)
            e.target.value = '' // so picking more photos later adds to the list
          }}
          className="mt-1 block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-rosewood file:px-4 file:py-2 file:font-display file:font-semibold file:text-lace"
        />
      </label>

      {drafts.length === 0 && (
        <div className="flex aspect-square items-center justify-center rounded-xl bg-blush/50">
          <p className="text-sm text-latte">Your photos will show here</p>
        </div>
      )}

      {drafts.length > 1 && (
        <label className="block rounded-2xl bg-blush/40 p-3">
          <span className={ui.fieldLabel}>Category for all {drafts.length}</span>
          <select
            value={commonCategory}
            onChange={(e) => setCategoryForAll(e.target.value as Category)}
            disabled={busy}
            className={ui.input}
          >
            <option value="" disabled>
              {commonCategory === '' && drafts.some((d) => d.fields.category) ? 'Mixed' : 'Choose one…'}
            </option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {categoryLabel(c)}
              </option>
            ))}
          </select>
          <span className={`mt-1 block ${ui.optional}`}>You can still change each one below.</span>
        </label>
      )}

      <fieldset disabled={busy} className="space-y-5">
        {drafts.map((draft, i) => (
          <DraftCard
            key={draft.key}
            draft={draft}
            number={single ? null : i + 1}
            onChange={(change) => update(draft.key, change)}
            onRemove={() => removeDraft(draft)}
          />
        ))}
      </fieldset>

      {drafts.length > 1 && anyWorking && !busy && (
        <p className={ui.muted}>
          Photos still removing their background will be saved as the original if you save now.
        </p>
      )}

      {error && (
        <p role="alert" className={ui.errorText}>
          {error}
        </p>
      )}

      <button type="submit" disabled={busy || savable === 0} className={ui.buttonPrimaryFull}>
        {buttonText}
      </button>
    </form>
  )
}

// One photo's card: preview, Before/After toggle, details and a Remove button.
// `number` is null when it's the only photo (then the preview is big).
function DraftCard({
  draft,
  number,
  onChange,
  onRemove,
}: {
  draft: Draft
  number: number | null
  onChange: (change: Partial<Draft>) => void
  onRemove: () => void
}) {
  const { cutout, version, original } = draft
  const chosen = chosenPhoto(draft)
  const showingCutout = version === 'after' && cutout.state === 'done'

  let note: string | null = null
  if (draft.unreadable) {
    note = `Couldn't open ${draft.fileName}. Try a JPG or PNG (iPhone HEIC photos may not open on a computer).`
  } else if (version === 'after' && cutout.state === 'working') {
    note =
      cutout.downloadPercent !== null && cutout.downloadPercent < 100
        ? `Downloading the background remover… ${cutout.downloadPercent}% (only the first time)`
        : 'Removing background…'
  } else if (version === 'after' && cutout.state === 'none' && original) {
    note = 'Waiting to remove background…'
  } else if (cutout.state === 'failed') {
    note = "Couldn't remove the background. You can still save the original photo."
  }

  const toggleClass = (active: boolean) =>
    `flex-1 rounded-full py-1 text-sm font-medium ${
      active ? 'bg-lace text-cocoa shadow-sm' : 'text-mocha'
    } disabled:opacity-50`

  const toggle = original && (
    <div className="flex rounded-full bg-blush/60 p-1" role="group" aria-label="Photo version">
      <button
        type="button"
        onClick={() => onChange({ version: 'before' })}
        aria-pressed={version === 'before'}
        className={toggleClass(version === 'before')}
      >
        Before
      </button>
      <button
        type="button"
        onClick={() => onChange({ version: 'after' })}
        disabled={cutout.state === 'failed'}
        aria-pressed={version === 'after'}
        className={toggleClass(version === 'after')}
      >
        After
      </button>
    </div>
  )

  const preview = (
    <div
      className="relative flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-blush/50"
      style={showingCutout ? checkerboard : undefined}
    >
      {chosen ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={chosen.url}
          alt={showingCutout ? 'The item with its background removed' : 'Preview of the item'}
          className={`h-full w-full object-contain ${
            version === 'after' && cutout.state !== 'done' && cutout.state !== 'failed' ? 'opacity-40' : ''
          }`}
        />
      ) : (
        <p className="px-2 text-center text-xs text-mocha">{draft.unreadable ? '✕' : 'Preparing photo…'}</p>
      )}
    </div>
  )

  const removeButton = (
    <button type="button" onClick={onRemove} className={`${ui.link} text-sm`}>
      Remove
    </button>
  )

  // Only one photo: the big preview, like before
  if (number === null) {
    return (
      <div className="space-y-5">
        {toggle}
        {preview}
        <div className="-mt-3 text-right">{removeButton}</div>
        {note && <p className="text-sm text-mocha">{note}</p>}
        {!draft.unreadable && (
          <ItemFields values={draft.fields} onChange={(fields) => onChange({ fields, error: null })} />
        )}
        {draft.error && <p role="alert" className={ui.errorText}>{draft.error}</p>}
      </div>
    )
  }

  // Several photos: a smaller card for each
  return (
    <div
      className={`space-y-4 rounded-2xl border p-3 ${
        draft.error ? 'border-red-300' : 'border-petal/70'
      } ${draft.saving ? 'opacity-60' : ''}`}
    >
      <div className="flex gap-3">
        <div className="w-28 shrink-0">{preview}</div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-mocha">
              Item {number}
            </p>
            {removeButton}
          </div>
          {toggle}
          {note && <p className="text-xs text-mocha">{note}</p>}
          {draft.saving && <p className="text-xs text-mocha">Saving…</p>}
        </div>
      </div>
      {!draft.unreadable && (
        <ItemFields values={draft.fields} onChange={(fields) => onChange({ fields, error: null })} />
      )}
      {draft.error && <p role="alert" className={ui.errorText}>{draft.error}</p>}
    </div>
  )
}

'use client'

// The Add Item screen (Screen 5). After you pick a photo, the background is
// removed in the browser, and the Before/After toggle from the sketch lets you
// save either version. The original can always be saved, so a slow or bad
// cutout never blocks adding an item.

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { removePhotoBackground } from '@/lib/backgroundRemoval'
import { shrinkImage } from '@/lib/images'
import { CATEGORIES, categoryLabel, type Category } from '@/lib/types'

const inputClass =
  'mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900'

// A photo ready to upload, plus a temporary URL for showing it on the page
type Photo = { blob: Blob; url: string }

type Cutout =
  | { state: 'none' }
  | { state: 'working'; downloadPercent: number | null }
  | { state: 'done'; photo: Photo }
  | { state: 'failed' }

function toPhoto(blob: Blob): Photo {
  return { blob, url: URL.createObjectURL(blob) }
}

// Shows transparent areas of the cutout as a light checkerboard
const checkerboard = {
  backgroundImage:
    'repeating-conic-gradient(#e7e5e4 0% 25%, #fafaf9 0% 50%)',
  backgroundSize: '24px 24px',
}

export default function AddItemForm() {
  const router = useRouter()
  const [original, setOriginal] = useState<Photo | null>(null)
  const [cutout, setCutout] = useState<Cutout>({ state: 'none' })
  const [version, setVersion] = useState<'before' | 'after'>('after')
  const [category, setCategory] = useState<Category | ''>('')
  const [name, setName] = useState('')
  const [brand, setBrand] = useState('')
  const [size, setSize] = useState('')
  const [status, setStatus] = useState<'idle' | 'processing' | 'saving'>('idle')
  const [error, setError] = useState<string | null>(null)

  // Counts photo picks, so a slow cutout of an old photo is ignored
  // if you've picked a new one in the meantime.
  const pickCount = useRef(0)

  // Free each preview's memory when it's replaced or you leave the page.
  const originalUrl = original?.url
  const cutoutUrl = cutout.state === 'done' ? cutout.photo.url : undefined
  useEffect(() => () => { if (originalUrl) URL.revokeObjectURL(originalUrl) }, [originalUrl])
  useEffect(() => () => { if (cutoutUrl) URL.revokeObjectURL(cutoutUrl) }, [cutoutUrl])

  async function handleFile(file: File | undefined) {
    if (!file) return
    const pick = ++pickCount.current
    setError(null)
    setOriginal(null)
    setCutout({ state: 'none' })
    setStatus('processing')

    let small: Blob
    try {
      small = await shrinkImage(file)
    } catch {
      setError("Couldn't open that photo. Try a JPG or PNG (iPhone HEIC photos may not open on a computer).")
      setStatus('idle')
      return
    }
    if (pick !== pickCount.current) return
    setOriginal(toPhoto(small))
    setStatus('idle')

    // Now remove the background. The form stays usable while this runs.
    setVersion('after')
    setCutout({ state: 'working', downloadPercent: null })
    try {
      const result = await removePhotoBackground(small, (percent) => {
        if (pick === pickCount.current) setCutout({ state: 'working', downloadPercent: percent })
      })
      if (pick !== pickCount.current) return
      setCutout({ state: 'done', photo: toPhoto(result) })
    } catch (e) {
      console.error('Background removal failed:', e)
      if (pick !== pickCount.current) return
      setCutout({ state: 'failed' })
      setVersion('before')
    }
  }

  // What gets saved: the cutout if it's ready and chosen, otherwise the original
  const chosen = version === 'after' && cutout.state === 'done' ? cutout.photo : original

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!chosen) return setError('Choose a photo first.')
    if (!category) return setError('Pick a category.')

    setError(null)
    setStatus('saving')

    const body = new FormData()
    body.append('image', chosen.blob, chosen.blob.type === 'image/png' ? 'item.png' : 'item.jpg')
    body.append('category', category)
    if (name.trim()) body.append('name', name.trim())
    if (brand.trim()) body.append('brand', brand.trim())
    if (size.trim()) body.append('size', size.trim())

    try {
      const res = await fetch('/api/items', { method: 'POST', body })
      if (res.status === 401) {
        window.location.href = '/login'
        return
      }
      const result: { error?: string } = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(result.error ?? `Saving failed (${res.status})`)

      // Back to the closet, on the tab for what you just added
      router.push(`/closet?category=${category}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Saving failed.')
      setStatus('idle')
    }
  }

  const busy = status !== 'idle'
  const showingCutout = version === 'after' && cutout.state === 'done'

  let afterNote: string | null = null
  if (version === 'after' && cutout.state === 'working') {
    afterNote =
      cutout.downloadPercent !== null && cutout.downloadPercent < 100
        ? `Downloading the background remover… ${cutout.downloadPercent}% (only the first time)`
        : 'Removing background…'
  } else if (cutout.state === 'failed') {
    afterNote = "Couldn't remove the background. You can still save the original photo."
  }

  const toggleClass = (active: boolean) =>
    `flex-1 rounded-md py-1.5 text-sm font-medium ${
      active ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'
    } disabled:opacity-50`

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto mt-8 max-w-md space-y-5 rounded-2xl bg-white p-6 shadow-sm"
    >
      <h2 className="text-lg font-semibold">Add item</h2>

      <label className="block">
        <span className="text-sm font-medium">Photo</span>
        <input
          type="file"
          accept="image/*"
          disabled={busy}
          onChange={(e) => handleFile(e.target.files?.[0])}
          className="mt-1 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-stone-900 file:px-3 file:py-2 file:text-white"
        />
      </label>

      {original && (
        <div className="flex rounded-lg bg-stone-100 p-1" role="group" aria-label="Photo version">
          <button
            type="button"
            onClick={() => setVersion('before')}
            aria-pressed={version === 'before'}
            className={toggleClass(version === 'before')}
          >
            Before
          </button>
          <button
            type="button"
            onClick={() => setVersion('after')}
            disabled={cutout.state === 'failed'}
            aria-pressed={version === 'after'}
            className={toggleClass(version === 'after')}
          >
            After
          </button>
        </div>
      )}

      <div
        className="relative flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-stone-100"
        style={showingCutout ? checkerboard : undefined}
      >
        {status === 'processing' ? (
          <p className="text-sm text-stone-500">Preparing photo…</p>
        ) : chosen ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={chosen.url}
            alt={showingCutout ? 'The item with its background removed' : 'Preview of the item'}
            className={`h-full w-full object-contain ${
              version === 'after' && cutout.state === 'working' ? 'opacity-40' : ''
            }`}
          />
        ) : (
          <p className="text-sm text-stone-400">Your photo will show here</p>
        )}
        {afterNote && version === 'after' && cutout.state === 'working' && (
          <p className="absolute inset-x-4 text-center text-sm font-medium text-stone-700">
            {afterNote}
          </p>
        )}
      </div>
      {cutout.state === 'failed' && <p className="text-sm text-stone-500">{afterNote}</p>}

      <label className="block">
        <span className="text-sm font-medium">Category</span>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as Category | '')}
          required
          className={inputClass}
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
        <span className="text-sm font-medium">
          Name <span className="font-normal text-stone-400">(optional)</span>
        </span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={100}
          placeholder="e.g. White linen shirt"
          className={inputClass}
        />
      </label>

      <div className="grid grid-cols-[2fr_1fr] gap-3">
        <label className="block">
          <span className="text-sm font-medium">
            Brand <span className="font-normal text-stone-400">(optional)</span>
          </span>
          <input
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            maxLength={50}
            placeholder="e.g. Zara"
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium">
            Size <span className="font-normal text-stone-400">(optional)</span>
          </span>
          <input
            value={size}
            onChange={(e) => setSize(e.target.value)}
            maxLength={20}
            placeholder="e.g. M"
            className={inputClass}
          />
        </label>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy || !chosen}
        className="w-full rounded-lg bg-stone-900 py-2 font-medium text-white disabled:opacity-50"
      >
        {status === 'saving'
          ? 'Saving…'
          : version === 'after' && cutout.state === 'working'
            ? 'Save original now'
            : 'Save to closet'}
      </button>
    </form>
  )
}

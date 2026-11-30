// Runs in the browser only. Cuts the background out of a clothing photo
// using @imgly/background-removal (AGPL-3.0, see README).
//
// The library is big, so it's loaded with a dynamic import() the first time
// this runs, not when the page loads. Its AI model (tens of MB) downloads from
// IMG.LY's CDN on the first run; after that the browser has it cached.

import { shrinkImage } from './images'

export async function removePhotoBackground(
  photo: Blob,
  onDownloadProgress?: (percent: number) => void
): Promise<Blob> {
  const { removeBackground } = await import('@imgly/background-removal')

  // The model downloads in several pieces; add them up for one percentage.
  const pieces = new Map<string, { current: number; total: number }>()

  const cutout = await removeBackground(photo, {
    output: { format: 'image/png' }, // PNG keeps the transparent background
    progress: (key, current, total) => {
      if (!onDownloadProgress || !key.startsWith('fetch:')) return
      pieces.set(key, { current, total })
      let done = 0
      let all = 0
      for (const p of pieces.values()) {
        done += p.current
        all += p.total
      }
      if (all > 0) onDownloadProgress(Math.round((done / all) * 100))
    },
  })

  // Same 1200px limit as the original photo, saved as PNG
  return shrinkImage(cutout, 1200, 'image/png')
}

import { slow } from './loader'

/** The whole site is on this device, so it opens and plays with no signal. */
export let saved = false

/** Call this once the game has loaded, so saving it never slows that down. */
export function keepOffline() {
  // The dev server changes files as they are edited, so only the built site is saved.
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then((r) => {
    saved = true
    // The moving previews are most of the site's size and only for show.
    if (!slow()) r.active?.postMessage('clips')
  }).catch(() => {})
  // Otherwise a phone short of space may clear the game and everything Winston has earned.
  void navigator.storage?.persist?.().catch(() => {})
}

/** Keeps the whole site on this device, so it opens and plays with no signal. */
export let saved = false

export function keepOffline() {
  // The dev server changes files as they are edited, so only the built site is saved.
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then(() => { saved = true }).catch(() => {})
    // Otherwise a phone short of space may clear the game and everything Winston has earned.
    void navigator.storage?.persist?.().catch(() => {})
  })
}

const root = document.documentElement
/** The drawing comes from index.html, where it shows before any script has arrived. */
const drawn = document.querySelector('#arriving .loader')!.cloneNode(true) as HTMLElement

/** The one loading picture, used everywhere. `measured` follows the 3D download. Otherwise he stretches back and forth. */
export function loader(text: string, measured = false) {
  const el = drawn.cloneNode(true) as HTMLElement
  el.classList.toggle('measured', measured)
  el.querySelector('p')!.textContent = text
  return el
}

/** What went wrong, and a button to have another go. */
export function trouble(text: string, again: () => void) {
  const el = document.createElement('div'), p = document.createElement('p'), b = document.createElement('button')
  el.className = 'trouble'
  el.role = 'alert'
  p.textContent = text
  b.textContent = 'Try again'
  b.onclick = again
  el.append(p, b)
  return el
}

/** `reload` means trying again needs a fresh page: the site was updated, or the browser remembers the failure. */
export class LoadError extends Error {
  constructor(message: string, readonly reload = false) { super(message) }
}

/** The files of the 3D engine and games, with their sizes. The build fills this in, and it is empty on the dev server. */
const files: [url: string, bytes: number][] = JSON.parse(document.getElementById('files')!.textContent!)
export const measurable = files.length > 0
const total = files.reduce((sum, [, bytes]) => sum + bytes, 0)
/** Give up on a request after this long with nothing arriving, in ms. */
const STALL = 20_000
const WAITS = [1000, 2000, 4000, 8000]

async function get(url: string, got: (bytes: number) => void) {
  const stop = new AbortController()
  let timer = 0, bytes = 0
  const alive = () => { clearTimeout(timer); timer = window.setTimeout(() => stop.abort(), STALL) }
  try {
    alive()
    const res = await fetch(url, { signal: stop.signal })
    if (res.status === 404) throw new LoadError(`${url} is gone`, true)
    if (!res.ok || !res.body) throw new LoadError(`${url} ${res.status}`)
    const reader = res.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return
      alive()
      got((bytes += value.length))
    }
  } finally {
    clearTimeout(timer)
  }
}

/** Waits, but not once the signal is back. */
const pause = (ms: number) => new Promise<void>((done) => {
  const go = () => { clearTimeout(timer); removeEventListener('online', go); done() }
  const timer = setTimeout(go, ms)
  addEventListener('online', go)
})

/**
 * Brings the engine's files into the browser's cache, so importing them is instant.
 * A failed import() can't be repeated in some browsers, and never says how far it has got.
 */
export async function download() {
  const had = new Map<string, number>()
  let most = 0
  await Promise.all(files.map(async ([url]) => {
    for (let n = 0; ; n++) {
      try {
        return await get(url, (bytes) => {
          had.set(url, bytes)
          // A second try starts its file again, but he never shrinks.
          most = Math.max(most, [...had.values()].reduce((a, b) => a + b, 0) / total)
          root.style.setProperty('--done', most.toFixed(3))
        })
      } catch (e) {
        if (e instanceof LoadError && e.reload) throw e
        if (n === WAITS.length) throw new LoadError(`${url} didn’t arrive`)
        await pause(WAITS[n])
      }
    }
  }))
}

/** The person has asked to save data, or the phone says its signal is poor. Safari never says. */
export function slow() {
  const c = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  return !!c?.saveData || /2g|3g/.test(c?.effectiveType ?? '')
}

import { sfx } from './audio'
import { ITEMS, save } from './save'

const line = (tag: 'p' | 'strong' | 'button', text: string) => Object.assign(document.createElement(tag), { textContent: text })

/** The end of a game: counts up the treats just earned, and shows how near the next outfit is. Call it after they are saved. */
export function reward(el: HTMLElement, earned: number, calm: boolean) {
  el.hidden = !earned
  if (!earned) return
  const plus = (n: number) => `+${n.toLocaleString()} treats`
  const amount = line('strong', plus(calm ? earned : 0)), before = Math.max(0, save.treats - earned)
  const wanted = ITEMS.filter((i) => !save.owned.includes(i.id)).sort((a, b) => a.price - b.price)
  // The best thing they can buy now, or the next one to save for.
  const buy = wanted.filter((i) => i.price <= save.treats).at(-1), next = buy ?? wanted[0]
  el.replaceChildren(amount)
  let fill: HTMLElement | undefined
  if (next) {
    const bar = document.createElement('div')
    bar.className = 'bar-track'
    bar.append((fill = document.createElement('i')))
    el.append(bar)
  }
  const width = (treats: number) => { if (fill && next) fill.style.width = `${Math.min(100, (treats / next.price) * 100)}%` }
  if (buy) {
    const go = line('button', `Buy the ${buy.name}`) as HTMLButtonElement
    go.type = 'button'
    go.className = 'link'
    go.onclick = () => dispatchEvent(new Event('wardrobe'))
    el.append(go)
  } else if (next) el.append(line('p', `${(next.price - save.treats).toLocaleString()} more for the ${next.name}`))
  else el.append(line('p', 'He owns every outfit!'))

  width(calm ? save.treats : before)
  if (calm) return
  const from = performance.now(), long = Math.min(1500, 500 + earned)
  let ticks = 0
  const step = (now: number) => {
    // The dialog may have closed, or shown another game's treats.
    if (!amount.isConnected || !el.closest('dialog')?.open) return
    const k = Math.min(1, Math.max(0, (now - from) / long)), eased = 1 - (1 - k) ** 3
    amount.textContent = plus(Math.round(earned * eased))
    width(before + earned * eased)
    if (k * 8 >= ticks) { ticks++; sfx.treat() }
    if (k < 1) requestAnimationFrame(step)
    else { el.classList.remove('done'); void el.offsetWidth; el.classList.add('done'); if (buy) sfx.zoom() }
  }
  requestAnimationFrame(step)
}

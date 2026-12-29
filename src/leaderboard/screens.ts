import { save } from '../save'
import { become, catchUp, keep, nameless, outdated, readBoards, Refused, rename, send, waiting, type Boards, type Entry, type Row } from './client'
import { listing, LISTINGS } from './games'
import { loader } from '../loader'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

function make<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]) {
  const el = document.createElement(tag)
  Object.assign(el, props)
  el.append(...children)
  return el
}

const WHY: Record<string, string> = {
  offline: 'Couldn’t reach the leaderboard.',
  later: 'No connection. This score is saved here, and will be sent when you’re back online.',
  'slow-down': 'Too many tries. Wait a minute, then try again.',
  name: 'Try a different name: 2 to 16 letters or numbers, and nothing rude.',
  updated: 'The game has been updated. Reload to get your runs ranked.',
  expired: 'This run took too long to be ranked.',
}
const why = (e: unknown) => WHY[(e as Refused).code] ?? 'This run couldn’t be ranked.'
const reload = () => make('button', { type: 'button', className: 'link', textContent: 'Reload', onclick: () => location.reload() })

/** Asks for a name and an optional email. `done` may refuse the name by throwing. */
function whoForm(button: string, done: (name: string, email: string) => Promise<void>) {
  const name = make('input', { name: 'dog', value: save.name, required: true, minLength: 2, maxLength: 16, autocomplete: 'off', placeholder: 'Dog’s name', ariaLabel: 'Dog’s name' })
  const email = make('input', { name: 'email', type: 'email', autocomplete: 'email', placeholder: 'Email (optional)', ariaLabel: 'Email, optional' })
  const go = make('button', { className: 'primary', textContent: button })
  const hint = make('p', { className: 'hint', textContent: 'Use the same email to keep your score on any device.' })
  const form = make('form', { className: 'who' }, name, go, email, hint)
  const complain = (text: string) => { hint.textContent = text; hint.classList.add('bad'); hint.role = 'alert' }
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (go.disabled) return
    go.disabled = true
    go.textContent = 'Saving…'
    try { await done(name.value, email.value) } catch (e) { complain(why(e)) }
    go.disabled = false
    go.textContent = button
  }
  return { form, complain }
}

let turn = 0
/**
 * Fills part of a game over screen with the player's rank, asking who they are
 * the first time. Any ranked game can use it. Leave out `entry` for a run that
 * started without a seed.
 */
export function showRank(el: HTMLElement, game: string, entry?: Entry) {
  const mine = ++turn
  // Another run may have finished while this one was being sent.
  const fill = (...children: (Node | string)[]) => { if (mine === turn) el.replaceChildren(...children) }
  const say = (text: string, ...more: Node[]) => fill(make('p', {}, text, ' ', ...more))

  async function submit() {
    fill(loader('Checking your score…'))
    try {
      const { today } = await send(game)
      fill(make('p', { className: 'rank', textContent: `You’re #${today} today` }),
        make('button', { type: 'button', className: 'link', textContent: 'See the leaderboard', onclick: () => void openBoards(game) }))
    } catch (e) {
      const { code } = e as Refused
      if (code === 'name') ask().complain(why(e))
      else if (code === 'updated') say(why(e), reload())
      else if (code === 'offline' || code === 'slow-down') say(code === 'offline' ? WHY.later : why(e), make('button', { type: 'button', className: 'link', textContent: 'Try again', onclick: () => void submit() }))
      else say(why(e))
    }
  }
  function ask() {
    const who = whoForm('Save', async (name, email) => {
      // With no connection the score still waits here under this name.
      try { await (email ? rename : become)(name, email) } catch (e) {
        if (!['offline', 'slow-down'].includes((e as Refused).code)) throw e
        await become(name, email)
      }
      greet()
      await submit()
      // Runs of other games may have been waiting for a name too.
      void catchUp()
    })
    fill(who.form)
    return who
  }

  keep(entry)
  if (!waiting(game)) say(outdated ? WHY.updated : 'Not ranked: the leaderboard couldn’t be reached.', ...(outdated ? [reload()] : []))
  else if (save.name && save.player) void submit()
  else ask()
}

/** For a run that was left before it ended, so there is no game over screen. */
export function leaveRun(entry?: Entry) {
  keep(entry)
  greet()
  void catchUp()
}

// The boards

const board = $<HTMLDialogElement>('board')
let game = LISTINGS[0].game.id, period: keyof Boards = 'today', boards: Boards | undefined, asked = 0

function row(r: Row) {
  const tr = make('tr', { className: r.you ? 'you' : '' },
    make('td', { textContent: String(r.rank) }), make('td', {}, r.name, ...(r.you ? [make('span', { textContent: ' (you)' })] : [])),
    make('td', { textContent: listing(game)!.detail(r.detail) }), make('td', { textContent: r.score.toLocaleString() }))
  if (r.you) tr.ariaCurrent = 'true'
  return tr
}

function draw() {
  $('board-today').ariaPressed = String(period === 'today')
  $('board-all').ariaPressed = String(period === 'all')
  $('board-who').textContent = save.name ? 'Change name' : 'Add your name'
  // Hidden, not removed, so nothing jumps.
  $('board-reset').style.visibility = period === 'today' ? '' : 'hidden'
  picker.value = game
  if (!boards) return
  const rows = boards[period]
  $('board-list').replaceChildren(rows.length
    ? make('table', {}, make('tbody', {}, ...rows.map(row)))
    : make('p', { textContent: period === 'today' ? 'No runs yet today. Be the first.' : 'No runs yet. Be the first.' }))
}

async function load() {
  const mine = ++asked, list = $('board-list')
  boards = undefined
  draw()
  list.replaceChildren(loader('Fetching the scores…'))
  try {
    // A run that has only just ended should be on it.
    let late = false
    const sending = catchUp()
    await Promise.race([sending, new Promise((done) => setTimeout(done, 2000))])
    void sending.then((saved) => { if (saved && late && mine === asked && board.open) void load() })
    late = true
    if (mine !== asked) return
    const got = await readBoards(game)
    if (mine !== asked) return
    boards = got
    draw()
  } catch (e) {
    if (mine === asked) list.replaceChildren(make('p', {}, why(e), ' ', make('button', { type: 'button', className: 'link', textContent: 'Try again', onclick: () => void load() })))
  }
}

export function openBoards(which = game) {
  game = which
  board.showModal()
  return load()
}

const picker = make('select', { ariaLabel: 'Game', onchange: () => { game = picker.value; void load() } },
  ...LISTINGS.map((l) => make('option', { value: l.game.id, textContent: l.name })))
$('board-games').replaceChildren(picker)
$('board-today').onclick = () => { period = 'today'; draw() }
$('board-all').onclick = () => { period = 'all'; draw() }
$('board-close').onclick = () => board.close()
/** The main screen says who is playing on this device. */
function greet() { $('start-who').textContent = save.name ? `Playing as ${save.name}` : nameless() ? 'Add your name to save your score' : 'Add your name' }
greet()

$('start-who').onclick = $('board-who').onclick = () => {
  const dialog = $<HTMLDialogElement>('player')
  $('player-form').replaceChildren(whoForm('Save', async (name, email) => {
    await rename(name, email)
    greet()
    dialog.close()
    if (board.open) void load()
    // Runs from before they had a name can go now.
    void catchUp().then((saved) => { if (saved && board.open) void load() })
  }).form)
  dialog.showModal()
}
$('player-close').onclick = () => $<HTMLDialogElement>('player').close()

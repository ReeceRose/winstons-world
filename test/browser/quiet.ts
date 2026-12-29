import type { BrowserContext } from 'playwright'

/** Unplugs the speakers, so tests make no noise. Playwright mutes Chromium itself, but not WebKit. The game's sound code still runs. */
export const quiet = (context: BrowserContext) => context.addInitScript(() => {
  const connect = AudioNode.prototype.connect as (...a: unknown[]) => unknown
  AudioNode.prototype.connect = function (this: AudioNode, to: unknown, ...rest: unknown[]) {
    return to instanceof AudioDestinationNode ? to : connect.call(this, to, ...rest)
  } as typeof AudioNode.prototype.connect
})

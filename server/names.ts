import { englishDataset, englishRecommendedTransformers, RegExpMatcher } from 'obscenity'

const rude = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers })
const MARKS = "[ .'’-]"

/** The name tidied up for the board, or undefined if it can't be used. */
export function cleanName(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || raw.length > 100) return
  const name = raw.normalize('NFKC').trim().replace(/\s+/g, ' ')
  const length = [...name].length
  if (length < 2 || length > 16) return
  // Letters and numbers from any language, with a few marks between them.
  if (!new RegExp(`^[\\p{L}\\p{N}](?:[\\p{L}\\p{M}\\p{N}]|${MARKS})*$`, 'u').test(name)) return
  // Also look at it with accents dropped, and with letters that were s p a c e d out joined up.
  const plain = name.normalize('NFD').replace(/\p{M}/gu, '')
  const joined = plain.replace(new RegExp(`(?<=(?:^|${MARKS})[\\p{L}\\p{N}])${MARKS}+(?=[\\p{L}\\p{N}](?:${MARKS}|$))`, 'gu'), '')
  const unmarked = plain.replace(/[.'’-]/g, '')
  if ([name, plain, joined, unmarked].some((n) => rude.hasMatch(n))) return
  return name
}

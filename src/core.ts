export type Side = 0 | 1
export type Pair = [number, number]
export type Result = -1 | Side | 2 | 3 // live, side 0 or 1, regulation tie, unresolved
export interface Common {
  ids: Pair
  score: Pair
  turn: Side
  result: Result
}
export type Random = () => number
export const other = (side: Side): Side => (side === 0 ? 1 : 0)
export const winner = ([a, b]: Pair) => (a > b ? 0 : a < b ? 1 : 2)
export const bound = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(x, hi))
export const integer = (x: number, lo: number, hi: number) => Number.isInteger(x) && x >= lo && x <= hi
export function random(seed: number, index = 0): Random {
  let x = (seed + Math.imul(index, 0x9e3779b9)) | 0
  return () => {
    x = (x + 0x6d2b79f5) | 0
    let y = Math.imul(x ^ (x >>> 15), x | 1)
    y ^= y + Math.imul(y ^ (y >>> 7), y | 61)
    return ((y ^ (y >>> 14)) >>> 0) / 4294967296
  }
}
export function common(pair: number): Common {
  return { ids: [pair * 2, pair * 2 + 1], score: [0, 0], turn: 0, result: -1 }
}

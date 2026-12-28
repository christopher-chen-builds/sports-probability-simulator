import { baseball as teams } from './data.ts'
import { common, other, winner, integer, type Common, type Side, type Random } from './core.ts'
export interface Baseball extends Common {
  sport: 'baseball'
  inning: number
  home: Side
  outs: number
  bases: number // first, second, third as low-to-high bits
  aggressive: boolean
}
export function diamond(pair: number, scene: number): Baseball {
  return {
    ...common(pair),
    sport: 'baseball',
    inning: [1, 9, 7, 7][scene],
    home: 1,
    score: scene ? [3, 3] : [0, 0],
    outs: scene === 2 ? 2 : 0,
    bases: scene === 0 ? 0 : scene === 1 ? 2 : 7,
    aggressive: true,
  }
}
export function legalBaseball(s: Baseball) {
  return (
    integer(s.home, 0, 1) &&
    integer(s.inning, 1, 18) &&
    integer(s.bases, 0, 7) &&
    integer(s.outs, 0, 2) &&
    typeof s.aggressive === 'boolean' &&
    !(s.inning >= 9 && s.turn === s.home && winner(s.score) === s.home) &&
    !(s.inning > 9 && s.turn !== s.home && winner(s.score) === s.home)
  )
}
export type Hit = 'Out' | 'Walk' | 'Single' | 'Double' | 'Triple' | 'Home run'
export function contact(id: number, r: Random): Hit {
  const t = teams[id],
    x = r() * (t.ab + t.bb)
  if (x < t.bb) return 'Walk'
  if (x >= t.bb + t.hits) return 'Out'
  const y = x - t.bb
  return y < t.hr
    ? 'Home run'
    : y < t.hr + t.triples
      ? 'Triple'
      : y < t.hr + t.triples + t.doubles
        ? 'Double'
        : 'Single'
}
export function advance(s: Baseball, hit: Hit, r: Random) {
  const p = s.turn,
    b = s.bases,
    bottom = p === s.home
  let runs = 0
  if (hit === 'Out') {
    // Separate strikeouts within the existing out bucket. Only balls in play
    // can move runners, and a third out never earns advancement.
    const t = teams[s.ids[p]]
    if (++s.outs < 3 && b && r() < (1 - t.so / (t.ab - t.hits)) * 0.25) {
      if (b & 4) runs++
      s.bases = (b << 1) & 7
    }
  } else if (hit === 'Walk') {
    if (b === 7) runs++
    s.bases = (b | (b + 1)) & 7
  } else {
    const step = hit === 'Home run' ? 4 : hit === 'Triple' ? 3 : hit === 'Double' ? 2 : 1
    let occupied = 0
    // Lead runner moves first. Only attempt an extra base to reach home.
    for (let i = 3; i >= 1; i--)
      if (b & (1 << (i - 1))) {
        const to = i + step
        if (to >= 4) runs++
        else if (to === 3 && s.aggressive && r() < 0.72) {
          if (r() < 0.88) runs++
          else {
            s.outs++
            if (s.outs === 3) break
          }
        } else occupied |= 1 << (to - 1)
        if (bottom && s.inning >= 9 && s.score[p] + runs > s.score[other(p)] && step < 4) break
      }
    if (step === 4) runs++
    else occupied |= 1 << (step - 1)
    s.bases = occupied
  }
  s.score[p] += runs
  if (bottom && s.inning >= 9 && winner(s.score) === p) {
    s.result = p
    return
  }
  if (s.outs === 3) {
    s.bases = 0
    s.outs = 0
    if (s.inning >= 9 && (winner(s.score) === s.home || (bottom && winner(s.score) !== 2)))
      s.result = winner(s.score)
    else if (bottom && s.inning === 18) s.result = 3
    else {
      s.turn = other(p)
      if (bottom) s.inning++
      if (s.inning >= 10) s.bases = 2
    }
  }
}
export function appearance(s: Baseball, r: Random) {
  const p = s.turn,
    before = s.score[p],
    bases = s.bases,
    outs = s.outs
  const hit = contact(s.ids[p], r)
  advance(s, hit, r)
  const runs = s.score[p] - before
  const outcome = hit === 'Out' && outs < 2 && bases !== s.bases ? 'Advancing out' : hit
  return outcome + (runs ? ' · +' + runs : '')
}

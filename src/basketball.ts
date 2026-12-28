import { basketball as teams } from './data.ts'
import { common, other, winner, integer, type Common, type Random, type Side } from './core.ts'
export interface Basketball extends Common {
  sport: 'basketball'
  opener: Side
  period: number
  time: number
  pace: number
  share: number
  accuracy: number
  play: 'two' | 'three' | 'mix'
}
export const hoops = teams.map((t) => {
  // One team possession ends in a turnover, a non-rebounded shot or a foul trip.
  // Match that budget before assigning non-possession-ending free throws.
  const trips = t.poss - t.fga + t.orb - t.tov,
    plays = t.fga + t.tov + trips
  return {
    two: (t.fg - t.three) / (t.fga - t.threeA),
    three: t.three / t.threeA,
    share: t.threeA / t.fga,
    turnover: t.tov / plays,
    foul: trips / plays,
    ft: t.ft / t.fta,
    bonus: (t.fta - 2 * trips) / t.fg,
    rebound: t.orb / (t.fga - t.fg),
  }
})
export const paceOf = ([a, b]: number[]) => (teams[a].poss + teams[b].poss) / 2
export function arena(pair: number, scene: number): Basketball {
  const c = common(pair),
    h = hoops[c.ids[0]]
  return {
    ...c,
    sport: 'basketball',
    opener: 0,
    period: scene ? 4 : 1,
    time: [720, 5, 180][scene],
    score: scene === 1 ? [106, 108] : scene === 2 ? [98, 104] : [0, 0],
    pace: paceOf(c.ids),
    share: h.share,
    accuracy: h.three,
    play: scene === 1 ? 'three' : 'mix',
  }
}
export function legalBasket(s: Basketball) {
  return (
    integer(s.opener, 0, 1) &&
    integer(s.period, 1, 12) &&
    integer(s.time, 1, s.period > 4 ? 300 : 720) &&
    Number.isFinite(s.pace) &&
    s.pace >= 70 &&
    s.pace <= 130 &&
    [s.share, s.accuracy].every((x) => Number.isFinite(x) && x >= 0 && x <= 1) &&
    ['two', 'three', 'mix'].includes(s.play)
  )
}
export function possession(s: Basketball, r: Random) {
  const p = s.turn,
    h = hoops[s.ids[p]],
    before = s.score[p]
  // Four truncated end-of-quarter possessions add roughly two full plays
  // across both teams. Subtract one per side from the clock target.
  // Rebounds stay inside the same possession.
  const seconds = Math.min(s.time, Math.round((1440 / (s.pace - 1)) * (0.55 + 0.9 * r())))
  let text = 'Turnover'
  for (let k = 0; k < 30; k++) {
    const event = r()
    if (event < h.turnover) {
      text = 'Turnover'
      break
    }
    if (event < h.turnover + h.foul) {
      s.score[p] += Number(r() < h.ft) + Number(r() < h.ft)
      text = 'Free throws'
      break
    }
    const three = s.play === 'mix' || k > 0 ? r() < (p ? h.share : s.share) : s.play === 'three'
    const made = r() < (three ? (p ? h.three : s.accuracy) : h.two)
    text = (k ? 'Second chance · ' : '') + (made ? 'Made ' : 'Missed ') + (three ? 'three' : 'two')
    if (made) {
      s.score[p] += three ? 3 : 2
      if (r() < h.bonus) {
        const bonus = r() < h.ft
        s.score[p] += Number(bonus)
        text += bonus ? ' + free throw' : ' + missed free throw'
      }
      break
    }
    if (r() >= h.rebound || seconds <= 2 * (k + 1)) break
    if (k === 29) s.result = 3
  }
  s.play = 'mix'
  s.time -= seconds
  s.turn = other(p)
  if (s.time === 0 && s.result === -1) {
    if (s.period >= 4 && winner(s.score) !== 2) s.result = winner(s.score)
    else if (s.period >= 12) s.result = 3
    else {
      s.time = ++s.period > 4 ? 300 : 720
      s.turn = s.period > 4 ? (r() < 0.5 ? 0 : 1) : s.period === 4 ? s.opener : other(s.opener)
    }
  }
  return text + ' · +' + (s.score[p] - before)
}

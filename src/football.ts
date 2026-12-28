import { football as teams } from './data.ts'
import { common, other, bound, winner, integer, type Common, type Random, type Side } from './core.ts'
export interface Football extends Common {
  sport: 'football'
  period: number
  time: number
  yard: number // from own end zone
  distance: number
  fourth: boolean
  play: 'go' | 'kick' | 'punt'
  slope: number
  receives: Side
}
export function field(pair: number, scene: number): Football {
  return {
    ...common(pair),
    sport: 'football',
    period: [1, 4, 2][scene],
    time: [900, 132, 48][scene],
    score: scene === 1 ? [20, 22] : scene === 2 ? [7, 10] : [0, 0],
    yard: [30, 67, 54][scene],
    distance: scene === 2 ? 4 : 2,
    fourth: !!scene,
    play: 'go',
    slope: 1,
    receives: 1,
  }
}
export function legalFootball(s: Football) {
  return (
    integer(s.time, 1, 900) &&
    integer(s.period, 1, 4) &&
    integer(s.yard, 1, 99) &&
    integer(s.distance, 1, Math.min(30, 100 - s.yard)) &&
    Number.isFinite(s.slope) &&
    s.slope >= 0 &&
    s.slope <= 2 &&
    ['go', 'kick', 'punt'].includes(s.play) &&
    typeof s.fourth === 'boolean' &&
    integer(s.receives, 0, 1)
  )
}
export function chances(s: Football) {
  const a = teams[s.ids[s.turn]],
    b = teams[s.ids[other(s.turn)]],
    kick = 117 - s.yard
  return {
    go: bound(a.fourth / a.fourthA - 0.045 * s.slope * (s.distance - 2), 0.02, 0.98),
    kick:
      kick > 70
        ? 0
        : bound(
            a.fg / a.fga - s.slope * (0.012 * (kick - 40) + 0.022 * Math.max(0, kick - 52)),
            0.01,
            0.99,
          ),
    td: (a.rush + a.pass + b.oppRush + b.oppPass) / (2 * 17 * 10.5),
    fg: (a.fg + b.oppFG) / (2 * 17 * 10.5),
  }
}
export function drive(s: Football, r: Random) {
  const p = s.turn,
    odds = chances(s)
  let run = 0,
    next = 30,
    retain = false,
    text = ''
  if (s.fourth) {
    s.fourth = false
    if (s.play === 'punt') {
      run = 9
      const landing = s.yard + 35 + Math.floor(r() * 16)
      next = landing >= 100 ? 20 : 100 - landing
      text = 'Punt'
    } else if (s.play === 'kick') {
      run = 5
      if (r() < odds.kick) {
        s.score[p] += 3
        text = 'Field goal'
      } else {
        next = bound(107 - s.yard, 20, 99)
        text = 'Missed kick'
      }
    } else {
      run = 6
      if (r() < odds.go) {
        next = s.yard + s.distance + Math.floor(r() * 6)
        if (next >= 100) {
          next = 30
          s.score[p] += 7
          text = 'Touchdown'
        } else {
          retain = true
          text = 'Converted'
        }
      } else {
        next = 100 - s.yard
        text = 'Turnover on downs'
      }
    }
  } else {
    const remaining = s.time + (s.period % 2 ? 900 : 0)
    run = 95 + Math.floor(r() * 154)
    const scale =
      bound(1 + (s.yard - 30) * 0.016, 0.45, 2.05) *
      bound(remaining / Math.max(10, (100 - s.yard) * 1.1), 0, 1)
    const x = r(),
      td = odds.td * scale
    if (x < td) {
      s.score[p] += 7
      text = 'Touchdown'
    } else if (x < Math.min(0.95, td + odds.fg * scale)) {
      s.score[p] += 3
      text = 'Field goal'
    } else {
      next = bound(30 + Math.floor(31 * r()) - 15 - Math.round((s.yard - 30) * 0.35), 1, 80)
      text = 'Empty drive'
    }
  }
  s.yard = next
  s.distance = Math.min(2, 100 - next)
  if (!retain) s.turn = other(p)
  s.time -= run
  if (s.time <= 0) {
    if (s.period % 2) {
      s.time += 900
      s.period++
    } else if (s.period === 2) {
      s.period = 3
      s.time = 900
      s.turn = s.receives
      s.yard = 30
      s.distance = 2
    } else {
      s.time = 0
      s.result = winner(s.score)
    }
  }
  return text
}

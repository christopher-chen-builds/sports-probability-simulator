import { arena, legalBasket, possession, hoops, paceOf, type Basketball } from './basketball.ts'
import { court, legalTennis, tennisPoint, type Tennis } from './tennis.ts'
import { diamond, legalBaseball, appearance, type Baseball } from './baseball.ts'
import { field, legalFootball, drive, type Football } from './football.ts'
import { integer, random, type Random, type Pair, other } from './core.ts'
import { tennis, basketball, football, baseball } from './data.ts'
export type State = Basketball | Tennis | Football | Baseball
export type Sport = State['sport']
export const rosters = { basketball, tennis, football, baseball }
export const start = { basketball: arena, tennis: court, football: field, baseball: diamond }
export function valid(s: State) {
  if (
    !s ||
    !Array.isArray(s.ids) ||
    s.ids.length !== 2 ||
    s.ids[0] === s.ids[1] ||
    !s.ids.every((x) => integer(x, 0, 3)) ||
    !Array.isArray(s.score) ||
    s.score.length !== 2 ||
    !s.score.every((x) => integer(x, 0, 999)) ||
    !integer(s.turn, 0, 1) ||
    s.result !== -1
  )
    return false
  switch (s.sport) {
    case 'basketball':
      return legalBasket(s)
    case 'football':
      return legalFootball(s)
    case 'tennis':
      return (
        Array.isArray(s.points) &&
        Array.isArray(s.games) &&
        s.points.length === 2 &&
        s.games.length === 2 &&
        legalTennis(s)
      )
    case 'baseball':
      return legalBaseball(s)
    default:
      return false
  }
}
export function observed(s: State) {
  if (s.sport === 'basketball') {
    const h = hoops[s.ids[0]]
    s.share = h.share
    s.accuracy = h.three
    s.pace = paceOf(s.ids)
  }
  if (s.sport === 'tennis') {
    const t = tennis[s.ids[0]]
    s.second = t.second / t.secondA
  }
  if (s.sport === 'football') s.slope = 1
  if (s.sport === 'baseball') s.aggressive = false
}
export function swap(s: State) {
  s.ids.reverse()
  s.score.reverse()
  s.turn = other(s.turn)
  if (s.sport === 'tennis') {
    s.games.reverse()
    s.points.reverse()
    observed(s)
  }
  if (s.sport === 'baseball') s.home = other(s.home)
  if (s.sport === 'football') s.receives = other(s.receives)
  if (s.sport === 'basketball') {
    s.opener = other(s.opener)
    observed(s)
  }
}
export function step(s: State, r: Random) {
  if (s.result !== -1) return 'Final'
  switch (s.sport) {
    case 'basketball':
      return possession(s, r)
    case 'tennis':
      return tennis[s.ids[tennisPoint(s, r)]].name.split(' ')[1] + ' wins point'
    case 'football':
      return drive(s, r)
    case 'baseball':
      return appearance(s, r)
  }
}
export const LIMIT = 3000
export function finish(s: State, r: Random) {
  let i = 0
  while (s.result === -1 && i++ < LIMIT) step(s, r)
  if (s.result === -1) s.result = 3
  return s
}
export function copy<T extends State>(s: T): T {
  const c = { ...s, ids: [...s.ids] as Pair, score: [...s.score] as Pair }
  if (c.sport === 'tennis') {
    c.games = [...c.games]
    c.points = [...c.points]
  }
  return c
}
export function options(s: State): [string, State][] {
  const base = copy(s)
  observed(base)
  if (s.sport === 'football' && s.fourth)
    return (['go', 'kick', 'punt'] as const).map((play, i) => [
      ['Go for it', 'Kick', 'Punt'][i],
      { ...s, play },
    ])
  if (s.sport === 'basketball' && base.sport === 'basketball') {
    const edited = base.accuracy !== s.accuracy || base.share !== s.share || base.pace !== s.pace
    const alt: Basketball = { ...s, play: s.play === 'three' ? 'two' : 'three' }
    const list: [string, State][] = [
      [
        s.play === 'mix'
          ? edited
            ? 'Edited mix'
            : 'Season mix'
          : s.play === 'three'
            ? 'Shoot 3'
            : 'Shoot 2',
        s,
      ],
    ]
    if (edited) list.push(['Observed', base])
    if (s.play !== 'mix' || !edited) list.push([alt.play === 'two' ? 'Shoot 2' : 'Shoot 3', alt])
    return list
  }
  if (s.sport === 'baseball') {
    const list: [string, State][] = [
      ['Aggressive', { ...s, aggressive: true }],
      ['Conservative', { ...s, aggressive: false }],
    ]
    if (s.bases === 7)
      list.push([s.outs === 2 ? 'No outs' : 'Two outs', { ...s, outs: s.outs === 2 ? 0 : 2 }])
    return list
  }
  if (s.sport === 'tennis')
    return [
      ['Scenario', s],
      ['Observed', base],
    ]
  return [['Open play', s]]
}
export function selection(s: State) {
  return s.sport === 'football' && s.fourth
    ? ['go', 'kick', 'punt'].indexOf(s.play)
    : s.sport === 'baseball'
      ? Number(!s.aggressive)
      : 0
}
export interface Stats {
  counts: number[]
  margin: Record<number, number>
  runs: number
  sum: number[]
  n: number
}
export const empty = (): Stats => ({ counts: [0, 0, 0, 0], margin: {}, runs: 0, sum: [0, 0], n: 0 })
export function sample(s: State, seed: number, i: number, stats: Stats) {
  const final = finish(copy(s), random(seed, i))
  stats.counts[final.result]++
  stats.n++
  if (final.result !== 3) {
    const m = final.score[0] - final.score[1]
    stats.margin[m] = (stats.margin[m] || 0) + 1
    for (let j = 0; j < 2; j++) stats.sum[j] += final.score[j]
    stats.runs += final.score[s.turn] - s.score[s.turn]
  }
}

import { tennis } from './data.ts'
import { common, other, integer, type Common, type Pair, type Random, type Side } from './core.ts'
export interface Tennis extends Common {
  sport: 'tennis'
  games: Pair
  points: Pair
  second: number // exact probability for side 0
}
export function serve(id: number, second = tennis[id].second / tennis[id].secondA) {
  const t = tennis[id]
  return (t.first + t.secondA * second) / (t.firstIn + t.secondA)
}
export const target = (s: Tennis) => (s.ids[0] < 2 ? 3 : 2)
export const breaker = (s: Tennis) => s.games[0] === 6 && s.games[1] === 6
export const deciding = (s: Tennis) => s.score.every((n) => n === target(s) - 1)
export function court(pair: number, scene: number): Tennis {
  const t = tennis[pair * 2]
  const s: Tennis = {
    ...common(pair),
    sport: 'tennis',
    games: [0, 0],
    points: [0, 0],
    second: Math.min(1, t.second / t.secondA + (scene ? 0.1 : 0)),
  }
  if (scene) {
    s.score.fill(target(s) - 1)
    s.games = scene === 1 ? [4, 5] : [6, 6]
    s.points = scene === 1 ? [2, 3] : [8, 8]
  }
  return s
}
export function legalTennis(s: Tennis) {
  const [a, b] = s.points,
    hi = Math.max(a, b),
    lo = Math.min(a, b)
  return (
    Math.floor(s.ids[0] / 2) === Math.floor(s.ids[1] / 2) &&
    s.score.every((x) => integer(x, 0, target(s) - 1)) &&
    s.games.every((x) => integer(x, 0, 6)) &&
    !(Math.max(...s.games) === 6 && Math.min(...s.games) < 5) &&
    s.points.every((x) => integer(x, 0, 499)) &&
    a + b < 500 &&
    (breaker(s) ? hi < (deciding(s) ? 10 : 7) || hi - lo <= 1 : hi <= 3 || (hi === 4 && lo === 3)) &&
    Number.isFinite(s.second) &&
    s.second >= 0 &&
    s.second <= 1
  )
}
export function tennisPoint(s: Tennis, r: Random) {
  const server = s.turn,
    id = s.ids[server]
  const p: Side = r() < serve(id, server === 0 ? s.second : undefined) ? server : other(server)
  const q = other(p),
    tb = breaker(s),
    needed = tb ? (deciding(s) ? 10 : 7) : 4
  const n = ++s.points[p],
    m = s.points[q]
  if (tb && (n + m) % 2 === 1) s.turn = other(server)
  if (n < needed || n - m < 2) {
    if (!tb && n === m && n >= 4) s.points = [3, 3]
    if (tb && n + m >= 500) s.result = 3
    return p
  }
  // After a breaker, the receiver of its first point opens the next set.
  if (!tb || Math.ceil((n + m) / 2) % 2 === 0) s.turn = other(s.turn)
  s.points = [0, 0]
  if (++s.games[p] >= 6 && (tb || s.games[p] - s.games[q] >= 2)) {
    if (++s.score[p] === target(s)) s.result = p
    else s.games = [0, 0]
  }
  return p
}

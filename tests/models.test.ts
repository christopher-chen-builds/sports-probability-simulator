import { test } from 'node:test'
import assert from 'node:assert/strict'
import { random } from '../src/core.ts'
import {
  start,
  finish,
  step,
  empty,
  sample,
  valid,
  copy,
  swap,
  observed,
  type State,
} from '../src/engine.ts'
import { tennisPoint, court, serve } from '../src/tennis.ts'
import { arena, hoops, possession } from '../src/basketball.ts'
import { drive, field, chances } from '../src/football.ts'
import { advance, diamond } from '../src/baseball.ts'
const seq =
  (...v: number[]) =>
  () =>
    v.shift() ?? 0.5
function batch(s: State, n = 1000) {
  const out = empty()
  for (let i = 0; i < n; i++) sample(s, 2024, i, out)
  return out
}
for (const init of Object.values(start))
  for (const pair of [0, 1]) {
    const s = init(pair, 0)
    test(s.sport + ' start ' + pair + ' • validity, swap, mass, replay and absorbing final', () => {
      assert(valid(s))
      const t = copy(s)
      t.ids = [...s.ids]
      swap(t)
      assert.equal(t.turn, 1)
      swap(t)
      observed(s)
      if (t.sport === 'baseball') observed(t)
      assert.deepEqual(t, s)
      const a = batch(s)
      assert.equal(
        a.counts.reduce((x, y) => x + y),
        1000,
      )
      assert.deepEqual(batch(s), a)
      assert(a.counts[3] < 5)
      const game = finish(copy(s), random(1)),
        snapshot = structuredClone(game)
      assert.notEqual(game.result, -1)
      step(game, random(23))
      assert.deepEqual(game, snapshot)
      assert(!valid({ ...s, score: [-1, 0] }))
      assert(!valid({ ...s, ids: [0, 0] }))
    })
  }
test('observed service fractions and deuce analytic fixture', () => {
  const expected = [67 / 95, 59 / 101, 43 / 85, 46 / 82]
  for (const [id, p] of expected.entries()) {
    assert(Math.abs(serve(id) - p) < 1e-12)
    const base = court(Math.floor(id / 2), 0)
    if (id % 2) base.ids.reverse()
    observed(base)
    let held = 0
    for (let i = 0; i < 12000; i++) {
      const s = copy(base),
        r = random(127, i)
      s.points = [3, 3]
      while (!s.games.some(Boolean)) tennisPoint(s, r)
      held += s.games[0]
    }
    assert(Math.abs(held / 12000 - (p * p) / (p * p + (1 - p) ** 2)) < 0.018)
  }
})
test('breaker service rotation, extended breaker, deciding ten and unresolved cap', () => {
  const s = court(0, 0)
  s.games = [6, 6]
  const servers = []
  for (let i = 0; i < 7; i++) {
    servers.push(s.turn)
    tennisPoint(s, () => (s.turn ? 0.99 : 0))
  }
  assert.deepEqual(servers, [0, 1, 1, 0, 0, 1, 1])
  assert.equal(s.turn, 1)
  assert.equal(s.score[0], 1)
  const d = court(1, 2)
  d.points = [9, 9]
  tennisPoint(d, () => 0)
  assert.equal(d.result, -1)
  tennisPoint(d, () => 1)
  assert.equal(d.result, 0)
  const cap = court(0, 2)
  cap.points = [249, 250]
  tennisPoint(cap, () => 0)
  assert.equal(cap.result, 3)
  const b = court(1, 1)
  assert(batch({ ...b, second: 1 }).counts[0] > batch({ ...b, second: 0 }).counts[0])
  assert(!valid({ ...b, games: [6, 3] }))
})
test('quarter clock, rebound continuation within one possession, five-minute OT', () => {
  const s = arena(0, 1)
  s.play = 'two'
  possession(s, seq(0.5, 0.9, 0.99, 0, 0.9, 0.99, 0))
  assert.deepEqual(s.score, [108, 108])
  assert.equal(s.time, 300)
  assert.equal(s.period, 5)
  assert(!valid({ ...s, time: 301 }))
  const t = arena(0, 1)
  assert.equal(hoops[0].share, 42.5 / 90.2)
  assert(Math.abs(hoops[0].two - 27.4 / 47.7) < 1e-9)
  assert(batch({ ...t, accuracy: 0.85 }).counts[0] > batch({ ...t, accuracy: 0.15 }).counts[0])
  assert.deepEqual(batch(t, 10000).counts, [3843, 6157, 0, 0])
})
test('fourth down, punt, missed kick, halftime reset and tied regulation', () => {
  const s = field(0, 1)
  drive(s, () => 0.99)
  assert.equal(s.yard, 33)
  assert.equal(s.turn, 1)
  assert.equal(s.time, 126)
  const k = field(0, 1)
  k.play = 'kick'
  drive(k, () => 0.99)
  assert.equal(k.yard, 40)
  const p = field(0, 1)
  p.play = 'punt'
  drive(p, () => 0)
  assert.equal(p.yard, 20)
  const h = field(1, 2)
  h.time = 3
  drive(h, () => 0)
  assert.equal(h.period, 3)
  assert.equal(h.time, 900)
  assert.equal(h.turn, h.receives)
  const t = field(0, 1)
  t.score = [0, 0]
  t.time = 1
  drive(t, () => 0.99)
  assert.equal(t.result, 2)
  assert(!valid({ ...h, distance: 0 }))
  assert(chances({ ...h, distance: 3 }).go > chances({ ...h, distance: 8 }).go)
})
test('only forced runners move on a walk, third out, skip bottom and walk-off', () => {
  for (const [b, expected] of [1, 3, 3, 7, 5, 7, 7, 7].entries()) {
    const s = diamond(0, 0)
    s.bases = b
    advance(s, 'Walk', () => 0)
    assert.equal(s.bases, expected)
    assert.equal(s.score[0], Number(b === 7))
  }
  const s = diamond(0, 2)
  advance(s, 'Out', () => 0)
  assert.equal(s.bases, 0)
  assert.equal(s.turn, 1)
  const n = diamond(0, 1)
  n.score = [1, 3]
  n.outs = 2
  advance(n, 'Out', () => 0)
  assert.equal(n.result, 1)
  const w = diamond(0, 1)
  w.turn = 1
  w.bases = 7
  advance(w, 'Home run', () => 0)
  assert.equal(w.score[1], 7)
  assert.equal(w.result, 1)
  assert(!valid({ ...w, result: -1 }))
  const z = diamond(0, 1)
  z.turn = 1
  z.outs = 2
  advance(z, 'Out', () => 0)
  assert.equal(z.inning, 10)
  assert.equal(z.bases, 2)
  assert.equal(z.turn, 0)
  z.inning = 18
  z.turn = 1
  z.outs = 2
  advance(z, 'Out', () => 0)
  assert.equal(z.result, 3)
  assert(batch(diamond(0, 3)).counts[0] > batch(diamond(0, 2)).counts[0])
})
test('break point can end the match and deuce cancels advantage', () => {
  const s = court(0, 1)
  tennisPoint(s, () => 0.9999)
  assert.equal(s.result, 1)
  const d = court(0, 0)
  d.points = [4, 3]
  tennisPoint(d, () => 0.9999)
  assert.deepEqual(d.points, [3, 3])
  assert(!valid({ ...court(0, 2), points: [250, 250] }))
})
test('swapping live teams preserves the opener, possession and side-specific conditions', () => {
  const s = arena(0, 0)
  s.time = 1
  const t = copy(s)
  swap(t)
  assert.deepEqual(s.ids, [0, 1])
  possession(t, () => 0)
  possession(s, () => 0)
  assert.notEqual(s.turn, t.turn)
  const b = diamond(1, 1)
  swap(b)
  assert.equal(b.home, 0)
  assert.equal(b.turn, 1)
  assert.deepEqual(b.ids, [3, 2])
})
test('walk-off single stops after winning run and extra runner appears in both halves', () => {
  const s = diamond(0, 1)
  s.turn = 1
  s.bases = 7
  advance(s, 'Single', () => 0)
  assert.equal(s.score[1], 4)
  assert.equal(s.result, 1)
  const t = diamond(1, 0)
  t.inning = 10
  t.outs = 2
  advance(t, 'Out', () => 0)
  assert.equal(t.bases, 2)
  assert.equal(t.turn, t.home)
})
test('extreme kick and fourth-and-goal remain legal', () => {
  const s = field(0, 1)
  s.yard = 1
  s.play = 'kick'
  drive(s, () => 0.9)
  assert(valid(s))
  const t = field(0, 1)
  t.yard = 99
  t.distance = 1
  drive(t, () => 0)
  assert.equal(t.score[0], 27)
  assert.equal(t.turn, 1)
})

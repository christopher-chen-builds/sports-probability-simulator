import { start, empty, sample } from '../src/engine.ts'
import { basketball, baseball, football } from '../src/data.ts'
import { paceOf } from '../src/basketball.ts'

const n = 10000,
  seed = 2024
console.log('10,000 games per matchup · seed 2024')
console.log('Sport | team | season | simulated | difference | matchup benchmark | residual | results')
for (const sport of ['basketball', 'baseball', 'football'] as const) {
  for (const pair of [0, 1]) {
    const s = start[sport](pair, 0)
    const out = empty()
    for (let i = 0; i < n; i++) sample(s, seed, i, out)
    s.ids.forEach((id, k) => {
      const team = { basketball, baseball, football }[sport][id]
      const f = football[id],
        opponent = football[s.ids[1 - k]]
      const actual =
        sport === 'basketball'
          ? basketball[id].ppg
          : sport === 'baseball'
            ? baseball[id].runs / 162
            : ((f.rush + f.pass) * 7 + 3 * f.fg) / 17
      const allowed = ((opponent.oppRush + opponent.oppPass) * 7 + 3 * opponent.oppFG) / 17
      const benchmark =
        sport === 'football'
          ? (actual + allowed) / 2
          : sport === 'basketball'
            ? (actual * paceOf(s.ids)) / basketball[id].poss
            : actual
      const mean = out.sum[k] / (n - out.counts[3])
      console.log(
        sport,
        team.name,
        ...[actual, mean, mean - actual, benchmark, mean - benchmark].map((v) => v.toFixed(2)),
        out.counts,
      )
      const tolerance = { baseball: 0.6, basketball: 1.5, football: 1.5 }[sport]
      if (!Number.isFinite(mean) || Math.abs(mean - benchmark) > tolerance)
        throw Error('Review matchup scoring residual')
    })
  }
}

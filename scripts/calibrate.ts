import { start, empty, sample } from '../src/engine.ts'
import { basketball, baseball, football } from '../src/data.ts'
const n = 10000,
  seed = 2024
for (const sport of ['basketball', 'baseball', 'football'] as const) {
  for (const pair of [0, 1]) {
    const s = start[sport](pair, 0)
    const out = empty()
    for (let i = 0; i < n; i++) sample(s, seed, i, out)
    s.ids.forEach((id, k) => {
      const f = football[id]
      const actual =
        sport === 'basketball'
          ? basketball[id].ppg
          : sport === 'baseball'
            ? baseball[id].runs / 162
            : ((f.rush + f.pass) * 7 + 3 * f.fg) / 17
      const mean = out.sum[k] / (n - out.counts[3])
      console.log(
        sport,
        [basketball, baseball, football][['basketball', 'baseball', 'football'].indexOf(sport)][id].name,
        actual.toFixed(2),
        mean.toFixed(2),
        (mean - actual).toFixed(2),
        out.counts,
      )
      if (Math.abs(mean - actual) > (sport === 'baseball' ? 1 : sport === 'basketball' ? 6 : 7))
        throw Error('Review scoring residual')
    })
  }
}

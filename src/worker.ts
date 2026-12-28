import { empty, sample, valid, options, type State } from './engine.ts'
import { integer } from './core.ts'
self.onmessage = ({ data }: { data: { state: State; seed: number; count: number; offset: number } }) => {
  const { state, seed, count, offset } = data
  if (
    !valid(state) ||
    !integer(seed, 0, 4294967295) ||
    !integer(count, 1, 50000) ||
    !integer(offset, 0, count - 1)
  )
    throw Error('Invalid scenario')
  const cases = options(state).map((x) => x[1]),
    stats = cases.map(empty)
  for (let i = offset; i < count; i++) {
    cases.forEach((s, k) => sample(s, seed, i, stats[k]))
    if ((i + 1) % 250 === 0 || i + 1 === count) self.postMessage(stats)
  }
}

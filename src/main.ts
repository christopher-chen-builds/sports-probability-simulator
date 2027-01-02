import {
  start,
  valid,
  step,
  options,
  selection,
  rosters,
  swap,
  observed,
  LIMIT,
  type State,
  type Sport,
  type Stats,
} from './engine.ts'
import { random, other, type Random, type Pair } from './core.ts'
import { breaker, deciding, target } from './tennis.ts'
import { chances } from './football.ts'
import { icon } from './icons.ts'
import { surface } from './surface.ts'
import { name, season, note, sources, percent, guidance } from './notes.ts'

const sports: Sport[] = ['basketball', 'tennis', 'football', 'baseball']
const titles = ['Basketball', 'Tennis', 'Football', 'Baseball']
const scenes = {
  basketball: ['Opening tip', 'Final possession', 'Down six with 3:00'],
  tennis: ['Start match', 'Break point', 'Deciding tiebreak'],
  football: ['Opening drive', 'Fourth & short', 'Before halftime'],
  baseball: ['First inning', 'Tied ninth', 'Loaded · two outs', 'Loaded · no outs'],
}
const unit = { basketball: 'point', football: 'point', tennis: 'set', baseball: 'run' }
type Session = {
  state: State
  scene: number
  seed: number
  count: number
  stats: Stats[]
  paused: boolean
  trace: string[]
  choices: State[]
  origin?: State
  r: Random
  edited: boolean
}
function session(sport: Sport, pair = 0, scene = 1): Session {
  return {
    state: start[sport](pair, scene),
    scene,
    seed: 2024,
    count: 10000,
    stats: [],
    paused: false,
    trace: [],
    choices: [],
    r: random(2024),
    edited: false,
  }
}
const sessions = Object.fromEntries(sports.map((k) => [k, session(k)])) as Record<Sport, Session>
let a = sessions.basketball,
  w: Worker | undefined,
  generation = 0
const $ = <T extends HTMLElement = HTMLElement>(q: string) => document.querySelector<T>(q)!
const app = $('#app'),
  dialog = $<HTMLDialogElement>('dialog')
const fmt = (n: number) => n.toLocaleString('en-US')
const pad = (n: number) => String(n).padStart(2, '0')
const clock = (n: number) => Math.floor(n / 60) + ':' + pad(n % 60)
const score = (s: State, i: number) =>
  s.sport === 'tennis' && s.result === -1 ? s.games[i] : s.score[i]
function point(s: Extract<State, { sport: 'tennis' }>, i: number) {
  return breaker(s) ? s.points[i] : ['0', '15', '30', '40', 'AD'][s.points[i]]
}
function period(s: State) {
  if (s.result !== -1) return s.result === 3 ? 'Bound reached' : 'Final'
  if (s.sport === 'tennis')
    return breaker(s)
      ? deciding(s)
        ? 'First to 10'
        : 'First to 7'
      : 'Set ' + (1 + s.score[0] + s.score[1])
  if (s.sport === 'baseball') return (s.turn === s.home ? 'Bottom ' : 'Top ') + s.inning
  return s.period > 4 ? 'OT ' + (s.period - 4) : 'Q' + s.period
}
function detail(s: State) {
  if (s.result !== -1)
    return s.result === 2 ? 'Tie' : s.result === 3 ? 'Unresolved' : name(s, s.result) + ' won'
  if (s.sport === 'tennis') return point(s, 0) + ' – ' + point(s, 1)
  if (s.sport === 'baseball') return s.outs + ' out' + (s.outs === 1 ? '' : 's')
  return clock(s.time)
}
function context(s: State) {
  if (s.result !== -1) return detail(s)
  const team = name(s, s.turn)
  switch (s.sport) {
    case 'basketball': {
      const diff = s.score[s.turn] - s.score[other(s.turn)]
      return team + ' ball · ' + (diff === 0 ? 'Tied' : (diff < 0 ? 'Down ' : 'Up ') + Math.abs(diff))
    }
    case 'tennis':
      return team + ' serving · Sets ' + s.score.join('–')
    case 'football':
      return (
        team +
        ' · ' +
        (s.fourth ? '4th & ' + s.distance : 'Drive') +
        ' · ' +
        (s.yard > 50 ? 'Opp ' + (100 - s.yard) : 'Own ' + s.yard)
      )
    case 'baseball':
      return (
        team +
        ' batting · ' +
        (s.bases === 7
          ? 'Bases loaded'
          : s.bases
            ? 'On ' + ['1st', '2nd', '3rd'].filter((_, i) => s.bases & (1 << i)).join(', ')
            : 'Bases empty')
      )
  }
}
const dot = (i: number) => `<i class="dot c${i}"></i>`
const button = (id: string, txt: string, ic: string, cls = '') =>
  `<button class="${cls}" id="${id}">${icon(ic)}${txt}</button>`
const segment = (choices: string[], idx: number, attr = 'choice') =>
  `<div class="segment">${choices.map((l, i) => `<button data-${attr}="${i}" aria-pressed="${i === idx}">${l}</button>`).join('')}</div>`
const nextLabel = (s: State) =>
  s.sport === 'tennis'
    ? 'point'
    : s.sport === 'baseball'
      ? 'batter'
      : s.sport === 'football'
        ? s.fourth
          ? 'play'
          : 'drive'
        : 'possession'
function badge(s: State, i: number) {
  const code = {
    basketball: ['BOS', 'DAL', 'NYK', 'DEN'],
    football: ['KC', 'PHI', 'BUF', 'BAL'],
    baseball: ['NYY', 'LAD', 'NYM', 'BAL'],
    tennis: ['ALC', 'DJO', 'PEG', 'SAB'],
  }[s.sport][s.ids[i]]
  return `<svg class="badge" aria-hidden="true" viewBox="0 0 56 60">
  <path d="M3 10 28 3 53 10V31Q53 45 28 57Q3 45 3 31Z" fill="currentColor" stroke="currentColor" stroke-width="2"/>
  <path d="M7 13 28 7 49 13V31Q49 43 28 53Q7 43 7 31Z" fill="none" stroke="#12171f" stroke-width="1.5"/>
  <path d="M16 16H40M22 42H34" stroke="#12171f" stroke-width="2"/>
  <text x="28" y="36" text-anchor="middle" fill="#0f161d" font-family="Barlow" font-size="20">${code}</text></svg>`
}
function board(s: State) {
  const side = (i: number) =>
    `<div class="team t${i}"><span>${badge(s, i)}<span>${name(s, i)}</span></span><b>${score(s, i)}</b></div>`
  return `<section class="board" aria-label="Game state">
  <div class="score ${s.sport}">${side(0)}<div class="time"><small>${period(s)}</small><strong>${s.result === -1 ? detail(s) : s.result === 2 ? 'Tie' : s.sport === 'tennis' ? 'Sets' : s.result === 3 ? '—' : s.sport === 'baseball' ? 'Runs' : '0:00'}</strong></div>${side(1)}</div>
  <div class="arena ${s.sport}">${surface(s, context(s))}</div>
  <div class="boardFoot"><span>${dot(s.result === -1 ? s.turn : s.result)}${context(s)}</span><div>
  ${s.result === -1 ? button('next', 'Next ' + nextLabel(s), 'next') + button('finish', 'Finish ' + (s.sport === 'tennis' ? 'match' : 'game'), 'fast') : button('replayGame', 'Replay seed', 'reset') + button('back', 'Back to start', 'reset')}
  </div></div>
  ${a.trace.length && s.result === -1 ? `<div class="latest"><ol>${a.trace.at(-1)}</ol>${button('undo', 'Undo last play', 'reset', 'text')}</div>` : ''}
  </section>`
}
function decision(s: State) {
  if (s.result !== -1) return ''
  let title = '',
    body = ''
  switch (s.sport) {
    case 'basketball':
      title = name(s, s.turn) + '’s next shot'
      body = segment(
        ['Shoot 2', 'Shoot 3', a.edited ? 'Edited mix' : 'Season mix'],
        ['two', 'three', 'mix'].indexOf(s.play),
      )
      break
    case 'football':
      title = s.fourth ? 'Fourth-down call' : 'Drive model'
      body = s.fourth
        ? segment(['Go for it', 'Kick', 'Punt'], selection(s))
        : button('fourth', 'Set up fourth down', 'edit')
      break
    case 'baseball':
      title = 'Baserunning strategy'
      body = segment(['Conservative', 'Aggressive'], Number(s.aggressive))
      break
    case 'tennis':
      title = name(s, 0) + ' · second serve won'
      body = `<div class="slider"><input aria-label="Second serve points won" type="range" id="second" min="0" max="100" step="0.1" value="${s.second * 100}"><output for="second">${percent(s.second)}</output></div>`
      break
  }
  return `<div class="decision"><div class="row"><h3>${title}</h3><button id="settings" class="text">${icon('sliders', 16)} Adjust</button></div>${body}</div>`
}
function pick() {
  const s = a.state,
    idx = selection(s),
    list = options(s),
    current = a.stats[idx]
  const ref =
      s.sport === 'baseball' && list.length === 3 ? 2 : list.length === 1 ? idx : idx === 0 ? 1 : 0,
    baseline = a.stats[ref]
  const p = current?.counts[0] / current?.n,
    q = baseline?.counts[0] / baseline?.n
  return { s, idx, list, current, ref, baseline, p, q, delta: (p - q) * 100 }
}
function result() {
  const { s, idx, list, current: t, ref, p, q, delta } = pick()
  if (s.result !== -1)
    return `<div class="final winner-${s.result}">
    <div class="eyebrow">${s.result === 3 ? 'Simulation limit' : 'Final result'}</div>
    <h2>${detail(s)}</h2>
    <p class="final-score">${name(s, 0)} <strong>${s.score[0]} – ${s.score[1]}</strong> ${name(s, 1)}</p>
    <p>${s.result === 3 ? 'No winner at the simulation limit' : s.sport === 'tennis' ? 'Sets won · Last set ' + s.games.join('–') : s.sport === 'football' ? 'End of regulation' : 'Simulated final'} · Seed ${a.seed}</p>
    <h3>Last play</h3><ol>${a.trace.at(-1) ?? ''}</ol>
    ${button('undo', 'Undo last play', 'reset', 'primary')}</div>`
  if (!t?.n)
    return (
      '<div class="loading">' +
      (a.paused ? 'Paused before first results' : 'Simulating outcomes…') +
      '</div>'
    )
  const shares = t.counts.map((n) => n / t.n)
  // For a two-outcome split, put any rounding remainder on the other side.
  if (!t.counts[2] && !t.counts[3]) shares[1] = 1 - Math.round(shares[0] * 1000) / 1000
  const who = [name(s, 0), name(s, 1), 'Tie', 'Unresolved']
  const order = [0, 2, 1, 3].filter((i) => i < 2 || (i === 2 && s.sport === 'football') || t.counts[i])
  const shareLabel = (i: number) =>
    i === 3 && shares[i] > 0 && shares[i] < 0.0005 ? '&lt;0.1%' : percent(shares[i])
  const diff = Math.abs(delta).toFixed(1),
    direction = delta >= 0 ? 'rise' : 'drop'
  const vs = list.length > 1
  const tag =
    vs && diff === '0.0'
      ? '<span class="delta neutral">' + (delta === 0 ? '0.0' : '&lt;0.1') + ' pp</span>'
      : vs
        ? `<span class="delta ${direction}">${icon(direction, 17)}${delta > 0 ? '+' : ''}${delta.toFixed(1)} pp</span>`
        : ''
  const moves: Record<string, string> = {
    'Shoot 3': 'Shooting a three',
    'Shoot 2': 'Shooting a two',
    'Go for it': 'Going for it',
    Kick: 'Kicking',
    Punt: 'Punting',
    Aggressive: 'Aggressive running',
    Conservative: 'Conservative running',
    Scenario: 'The adjusted serve rate',
    Observed: 'the observed rates',
    'Season mix': 'The season shot mix',
    'Edited mix': 'The edited shot mix',
  }
  const action = moves[list[idx][0]],
    alt = moves[list[ref][0]]?.toLowerCase()
  const possessive = s.sport === 'baseball' ? 'the ' + who[0] + '’' : who[0] + '’s'
  const insight =
    vs && diff === '0.0'
      ? delta === 0
        ? 'Both scenarios give ' + who[0] + ' the same win probability in this batch.'
        : 'These scenarios differ by less than 0.1 percentage point in this batch.'
      : s.sport === 'baseball' && list.length === 3
        ? `With ${s.outs === 0 ? 'no outs' : s.outs === 1 ? 'one out' : 'two outs'}, the ${who[0]} win <b>${diff} pp ${delta >= 0 ? 'more' : 'less'} often</b> than with ${list[ref][0].toLowerCase()} (${percent(q)}).`
        : vs
          ? `${action} ${delta >= 0 ? 'raises' : 'lowers'} ${possessive} win chance by <b>${diff} pp</b> vs. ${alt} (${percent(q)}).`
          : 'Set up fourth down to compare going for it, kicking and punting.'
  return `<div class="row"><h2>${who[0]} win probability</h2><button class="plain mini" id="info" aria-label="Explain probability and sampling uncertainty">${icon('info', 18)}</button></div>
  <div class="big">${percent(p).slice(0, -1)}<span class="pct">%</span>${tag}</div>
  <div class="split" role="img" aria-label="${order.map((i) => who[i] + ' ' + shareLabel(i)).join(', ')}">${order.map((i) => `<div class="c${i}" style="width:${(100 * t.counts[i]) / t.n}%"></div>`).join('')}</div>
  <div class="legend">${order
    .map((i) => `<span>${dot(i)}${who[i]} <b>${shareLabel(i)}</b></span>`)
    .join('')}</div>
  <p class="insight">${insight}</p>`
}
function runControls() {
  const t = a.stats[0],
    running = !!w
  return `<div class="run"><select id="count" aria-label="Number of simulations">${[1000, 10000, 50000].map((n) => `<option ${n === a.count ? 'selected' : ''} value="${n}">${fmt(n)} runs</option>`).join('')}</select>
  ${button('run', running ? 'Pause' : a.paused ? 'Resume' : 'Run again', running ? 'pause' : 'play', 'primary')}</div>
  <div class="row meta"><button id="seed" class="plain">${icon('dice', 15)}Seed ${a.seed}</button><span>${running || a.paused ? fmt(t?.n || 0) + ' / ' + fmt(a.count) : '95% interval · ' + interval(t)}</span></div>`
}
function interval(t: Stats) {
  if (!t?.n) return '…'
  const p = t.counts[0] / t.n,
    z = 1.96,
    b = (z * z) / t.n,
    center = (p + b / 2) / (1 + b),
    d = (z * Math.sqrt((p * (1 - p) + b / 4) / t.n)) / (1 + b)
  return percent(Math.max(0, center - d)) + '–' + percent(Math.min(1, center + d))
}
function distribution() {
  const { s, current: t } = pick()
  if (!t?.n) return ''
  const max =
    s.sport === 'tennis' ? target(s) : s.sport === 'baseball' ? 6 : s.sport === 'football' ? 14 : 12
  const bins = Array.from({ length: 2 * max + 1 }, () => 0)
  for (const [m, n] of Object.entries(t.margin)) bins[Math.max(0, Math.min(max * 2, +m + max))] += n
  const peak = Math.max(...bins, 1)
  const selected = bins.indexOf(Math.max(...bins))
  const readout = (j: number) => {
    const n = bins[j]
    const rate = n && n / t.n < 0.0005 ? '&lt;0.1%' : percent(n / t.n)
    return `${labelFor(j)} · ${fmt(n)} of ${fmt(t.n)} (${rate})`
  }
  const labelFor = (j: number) =>
    (j === 0 ? '≤ ' : j === max * 2 ? '≥ ' : '') + (j > max ? '+' : '') + (j - max)
  const reader = `<div class="margin-reader" role="group" aria-label="Explore final margins">
    <button type="button" data-move="-1" aria-label="Previous margin">${icon('arrow', 16)}</button>
    <output aria-label="Selected margin">${readout(selected)}</output>
    <button type="button" data-move="1" aria-label="Next margin">${icon('arrow', 16)}</button>
  </div>`
  const bars = bins
    .map(
      (n, j) =>
        `<span class="column" data-summary="${readout(j)}" data-selected="${j === selected}"><i ${n ? '' : 'hidden'} class="c${j > max ? 0 : j === max ? 2 : 1}" style="height:${(100 * n) / peak}%" title="${labelFor(j)} · ${fmt(n)}"></i><small class="${max === 6 && [2, 4, 5].includes(Math.abs(j - max)) ? 'minor' : ''}">${j === 0 || j === max || j === max * 2 || max <= 6 || Math.abs(j - max) % (max === 14 ? 7 : 4) === 0 ? labelFor(j) : ''}</small></span>`,
    )
    .join('')
  return `<div class="row"><h3>${icon('chart')}Final margin</h3><span>${name(s, 0)} · ${unit[s.sport]}s</span></div>
  <div class="hist" role="img" aria-label="${bins
    .map((n, j) => (n ? labelFor(j) + ' margin in ' + n + ' games' : ''))
    .filter(Boolean)
    .join(', ')}">${bars}</div>
  ${reader}
  <div class="row sub"><button id="counts" class="text">${fmt(t.n)} simulations ${icon('arrow', 14)}</button><span>${t.counts[3]} unresolved (${((100 * t.counts[3]) / t.n).toFixed(2)}%)</span></div>`
}
function inspectMargin(column: HTMLElement | null, move: number) {
  const bars = [...document.querySelectorAll<HTMLElement>('.hist .column')]
  const current = bars.findIndex((bar) => bar.dataset.selected === 'true')
  if (current === -1) return
  const next = column ?? bars[(current + move + bars.length) % bars.length]
  bars[current].dataset.selected = 'false'
  next.dataset.selected = 'true'
  $('.margin-reader output').textContent = next.dataset.summary!
}
app.addEventListener('click', (e) => {
  const target = e.target as Element
  const column = target.closest<HTMLElement>('.hist .column')
  const control = target.closest<HTMLElement>('.margin-reader [data-move]')
  if (column || control) inspectMargin(column, Number(control?.dataset.move ?? 0))
})
app.addEventListener('keydown', (e) => {
  if (!(e.target as Element).closest('.margin-reader')) return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    inspectMargin(null, e.key === 'ArrowLeft' ? -1 : 1)
  }
})
function compare() {
  const { s, list, idx, current: t } = pick()
  if (!t?.n) return ''
  let extra = guidance(s)
  if (s.sport === 'football' && s.fourth) {
    const c = chances(s)
    extra = `${extra} Convert ${percent(c.go)} · ${117 - s.yard} yd kick ${percent(c.kick)}.`
  }
  if (s.sport === 'baseball')
    extra = `${extra} ${name(s, s.turn)} expected remaining runs · ${t.n > t.counts[3] ? (t.runs / (t.n - t.counts[3])).toFixed(2) : 'unresolved'}`
  return `<div class="row"><h3>${icon('swap')}Scenario comparison</h3><span>${name(s, 0)} wins</span></div>
  <div class="comparisons">${list
    .map(([l], i) => {
      const f = a.stats[i],
        v = percent(f.counts[0] / f.n)
      return `<button type="button" data-option="${i}" aria-pressed="${idx === i}" class="comparison ${idx === i ? 'active' : ''}"><span>${l}</span><span class="track"><i style="width:${v}"></i></span><b>${v}</b>${icon(idx === i ? 'check' : 'arrow', 16)}</button>`
    })
    .join('')}</div><p class="sub">${extra}</p>`
}
function history() {
  return `<details id="trace" class="panel" ${a.trace.length ? 'open' : ''}><summary>${icon('trace')}Score trace <span>${a.trace.length} events</span>${icon('down')}</summary>
  <ol reversed tabindex="0" aria-label="Score history">${a.trace.length ? a.trace.slice().reverse().join('') : '<li>Play the next event or finish a game to follow the score.</li>'}</ol></details>`
}
function update() {
  $('#result').innerHTML = result()
  if (a.state.result !== -1) return
  const focus = document.activeElement?.id
  $('#runner').innerHTML = runControls()
  $('#distribution').innerHTML = distribution()
  $('#compare').innerHTML = compare()
  if (focus === 'run' || focus === 'seed' || focus === 'count')
    $('#' + focus).focus({ preventScroll: true })
}
function render() {
  const s = a.state
  $('nav').innerHTML = sports
    .map(
      (k, i) =>
        `<button data-sport="${k}" aria-pressed="${s.sport === k}">${icon(k, 20)}${titles[i]}</button>`,
    )
    .join('')
  $('#sources').innerHTML = icon('book', 20) + '<span>Sources & model</span>'
  $('#sources').setAttribute('aria-label', 'Sources & model')
  app.innerHTML = `<div class="matchup"><div><div class="eyebrow">${season(s)}</div>
  <h1><button id="match" aria-label="${name(s, 0)} vs ${name(s, 1)} · Choose matchup">${name(s, 0)} <em>vs</em> ${name(s, 1)}${icon('down', 22)}</button></h1></div>
  <div class="tools"><label class="scenario">${icon('clock')}<select aria-label="Game situation" id="scene">${scenes[s.sport].map((l, i) => `<option value="${i}" ${a.scene === i ? 'selected' : ''}>${l}</option>`).join('')}${a.scene < 0 ? '<option value="-1" selected>Custom state</option>' : ''}</select></label>
  ${button('edit', 'Edit state', 'edit')}${button('reset', 'Reset', 'reset', 'plain')}</div></div>
  <div class="grid">${board(s)}
  <section class="panel forecast" aria-label="Simulation">
  <div id="result">${result()}</div>${decision(s)}<div id="runner">${s.result === -1 ? runControls() : ''}</div>
  </section>
  ${s.result === -1 ? `<section id="distribution" class="panel">${distribution()}</section><section id="compare" class="panel">${compare()}</section>` : ''}</div>
  ${history()}
  <div class="row footnote"><span>${s.sport === 'tennis' ? note(s) : 'Hypothetical game state · ' + (a.edited ? 'Edited inputs' : 'Historical rates')}</span>${s.result !== -1 ? '' : button('restore', s.sport === 'football' || s.sport === 'baseball' ? 'Reset assumptions' : 'Restore observed rates', 'reset', 'text')}</div>`
}
function stop() {
  generation++
  w?.terminate()
  w = undefined
}
function run(resume = false) {
  stop()
  if (a.state.result !== -1) return
  const g = generation,
    initial = resume ? a.stats : [],
    offset = initial[0]?.n || 0
  a.paused = false
  if (!resume) a.stats = []
  w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
  const worker = w
  worker.onerror = () => {
    if (g === generation) {
      stop()
      // Retain only the completed chunks; Resume continues the same seed at their offset.
      a.paused = true
      update()
      const message = 'Simulation interrupted. Resume to retry the remaining runs.'
      $('#runner').insertAdjacentHTML('beforeend', '<p class="sub">' + message + '</p>')
      $('#announcement').textContent = message
    }
  }
  worker.onmessage = ({ data }: { data: Stats[] }) => {
    if (g !== generation) return
    a.stats = data.map((out, i) => {
      const base = initial[i]
      if (!base) return out
      out.n += base.n
      out.runs += base.runs
      out.sum = out.sum.map((n, j) => n + base.sum[j])
      out.counts = out.counts.map((n, j) => n + base.counts[j])
      for (const [key, n] of Object.entries(base.margin)) out.margin[+key] = (out.margin[+key] || 0) + n
      return out
    })
    if (a.stats[0].n >= a.count) {
      stop()
      $('#announcement').textContent =
        fmt(a.count) + ' games. ' + name(a.state, 0) + ' wins ' + percent(pick().p)
      update()
    } else if (a.stats[0].n === offset + 250 || a.stats[0].n % 2500 === 0) update()
  }
  worker.postMessage({ state: a.state, seed: a.seed, count: a.count, offset })
  update()
}
function fresh() {
  a.trace = []
  a.choices = []
  a.origin = undefined
  a.r = random(a.seed)
  a.stats = []
  a.paused = false
}
function refresh() {
  const focus = document.activeElement?.id
  stop()
  a.stats = []
  render()
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true })
  if (a.state.result === -1) run()
}
function resetScene(scene: number) {
  const s = a.state,
    ids = s.ids
  const t = start[s.sport](Math.floor(ids[0] / 2), scene)
  t.ids = ids
  observed(t)
  if (t.sport === 'tennis' && scene) t.second = Math.min(1, t.second + 0.1)
  if (t.sport === 'baseball') t.aggressive = true
  a.state = t
  a.scene = scene
  a.edited = false
  fresh()
  refresh()
}
function applyCall(s: State, call: State) {
  if (call.sport === 'basketball' && s.sport === 'basketball') s.play = call.play
  if (call.sport === 'football' && s.sport === 'football') s.play = call.play
  if (call.sport === 'baseball' && s.sport === 'baseball') s.aggressive = call.aggressive
  if (call.sport === 'tennis' && s.sport === 'tennis') s.second = call.second
}
function undo() {
  if (!a.origin || !a.choices.length) return
  const last = a.choices.pop()!
  a.trace.pop()
  // Replay the retained calls to recover the random stream at the same event.
  a.state = structuredClone(a.origin)
  a.r = random(a.seed)
  for (const call of a.choices) {
    applyCall(a.state, call)
    step(a.state, a.r)
  }
  applyCall(a.state, last)
  if (!a.choices.length) a.origin = undefined
  refresh()
  $('#next').focus()
}
function play(all: boolean, replay: State[] = []) {
  const s = a.state
  if (!a.origin) a.origin = structuredClone(s)
  do {
    const call = replay[a.trace.length]
    if (call) applyCall(s, call)
    a.choices.push({ ...s })
    const p = s.turn,
      stamp = period(s) + ' · ' + detail(s)
    const gamesBefore = s.sport === 'tennis' ? [...s.games] : []
    const setsBefore = [...s.score]
    let text = step(s, a.r)
    if (s.sport === 'tennis' && s.score[0] + s.score[1] > setsBefore[0] + setsBefore[1]) {
      // A tiebreak's last server need not be its winner.
      const won = s.score[0] > setsBefore[0] ? 0 : 1
      gamesBefore[won]++
      text += ' · set ' + gamesBefore.join('–')
    }
    a.trace.push(
      `<li><span>${stamp}</span><b>${s.sport === 'tennis' ? '' : name(s, p) + ' · '}${text}</b><span>${s.score.join('–')}${s.sport === 'tennis' ? ' sets · ' + s.games.join('–') + ' games · ' + detail(s) : ''}</span></li>`,
    )
    if (a.trace.length >= LIMIT && s.result === -1) s.result = 3
  } while (all && s.result === -1)
  a.scene = -1
  refresh()
  $('#announcement').textContent = context(s) + ' ' + s.score.join(' to ')
}
function num(key: string, text: string, v: number, min = 0, max = 999, step = 1) {
  return `<label>${text}<input type="number" name="${key}" value="${v}" min="${min}" max="${max}" step="${step}" required></label>`
}
function select(key: string, text: string, list: string[], v: number) {
  return `<label>${text}<select name="${key}">${list.map((x, i) => `<option value="${i}" ${i === v ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`
}
function show(
  title: string,
  html: string,
  onSave?: (v: (key: string) => number) => string | void,
  save = 'Apply changes',
) {
  dialog.innerHTML = `<div class="row"><h2 id="dialog-title">${title}</h2><button class="plain" id="close" aria-label="Close">${icon('close', 22)}</button></div>
  <form>${html}<p role="alert" id="error"></p>${onSave ? `<button class="primary" type="submit">${save}</button>` : ''}</form>`
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  const form = $<HTMLFormElement>('form')
  form.onsubmit = (e) => {
    e.preventDefault()
    const data = new FormData(form)
    const msg = onSave?.((key) => Number(data.get(key)))
    if (msg) {
      $('#error').textContent = msg
      return
    }
    dialog.close()
  }
}
function match() {
  const s = a.state,
    team = s.sport !== 'tennis',
    all = rosters[s.sport].map((t) => t.name)
  show(
    'Choose matchup',
    `<div class="preset">${[0, 1].map((i) => `<button type="button" data-pair="${i}">${all[2 * i]} vs ${all[2 * i + 1]}${icon('arrow')}</button>`).join('')}</div>
  ${s.result === -1 ? button('swap', 'Swap sides', 'swap', 'text') + '<p>Swapping reverses the scoreboard and restores observed shooting or serve rates.</p>' : '<p>Go back to the start to swap sides and replay this situation.</p>'}
  ${team ? `<h3>Custom matchup</h3><div class="fields">${select('a', 'First side', all, s.ids[0]) + select('b', 'Second side', all, s.ids[1])}</div>` : ''}`,
    team
      ? (v) => {
          if (v('a') === v('b')) return 'Choose two different teams.'
          s.ids = [v('a'), v('b')]
          resetScene(Math.max(0, a.scene))
        }
      : undefined,
    'Load matchup',
  )
  if (s.result === -1) $('#swap').setAttribute('type', 'button')
}
function edit(fourth = false) {
  const s = structuredClone(a.state.result === -1 ? a.state : (a.origin ?? a.state)),
    names = [name(s, 0), name(s, 1)]
  s.result = -1
  if (s.sport === 'tennis' && s.score.includes(target(s))) {
    s.score = [0, 0]
    s.games = [0, 0]
    s.points = [0, 0]
  }
  const pair = (key: string, label: string, values: Pair, max = 999) =>
    values.map((n, i) => num(key + i, names[i] + ' ' + label, n, 0, max)).join('')
  let inputs = pair(
    'score',
    s.sport === 'tennis' ? 'sets' : 'score',
    s.score,
    s.sport === 'tennis' ? target(s) - 1 : 999,
  )
  inputs += select(
    'turn',
    s.sport === 'tennis' ? 'Next server' : s.sport === 'baseball' ? 'Batting' : 'Possession',
    names,
    s.turn,
  )
  let help = 'Game situations are hypothetical. Edits start a new score trace.'
  if (s.sport === 'tennis') {
    inputs +=
      select('mode', 'Point format', ['Game', 'Tiebreak'], Number(breaker(s))) +
      pair('games', 'games', s.games, 6) +
      pair('pts', 'points', s.points, 499)
    help +=
      ' Enter game points as 0, 1, 2, 3 or 4 for love, 15, 30, 40 or advantage. Tiebreaks use the actual point totals and require 6–6 games.'
  } else if (s.sport === 'baseball') {
    inputs +=
      select('home', 'Home team', names, s.home) +
      num('inning', 'Inning', s.inning, 1, 18) +
      num('outs', 'Outs', s.outs, 0, 2)
    inputs += `<fieldset><legend>Runners on base</legend>${['First', 'Second', 'Third'].map((x, i) => `<label><input type="checkbox" name="base${i}" value="1" ${s.bases & (1 << i) ? 'checked' : ''}>${x}</label>`).join('')}</fieldset>`
    help +=
      ' The home team bats in the bottom half. Set the bases for the current play, including any automatic runner.'
  } else {
    inputs +=
      num(
        'period',
        s.sport === 'football' ? 'Quarter' : 'Period · 5+ for OT',
        s.period,
        1,
        s.sport === 'football' ? 4 : 12,
      ) +
      num('min', 'Minutes left', Math.floor(s.time / 60), 0, 15) +
      num('sec', 'Seconds left', s.time % 60, 0, 59)
    if (s.sport === 'football') {
      inputs +=
        select('fourth', 'Situation', ['Open drive', 'Fourth down'], Number(fourth || s.fourth)) +
        select('receives', 'Second-half receiver', names, s.receives) +
        num('yard', 'Yards from own goal', s.yard, 1, 99) +
        num('distance', 'Yards to go', s.distance, 1, 30)
    }
  }
  show('Edit game state', `<p>${help}</p><div class="fields">${inputs}</div>`, (v) => {
    s.turn = v('turn') as 0 | 1
    s.score = [v('score0'), v('score1')]
    if (s.sport === 'tennis') {
      s.games = [v('games0'), v('games1')]
      s.points = [v('pts0'), v('pts1')]
      if (Number(breaker(s)) !== v('mode'))
        return 'Check the point format. Only a 6–6 score uses a tiebreak.'
    } else if (s.sport === 'baseball') {
      s.home = v('home') as 0 | 1
      s.inning = v('inning')
      s.outs = v('outs')
      s.bases = v('base0') + 2 * v('base1') + 4 * v('base2')
    } else {
      s.period = v('period')
      s.time = v('min') * 60 + v('sec')
      if (s.sport === 'football') {
        s.fourth = !!v('fourth')
        s.receives = v('receives') as 0 | 1
        s.yard = v('yard')
        s.distance = v('distance')
      }
    }
    if (!valid(s))
      return {
        basketball: 'Enter positive time up to 12:00 in regulation or 5:00 in overtime.',
        football: 'Check the clock (0:01 to 15:00) and distance to the goal line.',
        baseball: 'The home side cannot already have won in this half-inning.',
        tennis: 'Enter an unfinished set and a valid live point score.',
      }[s.sport]
    if (s.sport === 'basketball' && s.period === 1 && s.time === 720) s.opener = s.turn
    a.state = s
    a.scene = -1
    fresh()
    refresh()
  })
}
function adjust() {
  const s = structuredClone(a.state)
  let fields = '',
    help = ''
  switch (s.sport) {
    case 'basketball':
      fields =
        num('share', 'Three-point share (%)', +(s.share * 100).toFixed(2), 0, 100, 0.01) +
        num('accuracy', 'Three accuracy (%)', +(s.accuracy * 100).toFixed(2), 0, 100, 0.01) +
        num('pace', 'Possessions per team', +s.pace.toFixed(3), 70, 130, 0.001)
      help =
        'Share and accuracy apply to ' +
        name(s, 0) +
        '. The shot call overrides share for the next attempt. Pace affects both teams. The comparison uses observed inputs.'
      break
    case 'football':
      fields = num('slope', 'Distance multiplier', s.slope, 0, 2, 0.1)
      help =
        'Zero uses season-wide rates. One applies the assumed distance penalties. Two doubles them. Kicks beyond 70 yards remain out of range.'
      break
    case 'tennis':
      fields = num('second', 'Second-serve win (%)', +(s.second * 100).toFixed(2), 0, 100, 0.01)
      help = name(s, 0) + '’s conditional second-serve points won, including double faults.'
      break
    case 'baseball':
      fields = select('strategy', 'Runner policy', ['Conservative', 'Aggressive'], Number(s.aggressive))
      help =
        'Aggressive runners try for home 72% of the time when a hit would take them to third, with 88% success. Conservative runners stop at third.'
  }
  show('Adjust model', `<p>${help}</p><div class="fields">${fields}</div>`, (v) => {
    if (s.sport === 'basketball') {
      // Opening and accepting a rounded editor must preserve exact source values.
      if (v('share') !== +(s.share * 100).toFixed(2)) s.share = v('share') / 100
      if (v('accuracy') !== +(s.accuracy * 100).toFixed(2)) s.accuracy = v('accuracy') / 100
      if (v('pace') !== +s.pace.toFixed(3)) s.pace = v('pace')
    }
    if (s.sport === 'tennis' && v('second') !== +(s.second * 100).toFixed(2))
      s.second = v('second') / 100
    if (s.sport === 'football') s.slope = v('slope')
    if (s.sport === 'baseball') s.aggressive = !!v('strategy')
    if (!valid(s)) return 'Check the highlighted inputs.'
    a.state = s
    a.edited = s.sport === 'basketball' ? options(s).some(([l]) => l === 'Observed') : true
    fresh()
    refresh()
  })
}
function seed() {
  show(
    'Replay a seed',
    `<p>Reproduce this batch with the same seed, run count and inputs. Run again advances the seed by one.</p>${num('seed', 'Random seed', a.seed, 0, 4294967295)}`,
    (v) => {
      a.seed = v('seed')
      fresh()
      refresh()
    },
    'Replay batch',
  )
}
function changeSport(k: Sport) {
  if (w) a.paused = true
  stop()
  a = sessions[k]
  render()
  if (!a.stats.length && a.state.result === -1) run()
  $('button[data-sport="' + k + '"]').focus({ preventScroll: true })
}
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest('button')
  if (!b || (b.type === 'submit' && b.form)) return
  const s = a.state,
    d = b.dataset
  if (d.sport) {
    changeSport(d.sport as Sport)
    return
  }
  if (d.pair !== undefined) {
    dialog.close()
    a = sessions[s.sport] = session(s.sport, +d.pair)
    refresh()
    return
  }
  if (d.option !== undefined) {
    const index = Number(d.option)
    if (index === selection(s)) return
    const [mode, next] = options(s)[index]
    // A different out count starts a new situation. Strategy changes keep the trace.
    if (next.sport === 'baseball' && s.sport === 'baseball' && next.outs !== s.outs) {
      fresh()
      a.scene = -1
    }
    if (mode === 'Observed') {
      a.edited = false
      fresh()
    }
    a.state = structuredClone(next)
    refresh()
    const target =
      $<HTMLElement>('.decision button[aria-pressed="true"], .decision input') ?? $('#settings')
    target.focus({ preventScroll: true })
    if (target.getBoundingClientRect().top < 0) $('#result').scrollIntoView({ block: 'center' })
    return
  }
  if (d.choice !== undefined) {
    const i = +d.choice
    if (s.sport === 'basketball') s.play = (['two', 'three', 'mix'] as const)[i]
    if (s.sport === 'football') s.play = (['go', 'kick', 'punt'] as const)[i]
    if (s.sport === 'baseball') s.aggressive = !!i
    document
      .querySelectorAll('[data-choice]')
      .forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
    $('.surface').outerHTML = surface(s, context(s))
    run()
    return
  }
  switch (b.id) {
    case 'counts': {
      const { current: t } = pick()
      const totals = t.counts
        .map(
          (n, i) =>
            '<li>' +
            [name(s, 0) + ' wins', name(s, 1) + ' wins', 'Ties', 'Unresolved'][i] +
            '<b>' +
            fmt(n) +
            '</b></li>',
        )
        .join('')
      const values = Object.keys(t.margin)
        .map(Number)
        .sort((x, y) => x - y)
        .map(
          (m) =>
            '<li><span>' +
            (m > 0 ? '+' : '') +
            m +
            '</span><b>' +
            fmt(t.margin[m]) +
            ' games</b><span>' +
            percent(t.margin[m] / t.n) +
            '</span></li>',
        )
        .join('')
      show(
        'Outcome counts',
        '<p>' +
          fmt(t.n) +
          ' trials · Seed ' +
          a.seed +
          '</p><ol>' +
          totals +
          '</ol><h3>' +
          name(s, 0) +
          ' final margin</h3><ol tabindex="0">' +
          values +
          '</ol>',
      )
      break
    }
    case 'sources':
      show('Sources & model', sources(s))
      break
    case 'info': {
      const { current, baseline, list, idx, ref } = pick()
      const comparison =
        idx === ref
          ? ''
          : `<p>${list[idx][0]} · ${fmt(current.counts[0])} wins<br>${list[ref][0]} · ${fmt(baseline.counts[0])} wins</p>
        <p>The difference uses the exact counts before rounding. ${fmt(Math.abs(current.counts[0] - baseline.counts[0]))} wins out of ${fmt(current.n)} trials separate these scenarios.</p>`
      show(
        'Win probability',
        `${comparison}<p>Wins for ${name(s, 0)} divided by all simulations, including ties and unresolved games. The change is in percentage points (pp). The 95% Wilson interval estimates sampling error for the selected strategy. It does not include model uncertainty.</p><p>${note(s)}</p>`,
      )
      break
    }
    case 'close':
      dialog.close()
      break
    case 'match':
      match()
      break
    case 'swap':
      if (s.result !== -1) break
      dialog.close()
      swap(s)
      a.edited = false
      fresh()
      refresh()
      break
    case 'edit':
      edit()
      break
    case 'fourth':
      edit(true)
      break
    case 'settings':
      adjust()
      break
    case 'reset':
      a = sessions[s.sport] = session(s.sport)
      refresh()
      break
    case 'restore':
      observed(s)
      a.edited = false
      fresh()
      refresh()
      break
    case 'seed':
      seed()
      break
    case 'run':
      if (w) {
        stop()
        a.paused = true
        update()
      } else if (a.paused) run(true)
      else {
        a.seed = (a.seed + 1) >>> 0
        fresh()
        refresh()
      }
      break
    case 'next':
      play(false)
      break
    case 'finish':
      play(true)
      break
    case 'undo':
      undo()
      break
    case 'back':
    case 'replayGame':
      if (a.origin) {
        const calls = a.choices
        a.state = structuredClone(a.origin)
        fresh()
        if (b.id === 'back') refresh()
        else play(true, calls)
      }
      break
  }
})
app.addEventListener('input', (e) => {
  const input = e.target as HTMLInputElement
  if (input.id === 'second' && a.state.sport === 'tennis') {
    a.state.second = input.valueAsNumber / 100
    a.edited = true
    $('output[for=second]').textContent = percent(a.state.second)
    run()
  }
})
app.addEventListener('change', (e) => {
  const input = e.target as HTMLSelectElement
  if (input.id === 'scene' && +input.value >= 0) resetScene(+input.value)
  if (input.id === 'count') {
    a.count = +input.value
    run()
  }
})
render()
run()

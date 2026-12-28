import { rosters, type State } from './engine.ts'
import { links, football, basketball, baseball, tennis } from './data.ts'
import { hoops, paceOf } from './basketball.ts'
import { chances } from './football.ts'
import { breaker, deciding } from './tennis.ts'
import { other } from './core.ts'
export const percent = (p: number) => (Math.round(1000 * p) / 10).toFixed(1) + '%'
export const label = (s: State, i: number) => rosters[s.sport][s.ids[i]].name
export const name = (s: State, i: number) =>
  s.sport === 'tennis' || s.sport === 'baseball' ? label(s, i).split(' ').at(-1)! : label(s, i)
export const season = (s: State) =>
  s.sport === 'tennis'
    ? s.ids[0] < 2
      ? 'Wimbledon final · Jul 14, 2024'
      : 'US Open final · Sep 7, 2024'
    : s.sport === 'basketball'
      ? 'NBA · 2023–24 regular season'
      : s.sport === 'football'
        ? 'NFL · 2024 regular season'
        : 'MLB · 2024 regular season'
export const note = (s: State) =>
  s.sport === 'tennis'
    ? 'Conditional replay of one match. These rates include points from the entire final.'
    : s.sport === 'basketball'
      ? 'Offense only. Both teams play at a shared pace.'
      : s.sport === 'football'
        ? 'Regulation only. Ties count separately.'
        : 'Team hitting only. Pitchers, park and handedness are omitted.'
const link = (url: string, text: string) =>
  `<a href="${url}" target="_blank" rel="noopener noreferrer">${text} ↗</a>`
const residual = (actual: number, mean: number) =>
  `Observed ${actual.toFixed(2)} · simulated ${mean.toFixed(2)} (${(mean - actual).toFixed(2)} per game)`
export function sources(s: State) {
  const facts = s.ids
    .map((id, i) => {
      let body = ''
      switch (s.sport) {
        case 'tennis': {
          const t = tennis[id],
            total = t.firstIn + t.secondA
          body = `First serves in ${t.firstIn}/${total} · first won ${t.first}/${t.firstIn} · second won ${t.second}/${t.secondA}. Combined ${t.first + t.second}/${total} (${percent((t.first + t.second) / total)}).`
          break
        }
        case 'basketball': {
          const t = basketball[id],
            h = hoops[id]
          body = `${t.poss} estimated possessions · ${t.ppg} points · field goals ${t.fg}/${t.fga} · threes ${t.three}/${t.threeA} · free throws ${t.ft}/${t.fta} · ${t.tov} turnovers · ${t.orb} offensive rebounds per game.<br>Calculated twos ${percent(h.two)} · threes ${percent(h.three)} · three share ${percent(h.share)}.<br>${residual(t.ppg, [122.44, 117.02, 114.03, 114.16][id])}`
          break
        }
        case 'football': {
          const t = football[id]
          body = `Rush + pass TDs ${t.rush} + ${t.pass} · allowed ${t.oppRush} + ${t.oppPass}. Field goals ${t.fg}/${t.fga} · allowed ${t.oppFG}/${t.oppFGA}. Third downs ${t.third}/${t.thirdA} · fourth downs ${t.fourth}/${t.fourthA}. ${link(t.url, 'Team statistics')}`
          break
        }
        case 'baseball': {
          const t = baseball[id]
          body = `${t.hits} hits in ${t.ab} at-bats · ${t.bb} walks · ${t.runs} runs. Of ${t.ab + t.bb} modeled appearances, ${t.hits - t.doubles - t.triples - t.hr} singles · ${t.doubles} doubles · ${t.triples} triples · ${t.hr} home runs · ${t.ab - t.hits} outs (includes ${t.so} strikeouts).<br>${residual(t.runs / 162, [4.98, 4.84, 4.4, 4.38][id])}`
        }
      }
      return `<h3>${label(s, i)}</h3><p>${body}</p>`
    })
    .join('')
  let model = '',
    source = ''
  if (s.sport === 'tennis') {
    const urls = links.tennis[Math.floor(s.ids[0] / 2)]
    source =
      'Single-match counts · ' + link(urls[0], 'Tennis Majors') + ' · ' + link(urls[1], 'RotoWire')
    model = `Serve points are independent. Weight each conditional win rate by how often the first serve lands in or misses. Double faults are already second-serve losses. The scenario applies ${percent(s.second)} to ${name(s, 0)}’s second serve.<br>Advantage games, best of ${s.ids[0] < 2 ? 'five' : 'three'} sets. At 6–6 play to seven, or ten in a deciding set, always by two. Service rotates 1–2–2. Cap at 500 breaker points. ${link('https://assets.tenniscanada.com/production/PDFs/RULES-OF-THE-COURT-2024.pdf', 'Tennis Canada · 2024')} · ${link('https://ausopen.com/articles/news/guide-scoring-tennis', 'Grand Slam rule')}`
  }
  if (s.sport === 'basketball') {
    source = 'Rounded per-game averages over 82 games · ' + link(links.basketball, 'StatMuse')
    model = `Divide non-three makes by non-three attempts for twos. Three share is 3PA / FGA. Estimate two-shot trips as possessions − FGA + offensive rebounds − turnovers. Assign remaining attempts as one bonus free throw on a fraction of makes. This reconciles the totals, but the bonus frequency is an assumption. A miss continues with ORB / missed FGA if time permits. The shot call affects the first attempt only. Free throws and turnovers can replace it.<br>Possession time varies around 1,440 / (pace − 1) seconds to allow for plays cut short by the horn. Average source pace ${paceOf(s.ids).toFixed(2)}. Four 12-minute periods, then up to eight five-minute overtimes. Two-shot trips, clock rounding, missing free-throw rebounds and pace explain some scoring differences. ${link('https://cdn.nba.com/manage/2026/01/Official-2025-26-NBA-Playing-Rules.pdf', 'NBA timing')}`
  }
  if (s.sport === 'football') {
    const o = chances(s)
    source = 'Official team totals · 17 games each'
    model = `Each drive averages the offense and opponent’s allowed rushing plus passing TDs and made field goals, divided by 17 × 10.5 assumed drives. Exclude defensive and return scores. Count TDs as seven. Empty drives also change field position. Short fields raise scoring by 1.6% relative per yard beyond the 30. Time pressure reduces scoring.<br>Season fourth-down and kick samples are not distance splits. Assumed changes per yard are −4.5 pp beyond 2 to go and −1.2 pp beyond 40 kick yards, plus −2.2 pp past 52, scaled by sensitivity. Kicks over 70 are modeled misses. Current go ${percent(o.go)} · kick ${percent(o.kick)}. Go, kick and punt take 6, 5 and 9 seconds. Punts net 35–50 yards before touchbacks. Drives take 95–248 seconds, truncated at each half. No timeouts or overtime. ${link('https://operations.nfl.com/the-rules/nfl-rulebook/', 'NFL rulebook')}`
  }
  if (s.sport === 'baseball') {
    source = 'Regular-season counts · 162 games each · ' + link(links.baseball, 'MLB hitting')
    model = `Singles equal hits minus extra-base hits. Divide by AB + BB, excluding sacrifices and hit-by-pitch. Outs include strikeouts. With fewer than two outs, assume one in four non-strikeout outs advances all runners one base. Walks force runners. Hits advance all runners by the hit length. Aggressive running sends a runner who would stop at third home 72% of the time, with 88% success. The policy applies to both teams. No steals or double plays. The home team can walk off. Start each extra half with a runner on second and stop after 18 innings. ${link('https://www.mlb.com/glossary/rules/designated-runner', 'Automatic runner')}`
  }
  return `<p>${season(s)}<br>${source}</p>${facts}${['basketball', 'baseball'].includes(s.sport) ? '<p>Calibration uses the original pairs, 10,000 complete games each at seed 2024, default pace or aggressive running, including extra periods. Rounded differences are shown above.</p>' : ''}
  <h3>Model assumptions</h3><p>${note(s)} ${model}</p>
  <h3>Reading the results</h3><p>All game situations and player positions are illustrative. Every comparison restarts from the same state and trial seeds. Win percentages include all trials. Unresolved trials receive no winner. The 95% Wilson interval measures sampling uncertainty only. Scoring margins and mean remaining runs use resolved games. Cap each game at 3,000 events.</p>
  <p>Selected facts checked December 28, 2026. Source publishers retain rights to their pages. No live data or pregame forecasts.</p>`
}

// Describe the immediate trade-off rather than inferring a cause from the sampled margin.
export function guidance(s: State) {
  const actor = name(s, s.turn),
    gap = s.score[other(s.turn)] - s.score[s.turn]
  switch (s.sport) {
    case 'basketball':
      if (s.period >= 4 && s.time <= 24) {
        if (gap === 2)
          return 'A two ties it. A three takes the lead. A foul or turnover can replace the shot.'
        if (gap === 3) return 'A three ties it. A two leaves another point to find before the horn.'
        if (gap === 0)
          return 'Either make breaks the tie. A level score at the horn sends play to overtime.'
        if (gap > 3)
          return 'A single field goal cannot erase this deficit. Try a faster pace or an earlier start.'
      }
      return gap > 0
        ? 'The call changes one attempt. Raise three-point share in Adjust to change the rest of the game.'
        : 'The shot call lasts one attempt. Edit pace to give both sides more or fewer possessions.'
    case 'tennis': {
      const pointGap = s.points[s.turn] - s.points[other(s.turn)]
      if (breaker(s))
        return (
          'First to ' +
          (deciding(s) ? '10' : '7') +
          ', win by two. Service changes every two points after the opener.'
        )
      if (pointGap < 0 && s.points[other(s.turn)] >= 3)
        return (
          (deciding(s) && s.games[other(s.turn)] >= 5 && s.games[other(s.turn)] > s.games[s.turn]
            ? 'Match'
            : 'Break') +
          ' point against ' +
          actor +
          '. ' +
          (pointGap === -1 ? 'Win this point to reach deuce.' : 'One more lost point costs the game.')
        )
      if (s.points.every((n) => n === 3))
        return 'Deuce. Two straight points win the game. Splitting them returns play to deuce.'
      return (
        'Only ' + name(s, 0) + '’s second serves change. The original rate comes from this final alone.'
      )
    }
    case 'football':
      if (!s.fourth)
        return 'Each step plays a drive. Choose fourth down to test a single call before the next drive.'
      if (117 - s.yard > 70) return 'Beyond modeled kick range.'
      if (s.period === 4 && s.time <= 6) return 'A conversion alone may run out the clock.'
      if (gap === 3) return 'A field goal ties it. Ties stay separate.'
      if (gap > 3) return 'A field goal leaves a deficit.'
      if (gap > 0) return 'A field goal takes the lead.'
      return 'A failed try gives up the ball here.'
    case 'baseball':
      if (s.outs === 2) return 'An out ends the half. A walk forces only connected runners.'
      if (s.inning >= 9 && s.turn === s.home && gap === 0)
        return 'One run wins immediately for the home team.'
      if (s.bases === 7) return 'A walk forces in a run.'
      if (s.bases & 2) return 'An aggressive runner can score from second on a single.'
      return s.inning > 9
        ? 'Each extra half starts with a runner on second.'
        : 'Hits can move runners. Walks move only forced runners.'
  }
}

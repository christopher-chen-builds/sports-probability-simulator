# Inputs and model limits

Selected facts retrieved and checked December 28, 2026. The [typed records](../src/data.ts) hold the counts and published averages. **Sources & model** shows the two participants’ original values beside the experiment. Matchups use historical participants. Scores, time remaining, possession, player positions and strategy changes are hypothetical.

## Basketball

[StatMuse, 2023–24 NBA regular season](https://www.statmuse.com/nba/ask/possessions-per-game-nba-teams-2024) reports rounded per-game figures and estimated possessions over 82 games per team. The pairs are Boston–Dallas and New York–Denver. [NBA Rule 5](https://cdn.nba.com/manage/2026/01/Official-2025-26-NBA-Playing-Rules.pdf) describes regulation and overtime timing. The link points to a later rulebook with the same period lengths.

- Two accuracy = (FGM − 3PM) / (FGA − 3PA). Three share = 3PA / FGA. Three accuracy = 3PM / 3PA.
- Estimate possession-ending foul trips as possessions − FGA + ORB − TOV. Weight turnovers, field attempts and two-shot trips by TOV, FGA and that remainder. Assign leftover free throws to made baskets with probability (FTA − 2 × trips) / FGM. This is a bookkeeping assumption that reconciles aggregate attempts. It cannot identify actual foul sequences. An offensive rebound continues the possession with probability ORB / (FGA − FGM) if enough time remains. Free throws use FTM / FTA. No separate second-chance points are added.
- Use the mean pace of the two offenses. Possession seconds equal 1,440 / (pace − 1) times a uniform factor from 0.55 to 1.45, rounded and truncated at the horn. The subtraction offsets about half a partial possession per quarter across both teams. The call affects only the first field attempt of this possession. Shot mix and accuracy adjustments affect the first listed team. Four 12-minute quarters can lead to eight five-minute overtimes.

## Tennis

| Final | Observed serve points won | Cross-check |
| --- | --- | --- |
| [Wimbledon, July 14, 2024](https://www.tennismajors.com/matches/atp/wimbledon/carlos-alcaraz-vs-novak-djokovic-5) | Carlos Alcaraz 67/95, Novak Djokovic 59/101 | [RotoWire](https://www.rotowire.com/tennis/match-stats/carlos-alcaraz-vs-novak-djokovic-2024-07-14-2427543) |
| [US Open, September 7, 2024](https://www.tennismajors.com/matches/regional/us-open/jessica-pegula-vs-aryna-sabalenka-2) | Jessica Pegula 43/85, Aryna Sabalenka 46/82 | [RotoWire](https://www.rotowire.com/tennis/match-stats/jessica-pegula-vs-aryna-sabalenka-2024-09-07-2444171) |

Serve-in probability is first serves in divided by all service points. Weight first- and second-serve win fractions by the probabilities of making and missing the first serve. Second-serve losses already include double faults. The two in-game examples add ten percentage points to the first player’s second-serve rate. Restore the observed rate for a conditional replay. These small samples include the entire match.

The [2024 rules](https://assets.tenniscanada.com/production/PDFs/RULES-OF-THE-COURT-2024.pdf) and [Grand Slam scoring guide](https://ausopen.com/articles/news/guide-scoring-tennis) describe advantage games and tiebreaks. At 6–6, serve once, then twice per turn. Play to seven or to ten in a deciding set, winning by two. The men’s final is best of five, the women’s best of three. A breaker still tied or unfinished after 500 points is unresolved.

## American football

Use 17 regular-season games in 2024 for each of [Kansas City](https://www.chiefs.com/team/stats/2024/reg), [Philadelphia](https://www.philadelphiaeagles.com/team/stats/2024/reg), [Buffalo](https://www.buffalobills.com/team/stats/2024/reg) and [Baltimore](https://www.baltimoreravens.com/team/stats/2024/reg). The [NFL rulebook](https://operations.nfl.com/the-rules/nfl-rulebook/) is a rolling reference for game timing. Only regulation is simulated.

For touchdowns, average rushing plus passing scores and opposing rushing plus passing scores allowed. Exclude defensive and return touchdowns. Average made field goals with the opponent’s allowed makes. Divide each average by 17 × 10.5 assumed possessions. A touchdown counts as seven. A drive lasts 95–248 seconds before the half boundary. Field position shifts the scoring multiplier by 0.016 per yard relative to the offense’s 30. Short clocks reduce it further.

Fourth-down success starts at fourth conversions / attempts. Subtract 4.5 percentage points per yard relative to two yards to go. Kick success starts at field goals made / attempted. Estimate kick yards as distance to goal plus 17. Subtract 1.2 points per yard relative to 40 and an additional 2.2 per yard above 52. Adjust the multiplier from zero to two to test sensitivity. Bound conversion rates to 2–98% and kicks to 1–99%, with no makes over 70 yards. These are assumptions applied to season-wide samples. Third-down totals provide context only.

A conversion gains the required distance plus zero to five yards. Failure turns the ball over at the line. Punts travel 35–50 yards before touchbacks. Go, kick and punt consume six, five and nine seconds respectively. Later possessions use the drive model. No timeouts, return scores or overtime.

## Baseball

[MLB team hitting, 2024 regular season](https://www.mlb.com/stats/team/2024) supplies 162 games per club for the Yankees–Dodgers and Mets–Orioles pairs. Singles = hits − doubles − triples − home runs. Divide each event count by AB + BB. Outs = AB − hits, including strikeouts. On outs before the third out, runners move one base with probability 0.25 × (1 − SO / (AB − H)). Only non-strikeout outs can advance runners. The one-in-four rate is a scenario assumption, not a measured split. This omits hit-by-pitch, sacrifices, errors, steals, double plays, park, pitchers and handedness.

A walk forces only connected runners. Conservative runners advance the hit length. Aggressive runners who would reach third try for home 72% of the time and succeed 88% of the time. Both teams use the chosen policy. Third outs clear the bases. The home side can skip its last turn or win on a walk-off. Each extra half starts with the [automatic runner](https://www.mlb.com/glossary/rules/designated-runner) at second. A tie after 18 innings is unresolved. Expected remaining runs count the batting team’s additional runs through the end of resolved games.

## Calibration and uncertainty

Run `npm run calibrate` to repeat 10,000 games per original pair from the start, seed 2024, with the first team opening and the second team at home in baseball. Basketball uses the mean pace and observed mix. Baseball uses aggressive running. Differences use unrounded means. The football reference is an offensive scoring proxy of seven per offensive touchdown plus three per field goal.

| Team | Season or proxy | Simulated | Difference per game | Matchup benchmark | Residual |
| --- | ---: | ---: | ---: | ---: | ---: |
| Boston | 120.60 | 122.44 | +1.84 | 122.01 | +0.43 |
| Dallas | 117.90 | 117.02 | −0.88 | 116.55 | +0.47 |
| New York | 112.80 | 114.03 | +1.23 | 113.70 | +0.32 |
| Denver | 114.90 | 114.16 | −0.74 | 113.99 | +0.17 |
| Yankees | 5.03 | 4.98 | −0.05 | 5.03 | −0.05 |
| Dodgers | 5.20 | 4.84 | −0.36 | 5.20 | −0.36 |
| Mets | 4.74 | 4.40 | −0.34 | 4.74 | −0.34 |
| Orioles | 4.85 | 4.38 | −0.48 | 4.85 | −0.48 |
| Kansas City | 22.53 | 20.52 | −2.01 | 19.85 | +0.67 |
| Philadelphia | 26.76 | 23.83 | −2.93 | 23.12 | +0.72 |
| Buffalo | 29.76 | 26.29 | −3.47 | 25.47 | +0.82 |
| Baltimore | 29.41 | 25.64 | −3.77 | 24.91 | +0.73 |

The matchup benchmark scales basketball points by shared pace divided by team pace. Football averages the scoring proxy with the opposing defense’s corresponding allowance. Baseball keeps the season average because the model has no opposing pitching data. Residual equals simulated mean minus matchup benchmark.

Clock rounding, overtime and foul assumptions affect basketball. Baseball still runs low, especially for the home teams, who sometimes skip the ninth. The drive clock and field position contribute to football’s remaining differences. Season schedules differ from fixed matchups. These checks measure internal consistency with selected inputs, not out-of-sample predictive accuracy.

The worker uses a deterministic 32-bit generator with a separate stream per trial index. It caps each game at 3,000 events. Outcomes include ties and unresolved cases in the denominator. The margin chart groups the tails and excludes unresolved cases. A Wilson interval describes simulation noise for the selected win rate. It does not quantify the uncertainty of the difference or of historical inputs.

## Rights and notices

The repository contains selected numerical facts, original diagrams and original explanatory text. Publishers retain rights to their pages. Names identify historical participants. No endorsement is implied.

The build copies unmodified Latin web fonts and their full SIL Open Font License 1.1 notices from the pinned font packages. Manrope is copyright 2018 The Manrope Project Authors. Barlow Condensed is copyright 2017 The Barlow Project Authors. Keep both license files alongside the fonts when distributing the build. Development tools remain subject to the licenses in their packages.

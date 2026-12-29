# Sports Probability Simulator

Boston has the ball, trails by two and has five seconds left. Is a three worth the risk? Switch the shot call to compare two ways to finish the same game.

![Boston trails Dallas 106–108 with five seconds left. The selected three produces a 39.1% win rate, up 4.4 percentage points from a two.](docs/desktop.png)

## Run locally

Use Node.js 24 or newer, npm and Python 3. The browser tests use an installed Google Chrome.

```sh
npm ci --ignore-scripts
npm run build
npm run preview
```

Open the loopback address printed by the preview command. The static site in `dist/` works under a subdirectory. The worker requires HTTP. No runtime packages, account, external data requests or environment variables are needed.

## Reproduce a result

Choose **Basketball → Reset**. The hypothetical final possession uses the [2023–24 regular season](docs/sources.md), Boston on offense at 106–108, 0:05 left in Q4, seed 2024 and 10,000 trials. **Shoot 3** wins 3,905 games, compared with 3,465 for **Shoot 2**. The difference is 4.40 percentage points. The three’s 95% Wilson interval is 38.1–40.0%. That measures Monte Carlo noise only.

Select the matchup to change teams or swap sides. **Edit state** changes the scoreboard. **Adjust** changes the model. The seed button repeats a batch, while **Run again** increments the seed. Choose a row in **Scenario comparison** to apply that alternative. Tap a margin bar or use the arrows to read the exact outcome count.

Play one event or finish a game to open its score trace. **Undo last play** restores the previous decision and random sequence so you can try a different call. Each sport keeps its own session until the page reloads.

## How it works

A dedicated worker gives each scenario the same sequence of trial seeds. Each trial starts at the current state and steps until a winner, regulation tie or explicit cap. Pausing preserves completed chunks. Edits discard stale worker messages. Percentages count all trials, including unresolved games.

- [Basketball](docs/basketball.png) models turnovers, shots, two-shot foul trips, offensive rebounds and overtime. Rates are offense-only.
- [Tennis](docs/tennis.png) uses conditional serve results with advantage scoring and a deciding ten-point breaker. Match-derived inputs describe the observed final and cannot predict it beforehand.
- [American football](docs/football.png) compares go, kick and punt before switching to a drive model. Distance adjustments are assumptions. Ties stand after regulation.
- [Baseball](docs/baseball.png) tracks forced advancement, walk-offs and the automatic runner. Team hitting omits park and pitching effects.

See the [input ledger, calibration and bounds](docs/sources.md), [mobile view](docs/mobile.png) and [share image and caption](docs/portfolio.md).

## Verify

```sh
npm run validate
npm test
npm run calibrate
npm run build
npm run browser
```

The Python check recalculates source fractions and event totals. The model tests include an analytic deuce fixture, seed identity and end-of-game cases. Calibration prints observed and modeled scoring for each original pair. Browser checks cover all sports, local requests, keyboard input, accessibility and responsive layout. To refresh the seven images, run `npm run browser -- --capture`.

An independent personal project by Christopher Chen. [MIT license](LICENSE) for original work. See [third-party notices](docs/sources.md#rights-and-notices).

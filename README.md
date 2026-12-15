# Bank Advisor

A live scorekeeper and Bank or Roll advisor for 2–12 players and 15 rounds. The model runs locally in the browser. Open [public/index.html](public/index.html) offline after downloading the repository, or serve the public directory with `python -m http.server 8080 --directory public`.

## Playing

Start a new game or edit the current position. Your seat comes first. Enter scores including points already banked. Log each pair of dice. During the first three rolls a seven adds 70, and doubles count at face value. After that, a seven ends the round and doubles double the pot.

Read the recommendation before players announce their simultaneous choices. Mark each player who banks. Everyone who banks receives the full pot, which stays available to the others. Log the remaining rolls and advance to the next round. Undo reverses the most recent event. The app stores the game in local browser storage. It does not send player names or scores to a server.

### Analytics and privacy

The two production hosts, `bank.korsos.com` and `bank-advisor.vercel.app`, use Vercel Web Analytics. Offline copies, local development and preview hosts skip analytics. Global Privacy Control and Do Not Track also disable it. The app removes URL query strings and fragments from the URL it reports.

In addition to visits and page views, the app sends three milestones. [Vercel custom events](https://vercel.com/docs/analytics/custom-events) require a supported plan. The only custom property is `players`, the table size at that milestone. Names, scores, rolls, recommendations and game history stay on the device.

| Event | First occurrence in a saved game |
|---|---|
| Game Started | A roll is logged or a position with rolls is saved |
| Recommendation Shown | The advisor can make its first Bank or Roll recommendation |
| Game Completed | Round 15 ends, including by a bust |

The app stores milestone flags with the game so that undo and reload do not resend events. New game resets them. An edited position can skip milestones, so these counts describe usage, not win rates.

### Adapt to early banking

At four-player tables, New game and Edit game include an **Adapt to early banking** switch. It defaults to on. Turn it off to use the original Bank Plus policy, especially if opponents tend to adjust to the standings. Other table sizes always use Bank Plus.

The correction looks at banked pots of 260 points or less, the number of rolls players waited and whether their history is consistent with a fixed threshold. It activates with evidence for one or two opponents and leaves the base policy unchanged when none or all three qualify. Unknown bank amounts are skipped. Changing a name resets that seat’s history. Editing the round number clears history.

## Simulation results

The target matchup has one advisor, a four-player specialist and two opponents independently drawn from a mixture of pot thresholds, fixed waits and score-aware rules. Results below use 60,000 games per advisor with the same dice and scripted opponents. Winners split one point on ties.

| Advisor | Advisor share | Specialist share | Advisor lead |
|---|---:|---:|---:|
| Bank Plus | 29.70% | 38.22% | −8.51 pp |
| Adaptive | 31.31% | 29.87% | +1.44 pp |

The advisor’s own share increased by 1.60 percentage points (approximate paired 95% interval +1.19 to +2.02). The lead over the specialist increased by 9.96 points. Most of that change came from fewer specialist wins. In 30,000 games with both advisors seated together and two mixed opponents, Adaptive scored 32.35% and Plus scored 24.81%.

| Two other opponents alongside the specialist | Games per version | Plus | Adaptive |
|---|---:|---:|---:|
| Fixed pot thresholds from 40 to 400 | 12,000 | 30.49% | 31.48% |
| Fixed waits of one to eight risky rolls | 12,000 | 31.27% | 32.62% |
| Different mix of thresholds, waits and score-aware rules | 18,000 | 30.25% | 30.84% |
| High fixed thresholds | 15,000 | 37.61% | 37.10% |
| Reactive mix | 15,000 | 39.44% | 36.83% |

Against three mixed scripted players without the specialist, the scores were 61.93% and 61.87%, effectively tied. This is a targeted change. Human performance is unknown. See [holdout.json](holdout.json) for uncertainty and all tests. Each half field is an approximate 95% half-width for Monte Carlo sampling with the trained policies fixed.

## Training and verification

The checkpoint combines a shared Deep Sets Double DQN with decision layers trained on paired Bank and Roll continuations. These base weights are supplied. The new four-player adjustment was fit with 56 generations of mirrored policy search over 32 coefficients, using 677,600 simulated games and matched randomness within each generation. Its training objective weights the specialist matchup, competition with Plus and play against scripts. The final selection maximized the advisor’s own first-place share in the target matchup on fresh validation games. The adjustment only observes public game state. It has no access to simulator opponent identities.

Use Python 3, NumPy, Node.js and a C++17 compiler. Run in the repository root. The static Vercel deployment serves only public/. The HTML is self-contained and already includes the weights.

```sh
bash compile.sh
python build.py
python check.py
python evaluate.py baseline
python evaluate.py current
```

For optional browser checks, install Playwright and Chromium at /usr/bin/chromium. Run `python ui/test_sizes.py`, `python ui/test_live.py` and `python ui/test_analytics.py`. The analytics test intercepts all requests locally.

To repeat adjustment training in a fresh copy after compiling, run the commands below, then rebuild and repeat the verification commands. Training overwrites local checkpoints and may vary by CPU and numerical libraries.

```sh
python train.py
python gates.py
python select_edge.py
```

The source templates live in ui/ and inference.js. After editing them, run `python build.py` and commit public/index.html with the changes.

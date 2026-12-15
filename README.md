# Bank Advisor

**[Open Bank Advisor](https://bank.korsos.com/)** · 2–12 players · 15 rounds · No account or install required

Bank Advisor keeps score while you play the dice game **Bank** with two real dice. Enter each roll on a phone or laptop. The app tracks the shared pot and everyone's scores, then recommends **Bank** or **Roll** for the first player in the list.

The choice is whether to lock in the pot now or risk losing it for a chance to earn more. The advisor uses a model trained on simulated games to decide which move gives you a better chance of finishing first. The same pot can call for different moves depending on the standings, who's still playing and how many rounds remain.

## An example from the last round

You have **800 points**. Jules leads with **960**. Everyone else has banked, and the pot is **160**.

- **Bank** and you tie Jules at 960.
- **Roll** and a seven costs you the round. Every other roll puts you ahead if you bank next. With two fair dice, that's a **5 in 6 chance of winning outright**.

![Bank Advisor recommends Roll in round 15 with 160 in the pot and all three opponents banked.](docs/bank-advisor.png)

Say the next roll is a 2 and a 3. The pot grows to 165. Now the advisor says **Bank** because 965 wins the game.

## Play at the table

1. Choose **New game**, enter the names and put yourself first. Already playing? Choose **Edit game** and enter the round, roll count, pot and current scores. Include any points already banked this round.
2. Roll two dice together and select one face in each row. The button previews the new pot or warns of a bust. Tap it to log the roll. On a keyboard, type both numbers and press Enter.
3. After the three opening rolls, read the recommendation before anyone announces their decision. Tap the recommendation label to see the odds for the next roll.
4. Tap **Bank** beside each player who cashes out. Keep logging rolls for everyone still in. The last pair appears beside the roll count. Tap **Undo** or press **Z** to reverse a mistake.

### Rules used here

Everyone starts each round with a shared pot of zero. For the first three rolls, add the dice to the pot. A seven adds 70 points, and doubles count at face value.

From the fourth roll on, a seven ends the round and unbanked players earn zero for that round. Doubles double the pot. Other rolls add their sum. A player who banks scores the full pot and sits out for the rest of the round. The pot stays intact for everyone else. The round also ends when everyone banks. Highest score after 15 rounds wins.

## How the advisor decides

One reinforcement learning model handles every table size. It compares banking and rolling using the pot, the stage of the game, the scores and which players have banked. An explicit final-round rule handles cases like the tie above, where the outcome of banking is known. For less clear-cut decisions, the recommendation is an estimate. Its accuracy depends in part on how the other players behave.

The model runs in your browser. To use it offline, download this repository and open [public/index.html](public/index.html). The file includes the trained model. You can also serve it locally with `python -m http.server 8080 --directory public`.

### Adapt to early banking

At four-player tables, New game and Edit game include an **Adapt to early banking** switch. It defaults to on. Turn it off to use the original Bank Plus policy, especially if opponents tend to adjust to the standings. Other table sizes always use Bank Plus.

The correction looks at banked pots of 260 points or less, the number of rolls players waited and whether their history is consistent with a fixed threshold. It activates with evidence for one or two opponents and leaves the base policy unchanged when none or all three qualify. Unknown bank amounts are skipped. Changing a name resets that seat’s history. Editing the round number clears history.

## Simulation results

These tests measure how often each advisor finishes first. Bank Plus is the base model. Adaptive adds the early-banking adjustment. Each plays against a model trained specifically for four players (the specialist) and two simulated opponents that use pot thresholds, fixed waits or score-aware rules. Results below use 60,000 games per advisor with the same dice and scripted opponents. Winners split one point on ties.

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

## Analytics and privacy

The two production hosts, `bank.korsos.com` and `bank-advisor.vercel.app`, use Vercel Web Analytics. Offline copies, local development and preview hosts skip analytics. Global Privacy Control and Do Not Track also disable it. The app removes URL query strings and fragments from the URL it reports.

In addition to visits and page views, the app sends three milestones. [Vercel custom events](https://vercel.com/docs/analytics/custom-events) require a supported plan. The only custom property is `players`, the table size at that milestone. Names, scores, rolls, recommendations and game history stay on the device.

| Event | First occurrence in a saved game |
|---|---|
| Game Started | A roll is logged or a position with rolls is saved |
| Recommendation Shown | The advisor can make its first Bank or Roll recommendation |
| Game Completed | Round 15 ends, including by a bust |

The app stores milestone flags with the game so that undo and reload do not resend events. New game resets them. An edited position can skip milestones, so these counts describe usage, not win rates.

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

The source templates live in `ui/` and `inference.js`. After editing them, run `python build.py` and commit `public/index.html` with the changes.

The favicons, home-screen icons and link preview are already in `public/`. To regenerate them after changing the header logo or dice artwork, run `node ui/export-brand.mjs` after the HTML build. This optional step uses Inkscape, ImageMagick 7 and the Liberation Sans font.

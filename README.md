# Harbor Cup — five-a-side football

[![make.fun bounty](https://make.fun/api/badge/best-soccer-game-20261207-1600)](https://make.fun/bounty/best-soccer-game-20261207-1600) [![game](https://make.fun/api/badge/game/best-soccer-game-20261207-1600)](https://make.fun/bounty/best-soccer-game-20261207-1600) [![built with make.fun](https://make.fun/api/badge/built-with-make-fun)](https://make.fun)

A full five-a-side soccer game built for the [make.fun "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600) ($100). Ember Coast in orange meet Northlight in blue on the harbor pitch — two minutes on the clock, and the side with more goals takes the cup. The crowd rises out of its seats every time the net ripples.

## Play it

```bash
node serve.ts
# open http://localhost:8080 in a desktop browser
```

- **WASD / Arrow keys** — run with the highlighted player
- **Shift** — sprint (burns stamina; a tired player runs slower)
- **X or left click** — pass to the teammate you are facing, or toward the mouse
- **Z, Space, or right click** — shoot for the far corner; the ball climbs and dips
- **Enter** — kick off · **R** — play again after full time
- **P** — penalty shootout from the title screen · **1 / 2 / 3** — Easy / Normal / Hard difficulty for the shootout

You always steer the Ember player carrying the ball — or, when it is loose, the Ember player closest to it. Your teammates keep a formation that shifts with the play, press when possession is lost, and make runs to support you. The opposition does the same, and each keeper guards his line, rushes loose balls, and beats shots back into play.

## Inside the match

- The whole game: kickoff, a two-minute clock, goals with a crowd roar and confetti, and a full-time whistle followed by the result and match stats (shots and passes).
- Real choices: pick the best-placed teammate to pass to, press and tackle, aim for the corners, and treat sprinting as a decision — stamina runs out.
- The feel of it: passes that travel, shots that lift over the keeper and drop under the bar, a ball with a motion trail and a shadow that shrinks as it climbs, and a crowd that jumps when a goal goes in.
- Sound made live with WebAudio — kick, pass, whistle, crowd roar — with no audio files and no network requests.
- Screenshot presets that always render the same frame: `?shot=start`, `?shot=play`, or `?shot=end` (plus `?seed=N`) stage the title, mid-match, and full-time pictures used for the screenshots.

## Layout

- `game/index.html` — the page, one canvas
- `game/src/config.js` — pitch, teams, clock, and tuning numbers
- `game/src/random.js` — seeded random for replays and screenshots
- `game/src/input.js` — keyboard and mouse state
- `game/src/audio.js` — synthesized sounds
- `game/src/players.js` — squads, formation, stamina, movement
- `game/src/ball.js` — ball physics, rising shots, goal-line test
- `game/src/ai.js` — team brains: chase, support, keeper
- `game/src/match.js` — title, kickoff, play, goal, full time; score and clock
- `game/src/shootout.js` — penalty shootout: kicks, keeper dives, sudden death
- `game/src/crowd.js` — the stands, excitement, confetti
- `game/src/commentary.js` — the live ticker: kickoff, passes, shots, saves, goals, shootout kicks
- `game/src/render.js` — pitch, goals, players, ball, scoreboard, banners
- `game/src/shots.js` — deterministic screenshot presets
- `game/src/main.js` — boot and the game loop
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output and writes `dossier.json`
- `screenshots/` — three real renders of the game (title, mid-match, full time)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Build the hand-in

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Penalty shootout & difficulty

- **P** on the title screen — or open the game with `?mode=shootout` — starts a penalty shootout: five kicks a side, alternating, sudden death when level after five each.
- Shooting for Ember: **A** aims left, **D** aims right, **W/S** centre, **Z** shoots. Keeping against Northlight: **A/D** dive, **Z** lets them shoot — or wait out the second.
- The keeper reads the aim: a dive on the right side saves a little more than half the time, and the odds bend with difficulty — **1** Easy, **2** Normal, **3** Hard on the title screen (`?difficulty=easy|normal|hard` works too). Normal is the tuned match, unchanged.
- Full time now also shows possession, pass accuracy and shots on target, tracked across the match.

## Live commentary feed

- A minute-stamped ticker runs along the bottom of the pitch during play: kickoff, completed passes, tackles, shots, saves, goals, full time, and every kick of a penalty shootout get a line, with the flavor text rotating so the same call never reads the same twice in a row.
- Goals also flash a gold strip under the GOAL! banner naming the scorer, the minute, and the new score.
- A shootout kick lifts the crowd in proportion to the drama — a goal brings everyone to their feet, a save draws a gasp, a miss only a groan.
- The ticker never changes how a match plays: its flavor rotation runs on its own counter, never on the match random generator, and the screenshot presets stage a match with an empty feed, so `?shot=start/play/end` render exactly as before.

## Referral

Built with referral code `yppeq605`.

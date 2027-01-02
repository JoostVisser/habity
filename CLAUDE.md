# Habity

A habit tracker for the Pebble Round 2 (`gabbro`) and the Pebble Time 2 (`emery`): C on the watch
(`src/c/`), JavaScript on the phone (`src/pkjs/`, the settings page; `src/plugin/`, the script for the
complication, which runs apart, without `require` or timers). How the app is built is in
`docs/architecture.md`, and its decisions are in `docs/decisions/`.

- Message key numbers (`package.json`) are append-only: a number never moves and is never reused.
  A field with a value per slot has 16 numbers; everything below 10100 is retired.
- One build makes both watches' apps. What differs is chosen when compiling, with `PBL_ROUND` and
  `PBL_RECT`, in `screen`, the constants of `layout`, `month_layout` and `metrics`, and the font of
  `storage_error`: a change there needs both, and a look at both emulators.
- The backup's text is for good: an app reads every earlier version of it. Every new field or value raises
  the number in the text's first line. A newer app gives a field that an older text doesn't have its
  default; an older app says to update.
- A stored value keeps its meaning. A new colour goes at the end of `PALETTE`, on the watch and in
  `settings.js`: a habit is stored with its colour's place in it. It is a new value in the backup's text too.
- The complication's category, item, properties and `instanceId` (`package.json`, `src/plugin/index.js`) never change:
  watchfaces and users' choices refer to them.
- The app's UUID never changes: a new one starts without the user's habits. A build that deletes habits (demo
  habits) always has the demo app's UUID and name, set in the `wscript`.
- A message about a failure says what to do next.
- Anything the settings page starts on the watch ends with a notice on the watch, also when it is
  given up.

## Code

Code reads top to bottom: callers first, the helpers they call below them.

## Documentation

- **`docs/architecture.md`** describes the app as it is now. Update it in place when something changes.
- **Decision records** keep the significant choices and why they were made. Read the index and rules in
  `docs/decisions/README.md` before writing one. Never rewrite an accepted one: supersede it.
- **Rules for agents** go in this file.

## Branches and pull requests

- Run `just setup` once (installs the git hooks with prek; needs just, prek and Node). At commit they run
  file checks, gitleaks and actionlint, and at push `just test`. CI runs the commit hooks on all files, and
  gitleaks over the full git history.
- Push a feature branch and open a PR; the maintainer reviews and merges; agents never merge.
- Before opening a PR, get two independent reviews of `git diff origin/main...HEAD`, one after the other, each
  by a fresh agent that didn't write the change. Fix or answer every finding, and list them in the PR.
- PR titles and labels: `CONTRIBUTING.md`, "Pull requests". Releases: `docs/releasing.md`.
- PR descriptions follow `.github/pull_request_template.md`: only the summary and its table are open, the rest
  stays collapsed.

## Build and test

Commands (need the Pebble SDK): `just build|emulator|phone` (`phone` takes the phone's IP;
both installs build first) and `just emu-s1 <outdir>` (press sequence S1 on the emulator in a
timing build of Habity Demo, then `tools/hz-summary.mjs` on its log).
`just emulator-demo [days]` puts Habity Demo with demo habits there, beside Habity. All three
emulator commands take the Round 2's, or the Time 2's with `emery` as the last argument
(`emulator-demo 120 emery`). `just phone-demo <ip> [days]` and `just phone-dev <ip>` put
Habity Demo on the maintainer's watch, with demo habits (which replace those in Habity Demo) or without;
agents don't run any `phone` command. `just test` needs only just, Node, a C compiler and `unzip`; its
first run fetches the npm packages. It runs `main.c`, `motion.c`, `touch.c` and `moment.c` on a fake of the SDK: a new SDK
call in any of them needs its fake in `test/fakes`. That whole-app test (`test/main_host.c`) and the
layout tests run for both watches, with `BY_SHAPE` for a number that differs. For a screenshot
halfway through a tween, build with `TWEEN_MS=12000`; end with a plain `pebble build`. The project
layout is in `docs/architecture.md`.

CI (`.github/workflows/ci.yml`) runs `just test` in the job `test`, and `just build` in
`build`, which installs the SDK and keeps the built `habity.pbw` with the run for 7 days. It
also makes both builds of Habity Demo, checks the UUID and name of all three apps (`tools/check-app`), and
checks that the demo habits' log text (`HZ1 demo`) and one of its habits
(`No snooze`) are in neither the normal app nor `build-dev`'s, for both watches, nor in the normal
app's settings page.
A compile error or warning turns it red, except the kinds of warning the SDK lets through (such as an
unused variable or function): those only show in the build's output. On an SDK update, the versions, checksums and package date at the top of
`build` move together, and so do the versions that `CONTRIBUTING.md` repeats under "Building and
running". A new uv version there needs its new `checksum`.

Run every command that touches the emulator through `tools/emu-own` (emulators of
your own, no window), one session at a time per checkout, and end with `tools/emu-own --stop` once
no command still runs. Never the shared ones, which the maintainer uses to look; never `--vnc`,
`pebble kill` or `pebble wipe`. `tools/emu-own tools/emu-touch tap|hold|swipe …` plays a touch there
(a swipe over 2.5 s starts as a long press), on the Time 2's with `--emulator emery` before the gesture.

# Contributing

Bug reports and ideas are welcome as [issues](https://github.com/JoostVisser/habity/issues). For a bug, say
which watch you have and what you did.

How the app works and what it looks like: [docs/architecture.md](docs/architecture.md). Why it is built
this way: [docs/decisions/](docs/decisions/README.md).

## Setup

You need [just](https://just.systems), [prek](https://prek.j178.dev), Node, a C compiler and `unzip`, and to
build the app also the Pebble SDK (below). Then, once:

```sh
just setup    # installs the git hooks
just test     # runs all tests; needs no SDK
```

## AI use

| Rule | Detail |
|---|---|
| Name the model | AI is welcome. The PR names the tool and model that wrote the change; "None" is fine too. |
| Review before the PR | At least two independent reviews of the whole change, each by a reviewer that didn't write it: a fresh agent session or a person. The second one reads the change after the first one's fixes. Fix or answer each finding in the PR. CodeRabbit comes on top of these two. |
| Report only what ran | Say what you tested, and on which watch or emulator. Say what you couldn't run too. |
| Keep it short | A summary of a few sentences and a before/after table. The rest goes in the template's collapsed parts, in short lines. No real habits in screenshots or logs: use the demo habits (`just emulator-demo`). |

## Pull requests

- One topic per pull request. For a new feature, open an issue first.
- A pull request needs green CI and a review by Joost, who merges it.
- The title becomes a line in the release notes, so write it as a user would read it, without `feat:` or `fix:`.
  Good: "Change an earlier day from the month view". Bad: "fix: month view cursor state".
- A change that users don't notice gets the label `internal`, which leaves it out of the notes, as
  `dependencies` and `documentation` do. Joost sets the labels.
- Message key numbers in `package.json` never change and are never reused, and neither does the app's UUID:
  a new UUID starts without the user's habits.
- `CLAUDE.md` holds the other rules for the code. They are written for agents, and go for people too.

## Making a release

For Joost, or an agent he asks. Only Joost publishes, on GitHub and in the store.

1. A pull request raises the version: `npm version <version> --no-git-tag-version` changes `package.json` and
   `package-lock.json`. It gets the label `internal`.
2. After its merge, check out that commit of `main` with no local changes, run `just build`, and try the app.
3. Draft 2 to 6 highlights from the pull requests merged since the last tag, in users' words. Joost edits them.
4. Make a draft of the GitHub release with tag `v<version>`: the highlights above GitHub's generated list, and
   `habity.pbw` attached. The build names the file in `build/` after the checkout's folder: if it has another
   name, copy it to `habity.pbw` first.

   ```sh
   gh release create v<version> build/habity.pbw --draft --target <full commit SHA> \
     --title v<version> --notes-file <highlights file> --generate-notes
   ```

5. Joost publishes the release and uploads the same file to the store.

The first release has no earlier tag: its notes say in a few lines what Habity does. Leave out
`--generate-notes`. If `package.json` already has its version, skip step 1.

## Building and running

Needs the Pebble SDK. CI builds with pebble-tool 5.5.0 and SDK 4.44 (pinned in
`.github/workflows/ci.yml`, job `build`); to install the same versions here, with uv and Node:

```sh
uv tool install pebble-tool==5.5.0
pebble sdk install 4.44
```

```sh
just build                 # build, for both watches in one app file
just emulator              # build, then install on the Round 2's emulator
just emulator emery        # the same on the Time 2's
just phone 192.168.1.20    # build, then install on the watch paired with this phone
just test                  # Node tests and C host tests; needs no SDK
just emu-s1 build/s1       # press sequence S1 on the emulator with demo habits, log in build/s1/logs
just emulator-demo         # Habity Demo with demo habits on the emulator, beside Habity
just phone-demo 192.168.1.20  # the same on the watch paired with this phone
just phone-dev 192.168.1.20   # Habity Demo without demo habits, to try a new feature on that watch
```

The emulator commands (`emulator`, `emu-s1`, `emulator-demo`) are for Linux: they need `flock` and `/proc`.

**Habity Demo** is an app of its own, with its own UUID and name: it installs beside Habity and leaves Habity's
habits alone. `phone-demo` and `emulator-demo` replace the habits in Habity Demo, also ones you added there after
`phone-dev`; `phone-dev` keeps them. `phone-demo` and `emulator-demo` take a number of days, 60 to 1500 and 120
by default (docs/architecture.md, Demo data): `just phone-demo 192.168.1.20 900`. `emu-s1` and `emulator-demo`
also take `emery` as their last argument, for the Time 2's emulator: `just emulator-demo 120 emery`.

`emu-s1` measures frame times; its build is Habity Demo with new demo habits. For a
developer build by hand:

```sh
HABITY_TIMING=1 pebble build     # logs every frame (docs/architecture.md, Measuring frames)
TWEEN_MS=12000 pebble build      # slow tweens, to take a screenshot halfway
pebble build                     # the normal app again
```

With `tools/emu-own` in front (`tools/emu-own just emulator`), a command runs on
an emulator of this checkout's own, without a window; `tools/emu-own --stop` ends it and removes
its data. Agents always use it. Without it, commands use the shared emulators, one per platform, under the
`tools/emu-lock` lock.

## Target platforms

- **gabbro**, the Pebble Round 2: a round screen of 260 × 260 px.
- **emery**, the Pebble Time 2: a rectangular one of 200 × 228 px. The Pebble Time 2 version was only tried on
  the emulator.

## Project layout

```
src/c/                         The watch app (its modules: docs/architecture.md, Layout)
src/pkjs/index.js              PebbleKit JS (phone-side): wiring for the settings page
src/pkjs/settings.js           Settings message and its sender (retries, pending resend)
src/pkjs/clay-config.js        The Clay settings page
src/pkjs/habits-page.js        Script inside that page: add, move and remove habits, copy a backup or a saved one, check one to put back
src/pkjs/page-frame.js         Tabs, rows and the Save bar inside that page, what counts as a change, and the example strip's days
src/pkjs/page-style.js         The page's look
src/pkjs/backup-link.js        Asks the watch for its habits, or sends it a backup, a message at a time
src/pkjs/backup-records.js     Turns the watch's records into habits and days, and back
src/pkjs/backup-text.js        Writes and reads the backup's text
src/pkjs/backup-copies.js      The backups that the phone keeps by itself
src/pkjs/restore.js            Puts a backup back, also when the app closes halfway
docs/images/                   The README's picture
demo/                          Demo habits, only in a build with HABITY_DEMO_DAYS
resources/fonts/               The title font, its licence and source (README.md)
resources/images/              The icon in the watch's app menu
test/*.test.*                  Node tests: phone side, tools and message keys
test/*_host.c                  C tests of src/c, on this computer
test/fake-page.js              The settings page without a browser, for its tests
test/sample_habits.h           Six habits with a week of days, for the C tests
test/fakes/                    The Pebble SDK calls those need, faked
test/fixtures/                 Test data, with the streak cases
tools/emu-own                  Runs a command on this checkout's own emulators, without a window
tools/emu-touch                Plays a tap, a long press or a swipe on one of those
tools/check-app                Checks the UUID and name in a built app file
tools/emu-lock                 Runs a command under the shared emulator lock
tools/emu-s1                   Plays press sequence S1 on the emulator and summarises it
tools/host-tests               Builds and runs the C tests, those of the layout and the whole app for both watches
tools/gen-cases.mjs            Turns the fixtures into C headers for them
tools/hz-summary.mjs           Summarises the HZ1 timing lines of a log
package.json                   Project metadata (UUID, platforms, message keys, resources)
wscript                        Build rules, with the two developer options and the demo app
```

SDK docs and tutorials: <https://developer.repebble.com>

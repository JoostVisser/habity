# Contributing

Bug reports and ideas are welcome as [issues](https://github.com/JoostVisser/habity/issues). For a bug, say
which watch you have and what you did.

How the app works, what it looks like and which file does what:
[docs/architecture.md](docs/architecture.md). Why it is built this way:
[docs/decisions/](docs/decisions/README.md).

## Setup

You need [just](https://just.systems), [prek](https://prek.j178.dev), Node, a C compiler and `unzip`, and to
build the app also the Pebble SDK (below). Then, once:

```sh
just setup    # installs the git hooks
just test     # runs all tests; needs no SDK
```

## Building and running

Needs the Pebble SDK ([docs and tutorials](https://developer.repebble.com)). CI builds with
pebble-tool 5.5.0 and SDK 4.44 (pinned in `.github/workflows/ci.yml`, job `build`); to install the same
versions here, with uv and Node:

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

In these commands `gabbro` is the Pebble Round 2 (round, 260 × 260 px) and `emery` the Pebble Time 2
(rectangular, 200 × 228 px).

The `phone` commands need the [developer connection](https://developer.repebble.com/guides/tools-and-resources/developer-connection/)
in the Pebble app, over the local network (LAN).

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

## AI use

- **Name the model.** AI is welcome. The PR names the tool and model that wrote the change; "None" is fine
  too.
- **Review before the PR.** At least two independent reviews of the whole change, each by a reviewer that
  didn't write it: a fresh agent session or a person. The second one reads the change after the first one's
  fixes. Fix or answer each finding in the PR. CodeRabbit comes on top of these two.
- **Report only what ran.** Say what you tested, and on which watch or emulator. Say what you couldn't run
  too.
- **Keep it short.** A summary of a few sentences and a before/after table. The rest goes in the template's
  collapsed parts, in short lines. No real habits in screenshots or logs: use the demo habits
  (`just emulator-demo`).

## Releases

How Joost makes a release: [docs/releasing.md](docs/releasing.md).
